/**
 * **立っている所 → まわりの音の大きさと左右。**（純粋な関数。1秒に4回だけ呼ぶ）
 *
 * - 風はどこでも。水は川と海の近いほう。市場は市の通り。かまどは宿の庭（場所は島の装いの表から渡される）
 * - 輪は同時に3つまで。軽い端末（段2・3）は風だけ
 */
import type { LoopId } from "./cues";
import { amp } from "./mix";

export type XY = { x: number; y: number };
/** 島の形のうち、音に要る所（`layout.ts` の `makeGeo` の答えと、島の定義の `shore`） */
export type Land = {
  river: readonly { x: number; y: number; w: number }[];
  shore: { cx: number; cy: number; squash: number };
  shoreRadius(a: number): number;
  market: XY;
  fires?: readonly XY[];
};
export type Around = { id: LoopId; gain: number; pan: number };

/** 半径 `near` までは満額、そこから距離で下げ、`gone` で 0 */
const fall = (d: number, near: number, gone: number): number => {
  if (d >= gone) return 0;
  const g = near / Math.max(near, d);
  const end = gone * 0.8;
  return d > end ? g * (1 - (d - end) / (gone - end)) : g;
};
const side = (dx: number, wide: number): number => Math.max(-0.7, Math.min(0.7, (dx / wide) * 0.7));

/** いちばん近い水（川の岸か、海の岸）までの距離と、その左右 */
export function waterAt(l: Land, p: XY): { d: number; dx: number } {
  let best = { d: Infinity, dx: 0 };
  for (let i = 0; i < l.river.length - 1; i++) {
    const a = l.river[i];
    const b = l.river[i + 1];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy || 1)));
    const dx = a.x + vx * t - p.x;
    const d = Math.max(0, Math.hypot(dx, a.y + vy * t - p.y) - (a.w + (b.w - a.w) * t) / 2);
    if (d < best.d) best = { d, dx };
  }
  const { cx, cy, squash } = l.shore;
  const dx = p.x - cx;
  const dy = (p.y - cy) / squash;
  const r = l.shoreRadius(Math.atan2(dx, -dy));
  const at = Math.hypot(dx, dy) || 1;
  const sea = Math.max(0, r - at);
  if (sea < best.d) best = { d: sea, dx: (dx / at) * (sea + 40) };
  return best;
}

/**
 * いま鳴らす輪
 * @param l 島の形
 * @param p 主人公の足元
 * @param lite 軽い端末か（段2・3）
 * @return 輪（大きい順に3つまで。ここに無い輪は消す）
 */
export function aroundOf(l: Land, p: XY, lite = false): Around[] {
  const wind: Around = { id: "wind", gain: 1, pan: 0 };
  if (lite) return [wind];
  const w = waterAt(l, p);
  const m = Math.hypot(p.x - l.market.x, (p.y - l.market.y) * 1.4);
  const all: Around[] = [
    /* −18 −20·log10(d/90)（表の大きさが −18 なので、ここは距離の分だけ）。700 で 0 */
    { id: "water", gain: fall(w.d, 90, 700), pan: side(w.dx, 220) },
    { id: "market", gain: fall(m, 260, 900), pan: side(l.market.x - p.x, 500) },
  ];
  let fire: Around | null = null;
  for (const f of l.fires ?? []) {
    const gain = fall(Math.hypot(p.x - f.x, p.y - f.y), 90, 420);
    if (gain > (fire?.gain ?? 0)) fire = { id: "hearth", gain, pan: side(f.x - p.x, 200) };
  }
  if (fire) all.push(fire);
  return [wind, ...all.filter((a) => a.gain > amp(-40)).sort((a, b) => b.gain - a.gain).slice(0, 2)];
}

/** 次の小鳥までの長さ（秒。20〜60） */
export const birdWait = (r: number): number => 20 + 40 * r;
