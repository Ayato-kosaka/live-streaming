/**
 * **島に立つ NPC（施設の主・物語の先生・案内鳥）。** あやとが旅で実際に出会った人を、島の決まった所に立たせる
 * （オーナー 2026-12-09。物語の仕様 `docs/island-game-v4-story.md` VS-8 表2-1・VS-9）。
 *
 * - レシピ屋の主はフレッド（ルーマニアで出会った人。配信で一緒に観覧車に乗り、すき焼きとカレーを作った）
 * - 売店の主はネクストレベルニキ（口癖の「ネクストレベル」）
 * - 物語の先生2人: タカシおじさん（旅歩きの先生。乗り場）・シェフおじ（クッキングの先生。宿の台所）。それに案内鳥（乗り場の広場）。
 *   **Ver.4 の島（`v4/district.ts` の `ISLAND4`）にだけ立つ。** いまの島（`islands/balkans.ts`）には、切り替えまで出さない
 *
 * ## 立つ所は、島の定義ごとに場所の ID で引く
 *
 * 主は立つ所を持たない。島の定義ごとの表（`ON_ISLAND`）が、主ごとに「場所の ID（`place`）と、その場所が空けてある
 * NPC の立ち位置の名前（`npc`）か、場所の点からのずれ（`dx`・`dy`）」を持つ。場所の ID は、Ver.4 の島では `placeOf`
 * （`v4/district.ts`。物語の台本の `go:<ID>` と同じ名前）で、いまの島では建物の立つ所（`recipe`・`store`）で引く。
 * **島の表に無い主は、その島に立たない**（描き手は並べず、`keeperStand` は null）。描き手（`scene.ts`）が並べる所と、
 * 目的地の印が NPC を指す所（物語の PR 4）は、同じ `keeperStand` で引く（印と姿がずれない）。
 *
 * 名前の札は、オーナーが付けた呼び名（配信で出ている名前。VS-9）。住人（視聴者さん）とちがい、本人の名前の
 * 出す・出さないの設定（D-9・`useResidentShow`）は通らない——ここに書いた呼び名だけを出す。
 * 歩かない（決まった所に立つ）。話しかけると、会話の板（`Talk.tsx`）で 1〜3 言。
 * 字の決まりは住人と同じ（絵文字なし・名前の手がかりなし。`talk.ts` の `sayable` が出す前に捨てる）。
 * 物語の先生2人と案内鳥の台詞は、物語の台本（`v4/story/script.ts`）から出す（物語の PR 4）。ここには持たない。
 *
 * 絵の鍵（`npc-<名前>`）は `art.ts` の目録の表。絵が届くまでは住人の仮の姿を借りる。
 */

import { BALKANS } from "./islands/balkans";
import type { HouseDef, IslandDef, XY } from "./islands/types";
import { ISLAND4, placeOf } from "./v4/district";

/** 売店（市場の買い取り台を置く建物）の遊び場の鍵。島の定義の `store` が置き場を持つ */
export const STORE_AT = "store";
/** 売店の名前（札・決めるボタン） */
export const STORE_LABEL = "売店";

/** 主の id（絵の鍵で、会話の鍵） */
export type KeeperId = "npc-fred" | "npc-nextlevel" | "npc-takashi" | "npc-chef" | "npc-guide";

export type Keeper = {
  /** 絵の鍵で、会話の鍵（住人の `icon` と同じ欄に入る） */
  id: KeeperId;
  /** 名前の札 */
  name: string;
  /**
   * 主の店（施設の遊び場の鍵）。店を持たない NPC（物語の先生・案内鳥）は欄が無い。
   * **立つ所ではない**（立つ所は島の定義ごとの表 `ON_ISLAND`。Ver.4 の島のネクストレベルニキは宿の前に立つ）
   */
  at?: "recipe" | typeof STORE_AT;
  lines: readonly string[];
  /** 遊び場に譲るか（乗り場・台所の戸口に立つ人。遊び場に届いているあいだは、決めるボタンを「旅に出る」「料理する」にし、「話す」はその上の小さいボタンにする） */
  yields?: true;
};

export const KEEPERS: readonly Keeper[] = [
  {
    id: "npc-fred",
    name: "フレッド",
    at: "recipe",
    lines: [
      "いらっしゃい。今日はどの料理のレシピをさがしてるの？",
      "すき焼き、あまくておいしかったね。また一緒に作ろうよ",
      "カレーは、じっくり煮こむほどおいしくなるんだ",
      "日本語で話せるの、うれしいな",
      "観覧車の前で会ったの、おぼえてる？",
      "配信のカメラ、また持とうか？",
    ],
  },
  {
    id: "npc-nextlevel",
    name: "ネクストレベルニキ",
    at: STORE_AT,
    lines: [
      "ティラナのホステルぶりだね！",
      "皿洗い、きょうもネクストレベルでたのむよ",
      "フライパン、ピカピカに洗ってくれたの、おぼえてるよ",
      "材料、きょうも棚にそろえておいたよ",
      "きょうの棚も、ネクストレベルにそろってるよ",
    ],
  },
  /* 物語の先生2人と案内鳥（表2-1）。物語の台詞は台本（`v4/story/script.ts`）が持ち、ここは手順の外のひとこと（VS-2）。
     前は空で、目立つ所に立っているのに、そばへ寄っても何も出ない日がほとんどだった */
  {
    id: "npc-takashi",
    name: "タカシおじさん",
    yields: true,
    lines: [
      "タカシ、荷物は軽いほうがいいぞ。旅は歩くからな",
      "わしは乗り場が好きだ。帰ってくる顔が見えるからな",
      "旅のはじめは、近くの街でいい。それで十分だ",
      "みやげ話は、どんな荷物より軽いぞ",
    ],
  },
  {
    id: "npc-chef",
    name: "シェフおじ",
    yields: true,
    lines: [
      "火を見てろ。よそ見をすると、鍋は焦げる",
      "……いい匂いがしたら、そこからが勝負だ",
      "玉ねぎは急がせるな。待てば甘くなる",
      "大鍋はいい。大勢で食える",
    ],
  },
  {
    id: "npc-guide",
    name: "案内鳥",
    yields: true,
    lines: [
      "高いところは得意だよ。どの路地も見わたせるよ",
      "木の実なら、オリーブの林がいちばんだよ",
      "シェフおじの鍋は、屋根の上でも匂いで分かるよ",
      "迷ったら川を探してね。旧市街のすそに出るよ",
    ],
  },
];

export const keeperOf = (id: string): Keeper | undefined => KEEPERS.find((k) => k.id === id);

/* ---------------------------------------------------------------- 立つ所（島の定義ごと） */

/**
 * 主の立ち位置の1行。場所の ID（`place`）と、その場所が空けてある NPC の立ち位置の名前（`npc`。`Place4.npc` の鍵）。
 * `npc` が無ければ場所の点（`at`）に立つ。`dx`・`dy` は、そこからのずれ（ワールド単位）
 */
export type KeeperStand = { place: string; npc?: string; dx?: number; dy?: number };

/** 場所の ID で引ける場所（Ver.4 の島は `district.ts` の `Place4`。いまの島は建物の立つ所） */
type Spot = { at: XY; npc?: Readonly<Record<string, XY>> };

/** 1つの島の定義の、場所の引き方と、立つ主の表（ここに無い主は、その島に立たない） */
type IslandKeepers = {
  place: (id: string) => Spot | null;
  stands: Readonly<Partial<Record<KeeperId, KeeperStand>>>;
};

/** いまの島の場所の ID → 建物の立つ所（`HouseDef.stand`）。ID は Ver.4 の場所の ID と同じ名前 */
const houseSpot =
  (def: IslandDef) =>
  (id: string): Spot | null => {
    const h: HouseDef | null | undefined = id === "recipe" ? def.recipe : id === STORE_AT ? def.store : null;
    return h ? { at: h.stand } : null;
  };

/**
 * **島の定義ごとの、主の立ち位置。** 鍵は島の定義そのもの（描き手が受け取る `def`。`islands/index.ts` の
 * `gameIslandOf` が返すもの）。表に無い島には、主はだれも立たない
 */
const ON_ISLAND = new Map<IslandDef, IslandKeepers>([
  [
    BALKANS,
    {
      place: houseSpot(BALKANS),
      stands: {
        /* 施設の立つ所（戸口の前）はふさがない。フレッドはレシピ屋の戸口の左の脇 */
        "npc-fred": { place: "recipe", dx: -54, dy: -8 },
        /* 戸口の右の脇（立つ所は戸口の前の石畳）。前は通りの東の端から右上で、屋台の右の川べりに立っていた（第4周・配信の中） */
        "npc-nextlevel": { place: STORE_AT, dx: 40, dy: -24 },
      },
    },
  ],
  [
    ISLAND4,
    {
      place: placeOf,
      /* 表2-1 の居場所。立ち位置は地区の配置の表（`placeOf`）が空けてある所（#1810 2026-12-12 の場所の ID） */
      stands: {
        "npc-takashi": { place: "busstop", npc: "takashi" },
        "npc-guide": { place: "busstop", npc: "guide" },
        "npc-chef": { place: "kitchen", npc: "chef" },
        /* 施設の前の、遊ぶ人が立つ所（`at`）はふさがない。地区の配置の表が空けてある脇に立つ（#1830） */
        "npc-nextlevel": { place: "hostel", npc: "nextlevel" },
        "npc-fred": { place: "recipe", npc: "fred" },
      },
    },
  ],
]);

/**
 * **主の id から、その島の上で立つ所**（足元。ワールド単位）。描き手が主を並べる所で、目的地の印が NPC を指す所
 * （物語の PR 4）。その島の表に無い主・場所が引けない主は null（並べない）。
 * @param def 島の定義
 * @param id 主の id（`npc-<名前>`）
 * @return 立つ所（立たないなら null）
 */
export function keeperStand(def: IslandDef, id: string): XY | null {
  const on = ON_ISLAND.get(def);
  if (!on || !Object.hasOwn(on.stands, id)) return null;
  const s = on.stands[id as KeeperId];
  const p = s ? on.place(s.place) : null;
  const base = s && p ? (s.npc ? p.npc?.[s.npc] : p.at) : null;
  return s && base ? [base[0] + (s.dx ?? 0), base[1] + (s.dy ?? 0)] : null;
}

/**
 * その島に立つ主と、立つ所（`KEEPERS` の並び）。島の表に無い主は入れない。
 * @param def 島の定義
 * @return 主と立つ所
 */
export function keepersOn(def: IslandDef): { keeper: Keeper; at: XY }[] {
  return KEEPERS.flatMap((keeper) => {
    const at = keeperStand(def, keeper.id);
    return at ? [{ keeper, at }] : [];
  });
}
