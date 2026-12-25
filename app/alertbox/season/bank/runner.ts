/**
 * 1月のピポ。**ポーズの絵を1枚ずつ切り替えて**動かす（前の版は10月の黒猫と同じ切り絵。真横向きで片目しか見えず
 * 「すごく可愛くない」と言われた。オーナー 2026-12-25）。
 *
 * - 絵はどれも、顔の幅と足の裏でそろえて重ねてある（`poseBox`）。替わる瞬間だけ小さく弾ませる（`show`）
 * - 走りは4コマの順送り（`RUN_CYCLE`）。コマの切り替えも弾みも Web Animations の中で回し、JS は寝ている
 * - 場面の単位は px。`y` は**地面のふちからの高さ**（0 = ふちの上、負 = 宙）で、丸みに沿った位置と傾きには
 *   `groundAtFn` が直す
 * - 地面はずっと左へ流れているので、走っているのがふだん。立ち止まる芸のあいだは地面に少し運ばれて左へ流れ、
 *   終わったら走って戻る（`drifting`）
 */
import { EASE, range, type Motion, type Rand } from "../rig/motion";
import { POSES, RIDE, RUN_CYCLE, groundTilt, groundY, poseBox, poseHold, rideFoot, type PoseName, type RunDef, type RunLayout } from "./run";

/** 足の置き場。手前はふちより少し下（だるまの前）、奥はふちの上（だるまの後ろ） */
const LANE = { front: 0.022, back: -0.006 } as const;
/** 走りの1歩（ms。1周は2歩＝4コマ）。`dash` は一気に加速 */
const STEP = { run: 170, dash: 125, back: 205 } as const;
/** 走りの前傾（度） */
const LEAN = { run: 4, dash: 9 } as const;
/** 地面に運ばれる速さ（場面の幅 / 秒） */
const DRIFT = 0.06;
/** 絵のまわりの余白とふち（顔の幅に対する割合）。端に寄せるとき、ここまでは枠の外でも切れて見えない */
const TRIM = 0.03;
/** ハートが出る所（足もとから後ろへ・上へ。座った背に対する割合） */
const HEART_AT = { x: 0.3, y: 0.46 } as const;
/** のぞき込む絵を、丘のふちから下へ沈める深さ（場面の高さ）。水平に切れた胸の下が、手をふって傾いても見えない */
export const PEEK_SINK = 0.06;

const wait = (m: Motion, ms: number) => new Promise<void>((res) => m.after(ms, res));
/** 動きが終わるのを待つ（消されたときも、遅れて終わらないときも、時計で抜ける） */
const done = (a: Animation | null, ms: number, m: Motion) =>
  new Promise<void>((res) => {
    let hit = false;
    const end = () => {
      if (!hit) res();
      hit = true;
    };
    a?.finished.then(end, end);
    m.after(ms + (a ? 120 : 0), end);
  });

/** そのポーズが、足もとから前（右）・後ろ（左）へ張り出す幅（右向き。px） */
export function poseReach(L: RunLayout, def: RunDef, p: PoseName): { front: number; back: number } {
  const b = poseBox(L, def, p);
  const t = L.face * TRIM;
  return { front: b.x + b.w - t, back: -b.x - t };
}

/** 走りのコマの中でいちばん前へ傾く角（度。`gallop` の4コマの傾きの最大） */
const GALLOP_LEAN = 4.5;
/**
 * 全力の前傾（`LEAN.dash`）と、立つ所の丸みで前へ倒れたとき、足もとから頭（ひげ・耳の先）がどこまで前へ出るか（px）。
 * 足を軸に回るので、高い所ほど前へ出る
 */
export function dashReach(L: RunLayout, def: RunDef, x: number): number {
  const a = ((LEAN.dash + GALLOP_LEAN + Math.abs(footTilt(L, x, 0))) * Math.PI) / 180;
  return Math.max(
    ...RUN_CYCLE.map((p) => {
      const q = def.pipo.poses[p];
      const eye = (q.foot[1] - q.face[1]) / q.face[2];
      const at = (fx: number, up: number) => (((q.face[0] - q.foot[0]) / q.face[2] + fx) * Math.cos(a) + up * Math.sin(a)) * L.face;
      return Math.max(poseReach(L, def, p).front, at(0.56, eye), at(0.42, eye + 0.5));
    })
  );
}

/** 走る場所（px）。右はだるまの右の空き、左はだるまの後ろから体が半分出る所 */
export function runnerSpots(L: RunLayout, def: RunDef) {
  const reach = RUN_CYCLE.map((p) => poseReach(L, def, p));
  const front = dashReach(L, def, L.W);
  const back = Math.max(...reach.map((r) => r.back));
  const max = L.W - front;
  return {
    /** 左向きの鼻先が切れない所 */
    min: front,
    max,
    /** ふだん走る所（だるまの右）。しっぽは、だるまの右のふちに少し掛かってよい（目と窓には掛からない） */
    right: [Math.min(max - L.W * 0.05, L.daruma.right + back - L.daruma.w * 0.16), max] as [number, number],
    left: front,
  };
}

/**
 * だるまの方を向いて喜ぶ・受け取る所（px）。だるまのすぐ右。背中の側（右）に空きがあるので、ハートは外へ跳ねる
 * （枠の端に寄ると、束のハートがだるまの前へ並び、小判が上がるのを隠す）
 */
export function cheerSpot(L: RunLayout, def: RunDef): number {
  const paw = Math.max(poseReach(L, def, "catch").front, poseReach(L, def, "cheer").front);
  return Math.min(L.daruma.right + paw - L.daruma.w * 0.08, L.W * 0.8 - L.pipoH * HEART_AT.x - 1);
}

/** 丸みに沿った体の傾き（度）。こちらを向いた絵なので、傾けすぎると転んで見える */
function footTilt(L: RunLayout, x: number, y: number): number {
  return groundTilt(L, x) * 0.4 * Math.max(0, Math.min(1, 1 + y / (L.H * 0.12)));
}

/** 丸い地面の上の `(x, 高さ)` を transform に。ふちに立つときだけ、丸みぶん傾く */
export function groundAtFn(L: RunLayout) {
  return (x: number, y: number) => {
    return `translate(${x.toFixed(2)}px, ${(groundY(L, x) + y).toFixed(2)}px) rotate(${footTilt(L, x, y).toFixed(2)}deg)`;
  };
}

/** 手前で跳んでよい高さ（px）。鏡もちが枠の上で切れない所まで（宙での伸びも足す） */
export function jumpRoom(L: RunLayout, def: RunDef, p: PoseName, x: number): number {
  return Math.max(0, groundY(L, x) + L.H * LANE.front + poseBox(L, def, p).y * 1.05 - L.H * 0.012);
}

/** だるま・景色の側にしてもらうこと */
export type RunnerHooks = {
  /** 景色を引く・戻す（頭に乗るとき） */
  zoom(on: boolean, ms: number): void;
  /** 頭に乗った・降りた。だるまが沈む・揺れる（`sway` は玉乗りの傾きのコマ） */
  landed(): void;
  sway(frames: { deg: number; offset: number }[], ms: number): void;
  left(): void;
  /** だるまの横を抜けた（ころんと揺れる） */
  brush(dir: 1 | -1): void;
};

type Img = { url: string; width: number; height: number };

export class Runner {
  x: number;
  y: number;
  facing: 1 | -1 = 1;
  private alive = true;
  /** 位置 → 弾み → 向き → 傾き → つぶれ → 走りの弾み・呼吸 → 絵 */
  private pos: HTMLDivElement;
  private hop: HTMLDivElement;
  private face: HTMLDivElement;
  private tilt: HTMLDivElement;
  private squash: HTMLDivElement;
  private bob: HTMLDivElement;
  /** 足もとの影（だるまの手前の、地面の面に立っているときだけ） */
  private shadow: HTMLDivElement;
  private imgs = {} as Record<PoseName, HTMLImageElement>;
  private treatEl: HTMLImageElement | null = null;
  private treatOn = false;
  private pose: PoseName | "run" = "wave";
  private cycle: Animation[] = [];
  private lean: Animation | null = null;
  private step = 0;
  private dustId = 0;
  private at: (x: number, y: number) => string;
  private spots: ReturnType<typeof runnerSpots>;

  constructor(
    private m: Motion,
    private L: RunLayout,
    private def: RunDef,
    url: (file: string) => string,
    host: HTMLDivElement,
    private r: Rand,
    /** 手前（だるまより前）・だるまの後ろ・丘のかげ（地面より奥）のどこに出すか */
    private setDepth: (depth: "front" | "back" | "under") => void,
    /** 足もとに土ぼこりを出す */
    private puff: (x: number, y: number, dir: number, n: number) => void,
    private hooks: RunnerHooks,
    treat: Img | null
  ) {
    const layer = (parent: HTMLElement | null, origin?: string) => {
      const d = document.createElement("div");
      Object.assign(d.style, { position: "absolute", left: "0px", top: "0px", width: "0px", height: "0px" });
      if (origin) d.style.transformOrigin = origin;
      parent?.appendChild(d);
      return d;
    };
    this.pos = layer(null);
    this.pos.style.willChange = "transform";
    this.shadow = layer(this.pos);
    Object.assign(this.shadow.style, {
      left: `${-L.face * 0.42}px`, top: `${-L.H * 0.012}px`, width: `${L.face * 0.84}px`, height: `${L.H * 0.026}px`, borderRadius: "50%", background: "rgba(24,52,14,0.45)",
    } satisfies Partial<CSSStyleDeclaration>);
    this.hop = layer(this.pos);
    this.face = layer(this.hop);
    this.tilt = layer(this.face);
    this.squash = layer(this.tilt);
    this.bob = layer(this.squash);
    for (const p of POSES) {
      const b = poseBox(L, def, p);
      const el = document.createElement("img");
      el.src = url(def.pipo.poses[p].file);
      el.alt = "";
      Object.assign(el.style, {
        position: "absolute", left: `${b.x.toFixed(2)}px`, top: `${b.y.toFixed(2)}px`, width: `${b.w.toFixed(2)}px`, height: `${b.h.toFixed(2)}px`,
        maxWidth: "none", visibility: "hidden",
      } satisfies Partial<CSSStyleDeclaration>);
      this.bob.appendChild(el);
      this.imgs[p] = el;
    }
    if (treat) {
      const w = L.face * 0.4;
      const h = (w * treat.height) / treat.width;
      const el = document.createElement("img");
      el.src = treat.url;
      el.alt = "";
      Object.assign(el.style, { position: "absolute", left: `${-w / 2}px`, top: `${-h / 2}px`, width: `${w}px`, height: `${h}px`, maxWidth: "none", visibility: "hidden" } satisfies Partial<CSSStyleDeclaration>);
      this.bob.appendChild(el);
      this.treatEl = el;
    }
    host.appendChild(this.pos);
    this.at = groundAtFn(L);
    this.spots = runnerSpots(L, def);
    this.x = (this.spots.right[0] + this.spots.right[1]) / 2;
    this.y = L.H * LANE.front;
    this.commit();
    this.show("wave", false);
  }

  private commit() {
    this.pos.style.transform = this.at(this.x, this.y);
    this.face.style.transform = `scaleX(${this.facing})`;
  }

  dispose() {
    this.alive = false;
  }

  /** いまの足の場所（場面の px）。動いている途中なら、その途中の場所 */
  now(): { x: number; y: number } {
    const rest = { x: this.x, y: groundY(this.L, this.x) + this.y };
    if (typeof getComputedStyle !== "function" || typeof DOMMatrixReadOnly !== "function") return rest;
    const t = getComputedStyle(this.pos).transform;
    if (!t || t === "none") return rest;
    const mx = new DOMMatrixReadOnly(t);
    return { x: mx.m41, y: mx.m42 };
  }

  /** ずっと続く呼吸。最初に1回だけ呼ぶ */
  startLoops() {
    this.m.play(this.tilt, [
      { transform: "scale(1, 1)", easing: "ease-in-out" },
      { transform: "scale(0.988, 1.022)", offset: 0.55, easing: "ease-in-out" },
      { transform: "scale(1, 1)" },
    ], { duration: 1900, iterations: Infinity });
  }

  /** ポーズを替える。替わる瞬間は小さく弾む（`pop`） */
  private show(p: PoseName | "run", pop = true) {
    const changed = p !== this.pose;
    this.pose = p;
    for (const q of POSES) this.imgs[q].style.visibility = q === p || (p === "run" && (RUN_CYCLE as readonly string[]).includes(q)) ? "visible" : "hidden";
    // 走りの4コマは、ふだんは1枚目だけ見せておき、足運び（`gallop`）が順に見せる
    for (const q of RUN_CYCLE) this.imgs[q].style.opacity = p !== "run" || q === RUN_CYCLE[0] ? "1" : "0";
    this.placeTreat();
    if (pop && changed)
      this.m.play(this.squash, [
        { transform: "scale(1.08, 0.9)", easing: EASE.out },
        { transform: "scale(0.96, 1.06)", offset: 0.45, easing: "ease-in-out" },
        { transform: "scale(1, 1)" },
      ], { duration: 240 });
  }

  /** 受け取ったちゅ～るを、いまのポーズの手もとに置く */
  private placeTreat() {
    const el = this.treatEl;
    if (!el) return;
    const h = this.pose === "run" ? null : poseHold(this.L, this.def, this.pose);
    el.style.visibility = this.treatOn && h ? "visible" : "hidden";
    if (h) el.style.transform = `translate(${h.x.toFixed(1)}px, ${h.y.toFixed(1)}px) rotate(-24deg)`;
  }

  private sq(frames: [number, number][], ms: number, easing: string = "ease-in-out") {
    return this.m.play(this.squash, frames.map(([a, b]) => ({ transform: `scale(${a}, ${b})`, easing })), { duration: ms });
  }

  // ------------------------------------------------------------------ 走る

  /**
   * 駆け足（1周 `step`×2 で4コマ）。コマの順は 伸びる → 着く → 集める → ける。
   * 伸びで宙に浮き、着くところで沈む。上下・前のめり・伸び縮みを絵の切り替えに重ねる
   */
  private gallop(step: number) {
    const P = step * 2;
    const loop = (el: Element | null, frames: Keyframe[]) => {
      const a = this.m.play(el, frames, { duration: P, iterations: Infinity });
      if (a) this.cycle.push(a);
    };
    const n = RUN_CYCLE.length;
    RUN_CYCLE.forEach((p, i) => {
      const [a, b] = [i / n, (i + 1) / n];
      loop(this.imgs[p], [
        { opacity: i ? 0 : 1, offset: 0 },
        ...(i ? [{ opacity: 0, offset: a }, { opacity: 1, offset: a }] : []),
        { opacity: 1, offset: b },
        ...(i < n - 1 ? [{ opacity: 0, offset: b }, { opacity: 0, offset: 1 }] : []),
      ]);
    });
    /*
     * コマごとに頭の高さがちがう（ける = 高い、着く・集める = 低い）。そのまま送ると頭がかくかくするので、コマの中で
     * 持ち上げ `lift`（顔の幅）と縦の伸び縮み `sy` を動かし、頭が1つのなめらかな山を描くようにつなぐ。傾きはつながったまま
     */
    const seg = (i: number, keys: [at: number, lift: number, sy: number, deg: number][]): Keyframe[] =>
      keys.map(([t, lift, sy, deg]) => ({
        offset: (i + t) / n,
        transform: `translateY(${(-lift * this.L.face).toFixed(2)}px) rotate(${deg}deg) scale(${(1 + (1 - sy) * 0.6).toFixed(3)}, ${sy})`,
        easing: "linear",
      }));
    loop(this.bob, [
      ...seg(0, [[0, 0.18, 1, -4], [0.5, 0.2, 1, -1], [1, 0.14, 1, 2]]),
      ...seg(1, [[0, 0.09, 1, 2], [0.5, 0.03, 1, 4], [1, 0, 0.975, 4.5]]),
      ...seg(2, [[0, 0, 1, 4.5], [0.5, 0, 0.99, 3], [1, 0, 1.05, 0]]),
      ...seg(3, [[0, 0, 0.88, 0], [0.5, 0.005, 0.94, -2], [1, 0.01, 0.975, -4]]),
    ]);
  }

  /** 走る足もとの土ぼこり（1周おき。後ろへ残る） */
  private dustLoop() {
    const id = ++this.dustId;
    const tick = () => {
      if (!this.alive || id !== this.dustId) return;
      const p = this.now();
      this.puff(p.x - this.facing * this.L.face * 0.5, this.y, -this.facing, 1);
      this.m.after(this.step * 2, tick);
    };
    this.m.after(STEP.run, tick);
  }

  /** 走り始める（止めるまで足が回る）。もう走っていれば、足の速さだけ変える（コマが飛ばない） */
  startRun(step: number = STEP.run) {
    if (this.step === step) return;
    const deg = step <= STEP.dash ? LEAN.dash : LEAN.run;
    const from = this.step ? (this.step <= STEP.dash ? LEAN.dash : LEAN.run) : 0;
    if (!this.step) {
      this.show("run");
      this.gallop(STEP.run);
      this.dustLoop();
    }
    this.step = step;
    this.cycle.forEach((a) => (typeof a.updatePlaybackRate === "function" ? a.updatePlaybackRate(STEP.run / step) : (a.playbackRate = STEP.run / step)));
    if (from === deg && this.lean) return;
    this.lean?.cancel();
    this.lean = this.m.play(this.face, [{ transform: `scaleX(${this.facing}) rotate(${from}deg)` }, { transform: `scaleX(${this.facing}) rotate(${deg}deg)` }], { duration: 160, fill: "forwards", easing: "ease-out" });
  }

  /** 足を止める（体はそのまま） */
  stopRun() {
    if (!this.step) return;
    this.step = 0;
    this.dustId++;
    this.cycle.forEach((a) => a.cancel());
    this.cycle = [];
    this.lean?.cancel();
    this.lean = null;
  }

  /** くるっと向きを変える（小さく跳ねて裏返る） */
  private async flip(to: 1 | -1) {
    if (to === this.facing) return;
    const deg = this.step ? (this.step <= STEP.dash ? LEAN.dash : LEAN.run) : 0;
    const tf = (k: number) => `scaleX(${k}) rotate(${deg}deg)`;
    const a = this.m.play(this.face, [{ transform: tf(this.facing) }, { transform: tf(to) }], { duration: 120, easing: "ease-in-out", fill: "forwards" });
    this.m.play(this.hop, [
      { transform: "translateY(0px)", easing: EASE.up },
      { transform: `translateY(${-this.L.face * 0.18}px)`, offset: 0.5, easing: EASE.down },
      { transform: "translateY(0px)" },
    ], { duration: 190 });
    await done(a, 120, this.m);
    this.facing = to;
    this.commit();
    this.lean?.cancel();
    this.lean = deg ? this.m.play(this.face, [{ transform: tf(to) }, { transform: tf(to) }], { duration: 1, fill: "forwards" }) : null;
    a?.cancel();
  }

  private shade(on: boolean) {
    this.shadow.style.visibility = on ? "visible" : "hidden";
  }

  private setLane(l: keyof typeof LANE) {
    this.setDepth(l);
    this.shade(l === "front");
    return this.L.H * LANE[l];
  }

  private clampX = (x: number) => Math.max(this.spots.min, Math.min(this.spots.max, x));

  /** 位置だけを `to` まで動かす（丸みに沿って） */
  private async slide(to: number, y1: number, ms: number, e: (t: number) => number = (t) => t) {
    const [x0, y0] = [this.x, this.y];
    const n = 10;
    const a = this.m.play(this.pos, Array.from({ length: n + 1 }, (_, i) => {
      const k = e(i / n);
      return { transform: this.at(x0 + (to - x0) * k, y0 + (y1 - y0) * k) };
    }), { duration: ms, fill: "forwards", easing: "linear" });
    await done(a, ms, this.m);
    this.x = to;
    this.y = y1;
    this.commit();
    a?.cancel();
  }

  /** 走って（または流されて）`to` まで */
  private async go(to: number, ms: number, o: { face?: 1 | -1; lane?: keyof typeof LANE; step?: number; ease?: "both" | "out" | "none" } = {}) {
    to = this.clampX(to);
    const y1 = o.lane ? this.setLane(o.lane) : this.y;
    this.startRun(o.step ?? STEP.run);
    // 向きは走り出しながら変える（右の端で裏返ると、しっぽが枠で切れたまま止まって見える）
    void this.flip(o.face ?? (to >= this.x ? 1 : -1));
    await this.slide(to, y1, ms, (t) => (o.ease === "none" ? t : o.ease === "out" ? 1 - (1 - t) * (1 - t) : t * t * (3 - 2 * t)));
  }

  /** 走りを止めて、少しすべって `p` のポーズで止まる */
  private async stopAt(to: number, p: PoseName) {
    this.stopRun();
    this.puff(this.x + this.facing * this.L.face * 0.3, this.y, -this.facing, 3);
    this.show(p, false);
    this.m.play(this.tilt, [
      { transform: "rotate(-9deg) scale(1.08, 0.92)", easing: "ease-in-out" },
      { transform: "rotate(4deg) scale(0.97, 1.04)", offset: 0.55, easing: "ease-in-out" },
      { transform: "rotate(0deg) scale(1, 1)" },
    ], { duration: 320 });
    await this.slide(this.clampX(to), this.y, 170, (t) => 1 - (1 - t) * (1 - t));
    await wait(this.m, 150);
  }

  /** 立ち止まる芸のあいだ、地面に運ばれて少し左へ流れる */
  private async drifting(act: () => Promise<void>, stopAt = this.spots.min) {
    const { m } = this;
    const x0 = this.x;
    const v = this.L.W * DRIFT;
    const to = Math.min(x0, Math.max(stopAt, x0 - v * 6));
    const ms = Math.max(1, ((x0 - to) / v) * 1000);
    const n = 6;
    const a = m.play(this.pos, Array.from({ length: n + 1 }, (_, i) => ({ transform: this.at(x0 + ((to - x0) * i) / n, this.y) })), { duration: ms, fill: "forwards", easing: "linear" });
    const t0 = m.time();
    await act();
    this.x = x0 + (to - x0) * Math.min(1, (m.time() - t0) / ms);
    this.commit();
    a?.cancel();
  }

  /** 弧を描いて跳ぶ。溜めて → 宙で伸びて → `land` のポーズで着いてつぶれる */
  private async leap(toX: number, toY: number, ms: number, peak: number, o: { air?: PoseName; land: PoseName | "run"; twirl?: boolean }) {
    const { m } = this;
    await done(this.sq([[1, 1], [1.14, 0.84], [1.14, 0.84]], 130, EASE.out), 130, m);
    this.show(o.air ?? "jump", false);
    this.shade(false);
    const [x0, y0] = [this.x, this.y];
    const n = 14;
    const gy = (x: number, y: number) => groundY(this.L, x) + y;
    const [a0, a1] = [gy(x0, y0), gy(toX, toY)];
    const [r0, r1] = [footTilt(this.L, x0, y0), footTilt(this.L, toX, toY)];
    const move = m.play(this.pos, Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      const x = x0 + (toX - x0) * t;
      // 高さは場面の px で弧を描く（地面の丸みに引かれない）
      const y = a0 + (a1 - a0) * t - peak * 4 * t * (1 - t);
      return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${(r0 + (r1 - r0) * t).toFixed(2)}deg)` };
    }), { duration: ms, fill: "forwards", easing: "linear" });
    this.sq([[0.9, 1.12], [1.02, 0.99], [0.95, 1.06]], ms);
    m.play(this.tilt, [{ transform: "rotate(-9deg)" }, { transform: "rotate(0deg)", offset: 0.5 }, { transform: "rotate(7deg)" }], { duration: ms, easing: "ease-in-out" });
    if (o.twirl) {
      const f = this.facing;
      m.play(this.face, [1, -1, 1, -1, 1].map((k) => ({ transform: `scaleX(${k * f})`, easing: "ease-in-out" })), { duration: ms });
    }
    await done(move, ms, m);
    this.x = toX;
    this.y = toY;
    this.commit();
    this.show(o.land, false);
    this.shade(toY === this.L.H * LANE.front);
    move?.cancel();
    this.puff(this.x, this.y, 0, 2);
    await done(this.sq([[1.18, 0.82], [0.95, 1.06], [1, 1]], 210), 210, m);
  }

  /** その場でぴょんぴょん弾む（`n` 回） */
  private async bounceBy(n: number, h: number, ms = 300) {
    const { m } = this;
    for (let i = 0; i < n && this.alive; i++) {
      const a = m.play(this.hop, [
        { transform: "translateY(0px)", easing: EASE.up },
        { transform: `translateY(${-h}px)`, offset: 0.45, easing: EASE.down },
        { transform: "translateY(0px)", offset: 0.9 },
        { transform: "translateY(0px)" },
      ], { duration: ms });
      this.sq([[1.1, 0.88], [0.95, 1.06], [1, 1], [1.1, 0.88]], ms);
      this.m.play(this.tilt, [{ transform: "rotate(0deg)" }, { transform: `rotate(${i % 2 ? -6 : 6}deg)`, offset: 0.45 }, { transform: "rotate(0deg)" }], { duration: ms, easing: "ease-in-out" });
      await done(a, ms, m);
    }
  }

  /** ふだん: だるまの右を、前へ出たり下がったりしながら走る。だるまの左にいれば右へ戻る */
  async ahead(ms: number) {
    const [a, b] = this.spots.right;
    if (this.x < a - this.L.face) return this.lapBack(this.r() < 0.5);
    let left = ms;
    while (left > 0 && this.alive) {
      const mid = (a + b) / 2;
      const to = this.x < mid ? range(this.r, mid, b) : range(this.r, a, mid);
      const t = Math.min(900, Math.max(420, (Math.abs(to - this.x) / (this.L.W * 0.12)) * 1000));
      await this.go(to, t, { face: 1, lane: "front", step: to > this.x ? STEP.run : STEP.back });
      left -= t;
    }
  }

  /** だるまの左から右へ戻る（手前を抜けるか、後ろを抜けるか） */
  private async lapBack(front: boolean) {
    this.hooks.brush(1);
    await this.go(range(this.r, this.spots.right[0], this.spots.right[1]), 680, { face: 1, lane: front ? "front" : "back", ease: "both", step: STEP.dash });
    this.setLane("front");
  }

  /** だるまのまわりを1周: 後ろを左へ抜けて、くるっと向きを変えて戻る */
  async lap() {
    this.hooks.brush(-1);
    await this.go(this.spots.left, 760, { face: -1, lane: "back", step: STEP.dash });
    // 左の端で顔を見せる（足はその場で回ったまま、少し流される）
    await this.go(this.spots.left + 4, 260, { face: -1, step: STEP.run });
    await this.lapBack(this.r() < 0.6);
  }

  /** 一気に加速して前へ出て、下がってくる */
  async dash() {
    const [a, b] = this.spots.right;
    if (this.x > (a + b) / 2) await this.go(a, 380, { face: 1, step: STEP.back });
    await this.go(b, 520, { face: 1, step: STEP.dash, ease: "out" });
    await this.go(b - 2, 420, { face: 1, step: STEP.dash });
    await this.go((a + b) / 2, 600, { face: 1, step: STEP.back });
  }

  /** 走りながらぴょんと跳ぶ */
  async jump() {
    this.stopRun();
    const to = this.clampX(this.x + this.facing * this.L.W * 0.03);
    await this.leap(to, this.y, 500, jumpRoom(this.L, this.def, "jump", to), { land: "run" });
    this.startRun();
  }

  /** その場の芸（止まって、地面に少し運ばれる） */
  async still(t: "wash" | "tilt" | "spin" | "nap") {
    const { m, L } = this;
    await this.stopAt(this.x + 4, t === "wash" ? "wash" : t === "nap" ? "sleep" : t === "spin" ? "wave" : "tilt");
    await this.drifting(async () => {
      if (t === "wash") {
        // 前足でごしごし。3回ずつ、2度に分けて
        for (let i = 0; i < 2; i++) {
          m.play(this.tilt, [{ transform: "rotate(-2.5deg)" }, { transform: "rotate(3deg) translateY(1px)" }], { duration: 150, iterations: 6, direction: "alternate", easing: "ease-in-out" });
          await wait(m, 1050);
        }
      } else if (t === "nap") {
        // すうすう。深く、ゆっくり
        m.play(this.squash, [{ transform: "scale(1, 1)" }, { transform: "scale(1.03, 1.06)" }], { duration: 950, iterations: 4, direction: "alternate", easing: "ease-in-out" });
        await wait(m, 3800);
      } else if (t === "tilt") {
        // 首をかしげて、反対にもかしげて、手をふる
        await wait(m, 520);
        await this.flip((this.facing * -1) as 1 | -1);
        await wait(m, 480);
        await this.greet(900);
      } else {
        // 宙でくるくる回って、ぴたっと着く
        await this.leap(this.x, this.y, 560, jumpRoom(L, this.def, "cheer", this.x), { air: "cheer", land: "wave", twirl: true });
        await this.greet(420);
      }
    }, Math.min(this.x, this.spots.right[0]));
  }

  /** 座って手をふる */
  private async greet(ms: number) {
    this.show("wave");
    this.m.play(this.tilt, [{ transform: "rotate(-3deg)" }, { transform: "rotate(4deg)" }], { duration: 170, iterations: Math.max(2, Math.round(ms / 340) * 2), direction: "alternate", easing: "ease-in-out" });
    await wait(this.m, ms);
  }

  /**
   * だるまの後ろに隠れて、左から、右から、丘のかげからひょこっと顔を出して手をふる。
   * のぞく絵は胸から上だけなので、下の端は地面のかげに入れる（`PEEK_SINK`）
   */
  async peekOut() {
    const { m, L } = this;
    const D = L.daruma;
    this.hooks.brush(-1);
    await this.go(D.x, 480, { face: -1, lane: "back", step: STEP.run });
    this.stopRun();
    this.setDepth("under");
    const up = L.H * PEEK_SINK;
    const down = L.H * 0.5;
    const look = async (x: number, face: 1 | -1) => {
      this.facing = face;
      this.place(x, down);
      this.show("peek", false);
      this.sq([[0.94, 1.08], [1.05, 0.95], [1, 1]], 420);
      await this.slide(x, up, 280, (t) => 1 - (1 - t) * (1 - t));
      m.play(this.tilt, [{ transform: "rotate(-4deg)" }, { transform: "rotate(5deg)" }], { duration: 190, iterations: 5, direction: "alternate", easing: "ease-in-out" });
      await wait(m, 960);
      await this.slide(x, down, 230, (t) => t * t);
    };
    await look(D.left - L.face * 0.34, -1);
    await look(D.right + L.face * 0.34, 1);
    // 丘のかげから飛び出して、また走る
    this.place(this.spots.right[0], L.H * 0.3);
    this.setDepth("back");
    this.startRun(STEP.dash);
    await this.slide(this.spots.right[0] + 6, L.H * LANE.back, 200, (t) => 1 - (1 - t) * (1 - t));
    this.setLane("front");
  }

  /** その場に置く（動かさずに） */
  private place(x: number, y: number) {
    this.x = x;
    this.y = y;
    this.commit();
  }

  /** だるまの頭に飛び乗って、玉乗りのように足踏みする。景色は少し引く */
  async ride(beats = 6) {
    const { m, L } = this;
    const D = L.daruma;
    this.hooks.zoom(true, 460);
    await this.go(Math.min(this.spots.right[0], D.right + L.face * 0.8), 380, { face: -1, lane: "front", step: STEP.run });
    this.stopRun();
    const f0 = rideFoot(L, 0);
    await this.leap(f0.x, f0.y - groundY(L, f0.x), 520, L.H * 0.12, { land: "balance" });
    this.hooks.landed();
    // だるまの傾きと足の置き場を、同じ長さ・同じコマで動かす（足が頭から離れない）
    const ms = beats * RIDE.beat;
    const sway = Array.from({ length: beats + 1 }, (_, i) => {
      const edge = i === 0 || i === beats;
      return { deg: edge ? 0 : (i % 2 ? 1 : -1) * RIDE.sway * (i === 1 || i === beats - 1 ? 0.7 : 1), offset: i / beats };
    });
    this.hooks.sway(sway, ms);
    const a = m.play(this.pos, sway.map((s) => {
      const p = rideFoot(L, s.deg);
      // 体は、だるまと逆へ少し倒して釣り合いを取る
      return { transform: `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${(-s.deg * 0.7).toFixed(2)}deg)`, offset: s.offset, easing: "ease-in-out" };
    }), { duration: ms });
    for (let i = 0; i < beats && this.alive; i++) {
      // 途中で向きを変えて、最後はばんざい
      if (i === Math.floor(beats / 2)) void this.flip((this.facing * -1) as 1 | -1);
      if (i === beats - 2) this.show("cheer");
      this.sq([[1.05, 0.94], [0.97, 1.03], [1, 1]], RIDE.beat);
      await wait(m, RIDE.beat);
    }
    await done(a, 0, m);
    // 右へ飛び降りる。景色を戻すのは落ち始めてから（先に戻すと、まだ高い所にいるピポの頭が枠の上で切れる）
    await this.flip(1);
    m.after(420, () => this.hooks.zoom(false, 460));
    m.after(150, () => this.hooks.left());
    await this.leap((this.spots.right[0] + this.spots.right[1]) / 2, L.H * LANE.front, 520, L.H * 0.05, { land: "run" });
    this.startRun();
  }

  // ------------------------------------------------------------------ 喜ぶ・受け取る

  /** だるまの方を向いて、ばんざいして弾む */
  async joy() {
    if (this.step) {
      await this.go(cheerSpot(this.L, this.def), 420, { face: -1, lane: "front", ease: "out" });
      await this.stopAt(this.x, "cheer");
    } else this.show("cheer");
    const h = Math.min(this.L.face * 0.34, jumpRoom(this.L, this.def, "cheer", this.x));
    await this.drifting(async () => {
      await this.bounceBy(3, h, 330);
      await this.greet(620);
    }, this.x);
  }

  /** ちゅ～るを受け取る形（上を見て両手を上げる）。返した関数で元に戻る */
  async reach(): Promise<() => void> {
    // だるまのすぐ右で止まり、だるまの方（アラートの面が明ける真ん中）を向く
    await this.go(cheerSpot(this.L, this.def), 320, { lane: "front", ease: "out" });
    this.stopRun();
    this.show("catch");
    await this.flip(-1);
    const wag = this.m.play(this.tilt, [{ transform: "rotate(-2deg)" }, { transform: "rotate(3deg)" }], { duration: 210, iterations: 14, direction: "alternate", easing: "ease-in-out" });
    return () => wag?.cancel();
  }

  /**
   * ハートが出る所（場面の px）と、飛んでいく向き。ふだんは背中から後ろへ。顔をのぞかせているあいだは、
   * だるまの反対側から外へ（ハートはだるまの手前を通るので、のぞいた顔に重なる）
   */
  hearts(): { x: number; y: number; dir: 1 | -1 } {
    const { L } = this;
    const p = this.now();
    if (this.pose === "peek") {
      const x = this.x < L.daruma.x ? L.daruma.right + L.W * 0.02 : L.daruma.left - L.W * 0.02;
      return { x, y: L.ground.top - L.pipoH * 0.4, dir: this.x < L.daruma.x ? 1 : -1 };
    }
    return { x: p.x - this.facing * L.pipoH * HEART_AT.x, y: p.y - L.pipoH * HEART_AT.y, dir: (this.facing * -1) as 1 | -1 };
  }

  /** 受け取る手もと（場面の px） */
  hands(): { x: number; y: number } {
    const h = poseHold(this.L, this.def, "catch") ?? { x: this.L.face * 0.4, y: -this.L.face };
    return { x: this.x + this.facing * h.x, y: groundY(this.L, this.x) + this.y + h.y };
  }

  /** 受け取ったちゅ～るを持つ・離す */
  hold(on: boolean) {
    this.treatOn = on;
    this.placeTreat();
  }
  /** 受け取るたびに体がぽよん */
  bounce(frames: Keyframe[], ms: number) {
    this.m.play(this.hop, frames, { duration: ms, easing: "ease-out" });
  }
}
