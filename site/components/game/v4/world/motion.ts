/**
 * **主人公の体の動きの数。**（`stage.ts` の `Motion4`。画面も描き手も知らない、時刻 → 姿の関数だけ）
 *
 * 新しい歩きの絵は作らない。いまの1枚の姿を、傾き・伸び縮み・上下で動かし、手の物（`gear.ts`）を体の手前に出す。
 * 着せ替えた姿（1枚の絵）でも、あやとの姿（向きの絵）でも、同じ数で動く。長さの単位は島の単位（主人公の背が 60）
 */

import type { Hold4, Motion4 } from "./stage";

/** 体の姿。`x`・`y` は足元からのずれ、`rot` は足元を軸にした傾き */
export type Pose4 = {
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  /** 手の物の置き場（足元から。横は、向いている側が正）と傾き（向いている側へ倒すのが正） */
  gear: { x: number; y: number; rot: number } | null;
  /** 頭の上の印（強さ 0〜1）。`spark` 気づいた・`sweat` 慌てた・`gloom` 落ちこんだ */
  mark: { k: "spark" | "sweat" | "gloom"; v: number } | null;
};

const REST: Pose4 = { x: 0, y: 0, rot: 0, sx: 1, sy: 1, gear: null, mark: null };
const TAU = Math.PI * 2;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (p: number) => p * p * (3 - 2 * p);
/** a〜b 秒のあいだに 0 → 1 */
const ramp = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a)));
/** a〜b 秒の1つの山 */
const bump = (t: number, a: number, b: number) => (t <= a || t >= b ? 0 : Math.sin(((t - a) / (b - a)) * Math.PI));

/** 決まった長さ（秒）。`aim`・`sit` は止めるまで */
export const MOTION_S: Readonly<Record<Motion4, number>> = {
  look: 0.5,
  notice: 0.8,
  peek: 1.3,
  panic: 1.2,
  toss: 0.7,
  swing: 0.9,
  lift: 1.4,
  down: 1.4,
  aim: Infinity,
  sit: Infinity,
  eat: 1.24,
  hmm: 0.95,
  yum: 0.9,
  tend: Infinity,
  stand: 0.25,
};
/** 材料が手を離れる時刻（秒。`toss`） */
export const TOSS_AT = 0.24;
/** 手に物を持って見せる動き（かならず横を向く） */
export const SIDE4: ReadonlySet<Motion4> = new Set<Motion4>(["toss", "swing", "lift", "aim", "eat", "hmm", "yum", "tend"]);
/** 椅子に座ったままの動き（座る面を出し、腰の高さを変えない） */
export const SEAT_MOVE4: ReadonlySet<Motion4> = new Set<Motion4>(["sit", "eat", "hmm", "yum"]);
/** 正面を向く動き（顔が見えないと読めない） */
export const FRONT4: ReadonlySet<Motion4> = new Set<Motion4>(["panic", "down", "notice"]);
/** 動きを減らす設定で見せる、止めた1枚の時刻（秒） */
const STILL_S: Readonly<Record<Motion4, number>> = { look: 0.2, notice: 0.18, peek: 0.6, panic: 0.3, toss: 0.3, swing: 0.17, lift: 0.8, down: 0.7, aim: 1, sit: 1, eat: 0.3, hmm: 0.5, yum: 0.4, tend: 1, stand: 1 };

/** 何も言わないときに持つ物 */
export const holdOf = (kind: Motion4, hold?: Hold4 | null, art?: unknown): Hold4 | null =>
  hold !== undefined ? hold : kind === "swing" ? "pan" : kind === "aim" ? "camera" : kind === "lift" ? "plate" : kind === "sit" && art ? "plate" : null;

/**
 * その時刻の姿。
 * @param kind 動き
 * @param t0 始めてからの秒
 * @param o `total` 長さ（秒）・`hold` 手の物・`tilt` 構える上下の傾き・`calm` 動きを減らす設定
 */
export function poseOf(kind: Motion4, t0: number, o: { total: number; hold: Hold4 | null; tilt?: number; calm?: boolean }): Pose4 {
  const t = o.calm ? STILL_S[kind] : t0;
  const T = Number.isFinite(o.total) ? o.total : 1e9;
  /** 入りと戻り（終わりぎわの 0.18 秒で、いつもの姿へ） */
  const on = o.calm ? 1 : Math.min(ramp(t, 0, 0.14), 1 - ramp(t, T - 0.18, T));
  const p: Pose4 = { ...REST };
  switch (kind) {
    case "look": {
      const b = bump(t, 0, 0.3);
      p.sy = 1 - 0.07 * bump(t, 0, 0.12);
      p.y = -4 * b;
      p.rot = 0.07 * on;
      return p;
    }
    case "notice": {
      const up = bump(t, 0.06, 0.36);
      p.y = -13 * up;
      p.sy = 1 - 0.12 * bump(t, 0, 0.09) + 0.09 * up - 0.08 * bump(t, 0.36, 0.48);
      p.sx = 2 - p.sy;
      /* 降りたあと、体を反らせて見上げる */
      p.rot = -0.1 * Math.min(ramp(t, 0.3, 0.46), 1 - ramp(t, T - 0.16, T));
      p.mark = { k: "spark", v: o.calm ? 1 : Math.min(ramp(t, 0.04, 0.14), 1 - ramp(t, T - 0.22, T)) };
      return p;
    }
    case "peek": {
      /* 背伸びして、窓のほうへ体を傾け、左右に覗く */
      p.sy = 1 + 0.11 * on;
      p.sx = 1 - 0.05 * on;
      p.rot = 0.19 * on + 0.035 * on * Math.sin(t * 7);
      p.x = 5 * on + 1.5 * on * Math.sin(t * 7);
      return p;
    }
    case "panic": {
      const s = Math.sin(t * TAU * 7);
      p.x = 2.4 * s * on;
      p.rot = 0.075 * Math.sin(t * TAU * 3.5) * on;
      p.y = -4 * Math.abs(Math.sin(t * TAU * 3.5)) * on;
      p.sy = 1 - 0.05 * on;
      p.mark = { k: "sweat", v: on };
      return p;
    }
    case "toss": {
      const back = bump(t, 0, TOSS_AT + 0.04);
      const fwd = bump(t, TOSS_AT - 0.04, 0.58);
      p.rot = -0.2 * back + 0.27 * fwd;
      p.sy = 1 - 0.09 * back + 0.05 * fwd;
      p.y = -5 * fwd;
      p.x = -3 * back + 4 * fwd;
      return p;
    }
    case "swing": {
      /* 1回 0.45 秒。下げて、はね上げる */
      const c = (t % 0.45) / 0.45;
      const up = Math.sin(c * TAU - Math.PI / 2) * 0.5 + 0.5;
      p.rot = (0.12 - 0.2 * up) * on;
      p.y = -4 * up * on;
      p.sy = 1 + (0.04 * up - 0.03) * on;
      const pan = o.hold !== "turner" && o.hold !== "broom";
      p.gear =
        o.hold === "broom"
          ? { x: 13 + 13 * up, y: -22, rot: 0.55 - 0.9 * up }
          : { x: 20 + 2 * up, y: -22 - 13 * up, rot: pan ? 0.24 - 0.62 * up : 0.95 - 1.25 * up };
      return p;
    }
    case "lift": {
      const dip = bump(t, 0, 0.26);
      const up = ramp(t, 0.22, 0.46);
      p.sy = 1 - 0.14 * dip + 0.05 * up * on;
      p.y = -9 * bump(t, 0.24, 0.56);
      /* 受けるときは胸の前、掲げると頭の上。少し反る */
      p.gear = { x: 17 * (1 - up), y: -20 - 46 * up, rot: 0 };
      p.rot = 0.1 * dip * (1 - up);
      /* 皿を掲げるときは、頭の上に料理の名前と星が出る。開く光の線は出さない（星の字に重なっていた） */
      if (o.hold !== "plate") p.mark = { k: "spark", v: o.calm ? 1 : Math.min(ramp(t, 0.44, 0.56), 1 - ramp(t, T - 0.2, T)) };
      return p;
    }
    case "down": {
      const sigh = Math.sin(clamp((t - 0.35) / 0.8) * Math.PI);
      p.sy = 1 - (0.15 + 0.035 * sigh) * on;
      p.sx = 1 + 0.06 * on;
      p.rot = 0.11 * on;
      p.y = 1.5 * on;
      p.mark = { k: "gloom", v: on };
      if (o.hold) p.gear = { x: 5, y: -20, rot: 0 };
      return p;
    }
    case "aim": {
      /* 腰を落として、カメラを顔の高さに */
      const br = o.calm ? 0 : Math.sin(t * 2.4) * 0.8;
      p.sy = 1 - 0.07 * on;
      p.sx = 1 + 0.03 * on;
      p.rot = (0.09 - 0.3 * (o.tilt ?? 0)) * on;
      p.gear = { x: 17, y: -33 + br * on - 5 * (o.tilt ?? 0), rot: -(o.tilt ?? 0) };
      return p;
    }
    case "sit": {
      const k = o.calm ? 1 : ramp(t, 0, 0.22);
      /* 小さく跳ねて、腰を落とす（座る面が腿の前を通る。`gear.ts`） */
      p.y = -9 * bump(t, 0, 0.22) + 1 * k;
      p.sy = 1 - 0.09 * k + (o.calm ? 0 : 0.012 * Math.sin(t * 3));
      p.gear = { x: 19, y: -29, rot: 0 };
      return p;
    }
    case "eat": {
      /* 座ったまま、匙が口に届くたびに小さくうなずく */
      const nod = Math.max(0, Math.sin((t / 0.62) * TAU - 0.9));
      p.sy = 0.91 - 0.03 * nod;
      p.y = 1;
      p.gear = { x: 19, y: -29, rot: 0 };
      return p;
    }
    case "hmm": {
      /* 座ったまま、首をかしげて止まる（答えがちがった） */
      p.sy = 0.91;
      p.y = 1;
      p.rot = -0.09 * on;
      p.gear = { x: 19, y: -29, rot: 0 };
      return p;
    }
    case "yum": {
      /* 座ったまま、2回はずむ（ぜんぶ合っていた） */
      const up = Math.abs(Math.sin((t / T) * TAU));
      p.sy = 0.91 + 0.09 * up * on;
      p.sx = 1 - 0.03 * up * on;
      p.y = 1 - 5 * up * on;
      p.gear = { x: 19, y: -29, rot: 0 };
      return p;
    }
    case "tend": {
      /* 台のそばで、静かに息をする（膝を少しゆるめて、火を見ている） */
      const br = o.calm ? 0 : Math.sin(t * 2.6);
      p.sy = 1 - (0.012 + 0.012 * br) * on;
      p.rot = 0.02 * on;
      p.gear = { x: 20, y: -23 + 0.8 * br * on, rot: 0.3 };
      return p;
    }
    case "stand":
      p.y = -5 * bump(t, 0, 0.25);
      return p;
  }
}
