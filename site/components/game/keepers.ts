/**
 * **施設の主（店に立つ人）。** あやとが旅で実際に出会った人を、島の施設の前に立たせる（オーナー 2026-12-09）。
 *
 * - レシピ屋の主はフレッド（ルーマニアで出会った人。配信で一緒に観覧車に乗り、すき焼きとカレーを作った）
 * - 売店の主はネクストレベルニキ（口癖の「ネクストレベル」）
 *
 * 名前の札は、オーナーが付けた呼び名（配信で出ている名前）。住人（視聴者さん）とちがい、本人の名前の
 * 出す・出さないの設定（D-9・`useResidentShow`）は通らない——ここに書いた呼び名だけを出す。
 * 歩かない（施設の前に立つ）。話しかけると、会話の板（`Talk.tsx`）で 1〜3 言。
 * 字の決まりは住人と同じ（絵文字なし・名前の手がかりなし。`talk.ts` の `sayable` が出す前に捨てる）。
 *
 * 絵の鍵（`npc-fred`・`npc-nextlevel`）は `art.ts` の目録の表。絵が届くまでは住人の仮の姿を借りる。
 */

/** 売店（市場の買い取り台を置く建物）の遊び場の鍵。島の定義の `store` が置き場を持つ */
export const STORE_AT = "store";
/** 売店の名前（札・決めるボタン） */
export const STORE_LABEL = "売店";

export type Keeper = {
  /** 絵の鍵で、会話の鍵（住人の `icon` と同じ欄に入る） */
  id: "npc-fred" | "npc-nextlevel";
  /** 名前の札 */
  name: string;
  /** どの施設の前に立つか */
  at: "recipe" | typeof STORE_AT;
  /** 施設の立つ所（`HouseDef.stand`）から、主が立つ所へのずれ（ワールド単位。立つ所はふさがない） */
  dx: number;
  dy: number;
  lines: readonly string[];
};

export const KEEPERS: readonly Keeper[] = [
  {
    id: "npc-fred",
    name: "フレッド",
    at: "recipe",
    dx: -54,
    dy: -8,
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
    /* 戸口の右の脇（立つ所は戸口の前の石畳）。前は通りの東の端から右上で、屋台の右の川べりに立っていた（第4周・配信の中） */
    dx: 40,
    dy: -24,
    lines: [
      "ティラナのホステルぶりだね！",
      "皿洗い、きょうもネクストレベルでたのむよ",
      "フライパン、ピカピカに洗ってくれたの、おぼえてるよ",
      "材料、きょうも棚にそろえておいたよ",
      "きょうの棚も、ネクストレベルにそろってるよ",
    ],
  },
];

export const keeperOf = (id: string): Keeper | undefined => KEEPERS.find((k) => k.id === id);
export const isKeeper = (id: string) => KEEPERS.some((k) => k.id === id);
