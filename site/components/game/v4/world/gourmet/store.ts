/**
 * **いまどこに、どの店が開いているか。**（席の `at` は口が決める。V-C04-11）
 *
 * 見えている店・音の届いている店は、口が置き場を替えても、離れるまで元の所に置く（歩いて行く途中で消えない）。
 * 決めるボタンの口（`act`）は層の外から呼ばれるので、層がすることを、ここに1つだけ預ける。
 */

import type { View4 } from "../../api4";
import type { XY } from "../../../islands/types";
import { eateryOf, type Dish4 } from "../../screens/place/fields4";
import { placeAt4 } from "./table";

export type Open4 = {
  /** 1つの席に1つの字（席・料理が替わると別の字） */
  key: string;
  at: string;
  spot: string;
  street: string;
  seat: number;
  dish: Dish4;
  foot: XY;
  stand: XY;
  /** 席に着いたまま離れた店（続きから食べる） */
  resume: boolean;
};

/** 離れるまで動かさない席（層が書く。席の字 → 出している所） */
export const near4 = new Map<string, string>();

let last: { v: View4; list: Open4[] } | null = null;

const openAt = (at: string, o: Omit<Open4, "at" | "spot" | "foot" | "stand">): Open4 | null => {
  const p = placeAt4(at);
  return p ? { ...o, at, spot: p.spot, foot: p.foot, stand: p.stand } : null;
};

/**
 * いま開いている店（続きの席が在れば、それがはじめ）。
 * @param v くらし
 */
export function openOf4(v: View4): Open4[] {
  if (last?.v === v) return last.list;
  const g = eateryOf(v);
  const list: Open4[] = [];
  const add = (o: Open4 | null) => void (o && !list.some((x) => x.at === o.at) && list.push(o));
  if (g?.open) {
    if (g.play) add(openAt(g.play.at, { key: `play:${g.play.id}`, street: "", seat: 0, dish: g.play.dish, resume: true }));
    for (const st of g.streets)
      for (const x of st.seats) {
        if (!x.free || !x.dish || !x.at) continue;
        const key = `${st.id}:${x.seat}:${x.dish.id}`;
        add(openAt(near4.get(key) ?? x.at, { key, street: st.id, seat: x.seat, dish: x.dish, resume: false }) );
      }
  }
  last = { v, list };
  return list;
}

/** 匂いを流す店の数と、入れ替える間（ms） */
const SCENT_MAX = 2;
const SCENT_TURN = 150_000;
/**
 * いま匂いを流している店。料理をたくさん持つ人の島では6軒が同時に開くので、匂いは2軒ずつ順に回す（いつも足もとに匂いがあると、
 * 気配に気づく遊びにならない）。流していない店も灯りは点いていて、見つければ入れる。**依頼の料理の店は、回さずにいつも流す**
 * （名指しの依頼の店が順番待ちのあいだ、前を通っても何も匂わない。決定の記録 0126）
 * @param list 開いている店
 * @param now いま（ms）
 * @param asked 依頼の料理の店（`Open4.key`）
 */
export function scentful4(list: readonly Open4[], now: number, asked: string | null = null): readonly Open4[] {
  if (list.length <= SCENT_MAX) return list;
  const ring = [...list].sort((a, b) => (a.at < b.at ? -1 : 1));
  const from = (Math.floor(now / SCENT_TURN) * SCENT_MAX) % ring.length;
  return ring.filter((o, i) => o.resume || o.key === asked || (i - from + ring.length) % ring.length < SCENT_MAX);
}

/** 層がすること（決めるボタンから） */
export const doing4: { enter: ((spot: string) => void) | null } = { enter: null };

/** 決めるボタンの字（店の名前は、店先の看板が言う） */
export const actWord4 = (o: Open4): string => (o.resume ? "席にもどる" : "入る");
