/**
 * **行き方の行き先。どこから引いても、この型とこの表を通す。**（VU-29・決定の記録 0126）
 *
 * 行き先は「場所」と、採集の場所なら「どの食材のポイントか」の組（`Goal4`）で渡す。1つの字につないで渡さない。
 * 前は `gather:tomato` と `eat:oldtown`（扉の鍵）を同じ「:」で切っていたので、食べる依頼の「行き方」だけ行き先が引けず、
 * 黙って前の道が残った。
 *
 * - 場所の id は `district.ts` の行き先の表の id か、飲食店の扉の鍵（`EATS4` の `doors`）。描き手の遊び場の鍵に直すのは
 *   `SPOT4` の1か所
 * - **引けない行き先は、試しの島（`?mock=1`）と開発では落とす**（`Isle4.tsx` の `routeTo`）。黙って何もしない形を残さない
 * - 依頼の行き先（`askGoal4`）と、材料が足りないときに先に行く所（`lackGoal4`）は、カード・台所・物語の案内が同じ答えを使う
 *   （台所へ案内して「材料が足りません」で止めない）
 *
 * React を読まない。突き合わせは `site/selftest/gamev4_named_selftest.mjs` の `route`（全部の種類 × 全部の対象・全部の扉）。
 */

import type { View4 } from "./api4";
import { CARTS4, EATS4, ISLAND4, PLACES4, RESTS4, districtAt, eatOf4, placeOf } from "./district";
import { keptSeat4, openStreet4 } from "./places4";
import { sourceKey4 } from "./quest4";
import { PLACE_SPOT4 } from "./signs4";
import { editRoomOf, eateryOf } from "./screens/place/fields4";
import { cookOf4 } from "./world/cook/useStoves4";
import { dishLack4, nearestGatherAt, needFoods, reachable, shortNow } from "./story/now";

/** 行き先 */
export type Goal4 = {
  /** 行き先の表の id（`PLACES4`）か、飲食店の扉の鍵か、`plot:<名所の id>`（名所の前）か、`rest`（いる地区の休む場所） */
  place: string;
  /** 採集の場所のときだけ: この食材のポイントのうち、いちばん近いもの */
  foods?: readonly string[];
  /** 採集の場所のときだけ: 手もとに持っていたい数（そろうまで案内を続ける。`errand4.ts`） */
  want?: Readonly<Record<string, number>>;
  /** そろったあとに行く所 */
  then?: string;
};

/** 行き先を、描き手が引ける形にしたもの: 遊び場の鍵か、島の点 */
export type Way4 = { spot: string } | { at: readonly [number, number] };

/** 場所の id → 描き手の遊び場の鍵。看板の表（`PLACE_SPOT4`）に、物語だけが使う場所と料理通りを足したもの */
export const SPOT4: Readonly<Record<string, string>> = {
  ...PLACE_SPOT4,
  hostel: "inn",
  /* 料理通りは地区の配置の表が決める（`district.ts` の `EATS_STORY`。境目の広場の飲食店街。決定の記録 0094） */
  diner: `eat:${PLACES4.diner.district}`,
};

/**
 * 場所の id を、描き手が引ける形にする。
 * @param place 行き先の表の id か、飲食店の扉の鍵
 * @return 遊び場の鍵か点（どちらの表にも無ければ null）
 */
export function wayOf4(place: string): Way4 | null {
  if (Object.hasOwn(SPOT4, place)) return { spot: SPOT4[place] };
  if (eatOf4(place)) return { spot: place };
  /* 屋台は、出ているあいだだけ在る点なので、立つ所へ引く */
  const cart = CARTS4.find((c) => c.spot === place);
  if (cart) return { at: cart.stand };
  const plot = place.startsWith("plot:") ? ISLAND4.plotSites.find((x) => `plot:${x.id}` === place) : null;
  if (plot) return { at: plot.stand };
  const p = placeOf(place);
  return p && { at: p.at };
}

/**
 * 行き先を、描き手が引ける形にする。採集の場所は、いま採れるポイントのうち立っている所にいちばん近いもの（決まった1点へ
 * 引かない。#384 の12）。食材の名指しが無ければ、いまの手順の料理に要る食材。名指しの食材が実っていなければ、
 * 実っているほかのポイント（採ると、空いた所に実る。V-D01-3）
 * @param goal 行き先
 * @param view くらし（読めていなければ null）
 * @param pos 立っている所
 * @return 遊び場の鍵か点（引けなければ null）
 */
export function goalWay4(goal: Goal4, view: View4 | null, pos: { x: number; y: number } | null): Way4 | null {
  if (goal.place === "gather" && pos) {
    const need = goal.foods ?? (view ? needFoods(shortNow(view, cookOf4(view))) : []);
    /* 元気が足りなくて揺すれない木も、名指しならそこへ引く（別の食材の所へ黙って連れて行かない） */
    const all = view?.gather?.points ?? [];
    const named = all.filter((p) => goal.foods?.includes(p.food));
    const open = reachable(view?.gather);
    const at = nearestGatherAt(named.length && !open.some((p) => need.includes(p.food)) ? named : open, pos.x, pos.y, need);
    if (at) return { at };
  }
  /* 休む場所は、いる地区のもの（無い地区なら最初の1つ） */
  if (goal.place === "rest") return { at: (RESTS4.find((r) => pos && r.district === districtAt([pos.x, pos.y])) ?? RESTS4[0]).at };
  return wayOf4(goal.place);
}

/** 材料が足りないときの行き先と、いちばん先に言う足りない材料 */
export type Lack4 = { goal: Goal4; food: string; n: number };

/**
 * 足りない材料をそろえに行く所。島で採れるものを先に（採集の場所）、旅先でしか手に入らないものだけなら乗り場。
 * @param view くらし
 * @param short 足りない材料（`now.ts` の `dishLack4`・`dishShort`）
 * @return 行き先と、足りない材料（足りていれば null）。採集は、足りない食材が全部そろうまで続き、そろったら台所へ
 */
export function lackGoal4(view: View4, short: readonly [string, number][]): Lack4 | null {
  const isle = short.filter(([f]) => Object.hasOwn(view.gather?.have ?? {}, f));
  const [first] = isle.length ? isle : short;
  if (!first) return null;
  const held = (f: string) => view.bag?.items.find((x) => x.key === `m:${f}`)?.n ?? 0;
  const gather = (): Goal4 => ({ place: "gather", foods: isle.map(([f]) => f), want: Object.fromEntries(isle.map(([f, n]) => [f, held(f) + n])), then: "kitchen" });
  return { goal: isle.length ? gather() : { place: "busstop" }, food: first[0], n: first[1] };
}

/** 足りない材料の1行（依頼のカード・台所） */
export const lackLine4 = (name: string, n: number): string => `${name}が あと${n}こ`;

/**
 * **食べに行く通り。** 食べかけなら、待っているその店。無ければ、その通りの代表の店の前。いま開いている店や、これから開く店へは
 * 案内しない（見つけるのは街歩き。V-C04-15・決定の記録 0150）
 * @param view くらし
 * @param key 対象の鍵（`s:<通り>`・`s:any`。前の口は `o:<料理>`）
 * @return 行き方の行き先
 */
function streetDoor4(view: View4, key: string): string {
  const [head, id] = key.split(":");
  const kept = keptSeat4(view);
  if (kept && mineAsk4(key, kept)) return kept.spot;
  const street = head === "s" ? id : eateryOf(view)?.dishes?.find((d) => d.id === id)?.street;
  return EATS4.find((e) => e.street === street)?.doors[0].id ?? openStreet4(view);
}

/**
 * 食べかけの1皿が、その依頼のものか。
 * @param key 依頼の対象の鍵
 * @param kept 食べかけの席
 * @return 当てはまれば true
 */
export const mineAsk4 = (key: string, kept: { spot: string; dish: string }): boolean =>
  key === "s:any" || key === `o:${kept.dish}` || key === `s:${eatOf4(kept.spot)?.street ?? CARTS4.find((c) => c.spot === kept.spot)?.street}`;

/**
 * **依頼をしに行く所。** 採集はその食材のポイント、食べる依頼はその通り、
 * 料理は台所。材料が足りなければ、先に材料をそろえに行く所。
 * @param view くらし
 * @param look 依頼の見せ方（`dailyLook4` の、対象の鍵と行き先）
 * @return 行き先と足りない材料（行き先の無い依頼は null）
 */
export function askGoal4(view: View4, look: { key: string | null; place: string | null }): { goal: Goal4; lack: Lack4 | null } | null {
  const id = look.key?.slice(2) ?? "";
  if (!look.place) return null;
  if (look.place === "gather" && id) return { goal: { place: "gather", foods: [id] }, lack: null };
  if (look.place === "kitchen" && id) {
    const c = cookOf4(view);
    const r = c?.recipes.find((x) => x.id === id);
    /* もうコンロに載っている（作っている・できた）なら、材料は要らない */
    const ready = !r || r.can > 0 || c?.row.some((x) => x.play?.recipe === id);
    const lack = ready ? null : lackGoal4(view, dishLack4(r.uses, (f) => view.bag?.items.find((x) => x.key === `m:${f}`)?.n ?? 0));
    return { goal: lack?.goal ?? { place: "kitchen" }, lack };
  }
  if (look.place === "diner") return { goal: { place: streetDoor4(view, look.key ?? "s:any") }, lack: null };
  return { goal: { place: look.place }, lack: null };
}

/**
 * **依頼が、時間を待っているだけか。**（旅の荷物・編集中のショート）出かけたあとも依頼は 0/1 のままなので、カードと案内が
 * 「行き方」としか言わないと、乗り場へ行っても何もできない（遊んだ点検 2026-12-23）。あと何分かを言い、届いたら「受け取る」を言う。
 * @param view くらし
 * @param t 依頼（編集は、もとの料理・名所を名指す。`o:`・`l:`）
 * @param now いま
 * @return `until` 受け取れる時刻・`what` 何を待つか・`ready` もう受け取れる（待ちが無ければ null）
 */
export function askWait4(view: View4, { type, on }: { type: string; on?: string }, now: number): { until: number; what: string; ready: boolean } | null {
  if (!on) return null;
  if (type === "trip") {
    const t = view.travel;
    const mine = t?.trips.find((x) => x.city === on.slice(2));
    /* 行く街の荷物でなくても、枠がふさがっていれば、先に届くのを待つ */
    const block = !mine && t && t.trips.length >= t.slots ? [...t.trips].sort((a, b) => a.endsAt - b.endsAt)[0] : null;
    const x = mine ?? block;
    return x ? { until: x.endsAt, what: mine ? "荷物が届くまで" : "ほかの旅の荷物が届くまで", ready: x.ready || x.endsAt <= now } : null;
  }
  const e = type === "edit" ? editRoomOf(view) : null;
  if (!e) return null;
  if (e.done.items.some((x) => sourceKey4(x.key) === on)) return { until: now, what: "仕上がるまで", ready: true };
  const b = e.busy.filter((x) => sourceKey4(x.key) === on).sort((x, y) => x.endsAt - y.endsAt)[0];
  if (b) return { until: b.endsAt, what: "仕上がるまで", ready: b.endsAt <= now };
  /* まだ順番を待っている素材は、1本ごとの時刻が口に無いので、列がぜんぶ終わる時刻を言う */
  return e.lastAt && e.queue?.some((x) => sourceKey4(x.key) === on) ? { until: e.lastAt, what: "順番待ち", ready: e.lastAt <= now } : null;
}
