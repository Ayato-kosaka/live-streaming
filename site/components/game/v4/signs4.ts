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
import type { Plot4 } from "./host4";
import type { Board4 } from "./slot4";

const name = (id: PlaceId4): string => PLACES4[id].name;

/**
 * 施設の前の決めるボタンの字（描き手の遊び場の鍵 → 字）。施設の名前は行き先の表のまま、動詞だけを足す（どのボタンも
 * 施設の名前を含む。行き方で選んだ名前が、着いた所のボタンに見える）
 */
export const SPOT_ACT4: Readonly<Record<string, string>> = {
  /* 台所に画面は無い。中庭の空いたコンロの前で、この字が出る（`world/cook/index.tsx`）。家の中に入るようには言わない */
  kitchen: `${name("kitchen")}のコンロで料理する`,
  recipe: `${name("recipe")}に入る`,
  store: `${name("store")}に入る`,
  market: `${name("market")}をのぞく`,
  petshop: `${name("petshop")}に入る`,
  busstop: `${name("busstop")}から旅に出る`,
  tower: `${name("tower")}にのぼる`,
  seedShed: `${name("edit")}に入る`,
};

/** 料理通りの店の前（ログインしていない人。ログインしている人には、遊びが開いている店の名前で言う） */
export const guestEat4 = (street: string): string => `${street.replace(/の通り$/, "")}の店に入る`;

/** 枠がぜんぶ旅に出ていて、荷物を待つだけのとき（「旅に出る」と言って、入ると出られなかった） */
export const TRIP_WAIT_ACT4 = `${name("busstop")}で、旅の荷物を見る`;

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

/**
 * 行き先 → 入ると開く画面（建物の無い採集の場所は null）。施設の前で決めるボタンを押したとき・入った建物の歩く手順を済ませるとき・
 * 物語の手順が「この施設の画面」を指すときが、同じ1つを読む。行き先を足したら、ここに書かないと型検査で落ちる
 */
export const PLACE_BOARD4 = {
  busstop: "travel",
  hostel: "cook",
  kitchen: "cook",
  store: "store",
  market: "market",
  diner: "gourmet",
  tower: "photo",
  recipe: "recipe",
  edit: "edit",
  petshop: "pet",
  gather: null,
} as const satisfies Readonly<Record<PlaceId4, Board4 | null>>;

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
  /* 飲食店の建物は通りの名前まで（どの店が開いているかは、歩いて見つける。V-C04-11） */
  ...Object.fromEntries(EATS4.flatMap((e) => e.doors.map((d) => [d.id, e.name]))),
  ...REST_NAME4,
};

/**
 * **全景で押した建物の返事の1行**。休む場所と宿の台所（中庭のコンロ）は戸口が無いので、入るとは言わない
 * @param spot 描き手の押す先の鍵
 * @return 1行（名前の無い鍵は null）
 */
export function farLine4(spot: string): string | null {
  const n = Object.hasOwn(FAR_NAME4, spot) ? FAR_NAME4[spot] : null;
  if (!n) return null;
  return `${n}。島を歩いて、${Object.hasOwn(REST_NAME4, spot) ? "近くのベンチでひと休みしてね" : spot === PLACE_SPOT4.kitchen ? "コンロの前へどうぞ" : "戸口から入ってね"}`;
}

/**
 * **名所の区画を押したら、どうするか**（区画の様子 × 近景・全景）。決めるボタンの字と、押したあとの動きは、どちらもこの表から引く。
 *
 * 前は画面の3か所に `if` で書いてあり、抜けが2つあった。全景で布をかぶった名所を押すと、布が落ちる場面を見せないまま外れて
 * しまい（見せ場は1回しか無い）、布を外して物語の途中の名所は、押しても近づいても黙っていた（2026-12-23 の総点検）。
 * - 名前は1行で言う形（`shortName4`）で渡す。いちばん長い名前でも折れる所で2行に収まる（工事中の長い名前は「の工事」を省く）
 * - 近景は必ず決めるボタンの字（`act`）を持つ（黙る様子は、型として書けない）
 * - **全景に「布を外す」は無い**（書くと型検査で落ちる）。名前と、行けばできることを1行で言い、島に降りて足あとを引く
 */
export const PLOT_DO4 = {
  /* 建つ前の予定地は、名所写真家の画面の島クエストの札（VU-23） */
  site: { near: { act: (n) => (n.length > 11 ? `${n}を見る` : `${n}の工事を見る`), then: "quest" }, far: { then: "quest" } },
  veil: { near: { act: () => "布を外す", then: "unveil" }, far: { then: "walk", line: (n) => `${n}。島を歩いて、布を外してね` } },
  story: { near: { act: () => "お話の続きを見る", then: "story" }, far: { then: "walk", line: (n) => `${n}。お話の続きを見よう` } },
  built: { near: { act: (n) => `${n}を見る`, then: "landmark" }, far: { then: "landmark" } },
} as const satisfies Record<Plot4, { near: PlotNear4; far: PlotFar4 }>;
/** 近景: 決めるボタンの字と、押したあと（島クエスト・布を外す・物語の続き・建物の板） */
export type PlotNear4 = { act: (name: string) => string; then: "quest" | "unveil" | "story" | "landmark" };
/** 全景: 開くか、1行を言って島に降りる */
export type PlotFar4 = { then: "quest" | "landmark" } | { then: "walk"; line: (name: string) => string };

/** つながりを確かめている途中の字（ログインの途中・くらしの読み直し） */
export const LINKING4 = "つないでいます…";
/** くらしの様子（島の上で言うこと） */
export type IsleState4 = "reading" | "refused" | "offline" | "resting" | "ready";
/**
 * **くらしの様子ごとに、島の上のどこで、何を言うか。** 様子を足したら、言うことを書くまで型検査で落ちる。
 * - `band`: 左上の帯の所の1行（`why` は断りの理由の字。`again` は「もう一度」のボタンを付ける）
 * - `meter`: スタミナの札に添える印（前は、休んでいることがどこにも出ず、戻り始めたのかが分からなかった）
 */
export const ISLE_STATE4: Record<IsleState4, { at: "band"; line: string | { why: true }; again: boolean } | { at: "meter"; mark: string } | { at: "none" }> = {
  reading: { at: "band", line: LINKING4, again: false },
  refused: { at: "band", line: { why: true }, again: false },
  offline: { at: "band", line: "つながるのを待っています", again: true },
  resting: { at: "meter", mark: "休憩中" },
  ready: { at: "none" },
};
/** 待っても開かない断り（切り替えの前でテスターではない。ひとりでに読み直さず、「もう一度」も出さない） */
export const NO_RETRY4: ReadonlySet<string> = new Set(["closed"]);
/**
 * くらしの様子。
 * @param v くらしを読めたか・口の断りの理由・いま読み直しているか・休み始めた時刻
 * @return 様子
 */
export function isleState4(v: { read: boolean; why: string | null; asking: boolean; restAt: number | null | undefined }): IsleState4 {
  if (!v.read) return v.asking || !v.why ? "reading" : NO_RETRY4.has(v.why) ? "refused" : "offline";
  return v.restAt ? "resting" : "ready";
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
 * - `diner`（料理通り）: 小さな店が並ぶ通りで、「料理通り」という建物は無い（VU-103）。決めるボタンは、開いている店ごとに
 *   「ブルガリア料理の店に入る」のように店の名前で出る
 * 足すときは、ここに理由を書く（自己テストが、この表のほかに札の無い行き先を許さない）
 */
export const ROUTE_NOSIGN4: readonly PlaceId4[] = ["gather", "diner"];

/** 行き方の一覧の行き先（並びは行き先の表のまま） */
export const ROUTE_IDS4: readonly PlaceId4[] = PLACE_IDS4.filter((id) => !ROUTE_HIDE4.includes(id));
