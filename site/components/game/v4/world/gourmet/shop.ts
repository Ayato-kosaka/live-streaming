/**
 * **店1軒の見え方。**（VU-103。閉まった・火を入れた・開いた・店じまいの近い・閉まったばかり）
 *
 * 店は時刻で現れて、しばらくで閉まる。残り時間は、数字でも棒でもなく、軒の灯り3つが1つずつ落ちるので伝える。替わり目は必ず
 * 動きにする（日よけが下りる・灯りが点く／落ちる）。どの見え方も、レシピを持っているかでは変えない。違うのは看板の面と、
 * 近づいたときに扉が開くかだけ。珍しい料理ほど、足すものが増える（字では言わない）
 */

import { CanvasSource, Container, Graphics, GraphicsPath, Sprite, Texture } from "pixi.js";
import { gameSize } from "../../../art";
import { dishArt4, INK4, shadeOf4, SLIT4 } from "../../dishArt4";
import { burst4, lamp4, smoke4, twinkle4, type Fx4 } from "../fx";
import type { P4, Stage4 } from "../stage";
import type { XY } from "../../../islands/types";
import type { Phase4 } from "./store";
import { eaveOf4, look4, signAt4, type Look4 } from "./table";

const ease = (v: number) => 1 - (1 - v) ** 3;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const to01 = (v: number, to: number, d: number) => (v < to ? Math.min(to, v + d) : Math.max(to, v - d));

/**
 * 料理の絵を1つ描く（まん中が原点）。
 * @param id 料理（まだ会っていなければ null。ふたをかぶせた皿）
 * @param w 幅（島の単位）
 * @param shade 影絵の色（渡さなければ色つき）
 */
function dish4(id: string | null, w: number, shade?: number): Graphics {
  const g = new Graphics();
  for (const x of dishArt4(id)) {
    const p = new GraphicsPath(x.d);
    if (shade !== undefined) {
      const { fill, edge, slit } = shadeOf4(x);
      if (fill) g.path(p).fill(shade);
      if (edge) g.path(p).stroke({ color: shade, width: edge, cap: "round", join: "round" });
      if (slit) g.path(p).stroke({ color: SLIT4, width: slit, cap: "round", join: "round" });
      continue;
    }
    if (x.f) g.path(p).fill(x.f);
    if (x.s) g.path(p).stroke({ color: x.s, width: x.w, cap: "round", join: "round" });
    else if (x.o) g.path(p).stroke({ color: INK4, width: 1, join: "round" });
  }
  g.scale.set(w / 24);
  return g;
}

/** 店の人の影の色（上から下へ。戸口の灯りを背にした、あたたかい茶） */
const SHADE = ["#8a5a35", "#5f3b22"] as const;
/** 絵の形だけを、灯りを背にした影にする（顔の線を残して染めると、別の人の顔に見える） */
function backlit(t: Texture): Texture | null {
  const src = t.source.resource as CanvasImageSource | undefined;
  const cv = document.createElement("canvas");
  cv.width = t.source.pixelWidth;
  cv.height = t.source.pixelHeight;
  const c = cv.getContext("2d");
  if (!src || !c) return null;
  try {
    c.drawImage(src, 0, 0, cv.width, cv.height);
  } catch {
    return null;
  }
  c.globalCompositeOperation = "source-in";
  const g = c.createLinearGradient(0, 0, 0, cv.height);
  g.addColorStop(0, SHADE[0]);
  g.addColorStop(1, SHADE[1]);
  c.fillStyle = g;
  c.fillRect(0, 0, cv.width, cv.height);
  return new Texture({ source: new CanvasSource({ resource: cv, autoGenerateMipmaps: true }) });
}
/** 戸口に立つ店の人の影（足元が原点。読めるまで・影にできない端末では、出ない） */
export function keeper4(stage: Stage4, tall: number): { body: Sprite; off: () => void } {
  const body = new Sprite(Texture.EMPTY);
  body.anchor.set(0.5, 1);
  let dusk: Texture | null = null;
  void stage.tex(gameSize("npc-chef")!.src, tall).then((t) => {
    if (!t || body.destroyed || !(dusk = backlit(t))) return;
    body.texture = dusk;
    body.scale.set(tall / dusk.height);
  });
  return {
    body,
    off() {
      if (!body.destroyed) body.destroy();
      dusk?.destroy(true);
    },
  };
}

/** 絵を1枚、足元の割合で置く（読めたら出る） */
const art = (stage: Stage4, url: string, foot: XY, l: Look4, z: number) => stage.sprite(url, { x: foot[0], y: foot[1], h: l.h, anchor: l.anchor, z });

/** 看板の面。まだ会っていない（白い板）・会った（影絵）・レシピを持っている（色つき） */
export type Face4 = "new" | "met" | "own";
export type Sign4 = { dish: string | null; face: Face4 };

/** 看板1枚（軒から突き出した腕に吊るす。まん中の上が原点） */
function board4(arm: number): { box: Container; set: (s: Sign4) => void } {
  const box = new Container();
  const swing = new Container();
  const W = 25;
  const H = 23;
  if (arm)
    box.addChild(
      new Graphics()
        .moveTo(-arm * 13, -3)
        .lineTo(arm * 12, -3)
        .moveTo(-arm * 13, 5)
        .quadraticCurveTo(-arm * 11, -2, -arm * 2, -3)
        .stroke({ color: 0x3b2a20, width: 2.2, cap: "round" }),
    );
  const face = new Container();
  swing.addChild(new Graphics().moveTo(-7, -3).lineTo(-7, 2).moveTo(7, -3).lineTo(7, 2).stroke({ color: 0x3b2a20, width: 1.2 }), face);
  box.addChild(swing);
  return {
    box: Object.assign(box, { swing, face }) as Container,
    set(s) {
      for (const c of face.removeChildren()) c.destroy({ children: true });
      const own = s.face === "own";
      face.addChild(
        new Graphics()
          .roundRect(-W / 2, 1, W, H, 4)
          .fill(own ? 0xc98634 : 0x7a4a28)
          .stroke({ color: 0x4a2c17, width: 1.4 })
          .roundRect(-W / 2 + 2.2, 3.2, W - 4.4, H - 4.4, 2.6)
          .fill(s.face === "new" ? 0xe9e2d4 : 0xfff6e2),
      );
      if (s.face === "new") {
        /* 裏返しの白い板: 裏の桟と釘だけ（絵も字も無い） */
        const back = new Graphics();
        for (const x of [-6.4, 6.4]) back.roundRect(x - 1.7, 4, 3.4, H - 6, 1).fill(0xd3c6ae).circle(x, 7, 0.9).circle(x, H - 5, 0.9).fill(0x8d7f73);
        face.addChild(back);
        return;
      }
      const d = dish4(s.dish, 17.5, own ? undefined : 0x5a3a26);
      d.position.set(0, 1 + H / 2);
      face.addChild(d);
    },
  };
}
type Board4 = ReturnType<typeof board4>;
const inner = (b: Board4) => b.box as Container & { swing: Container; face: Container };

export type Stall4 = {
  /** 見え方を替える。`snap` なら、動かさずにその姿で出す（画面の外で替わっていた分） */
  to: (look: Phase4 | "shut", lamps: number, o: { dish: string | null; own: boolean; rank: 0 | 1 | 2 }, snap?: boolean) => void;
  /** 見つけた瞬間（0.6秒。1度だけ） */
  find: () => void;
  /** 扉の前に立った（0〜1。窓の影と、足もとの光。持っている店は扉が開く） */
  near: (v: number) => void;
  /** 看板の面。替わったら、その場で裏返る */
  signs: (s: readonly Sign4[], snap?: boolean) => void;
  /** のぞく: 湯気の立つ一皿が、窓の中を横切る（`s` 秒） */
  pass: (dish: string, s: number) => void;
  /** 窓の中で、店の人が手を振る */
  greet: (on: boolean) => void;
  /** 見上げる看板の点 */
  board: P4;
  off: () => void;
};

/**
 * 店1軒（屋台の置き場1つ）。閉まっているあいだも在る（看板が掛かっている）。
 * @param o `at` 置き場の字・`foot` 足元・`stand` 扉の前の立つ所・`signs` 看板の枚数
 */
export function stall4(stage: Stage4, o: { at: string; foot: XY; stand: XY; signs: number }): Stall4 {
  const cart = o.at.startsWith("cart:");
  const l = look4(o.at, false);
  const [fx, fy] = o.foot;
  const kids: Container[] = [];
  const keep = <T extends Container>(c: T, z: number, on: "under" | "things" | "over" = "things"): T => {
    kids.push(c);
    stage.put(c, on, z);
    return c;
  };
  const state = { look: "shut" as Phase4 | "shut", lamps: 0, dish: null as string | null, own: false, rank: 0 as 0 | 1 | 2 };

  /* ---- 絵: 小さな店は開いた姿を重ね、もとからある建物は閉まった1階を外す。屋台は、台ごと来て去る */
  const body = !cart && l.open ? art(stage, l.open, o.foot, l, fy + 0.2) : null;
  const lid = l.shut ? art(stage, l.shut, o.foot, l, fy + 0.2) : null;
  let wagon: Sprite | null = null;
  let wagonRare = false;
  const wagonOf = (rare: boolean) => {
    if (wagon && wagonRare === rare) return;
    wagon?.destroy();
    wagonRare = rare;
    const k = look4(o.at, rare);
    wagon = art(stage, k.open!, o.foot, k, fy + 0.2);
    wagon.visible = false;
  };
  const cut = new Graphics();
  if (body || lid) {
    cut.position.set(fx, fy);
    keep(cut, fy);
    (body ?? lid)!.mask = cut;
  }
  /** 日よけの上のふち（ここから下が、開いた姿と閉まった姿で違う） */
  const eave = eaveOf4(o.at, l);
  const top = eave - 14;
  const half = l.w / 2 + 22;
  /** 扉の枠（自分の入れる店に近づくまで、閉まった扉のまま） */
  const out = l.door.x < 0 ? -1 : 1;
  const dw = l.w > 120 ? l.door.h * 0.31 : 0;
  const gate = dw ? { x0: l.door.x - dw, x1: l.door.x + dw } : { x0: l.door.x - (out < 0 ? 21 : 15), x1: l.door.x + (out < 0 ? 15 : 21) };
  const gateTop = l.w > 120 ? -l.door.h * 0.94 : -51;
  let cutKey = "";
  /** 開き具合 `v`（0〜1）と、扉 `d`（0〜1。上から順に見えていく）に合わせて、重ねる絵を切り抜く */
  const trim = (v: number, d: number) => {
    const key = `${v.toFixed(2)} ${d.toFixed(2)}`;
    if (key === cutKey) return;
    cutKey = key;
    cut.clear();
    const up = -l.h * 1.25;
    /* 日よけ（シャッター）の、いまの下のふち */
    const y = body ? top + (8 - top) * ease(v) : 10 + (up - 10) * ease(v);
    const strip = (x0: number, x1: number, a: number, b: number) => void (b > a && x1 > x0 && cut.rect(x0, a, x1 - x0, b - a));
    if (body) {
      if (v <= 0) return;
      const g = Math.min(y, gateTop + (8 - gateTop) * d);
      strip(-half, gate.x0, up, y);
      strip(gate.x1, half, up, y);
      strip(gate.x0, gate.x1, up, Math.max(Math.min(y, gateTop), g));
    } else {
      strip(-half * 1.4, half * 1.4, up, y);
      /* 上がったシャッターの下に、閉まったままの扉を残す */
      if (d < 1) strip(gate.x0, gate.x1, Math.max(y, gateTop + (8 - gateTop) * d), 10);
    }
    cut.fill(0xffffff);
  };

  /* ---- 灯り */
  const w = l.win;
  const warm = lamp4(stage, { x: o.stand[0], y: o.stand[1] - 8 }, { r: cart ? 78 : Math.min(150, l.w * 1.06), color: 0xffb648 });
  const glow = lamp4(stage, { x: fx + w.x, y: fy + 4 }, { r: 30, windows: [{ x: fx + w.x - w.w / 2, y: fy + w.y - w.h / 2, w: w.w, h: w.h }], color: 0xffc45a, z: fy + 0.3 });
  warm.power(0);
  glow.power(0);
  /* 戸口から雪の上へ伸びる光。1枚で塗ると紙を貼ったように見えるので、長さと幅の違う面を重ねて、先と横をぼかす */
  const beam = keep(new Graphics(), 0, "under");
  if (!cart)
    for (let i = 0; i < 7; i++) {
      const k = 1 - i / 8;
      const bx = fx + l.door.x;
      beam.poly([bx - 6 - 7 * k, fy - 1, bx + 6 + 7 * k, fy - 1, bx + 8 + 26 * k, fy + 20 + 42 * k, bx - 8 - 26 * k, fy + 20 + 42 * k]).fill({ color: 0xffdc8c, alpha: 0.13 });
    }
  beam.alpha = 0;
  /* 火を入れた店の、奥の小さな灯り／閉まったばかりの店の、炭の赤み（地面は照らさない） */
  const spark = (c: number, core: number) => {
    const g = new Graphics();
    const r = Math.min(w.h, w.w) * 0.56;
    for (let i = 5; i > 0; i--) g.circle(0, 0, (r * i) / 5).fill({ color: c, alpha: 0.15 });
    g.circle(0, 0, r * 0.16).fill({ color: core, alpha: 0.95 });
    g.position.set(fx + w.x + (cart ? 0 : w.w * 0.18), cart ? fy - 5 : fy + w.y + w.h * 0.06);
    g.alpha = 0;
    return keep(g, fy + 0.32);
  };
  const ember = spark(0xff5a2e, 0xffb088);
  const fire = spark(0xffb648, 0xfff0c0);

  /* ---- 軒の灯り3つ */
  const string = keep(new Container(), fy + 0.46);
  string.position.set(fx, fy + eave);
  const span = cart ? 14.5 : Math.min(l.w, 150) * 0.36;
  const sx0 = cart ? -8 : l.w > 120 ? (l.door.x + w.x) / 2 : 0;
  string.addChild(new Graphics().moveTo(sx0 - span - 9, -3).quadraticCurveTo(sx0, 5, sx0 + span + 9, -3).stroke({ color: 0x4a2c17, width: 1.1, alpha: 0.85 }));
  const bulbs = [-1, 0, 1].map((i) => {
    const b = new Container();
    b.position.set(sx0 + i * span, i ? 0.4 : 2);
    const on = new Graphics();
    for (const [r, a] of [[15, 0.12], [11, 0.18], [7.6, 0.26]] as const) on.circle(0, 5.4, r).fill({ color: 0xffb63e, alpha: a });
    on.ellipse(0, 5.4, 4.7, 5.4).fill(0xffd873).stroke({ color: 0xb85c1e, width: 1.1 }).ellipse(0, 6, 2.4, 3.2).fill(0xfffbe0);
    const dead = new Graphics().ellipse(0, 5.4, 4.7, 5.4).fill(0xb3a596).stroke({ color: 0x6b584a, width: 1.1 });
    const cap = new Graphics().roundRect(-2.6, -0.8, 5.2, 2, 0.8).roundRect(-2.2, 9.8, 4.4, 1.6, 0.6).fill(0x4a2c17);
    b.addChild(dead, on, cap);
    string.addChild(b);
    return { b, on, k: 0, pop: 0 };
  });
  string.alpha = 0;
  /** 消えた灯りから、ひとすじの煙 */
  const wisp = (i: number) => puffs4(stage, { x: fx + sx0 + (i - 1) * span, y: fy + eave + 3 }, fy + 0.6, 0.28);

  /* ---- 湯気・煙 */
  let steam: { fx: Fx4; kind: string } | null = null;
  const steamTo = (kind: "" | "lit" | "open" | "thin" | "ash") => {
    if ((steam?.kind ?? "") === kind) return;
    steam?.fx.off();
    steam = null;
    if (!kind) return;
    const at = { x: fx + l.steam.x, y: fy + (cart && kind !== "open" ? -8 : l.steam.y) };
    const size = kind === "open" ? (state.rank === 2 ? 1.15 : 0.95) : kind === "lit" ? 0.95 : 0.42;
    steam = { kind, fx: smoke4(stage, at, { size, step: kind === "lit" ? 1 : 0, z: fy + 0.5 }) };
  };

  /* ---- 窓に浮かぶ料理（会った店だけ形が分かる。近づくと濃くなる）と、のぞいたときに横切る一皿 */
  const hatch = keep(new Container(), fy + 0.4);
  hatch.position.set(fx + w.x, fy + w.y);
  const pane = new Graphics().roundRect(-w.w / 2, -w.h / 2, w.w, w.h, 3).fill(0xffdf9c);
  const hole = new Graphics().roundRect(-w.w / 2, -w.h / 2, w.w, w.h, 3).fill(0xffffff);
  const plate = new Container();
  hatch.addChild(pane, plate, hole);
  plate.mask = hole;
  hatch.alpha = 0;
  let plateKey = "";
  const plateTo = (id: string | null, shade: boolean) => {
    const key = `${id}:${shade}`;
    if (key === plateKey) return;
    plateKey = key;
    for (const c of plate.removeChildren()) c.destroy({ children: true });
    plate.addChild(dish4(id, Math.min(w.w * 0.9, w.h * 1.05), shade ? 0x5a2f14 : undefined));
  };
  /** 窓の中で手を振る店の人 */
  let guest: ReturnType<typeof keeper4> | null = null;
  let pass: { t: number; s: number; steam: Fx4 | null } | null = null;

  /* ---- 看板 */
  const boards = Array.from({ length: Math.max(cart ? 0 : 1, o.signs) }, (_, i) => {
    const p = signAt4(o.at, l, i);
    const b = board4(p.arm);
    b.box.position.set(fx + p.x, fy + p.y);
    keep(b.box, fy + 0.47);
    return { b, now: null as Sign4 | null, turn: -1, next: null as Sign4 | null };
  });
  const p0 = signAt4(o.at, l, 0);

  /* ---- 屋台の置き場: 車輪の跡と、小さな杭（来ていないときも残る） */
  if (cart) {
    const g = keep(new Graphics(), 0, "under");
    for (const y of [3, 13]) for (const [w, a] of [[4.4, 0.1], [2.4, 0.16]] as const) g.moveTo(fx - 34, fy + y).quadraticCurveTo(fx + 40, fy + y, fx + 118, fy + y + 9).stroke({ color: 0x4a3a2c, width: w, alpha: a, cap: "round" });
    const peg = keep(new Graphics(), fy - 1);
    for (const [x, h] of [[-46, 36], [44, 15]] as const) peg.roundRect(fx + x - 2.4, fy - h, 4.8, h + 2, 1.6).fill(0x9a6a3c).stroke({ color: 0x4a2c17, width: 1.1 }).ellipse(fx + x, fy - h, 3.4, 1.8).fill(0xfdfdff);
  }

  /* ---- 戸口の店の人（最後の灯りのあいだ、立て看板をしまう）と、立て看板 */
  const door = { x: fx + l.door.x, y: fy - 1 };
  let host: ReturnType<typeof keeper4> | null = null;
  const stand = keep(new Container(), fy + 9);
  const sandwich = new Graphics()
    .poly([-7.4, 0, -5.6, -19, 5.6, -19, 7.4, 0])
    .fill(0x2f5a4a)
    .stroke({ color: 0x4a2c17, width: 1.8, join: "round" })
    .roundRect(-6.4, -20.6, 12.8, 3.2, 1.4)
    .fill(0xb9793f)
    .stroke({ color: 0x4a2c17, width: 1 });
  for (const x of [-2.6, 0.4, 3.4]) sandwich.moveTo(x, -5.4).quadraticCurveTo(x - 2.2, -8, x, -10.4).quadraticCurveTo(x + 2, -12.6, x, -15).stroke({ color: 0xfff1cf, width: 1.2, cap: "round" });
  stand.addChild(sandwich);
  const wallSide = cart ? 1 : -out;
  const standAt = { x: fx + (cart ? 50 : wallSide * (l.w / 2 - (l.w > 120 ? 6 : -8))), y: fy + 10 };
  stand.alpha = 0;

  /* ---- 珍しい店の飾り: やや珍しい = 色のまたたき、珍しい = 上に星がめぐる */
  const rare: Fx4[] = [];
  const rareTo = (on: boolean) => {
    if (!on) return void rare.splice(0).forEach((x) => x.off());
    if (rare.length || !state.rank) return;
    rare.push(twinkle4(stage, { x: fx, y: fy - 6 }, { w: (cart ? 90 : l.w) * 1.05, h: Math.min(l.h, 120), n: state.rank === 2 ? 8 : 4, color: state.rank === 2 ? 0x9fe8ff : 0xffe27a }));
  };
  /* 見つけた瞬間: 灯りの輪が、雪の上へ広がる */
  const ring = keep(new Graphics(), 0, "under");
  ring.position.set(o.stand[0], o.stand[1] - 10);
  ring.visible = false;

  let v = 0;
  let gateV = 0;
  let found = -1;
  let close = 0;
  let wait = 0;
  let age = 0;
  let packed = 0;
  const stop = stage.tick((dt, now, _lite, calm) => {
    age += dt;
    const open = state.look === "open";
    if (wait > 0) wait -= dt;
    const want = open || (wait > 0 && state.look !== "lit") ? 1 : 0;
    v = calm ? want : to01(v, want, dt / (cart ? 1.1 : 0.6));
    gateV = calm ? (open && state.own && close > 0.2 ? 1 : 0) : to01(gateV, open && state.own && close > 0.2 ? 1 : 0, dt / 0.35);
    if (found >= 0) {
      found += dt;
      const q = clamp(found / 0.75);
      ring.visible = q < 1;
      if (ring.visible) {
        const r = (calm ? 0.7 : ease(q)) * (cart ? 120 : l.w * 1.05);
        ring.clear().ellipse(0, 0, r, r * 0.44).fill({ color: 0xffd36b, alpha: 0.5 * (1 - q) }).stroke({ color: 0xfff1c4, width: 5 * (1 - q) + 1, alpha: 0.95 * (1 - q) });
      }
    }
    /* ふくらんで（0.2秒）戻る */
    const pop = found >= 0 && !calm ? Math.sin(clamp(found / 0.6) * Math.PI) : 0;
    trim(v, gateV);
    if (body) {
      body.visible = v > 0;
      const k = body.texture === Texture.EMPTY ? 0 : l.h / body.texture.height;
      if (k) body.scale.set(k, k * (1 + 0.03 * pop));
    }
    if (lid) lid.visible = v < 1 || gateV < 1;
    if (cart) {
      const e = ease(v);
      if (wagon) {
        wagon.visible = v > 0;
        wagon.alpha = clamp(v * 3);
        wagon.position.set(fx + (1 - e) * 130, fy + (1 - e) * 6 - (calm ? 0 : Math.abs(Math.sin(v * 16)) * 1.6 * (1 - v)));
        wagon.rotation = calm ? 0 : Math.sin(v * 13) * 0.03 * (1 - v);
      }
      string.position.x = fx + (1 - e) * 130;
    }
    /* 軒の灯り: 点くのは左から1つずつ。落ちるのは右から。落ちる前に、いちどまたたく */
    const lamps = open ? state.lamps : 0;
    string.alpha = clamp(v * 2.4 - 1.2);
    bulbs.forEach((x, i) => {
      const lit = i < lamps && v > 0.85 && (calm || open);
      x.pop = Math.max(0, x.pop - dt * 3);
      const was = x.k;
      x.k = calm ? (lit ? 1 : 0) : to01(x.k, lit ? 1 : 0, dt * (lit ? 5 : 1.5));
      if (was === 0 && x.k > 0) x.pop = 1;
      if (was > 0 && x.k === 0) wisp(i);
      const dying = !lit && x.k > 0 && !calm ? 0.55 + 0.45 * Math.sign(Math.sin(now * 0.045 + i)) : 1;
      x.on.alpha = x.k * dying * (calm ? 1 : 0.95 + 0.05 * Math.sin(now * 0.005 + i * 2));
      const s = 1 + 0.35 * Math.sin(x.pop * Math.PI);
      x.b.scale.set(s);
      if (!calm) x.b.rotation = Math.sin(now * 0.0016 + i * 1.3) * 0.06;
    });
    const lightK = v * (0.42 + (0.58 * lamps) / 3);
    warm.power(lightK * (0.66 + 0.34 * Math.max(pop, close)));
    glow.power(v * (0.18 + 0.7 * pop) * (pass ? 0 : 1));
    beam.alpha = lightK * (0.35 + 0.65 * Math.max(pop, close * (state.own ? 1 : 0.35))) * (calm ? 1 : 0.95 + 0.05 * Math.sin(now * 0.005));
    fire.alpha = to01(fire.alpha, state.look === "lit" ? 1 : 0, dt * 1.6) * (calm ? 1 : 0.97 + 0.03 * Math.sin(now * 0.011 + fx));
    ember.alpha = to01(ember.alpha, state.look === "ember" ? 0.95 : 0, dt * 1.2);
    /* 店じまいの支度: 最後の灯りになったら、店の人が戸口に出て、立て看板をしまう */
    const pack = open && state.lamps === 1;
    packed = calm ? (pack ? 1 : 0) : to01(packed, pack ? 1 : 0, dt / 2.6);
    if (pack && !host && !cart) {
      host = keeper4(stage, Math.min(46, l.door.h * 0.86));
      host.body.alpha = 0;
      stage.put(host.body, "things", fy + 8.6);
    }
    if (host) {
      const q = clamp(packed / 0.45);
      const back = clamp((packed - 0.5) / 0.5);
      const x = door.x + (standAt.x - door.x) * (q - back) * 0.72;
      host.body.position.set(x, door.y + 7 * (q - back));
      host.body.alpha = open ? clamp(packed * 6) * (packed >= 1 ? 0.92 : 1) : Math.max(0, host.body.alpha - dt * 3);
      if (!calm && packed > 0 && packed < 1) host.body.rotation = Math.sin(now * 0.012) * 0.05;
    }
    const carry = clamp((packed - 0.5) / 0.5);
    const up = clamp(v * 2 - 1);
    stand.position.set(standAt.x + (door.x - standAt.x) * carry * 0.8, standAt.y - 5 * Math.sin(carry * Math.PI));
    stand.alpha = up * (1 - clamp((carry - 0.7) / 0.3));
    stand.scale.set(1, 0.4 + 0.6 * ease(up));
    /* 窓 */
    if (pass) {
      plate.alpha = 1;
      pass.t += dt;
      const q = clamp(pass.t / pass.s);
      /* まん中でゆっくりになる */
      const x = (q - 0.5) * 2;
      plate.position.set((calm ? 0 : Math.sign(x) * Math.abs(x) ** 2.4) * (w.w * 0.5 + w.h * 0.6), w.h * 0.06 - (calm ? 0 : Math.abs(Math.sin(pass.t * 9)) * 0.8));
      hatch.alpha = clamp(pass.t / 0.14) * clamp((pass.s - pass.t) / 0.2);
      pane.alpha = l.bare ? 0 : l.shut ? 0.42 : 0.95;
      if (q >= 1) {
        pass.steam?.off();
        pass = null;
        plateKey = "";
      }
    } else {
      plateTo(state.dish, !state.own);
      plate.position.set(0, w.h * 0.06);
      if (!calm) plate.rotation = Math.sin(now * 0.0022) * 0.04;
      plate.alpha = guest ? 0 : 0.86;
      hatch.alpha = cart ? 0 : guest ? 1 : v * close;
      /* もとからある建物は、窓の灯りが絵に描いてあるので、板を重ねない（色の違う四角に見えた） */
      pane.alpha = l.shut ? (guest && !l.bare ? 0.42 : 0) : guest ? 0.95 : 0.78;
      if (guest) {
        guest.body.position.x = calm ? 0 : Math.sin(now * 0.008) * 2.2;
        guest.body.rotation = calm ? 0 : Math.sin(now * 0.008) * 0.1;
      }
    }
    /* 看板: 風で小さく揺れる。面が替わったら、くるりと裏返る */
    for (const [i, x] of boards.entries()) {
      const c = inner(x.b);
      c.swing.rotation = calm ? 0 : Math.sin(now * 0.0017 + fx + i) * (open ? 0.07 : 0.03);
      if (x.turn < 0) continue;
      x.turn += dt / 0.75;
      const q = clamp(x.turn);
      if (q >= 0.5 && x.next) {
        x.b.set(x.next);
        x.now = x.next;
        x.next = null;
        burst4(stage, { x: fx + p0.x, y: fy + p0.y + 12 + i * 27 }, { n: 7, r: 26, color: 0xffe27a });
      }
      c.face.scale.set(calm ? 1 : Math.max(0.04, Math.abs(Math.cos(q * Math.PI))), 1);
      x.b.box.scale.set(calm ? 1 : 1 + 0.35 * Math.sin(q * Math.PI));
      if (q >= 1) {
        x.turn = -1;
        c.face.scale.set(1);
        x.b.box.scale.set(1);
      }
    }
  });

  return {
    board: { x: fx + p0.x, y: fy + p0.y + 12 },
    to(look, lamps, s, snap = age < 0.05) {
      const was = state.look;
      Object.assign(state, s, { look, lamps });
      if (cart && look === "open") wagonOf(s.rank === 2);
      if (snap && look !== was) {
        v = look === "open" ? 1 : 0;
        for (const [i, b] of bulbs.entries()) b.k = look === "open" && i < lamps ? 1 : 0;
        fire.alpha = look === "lit" ? 1 : 0;
        packed = look === "open" && lamps === 1 ? 1 : 0;
      } else if (was === "open" && look !== "open") wait = 0.75;
      steamTo(look === "lit" ? "lit" : look === "open" ? (lamps === 1 ? "thin" : "open") : look === "ember" ? "ash" : "");
      rareTo(look === "open");
    },
    find() {
      if (found >= 0 && found < 0.8) return;
      found = 0;
      burst4(stage, { x: fx, y: fy - Math.min(l.h, 110) * 0.62 }, { n: state.rank === 2 ? 16 : 9, r: state.rank === 2 ? 84 : 62, color: state.rank === 2 ? 0x9fe8ff : 0xffd34d });
      puffs4(stage, { x: fx + l.steam.x, y: fy + l.steam.y }, fy + 0.6);
    },
    near: (n) => (close = clamp(n)),
    signs(list, snap) {
      for (const [i, x] of boards.entries()) {
        const s = list[i] ?? { dish: null, face: "new" as const };
        const cur = x.next ?? x.now;
        if (cur && cur.face === s.face && cur.dish === s.dish) continue;
        if (!x.now || snap) {
          x.b.set(s);
          x.now = s;
        } else {
          x.next = s;
          x.turn = 0;
        }
      }
    },
    pass(id, s) {
      plateTo(id, false);
      pass?.steam?.off();
      pass = { t: 0, s, steam: smoke4(stage, { x: fx + w.x, y: fy + w.y - w.h * 0.2 }, { size: 0.4, z: fy + 0.52 }) };
    },
    greet(on) {
      if (!on || cart) {
        guest?.off();
        guest = null;
      } else if (!guest) {
        guest = keeper4(stage, w.h * 1.5);
        guest.body.position.set(0, w.h * 0.95);
        guest.body.mask = hole;
        hatch.addChild(guest.body);
      }
    },
    off() {
      stop();
      guest?.off();
      guest = null;
      steamTo("");
      rareTo(false);
      pass?.steam?.off();
      warm.off();
      glow.off();
      host?.off();
      if (body) body.mask = null;
      if (lid) lid.mask = null;
      for (const x of [body, lid, wagon, ...kids]) if (x && !x.destroyed) x.destroy({ children: true });
    },
  };
}

/** 店と席の場面が足したものの札（部屋に重なるものを透かすときに、外す） */
export const OWN4 = "ge-own";

/** ひとかたまりの湯気が、ぽわっと上がる */
export function puffs4(stage: Stage4, at: P4, z: number, k = 1): void {
  if (stage.calm()) return;
  const box = new Container();
  box.label = OWN4;
  box.position.set(at.x, at.y);
  const drop = stage.put(box, "things", z);
  const list = Array.from({ length: stage.lite() ? 3 : 6 }, (_, i) => {
    const g = new Graphics().circle(0, 0, 9 + (i % 3) * 3).fill({ color: 0xffffff, alpha: 0.75 });
    /* 動きはじめる前の1コマだけ、もとの大きさで出ていた */
    g.visible = false;
    box.addChild(g);
    return { g, x: (i - 2.5) * 9, d: i * 0.05 };
  });
  let t = 0;
  const stop = stage.tick((dt) => {
    t += dt;
    if (t > 1.1) {
      stop();
      drop();
      return;
    }
    for (const p of list) {
      const q = clamp((t - p.d) / 0.85);
      p.g.visible = q > 0;
      p.g.position.set(p.x * ease(q) * k, -46 * ease(q) * k);
      p.g.scale.set((0.35 + 0.95 * ease(q)) * k);
      p.g.alpha = (1 - q * q) * Math.min(1, 0.15 + q * 3);
    }
  });
}

/** 主人公の頭の上に、ひとつ跳ねる印（歩いたままでも出る） */
export function mark4(stage: Stage4, kind: "find" | "smell" | "good" | "miss", up = 74): () => void {
  const g = new Graphics();
  const INK = 0x4a2f1b;
  if (kind === "find") {
    for (const [c, k] of [[INK, 5.5], [0xffd34d, 0]] as const) {
      g.poly([-3.6, -20, 3.6, -20, 2, -4, -2, -4]).fill(c).stroke({ color: c, width: 2 + k, join: "round" });
      g.circle(0, 3, 2.4).fill(c).stroke({ color: c, width: 1.5 + k });
    }
  } else if (kind === "miss") {
    for (const [c, k] of [[INK, 8], [0xbfd4e8, 3.6]] as const) {
      g.moveTo(-5.5, -13).quadraticCurveTo(-5, -20, 1, -20).quadraticCurveTo(7, -19, 5.5, -13).quadraticCurveTo(4, -9.5, 0.5, -6.5).stroke({ color: c, width: k, cap: "round", join: "round" });
      g.circle(0.4, 1, k * 0.34 + 1).fill(c);
    }
  } else if (kind === "good") {
    for (const [c, k] of [[INK, 6], [0xffd34d, 2.6]] as const) {
      g.moveTo(-6, 0).lineTo(-6, -17).lineTo(8, -20).lineTo(8, -4).stroke({ color: c, width: k, cap: "round", join: "round" });
      g.ellipse(-9, 0, 4, 3).fill(c).stroke({ color: c, width: k * 0.5 });
      g.ellipse(5, -4, 4, 3).fill(c).stroke({ color: c, width: k * 0.5 });
    }
  } else
    for (const [c, k] of [[0xffffff, 6.5], [0xe58a2f, 3]] as const)
      for (const x of [-7, 1, 9]) g.moveTo(x, 2).quadraticCurveTo(x - 6, -4, x, -9).quadraticCurveTo(x + 6, -14, x, -19).stroke({ color: c, width: k, cap: "round" });
  const drop = stage.put(g, "over");
  let t = 0;
  let over = false;
  const off = () => {
    if (over) return;
    over = true;
    stop();
    drop();
  };
  const T = kind === "find" ? 0.95 : 1.15;
  const stop = stage.tick((dt, _n, _l, calm) => {
    t += dt;
    if (t >= T) return off();
    const m = stage.me();
    const q = clamp(t / 0.2);
    const k = calm ? 1 : q < 1 ? ease(q) * 1.3 : 1.3 - 0.3 * clamp((t - 0.2) / 0.12);
    g.position.set(m.x, m.y - up - (calm ? 0 : 7 * Math.abs(Math.sin(clamp(t / 0.55) * Math.PI))));
    g.scale.set(k);
    g.alpha = clamp((T - t) / 0.2);
  });
  return off;
}
