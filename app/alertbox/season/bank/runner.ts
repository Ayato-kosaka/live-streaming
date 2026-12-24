/**
 * 1月のピポの振付け。体（14枚の切り絵）と、まばたき・足運び・顔を洗う・首をかしげる・宙返り・居眠りは
 * 10月の黒猫（`kuro.ts`）のものをそのまま使い、ここには**だるまと回る地面があるときの動き**だけを足す。
 *
 * - 場面の単位は px（`U = 1`）。`y` は**地面のふちからの高さ**（0 = ふちの上、負 = 宙）で、
 *   丸みに沿った位置と傾きには `KuroGeo.at` が直す
 * - 地面はずっと左へ流れているので、走っているのがふだん。立ち止まる芸のあいだは地面に少し運ばれて左へ流れ、
 *   終わったら走って戻る（`drifting`）
 */
import type { RigHandle } from "../rig/RigView";
import { EASE, range, type Motion, type Rand } from "../rig/motion";
import { Kuro, done, wait, type KuroFrame, type KuroGeo } from "./kuro";
import { RIDE, groundTilt, groundY, rideFoot, type RunLayout } from "./run";

/** 足の置き場。手前はふちより少し下（だるまの前）、奥はふちの上（だるまの後ろ） */
const LANE = { front: 0.022, back: -0.006 } as const;
/** 走りの1歩（ms）と前傾（度）。`dash` は一気に加速 */
const STEP = { run: 165, dash: 120, back: 200 } as const;
/** 地面に運ばれる速さ（場面の幅 / 秒） */
const DRIFT = 0.06;

/** 走る場所（px）。右はだるまの右の空き、左はだるまの後ろから体が半分出る所 */
export function runnerSpots(L: RunLayout) {
  // 顔は足より前へ 0.7 背ぶん出る（前傾のとき）。端で鼻先が切れない所まで
  const half = L.pipoH * 0.73;
  return {
    min: half,
    max: L.W - half,
    /** ふだん走る所（だるまの右） */
    right: [L.daruma.right + L.pipoH * 0.2, L.W - half] as [number, number],
    left: half,
  };
}

/** 丸い地面の上の `(x, 高さ)` を transform に。ふちに立つときだけ、丸みぶん傾く */
export function groundAtFn(L: RunLayout) {
  return (x: number, y: number) => {
    const k = Math.max(0, Math.min(1, 1 + y / (L.H * 0.12)));
    return `translate(${x.toFixed(2)}px, ${(groundY(L, x) + y).toFixed(2)}px) rotate(${(groundTilt(L, x) * 0.7 * k).toFixed(2)}deg)`;
  };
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

export class Runner extends Kuro {
  private lean: Animation | null = null;
  private step = 0;
  private spots: ReturnType<typeof runnerSpots>;

  constructor(
    m: Motion,
    rig: RigHandle,
    host: HTMLDivElement,
    private L: RunLayout,
    f: KuroFrame,
    r: Rand,
    setFront: (front: boolean) => void,
    puff: (x: number, y: number, dir: number, n: number) => void,
    private hooks: RunnerHooks,
    treat: { url: string; width: number; height: number } | null
  ) {
    const s = runnerSpots(L);
    const geo: KuroGeo = {
      U: 1,
      groundY: L.H * LANE.front,
      minX: s.min,
      maxX: s.max,
      bucket: { left: L.daruma.left, right: L.daruma.right, cx: L.daruma.x, inY: 0, topY: 0 },
      pileY: null,
      kuroH: L.pipoH,
      at: groundAtFn(L),
    };
    super(m, rig, host, geo, f, r, setFront, puff, treat);
    this.spots = s;
    this.place((s.right[0] + s.right[1]) / 2, geo.groundY);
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

  // ------------------------------------------------------------------ 走る

  /**
   * 駆け足（1周 `step`×2）。10月の足運びは左右交互の小走りで、止め絵では歩いて見えた。ここでは前足どうし・後ろ足どうしを
   * そろえて、**体を伸ばして宙に浮く → 足を集めて着く**をくり返す（どのコマで止めても走っている形になる）
   */
  private gallop(step: number) {
    const { m, rig } = this;
    const P = step * 2;
    const loop = (el: Element | null, frames: Keyframe[], delay = 0) => {
      const a = m.play(el, frames, { duration: P, iterations: Infinity, delay: delay - P });
      if (a) this.cycle.push(a);
    };
    const two = (a: string, b: string): Keyframe[] => [
      { transform: a, easing: "ease-in-out" },
      { transform: b, offset: 0.5, easing: "ease-in-out" },
      { transform: a },
    ];
    const up = this.H * 0.1;
    // 0 = 伸びて宙に、0.5 = 集めて着く
    loop(this.bob, two(`translateY(${-up}px) rotate(-3deg)`, "translateY(0px) rotate(4deg)"));
    loop(rig.part("body"), two("scale(1.09, 0.94)", "scale(0.94, 1.07)"));
    loop(rig.part("leg_f_near"), two("rotate(-56deg)", "rotate(34deg)"));
    loop(rig.part("leg_f_far"), two("rotate(-44deg)", "rotate(40deg)"), 34);
    loop(rig.part("leg_b_near"), two("rotate(50deg)", "rotate(-34deg)"));
    loop(rig.part("leg_b_far"), two("rotate(38deg)", "rotate(-42deg)"), 34);
    // 頭は体と逆に。耳・鉢巻の端・しっぽは遅れて後ろへなびく
    loop(rig.part("head"), two("rotate(3deg)", "rotate(-5deg)"), 26);
    loop(rig.part("ear_near"), two("rotate(-20deg)", "rotate(-2deg)"), 60);
    loop(rig.part("ear_far"), two("rotate(-17deg)", "rotate(0deg)"), 74);
    loop(rig.part("hat_tip"), two("rotate(16deg)", "rotate(-12deg)"), 90);
    loop(rig.part("tail_root"), two("rotate(-16deg)", "rotate(12deg)"), 60);
    loop(rig.part("tail_tip"), two("rotate(-22deg)", "rotate(18deg)"), 110);
  }

  /** 走る足もとの土ぼこり（1周おき。後ろへ残る） */
  private dustLoop(step: number) {
    const id = ++this.dustId;
    const tick = () => {
      if (!this.alive || id !== this.dustId) return;
      const p = this.now();
      this.puff(p.x - this.facing * this.H * 0.26, this.y, -this.facing, 1);
      this.m.after(step * 2, tick);
    };
    this.m.after(step, tick);
  }
  private dustId = 0;

  /** 走り始める（止めるまで足が回る） */
  startRun(step: number = STEP.run) {
    if (this.step === step) return;
    this.stopCycle();
    this.step = step;
    this.gallop(step);
    this.dustLoop(step);
    this.lean?.cancel();
    const deg = step <= STEP.dash ? 11 : 6;
    this.lean = this.m.play(this.tilt, [{ transform: "rotate(0deg)" }, { transform: `rotate(${deg}deg)` }], { duration: 160, fill: "forwards", easing: "ease-out" });
    this.face_(null, this.r() < 0.55 ? "open" : "omega");
  }

  /** 足を止める（体はそのまま） */
  stopRun() {
    if (!this.step) return;
    this.step = 0;
    this.dustId++;
    this.stopCycle();
    this.lean?.cancel();
    this.lean = null;
    this.face_(null);
  }

  /** くるっと向きを変える（走りながら。小さく跳ねて裏返る） */
  private async flip(to: 1 | -1) {
    if (to === this.facing) return;
    const a = this.m.play(this.face, [{ transform: `scaleX(${this.facing})` }, { transform: `scaleX(${to})` }], { duration: 110, easing: "ease-in-out", fill: "forwards" });
    this.m.play(this.hop, [
      { transform: "translateY(0px)", easing: EASE.up },
      { transform: `translateY(${-this.H * 0.14}px)`, offset: 0.5, easing: EASE.down },
      { transform: "translateY(0px)" },
    ], { duration: 170 });
    await done(a, 110, this.m);
    this.facing = to;
    this.commit();
    a?.cancel();
  }

  private setLane(l: keyof typeof LANE) {
    this.setFront(l === "front");
    return this.L.H * LANE[l];
  }

  /** 走って（または流されて）`to` まで。丸みに沿って動く */
  private async go(to: number, ms: number, o: { face?: 1 | -1; lane?: keyof typeof LANE; step?: number; ease?: "both" | "out" | "none" } = {}) {
    const { m } = this;
    to = Math.max(this.spots.min, Math.min(this.spots.max, to));
    const y1 = o.lane ? this.setLane(o.lane) : this.y;
    this.startRun(o.step ?? STEP.run);
    await this.flip(o.face ?? (to >= this.x ? 1 : -1));
    const [x0, y0] = [this.x, this.y];
    const e = (t: number) => (o.ease === "none" ? t : o.ease === "out" ? 1 - (1 - t) * (1 - t) : t * t * (3 - 2 * t));
    const n = 10;
    const frames = Array.from({ length: n + 1 }, (_, i) => {
      const k = e(i / n);
      return { transform: this.g.at!(x0 + (to - x0) * k, y0 + (y1 - y0) * k) };
    });
    const a = m.play(this.pos, frames, { duration: ms, fill: "forwards", easing: "linear" });
    await done(a, ms, m);
    this.x = to;
    this.y = y1;
    this.commit();
    a?.cancel();
  }

  /** 立ち止まる芸のあいだ、地面に運ばれて少し左へ流れる */
  private async drifting(act: () => Promise<void>, stopAt = this.spots.min) {
    const { m } = this;
    const x0 = this.x;
    const v = this.L.W * DRIFT;
    const to = Math.max(stopAt, x0 - v * 6);
    const ms = Math.max(1, ((x0 - to) / v) * 1000);
    const n = 6;
    const a = m.play(this.pos, Array.from({ length: n + 1 }, (_, i) => ({ transform: this.g.at!(x0 + ((to - x0) * i) / n, this.y) })), { duration: ms, fill: "forwards", easing: "linear" });
    const t0 = m.time();
    await act();
    this.x = x0 + (to - x0) * Math.min(1, (m.time() - t0) / ms);
    this.commit();
    a?.cancel();
  }

  /** ふだん: だるまの右を、前へ出たり下がったりしながら走る。だるまの左にいれば右へ戻る */
  async ahead(ms: number) {
    const [a, b] = this.spots.right;
    if (this.x < a - 6) return this.lapBack(this.r() < 0.5);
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
    await this.go(range(this.r, this.spots.right[0] + 6, this.spots.right[1]), 720, { face: 1, lane: front ? "front" : "back", ease: "both", step: STEP.dash });
    this.setLane("front");
  }

  /** だるまのまわりを1周: 後ろを左へ抜けて、くるっと向きを変えて戻る */
  async lap() {
    this.hooks.brush(-1);
    await this.go(this.spots.left, 760, { face: -1, lane: "back", step: STEP.dash });
    // 左の端で顔を見せる（足はその場で回ったまま、少し流される）
    await this.go(this.spots.left + 6, 260, { face: -1, step: STEP.run });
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
    await this.leap(Math.min(this.spots.max, this.x + this.facing * this.L.W * 0.04), this.y, 480, this.H * 0.42);
    this.startRun();
  }

  /** その場の芸（止まって、地面に少し運ばれる） */
  async still(t: "wash" | "tilt" | "spin" | "nap") {
    this.stopRun();
    await this.skid(Math.min(this.spots.max, this.x + 6));
    const min = this.spots.right[0] - this.H * 0.22;
    await this.drifting(() => (t === "nap" ? this.nap() : this.trick(t)), Math.min(this.x, min));
  }

  /** だるまの後ろに隠れて、左から、右からのぞき込む */
  async peekOut() {
    const { m, rig, L } = this;
    const D = L.daruma;
    const reach = this.H * 0.2;
    await this.go(D.x, 480, { face: -1, lane: "back", step: STEP.run });
    this.hooks.brush(-1);
    const look = async (to: number, face: 1 | -1, eyes: string, mouth: string) => {
      await this.go(to, 340, { face, step: STEP.back, ease: "out" });
      this.stopRun();
      this.face_(eyes, mouth);
      // 体は隠したまま、首をのばして傾ける
      const a = m.play(this.tilt, [
        { transform: "translateX(0px) rotate(0deg)", easing: EASE.back },
        { transform: `translateX(${this.H * 0.06}px) rotate(12deg)` },
      ], { duration: 260, fill: "forwards" });
      m.play(rig.part("head"), [
        { transform: "rotate(0deg)", easing: EASE.back },
        { transform: "rotate(-14deg)", offset: 0.25 },
        { transform: "rotate(-10deg)", offset: 0.6, easing: EASE.back },
        { transform: "rotate(6deg)", offset: 0.8 },
        { transform: "rotate(0deg)" },
      ], { duration: 1050 });
      m.play(rig.part("ear_near"), [{ transform: "rotate(0deg)" }, { transform: "rotate(-20deg)", offset: 0.3 }, { transform: "rotate(4deg)", offset: 0.5 }, { transform: "rotate(0deg)" }], { duration: 700, delay: 200 });
      m.play(rig.part("tail_root"), [{ transform: "rotate(-20deg)" }, { transform: "rotate(20deg)" }], { duration: 240, iterations: 4, direction: "alternate", easing: "ease-in-out" });
      await wait(m, 1050);
      this.face_(null);
      a?.cancel();
    };
    await look(D.left + reach, -1, "surprised", "omega");
    await this.go(D.x + 4, 300, { face: 1, step: STEP.run });
    await look(D.right - reach, 1, "smile", "open");
    await this.go(this.spots.right[0] + 10, 360, { face: 1, step: STEP.run });
    this.setLane("front");
  }

  /** だるまの頭に飛び乗って、玉乗りのように足踏みする。景色は少し引く */
  async ride(beats = 6) {
    const { m, L } = this;
    const D = L.daruma;
    this.hooks.zoom(true, 460);
    await this.go(D.right + this.H * 0.3, 380, { face: -1, lane: "front", step: STEP.run });
    this.stopRun();
    const foot = (deg: number) => {
      const p = rideFoot(L, deg);
      return { x: p.x, y: p.y - groundY(L, p.x) };
    };
    const f0 = foot(0);
    await this.leap(f0.x, f0.y, 520, this.H * 0.3, undefined);
    this.hooks.landed();
    this.face_(null, "open");
    // だるまの傾きと足の置き場を、同じ長さ・同じコマで動かす（足が頭から離れない）
    const ms = beats * RIDE.beat;
    const sway = Array.from({ length: beats + 1 }, (_, i) => {
      const edge = i === 0 || i === beats;
      return { deg: edge ? 0 : (i % 2 ? 1 : -1) * RIDE.sway * (i === 1 || i === beats - 1 ? 0.7 : 1), offset: i / beats };
    });
    this.hooks.sway(sway, ms);
    const a = m.play(this.pos, sway.map((s) => {
      const p = rideFoot(L, s.deg);
      return { transform: `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) rotate(${(s.deg * 0.5).toFixed(2)}deg)`, offset: s.offset, easing: "ease-in-out" };
    }), { duration: ms });
    this.runCycle(200, 0.035);
    const mid = Math.floor(beats / 2);
    for (let i = 0; i < beats; i++) {
      // 途中で向きを変えて、反対まわりに足踏み。最後はにっこり
      if (i === mid) void this.flip((this.facing * -1) as 1 | -1);
      if (i === mid + 1) this.face_("smile", "open");
      await wait(m, RIDE.beat);
    }
    await done(a, 0, m);
    this.stopCycle();
    this.face_(null);
    // 右へ飛び降りる。景色を戻すのは落ち始めてから（先に戻すと、まだ高い所にいるピポの耳が枠の上で切れる）
    m.after(380, () => this.hooks.zoom(false, 460));
    m.after(170, () => this.hooks.left());
    await this.leap((this.spots.right[0] + this.spots.right[1]) / 2, L.H * LANE.front, 500, this.H * 0.08);
    this.startRun();
  }

  // ------------------------------------------------------------------ 喜ぶ・受け取る

  /** 両手を上げて弾む */
  async joy() {
    this.stopRun();
    // 左（だるまの方）を向いているときは、鼻先がだるまの目に掛からない所まで
    const near = this.facing < 0 ? this.L.daruma.right + this.H * 0.55 : this.spots.right[0] - this.H * 0.1;
    await this.drifting(() => this.rejoice(), Math.min(this.x, near));
  }

  /** ちゅ～るを受け取る形（上を見て両手を上げる）。返した関数で元に戻る */
  async reach(): Promise<() => void> {
    const { m, rig } = this;
    // いちばん右へ寄って、だるまの方（アラートの面が明ける真ん中）を向く
    await this.go(this.spots.max, 320, { face: 1, lane: "front", ease: "out" });
    this.stopRun();
    await this.flip(-1);
    this.face_("surprised", "open");
    const bx = (this.f.backFeetX - this.f.feetX) * this.rig.scale;
    const hold = (el: Element | null, t: string) => m.play(el, [{ transform: "rotate(0deg)" }, { transform: t }], { duration: 220, easing: EASE.back, fill: "forwards" });
    const held = [
      m.play(this.tilt, [
        { transform: `translateX(${bx}px) rotate(0deg) translateX(${-bx}px)`, easing: EASE.back },
        { transform: `translateX(${bx}px) rotate(-20deg) translateX(${-bx}px)` },
      ], { duration: 220, fill: "forwards" }),
      hold(rig.part("leg_f_near"), "rotate(-112deg)"),
      hold(rig.part("leg_f_far"), "rotate(-96deg)"),
      hold(rig.part("head"), "rotate(-10deg)"),
      m.play(rig.part("tail_root"), [{ transform: "rotate(-22deg)" }, { transform: "rotate(22deg)" }], { duration: 190, iterations: 12, direction: "alternate", easing: "ease-in-out" }),
    ];
    return () => held.forEach((a) => a?.cancel());
  }

  /** 受け取る手もと（場面の px） */
  hands(): { x: number; y: number } {
    return { x: this.x + this.facing * this.H * 0.36, y: groundY(this.L, this.x) + this.y - this.H * 0.56 };
  }

  /** 受け取ったちゅ～るをくわえる・離す */
  hold(on: boolean) {
    if (this.candyEl) this.candyEl.style.visibility = on ? "visible" : "hidden";
  }
  /** 受け取るたびに体がぽよん */
  bounce(frames: Keyframe[], ms: number) {
    this.m.play(this.hop, frames, { duration: ms, easing: "ease-out" });
  }
}
