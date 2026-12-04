/**
 * 豚のときの、アラート明けのピポ（`PipoTreat.tsx`）の置き場と大きさ。描くことはしない（試験から呼べるように）。
 *
 * 豚の箱（`PiggyGauge` の `gaugeWidth × gaugeHeight`。Dimensions の幅の 1.2 倍）の中の px で決める。
 * 豚は箱の横 17〜85%（しっぽまで）に、下の端まで描かれていて、左を向いている。ピポは**豚のおしりの横**に立つ
 * （字は箱の真ん中の縦の帯なので、ピポは字に乗らない）。
 *
 * 絵は `public/alert/tip/pipo-*.png`（PR #1482。顔の幅 約100px でそろえてあり、歩く・跳ねるは右向き）。
 */
import { CASTLE_TIMES, PIG_BOX } from "../../season/bank/castle";

/** 使うポーズ。足もと（絵の幅・高さに対する割合）は、不透明な所の下の端と、下の 12% の帯の真ん中で測った */
export const TIP_POSES = {
  hop: { file: "/alert/tip/pipo-hop.png", size: [165, 150], foot: [0.5, 0.93] },
  sit: { file: "/alert/tip/pipo-sit.png", size: [146, 181], foot: [0.483, 0.895] },
  hug: { file: "/alert/tip/pipo-hug.png", size: [153, 196], foot: [0.487, 0.898] },
  cheer: { file: "/alert/tip/pipo-cheer.png", size: [129, 201], foot: [0.509, 0.91] },
} as const;
export type TipPose = keyof typeof TIP_POSES;

/** tip の絵の顔の幅（絵の px。どのポーズも同じ縮尺） */
const ART_FACE = 100;

/**
 * 顔の幅（豚の箱の幅に対する割合）。**城のピポと同じ大きさ**にする: 城の顔は場面（豚の 1.6 倍の箱）の幅の 13.5%
 * （`castle.json` の `pipo.face`。あやと 2026-11-02「ピポもうちょっと大きくしないと見えない」）。
 * 豚の箱は Dimensions の幅の 1.2 倍なので、0.135 × 178/218 × 1.6 ÷ 1.2 ≒ 14.7%（Dimensions 218 で約 38px、配信で約 54px）
 */
export const TIP_FACE = (0.135 * PIG_BOX.w * CASTLE_TIMES) / 1.2;

/**
 * 抱えたちゅ～る（`hug` の絵の中）。真ん中（絵の幅・高さに対する割合）・軸の傾き（度）・長さ（絵の px）。
 * 飛んできたちゅ～るは、ここへ、この傾きと長さにそろって着く（着いた瞬間に `hug` の絵へ替える）
 */
export const HUG_TREAT = { at: [0.603, 0.515], angle: -48.5, len: 62 } as const;
/** `treat.png`（120×94）の軸の傾き（度）と長さ（絵の px）。上と同じ測り方（不透明な所の主軸、4σ） */
export const TREAT_ART = { w: 120, angle: -29.5, len: 137 } as const;

export type TreatLayout = {
  /** 絵の px → 画面の px */
  k: number;
  /** ピポの足もと（立つ所） */
  spot: { x: number; y: number };
  /** 跳んでくる所・跳んでいく所（右の外） */
  enter: { x: number; y: number };
  leave: { x: number; y: number };
  /** ちゅ～るが着く所（抱えたちゅ～るの真ん中） */
  catchAt: { x: number; y: number };
  /** 飛ぶちゅ～るの幅（px） */
  treatW: number;
  /** 着いたときの大きさ（飛ぶ幅に対する倍）と傾き（度。絵の向きからの回し） */
  endScale: number;
  endAngle: number;
  /** 弧の高さ・出る所の散らし */
  lift: number;
  spread: { x: number; y: number };
  /** 跳ねる高さ（バンザイ） */
  hopH: number;
};

/** 豚の箱 `w × h`（px）での置き場 */
export function treatLayout(w: number, h: number): TreatLayout {
  const k = (TIP_FACE * w) / ART_FACE;
  // おしりの横。足もとは箱の下の端（豚の足と同じ地面）
  const spot = { x: w * 0.92, y: h };
  const hug = TIP_POSES.hug;
  const catchAt = {
    x: spot.x + (HUG_TREAT.at[0] - hug.foot[0]) * hug.size[0] * k,
    y: spot.y + (HUG_TREAT.at[1] - hug.foot[1]) * hug.size[1] * k,
  };
  // 飛ぶちゅ～るは顔の幅の 1.1 倍（Dimensions 218 で約 42px。前の金貨と同じくらいの目方）
  const treatW = TIP_FACE * w * 1.1;
  const flyLen = (TREAT_ART.len * treatW) / TREAT_ART.w;
  return {
    k,
    spot,
    enter: { x: spot.x + w * 0.2, y: h * 0.96 },
    leave: { x: spot.x + w * 0.24, y: h * 0.96 },
    catchAt,
    treatW,
    endScale: (HUG_TREAT.len * k) / flyLen,
    endAngle: HUG_TREAT.angle - TREAT_ART.angle,
    lift: h * 0.45,
    spread: { x: w * 0.3, y: h * 0.3 },
    hopH: h * 0.12,
  };
}

/** ポーズの絵の大きさ（px） */
export function tipPoseSize(p: TipPose, k: number): { w: number; h: number } {
  const s = TIP_POSES[p].size;
  return { w: s[0] * k, h: s[1] * k };
}
