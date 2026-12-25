/**
 * **料理の選び口に並べるもの。**（VU-104 の段2）画面を知らない関数だけ（`Layer.tsx` が描く）
 *
 * - 作れる料理が先。はじめに選んでおくのは、物語の手順が名指す料理 → デイリー依頼の料理 → 最後に作った料理 → 作れる料理の1つ目
 * - 材料の足りない料理は色を落とす。足りない分は、絵と数で出す（`need`）。先に行く所（`lack`）は、カード・物語の案内と同じ答え
 *   （`goal4.ts` の `lackGoal4`）で、そろうまで続く用事になる
 * - レシピ屋で買って、まだ受け取っていないレシピも、色を落とした丸で並べる（「買ったものが消えた」に見せない。VU-61 の注）
 */

import type { View4 } from "../../api4";
import { lackGoal4, type Lack4 } from "../../goal4";
import { askedFirst4 } from "../../quest4";
import { distFrom, firstDish, gatherLead, leadLine, newestFirst, reachable, stepDish, VERB_JA } from "../../story/now";
import type { Cook4 } from "./useStoves4";

export type Need4 = { food: string; n: number; have: number };
export type Dish4 = {
  id: string;
  /** 火にかけられる */
  can: boolean;
  need: Need4[];
  /** 足りない材料を、いま島で採れる所（決めるボタンが、そこへの道を出す）。どれも出ていなければ、いちばん近い採れる所（`any`） */
  lead: { food: string; verb: string; kind: string; spot: number; any: boolean } | null;
  /** 足りない材料が島に出ていないときの1行（採ると実りが出る所か、待つこと。`story/now.ts` の `leadLine`） */
  say: string | null;
  /** 材料をそろえに行く所（足りていれば null） */
  lack: Lack4 | null;
  /** まだ作れないわけ（買って、受け取っていないレシピ） */
  soon: string | null;
};

/**
 * 並びと、はじめに選んでおく料理。
 * @param v くらし
 * @param c クッキングの欄
 * @param last 最後に火にかけた料理
 * @param has 絵のある料理か（絵の引けない料理は並べない。VU-10）
 * @param name 食材の名前
 * @param bought 買って、受け取っていないレシピ（`screens/place/bought4.tsx` の `boughtRows4`）
 */
export function dishes4(v: View4, c: Cook4, last: string | null, has: (id: string) => boolean, bought: readonly { id: string; soon: string }[] = [], name: (food: string) => string = (f) => f): { items: Dish4[]; first: string } {
  const own = newestFirst(c.recipes.filter((r) => has(r.id)));
  const bag = (f: string) => v.bag?.items.find((x) => x.key === `m:${f}`)?.n ?? 0;
  const reach = reachable(v.gather);
  const items: Dish4[] = own.map((r) => {
    const need = Object.entries(r.uses).map(([food, n]) => ({ food, n, have: bag(food) }));
    const short = need.filter((x) => x.have < x.n).map((x): [string, number] => [x.food, x.n - x.have]);
    const lead = short.length ? gatherLead({ short }, reach, distFrom("kitchen")) : null;
    const p = lead ? (lead.points[0] as { kind: string; spot: number } | undefined) : undefined;
    return { id: r.id, can: r.can > 0, need, lead: p && lead?.verb ? { food: lead.food, verb: VERB_JA[lead.verb] ?? "拾う", kind: p.kind, spot: p.spot, any: lead.any } : null, say: lead && (lead.any || !lead.verb) ? leadLine(lead, name) : null, lack: r.can > 0 ? null : lackGoal4(v, short), soon: null };
  });
  items.sort((a, b) => Number(b.can) - Number(a.can));
  const named = stepDish(v.story ?? null);
  const pick =
    (named && items.find((x) => x.id === named)) ||
    askedFirst4(v, "cook", items, (x) => `d:${x.id}`) ||
    items.find((x) => x.id === last && x.can) ||
    items.find((x) => x.can) ||
    items.find((x) => x.id === firstDish(v.story ?? null, own, { gatherable: (f) => Object.hasOwn(v.gather?.have ?? {}, f), have: bag, batch: c.stoves, out: (f) => reach.some((p) => p.food === f) })) ||
    items[0];
  for (const b of bought) if (has(b.id) && !items.some((x) => x.id === b.id)) items.push({ id: b.id, can: false, need: [], lead: null, say: null, lack: null, soon: b.soon });
  return { items, first: pick?.id ?? items[0]?.id ?? "" };
}

/** いちばん先に焦げる台（合図の残りがいちばん短い） */
export const soonest4 = (live: readonly number[], left: (no: number) => number): number | null => (live.length ? live.reduce((a, b) => (left(b) < left(a) ? b : a)) : null);

/** 覚えているあいだ、何品か作るごとに宿の人が材料をくれるときの一言（3・6・9品目。K-84） */
export const TREATS4: readonly { who: "chef" | "nextlevel"; text: string }[] = [
  { who: "chef", text: "いい手つきだ。材料を足しておいたぞ" },
  { who: "nextlevel", text: "いい匂いだね。材料を持ってきたよ" },
  { who: "chef", text: "もうすぐ、みんなに行きわたるな。これも使え" },
];
