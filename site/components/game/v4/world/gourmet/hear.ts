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
import { AIR4, HUSH4, LATE4, SMELL4, type Smell4 } from "./table";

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

/** これから火を入れる店（まだ見えない） */
export type Next4 = { street: string; openAt: number; scent: Smell4; stand: XY };

/**
 * 通りに入ったとき、住人が言うひとこと。
 * @param o `id` 居る通り・`seen` いま見える店（ほかの通りの分も）・`next` 近いうちに開く店・`first` はじめの1軒の途中か
 * @return 言う字と、その店のほう（主人公が見る点）。言うことが無ければ null
 */
export function gossip4(o: { me: P4; id: string; seen: readonly Open4[]; next: readonly Next4[]; first: boolean }): { text: string; to: XY | null } | null {
  const { me, id } = o;
  const live = o.seen.filter((x) => x.phase !== "ember");
  const open = live.filter((x) => x.street === id && x.phase === "open");
  if (open.length) {
    /* 灯りの話は、その灯りの見える所でだけ */
    const near = open.filter((x) => far(me, x.stand) < AIR4.sound);
    return near.length && near.every((x) => x.lamps === 1) ? { text: LATE4, to: near[0].foot } : null;
  }
  const soon = o.next.filter((x) => x.street === id).sort((a, b) => a.openAt - b.openAt)[0];
  if (soon) {
    const s = SMELL4[soon.scent];
    return far(me, soon.stand) < AIR4.sound ? { text: s.soon, to: null } : { text: `${wayTo(me, soon.stand)}のほうから、${s.far}`, to: soon.stand };
  }
  if (o.first || live.some((x) => far(me, x.stand) < AIR4.sound)) return null;
  return { text: HUSH4, to: null };
}
