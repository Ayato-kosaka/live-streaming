/**
 * **名所写真家の、段の進みかた。**（VU-105 の表の1〜9・外れ・ランタンが消えているとき・途中からの続き）
 *
 * 画面の部品（`Photo4.tsx`）からは、押した・板が前に来た、だけを受け取り、出すもの（字の部品）だけを返す。絵は `draw.ts`、
 * 置き場と合図の数は `geo.ts`。
 *
 * - 時計は `stage.tick` の `dt` で進める。板・会話が前に来たら（`away`）止まり、閉じたら続きから。**押した時刻は、いま見えている
 *   枠の時刻**（遅い端末でも、見えたとおりに撮れる）
 * - 口の答えを待つあいだは、霧の中のゆらぎ・渦のどちらかが動いている（止まった画にしない）
 */

import type { Texture } from "pixi.js";
import { now4 } from "../../clock4";
import { ISLAND4 } from "../../district";
import { HUD4 } from "../../hud4";
import type { Body4, Res4 } from "../../api4";
import { towerOf, type Shot4, type Tower4View } from "../../screens/place/fields4";
import { steady4 } from "../../screens/place/steady4";
import { emit } from "../../act/bus";
import type { Goal4 } from "../../goal4";
import { nameOfKey4 } from "../../name4";
import { shortName4 } from "../../say4";
import { why4, type Op4 } from "../../why4";
import type { Why4 } from "../../api4";
import type { Moving4, Point4, Stage4 } from "../stage";
import { setScene4 } from "../tier4";
import { Deck, RISE, type Spot } from "./draw";
import { LINE, arcAt, camAt, lampsOf, lightOf, nearest, runClock, sayOf, signalAt, wobbles, type Pt } from "./geo";

/** 塔の戸口と、てっぺん（島の点） */
const TOWER = ISLAND4.homes!.find((h) => h.id === "tower")!;

export type Phase = "off" | "climb" | "aim" | "cast" | "shoot" | "show";
export type Ui = {
  phase: Phase;
  /** 投げられるか（灯ったランタンがあり、影が居る） */
  can: boolean;
  /** 影を選んである（はじめは、どれにも輪を付けない。自分で選ぶ） */
  picked: boolean;
  /** まだ撮れる名所が無く、布をかぶった名所がある（決めるボタンが「布を外しに行く」になる） */
  veil: boolean;
  /** まだ撮れる名所が無く、布は外れて話の途中（決めるボタンが「話を聞きに行く」になる） */
  hear: boolean;
  tell: string | null;
  /** 読み上げだけの1行（選んだ影） */
  read: string;
  name: { name: string; stars: number; line: string; fresh: boolean; light?: string; lights?: readonly string[] } | null;
};
export const OFF: Ui = { phase: "off", can: false, picked: false, veil: false, hear: false, tell: null, read: "", name: null };

/** はじめて影の前に立った人への、ひとこと（選んだら消す） */
const PICK = "気になる影に、触れてください。";
const WISH = "依頼の名所も、この中にいます。";
/** 前の版のサーバーが答えているあいだ（影の並びが返らない。配り替えの数分だけ）の1行 */
const SOON = "準備中です。少し待ってください。";
/** ランタンがぜんぶ消えているときの1行。うしろに、次の灯りまでの長さが続く */
const DARK = "灯りがともると、また撮れます。";
const darkLine = (ms: number): string => `${DARK}${ms > 60_000 ? `次の灯りまで、あと${Math.ceil(ms / 60_000)}分です。` : "もうすぐともります。"}`;
/** 撮っている途中で「戻る」を押した人への確かめと、それが効く長さ（秒） */
const BACK = "もう一度戻ると、塔を降ります。";
const SURE_S = 3;

/** 断りの1行（字は `why4.ts` の1枚） */
const whyOf = (why: Why4, op: Op4): string => why4(op, why);
/** 名所は建ったのに、まだ見えないわけ。布をかぶった名所を先に、なければ話の途中の名所を、名前で言う（V-G02-6） */
function veilWhy4(veils: Tower4View["veils"]): string {
  const v = veils?.find((x) => x.state === "veil") ?? veils?.[0];
  const name = shortName4(nameOfKey4(`l:${v?.id}`, "名所"));
  return v?.state === "veil" ? `${name}の布を外すと、ここから撮れます。` : `${name}の話を聞き終えると、ここから見えます。`;
}
const dayOf = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");
const builtArt = (id: string) => `/game/lo/plot/${id}-built.webp`;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (p: number) => p * p * (3 - 2 * p);

export type Host = {
  call: (b: Body4) => Promise<Res4>;
  route: (to: Goal4) => void;
  /** 名所の物語の続きへ（話す相手の所まで歩く） */
  story: (chapter: string) => void;
  ui: (u: Ui) => void;
  end: () => void;
  /** 枠が影に重なった・離れた（「撮る」を光らせる。毎フレームではなく、替わったときだけ） */
  hot: (on: boolean) => void;
  /** 撮り終えた回数が増えた */
  took: () => void;
  /** 撮影の依頼が、まだ終わっていないか */
  wish: () => boolean;
  /** スタミナが足りない（数と、足す道を出す） */
  weary: () => void;
};

export class Play4 {
  private deck: Deck;
  private ui: Ui = { ...OFF, phase: "climb" };
  private p: Tower4View;
  private jobs = new Set<{ t: number; T: number; f?: (p: number) => void; ok: () => void }>();
  private offs: (() => void)[] = [];
  private shot: ((ms?: number) => void) | null = null;
  private move: Moving4 | null = null;
  private away = false;
  private dead = false;
  /** 狙っている影 */
  private aim: number | null = null;
  private free = 0;
  private lampT = 0;
  /** 撮っている1回 */
  private run: { spot: Spot; play: NonNullable<Tower4View["play"]>; t: number; n: number; hold: number; on: boolean; best: boolean; bad: Res4 | null; chain: Promise<unknown>; full: () => void } | null = null;
  private skip: (() => void) | null = null;
  private zoom = 1;
  /** 撮っている途中の「戻る」の確かめが、効いている残り（秒）と、その前に出ていた字 */
  private sure = 0;
  private was: string | null = null;
  /** 段が替わった直後の押しを読まない（「撮る」は、投げる・撮る・先へ、で同じ所に出る。続けて押した指で、次の段まで進めない） */
  private hand = steady4();

  constructor(
    private stage: Stage4,
    p: Tower4View,
    private host: Host,
  ) {
    this.p = p;
    this.deck = new Deck(stage, (p.veils ?? []).filter((v) => v.state === "veil").map((v) => v.id), !p.ready, p.pool === 0);
    this.deck.lampTo = this.lamps();
    this.deck.dropPrints();
    this.offs.push(stage.tick((dt) => this.step(dt)), stage.pointer((e) => this.touch(e)));
    const key = (e: KeyboardEvent) => this.key(e);
    window.addEventListener("keydown", key, true);
    this.offs.push(() => window.removeEventListener("keydown", key, true));
    void this.main();
  }

  /* ------------------------------------------------------------ 口の外から */

  see(p: Tower4View): void {
    this.p = p;
    if (this.ui.phase === "aim") this.refresh();
  }
  pause(on: boolean): void {
    this.away = on;
  }
  off(): void {
    if (this.dead) return;
    this.dead = true;
    for (const f of this.offs) f();
    this.move?.stop();
    this.stage.aloft(false);
    this.shot?.(0);
    this.deck.off();
    this.jobs.clear();
  }

  /* ------------------------------------------------------------ 時間 */

  /** ゲームの時間で待つ（`f` があれば、そのあいだ毎フレーム 0〜1 を渡す） */
  private wait(s: number, f?: (p: number) => void): Promise<void> {
    return new Promise((ok) => {
      if (!this.dead) this.jobs.add({ t: 0, T: Math.max(0.001, s), f, ok });
    });
  }
  private set(u: Partial<Ui>): void {
    if (u.phase && u.phase !== this.ui.phase) this.hand.turn();
    this.ui = { ...this.ui, ...u };
    if (!this.dead) this.host.ui(this.ui);
  }
  private step(dt: number): void {
    if (this.dead) return;
    /* 板や会話が前に来ているあいだは止める（眺めは、そのまま後ろに見えている） */
    if (this.away) return this.deck.place();
    for (const j of [...this.jobs]) {
      j.t += dt;
      const p = clamp(j.t / j.T);
      j.f?.(p);
      if (p >= 1) {
        this.jobs.delete(j);
        j.ok();
      }
    }
    if (this.dead) return;
    if (this.sure > 0 && (this.sure -= dt) <= 0 && this.ui.tell === BACK) this.set({ tell: this.was });
    const me = this.stage.me();
    const foot = this.stage.toScreen(me);
    this.deck.hand = { x: foot.x, y: foot.y - 44 * this.stage.scale() };
    this.lampT -= dt;
    if (this.lampT <= 0) {
      this.lampT = 0.25;
      this.light();
    }
    if (this.run) this.finder(dt);
    this.deck.ring.show += ((this.ui.phase === "aim" && this.ui.can && this.aim !== null ? 1 : 0) - this.deck.ring.show) * (1 - Math.exp(-dt * 12));
    if (this.ui.phase === "aim") this.follow(dt);
    this.deck.step(dt, this.aim);
  }

  /* ------------------------------------------------------------ ランタン */

  private lamps(): number[] {
    const c = this.p.chances;
    const every = c.everyMs ?? 360_000;
    const backs = c.backs ?? Array.from({ length: c.size - c.free }, (_, i) => (c.nextAt ?? now4() + every) + i * every);
    return lampsOf(c.size, backs, every, now4());
  }
  /** 灯りの数を、いまの時刻に合わせる。灯った瞬間に、霧が引いて影が寄る */
  private light(): void {
    const v = this.lamps();
    const free = v.filter((x) => x >= 1).length;
    if (this.ui.phase !== "cast") this.deck.lampTo = v;
    const up = free > this.free;
    const was = this.free;
    this.free = free;
    if (this.ui.phase !== "aim") return;
    if (up && was < this.p.chances.size) {
      emit({ id: "lampOn" });
      this.deck.burst(this.deck.lampAt(free - 1), 9, 0xffd34d, 60);
      this.deck.lampHop(free - 1);
    }
    if (up || free !== was || (free < 1 && this.ui.tell?.startsWith(DARK))) this.refresh();
  }

  /* ------------------------------------------------------------ 登る・降りる */

  private look(): void {
    const m = this.stage.me();
    this.stage.face({ x: m.x, y: m.y - 100 });
  }
  private async main(): Promise<void> {
    const { stage, deck } = this;
    const quick = !!this.p.play;
    const near = stage.scale();
    const { h: H } = stage.size();
    this.zoom = clamp(H * 0.15, 84, 132) / (60 * near);
    this.look();
    emit({ id: "climb" });
    this.set({ phase: "climb" });
    const k = quick ? 0.55 : 1;
    this.shot = stage.shot({ at: { x: TOWER.x, y: TOWER.y - TOWER.h + 110 }, fy: 0.5, ms: 1150 * k, zoom: 1.05 });
    deck.root.visible = true;
    this.only(false);
    await this.wait(0.72 * k);
    await this.wait(0.42 * k, (p) => deck.sweep(p));
    this.onDeck();
    this.only(true);
    if (quick) {
      await Promise.all([this.wait(0.45, (p) => deck.sweep(1 + p)), this.resume(this.p.play!)]);
      return;
    }
    this.refresh(true);
    await this.wait(0.66, (p) => deck.sweep(1 + p));
    this.toAim();
  }
  /** 霧だけを見せる（登っている途中は、島の上に霧だけ） */
  private only(all: boolean): void {
    for (const c of this.deck.root.children.slice(0, -1)) c.visible = all;
    if (all) this.deck.finderAt(null);
  }
  private onDeck(): void {
    const { stage } = this;
    stage.aloft(true);
    /* 狭い画面では、主人公を少し左に。構えたカメラが「撮る」に隠れない */
    const { w } = stage.size();
    const aside = w < 600 ? w * 0.075 : 0;
    this.shot = stage.shot({ at: () => ({ x: stage.me().x + aside / Math.max(0.2, stage.scale()), y: stage.me().y }), fy: LINE.feet, zoom: this.zoom, ms: 0 });
    this.look();
  }
  leave(to?: Goal4 | { story: string }): void {
    if (this.ui.phase !== "aim" && this.ui.phase !== "shoot") return;
    /* 撮っている途中で降りる: 撮った回は口が持っている。次に登ると、その影の前から続く（V-C06-13） */
    if (this.run) this.host.hot(false);
    this.run = null;
    this.finger = null;
    this.deck.finderAt(null);
    this.set({ phase: "climb", tell: null, can: false, picked: false, veil: false, hear: false });
    emit({ id: "close" });
    void (async () => {
      await this.wait(0.36, (p) => this.deck.sweep(p));
      this.stage.aloft(false);
      this.only(false);
      const top = this.stage.shot({ at: { x: TOWER.x, y: TOWER.y - TOWER.h + 110 }, fy: 0.5, ms: 0, zoom: 1.05 });
      this.shot = top;
      this.move?.stop();
      top(620);
      await this.wait(0.42, (p) => this.deck.sweep(1 + p));
      await this.wait(0.2);
      this.host.end();
      if (!to) return;
      if ("story" in to) return this.host.story(to.story);
      /* 行き先へ、そのまま歩き出す（指を出せば止まる。足あとは、終わるまで残る。`errand4.ts`） */
      this.host.route(to);
      const at = to.place.startsWith("plot:") ? ISLAND4.plotSites.find((x) => x.id === to.place.slice(5))?.stand : null;
      if (at) void this.stage.goTo({ x: at[0], y: at[1] });
    })();
  }

  /** 端末の戻る・Esc。閉じられない段なら false（戻るの段は残る） */
  back(): void | false {
    if (this.dead || this.away) return false;
    /* 撮っている途中は、使ったスタミナと回が残っている。1度目は確かめるだけで、続けて押したら降りる */
    if (this.ui.phase === "shoot" && this.sure <= 0) {
      this.sure = SURE_S;
      this.was = this.ui.tell;
      this.set({ tell: BACK });
      emit({ id: "deny" });
      return false;
    }
    if (this.ui.phase === "aim" || this.ui.phase === "shoot") return this.leave();
    if (this.ui.phase === "show") this.skip?.();
    return false;
  }

  /* ------------------------------------------------------------ 狙う */

  private toAim(): void {
    this.free = this.lamps().filter((x) => x >= 1).length;
    this.set({ phase: "aim", picked: this.aim !== null });
    this.refresh();
    /* どの影にも輪を付けない（はじめから1つ選んであると、選ばずに「撮る」だけを押す遊びになる）。はじめての人にだけ、ひとこと */
    if (this.ui.can && this.p.dex === 0 && !this.ui.tell) this.set({ tell: PICK });
    /* 依頼の名所は、必ずこの中に居る（V-G02-9）。どの影かは言わない（形を見て選ぶのが遊び） */
    else if (this.ui.can && this.host.wish() && !this.ui.tell) this.set({ tell: WISH });
  }
  /** 選ばずに決めるボタンを押したときの影（もう見えているうちの、いちばん手前） */
  private nearSpot(): Spot | undefined {
    const seen = this.deck.spots.filter((s) => s.born > 0.5);
    return [...(seen.length ? seen : this.deck.spots)].sort((a, b) => b.v.y - a.v.y)[0];
  }
  /** いまの機会と影に合わせる */
  private refresh(first = false): void {
    const list = [...(this.p.shades ?? []), ...(this.p.play?.shade ? [this.p.play.shade] : [])];
    const dark = this.lamps().every((x) => x < 1);
    this.deck.murkTo = dark || !list.length ? 1 : 0;
    if (first) this.deck.murk = this.deck.murkTo;
    const made = this.deck.sync(list, this.run?.spot.v.i ?? null);
    made.forEach((s, k) => void this.wait(0.12 + k * RISE).then(() => emit({ id: "shade", kira: s.v.kira > 1 })));
    const can = !dark && list.length > 0 && this.p.open;
    if (this.ui.phase === "aim" && can !== this.ui.can) this.set({ can });
    if (this.aim !== null && !this.deck.spot(this.aim)) {
      this.aim = null;
      if (this.ui.picked) this.set({ picked: false, tell: null });
    }
    const veiled = (this.p.veils ?? []).some((v) => v.state === "veil");
    const veil = this.p.open && this.p.pool === 0 && veiled;
    if (this.ui.phase === "aim" && veil !== this.ui.veil) this.set({ veil });
    const none = this.p.ready && this.p.pool === 0 && !veiled;
    const hear = this.p.open && none && !!this.p.veils?.length;
    if (this.ui.phase === "aim" && hear !== this.ui.hear) this.set({ hear });
    const tell = veil ? veilWhy4(this.p.veils) : !this.p.open ? "名所写真家を始めると、ここから名所を撮れます。" : !this.p.ready ? "島に名所が建つと、ここから見えます。" : none ? veilWhy4(this.p.veils) : !this.p.shades ? SOON : null;
    /* 灯りを使い切った: 何を待てばよいかを、次の灯りまでの長さといっしょに（前は霧が濃くなるだけで、理由が分からなかった） */
    const next = Math.min(...(this.p.chances.backs ?? []), this.p.chances.nextAt ?? Infinity);
    const wait = !tell && dark && list.length ? darkLine(next - now4()) : null;
    if (this.ui.phase !== "aim") return;
    if (tell || wait) {
      if ((tell ?? wait) !== this.ui.tell) this.set({ tell: tell ?? wait });
    } else if (this.ui.tell?.startsWith(DARK) || this.ui.tell === SOON) this.set({ tell: null });
  }
  private spotsAt() {
    return this.deck.spots.filter((s) => s.born > 0).map((s) => ({ i: s.v.i, ...this.deck.mid(s), w: s.w, h: s.h }));
  }
  private put(i: number, quiet = false): void {
    if (this.aim === i) return;
    this.aim = i;
    const s = this.deck.spot(i);
    if (!s) return;
    /* 選んだ影の光と、狙いやすさを1行で（選ぶたびに替わる。名所が1つの島でも、残る1枚は光でちがう） */
    this.set({ picked: true, tell: `${sayOf(s.v)}${s.v.had ? "もう撮った光です。" : ""}`, read: this.readOf(s) });
    this.deck.ring.t = 0;
    /* 輪がまだ出ていなければ、はじめから影の上に出す（画面の角から飛んでこないように） */
    if (this.deck.ring.show < 0.1) Object.assign(this.deck.ring, this.deck.mid(s));
    s.shake = 0.45;
    if (!quiet) emit({ id: "aimOn" });
  }
  /** 輪が、付いた影について行く（指で動かしているあいだは、指の分だけ動く） */
  private follow(dt: number): void {
    const r = this.deck.ring;
    const s = this.aim === null ? undefined : this.deck.spot(this.aim);
    r.on = !!s && (!this.finger?.moved || this.finger.lock);
    if (s && (!this.finger?.moved || this.finger.lock)) {
      const m = this.deck.mid(s);
      const k = this.stage.calm() ? 1 : 1 - Math.exp(-dt * 22);
      r.x += (m.x - r.x) * k;
      r.y += (m.y - r.y) * k;
      const R = clamp(Math.max(s.w, s.h) * 0.56, 34, 92);
      r.r += (R - r.r) * k;
    } else if (this.finger) {
      r.x = this.finger.rx;
      r.y = this.finger.ry;
      r.r += (38 - r.r) * (1 - Math.exp(-dt * 16));
    }
  }

  private finger: { id: number; x: number; y: number; rx: number; ry: number; moved: boolean; lock: boolean; tap: number; was: number | null } | null = null;
  private touch(e: Point4): void {
    if (this.dead || this.away) return;
    if (this.ui.phase === "shoot") {
      if (e.type === "down") this.press();
      return;
    }
    if (this.ui.phase === "show") {
      if (e.type === "down") this.skip?.();
      return;
    }
    if (this.ui.phase !== "aim") return;
    if (e.type === "down") {
      if (this.finger) return;
      if (!this.ui.can) return this.dark({ x: e.sx, y: e.sy });
      if (this.veil({ x: e.sx, y: e.sy })) return;
      const hit = nearest({ x: e.sx, y: e.sy }, this.spotsAt());
      const was = this.aim;
      if (hit >= 0) this.put(hit);
      const s = this.aim === null ? null : this.deck.spot(this.aim);
      const m = s ? this.deck.mid(s) : { x: e.sx, y: e.sy };
      this.finger = { id: e.id, x: e.sx, y: e.sy, rx: m.x, ry: m.y, moved: false, lock: true, tap: hit, was };
      return;
    }
    const f = this.finger;
    if (!f || f.id !== e.id) return;
    if (e.type === "move") {
      if (!f.moved && Math.hypot(e.sx - f.x, e.sy - f.y) < 9) return;
      f.moved = true;
      /* 指の動きの 1.5 倍（画面の下半分の親指で、遠い影まで届く） */
      const { W, H } = this.deck;
      f.rx = clamp(f.rx + (e.sx - f.x) * 1.5, 24, W - 24);
      f.ry = clamp(f.ry + (e.sy - f.y) * 1.5, H * 0.24, H * 0.72);
      f.x = e.sx;
      f.y = e.sy;
      const i = nearest({ x: f.rx, y: f.ry }, this.spotsAt());
      f.lock = i >= 0;
      if (i >= 0) this.put(i);
      return;
    }
    this.finger = null;
    if (e.type === "cancel") return;
    /* 影に重ねて離した・もう選んである影をもう一度押した → 投げる */
    if (f.moved ? f.lock : f.tap >= 0 && f.tap === f.was) return void this.cast();
  }
  /** 灯りが無いとき: 影へ手を伸ばしても届かない。消えたランタンが揺れ、肩を落とす */
  private dark(p: Pt): void {
    if (this.veil(p)) return;
    if (!this.deck.spots.length || !this.p.open) return;
    emit({ id: "deny" });
    this.refresh();
    this.deck.lampHop(this.free);
    this.move?.stop();
    this.move = this.stage.body("down", { ms: 900 });
    void this.move.done.then(() => this.ui.phase === "aim" && this.look());
  }
  /** 布をかぶった名所に触れた: 降りて、そこへの足あとを出す */
  private veil(p: Pt): boolean {
    const v = (this.p.veils ?? []).filter((x) => x.state === "veil");
    const { W, H } = this.deck;
    const alone = this.p.pool === 0;
    if (!v.length || p.y < H * (alone ? 0.5 : 0.62) || p.y > H * 0.8) return false;
    if (!alone && (p.x < W * 0.26 || p.x > W * 0.74)) return false;
    this.toVeil(v[v.length > 1 && p.x > W / 2 ? 1 : 0].id);
    return true;
  }
  /** 選んだ影を、見えない人にも伝える（遠さ・大きさ・きらめき・何番目か・残りの回数） */
  private readOf(s: Spot): string {
    const all = [...this.deck.spots].sort((a, b) => a.x - b.x);
    const far = s.v.far === 1 ? "沖の" : s.v.far === -1 ? "手前の" : "";
    const size = s.v.size > 2 ? "大きな" : s.v.size < 2 ? "小さな" : "";
    return `${far}${lightOf(s.v).name}の光の${size}${s.v.kira ? "きらめく" : ""}影。左から${all.indexOf(s) + 1}つ目、${all.length}つのうち。あと${this.free}回撮れます`;
  }
  /** 塔を降りて、布をかぶった名所へ歩き出す */
  private toVeil(id: string): void {
    if (!ISLAND4.plotSites.some((x) => x.id === id)) return;
    emit({ id: "press" });
    this.leave({ place: `plot:${id}` });
  }
  /** 右下のボタン（選んだ影へ投げる・シャッター） */
  main4(): void {
    if (this.dead || this.away) return;
    if (this.ui.phase === "aim") {
      const v = this.ui.veil ? (this.p.veils ?? []).find((x) => x.state === "veil") : undefined;
      if (v) this.toVeil(v.id);
      else if (this.ui.hear) {
        emit({ id: "press" });
        this.leave({ story: `landmark:${this.p.veils![0].id}` });
      }
      else if (this.aim === null) {
        /* まだ選んでいない: 手前の影に輪を付けるところまで（いきなり投げない） */
        const near = this.ui.can ? this.nearSpot() : undefined;
        if (near) this.put(near.v.i);
      } else void this.cast();
    } else if (this.ui.phase === "shoot") this.press();
    else if (this.ui.phase === "show") this.skip?.();
  }
  private key(e: KeyboardEvent): void {
    if (this.dead || this.away || e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (el?.closest?.("button") && (e.key === "Enter" || e.key === " ")) return;
    const go = e.key === "Enter" || e.key === " ";
    const way = e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : 0;
    if (!go && !way) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (go) {
      if (!e.repeat) this.main4();
      return;
    }
    if (this.ui.phase !== "aim" || !this.ui.can) return;
    const xs = [...this.deck.spots].sort((a, b) => a.x - b.x);
    const k = xs.findIndex((s) => s.v.i === this.aim);
    if (xs.length) this.put(xs[(k + way + xs.length) % xs.length].v.i);
  }

  /* ------------------------------------------------------------ 投げる */

  private deny(text: string): void {
    emit({ id: "deny" });
    this.set({ tell: text });
    void this.wait(3.2).then(() => this.ui.tell === text && this.set({ tell: null }));
  }
  private async cast(): Promise<void> {
    const s = this.aim === null ? undefined : this.deck.spot(this.aim);
    if (this.ui.phase !== "aim" || !this.ui.can || !s || !this.hand.ok()) return;
    if (!this.p.canPay) {
      emit({ id: "deny" });
      return this.host.weary();
    }
    if (this.p.playsLeft < 1) return this.deny(whyOf("quota", "photo.start"));
    const { deck, stage } = this;
    this.finger = null;
    /* 灯っているいちばん右のランタンの光が、手元へ跳んで、影へ飛ぶ */
    const lamp = Math.max(0, this.free - 1);
    this.set({ phase: "cast", tell: null });
    const from = deck.lampAt(lamp);
    if (this.p.guide < 1) deck.lampTo = deck.lampTo.map((v, i) => (i === lamp ? 0 : v));
    deck.lampHop(lamp);
    emit({ id: "cast" });
    const answer = this.host.call({ type: "photo.start", shade: s.v.i });
    this.aimBody("toss", s);
    await this.wait(0.2, (p) => deck.glowAt({ x: from.x + (deck.hand.x - from.x) * ease(p), y: from.y + (deck.hand.y - 26 - from.y) * ease(p) - Math.sin(p * Math.PI) * 22 }, 0.8 + 0.3 * p));
    let n = 0;
    await this.wait(0.5, (p) => {
      const q = arcAt(deck.hand, deck.mid(s), ease(p) * 0.35 + p * 0.65);
      deck.glowAt(q, 1.1 - 0.45 * p);
      if (++n % 2) deck.trail(q);
    });
    deck.glowAt(null);
    deck.ripple(s, 0xfff3c4);
    s.shake = 1;
    emit({ id: "shade", kira: s.v.kira > 1 });
    this.aimBody("aim", s);
    /* 霧に包まれ、カメラが寄る。ゆらぎのあいだに答えが届く */
    s.mistTo = 1;
    for (const o of deck.spots) if (o !== s) o.to = 0.24;
    const a = { ...deck.cam };
    let r: Res4 | null = null;
    void answer.then((x) => (r = x));
    const guess = deck.close(s, { x: 0.5, y: 0.5 }, this.p.look);
    await this.wait(0.5, (p) => deck.camMix(a, guess, p));
    const play = await this.quiver(s, () => r);
    const got = r as Res4 | null;
    if (got?.me) this.take(got.me);
    if (!play || !got?.ok) {
      /* 始められなかった: 光は手元へ戻り、ランタンがまた灯る */
      s.mistTo = 0;
      for (const o of deck.spots) o.to = 1;
      this.move?.stop();
      this.look();
      const b = { ...deck.cam };
      await this.wait(0.4, (p) => deck.camMix(b, deck.wide(), p));
      this.toAim();
      this.deny(whyOf(got && !got.ok ? got.why : "down", "photo.start"));
      return;
    }
    /* 前の1回が残っていれば、その影の続きになる */
    const kept = play.shade && play.shade.i !== s.v.i ? deck.spot(play.shade.i) : undefined;
    if (kept) {
      s.mistTo = 0;
      s.to = 0.24;
      kept.to = 1;
      kept.mistTo = 1;
      this.aim = kept.v.i;
    }
    await this.shoot(kept ?? s, play);
  }
  private aimBody(kind: "toss" | "aim", s: Spot): void {
    this.move?.stop();
    this.move = this.stage.body(kind, { to: this.stage.toWorld(this.deck.mid(s)) });
  }
  private take(v: NonNullable<Res4["me"]>): void {
    const p = towerOf(v);
    if (p) this.p = p;
  }
  /** 影がゆらぐ（1〜3回。焦らす。押しても何も減らない）。答えが届くまで続く */
  private async quiver(s: Spot, answer: () => Res4 | null): Promise<NonNullable<Tower4View["play"]> | null> {
    const n = wobbles(s.v);
    for (let k = 0; k < n || !answer(); k++) {
      s.shake = 0.75;
      this.deck.ripple(s);
      emit({ id: "shake1" });
      await this.wait(0.42 + ((k * 7 + s.v.i) % 3) * 0.12);
      if (k > 40) break;
    }
    const r = answer();
    return (r?.ok ? towerOf(r.me)?.play : null) ?? null;
  }

  /* ------------------------------------------------------------ いま、を3回 */

  private async resume(play: NonNullable<Tower4View["play"]>): Promise<void> {
    const { deck } = this;
    /* 影を選べる前に始めた1回には影が無い。まん中の影として描く */
    const v = play.shade ?? { i: -1, n: 0, size: play.size, form: "any", kira: 0, x: 0.5, y: 0.5 };
    this.deck.sync([v, ...(this.p.shades ?? [])]);
    const s = deck.spot(v.i)!;
    for (const o of deck.spots) {
      o.born = 2;
      if (o !== s) o.to = 0.24;
    }
    s.mistTo = 1;
    s.a = 1;
    this.set({ phase: "cast" });
    this.aimBody("aim", s);
    await this.wait(0.45);
    await this.shoot(s, play);
  }
  private async shoot(s: Spot, play: NonNullable<Tower4View["play"]>): Promise<void> {
    const { deck } = this;
    const a = { ...deck.cam };
    const b = deck.close(s, play.cam.target, this.p.look);
    await this.wait(0.22, (p) => deck.camMix(a, b, p));
    /* 降りる前に撮った分を、左下に戻す（登り直すと、撮った1枚がどこにも無かった） */
    deck.dropPrints();
    for (const x of play.shots) deck.print(play.cam, this.p.look, x.t, s, x.i, true);
    const last = play.shots[play.shots.length - 1];
    if (play.shots.length < play.total) {
      await new Promise<void>((full) => {
        this.run = { spot: s, play, t: last ? last.t + this.p.look.freezeMs : 0, n: play.shots.length, hold: 0, on: false, best: false, bad: null, chain: Promise.resolve(), full };
        this.set({ phase: "shoot" });
      });
      /* 途中で降りた（断られた返事があとから届いても、ここで終える） */
      if (this.ui.phase !== "shoot") return;
    }
    const run = this.run;
    this.set({ phase: "cast" });
    s.rimTo = 0;
    s.mistTo = 1;
    /* 撮り終えた1枚が左下に重なるのを待ってから、霧が渦を巻く */
    await this.wait(0.45);
    deck.finderAt(null);
    deck.swirlOn(s);
    await run?.chain;
    this.run = null;
    if (run?.bad) {
      const left = this.p.play;
      deck.swirlOut();
      deck.dropPrints();
      if (left) {
        this.deny(whyOf(run.bad.ok ? "down" : run.bad.why, "photo.shoot"));
        return this.shoot(s, left);
      }
    }
    await this.finish(s);
  }
  /** 枠を動かし、重なりを見せる（毎フレーム） */
  private finder(dt: number): void {
    const r = this.run!;
    if (this.ui.phase !== "shoot") return;
    const look = this.p.look;
    const held = r.hold > 0;
    if (runClock(r, dt)) return;
    if (held) this.deck.finderSwell(1);
    const g = signalAt(r.play.cam, look, r.t);
    this.deck.finderAt(camAt(r.play.cam, look, r.t), look, g.on);
    r.spot.rimTo = g.rim;
    r.spot.mistTo = g.mist;
    if (g.on !== r.on) this.host.hot(g.on);
    if (g.on && !r.on) emit({ id: "aimOn" });
    r.on = g.on;
    /* まん中に来た瞬間、影から星がこぼれる（いちばん良い1枚の押し時） */
    if (g.best && !r.best) this.deck.burst(this.deck.mid(r.spot), 7, 0xfff0a8, Math.max(90, r.spot.h * this.deck.cam.z * 0.95));
    r.best = g.best;
  }
  private press(): void {
    const r = this.run;
    if (!r || r.hold > 0 || r.n >= r.play.total || !this.hand.ok()) return;
    const t = Math.round(r.t);
    const i = r.n++;
    const look = this.p.look;
    r.hold = look.freezeMs;
    emit({ id: "snap" });
    this.deck.flash();
    this.deck.finderAt(null);
    this.deck.print(r.play.cam, look, t, r.spot, i);
    r.spot.rimTo = 0;
    r.spot.mistTo = 0.5;
    if (r.on) this.host.hot(false);
    r.on = false;
    r.chain = r.chain.then(async () => {
      if (r.bad) return;
      const a = await this.host.call({ type: "photo.shoot", i, t });
      if (a.me) this.take(a.me);
      if (!a.ok) r.bad = a;
      if (r.bad) r.full();
    });
    if (r.n >= r.play.total) r.full();
  }

  /* ------------------------------------------------------------ 霧が割れる */

  private async finish(s: Spot): Promise<void> {
    const { deck } = this;
    let r: Res4 | null = null;
    void this.host.call({ type: "photo.finish" }).then((x) => (r = x));
    await this.wait(0.8);
    for (let k = 0; k < 160 && !r; k++) await this.wait(0.1);
    const a = r as Res4 | null;
    if (a?.me) this.take(a.me);
    const got = a?.ok ? ((a.got?.photo as Shot4 | undefined) ?? null) : null;
    if (!got) {
      deck.swirlOut();
      this.deny(whyOf(a && !a.ok ? a.why : "down", "photo.finish"));
      return this.next(s, true);
    }
    this.host.took();
    if (!got.landmark) return this.miss(s);
    const lm = got.landmark;
    const tex = await this.stage.tex(builtArt(lm.id), (deck.H * 0.3) / Math.max(0.2, this.stage.scale()));
    const rare = lm.rarity === "rare";
    if (rare) {
      deck.swirlGold();
      await this.wait(1.2);
    }
    await this.show(s, got, tex, rare);
  }
  private async show(s: Spot, got: Shot4, tex: Texture | null, rare: boolean): Promise<void> {
    const { deck, stage } = this;
    const lm = got.landmark!;
    this.set({ phase: "show" });
    deck.dropPrints();
    deck.rise(s, tex, rare || got.first);
    deck.swirlOut();
    emit({ id: "clear", rare });
    const c = deck.mid(s);
    deck.burst(c, rare ? 26 : got.first ? 20 : 12, 0xffd34d, rare ? 260 : 190);
    /* 名前の下に名所が来るように、画を下げる */
    const a = { ...deck.cam };
    await this.wait(0.5, (p) => deck.camMix(a, { ...a, sx: deck.W / 2, sy: deck.H * 0.47, z: a.z * 1.04 }, p));
    /* いちばん良い1枚が、名所から手元へ来て、頭の上へ */
    deck.setCard(tex, s);
    this.move?.stop();
    this.move = stage.body("lift", { hold: null, ms: 60_000 });
    emit({ id: "get" });
    this.set({ name: { name: lm.name, stars: got.star, line: `${dayOf(lm.date)}の配信で見ました`, fresh: got.first, light: got.light, lights: got.lights } });
    const from = deck.mid(s);
    const up = () => ({ x: deck.hand.x, y: deck.hand.y - 26 * stage.scale() - 66 });
    await this.wait(0.42, (p) => {
      const e = ease(p);
      const q = up();
      deck.cardAt({ x: from.x + (q.x - from.x) * e, y: from.y + (q.y - from.y) * e - Math.sin(p * Math.PI) * 30 }, 0.35 + 0.65 * e, (1 - e) * -0.5);
    });
    deck.burst(up(), 8, 0xffe08a, 90);
    /* 押せば先へ。押さなくても進む */
    await new Promise<void>((ok) => {
      this.hand.turn();
      this.skip = () => this.hand.ok() && ok();
      void this.wait(1.5 + got.star * 0.12 + (got.first ? 0.5 : 0)).then(ok);
    });
    this.skip = null;
    if (got.first) {
      emit({ id: "bag" });
      this.set({ name: null });
      /* 掲げた1枚が、そのまま図鑑のある右上へ飛んでいく */
      const a = up();
      const b = { x: deck.W - HUD4.buttons.right - HUD4.buttons.size / 2, y: HUD4.buttons.top + HUD4.buttons.size / 2 };
      const calm = stage.calm();
      let n = 0;
      await this.wait(calm ? 0.4 : 0.7, (p) => {
        if (calm) return;
        const e = p * p * (2.6 - 1.6 * p);
        const q = { x: a.x + (b.x - a.x) * e + Math.sin(p * Math.PI) * 26, y: a.y + (b.y - a.y) * e };
        deck.cardAt(q, 1 - 0.72 * e, e * 0.6);
        if (++n % 3 === 0) deck.trail(q);
      });
      emit({ id: "first" });
      deck.setCard(null);
      deck.burst(b, 8, 0xffe08a, 80);
      await this.wait(0.2);
    } else this.set({ name: null });
    await this.next(s, false);
  }
  /** 外れ: 影が沈んで霧が閉じ、肩を落とす。文は出さない */
  private async miss(s: Spot): Promise<void> {
    const { deck, stage } = this;
    deck.swirlOut();
    s.mistTo = 0.4;
    s.rimTo = 0;
    emit({ id: "wrong" });
    await this.wait(0.28);
    this.move?.stop();
    this.move = stage.body("down", { ms: 1500 });
    await this.wait(0.72, (p) => {
      s.sink = ease(p);
    });
    deck.ripple(s);
    deck.dropPrints();
    await this.wait(0.2);
    await this.next(s, false);
  }
  /** 引いて、残りの影の前へ戻る。空いた所に、次の影が湧く */
  private async next(s: Spot, keep: boolean): Promise<void> {
    const { deck } = this;
    this.set({ name: null, phase: "cast" });
    const a = { ...deck.cam };
    deck.setCard(null);
    deck.dropPrints();
    s.mistTo = 0;
    if (!keep) s.to = 0;
    for (const o of deck.spots) if (o !== s) o.to = 1;
    await this.wait(0.55, (p) => {
      deck.camMix(a, deck.wide(), p);
      if (p > 0.45) deck.dropReveal();
    });
    this.move?.stop();
    this.look();
    this.aim = null;
    this.toAim();
  }
}
