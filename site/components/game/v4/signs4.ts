/**
 * **島の看板の字（施設の名前）と、行き方の行き先。1か所だけ。**（VU-11「同じ事実は1か所に持つ」・VU-38）
 *
 * 島の近景には札を貼らない（`scene.ts`。入る建物の名前は決めるボタンの字で伝える）。なので遊ぶ人に見える施設の名前は、
 * 施設の前の**決めるボタンの字**と、入ったあとの**施設の画面の見出し**の2つ。行き方の一覧の名前は、この2つのどちらかと同じ字
 * にする（オーナー 2026-12-16 #384 の13「行き方の『宿』が分からない」。島のどこにも「宿」と書いた所が無く、行き方の一覧だけに
 * 「宿」と「宿の台所」が並んでいた）。名前は行き先の表（`district.ts` の `PLACES4`）から引き、ここで字を書き直さない。
 * 突き合わせは `site/selftest/gamev4_signs_selftest.mjs`。
 */

import { EATS4, PLACES4, PLACE_IDS4, type PlaceId4 } from "./district";

const name = (id: PlaceId4): string => PLACES4[id].name;

/**
 * 施設の前の決めるボタンの字（描き手の遊び場の鍵 → 字）。施設の名前は行き先の表のまま、動詞だけを足す（どのボタンも
 * 施設の名前を含む。行き方で選んだ名前が、着いた所のボタンに見える）
 */
export const SPOT_ACT4: Readonly<Record<string, string>> = {
  kitchen: `${name("kitchen")}で料理する`,
  recipe: `${name("recipe")}に入る`,
  store: `${name("store")}に入る`,
  market: `${name("market")}をのぞく`,
  petshop: `${name("petshop")}に入る`,
  busstop: `${name("busstop")}から旅に出る`,
  tower: `${name("tower")}にのぼる`,
  seedShed: `${name("edit")}に入る`,
};

/**
 * 飲食店の前の決めるボタン（通りの街の名前を含む。「ティラナの店に入る」。前は3つの通りとも「店に入る」で、いまどの通りに
 * いるのか分からなかった）。通りの名前のままだと「ソフィアとブカレストの通りの店に入る」が縦持ちの操作台に掛かるので、「の通り」は略す
 * @param street 通りの名前（`EATS4` の `name`）
 * @return 字
 */
export const eatAct4 = (street: string): string => `${street.replace(/の通り$/, "")}の店に入る`;

/** 乗り場の前の決めるボタン（届いた旅の荷物があるとき。`Isle4.tsx`） */
export const TRIP_HOME_ACT4 = `${name("busstop")}で、荷物を受け取る`;

/** 枠がぜんぶ旅に出ていて、荷物を待つだけのとき（「旅に出る」と言って、入ると出られなかった） */
export const TRIP_WAIT_ACT4 = `${name("busstop")}で、旅の荷物を見る`;

/** 火にかけたまま台所を出たとき（「料理する」のままだと、待っている料理があると分からず焦がした） */
export const COOK_ON_ACT4 = "料理の続きをする";

/** 旅の荷物が届いたときの島の知らせの1行（`Isle4.tsx`。旅から帰ってくるのは自分で、待つのは荷物。決定の記録 0122） */
export const TRIP_HOME_LINE4 = `旅の荷物が届きました。${name("busstop")}で受け取れます`;

/** 宿の台所の前の決めるボタン（できあがった料理があるとき。`Isle4.tsx`） */
export const DISH_UP_ACT4 = `${name("kitchen")}で、料理を受け取る`;

/** 火にかけた料理ができたときの島の知らせの1行（`Isle4.tsx`。台所の画面が「できたら知らせるよ」と言う） */
export const DISH_UP_LINE4 = `料理ができました。${name("kitchen")}で受け取れます`;

/**
 * 届いて、まだ受け取っていない荷物の数（口の `ready`、または届く時刻を過ぎた旅。乗り場の画面の「届きました」と同じ読み）
 * @param trips 口の旅歩きの欄の旅（荷物を待っているものと、届いたもの）
 * @param now いま
 * @return 数
 */
export function tripsHome4(trips: readonly { ready: boolean; endsAt: number }[] | null | undefined, now: number): number {
  return (trips ?? []).filter((x) => x.ready || x.endsAt <= now).length;
}

/** 行き先 → 描き手の遊び場の鍵（施設の前の決めるボタンが出る所。建物の無い行き先は無い） */
export const PLACE_SPOT4: Readonly<Partial<Record<PlaceId4, string>>> = {
  busstop: "busstop",
  kitchen: "kitchen",
  store: "store",
  market: "market",
  tower: "tower",
  recipe: "recipe",
  edit: "seedShed",
  petshop: "petshop",
};

/** 休む場所の建物の名前（行き先の表に無いので、名前はここだけに持つ。旧市街は浴場、新市街は公園のあずまや。VU-57・決定の記録 0096） */
const REST_NAME4: Readonly<Record<string, string>> = { "rest-oldtown": "浴場", "rest-newtown": "公園のあずまや" };

/**
 * **全景で押した建物の名前**（描き手の押す先の鍵 → 名前）。G-155「押すと必ず返事をします」。
 * 全景では押しても歩かない・降りない（G-81・G-128）ので、押した建物の名前と、そこで何をするかを1行で知らせる
 * （`Isle4.tsx` の `farTap`）。前は行き先の表（`PLACES4`）から名前を引けない建物（浴場・あずまや・旧市街と新市街の飲食店）を
 * 押しても黙っていた（受入 2026-12-16）。一般住宅（`home:`）・名所の区画（`plot:`）・街の入口（`town:`）は別の返事
 * （住人の家・区画の板・入口の面）なので、ここに持たない。突き合わせは `site/selftest/gamev4_signs_selftest.mjs` の far
 */
export const FAR_NAME4: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.entries(PLACE_SPOT4).map(([id, spot]) => [spot, name(id as PlaceId4)])),
  inn: name("hostel"),
  /* 飲食店の建物は通りの名前（飲食店の画面の見出し・行き方・決めるボタンと同じ字） */
  ...Object.fromEntries(EATS4.flatMap((e) => e.doors.map((d) => [d.id, e.name]))),
  ...REST_NAME4,
};

/**
 * **全景で押した建物の返事の1行**。休む場所は戸口が無いので、入るではなく休むを言う
 * @param spot 描き手の押す先の鍵
 * @return 1行（名前の無い鍵は null）
 */
export function farLine4(spot: string): string | null {
  const n = Object.hasOwn(FAR_NAME4, spot) ? FAR_NAME4[spot] : null;
  if (!n) return null;
  return `${n}。島を歩いて、${Object.hasOwn(REST_NAME4, spot) ? "近くのベンチでひと休みしてね" : "戸口から入ってね"}`;
}

/**
 * 行き方の一覧に出さない行き先（物語の手順だけが使う所）。
 * - `hostel`（宿の戸口）: 宿の建物で入れるのは中庭の「宿の台所」だけで、島に「宿」と書いた所が無い。行き方では「宿の台所」
 *   1つにまとめる（同じ建物へ2つの名前で案内しない。物語の第1話の「宿へ行く」は戸口の点のまま）
 */
export const ROUTE_HIDE4: readonly PlaceId4[] = ["hostel"];

/**
 * 行き方の一覧に出すが、島に名前の札を持たない行き先（建物ではなく、島の実りの絵そのものが目印）。
 * - `gather`（採集の場所）: 押すと、いま採れるポイントのうちいちばん近いものへ引く（`Isle4.tsx` の `goRoute`）。着くと決めるボタンが
 *   「トマトを拾う」になる
 * 足すときは、ここに理由を書く（自己テストが、この表のほかに札の無い行き先を許さない）
 */
export const ROUTE_NOSIGN4: readonly PlaceId4[] = ["gather"];

/** 行き方の一覧の行き先（並びは行き先の表のまま） */
export const ROUTE_IDS4: readonly PlaceId4[] = PLACE_IDS4.filter((id) => !ROUTE_HIDE4.includes(id));
