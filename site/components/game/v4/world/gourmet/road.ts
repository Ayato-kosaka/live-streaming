/**
 * **店から主人公までの、道の上の並び。** 匂いの帯はこの上を流れる（まっすぐ引くと、家の屋根を突き抜けて、来る方向が分からない）。
 * 店ごとに「店までの道のり」の表を1度だけ作り、主人公の足もとから、いちばん近づく升へ下りていく
 */

import type { XY } from "../../../islands/types";
import { makeGeo } from "../../../layout";
import { ISLAND4 } from "../../district";
import type { P4 } from "../stage";

type Net = ReturnType<ReturnType<typeof makeGeo>["roadNet"]>;
let net: Net | null = null;
const fields = new Map<string, Float32Array>();

/** 道の網を先に作っておく（初めて歩く前。1度だけ） */
export const warmRoad4 = (): void => void (net ??= makeGeo(ISLAND4).roadNet());

/**
 * 店から主人公への道。
 * @param id 店の字
 * @param shop 店の立つ所
 * @param me 主人公
 * @return 道の点（はじめが店）と、道のり。道に乗れなければ、まっすぐ
 */
export function roadTo4(id: string, shop: XY, me: P4): { pts: P4[]; far: number } {
  warmRoad4();
  const n = net!;
  const line = { pts: [{ x: shop[0], y: shop[1] }, me], far: Math.hypot(shop[0] - me.x, shop[1] - me.y) };
  let f = fields.get(id);
  if (!f) {
    const e = n.entry(shop[0], shop[1]);
    if (!e) return line;
    f = Float32Array.from(n.field([e.c], [e.d]));
    fields.set(id, f);
  }
  const at = n.entry(me.x, me.y);
  if (!at || !(f[at.c] < Infinity)) return line;
  const W = n.GW;
  const out: P4[] = [me];
  let c = at.c;
  for (let k = 0; k < 400; k++) {
    let best = c;
    const i = c % W;
    const j = (c / W) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        const a = i + di;
        const b = j + dj;
        if (a >= 0 && b >= 0 && a < W && b < n.GH && f[b * W + a] < f[best]) best = b * W + a;
      }
    if (best === c) break;
    c = best;
    out.push({ x: ((c % W) + 0.5) * n.cell, y: (((c / W) | 0) + 0.5) * n.cell });
  }
  out.push({ x: shop[0], y: shop[1] });
  return { pts: out.reverse(), far: f[at.c] + at.d };
}
