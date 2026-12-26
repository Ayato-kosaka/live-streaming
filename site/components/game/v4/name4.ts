/**
 * **対象の名前と絵。引く所はここ1つ。**（V-G02-6・V-F01-1・VU-11・決定の記録 0126）
 *
 * 対象の鍵（`functions/src/game/v4/did.ts` の表。`m:`食材・`t:`街・`d:`料理・`o:`お店の料理・`l:`名所・`p:`ペット、手持ちの
 * 素材は `v:`動画・`f:`写真、ほかに `r:`珍品・`b:`アプリ・`s:`飲食店街〈`any` は、どの通りでもよい〉）から、図鑑と同じ名前と絵を返す。デイリー・島クエスト・物語の帯・
 * 達成の知らせ・選ぶ所の印は、全部この2つ（`nameOfKey4`・`artOfKey4`）か、部品 `ui/Target4.tsx` を使う。
 *
 * - 鍵の頭ごとの表は `Record<Head4, …>`。**頭を1つ足して、ここに書き忘れると型で落ちる**
 * - **引けない鍵は空にしない。** 開発と自己テストでは落とし、本番では絵の無い形にせず、呼ぶ側が出さない（`canName4`）
 * - 文は `say4.ts` の表1つ（`askText4`）
 */

import { APPS } from "@/content/apps";
import { MATERIALS, PETS, PLOTS, RARE_ITEMS } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { gameSize, picSrc } from "../art";
import type { Ask4, View4 } from "./api4";
import { EATS4, PLACES4, STREET_NAME4 } from "./district";
import { CITY_FOOD_NAME4, CITY_NAME4, EAT_NAME4, RARE_NAME4 } from "./names4.gen";
import { dishPic4, foodPic4, mediaPic4, rarePic4 } from "./pics";
import { COUNT4, SAY4, TRY4, shortName4, type Do4 } from "./say4";

/** 鍵の頭 */
export type Head4 = "m" | "t" | "d" | "o" | "l" | "p" | "v" | "f" | "r" | "b" | "s";

/** 都市 → 絵の目録の鍵（その都市で配信のときに見た名所の絵。名所の無い都市は、その都市で見た物） */
const CITY_ART4: Readonly<Record<string, string>> = {
  tirana: "city-tirana",
  skopje: "statue-bridge:built",
  sofia: "mineral-baths:built",
  bucharest: "light-bookstore:built",
  timisoara: "city-timisoara",
  belgrade: "cobble-street:built",
};

/** 料理通りの絵（地区 → その通りの店の前に置いてある小物。`island4.ts` の `EATERY_FRONT`） */
export const EATERY_ART4: Readonly<Record<string, string>> = { oldtown: "eatery-bazaar", ring: "eatery-newtown", newtown: "eatery-oldtown" };
/** どの通りでもよい（口の `ANY_STREET`） */
const ANY_STREET4 = "any";

type Row = { name: (id: string) => string | undefined; art: (id: string) => string | null };

const plot: Row = { name: (id) => PLOTS.find((p) => p.id === id)?.name, art: (id) => picSrc(`${id}:built`) };
const eat: Row = { name: (id) => EAT_NAME4[id]?.name, art: (id) => mediaPic4(EAT_NAME4[id]?.photo) };

const ROWS: Readonly<Record<Head4, Row>> = {
  m: { name: (id) => MATERIALS.find((m) => m.id === id)?.name ?? CITY_FOOD_NAME4[id], art: foodPic4 },
  t: { name: (id) => CITY_NAME4[id], art: (id) => (CITY_ART4[id] ? picSrc(CITY_ART4[id]) : null) },
  d: { name: (id) => recipeBySlug(id)?.name, art: dishPic4 },
  o: eat,
  l: plot,
  p: { name: (id) => PETS.find((p) => p.id === id)?.name, art: (id) => gameSize(PETS.find((p) => p.id === id)?.art ?? "")?.src ?? null },
  v: eat,
  f: plot,
  r: { name: (id) => RARE_ITEMS.find((r) => r.id === id)?.name ?? RARE_NAME4[id], art: (id) => gameSize(RARE_ITEMS.find((r) => r.id === id)?.art ?? "")?.src ?? rarePic4(id) },
  b: { name: (id) => APPS.find((a) => a.slug === id)?.name, art: (id) => APPS.find((a) => a.slug === id)?.logo ?? null },
  s: {
    name: (id) => (id === ANY_STREET4 ? PLACES4.diner.name : STREET_NAME4[id]),
    art: (id) => picSrc(EATERY_ART4[EATS4.find((e) => e.street === id)?.district ?? "ring"]),
  },
};

/** 鍵を、頭と id に分ける（星は読まない。知らない頭は null） */
function split(key: string): { row: Row; head: Head4; id: string } | null {
  const [head, id = ""] = key.split(":");
  return Object.hasOwn(ROWS, head) && id ? { row: ROWS[head as Head4], head: head as Head4, id } : null;
}

/** 引けなかった（開発と自己テストでは落とす。本番では、名前も絵も無い所を作らないよう呼ぶ側が出さない） */
function missed(key: string, what: string): void {
  if (process.env.NODE_ENV !== "production") throw new Error(`対象の${what}が引けない: ${key}`);
}

/** 名前と絵の両方が引ける鍵か（サーバーが先に新しくなって、この画面の知らない対象を返したら、出さない） */
export function canName4(key: string | null | undefined): key is string {
  const k = key ? split(key) : null;
  return !!k && !!k.row.name(k.id) && !!k.row.art(k.id);
}

/**
 * 対象の名前（図鑑と同じ）。
 * @param key 対象の鍵
 * @param or 引けないときの名前（口が名前も返す所だけ渡す。渡さなければ、開発では落ちる）
 * @return 名前（引けず `or` も無ければ空）
 */
export function nameOfKey4(key: string, or?: string): string {
  const k = split(key);
  const name = k?.row.name(k.id) ?? or;
  if (name === undefined) missed(key, "名前");
  return name ?? "";
}

/**
 * 対象の絵（図鑑と同じ）。
 * @param key 対象の鍵
 * @param or 引けないときの絵（無くてよい所は null を渡す。渡さなければ、開発では落ちる）
 * @return 絵の場所（引けず `or` も無ければ null）
 */
export function artOfKey4(key: string, or?: string | null): string | null {
  const k = split(key);
  const art = k?.row.art(k.id) ?? or;
  if (art === undefined) missed(key, "絵");
  return art ?? null;
}

/** 依頼のすること（採集は動き・世話は中身。知らない種類は null） */
export function doOf4(ask: Partial<Pick<Ask4, "type" | "verb" | "care">>): Do4 | null {
  const d = ask.type === "gather" ? ask.verb : ask.type === "pet" ? ask.care : ask.type;
  return d && Object.hasOwn(SAY4, d) ? (d as Do4) : null;
}

/**
 * **頼みの文。**（「トマトを4こ拾う」「スフラキを食べる」。頼みを言う所は、全部これ）
 * @param ask 依頼（口の `on`・`verb`・`care`。`opt.as` ですることを渡すなら、種類は要らない）
 * @param opt `n` いくつ（帯では言わない）・`short` 名前の「（◯◯）」を落とす・`as` すること（物語の手順で言い方が違うもの）
 * @return 文（この画面の知らない対象なら null。呼ぶ側は出さない）
 */
export function askText4(ask: Pick<Ask4, "on"> & Partial<Pick<Ask4, "type" | "verb" | "care">>, opt: { n?: number; short?: boolean; as?: Do4 } = {}): string | null {
  const as = opt.as ?? doOf4(ask);
  if (!as || !canName4(ask.on)) return null;
  const { head, id } = split(ask.on)!;
  const name = nameOfKey4(ask.on);
  const media = head === "v" || head === "o" ? "動画" : head === "f" || head === "l" ? "写真" : undefined;
  if (head === "s") return `${name}の店で、${opt.n && opt.n > 1 ? opt.n : 1}皿食べる`;
  return SAY4[as]({ name: opt.short ? shortName4(name) : name, n: opt.n, unit: COUNT4[id], media });
}

/**
 * やってみることの1行（空の棚など。「宿の台所で、暗殺者のパスタを作ってみよう」）。対象は、口の `asks.can` の頭の1つ。
 * @param view くらし
 * @param kind すること
 * @param at どこで（「島で、」）
 * @param or いまできるものが無いときの1行（場所だけを言う）
 * @return 1行
 */
export function tryLine4(view: Pick<View4, "asks">, kind: keyof typeof TRY4, at: string, or: string): string {
  const on = view.asks?.can[kind]?.find(canName4);
  if (on?.startsWith("s:")) return `${nameOfKey4(on)}の店で、何か食べてみよう`;
  return on ? `${at}${TRY4[kind](shortName4(nameOfKey4(on)))}` : or;
}

/** ログインしていない人への1行を、折ってよい所で分けたもの（メニューと、遊びの場所を押したときの1枚。塊ごとに折る） */
export const SIGNIN_PARTS4 = ["ログインすると、", `${nameOfKey4("d:assassins-pasta")}を作ったり、`, `${nameOfKey4("t:tirana")}へ旅に出たりできます。`] as const;
