/**
 * 貯金箱の「溜まる」表現。中身の絵（fill）を、波打つ水面で下から切り抜く。
 *
 * 豚（`PiggyBank.tsx`）と季節の貯金箱（`season/ThemedGauge.tsx`）の両方が使う。
 * **溜まり方を1か所に置く**ため。色は絵に任せて、ここは切り抜く形だけを決める。
 * 形（`makeWaveClipPath`）と、動かし方（`wavePlan`。描くのは `WaveFill.tsx`）をここに置く。
 *
 * ## 待機中に JS を起こさない（#1489 で見つけた。豚に戻る 12/1 の前に直した）
 *
 * 前は rAF を回し続けて、毎コマ clip-path の path を書き直していた（波を揺らし、15 秒ごとに 0 から溜め直す）。
 * 待機中も rAF 60 回/秒・描画 98.7 ms/秒（`alert_perf.yml` の豚の表。わざとの動きを止めても 97.0）で、
 * 配信のあいだずっとスマホ（PRISM）が毎コマ描き直していた。
 * いまは**合成だけで回る transform の動き**（Web Animations）にした。波の形は、水面の層に付けた波の形の
 * mask で作り、層を横へ（波）・縦へ（水位）動かす。中の絵は逆向きに同じだけ動かして、止まって見せる。
 * 見た目（波の高さ・山の数・速さ・2.2 秒で溜まって 15 秒ごとに溜め直す）は前と同じ。
 * 波の線だけ、前の折れ線（12 分割）が なめらかな正弦になった（ずれは 1px 余り）。
 */

// 波の設定（“描画”ではなく“切り抜き境界”用）
export const AMP = 8; // 波の高さ(px)
const WAVE_SPEED = 0.032; // 1フレームあたりの位相増分（大きいほど速い。前は 60 コマ/秒で回していた）
const SEGMENTS = 12; // 波の分割数（多いほど滑らか）
export const WAVES = 2; // 波の山数

export const DURATION = 2200; // ms（溜まる時間）
export const PERIOD = 15000; // ms（サイクル時間）

/** 波が1波長ぶん流れる時間（ms）。前の「1コマで位相 0.032」を 60 コマ/秒で回したのと同じ速さ */
export const WAVE_MS = ((Math.PI * 2) / (WAVE_SPEED * 60)) * 1000;
/** 前の溜まり方（easeOutCubic）と同じ緩急 */
export const FILL_EASING = "cubic-bezier(0.33, 1, 0.68, 1)";

export function clamp01(x: number) {
  return Math.max(0, Math.min(1, x));
}

/**
 * CSS clip-path 用の path を作る（要素のローカル座標 px）。
 *
 * `top` / `bottom` は「空」と「満杯」の水面の高さ。豚は箱いっぱいに描かれて
 * いるので 0 と h（既定）。季節の貯金箱は絵の中身の上下に合わせる
 * （絵の上下に透明な余白があっても、0% と 100% が中身の底と天辺に来るように）。
 */
export function makeWaveClipPath(
  w: number,
  h: number,
  progress01: number,
  phase: number,
  top = 0,
  bottom = h
) {
  // 水面の基準Y（上から）
  const waterY = top + (bottom - top) * (1 - progress01);

  // 水面がほぼ0の時は“何も見せない”クリップに
  if (progress01 <= 0.0001) {
    // 面積0に近い形（下端の線だけ）にしておく
    return `M 0 ${h} L ${w} ${h} L ${w} ${h} L 0 ${h} Z`;
  }

  // 上端が波の面（左→右）
  const step = w / SEGMENTS;

  let d = `M 0 ${waterY}`;
  for (let i = 0; i <= SEGMENTS; i++) {
    const x = i * step;
    const y =
      waterY + Math.sin((i / SEGMENTS) * Math.PI * 2 * WAVES + phase) * AMP;
    d += ` L ${x} ${y}`;
  }

  // 波線から下を全部見せるために下側で閉じる
  d += ` L ${w} ${h} L 0 ${h} Z`;
  return d;
}


/** 水面の高さ（箱の上からの px）。`top` / `bottom` は空と満杯の水面（`makeWaveClipPath` と同じ） */
export function waterY(h: number, progress01: number, top = 0, bottom = h) {
  return top + (bottom - top) * (1 - progress01);
}

export type WavePlan = {
  /** 切り抜く箱（箱の上の端からの px。満杯のとき波の山が箱の上へ出るぶん、上へ広げる） */
  clipTop: number;
  /** 水面の層の大きさ（横は1波長ぶん長い。流しても右の端が欠けない） */
  layerW: number;
  layerH: number;
  /** 1波長（px） */
  lambda: number;
  /** 水面の層の縦の位置（切り抜く箱の上からの px）。空のとき・溜まったとき */
  yEmpty: number;
  yFull: number;
  /** 波の形の mask（水面の層の左上から。上の端が波、下は全部見せる）。SVG の path */
  maskPath: string;
};

/**
 * 溜まり方の段取り（DOM に触らない。試験から呼べるように）。`progress01` が 0 に近いときは null（何も見せない。前と同じ）
 */
export function wavePlan(w: number, h: number, progress01: number, top = 0, bottom = h): WavePlan | null {
  const p = clamp01(progress01);
  if (p <= 0.0001) return null;
  const lambda = w / WAVES;
  const clipTop = Math.min(0, top - AMP * 2);
  const layerW = w + lambda;
  const layerH = h - top + AMP * 2;
  // 層の上の端は、波の谷より AMP 上（波の真ん中の線が層の上から AMP の所）
  const yEmpty = waterY(h, 0, top, bottom) - AMP - clipTop;
  const yFull = waterY(h, p, top, bottom) - AMP - clipTop;
  // 前の形は y = 水面 + sin(kx + 位相) × AMP。層が左へ x0 だけ流れたとき、位相 = k × x0 と同じ形になる
  const k = (Math.PI * 2) / lambda;
  const n = Math.ceil(layerW / 4);
  let d = `M 0 ${AMP}`;
  for (let i = 0; i <= n; i++) {
    const x = (layerW * i) / n;
    d += ` L ${round2(x)} ${round2(AMP + Math.sin(k * x) * AMP)}`;
  }
  d += ` L ${layerW} ${layerH} L 0 ${layerH} Z`;
  return { clipTop, layerW, layerH, lambda, yEmpty, yFull, maskPath: d };
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/**
 * 4つの動き（水面の層の縦・横と、中の絵の逆向きの縦・横）のコマ。**同じ時刻から流す**（呼ぶ側が startTime をそろえる）。
 * 縦は 15 秒ごとに空から 2.2 秒で溜まって止まる。横は1波長を一定の速さで流す
 */
export function waveFrames(plan: WavePlan): {
  level: Keyframe[];
  levelBack: Keyframe[];
  drift: Keyframe[];
  driftBack: Keyframe[];
} {
  const f = DURATION / PERIOD;
  const ty = (y: number) => `translate3d(0px, ${y}px, 0px)`;
  const tx = (x: number) => `translate3d(${x}px, 0px, 0px)`;
  const lv = (s: number): Keyframe[] => [
    { offset: 0, transform: ty(s * plan.yEmpty), easing: FILL_EASING },
    { offset: f, transform: ty(s * plan.yFull) },
    { offset: 1, transform: ty(s * plan.yFull) },
  ];
  return {
    level: lv(1),
    levelBack: lv(-1),
    drift: [{ transform: tx(0) }, { transform: tx(-plan.lambda) }],
    driftBack: [{ transform: tx(0) }, { transform: tx(plan.lambda) }],
  };
}
