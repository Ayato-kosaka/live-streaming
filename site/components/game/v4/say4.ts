/**
 * **頼みの文の形。すること1つに1行。**（`docs/island-game-v4.md` V-G02-6・物語の仕様 VS-12-1・決定の記録 0126）
 *
 * デイリー・島クエスト・物語の帯・「いまやること」・達成の知らせは、することを対象の名前で言う（「料理を作る」ではなく
 * 「暗殺者のパスタを作る」）。文の形はここの表1つだけに置き、画面ごとに書かない。名前と絵は `name4.ts` が引く。
 *
 * React も `@/` も読まない（物語の判断 `story/aim.ts`・`story/script.ts` の自己テストが、その場で組み立てて読む）。
 */

import { TERMS4 } from "./terms4";

/** デイリーの依頼ですること */
export type DailyDo4 =
  | "pick" | "shake" | "dig" | "trip" | "cook" | "dine" | "photo" | "edit"
  | "pet" | "feed" | "bath" | "play" | "trick" | "walk";

/** すること（後半は、物語の手順だけにあるもの） */
export type Do4 = DailyDo4 | "go" | "home" | "put" | "take" | "dish" | "sell" | "eat";

/** 文に入れるもの */
export type Fill4 = {
  /** 対象の名前 */
  name: string;
  /** いくつ（依頼の量。無ければ数を言わない） */
  n?: number;
  /** 数える言葉（採集の食材ごと。`COUNT4`） */
  unit?: string;
  /** 動画か写真か（編集の素材） */
  media?: "動画" | "写真";
};

/** 採れる食材の数える言葉（木を揺するのは回数） */
export const COUNT4: Readonly<Record<string, string>> = {
  flour: "つ", tomato: "こ", paprika: "こ", spice: "つ", honey: "つ",
  olive: "回", potato: "こ", carrot: "本", onion: "こ", garlic: "こ",
};

const count = (f: Fill4) => (f.n ? `${f.n}${f.unit ?? "こ"}` : "");

/** すること → 文 */
export const SAY4: Readonly<Record<Do4, (f: Fill4) => string>> = {
  pick: (f) => `${f.name}を${count(f)}拾う`,
  shake: (f) => `${f.name}の木を${count(f)}揺する`,
  dig: (f) => `${f.name}を${count(f)}掘る`,
  trip: (f) => `${f.name}から荷物を${f.n ? `${f.n}つ` : ""}受け取る`,
  cook: (f) => `${f.name}を${f.n ? `${f.n}皿` : ""}作る`,
  dine: (f) => `${f.name}を食べる`,
  photo: (f) => `${f.name}を撮る`,
  edit: (f) => `${f.name}の${f.media ?? "動画"}を${f.n ? `${f.n}${f.media === "写真" ? "枚" : "本"}` : ""}仕上げる`,
  pet: (f) => `${f.name}をなでる`,
  feed: (f) => `${f.name}にごはんをあげる`,
  bath: (f) => `${f.name}をお風呂に入れる`,
  play: (f) => `${f.name}と遊ぶ`,
  trick: (f) => `${f.name}と芸の練習をする`,
  walk: (f) => `${f.name}と散歩に行く`,
  go: (f) => `${f.name}へ旅に出る`,
  home: (f) => `${f.name}の荷物を受け取る`,
  put: (f) => `${f.name}の${f.media ?? "動画"}を入れる`,
  take: (f) => `${f.name}の${f.media ?? "動画"}ができたら受け取る`,
  dish: (f) => `できた${f.name}を受け取る`,
  sell: (f) => `${f.name}${f.media ? `の${f.media}` : ""}を売る`,
  eat: (f) => `${f.name}を食べる`,
};

/** 空の棚・まだ何も無い画面の、やってみることの1行（すること → 文） */
export const TRY4 = {
  pick: (n: string) => `${n}を拾ってみよう`,
  cook: (n: string) => `${n}を作ってみよう`,
  dine: (n: string) => `${n}を食べてみよう`,
  photo: (n: string) => `${n}を撮ってみよう`,
  trip: (n: string) => `${n}へ旅に出てみよう`,
} as const;

/**
 * **名前の無い言い方。前の口につないだあいだだけ使う**（サイトとサーバーは別々に配るので、対象の鍵 `on`・`asks` を返さない
 * 版と話すことがある）。ここ1か所だけに置く。
 *
 * 消す条件: サーバーを配った翌日の日本時間0時を過ぎたら、次の変更で消す（`docs/island-game-v4.md` V-F01-6 の1。種類だけの
 * 依頼が、どの人の書類にも残らない）。種類だけの言い方を、ほかの所に書くと `gamev4_named_selftest.mjs` が赤になる。
 */
export const BARE4: Readonly<Record<Do4, string>> = {
  pick: "食材を拾う", shake: "木を揺する", dig: "土を掘る", trip: "旅の荷物を受け取る", cook: "料理を作る", dine: "お店で食べる",
  photo: "名所を撮る", edit: TERMS4.shortDone, pet: "ペットのお世話", feed: "ペットのお世話", bath: "ペットのお世話", play: "ペットのお世話",
  trick: "ペットのお世話", walk: "ペットのお世話", go: "旅に出る", home: "旅の荷物を受け取る", put: "素材を入れる", take: "編集ができたら受け取る",
  dish: "できた料理を受け取る", sell: "手もとの品を売る", eat: "料理を食べる",
};

/** 名前の終わりの「（◯◯）」を落とす（1行で言う所。帯・知らせ・依頼の人の一言。カードと板は、かっこの前で折って全部出す） */
export const shortName4 = (name: string): string => name.replace(/（[^）]*）$/, "") || name;
