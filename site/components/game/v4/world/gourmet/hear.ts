/**
 * **いまどの通りに居て、住人が何を言うか。**（V-C04-15。「匂わせは、いつも本当のことだけ」）
 *
 * 通りの境目では、2つの通りの店が同じ画面に入る。通りの名前だけで選ぶと、隣の店の匂いが流れている前で「しずかだね」と言い、
 * 画面のずっと外の店のことを「もうすぐかな」と言って、その場で待たせていた。だから、**いま居る所から見えるもの・届くもの**で決める
 */

import type { XY } from "../../../islands/types";
import { CARTS4, SHOPS4 } from "../../district";
import type { P4 } from "../stage";
import type { Open4 } from "./store";
import { AIR4, HUSH4, HUSH4B, LATE4, SMELL4, type Smell4 } from "./table";

const SITES = [...SHOPS4, ...CARTS4];
const far = (a: P4, b: readonly [number, number]) => Math.hypot(a.x - b[0], a.y - b[1]);

/**
 * いま居る通り。境目（2つの通りの店が、同じくらい近い所）では、店のすぐ前まで来るまで、入ったことにしない。
 * @param me 主人公
 * @param was さっきまで居た通り
 * @return 通りの id（どの通りにも居なければ null）
 */
export function streetAt4(me: P4, was: string | null): string | null {
  const best = new Map<string, number>();
  for (const s of SITES) best.set(s.street, Math.min(best.get(s.street) ?? Infinity, far(me, s.stand)));
  const [a, b] = [...best].sort((x, y) => x[1] - y[1]);
  if (a[0] !== was && a[1] < AIR4.street && (a[1] < AIR4.edge || (b?.[1] ?? Infinity) - a[1] > AIR4.edge)) return a[0];
  return was && (best.get(was) ?? Infinity) < AIR4.away ? was : null;
}

/** 遠い店のほう（東西南北。画面の上が北） */
const wayTo = (me: P4, to: XY): string => {
  const [x, y] = [to[0] - me.x, to[1] - me.y];
  return Math.abs(x) > Math.abs(y) ? (x < 0 ? "西" : "東") : y < 0 ? "北" : "南";
};

/** これから開く店。`lit` は、もう火を入れたか（開くまで、あと K-15 の `litSec` より短い） */
export type Next4 = { street: string; openAt: number; lit: boolean; scent: Smell4; stand: XY };
type Line4 = { text: string; to: XY | null };

/**
 * 通りに入ったとき、住人が言うひとこと。
 * @param o `id` 居る通り・`seen` いま見える店（ほかの通りの分も）・`next` 近いうちに開く店・`first` はじめの1軒の途中か・`last` さっき聞いた字
 * @return 言う字と、その店のほう（主人公が見る点）。言うことが無い・さっきと同じ字しか無いなら null
 */
export function gossip4(o: { me: P4; id: string; seen: readonly Open4[]; next: readonly Next4[]; first: boolean; last?: string }): Line4 | null {
  return linesOf(o).find((x) => x.text !== o.last) ?? null;
}

/** いま居る所で本当のことの、言い方の並び（はじめが、ふつうに言う字） */
function linesOf(o: Parameters<typeof gossip4>[0]): Line4[] {
  const { me, id } = o;
  const live = o.seen.filter((x) => x.phase !== "ember");
  const open = live.filter((x) => x.street === id && x.phase === "open");
  if (open.length) {
    /* 灯りの話は、その灯りの見える所でだけ */
    const near = open.filter((x) => far(me, x.stand) < AIR4.sound);
    return near.length && near.every((x) => x.lamps === 1) ? [{ text: LATE4, to: near[0].foot }] : [];
  }
  const soon = o.next.filter((x) => x.street === id).sort((a, b) => a.openAt - b.openAt)[0];
  if (soon) {
    const s = SMELL4[soon.scent];
    const near = far(me, soon.stand) < AIR4.sound;
    const way = wayTo(me, soon.stand);
    /* 「もうすぐ」と音の話は、火を入れてから。煙の立つ前に言うと、暗い店の前で何分も待たせていた */
    if (soon.lit) return [near ? { text: s.soon, to: null } : { text: `${way}のほうから、${s.far}`, to: soon.stand }];
    return near
      ? [`あとで、${s.later}がしてきそう`, `このあたり、あとで${s.later}がしそうだね`].map((text) => ({ text, to: null }))
      : [{ text: `あとで、${way}のほうから${s.later}がしてきそう`, to: soon.stand }];
  }
  if (o.first || live.some((x) => far(me, x.stand) < AIR4.sound)) return [];
  return [HUSH4, HUSH4B].map((text) => ({ text, to: null }));
}
