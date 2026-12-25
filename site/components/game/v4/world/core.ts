/**
 * **差し込み口の中身。**（型は `stage.ts`。描き手 `../../scene.ts` が1つだけ作り、使い手ごとに `open()` で口を渡す）
 *
 * 描き手には、体の傾き（`body`）・カメラ（`view`）・毎フレーム（`frame`）・指（`press`）・足あとの濃さ（`dimmed`）の
 * 小さい穴だけを開けてある。**誰も使っていないあいだは、どの穴も何もしない**（いまの版の島の画は1画素も変わらない）
 */

import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { LOAD4, LOW_PLATE, drawGear, drawMark, drawSeat } from "./gear";
import { FRONT4, MOTION_S, SEAT_MOVE4, SIDE4, TOSS_AT, holdOf, poseOf, type Pose4 } from "./motion";
import { artOf4, type PoseId4 } from "./pose4";
import type { Edge4, Hold4, Motion4, MotionOpt4, Moving4, P4, Point4, ShotOpt4, StageScope4, Tick4 } from "./stage";

type View = { x0: number; y0: number; w: number; h: number };

/** 描き手が貸すもの */
export type CoreHost4 = {
  under: Container;
  things: Container;
  over: Container;
  /** 主人公（足元が原点）と、弾む体、着せ替えで持たせた品 */
  avatar: Container;
  body: Container;
  held: Sprite;
  /** 主人公に「遊びの姿」の絵が在るか（`pose4.ts`。あやとの姿で、絵が読めているとき） */
  posed: () => boolean;
  me: { x: number; y: number; dir: "side" | "front" | "back"; left: boolean; walking: boolean; target: P4 | null };
  /** 画面に出ている住人（施設の主・話している人は除く） */
  folk: () => readonly { id: string; x: number; y: number }[];
  /** 最後に描いた窓と倍率 */
  rect: () => View & { s: number };
  size: () => { w: number; h: number };
  world: { w: number; h: number };
  /** いつもの近景の倍率 */
  near: () => number;
  /** 近景で、降りる・戻るの切り替えも見わたしもしていない */
  free: () => boolean;
  /** 会話・板が開いている（遊びは止まる） */
  busy: () => boolean;
  lite: () => boolean;
  calm: () => boolean;
  insets: (now: number) => number[];
  plan: (x: number, y: number) => P4[];
  goTo: (x: number, y: number) => void;
  halt: () => void;
  face: (dx: number, dy: number) => void;
  /** 主人公の姿の大きさ（島の単位） */
  figure: () => { w: number; h: number };
  load: (url: string, k: number | ((px: number) => number)) => Promise<Texture | null>;
  /** 引っ込める印を付ける箱（`gi-world`）と、絵の面 */
  el: HTMLElement;
  canvas: HTMLElement;
  walkSpeed: number;
};

export type Core4 = ReturnType<typeof makeCore4>;

const ease = (p: number) => p * p * (3 - 2 * p);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mix = (a: View, b: View, p: number): View => ({ x0: a.x0 + (b.x0 - a.x0) * p, y0: a.y0 + (b.y0 - a.y0) * p, w: a.w + (b.w - a.w) * p, h: a.h + (b.h - a.h) * p });
const cap = (n: number, m: number) => Math.max(0, Math.min(m, n));

/** 引っ込める印の値（名所の布の見せ場は、名所の id を書く） */
const SHOW = "stage";
/** 会話・板が開いたときに、いつもの近景へ戻る長さと、閉じて続きへ戻る長さ（ミリ秒） */
const YIELD_MS = 220;
const RESUME_MS = 320;
/** 動きを減らす設定で、画を替える長さ（ミリ秒） */
const FADE_MS = 260;
/** 道の秒を引き直すまでに、主人公が動く長さ（単位） */
const REACH_STEP = 40;
/** 道を引くまでの見積もり（まっすぐの距離の何倍か） */
const DETOUR = 1.3;
/** 掲げた皿と料理のぶん、印を上げる（単位） */
const LIFT_UP = 34;
/** 動きが終わってから、つぎの動きを待って姿を保つ長さ（秒） */
const LINGER = 0.09;
/** 画面の左右のふちに寄せるときの余白（px。泡の半径 32 と、あいだ） */
const EDGE_SIDE = 40;
/** 左右の丸いボタンの下の名前（「島をながめる」「見わたす」）に、泡が掛からないぶん（px） */
const EDGE_LABEL = 46;
/**
 * 左右の丸いボタンの列（「島をながめる」「見わたす」）の、名前の下のふちに泡の半径を足した高さ（px）と、列の幅。幅の広い画面は
 * 帯が低いぶん、ふちに寄せた泡がボタンの名前の後ろに入った（タブレットの中庭の「料理する」。2026-12-25）。列へ寄るほど下げる
 */
const SIDE_LOW = 204;
const SIDE_IN = 104;
const SIDE_OUT = 144;
/** 帯もボタンも引っ込んでいるときの余白（px） */
const EDGE_BARE = 44;
/** 歩きながら画を寄せる長さの上限（単位） */
const LEAN_MAX = 120;
/** 画を寄せても、体の左右に残す余白（単位） */
const LEAN_EDGE = 14;
/** 気配のあいだの、物語の足あとの濃さ */
const DIM = 0.3;

export function makeCore4(h: CoreHost4) {
  /* ------------------------------------------------------------ 手の物・椅子・印（はじめて使うときに作る） */

  let gear: { back: Graphics; seat: Graphics; front: Container; item: Graphics; load: Sprite; mark: Graphics } | null = null;
  function gearOf() {
    if (gear) return gear;
    const back = new Graphics();
    const seat = new Graphics();
    drawSeat(back, seat);
    back.visible = seat.visible = false;
    const front = new Container();
    const item = new Graphics();
    const load = new Sprite(Texture.EMPTY);
    load.anchor.set(0.5, 1);
    front.addChild(item, load);
    const mark = new Graphics();
    h.avatar.addChildAt(back, 0);
    h.avatar.addChild(seat, front, mark);
    gear = { back, seat, front, item, load, mark };
    return gear;
  }

  type Move = {
    kind: Motion4;
    t: number;
    total: number;
    hold: Hold4 | null;
    seat: boolean;
    to: P4 | null;
    /** 持つ物に載せる絵が在るか（在れば、空の皿を描かない） */
    laden: boolean;
    /** 終わりぎわの姿を保つ残り（秒。`LINGER`） */
    rest: number;
    /** 飛ばす前の材料（`toss`） */
    fly: string[];
    onLand?: () => void;
    owner: symbol;
    end: () => void;
  };
  let move: Move | null = null;
  /** いまの手の物を、姿の絵に合わせて描いてあるか（手を描かず、体の後ろに置く。鍋を握る手は絵に在る） */
  let bare = false;
  function dress(on: boolean) {
    const g = gearOf();
    bare = on;
    /* 肩を落として見つめる皿は、下げた両手で体の前に持つ（姿の絵の手は脇に在るので、手も描く） */
    const low = move?.kind === "down";
    if (move?.hold) drawGear(g.item, move.hold, on && !low, move.laden, low ? LOW_PLATE / 2 - 1.5 : undefined);
    g.front.setChildIndex(g.item, move?.laden ? 1 : 0);
    const box = h.avatar;
    for (const x of [g.seat, g.front]) box.removeChild(x);
    if (on && !low) for (const x of [g.seat, g.front]) box.addChildAt(x, box.getChildIndex(h.body));
    else for (const x of [g.seat, g.front]) box.addChildAt(x, box.getChildIndex(g.mark));
  }
  function endMove() {
    const m = move;
    if (!m) return;
    move = null;
    h.held.alpha = 1;
    if (gear) {
      gear.back.visible = gear.seat.visible = gear.front.visible = gear.mark.visible = false;
      gear.load.texture = Texture.EMPTY;
    }
    m.end();
  }
  function turn(kind: Motion4, to: P4 | null) {
    if (to) {
      const dx = to.x - h.me.x;
      const dy = to.y - h.me.y;
      /* 手の物を見せる動きは横を向く（台・窓は主人公の奥に在るので、背中を向けると手の物が体に隠れる） */
      if (SIDE4.has(kind)) {
        h.me.dir = "side";
        if (Math.abs(dx) > 2) h.me.left = dx < 0;
      } else if (FRONT4.has(kind)) {
        h.me.dir = "front";
        if (Math.abs(dx) > 2) h.me.left = dx < 0;
      } else {
        h.face(dx, dy);
        if (Math.abs(dx) > 2) h.me.left = dx < 0;
      }
    } else if (SIDE4.has(kind)) h.me.dir = "side";
    else if (FRONT4.has(kind)) h.me.dir = "front";
  }
  function startMove(owner: symbol, kind: Motion4, o: MotionOpt4 = {}): Moving4 {
    /* 肩を落としたまま、皿を持つ・放す。はじめの沈みをやり直すと、体が1度立ち上がって見える */
    const on = move?.kind === kind && kind === "down" ? Math.min(move.t, 0.34) : 0;
    endMove();
    let end = () => {};
    const done = new Promise<void>((ok) => (end = ok));
    const arts = o.art == null ? [] : typeof o.art === "string" ? [o.art] : [...o.art];
    const hold = holdOf(kind, o.hold, o.art);
    const m: Move = {
      kind,
      t: on,
      total: o.ms !== undefined ? o.ms / 1000 : MOTION_S[kind],
      laden: kind !== "toss" && !!arts[0],
      rest: LINGER,
      hold,
      seat: SEAT_MOVE4.has(kind) && o.seat !== false,
      to: o.to ?? null,
      fly: kind === "toss" ? arts : [],
      onLand: o.onLand,
      owner,
      end,
    };
    move = m;
    turn(kind, m.to);
    const g = gearOf();
    g.front.visible = !!hold;
    g.back.visible = g.seat.visible = m.seat;
    if (hold || m.seat) dress(h.posed());
    if (hold) {
      /* 手に物を持つあいだ、着せ替えで持たせた品は引っ込める（手が2つに増えて見える） */
      h.held.alpha = 0;
      const at = LOAD4[hold];
      if (at && kind !== "toss" && arts[0])
        void h.load(arts[0], (px) => at.h / px).then((t) => {
          if (!t || move !== m) return;
          g.load.texture = t;
          const w = hold !== "plate" ? Infinity : kind === "down" ? LOW_PLATE : (at.w ?? Infinity);
          g.load.scale.set(Math.min(at.h / t.height, w / t.width));
          g.load.position.set(at.x, at.y + 2);
        });
    }
    return {
      done,
      stop: () => {
        if (move === m) endMove();
      },
      to: (p) => {
        m.to = p;
        if (move === m) turn(kind, p);
      },
      drop: () => {
        m.hold = null;
        if (move === m) g.front.visible = false;
      },
    };
  }

  /* ---- 手から飛ぶ材料 */
  type Fly = { s: Sprite; a: P4; b: P4; t: number; T: number; done?: () => void };
  const flies: Fly[] = [];
  function throwArts(m: Move) {
    const arts = m.fly;
    m.fly = [];
    const side = h.me.left ? -1 : 1;
    const a = { x: h.me.x + side * 18, y: h.me.y - 34 };
    const b = m.to ?? { x: h.me.x + side * 60, y: h.me.y - 20 };
    arts.slice(0, h.lite() ? 3 : 6).forEach((url, i) => {
      void h.load(url, (px) => 20 / px).then((t) => {
        if (!t || dead) return;
        const s = new Sprite(t);
        s.anchor.set(0.5);
        s.scale.set(20 / t.height);
        s.visible = false;
        h.over.addChild(s);
        flies.push({ s, a, b, t: -i * 0.09, T: 0.46, done: m.onLand });
      });
    });
  }
  function stepFlies(dt: number) {
    for (let i = flies.length - 1; i >= 0; i--) {
      const f = flies[i];
      f.t += dt;
      const p = clamp(f.t / f.T, 0, 1);
      f.s.visible = f.t >= 0;
      f.s.position.set(f.a.x + (f.b.x - f.a.x) * p, f.a.y + (f.b.y - f.a.y) * p - Math.sin(p * Math.PI) * 38);
      if (!h.calm()) f.s.rotation = p * 5;
      if (p >= 1) {
        f.s.destroy();
        flies.splice(i, 1);
        f.done?.();
      }
    }
  }

  /**
   * 主人公の体の姿（描き手が歩きの姿を決めたあとに呼ぶ）。歩き出したら終わる
   * @return 体に足す姿。何もしていなければ null
   */
  function body(dt: number, moving: boolean): (Pose4 & { side: 1 | -1; art: PoseId4 | null }) | null {
    const m = move;
    if (!m) return null;
    if (moving) {
      endMove();
      return null;
    }
    m.t += dt;
    if (m.fly.length && m.t >= TOSS_AT) throwArts(m);
    if (m.t >= m.total) {
      /* 終わったことを先に知らせ、つぎの動きが始まるまでの間は、終わりぎわの姿のまま待つ（食べる動きの継ぎ目の1コマに、椅子の上で
         立っている姿が出ていた）。つぎが来なければ、いつもの姿に戻る */
      m.end();
      if (move !== m) return null;
      m.rest -= dt;
      if (m.rest <= 0) {
        endMove();
        return null;
      }
    }
    const side = h.me.left ? -1 : 1;
    const calm = h.calm();
    const tilt = m.to && m.kind === "aim" ? clamp((h.me.y - 34 - m.to.y) / Math.max(30, Math.hypot(m.to.x - h.me.x, m.to.y - h.me.y)), -0.35, 1) * 0.8 : 0;
    const p = poseOf(m.kind, m.t, { total: m.total, hold: m.hold, tilt, calm });
    const g = gearOf();
    const size = h.figure();
    const drawn = h.posed();
    if (drawn !== bare) dress(drawn);
    const art = drawn ? artOf4(m.kind, m.t, TOSS_AT, m.hold) : null;
    if (art) {
      /* 腕と顔は絵が見せる。体ごとの傾き・伸び縮みは、弾みが分かるぶんだけ残す */
      p.rot *= 0.3;
      p.sx = 1 + (p.sx - 1) * 0.35;
      p.sy = SEAT_MOVE4.has(m.kind) ? 1 + (p.sy - 0.91) * 0.5 : 1 + (p.sy - 1) * 0.35;
      p.x *= 0.5;
      if (m.hold) p.gear = art.gear;
      g.front.visible = !!p.gear && !!m.hold;
    }
    if (p.gear && m.hold) {
      g.front.position.set(p.x * side + p.gear.x * side, p.y + p.gear.y);
      g.front.scale.x = side;
      g.front.rotation = p.gear.rot * side;
    }
    g.back.scale.x = g.seat.scale.x = side;
    g.mark.visible = !!p.mark;
    if (p.mark) {
      drawMark(g.mark, p.mark.k, p.mark.v, calm ? 0.3 : m.t, size.h * p.sy);
      /* 掲げた物があれば、その上に開く */
      g.mark.position.set(p.x * side, p.y - (m.kind === "lift" && m.hold ? LIFT_UP : 0));
    }
    return { ...p, side, art: art?.id ?? null };
  }

  /* ------------------------------------------------------------ カメラの見せ場 */

  type Shot = { owner: symbol; o: ShotOpt4; from: View; t0: number; T: number; to: "want" | "near"; over: boolean };
  let shot: Shot | null = null;
  let fadeAt = -Infinity;
  const now = () => performance.now();
  function want(o: ShotOpt4): View {
    const { w: W, h: H } = h.size();
    let s = h.near() * (o.zoom ?? 1);
    if (o.fit) s = Math.min(s, W / o.fit.w, H / o.fit.h);
    const w = W / s;
    const hh = H / s;
    const at = typeof o.at === "function" ? o.at() : o.at;
    const { w: ww, h: wh } = h.world;
    return {
      x0: w >= ww ? (ww - w) / 2 : clamp(at.x - w * (o.fx ?? 0.5), 0, ww - w),
      y0: hh >= wh ? (wh - hh) / 2 : clamp(at.y - hh * (o.fy ?? 0.5), 0, wh - hh),
      w,
      h: hh,
    };
  }
  function aim(x: Shot, to: "want" | "near", ms: number) {
    const r = h.rect();
    x.from = { x0: r.x0, y0: r.y0, w: r.w, h: r.h };
    x.to = to;
    x.t0 = now();
    x.T = h.calm() ? 0 : ms;
    if (h.calm()) fadeAt = x.t0;
  }
  function shoot(owner: symbol, o: ShotOpt4): (ms?: number) => void {
    if (!h.free()) return () => {};
    const x: Shot = { owner, o, from: { x0: 0, y0: 0, w: 1, h: 1 }, t0: 0, T: 0, to: "want", over: false };
    aim(x, "want", o.ms ?? 380);
    shot = x;
    if (h.busy()) x.to = "near";
    return (ms = 320) => {
      if (shot !== x || x.over) return;
      x.over = true;
      if (x.to === "want") aim(x, "near", ms);
    };
  }
  /** 見せ場をすぐ終える（引く・見わたす・名所の布の見せ場・片づけ） */
  function cut() {
    shot = null;
  }
  /**
   * いま映す窓（描き手の近景の窓を、見せ場で置き換える）
   * @param near いつもの近景の窓
   */
  function view(near0: View, t: number): View {
    const near = leaned(near0);
    const x = shot;
    if (!x) return near;
    if (h.busy() && x.to === "want") aim(x, "near", YIELD_MS);
    else if (!h.busy() && x.to === "near" && !x.over) aim(x, "want", RESUME_MS);
    const p = x.T > 0 ? clamp((t - x.t0) / x.T, 0, 1) : 1;
    if (x.to === "near" && p >= 1) {
      if (x.over) shot = null;
      return near;
    }
    return mix(x.from, x.to === "want" ? want(x.o) : near, ease(p));
  }

  /* ---- 歩きながらの寄せ（見せ場と違い、歩きは止めない。店の正面を、帯の下に収める） */
  let leanTo: { owner: symbol; x: number; y0: number; w: number } | null = null;
  const lean = { x: 0, y: 0, gx: 0, gy: 0 };
  /** 主人公の体が、左右とも窓の内に残る、横の寄せの幅（扉の前で店へ寄せすぎて、主人公が画面の外に出ていた） */
  function keep(near: View): [number, number] {
    const half = h.figure().w / 2 + LEAN_EDGE;
    return [Math.min(0, h.me.x + half - near.x0 - near.w), Math.max(0, h.me.x - half - near.x0)];
  }
  function leaned(near: View): View {
    const b = leanTo;
    lean.gx = lean.gy = 0;
    if (b && !h.busy()) {
      const { w: W, h: H } = h.size();
      const s = W / near.w;
      const top = cap(h.insets(now())[0] + EDGE_LABEL, H * 0.4);
      /* 横にしたスマホでは、店の屋根より主人公の足元が先（寄せすぎて、体が画面の下に切れていた） */
      const feet = Math.min(0, h.me.y - near.y0 - (H - 30) / s);
      lean.gy = clamp((b.y0 - near.y0) - top / s, Math.max(-LEAN_MAX, feet), 0);
      const side = Math.min(near.w * 0.42, b.w / 2 + 12);
      const x = b.x - near.x0;
      lean.gx = x < side ? Math.max(-LEAN_MAX, x - side) : x > near.w - side ? Math.min(LEAN_MAX, x - near.w + side) : 0;
    }
    if (Math.abs(lean.x) + Math.abs(lean.y) < 0.05) return near;
    /* 寄せは遅れてついてくるので、いま映す窓でも体を外さない */
    lean.x = clamp(lean.x, ...keep(near));
    return { ...near, x0: clamp(near.x0 + lean.x, 0, Math.max(0, h.world.w - near.w)), y0: clamp(near.y0 + lean.y, 0, Math.max(0, h.world.h - near.h)) };
  }
  function stepLean(dt: number) {
    const k = h.calm() ? 1 : 1 - Math.exp(-dt * 4.5);
    lean.x += (lean.gx - lean.x) * k;
    lean.y += (lean.gy - lean.y) * k;
  }

  /* ------------------------------------------------------------ 使い手ごとに数えるもの */

  const locks = new Set<symbol>();
  const huds = new Set<symbol>();
  const dims = new Map<symbol, number>();
  const play = new Set<symbol>();
  let dim = 1;
  /** 高い所からの眺めを出している口（主人公はその手前に立つ） */
  let high: { owner: symbol } | null = null;
  function land() {
    if (!high) return;
    high = null;
    h.things.renderable = true;
    if (!h.avatar.destroyed) h.things.addChild(h.avatar);
  }
  let shown = false;
  function syncHud() {
    const x = shot;
    const on = !h.busy() && h.free() && (huds.size > 0 || (!!x && x.to === "want" && !x.o.hud));
    if (on === shown) return;
    /* 名所の布の見せ場が使っている印は触らない */
    if (h.el.dataset.show && h.el.dataset.show !== SHOW) return;
    shown = on;
    if (on) h.el.dataset.show = SHOW;
    else delete h.el.dataset.show;
  }
  let fading = false;
  function stepFade(t: number) {
    const p = (t - fadeAt) / FADE_MS;
    if (p >= 1) {
      if (fading) h.canvas.style.opacity = "";
      fading = false;
      return;
    }
    fading = true;
    h.canvas.style.opacity = String(0.15 + 0.85 * clamp(p, 0, 1));
  }

  const ticks = new Set<{ fn: Tick4 }>();
  const points: { fn: (e: Point4) => void }[] = [];
  /** 島の面で押している指 */
  const down = new Set<number>();
  function press(type: Point4["type"], e: { pointerId: number; clientX: number; clientY: number }, box: { left: number; top: number }): boolean {
    if (type === "down") {
      if (!points.length || h.busy() || !h.free()) return false;
      down.add(e.pointerId);
    } else if (!down.has(e.pointerId)) return false;
    if (type === "up" || type === "cancel") down.delete(e.pointerId);
    const r = h.rect();
    const sx = e.clientX - box.left;
    const sy = e.clientY - box.top;
    const top = points[points.length - 1];
    if (top) guard(() => top.fn({ type, id: e.pointerId, x: r.x0 + sx / r.s, y: r.y0 + sy / r.s, sx, sy }), () => points.splice(points.indexOf(top), 1));
    return true;
  }
  /** 遊びの1行が投げても、島は止めない（その1つだけを外す） */
  function guard(run: () => void, drop: () => void) {
    try {
      run();
    } catch (e) {
      drop();
      console.error("[game-v4] 島の中の遊びの1つが止まりました", e);
    }
  }

  /* ---- 歩いて行かせる */
  let going: { p: P4; ok: (v: boolean) => void } | null = null;
  function stepGo() {
    if (!going || h.me.target) return;
    const g = going;
    going = null;
    g.ok(Math.hypot(h.me.x - g.p.x, (h.me.y - g.p.y) * 1.4) < 40);
  }

  /* ---- 道の秒 */
  const roads = new Map<string, { x: number; y: number; sec: number }>();
  let planned = false;
  function reach(p: P4): number {
    const key = `${Math.round(p.x)}:${Math.round(p.y)}`;
    const had = roads.get(key);
    const { x, y } = h.me;
    if (had && Math.hypot(had.x - x, had.y - y) < REACH_STEP) return had.sec;
    const line = (Math.hypot(p.x - x, p.y - y) * DETOUR) / h.walkSpeed;
    /* 1コマに引く道は1本だけ（台が6つ並んでも、コマを落とさない）。まだの点は、前の答えか見積もり */
    if (planned) return had ? had.sec : line;
    planned = true;
    let d = 0;
    let ax = x;
    let ay = y;
    for (const q of h.plan(p.x, p.y)) {
      d += Math.hypot(q.x - ax, q.y - ay);
      ax = q.x;
      ay = q.y;
    }
    const sec = d / h.walkSpeed;
    if (roads.size > 64) roads.clear();
    roads.set(key, { x, y, sec });
    return sec;
  }

  function frame(dt: number, t: number) {
    planned = false;
    stepGo();
    stepFlies(dt);
    stepLean(dt);
    syncHud();
    stepFade(t);
    /* 場面・見せ場（帯とボタンを引っ込めた画）では足あとも消す */
    const goal = shown ? 0 : dims.size && !h.busy() ? Math.min(...dims.values()) : 1;
    dim = h.calm() ? goal : Math.abs(goal - dim) < 0.01 ? goal : dim + (goal - dim) * (1 - Math.exp(-dt * 6));
    if (!ticks.size) return;
    const lite = h.lite() || h.calm();
    const calm = h.calm();
    for (const x of [...ticks]) if (ticks.has(x)) guard(() => x.fn(dt, t, lite, calm), () => ticks.delete(x));
  }

  let dead = false;
  const scopes = new Set<StageScope4>();

  /* ------------------------------------------------------------ 口を1つ渡す */

  function open(): StageScope4 {
    const id = Symbol("stage");
    const made: { under?: Container; over?: Container } = {};
    const mine = new Set<Container>();
    const offs = new Set<() => void>();
    const goners = new Set<() => void>();
    let gone = false;
    const toScreen = (p: P4): P4 => {
      const r = h.rect();
      return { x: (p.x - r.x0) * r.s, y: (p.y - r.y0) * r.s };
    };
    const once = (off: () => void) => {
      const f = () => {
        if (offs.delete(f)) off();
      };
      offs.add(f);
      return f;
    };
    const layer = (l: "under" | "things" | "over") => (l === "things" ? h.things : (made[l] ??= h[l].addChild(new Container())));
    const put = <T extends Container>(obj: T, l: "under" | "things" | "over" = "things", y?: number) => {
      if (gone) {
        obj.destroy({ children: true });
        return () => {};
      }
      if (l === "things") obj.zIndex = y ?? obj.y;
      else if (y !== undefined) obj.zIndex = y;
      layer(l).addChild(obj);
      mine.add(obj);
      return () => {
        if (mine.delete(obj) && !obj.destroyed) obj.destroy({ children: true });
      };
    };
    /* `.then` を1つ挟んで返すと、読めなかった絵があとから届いたときの続き（`late.ts` の `hook`）が、使う側まで届かない（席の皿が、
       通信が戻っても空のままだった）。同じ約束を返し、片づけたあとだけ「無い」と答える */
    const tex = (url: string, hh = 60): Promise<Texture | null> => {
      const p = h.load(url, (px) => hh / px);
      const then = p.then.bind(p) as typeof p.then;
      p.then = ((ok: ((t: Texture | null) => unknown) | null, ng: ((e: unknown) => unknown) | null) => then(ok && ((t) => ok(gone ? null : t)), ng)) as typeof p.then;
      return p;
    };
    const scope: StageScope4 = {
      layer,
      put,
      sprite(url, o) {
        const s = new Sprite(Texture.EMPTY);
        s.anchor.set(...(o.anchor ?? [0.5, 1]));
        s.position.set(o.x, o.y);
        s.visible = false;
        put(s, o.layer ?? "things", o.z ?? o.y);
        void tex(url, o.h).then((t) => {
          if (!t || s.destroyed) return;
          s.texture = t;
          const k = o.h / t.height;
          s.scale.set(o.flip ? -k : k, k);
          s.visible = true;
        });
        return s;
      },
      tex,
      tick(fn) {
        const x = { fn };
        if (!gone) ticks.add(x);
        return once(() => ticks.delete(x));
      },
      lite: () => h.lite() || h.calm(),
      calm: h.calm,
      toScreen,
      toWorld(p) {
        const r = h.rect();
        return { x: r.x0 + p.x / r.s, y: r.y0 + p.y / r.s };
      },
      inView(p, pad = 0) {
        const r = h.rect();
        return p.x > r.x0 - pad && p.x < r.x0 + r.w + pad && p.y > r.y0 - pad && p.y < r.y0 + r.h + pad;
      },
      edge(p): Edge4 {
        const { w, h: H } = h.size();
        const s = toScreen(p);
        const far = Math.hypot(p.x - h.me.x, p.y - h.me.y);
        if (s.x >= 0 && s.x <= w && s.y >= 0 && s.y <= H) return { out: false, x: s.x, y: s.y, angle: 0, far };
        const f = scope.safe();
        const hw = w / 2 - EDGE_SIDE;
        const hh = (f.y1 - f.y0) / 2;
        const cx = w / 2;
        const cy = f.y0 + hh;
        const dx = s.x - cx;
        const dy = s.y - cy;
        const k = Math.min(hw / Math.abs(dx || 1e-6), hh / Math.abs(dy || 1e-6));
        return { out: true, x: cx + dx * k, y: cy + dy * k, angle: Math.atan2(dy, dx), far };
      },
      safe(x) {
        const { w, h: H } = h.size();
        if (h.el.dataset.show) return { x0: EDGE_BARE, y0: EDGE_BARE, x1: w - EDGE_BARE, y1: H - EDGE_BARE };
        /* 上は帯と元気の下、下はボタンの上（足あとの矢印と同じ余白）。左右は泡の半分だけ空ける */
        const ins = h.insets(now());
        const y0 = cap(ins[0] + EDGE_LABEL, H * 0.4);
        const side = x === undefined ? 0 : clamp((SIDE_OUT - Math.min(x, w - x)) / (SIDE_OUT - SIDE_IN), 0, 1);
        return { x0: EDGE_SIDE, y0: y0 + Math.max(0, SIDE_LOW - y0) * side, x1: w - EDGE_SIDE, y1: H - cap(ins[2], H * 0.4) };
      },
      scale: () => h.rect().s,
      size: h.size,
      folk: () => h.folk(),
      me: () => ({ x: h.me.x, y: h.me.y, dir: h.me.dir, left: h.me.left, walking: h.me.walking }),
      face: (p) => h.face(p.x - h.me.x, p.y - h.me.y),
      goTo(p) {
        going?.ok(false);
        going = null;
        if (gone || h.busy() || !h.free()) return Promise.resolve(false);
        h.goTo(p.x, p.y);
        return new Promise<boolean>((ok) => (going = { p, ok }));
      },
      body: (kind, opt) => (gone ? { done: Promise.resolve(), stop: () => {}, to: () => {}, drop: () => {} } : startMove(id, kind, opt)),
      reach,
      shot: (o) => (gone ? () => {} : shoot(id, o)),
      lean(b) {
        if (b && !gone) leanTo = { owner: id, x: b.x, y0: b.top, w: b.w };
        else if (leanTo?.owner === id) leanTo = null;
      },
      aloft(on) {
        if (!on) return void (high?.owner === id && land());
        if (gone) return;
        const box = layer("over");
        high = { owner: id };
        h.things.renderable = false;
        /* 眺めを知らせの印より上に、主人公をその手前に */
        h.over.addChild(box, h.avatar);
      },
      lock(on) {
        if (!on) return void locks.delete(id);
        if (gone || locks.has(id)) return;
        locks.add(id);
        h.halt();
      },
      hud(on) {
        if (on) huds.delete(id);
        else if (!gone) huds.add(id);
      },
      onGone(fn) {
        goners.add(fn);
        return () => void goners.delete(fn);
      },
      pointer(fn) {
        const x = { fn };
        if (!gone) points.push(x);
        return once(() => {
          const i = points.indexOf(x);
          if (i >= 0) points.splice(i, 1);
          if (!points.length) down.clear();
        });
      },
      dim(on) {
        if (on && !gone) dims.set(id, on === "off" ? 0 : DIM);
        else dims.delete(id);
        if (on && on !== true && !gone) play.add(id);
        else play.delete(id);
      },
      dispose() {
        if (gone) return;
        gone = true;
        scopes.delete(scope);
        for (const f of [...goners]) guard(f, () => goners.delete(f));
        for (const f of [...offs]) f();
        for (const c of mine) if (!c.destroyed) c.destroy({ children: true });
        mine.clear();
        if (high?.owner === id) land();
        if (leanTo?.owner === id) leanTo = null;
        for (const c of [made.under, made.over]) if (c && !c.destroyed) c.destroy({ children: true });
        locks.delete(id);
        huds.delete(id);
        dims.delete(id);
        play.delete(id);
        if (move?.owner === id) endMove();
        if (shot?.owner === id && !shot.over) {
          shot.over = true;
          if (shot.to === "want") aim(shot, "near", RESUME_MS);
        }
      },
    };
    scopes.add(scope);
    return scope;
  }

  return {
    open,
    body,
    view,
    frame,
    press,
    cut,
    /** 手に物を持つ・腰かけている（`endMove` まで） */
    laden: () => !!move && (!!move.hold || move.seat),
    /** 主人公が指・矢印で歩けない（遊びが止めている・見せ場のあいだ） */
    still: () => locks.size > 0 || (!!shot && !shot.over),
    /** 遊び場・住人の的を出さない */
    locked: () => locks.size > 0,
    /** カメラがいつもの近景から外れている（画素にそろえない） */
    shooting: () => !!shot,
    /** 物語の足あと・矢印の濃さ（1 がいつも） */
    dimmed: () => dim,
    /** 台の前・選び口・見せ場（通りすがりの人が、主人公と台のあいだを隠さないようにする） */
    playing: () => play.size > 0 || !!shot,
    destroy() {
      dead = true;
      endMove();
      land();
      going?.ok(false);
      going = null;
      for (const s of [...scopes]) s.dispose();
      cut();
      if (shown) delete h.el.dataset.show;
    },
  };
}
