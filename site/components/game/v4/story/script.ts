/**
 * **島のくらし Ver.4 の物語の台本**（第1話〜第9話・レシピの物語「ほったらかしパン」・中身の物語〈レシピ・行き先・料理・
 * 名所・ペット。決定の記録 0092・表4-3〜表4-7〉）。
 * 決まりは `docs/island-game-v4-story.md`（VS-1〜VS-24）。台詞と思い出の場面は、試作の台本
 * `tools/game/story/scenario.js` から写し、品名と場所の名前だけを本番に合わせた（VS-24）。
 *
 * - **台詞は、サーバーの手順の id ごとに持つ**（`functions/src/game/v4/story.ts` の `STORY`）。
 *   画面が `story.step` で送る手順（`talk:`・`go:`・`memory:`・`tap:`・`quiz:`・`wait:`・`own:`・`reward:`・
 *   `open:`・`wear:`）は、
 *   サーバーの `STEP_IDS` と過不足なく一致させる（`site/selftest/story_script_selftest.mjs` が見張る）
 * - 導入クエストの手順（`k77:`）と `choose` は、サーバーが行動から読む。ここには「何をすればよいか」の
 *   一言（`guide`）だけを持ち、`story.step` は送らない
 * - **3択の正解は持たない。** 選択肢もサーバーが返す（`StoryStep4.choices`）。ここは問いとヒントだけ
 * - 思い出の場面は、表3-1・表4-1・表4-3〜表4-7 の動画 ID と時刻を持つ。**チャットのコメントは持たない**（U-S1 が未決）
 * - 話す人は表2-1 の NPC の名前で出す。**顔の絵は人物の表（`site/public/game/art.json` の `npc-*` の行と、その `face`
 *   の切り出し）1つから引く**（VU-11・VU-41）。ここは鍵だけを持ち、絵の道を持たない。台本の人物と人物の表は
 *   `site/selftest/story_face_selftest.mjs` が突き合わせる
 * - 強調（`em`）は1色で、初めて出る固有名詞と場所の名前だけ（VU-40）
 * - 視聴者さんの名前・チャンネル・チャットの本文は入れない
 *
 * React も `@/` も読まない（見張りがその場で tsc に通して読むため）。
 */

import { BARE4, type Do4 } from "../say4";

/** 話す人（表2-1 の NPC と、第7話の子猫） */
export type Who = "bird" | "nextlevel" | "takashi" | "chef" | "fred" | "kitten";

/**
 * NPC の名前と、人物の表の鍵（`art` は `site/public/game/art.json` の行の鍵。顔はその行の `face` で切り出す。
 * 表に行がまだ無い人物は、同じ大きさの枠だけ取っておく。名前の頭文字や字で代えない。VU-10）
 */
export type Npc = { name: string; art: string; color: string };

/** **話す人**（表2-1。名前は配信での呼び名のまま。VS-9。絵は人物の表の鍵） */
export const NPCS: Readonly<Record<Who, Npc>> = {
  bird: { name: "案内鳥", art: "npc-guide", color: "#3977ad" },
  nextlevel: { name: "ネクストレベルニキ", art: "npc-nextlevel", color: "#3b8049" },
  takashi: { name: "タカシおじさん", art: "npc-takashi", color: "#2a7f75" },
  chef: { name: "シェフおじ", art: "npc-chef", color: "#a9611b" },
  fred: { name: "フレッド", art: "npc-fred", color: "#b5483b" },
  /* 子猫の絵（島の立ち姿と顔）はまだ無い。人物の表に `npc-kitten` の行が入るまで、顔は枠だけ（自己テストが待ちとして数える） */
  kitten: { name: "子猫", art: "npc-kitten", color: "#6b6258" },
};

/** 章の題 */
export type ChapterScript = { no: string; branch?: string; title: string };

/** **章の題**（表3-1・表4-1。id はサーバーの `STORY` の章と、中身の物語の物語の id〈`<種類>:<中身の id>`〉） */
export const CHAPTERS: Readonly<Record<string, ChapterScript>> = {
  c1: { no: "第1話", title: "アルバニアにつきました" },
  c2: { no: "第2話", title: "結構好きかもしれん" },
  c3: { no: "第3話", title: "暗殺者のパスタ" },
  c4: { no: "第4話", title: "ネクストレベル" },
  c5g: { no: "第5話", branch: "美食家", title: "ビッグマック基準で115点" },
  c5p: { no: "第5話", branch: "名所写真家", title: "夕日の大階段" },
  c6: { no: "第6話", title: "最後の1席" },
  c7: { no: "第7話", title: "弟頑張れ" },
  /* 第8話から先は、サーバーの章の骨組みと並べて1行ずつ足す（VS-27） */
  c8: { no: "第8話", title: "今まで見た夕日の中で一番" },
  c9: { no: "第9話", title: "世界は狭いなあ" },
  "recipe:hottarakashi-bread": { no: "レシピの物語", title: "ほったらかしパン" },
  /* 中身の物語（決定の記録 0092・表4-3〜表4-7。題は台本 `tools/game/story/scenario.js` の章の題） */
  "recipe:choco-cheesecake": { no: "レシピの物語", title: "チョコチーズケーキ" },
  "recipe:chicken-cream-stew": { no: "レシピの物語", title: "チキンクリームシチュー" },
  "recipe:cheese-olive-focaccia": { no: "レシピの物語", title: "チーズオリーブフォカッチャ" },
  "recipe:olive-margherita": { no: "レシピの物語", title: "オリーブのマルゲリータ" },
  "recipe:ajillo": { no: "レシピの物語", title: "アヒージョ" },
  "recipe:tavce-gravce": { no: "レシピの物語", title: "白インゲンのトマトグラタン" },
  "recipe:biryani": { no: "レシピの物語", title: "ビリヤニ" },
  "recipe:chicken-couscous": { no: "レシピの物語", title: "チキンクスクス" },
  "recipe:chicken-sukiyaki": { no: "レシピの物語", title: "鶏肉のすき焼き" },
  "recipe:chicken-curry": { no: "レシピの物語", title: "チキンカレー" },
  "recipe:okonomiyaki": { no: "レシピの物語", title: "ジョージア風お好み焼き" },
  "recipe:acqua-pazza": { no: "レシピの物語", title: "アクアパッツァ" },
  "trip:skopje": { no: "旅の物語", title: "スコピエ" },
  "trip:sofia": { no: "旅の物語", title: "ソフィア" },
  "trip:bucharest": { no: "旅の物語", title: "ブカレスト" },
  "trip:timisoara": { no: "旅の物語", title: "ティミショアラ" },
  "trip:belgrade": { no: "旅の物語", title: "ベオグラード" },
  "pet:pipo-castle": { no: "ペットの物語", title: "城主のピポ" },
  "pet:kuro": { no: "ペットの物語", title: "まじょのクロ" },
  "pet:kuro-bell": { no: "ペットの物語", title: "すずのクロ" },
  "pet:pipo-xmas": { no: "ペットの物語", title: "サンタのピポ" },
  "landmark:white-stairs": { no: "名所の物語", title: "ピラミッドの白い大階段" },
  "landmark:river-galleon": { no: "名所の物語", title: "川に浮かぶ木の帆船" },
  "landmark:queue-diner": { no: "名所の物語", title: "行列の食堂" },
  "landmark:statue-bridge": { no: "名所の物語", title: "銅像の橋" },
  "landmark:city-arch": { no: "名所の物語", title: "凱旋門" },
  "landmark:hill-fortress": { no: "名所の物語", title: "丘の砦" },
  "landmark:canyon-boathouse": { no: "名所の物語", title: "渓谷の船着き場" },
  "landmark:terrace-cafe": { no: "名所の物語", title: "並木のテラスカフェ" },
  "landmark:honey-fair": { no: "名所の物語", title: "はちみつ祭りの屋台" },
  "landmark:spice-market": { no: "名所の物語", title: "スパイスとオリーブの大市場" },
  "landmark:mountain-cookie-stand": { no: "名所の物語", title: "山の中腹のクッキー屋台" },
  "landmark:yogurt-shop": { no: "名所の物語", title: "ヨーグルトの店" },
  "landmark:xmas-market-theatre": { no: "名所の物語", title: "劇場前のクリスマスマーケット" },
  "landmark:mineral-baths": { no: "名所の物語", title: "黄色い湯の館" },
  "landmark:column-theatre": { no: "名所の物語", title: "柱の劇場" },
  "landmark:xmas-market-big": { no: "名所の物語", title: "スケート場のクリスマスマーケット" },
  "landmark:oldtown-terrace": { no: "名所の物語", title: "旧市街の冬のテラス食堂" },
  "landmark:drip-coffee": { no: "名所の物語", title: "ドリップコーヒーの店" },
  "landmark:light-bookstore": { no: "名所の物語", title: "光の本屋" },
  "landmark:ferris-wheel": { no: "名所の物語", title: "観覧車" },
  "landmark:space-capsule": { no: "名所の物語", title: "宇宙カプセルの博物館" },
  "landmark:sarmale-diner": { no: "名所の物語", title: "サルマーレの食堂" },
  "landmark:cobble-street": { no: "名所の物語", title: "石畳の飲み屋通り" },
  "dish:byrek": { no: "料理の物語", title: "ほうれん草のパイ（ビュレク）" },
  "dish:qofte": { no: "料理の物語", title: "ミートボールのスープ" },
  "dish:kebapi": { no: "料理の物語", title: "ケバピ（チェバピ）" },
  "dish:tavche": { no: "料理の物語", title: "タヴチェ・グラフチェ" },
  "dish:doner": { no: "料理の物語", title: "ドネル・ケバブ" },
  "dish:bakery": { no: "料理の物語", title: "パンパンのパン" },
  "dish:leca-chorba": { no: "料理の物語", title: "レンズ豆のスープ（チョルバ）" },
  "dish:banitsa": { no: "料理の物語", title: "バニツァ" },
  "dish:musaka": { no: "料理の物語", title: "ムサカ" },
  "dish:mekitsa": { no: "料理の物語", title: "メキツァ（揚げパン）" },
  "dish:sarmale": { no: "料理の物語", title: "サルマーレ" },
  "dish:papanasi": { no: "料理の物語", title: "パパナシ（揚げドーナツ）" },
};

/**
 * 台詞の1行。`em` は強調する語（1色。初めて出る固有名詞と場所の名前だけ。VU-40）。どれも `text` の中に在ること
 * （`site/selftest/story_script_selftest.mjs` の em の足）
 */
export type Line = { who: Who; text: string; em?: readonly string[] };

/** 思い出の場面の中のリンク（関連の記事・料理のページ・ショート） */
export type MemoryLink = { label: string; href: string };

/**
 * 思い出の場面の写真の大きさ（横 960px・16:9）。画面の `<img>` の `width`・`height` と、写真の見張り
 * （`site/selftest/story_photo_selftest.mjs`）が読む。チャットの欄を切り落とした写真は 4:3（縦 720px）まで
 */
export const MEMORY_PHOTO = { w: 960, h: 540, maxH: 720, maxBytes: 120 * 1024 } as const;

/** **思い出の場面**（VS-4。写真・配信の日・本人の一言と、配信のその時刻を出す） */
export type Memory = {
  /** 配信の日（`YYYY-MM-DD`） */
  date: string;
  place: string;
  title: string;
  /** 本人の一言（文字起こしで確かめた言葉だけ。「」は画面が付ける） */
  quotes: readonly string[];
  /** 一言に添える注（言い換えではない） */
  note?: string;
  /** YouTube の動画 ID */
  video: string;
  /** その場面の時刻（秒） */
  at: number;
  /**
   * 写真の公開の道（`/game/story/memory-<場面の id>.webp`。例 `/game/story/memory-c1.webp`）。
   * その日の公開のあやと島カードか、あやとの配信の画面の1枚で（出所は `tools/game/story/memory_photos.tsv`）、視聴者さんの名前・アイコン・チャット・投げ銭の札が
   * 写っていないものだけを置く（VS-4）。無い場面は、写真の代わりに時刻の札を出す
   */
  photo?: string;
  links?: readonly MemoryLink[];
  /** 場面の前に、NPC が言う一言 */
  lead?: Line;
};

/**
 * 対象のある手順の一言: どこで・だれに（`at`）＋すること（`do`）。「暗殺者のパスタを作る」の名前は、口の名指しから画面が入れる
 * （`named.ts`。VS-12-1）。**台本に「料理を作る」のような種類だけの言い方を書かない**（`gamev4_named_selftest.mjs`）
 */
export type Act4 = { at?: string; do: Do4 };

/** 手順1つの台本 */
export type StepScript =
  /** NPC と話す（会話は1回3行まで。VS-2） */
  | { kind: "talk"; who: Who; lines: readonly Line[] }
  /** 指定の場所へ歩く（同じ場所へ2つの章で歩くときは、章ごとの一言を `by` に持つ） */
  | { kind: "go"; act: string; lead?: Line; by?: Readonly<Record<string, Line>> }
  /** 思い出の場面を見る（読み飛ばせる。VS-4） */
  | { kind: "memory"; memory: Memory }
  /** 決まった回数押す（回数は画面が数える。VS-5） */
  | { kind: "tap"; act: string; label: string; taps: number; lead?: Line }
  /** 3択の問い（選択肢と正解はサーバーが持つ。VS-5） */
  | { kind: "quiz"; who: Who; q: string; hint: string }
  /** 実時間で待つ（VS-20。`ready` は待ち終えたころの一言） */
  | { kind: "wait"; act: string; label: string; ready: string }
  /** 品をそろえる */
  | { kind: "own"; act: string; lack: string; lead?: Line }
  /** 物語で開くレシピを受け取る（VS-15・VS-20） */
  | { kind: "reward"; act: string; recipe: string; lead?: Line }
  /** 画面を開く（図鑑・島民レベル・デイリー・アプリの棚。`act` は「〇〇を開く」） */
  | { kind: "open"; act: string; lead?: Line }
  /** 着せ替えで付ける（付いているかはサーバーが見る。`lack` は付いていないときの一言） */
  | { kind: "wear"; act: string; lack: string; lead?: Line }
  /**
   * 導入クエストの手順と、趣味を選ぶ手順。案内の一言だけ（送らない）。
   * 料理を作る手順で、作る料理が決まっているときは `dish`（料理の id。料理の選び口が最初に選ぶ。`now.ts` の `firstDish`）
   */
  | { kind: "guide"; act: string | Act4; dish?: string };

/** 画面が `story.step` で送る手順か（`guide` 以外） */
export function sends(s: StepScript): boolean {
  return s.kind !== "guide";
}

/** **手順ごとの台本**（鍵はサーバーの手順の id。並びはサーバーの `STORY` の順） */
export const STEPS: Readonly<Record<string, StepScript>> = {
  /* ───────── 第1話 アルバニアにつきました ───────── */
  "talk:bird.c1": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "おはよう。ここはあやと島。いまは、バルカンの島なんだ", em: ["あやと島", "バルカン"] },
    { who: "bird", text: "ぼくは案内鳥。あやとが旅した街のものが、少しずつこの島に集まってくるよ", em: ["案内鳥"] },
    { who: "bird", text: "あやとも、この朝にバルカンへ着いたんだ。ちょっと見てみる？" },
  ] },
  "memory:c1": { kind: "memory", memory: {
    date: "2026-09-28", place: "アルバニア・ティラナ",
    title: "空港の床で一晩、そして朝のバス",
    quotes: ["体中が冷え切ってる", "奇跡的にバスに乗れました"],
    video: "HjSLfg57t7E", at: 390,
    links: [{ label: "記事「ティラナ空港から市内へバスで」", href: "/travel/albania/tirana/airport" }],
  } },
  /* 帯は島で名前の見える場所で言う（宿の戸口は行き方に出さない。VU-38）。拾う所は宿と乗り場のあいだで、乗り場に近い（VU-43） */
  "k77:pick": { kind: "guide", act: { at: "乗り場の近くで、", do: "pick" } },
  "k77:shake": { kind: "guide", act: { do: "shake" } },
  "talk:nextlevel.c1end": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "やあ、新しい人だね。この宿へようこそ" },
    { who: "nextlevel", text: "もう拾ってきたの？ いいね。いま拾ったぶんも、島の名所が建つ力になるんだ" },
    { who: "nextlevel", text: "ここで暮らすなら、乗り場にも顔を出しておくといいよ。みんなをタカシって呼ぶおじさんがいるんだ", em: ["乗り場", "タカシ"] },
  ] },

  /* ───────── 第2話 結構好きかもしれん ───────── */
  "talk:takashi.c2": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "やあ、タカシ！ ……ん？ 日本の人は、みんなタカシだろう？" },
    { who: "takashi", text: "わしはジョージアから、いろんな国を回ってきた。旅はいいぞ", em: ["ジョージア"] },
    { who: "takashi", text: "まずは近くの街まで、旅に出てごらん。買ったものは、あとから荷物で届くからな" },
  ] },
  "k77:dispatch": { kind: "guide", act: { at: "乗り場から、", do: "go" } },
  "memory:c2": { kind: "memory", memory: {
    date: "2026-09-29", place: "アルバニア・ティラナ",
    title: "「史上最悪のホステル」の翌朝",
    quotes: ["結構好きかもしれん"],
    video: "-XSFRIeEpSw", at: 60,
  } },
  "talk:takashi.c2end": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "いい顔になったな、タカシ。旅の荷物は、届くのを待つのも楽しいもんだ" },
    { who: "takashi", text: "宿の台所に、料理の好きなおやじがいる。会ってみるといい", em: ["宿の台所"] },
  ] },

  /* ───────── 第3話 暗殺者のパスタ ───────── */
  "talk:chef.c3": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "おっ、新入りか。この台所は、わしの城みたいなもんだ" },
    { who: "chef", text: "お近づきのしるしに、あやとがティラナで作ってたパスタを教えよう。フライパン1つで、麺を揚げて作るんだ", em: ["ティラナ"] },
    { who: "chef", text: "コンロがときどき光るから、そのとき1回押すんだ" },
  ] },
  "reward:recipe:assassins-pasta": { kind: "reward", act: "暗殺者のパスタのレシピと材料をもらう", recipe: "暗殺者のパスタ",
    /* 渡す材料はサーバーの `REWARD_FOODS4`（1皿ぶんのオリーブとスパイス。決定の記録 0115） */
    lead: { who: "chef", text: "オリーブとスパイスは、島の端まで行かないと採れん。1皿ぶん、持っていきな", em: ["オリーブ", "スパイス"] } },
  /* 章が渡す暗殺者のパスタの物語の場面（第3話の場面とは別に数え、レシピを渡す手順のところに置く。VS-4・表4-3 の注） */
  "memory:recipe:assassins-pasta.5": { kind: "memory", memory: {
    date: "2026-10-06", place: "アルバニア・ティラナ",
    title: "にんにくの香りを、油に移す",
    quotes: ["いっつもトマトパスタまずいんよ。これこの作業が必要なのね"],
    video: "GRd0d7d7Ngg", at: 1560,
  } },
  "k77:cook": { kind: "guide", act: { at: "コンロで、", do: "cook" }, dish: "assassins-pasta" },
  "memory:recipe:assassins-pasta.8": { kind: "memory", memory: {
    date: "2026-10-06", place: "アルバニア・ティラナ",
    title: "麺がフライパンに入りきらない",
    quotes: ["え、これどうすればいいの?"],
    video: "GRd0d7d7Ngg", at: 1890,
  } },
  "memory:c3": { kind: "memory", memory: {
    date: "2026-10-06", place: "アルバニア・ティラナ",
    title: "火力の弱いコンロで、約1か月ぶりのクッキング",
    quotes: ["強烈うまい", "すごい刺激が強いです。美味しいですね"],
    video: "GRd0d7d7Ngg", at: 3750, photo: "/game/story/memory-c3.webp",
    links: [{ label: "料理のページ「暗殺者のパスタ」", href: "/kitchen/assassins-pasta" }],
  } },
  "talk:nextlevel.c3": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "わっ、いいにおい。ひと皿もらっていいの？" },
    { who: "nextlevel", text: "……うまい！ 人と食べるごはんって、いいね" },
  ] },
  "k77:eat": { kind: "guide", act: { at: "自分も、", do: "eat" } },
  "open:book": { kind: "open", act: "図鑑を開く",
    lead: { who: "chef", text: "作った料理は図鑑に載るんだ。あやとが作った回の配信も見られるぞ" } },
  "wear:dish": { kind: "wear", act: "着せ替えで、作った料理を手に持つ",
    lack: "まだ料理を手に持っていません。着せ替えで料理を付けてから、もう一度押してください。",
    lead: { who: "nextlevel", text: "そのパスタ、持って歩いたら、みんな振り向くよ" } },
  /* はじめの配りもののレシピ（レーズンくるみパン）の物語の場面。始めた人の書類で渡してあり、渡す手順は無い。
     第4話の、パン好きのフレッドに会ったとき・みんなにふるまったあと・章の終わりに1つずつ置く（VS-4・VS-16・表4-3。
     決定の記録 0115） */
  "memory:recipe:raisin-walnut-bread.1": { kind: "memory", memory: {
    date: "2026-11-01", place: "北マケドニア・スコピエ",
    title: "パンの話が止まらない夜",
    quotes: ["えぐい趣味見つかったわ"],
    video: "EKTCLeoiQMA", at: 7230, photo: "/game/story/memory-recipe-raisin-walnut-bread-1.webp",
  } },
  "memory:recipe:raisin-walnut-bread.3": { kind: "memory", memory: {
    date: "2026-11-02", place: "北マケドニア・スコピエ",
    title: "生まれて初めてのロースト",
    quotes: ["ローストしちゃいました。ロースト。もうローストが何かようわかってへんけど"],
    video: "nRsDFgZmBqQ", at: 510, photo: "/game/story/memory-recipe-raisin-walnut-bread-3.webp",
  } },
  "memory:recipe:raisin-walnut-bread.6": { kind: "memory", memory: {
    date: "2026-11-02", place: "北マケドニア・スコピエ",
    title: "外はカリカリの焼き上がり",
    quotes: ["めちゃくちゃうまい。めちゃくちゃ美味しいわ"],
    video: "nRsDFgZmBqQ", at: 4980, photo: "/game/story/memory-recipe-raisin-walnut-bread-6.webp",
    links: [{ label: "料理のページ「レーズンくるみパン」", href: "/kitchen/raisin-walnut-bread" }],
  } },
  "talk:chef.c3end": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "焦げ目がうまいんだ、あのパスタは" },
    { who: "chef", text: "フレッドが、一晩ほったらかすパンの話をしてたぞ。レシピ屋に寄ってみな", em: ["フレッド", "レシピ屋"] },
  ] },

  /* ───────── 第4話 ネクストレベル ───────── */
  "talk:nextlevel.c4": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "パスタ、ごちそうさま！ でも台所、お皿がたまってるね" },
    { who: "nextlevel", text: "いっしょに洗っちゃおう" },
  ] },
  "tap:dishes": { kind: "tap", act: "台所でお皿を洗う", label: "お皿を洗う", taps: 6 },
  "memory:c4": { kind: "memory", memory: {
    date: "2026-09-30", place: "アルバニア・ティラナ",
    title: "同じ宿の、同年代の友達",
    quotes: ["その友達のあの口癖がネクストレベル"],
    video: "cpOZCgtD4GI", at: 4620,
    lead: { who: "nextlevel", text: "ピカピカだ。これは……ネクストレベル！" },
  } },
  "k77:sellShop": { kind: "guide", act: { at: "売店で、", do: "sell" } },
  "k77:receiveTrip": { kind: "guide", act: { do: "home" } },
  /* 章が渡す行き先ティラナの物語の場面（章の場面とは別に数え、ティラナへ出した旅を受け取った手順のすぐあとに置く。VS-4・表4-4 の注・決定の記録 0115） */
  "memory:trip:tirana.2": { kind: "memory", memory: {
    date: "2026-09-28", place: "アルバニア・ティラナ",
    title: "朝焼けの首都",
    quotes: ["日本の田舎って言われても分からへんねん"],
    video: "HjSLfg57t7E", at: 1620,
    links: [{ label: "街の案内「ティラナ」", href: "/travel/albania/tirana" }],
  } },
  /* 市場はパンの章でも寄る。着いただけでは済まず、中を1度見たら済む（`aim.ts` の `LOOK_IN`。第4話とパンが同時に市場の前なら、
     1度見れば両方とも済む） */
  "go:market": { kind: "go", act: "市場をのぞく", by: {
    c4: { who: "bird", text: "市場では、ほかの人が出した材料が買えるし、作った料理も並べられるよ" },
    "recipe:hottarakashi-bread": { who: "fred", text: "まずは小麦だね。足りなければ、売店か市場で買えるよ。市場をのぞいておいで" },
  } },
  "talk:fred.c4": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "いらっしゃい。ここはレシピ屋。旅先の料理を、1枚ずつ集めてるんだ" },
    { who: "fred", text: "気になるレシピがあったら、持っていってね" },
  ] },
  "k77:buyRecipe": { kind: "guide", act: "レシピ屋でレシピを1つ買う" },
  /*
   * 料理の回数は字に書かない（回数は K-77 の `n:cook:<回数>`。帯はサーバーの進み「3/10」を添える。VS-3-1）。
   * 手順の id の 40 は画面とサーバーの取り決めの名前で、回数ではない（2026-12-16 に 40 → 25、2026-12-20 に 25 → 10 に
   * 決め直した。決定の記録 0102）
   */
  "k77:n:cook:40": { kind: "guide", act: { at: "宿のみんなに、", do: "cook" } },
  "open:level": { kind: "open", act: "島民レベルを開く",
    lead: { who: "nextlevel", text: "こんなに作ったら、腕が上がったね。島民レベルが上がると、新しい趣味を1つ始められるよ" } },
  "talk:nextlevel.c4end": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "みんな大喜びだったよ。すっかり宿の一員だね" },
    { who: "nextlevel", text: "旅も料理も、島の『趣味』なんだ。島になじんだら、つぎの趣味を選ぼう" },
    { who: "nextlevel", text: "ぼくは料理通りへ、案内鳥は展望の塔へ案内できるよ" },
  ] },
  choose: { kind: "guide", act: "つぎに始める趣味を、美食家か名所写真家から1つ選ぶ" },

  /* ───────── 第5話（美食家）ビッグマック基準で115点 ───────── */
  "talk:nextlevel.c5g": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "料理通りに、うまい店があるんだ。行こう" },
    { who: "nextlevel", text: "空いてる席で食べると、店の人が料理のことを聞いてくるよ" },
  ] },
  /* 美食家の章の始まりに渡すスフラキ（章が渡す料理。第6話で美食家が開く人は第6話で同じ手順。表4-7・決定の記録 0094） */
  "reward:dish:sufllaqe": { kind: "reward", act: "スフラキを料理通りのお店に出す", recipe: "スフラキ（ピタパンの包み）" },
  "memory:dish:sufllaqe.2": { kind: "memory", memory: {
    date: "2026-09-30", place: "アルバニア・ティラナ",
    title: "肉いっぱいのスフラキ",
    quotes: ["うわ、めっちゃ肉いっぱい入ってるわ"],
    video: "cpOZCgtD4GI", at: 1680,
    links: [{ label: "旅の記事", href: "/travel/albania/tirana/sufllaqe" }],
  } },
  "go:diner": { kind: "go", act: "料理通りの店へ行く" },
  "k77:media1": { kind: "guide", act: { do: "dine" } },
  "memory:c5g": { kind: "memory", memory: {
    date: "2026-09-30", place: "アルバニア・ティラナ",
    title: "チキンとポテトが入ったスフラキ",
    quotes: ["115点ぐらいだと思います"], note: "ビッグマックを100点として",
    video: "cpOZCgtD4GI", at: 2100, photo: "/game/story/memory-c5g.webp",
    links: [{ label: "記事「ティラナのスフラキ」", href: "/travel/albania/tirana/sufllaqe" }],
  } },
  "go:rest": { kind: "go", act: "近くの休む場所へ行く", by: {
    c5g: { who: "nextlevel", text: "食べ歩くと疲れるね。ここで休むと、すぐ元気が戻るよ" },
    c5p: { who: "bird", text: "歩き回ると疲れるね。ここで休むと、すぐ元気が戻るよ" },
  } },
  "go:edit": { kind: "go", act: "ショート編集所へ行く" },
  "k77:enqueue": { kind: "guide", act: { at: "編集所に、", do: "put" } },
  "k77:receiveEdit": { kind: "guide", act: { do: "take" } },
  "talk:takashi.c5": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "おう、タカシ。この島にも、だいぶ慣れてきたな" },
    { who: "takashi", text: "そろそろ、もう少し遠くの街へも行ってみないか" },
  ] },
  "k77:trip2city": { kind: "guide", act: { do: "go" } },
  "open:daily": { kind: "open", act: "今日のデイリーを開く",
    lead: { who: "takashi", text: "島のみんなの頼まれごとも、気が向いたら手伝ってやってくれ。島民レベルが上がって、次の趣味が開くぞ" } },
  "talk:nextlevel.c5end": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "いい顔で食べるね。次は、ミートボールのスープの食堂も行ってみなよ" },
  ] },

  /* ───────── 第5話（名所写真家）夕日の大階段 ───────── */
  "talk:bird.c5p": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "旧市街の展望の塔から見える名所は、島のみんなで建てたものなんだ" },
    { who: "bird", text: "あやとも、ティラナで白い大階段を見に行ったんだよ。いまなら夕日の時間だね" },
  ] },
  "go:tower": { kind: "go", act: "旧市街の展望の塔へ行く" },
  "memory:c5p": { kind: "memory", memory: {
    date: "2026-10-03", place: "アルバニア・ティラナ",
    title: "ピラミッドの白い大階段",
    quotes: ["うわ、綺麗な綺麗な色。何これ?すげえ", "白い階段似合うな"],
    video: "hK0SwIeAxg0", at: 10980, photo: "/game/story/memory-c5p.webp",
    links: [{ label: "記事「ティラナの中心を歩いて回ってきた」", href: "/travel/albania/tirana/walk" }],
  } },
  "talk:bird.c5end": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "いい一枚。あやとは、大階段で夕日が沈むまで見ていたんだって" },
  ] },

  /* ───────── 第6話 最後の1席 ───────── */
  "talk:nextlevel.c6": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "まだやってない趣味も、1回やってみなよ" },
    { who: "nextlevel", text: "料理通りの奥の店も、展望の塔からのながめも、どっちもいいところだよ" },
  ] },
  "k77:media2": { kind: "guide", act: { do: "dine" } },
  "k77:sellMedia": { kind: "guide", act: { at: "売店で、", do: "sell" } },
  "open:buffs": { kind: "open", act: "売店のアプリの棚を開く",
    lead: { who: "nextlevel", text: "あやとが作ったアプリなんだって。旅や食べ歩きの助けになるよ" } },
  "k77:cook2": { kind: "guide", act: { do: "cook" } },
  "talk:takashi.c6": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、聞いたか。あやとがティラナを出て、北マケドニアへ向かう朝の話だ" },
    { who: "takashi", text: "黄色い2番の市バスでターミナルまで行って、スコピエ行きの、最後の1席に乗れたんだと" },
    { who: "takashi", text: "わしらも、もう一度出かけようじゃないか" },
  ] },
  "k77:dispatch2": { kind: "guide", act: { at: "もう一度、", do: "go" } },
  "memory:c6": { kind: "memory", memory: {
    date: "2026-10-12", place: "アルバニア・ティラナ → 北マケドニア・スコピエ",
    title: "スコピエ行きの最後の1席",
    quotes: ["最後の1席になんとか間に合った"],
    video: "yk-by7R7iPA", at: 4200, photo: "/game/story/memory-c6.webp",
  } },
  "talk:takashi.c6end": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "世界は狭いぞ、タカシ。わしもいつか、スコピエで会うかもしれん" },
  ] },

  /* ───────── 第7話 弟頑張れ ───────── */
  "talk:bird.c7": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "料理通りの奥の店先に、子猫の兄弟がいるんだって" },
    { who: "bird", text: "あやとはスコピエで、店先の子猫におやつをあげたんだ。売店に寄っていこう" },
  ] },
  /* 「売店に寄る」では、着いたあと何をするかが読めなかった（オーナー 2026-12-20。記録 #398）。入れば進む（`aim.ts` の `enteredGo`） */
  "go:store": { kind: "go", act: "売店に入る", by: {
    c7: { who: "bird", text: "売店に入ってみよう。そのあと、料理通りの奥の店へ行くよ" },
  } },
  "go:diner-back": { kind: "go", act: "料理通りの奥の店へ行く" },
  "talk:kitten.c7": { kind: "talk", who: "kitten", lines: [
    { who: "kitten", text: "にゃあ（おやつのにおいに気づいて、寄ってきた）" },
    { who: "kitten", text: "……にゃっ（なでようとしたら、ぴょんと逃げてしまった）" },
  ] },
  "memory:c7": { kind: "memory", memory: {
    date: "2026-11-05", place: "北マケドニア・スコピエ",
    title: "旧市街の裏通り、スープの店の前の兄弟",
    quotes: ["弟頑張れ。弟頑張れ", "食べさせてあげたいのに"],
    video: "rrGvgfbFNIc", at: 6630,
    links: [
      { label: "記事「スコピエで野良猫に餌付けしてきた」", href: "/travel/north-macedonia/skopje/stray-cats" },
      { label: "ショート「動物嫌いの僕が、海外の野良猫に餌付けしてみた！」", href: "https://www.youtube.com/shorts/Xw88ceuDHUc" },
    ],
  } },
  "go:petshop": { kind: "go", act: "ペットの家へ行く",
    lead: { who: "bird", text: "ペットの家に行ってみよう。あの子に、また会えるかもしれないよ" } },
  "k77:adoptPet": { kind: "guide", act: "ペットの家で、子猫を迎える" },
  "k77:petCare": { kind: "guide", act: { do: "pet" } },
  "wear:pet": { kind: "wear", act: "着せ替えで、迎えた子を連れて歩く",
    lack: "まだ連れて歩いていません。着せ替えで迎えた子を付けてから、もう一度押してください。",
    lead: { who: "bird", text: "いっしょに歩くと、うれしそうだね" } },
  "talk:bird.c7end": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "あやとのときは、なでさせてもらえなかったんだって" },
    { who: "bird", text: "よかったね。おなかがすいたら、作った料理をあげてね" },
  ] },

  /* ───────── 第8話 今まで見た夕日の中で一番（表3-1-3。2026-10-16 スコピエの緊急配信） ───────── */
  "talk:bird.c8": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "あやとがスコピエにいた日の話、してもいい？" },
    { who: "bird", text: "配信を終えて、ひと息ついてたら、空が真っ赤になってきたんだって" },
    { who: "bird", text: "ぼくたちも、旧市街の展望の塔へ行ってみよう。遠くまでよく見えるよ" },
  ] },
  "play:photo": { kind: "guide", act: { at: "展望の塔から、", do: "photo" } },
  "talk:nextlevel.c8": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "おっ、撮ってきたんだ。見せて見せて。……これは、ネクストレベル！" },
    { who: "nextlevel", text: "きれいなものって、だれかに見せたくなるよね" },
    { who: "nextlevel", text: "あやともあの日、急いで配信をつけたんだよ" },
  ] },
  "memory:c8": { kind: "memory", memory: {
    date: "2026-10-16", place: "北マケドニア・スコピエ",
    title: "配信を終えたあとの、6分だけの緊急配信",
    quotes: ["今まで見た夕日の中で一番すごいよ", "18時か。こんなにすごいのか"],
    video: "WJ8KEi1V-no", at: 0,
  } },
  "talk:bird.c8end": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "あの夕日は、5分くらいで沈んじゃったんだって。見られてよかったね" },
    { who: "bird", text: "また夕日を見に行こうって、あやとも言ってたよ" },
  ] },

  /* ───────── 第9話 世界は狭いなあ（表3-1-3。2026-10-27 スコピエの配信。前の日の宿での再会の話。第6話の終わりの台詞の続き） ───────── */
  "talk:takashi.c9": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、覚えてるか。世界は狭いぞ、と言ったのを" },
    { who: "takashi", text: "スコピエで会うかもしれん、とも言ったな。……会ったんだよ、あやとに", em: ["スコピエ"] },
    { who: "takashi", text: "ばったり会うには、まず旅に出んとな。タカシも、ひとつ出かけてこい" },
  ] },
  "play:dispatch": { kind: "guide", act: { at: "乗り場から、", do: "go" } },
  "talk:nextlevel.c9": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "おかえり！ 旅先で、だれか知ってる顔に会えた？" },
    { who: "nextlevel", text: "あやとはね、スコピエの宿でパソコンを打ってたら、『タカシ！』って呼ばれたんだって" },
    { who: "nextlevel", text: "あやとをそう呼ぶ人、ぼくはひとりしか知らないよ" },
  ] },
  "memory:c9": { kind: "memory", memory: {
    date: "2026-10-27", place: "北マケドニア・スコピエ",
    title: "ジョージアで別れたおじさんと、同じ宿でばったり",
    quotes: ["世界は狭いわ。世界は狭いなあ", "ちょっとね安心するわ"],
    video: "_XzkJJIvpOE", at: 2100,
  } },
  "talk:takashi.c9end": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "日本の人はみんなタカシと呼んでるが、あの宿にいたのは、あのタカシだった" },
    { who: "takashi", text: "ちがう国の、同じ宿だ。な、世界は狭いだろう？" },
    { who: "takashi", text: "だから別れるときは、『またな』でいい。……またな、タカシ" },
  ] },

  /* ───────── レシピの物語 ほったらかしパン ───────── */
  "talk:fred.bread": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "いらっしゃい。あやとがスコピエの宿で焼いたパンの話、聞いた？" },
    { who: "fred", text: "こねて、あとは一晩ほったらかすだけなんだって" },
  ] },
  "memory:bread1": { kind: "memory", memory: {
    date: "2026-10-29", place: "北マケドニア・スコピエ",
    title: "はかりの無いホステルで",
    quotes: ["生地こねてほったらかすだけやから"],
    video: "urwD3EmjTxs", at: 510,
  } },
  /* 市場へ行く（`go:market`）は第4話の行に、章ごとの一言で持つ */
  "own:flour:2": { kind: "own", act: "小麦を2つそろえる", lack: "小麦がまだ2つそろっていません。市場か売店で買ってから、もう一度押してください。" },
  "talk:chef.bread": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "パンか。……はかりは、無いな。あるのはペットボトルとコップだけだ" },
  ] },
  "quiz:water": { kind: "quiz", who: "chef",
    q: "500mlのペットボトルの水を移すと、コップ1杯と、もう少し。このコップは何ml？",
    hint: "ペットボトル1本で、コップ1杯と3分の1" },
  "tap:knead": { kind: "tap", act: "生地をこねる", label: "こねる", taps: 8 },
  "wait:ferment": { kind: "wait", act: "生地がふくらむのを待つ", label: "一次発酵", ready: "そろそろ、ふくらんだころです。" },
  "tap:lid": { kind: "tap", act: "台所で、生地のふたを開ける", label: "ふたを開ける", taps: 1 },
  "memory:bread2": { kind: "memory", memory: {
    date: "2026-10-30", place: "北マケドニア・スコピエ",
    title: "深夜、12時間後の生地",
    quotes: ["発酵してる感出てるよ", "めっちゃでかくなってる"],
    video: "nb2Cg9rmlM0", at: 930,
  } },
  "wait:rest": { kind: "wait", act: "もう一度ふくらむのを待つ", label: "二次発酵", ready: "そろそろ、焼きごろです。" },
  "tap:bake": { kind: "tap", act: "コンロで焼き上げる", label: "焼く", taps: 3 },
  "memory:bread3": { kind: "memory", memory: {
    date: "2026-10-30", place: "北マケドニア・スコピエ",
    title: "焼き上がり",
    quotes: ["マジでパン屋さんすぎる", "ガチで嬉しいねんけど"],
    video: "28Tcc0c5sNE", at: 3330, photo: "/game/story/memory-bread3.webp",
    links: [
      { label: "料理のページ「ほったらかしパン」", href: "/kitchen/hottarakashi-bread" },
      { label: "ショート「海外ホステルでの、はかり無しの量り方」", href: "https://www.youtube.com/shorts/y2b07xe2-nk" },
    ],
  } },
  "reward:recipe:hottarakashi-bread": { kind: "reward", act: "ほったらかしパンのレシピを受け取る", recipe: "ほったらかしパン" },

  /* レシピの物語が歩く先（第1〜4話には、着くだけの手順を置かない。決定の記録 0115） */
  "go:busstop": { kind: "go", act: "乗り場へ行く" },
  "go:kitchen": { kind: "go", act: "宿の台所へ行く" },
  /* ───────── 中身の物語（決定の記録 0092・VS-19・VS-21。表4-3〜表4-7） ─────────
     手順の id と並びはサーバーの `functions/src/game/v4/itemsteps.ts`。台詞と思い出の場面は台本 `tools/game/story/scenario.js` の
     同じ番号の手順から写した（VS-24。品を渡す手順は、渡す相手と話す手順として台本の台詞を持つ）。歩く手順（`go:`）はメインの章と
     共有で、台本に一言が無いので章ごとの一言を持たない（場所の字だけを出す）。思い出の場面の配信・時刻・本人の一言は仕様の表が正で、
     `site/selftest/story_script_selftest.mjs` の items の足が突き合わせる */
  /* ── レシピの物語（表4-3） ── */
  /* recipe:choco-cheesecake（チョコチーズケーキ） */
  "talk:fred.recipe:choco-cheesecake.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "チーズケーキだね。あやとがティラナの宿で焼いたやつだ" },
    { who: "fred", text: "はかりもオーブンも無い台所で、どうやって作ったと思う？" },
  ] },
  "own:recipe:choco-cheesecake": { kind: "own", act: "チョコチーズケーキの材料をそろえる", lack: "材料がまだそろっていません。あまいものは拾う。アルバニアのチーズと、ミルクとチーズは旅で持ち帰る。そろえてから、もう一度押してください。" },
  "talk:chef.recipe:choco-cheesecake.5": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "泡立て器？ そんなものは、この台所には無い" },
    { who: "chef", text: "コップがあるだろう。あやとも、コップで混ぜると言い張ったそうだ" },
  ] },
  "memory:recipe:choco-cheesecake.6": { kind: "memory", memory: {
    date: "2026-10-09", place: "アルバニア・ティラナ",
    title: "泡立て器の無い台所で",
    quotes: ["コップとかでチーズの上の部分作る"],
    video: "yGEacTlskmY", at: 1770,
  } },
  "tap:recipe:choco-cheesecake.7": { kind: "tap", act: "土台のコーンフレークを砕く", label: "砕く", taps: 6 },
  "tap:recipe:choco-cheesecake.8": { kind: "tap", act: "コンロで焼く", label: "焼く", taps: 3 },
  "memory:recipe:choco-cheesecake.9": { kind: "memory", memory: {
    date: "2026-10-09", place: "アルバニア・ティラナ",
    title: "電子レンジで焼き上がり",
    quotes: ["完全にプルプル感なくなりました"],
    video: "yGEacTlskmY", at: 4980,
  } },
  "wait:recipe:choco-cheesecake.10": { kind: "wait", act: "ケーキが冷えるのを待つ", label: "冷やす", ready: "そろそろ、冷えたころです。" },
  "talk:nextlevel.recipe:choco-cheesecake.11": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "ありがとう。ひと切れ、いただきます" },
  ] },
  "memory:recipe:choco-cheesecake.12": { kind: "memory", memory: {
    date: "2026-10-09", place: "アルバニア・ティラナ",
    title: "コーヒーと一切れ",
    quotes: ["想像の500倍うまいです"],
    video: "yGEacTlskmY", at: 6870, photo: "/game/story/memory-recipe-choco-cheesecake-12.webp",
    links: [{ label: "料理のページ「チョコチーズケーキ」", href: "/kitchen/choco-cheesecake" }],
  } },
  "reward:recipe:choco-cheesecake": { kind: "reward", act: "チョコチーズケーキのレシピを受け取る", recipe: "チョコチーズケーキ" },
  /* recipe:chicken-cream-stew（チキンクリームシチュー） */
  "talk:fred.recipe:chicken-cream-stew.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "これは、くじで決まった料理なんだ。最初はクラムチャウダーだった" },
  ] },
  "memory:recipe:chicken-cream-stew.2": { kind: "memory", memory: {
    date: "2026-10-15", place: "北マケドニア・スコピエ",
    title: "くじで決まった料理",
    quotes: ["クラムチャウダーに決まりました"],
    video: "CKJvprUMOgA", at: 4830,
  } },
  "own:recipe:chicken-cream-stew": { kind: "own", act: "チキンクリームシチューの材料をそろえる", lack: "材料がまだそろっていません。玉ねぎ・じゃがいもは掘る、小麦は拾う。鶏肉と、ミルクとチーズは旅で持ち帰る。そろえてから、もう一度押してください。" },
  "talk:chef.recipe:chicken-cream-stew.6": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "クリームシチューか。ルーは、バターと粉から作るんだ" },
  ] },
  "tap:recipe:chicken-cream-stew.7": { kind: "tap", act: "ルーを混ぜる", label: "混ぜる", taps: 6 },
  "tap:recipe:chicken-cream-stew.8": { kind: "tap", act: "コンロで煮込む", label: "煮込む", taps: 3 },
  "memory:recipe:chicken-cream-stew.9": { kind: "memory", memory: {
    date: "2026-10-16", place: "北マケドニア・スコピエ",
    title: "コンソメのつもりが、カップ麺",
    quotes: ["これパスタ入ってんねんけど。これカップラーメンやん"],
    video: "E2oGYjnVQSA", at: 3840,
  } },
  "talk:chef.recipe:chicken-cream-stew.10": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "……うん。どこかの店で出てきても、おかしくない味だ" },
  ] },
  "memory:recipe:chicken-cream-stew.11": { kind: "memory", memory: {
    date: "2026-10-16", place: "北マケドニア・スコピエ",
    title: "できあがりの味見",
    quotes: ["あのお店の味です。完全に。"],
    video: "E2oGYjnVQSA", at: 6750, photo: "/game/story/memory-recipe-chicken-cream-stew-11.webp",
    links: [{ label: "料理のページ「チキンクリームシチュー」", href: "/kitchen/chicken-cream-stew" }],
  } },
  "reward:recipe:chicken-cream-stew": { kind: "reward", act: "チキンクリームシチューのレシピを受け取る", recipe: "チキンクリームシチュー" },
  /* recipe:cheese-olive-focaccia（チーズオリーブフォカッチャ） */
  "talk:fred.recipe:cheese-olive-focaccia.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "フライパン1つで焼くパンだよ。あやとはスコピエで作ったんだ" },
    { who: "fred", text: "市場でチーズを選んでいるうちに、オリーブも入れたくなったんだって" },
  ] },
  "memory:recipe:cheese-olive-focaccia.3": { kind: "memory", memory: {
    date: "2026-10-21", place: "北マケドニア・スコピエ",
    title: "市場で、オリーブも入れることに",
    quotes: ["オリーブチーズか。めっちゃいいね"],
    video: "0upPnKMc5po", at: 6000,
  } },
  "own:recipe:cheese-olive-focaccia": { kind: "own", act: "チーズオリーブフォカッチャの材料をそろえる", lack: "材料がまだそろっていません。小麦は拾う、オリーブは揺する。ミルクとチーズは旅で持ち帰る。そろえてから、もう一度押してください。" },
  "tap:recipe:cheese-olive-focaccia.5": { kind: "tap", act: "宿の台所で生地をこねる", label: "こねる", taps: 8 },
  "wait:recipe:cheese-olive-focaccia.6": { kind: "wait", act: "生地がふくらむのを待つ", label: "発酵", ready: "そろそろ、ふくらんだころです。" },
  "tap:recipe:cheese-olive-focaccia.7": { kind: "tap", act: "生地に指で穴を開け、オリーブを埋める", label: "穴を開ける", taps: 5 },
  "tap:recipe:cheese-olive-focaccia.8": { kind: "tap", act: "コンロで焼く", label: "裏返す", taps: 3 },
  "memory:recipe:cheese-olive-focaccia.9": { kind: "memory", memory: {
    date: "2026-10-22", place: "北マケドニア・スコピエ",
    title: "フライパンの上で、チーズがあふれる",
    quotes: ["チーズがドローンと出てきた"],
    video: "VusdZVyjgjQ", at: 9000,
  } },
  "talk:chef.recipe:cheese-olive-focaccia.10": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "形は気にするな。焼けた粉の匂いがすれば、それはパンだ" },
  ] },
  "memory:recipe:cheese-olive-focaccia.11": { kind: "memory", memory: {
    date: "2026-10-22", place: "北マケドニア・スコピエ",
    title: "夜更けの焼き上がり",
    quotes: ["マジで見た目はハンバーグ。中身はヨーロッパライ麦パン。"],
    video: "VusdZVyjgjQ", at: 13410, photo: "/game/story/memory-recipe-cheese-olive-focaccia-11.webp",
    links: [{ label: "料理のページ「チーズオリーブフォカッチャ」", href: "/kitchen/cheese-olive-focaccia" }],
  } },
  "reward:recipe:cheese-olive-focaccia": { kind: "reward", act: "チーズオリーブフォカッチャのレシピを受け取る", recipe: "チーズオリーブフォカッチャ" },
  /* recipe:olive-margherita（オリーブのマルゲリータ） */
  "talk:fred.recipe:olive-margherita.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "ピザだよ。生地は、半分焼いてある冷凍のを使ったんだって" },
  ] },
  "own:recipe:olive-margherita": { kind: "own", act: "オリーブのマルゲリータの材料をそろえる", lack: "材料がまだそろっていません。小麦・トマト・スパイスは拾う、オリーブは揺する。ミルクとチーズは旅で持ち帰る。そろえてから、もう一度押してください。" },
  "tap:recipe:olive-margherita.4": { kind: "tap", act: "宿の台所で、にんにくを炒めてトマトのソースを煮つめる", label: "煮つめる", taps: 6 },
  "tap:recipe:olive-margherita.5": { kind: "tap", act: "コンロで焼く", label: "窯に入れる", taps: 1 },
  "memory:recipe:olive-margherita.6": { kind: "memory", memory: {
    date: "2026-10-26", place: "北マケドニア・スコピエ",
    title: "ピザ職人の掛け声をまねて",
    quotes: ["バーイ。バーイしました。バーイ。バーイできました"],
    video: "814E2V_257A", at: 4590, photo: "/game/story/memory-recipe-olive-margherita-6.webp",
  } },
  "talk:chef.recipe:olive-margherita.7": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "ほう。店の窯から出てきたみたいだな" },
  ] },
  "memory:recipe:olive-margherita.8": { kind: "memory", memory: {
    date: "2026-10-26", place: "北マケドニア・スコピエ",
    title: "焼き上がり",
    quotes: ["お店みたいでしょ?これ見て。めちゃくちゃうまそう。"],
    video: "814E2V_257A", at: 5430, photo: "/game/story/memory-recipe-olive-margherita-8.webp",
  } },
  "tap:recipe:olive-margherita.9": { kind: "tap", act: "自分の分を食べる", label: "食べる", taps: 1 },
  "memory:recipe:olive-margherita.10": { kind: "memory", memory: {
    date: "2026-10-26", place: "北マケドニア・スコピエ",
    title: "ひと口目",
    quotes: ["パスタ茹でるより楽なぐらいやからさ、なんか毎日メニューに追加したいぐらいや"],
    video: "814E2V_257A", at: 5850,
    links: [{ label: "料理のページ「オリーブのマルゲリータ」", href: "/kitchen/olive-margherita" }],
  } },
  "reward:recipe:olive-margherita": { kind: "reward", act: "オリーブのマルゲリータのレシピを受け取る", recipe: "オリーブのマルゲリータ" },
  /* recipe:ajillo（アヒージョ） */
  "talk:fred.recipe:ajillo.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "ほったらかしパン、焼けたんだね。それなら、これを合わせなきゃ" },
    { who: "fred", text: "あやとはパンが焼けるのを待つあいだに、アヒージョを作ったんだ" },
  ] },
  "memory:recipe:ajillo.3": { kind: "memory", memory: {
    date: "2026-10-29", place: "北マケドニア・スコピエ",
    title: "市場で具を選ぶ",
    quotes: ["マッシュルーム買うわ", "チキンも入れようぜ"],
    video: "urwD3EmjTxs", at: 1230,
  } },
  "own:recipe:ajillo": { kind: "own", act: "アヒージョの材料をそろえる", lack: "材料がまだそろっていません。オリーブは揺する、にんにくは掘る、スパイスは拾う。鶏肉は旅で持ち帰る。ほったらかしパンを1つ。そろえてから、もう一度押してください。" },
  "tap:recipe:ajillo.5": { kind: "tap", act: "コンロでほったらかしパンを焼く", label: "焼く", taps: 3 },
  "talk:chef.recipe:ajillo.6": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "パンを焼くあいだに、隣のコンロでにんにくを弱火にかけろ" },
    { who: "chef", text: "油がふつふつしてきたら、具を入れるんだ" },
  ] },
  "tap:recipe:ajillo.7": { kind: "tap", act: "コンロでアヒージョを作る", label: "作る", taps: 3 },
  "memory:recipe:ajillo.8": { kind: "memory", memory: {
    date: "2026-10-30", place: "北マケドニア・スコピエ",
    title: "パンを焼くあいだに、味見",
    quotes: ["一言で言うならやばい"],
    video: "28Tcc0c5sNE", at: 5370,
  } },
  "tap:recipe:ajillo.9": { kind: "tap", act: "焼きたてのパンにつけて食べる", label: "食べる", taps: 1 },
  "memory:recipe:ajillo.10": { kind: "memory", memory: {
    date: "2026-10-30", place: "北マケドニア・スコピエ",
    title: "焼きたてのパンにつけて",
    quotes: ["小麦の甘味がふわってって、めちゃくちゃ幸せな気分です"],
    video: "28Tcc0c5sNE", at: 5910, photo: "/game/story/memory-recipe-ajillo-10.webp",
    links: [{ label: "料理のページ「アヒージョ」", href: "/kitchen/ajillo" }],
  } },
  "reward:recipe:ajillo": { kind: "reward", act: "アヒージョのレシピを受け取る", recipe: "アヒージョ" },
  /* recipe:tavce-gravce（白インゲンのトマトグラタン） */
  "talk:fred.recipe:tavce-gravce.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "くじで当たったのは、あやとが前に店で食べた、北マケドニアの家庭料理なんだ" },
  ] },
  "memory:recipe:tavce-gravce.2": { kind: "memory", memory: {
    date: "2026-11-06", place: "北マケドニア・スコピエ",
    title: "くじで当たった家庭料理",
    quotes: ["難しそうやで、これ"],
    video: "O2rMcC78ADg", at: 5490,
  } },
  "own:recipe:tavce-gravce": { kind: "own", act: "白インゲンのトマトグラタンの材料をそろえる", lack: "材料がまだそろっていません。玉ねぎは掘る、パプリカ・トマト・スパイスは拾う。白インゲン豆はスコピエへの旅で持ち帰る。そろえてから、もう一度押してください。" },
  "wait:recipe:tavce-gravce.5": { kind: "wait", act: "豆を水に浸す", label: "豆を浸す", ready: "そろそろ、豆がふくらんだころです。" },
  "talk:chef.recipe:tavce-gravce.6": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "豆はゆでたか。どれ、ひと粒味見してみろ" },
  ] },
  "memory:recipe:tavce-gravce.7": { kind: "memory", memory: {
    date: "2026-11-09", place: "北マケドニア・スコピエ",
    title: "ゆでた豆の味見",
    quotes: ["じゃがいもみたいな味する"],
    video: "WiSPWzjqZZA", at: 1230,
  } },
  "tap:recipe:tavce-gravce.8": { kind: "tap", act: "コンロで鍋ごと焼く", label: "焼く", taps: 3 },
  "tap:recipe:tavce-gravce.9": { kind: "tap", act: "自分の分を食べる", label: "食べる", taps: 1 },
  "memory:recipe:tavce-gravce.10": { kind: "memory", memory: {
    date: "2026-11-09", place: "北マケドニア・スコピエ",
    title: "できあがりの一口",
    quotes: ["めちゃくちゃパプリカパウダーの味がする"],
    video: "WiSPWzjqZZA", at: 5610, photo: "/game/story/memory-recipe-tavce-gravce-10.webp",
    links: [{ label: "料理のページ「白インゲンのトマトグラタン」", href: "/kitchen/tavce-gravce" }],
  } },
  "reward:recipe:tavce-gravce": { kind: "reward", act: "白インゲンのトマトグラタンのレシピを受け取る", recipe: "白インゲンのトマトグラタン" },
  /* recipe:biryani（ビリヤニ） */
  "talk:fred.recipe:biryani.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "ビリヤニは、あやとが一度ひとりで作って、うまくいかなかった料理なんだ" },
  ] },
  "memory:recipe:biryani.2": { kind: "memory", memory: {
    date: "2026-11-16", place: "ブルガリア・ソフィア",
    title: "前の日の失敗",
    quotes: ["1人でやっても昨日みたいにめっちゃまずくなっちゃうよ"],
    video: "2EKBYEnv850", at: 2550,
  } },
  "own:recipe:biryani": { kind: "own", act: "ビリヤニの材料をそろえる", lack: "材料がまだそろっていません。スパイスは拾う、玉ねぎは掘る。お米とブルガリアのヨーグルトはソフィアへの旅、鶏肉は旅で持ち帰る。そろえてから、もう一度押してください。" },
  "talk:chef.recipe:biryani.5": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "ビリヤニか。わしも昔、店で毎日炊いていた" },
    { who: "chef", text: "どっちがうまく炊けるか、勝負といこう" },
  ] },
  "memory:recipe:biryani.6": { kind: "memory", memory: {
    date: "2026-11-18", place: "ブルガリア・ソフィア",
    title: "元シェフのいる台所で",
    quotes: ["シェフ対決しようか?さすがに負けられへんな"],
    video: "sOvaH0tBzSg", at: 180,
  } },
  "tap:recipe:biryani.7": { kind: "tap", act: "鶏肉をヨーグルトとスパイスに漬ける", label: "漬ける", taps: 4 },
  "wait:recipe:biryani.8": { kind: "wait", act: "一晩漬ける", label: "漬ける", ready: "そろそろ、味がしみたころです。" },
  "tap:recipe:biryani.9": { kind: "tap", act: "コンロで炊く", label: "炊く", taps: 3 },
  "talk:chef.recipe:biryani.10": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "……米が立ってる。これは、店で出せる" },
  ] },
  "memory:recipe:biryani.11": { kind: "memory", memory: {
    date: "2026-11-18", place: "ブルガリア・ソフィア",
    title: "リベンジの炊き上がり",
    quotes: ["お店の味や", "米の硬さ完璧"],
    video: "sOvaH0tBzSg", at: 6270, photo: "/game/story/memory-recipe-biryani-11.webp",
    links: [{ label: "料理のページ「ビリヤニ」", href: "/kitchen/biryani" }],
  } },
  "reward:recipe:biryani": { kind: "reward", act: "ビリヤニのレシピを受け取る", recipe: "ビリヤニ" },
  /* recipe:chicken-couscous（チキンクスクス） */
  "talk:fred.recipe:chicken-couscous.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "クスクスは、雨で買い出しに行けなかった日に、品目だけ決めた料理なんだ" },
  ] },
  "memory:recipe:chicken-couscous.2": { kind: "memory", memory: {
    date: "2026-11-26", place: "ルーマニア・ブカレスト",
    title: "雨の日の作戦会議",
    quotes: ["もう買い物行く時間ないからさ。品もんだけ決めようよ"],
    video: "oMPiUcccEJs", at: 6750,
  } },
  "own:recipe:chicken-couscous": { kind: "own", act: "チキンクスクスの材料をそろえる", lack: "材料がまだそろっていません。小麦・パプリカ・トマト・スパイスは拾う、にんじんは掘る、オリーブは揺する。鶏肉は旅で持ち帰る。そろえてから、もう一度押してください。" },
  "talk:chef.recipe:chicken-couscous.6": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "クミンは、先に油で炒めて香りを移すんだ" },
  ] },
  "tap:recipe:chicken-couscous.7": { kind: "tap", act: "コンロでスープを煮込む", label: "煮込む", taps: 3 },
  "wait:recipe:chicken-couscous.8": { kind: "wait", act: "クスクスを蒸らす", label: "蒸らす", ready: "そろそろ、蒸らし終わったころです。" },
  "tap:recipe:chicken-couscous.9": { kind: "tap", act: "ふたを開ける", label: "ふたを開ける", taps: 1 },
  "memory:recipe:chicken-couscous.10": { kind: "memory", memory: {
    date: "2026-11-27", place: "ルーマニア・ブカレスト",
    title: "ふたを開けたら",
    quotes: ["大失敗じゃね?"],
    video: "9znUNPkikBQ", at: 6570, photo: "/game/story/memory-recipe-chicken-couscous-10.webp",
  } },
  "tap:recipe:chicken-couscous.11": { kind: "tap", act: "スープと一緒に食べる", label: "食べる", taps: 1 },
  "memory:recipe:chicken-couscous.12": { kind: "memory", memory: {
    date: "2026-11-27", place: "ルーマニア・ブカレスト",
    title: "スープと一緒に",
    quotes: ["お店の味はめちゃくちゃうまい"],
    video: "9znUNPkikBQ", at: 7560, photo: "/game/story/memory-recipe-chicken-couscous-12.webp",
    links: [{ label: "料理のページ「チキンクスクス」", href: "/kitchen/chicken-couscous" }],
  } },
  "reward:recipe:chicken-couscous": { kind: "reward", act: "チキンクスクスのレシピを受け取る", recipe: "チキンクスクス" },
  /* recipe:chicken-sukiyaki（鶏肉のすき焼き） */
  "talk:fred.recipe:chicken-sukiyaki.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "すき焼きは、ぼくとあやとの料理なんだ" },
    { who: "fred", text: "ブカレストのクリスマスマーケットで、ぼくが日本語で話しかけたのが始まり" },
  ] },
  "memory:recipe:chicken-sukiyaki.2": { kind: "memory", memory: {
    date: "2026-11-29", place: "ルーマニア・ブカレスト",
    title: "クリスマスマーケットで",
    quotes: ["なんかルーマニアのお兄さんが話しかけてくれました"],
    video: "AaHIlPiYMdI", at: 7140, photo: "/game/story/memory-recipe-chicken-sukiyaki-2.webp",
  } },
  "own:recipe:chicken-sukiyaki": { kind: "own", act: "鶏肉のすき焼きの材料をそろえる", lack: "材料がまだそろっていません。玉ねぎは掘る。鶏肉・お米は旅、ルーマニアのはちみつはブカレストへの旅で持ち帰る。そろえてから、もう一度押してください。" },
  "talk:fred.recipe:chicken-sukiyaki.5": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "ぼく、砂糖が苦手なんだ。だから甘みは蜂蜜にしてもらった" },
    { who: "fred", text: "あやとも、すき焼きを作るのは初めてだったんだよ" },
  ] },
  "memory:recipe:chicken-sukiyaki.6": { kind: "memory", memory: {
    date: "2026-12-02", place: "ルーマニア・ブカレスト",
    title: "フレッドの家の台所で",
    quotes: ["正直言って、あの、すき焼き作ったことないんです"],
    video: "sM7InNg3vA0", at: 180,
  } },
  "talk:fred.recipe:chicken-sukiyaki.8": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "さあ、一緒に作ろう。蜂蜜は、合図が来たら足してね" },
  ] },
  "tap:recipe:chicken-sukiyaki.9": { kind: "tap", act: "コンロで煮る", label: "蜂蜜を足す", taps: 3 },
  "talk:fred.recipe:chicken-sukiyaki.10": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "ありがとう。いただきます" },
    { who: "fred", text: "……感動してる。甘いのとしょっぱいのが、同時にくるね" },
  ] },
  "memory:recipe:chicken-sukiyaki.11": { kind: "memory", memory: {
    date: "2026-12-02", place: "ルーマニア・ブカレスト",
    title: "ひと口目",
    quotes: ["はっきり言って、正直言ってめっちゃ美味しいです"],
    video: "sM7InNg3vA0", at: 6750, photo: "/game/story/memory-recipe-chicken-sukiyaki-11.webp",
    links: [{ label: "料理のページ「鶏肉のすき焼き」", href: "/kitchen/chicken-sukiyaki" }],
  } },
  "reward:recipe:chicken-sukiyaki": { kind: "reward", act: "鶏肉のすき焼きのレシピを受け取る", recipe: "鶏肉のすき焼き" },
  /* recipe:chicken-curry（チキンカレー） */
  "talk:fred.recipe:chicken-curry.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "日本の料理でいちばん好きなのは、カレーなんだ" },
    { who: "fred", text: "すき焼きの次の日、あやとにそう言ったら、張り切ってくれてね" },
  ] },
  "memory:recipe:chicken-curry.2": { kind: "memory", memory: {
    date: "2026-12-02", place: "ルーマニア・ブカレスト",
    title: "いちばん好きな日本の料理",
    quotes: ["あ、じゃあ一番張り切れるやん"],
    video: "sM7InNg3vA0", at: 7170,
  } },
  "memory:recipe:chicken-curry.4": { kind: "memory", memory: {
    date: "2026-12-01", place: "ルーマニア・ブカレスト",
    title: "買い出しの日",
    quotes: ["カレーやったらみんな作ったことあるよね。カレー作った人手あげて"],
    video: "MozFyJWAoBs", at: 4950,
  } },
  "own:recipe:chicken-curry": { kind: "own", act: "チキンカレーの材料をそろえる", lack: "材料がまだそろっていません。スパイスは拾う、にんじんは掘る。鶏肉・お米・ルーマニアのはちみつは旅で持ち帰る。そろえてから、もう一度押してください。" },
  "talk:fred.recipe:chicken-curry.7": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "隠し味は蜂蜜。合図が来たら入れてね" },
  ] },
  "tap:recipe:chicken-curry.8": { kind: "tap", act: "コンロでカレーを煮る", label: "蜂蜜を足す", taps: 3 },
  "talk:fred.recipe:chicken-curry.9": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "ありがとう。いただきます" },
  ] },
  "reward:recipe:chicken-curry": { kind: "reward", act: "チキンカレーのレシピを受け取る", recipe: "チキンカレー" },
  /* recipe:okonomiyaki（ジョージア風お好み焼き） */
  "talk:fred.recipe:okonomiyaki.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "お好み焼きの話なら、乗り場のタカシおじさんに聞いてごらん" },
  ] },
  "talk:takashi.recipe:okonomiyaki.3": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、お好み焼きか。あやとはジョージアで作ったんだってな" },
    { who: "takashi", text: "日本の店には頼らず、ソースから手作りしたそうだ" },
  ] },
  "own:recipe:okonomiyaki": { kind: "own", act: "ジョージア風お好み焼きの材料をそろえる", lack: "材料がまだそろっていません。小麦は拾う。サルマーレのキャベツはティミショアラへの旅で持ち帰る。そろえてから、もう一度押してください。" },
  "tap:recipe:okonomiyaki.5": { kind: "tap", act: "宿の台所でソースを混ぜる", label: "混ぜる", taps: 6 },
  "memory:recipe:okonomiyaki.6": { kind: "memory", memory: {
    date: "2026-06-11", place: "ジョージア",
    title: "前の日のソース作り",
    quotes: ["すごい甘みと酸っぱさが今匠の手によりまとまり始めました"],
    video: "SuG4RSzvQ0U", at: 4950,
  } },
  "wait:recipe:okonomiyaki.7": { kind: "wait", act: "ソースをねかせる", label: "ねかせる", ready: "そろそろ、ソースがなじんだころです。" },
  "tap:recipe:okonomiyaki.8": { kind: "tap", act: "キャベツを刻む", label: "刻む", taps: 8 },
  "memory:recipe:okonomiyaki.9": { kind: "memory", memory: {
    date: "2026-06-12", place: "ジョージア・トビリシ",
    title: "初めてのキャベツ切り",
    quotes: ["僕キャベツの切り方知らんのよな"],
    video: "7msFTwtmLrE", at: 4560,
  } },
  "tap:recipe:okonomiyaki.10": { kind: "tap", act: "コンロで焼く", label: "返す", taps: 3 },
  "talk:takashi.recipe:okonomiyaki.11": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "ありがとう、タカシ。いただくよ" },
  ] },
  "memory:recipe:okonomiyaki.12": { kind: "memory", memory: {
    date: "2026-06-12", place: "ジョージア・トビリシ",
    title: "焼き上がりの一口",
    quotes: ["想像以上にお好み焼き"],
    video: "7msFTwtmLrE", at: 8850,
    links: [{ label: "料理のページ「ジョージア風お好み焼き」", href: "/kitchen/okonomiyaki" }],
  } },
  "reward:recipe:okonomiyaki": { kind: "reward", act: "ジョージア風お好み焼きのレシピを受け取る", recipe: "ジョージア風お好み焼き" },
  /* recipe:acqua-pazza（アクアパッツァ） */
  "talk:fred.recipe:acqua-pazza.1": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "魚の料理だよ。大きな川の魚のことなら、乗り場のタカシおじさんが詳しい" },
  ] },
  "talk:takashi.recipe:acqua-pazza.3": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、ベオグラードの川は大きいからな。魚がよくとれるんだ" },
  ] },
  "own:recipe:acqua-pazza": { kind: "own", act: "アクアパッツァの材料をそろえる", lack: "材料がまだそろっていません。トマトは拾う、オリーブは揺する。ドナウの川魚はベオグラードへの旅で持ち帰る。そろえてから、もう一度押してください。" },
  "memory:recipe:acqua-pazza.5": { kind: "memory", memory: {
    date: "2026-08-06", place: "ジョージア・カズベキ",
    title: "山の町の店で、魚を選ぶ",
    quotes: ["どれが1番合うの?"],
    video: "jwh1FeaQwzE", at: 1800,
  } },
  "talk:chef.recipe:acqua-pazza.7": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "魚をさばくのは初めてか。骨に沿って、包丁をすべらせるんだ" },
  ] },
  "tap:recipe:acqua-pazza.8": { kind: "tap", act: "魚をさばく", label: "さばく", taps: 6 },
  "memory:recipe:acqua-pazza.9": { kind: "memory", memory: {
    date: "2026-08-07", place: "ジョージア・カズベキ",
    title: "初めてさばく魚",
    quotes: ["ほぼほぼ骨じゃね、これ"],
    video: "dkmw3DHDMX4", at: 720,
  } },
  "tap:recipe:acqua-pazza.10": { kind: "tap", act: "コンロで煮る", label: "魚を返す", taps: 3 },
  "talk:chef.recipe:acqua-pazza.11": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "身は崩れたが、汁がうまい。魚の料理は、これでいいんだ" },
  ] },
  "memory:recipe:acqua-pazza.12": { kind: "memory", memory: {
    date: "2026-08-07", place: "ジョージア・カズベキ",
    title: "味見",
    quotes: ["化け物みたいにうまい"],
    video: "dkmw3DHDMX4", at: 3690,
    links: [{ label: "料理のページ「アクアパッツァ」", href: "/kitchen/acqua-pazza" }],
  } },
  "reward:recipe:acqua-pazza": { kind: "reward", act: "アクアパッツァのレシピを受け取る", recipe: "アクアパッツァ" },

  /* ── 旅の物語（表4-4） ── */
  /* trip:skopje（スコピエ） */
  "talk:takashi.trip:skopje.1": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、スコピエはいいぞ。わしとあやとが、もう一度会った街だ" },
    { who: "takashi", text: "あやとはティラナからバスで7時間かかって、夕方に着いたそうだ" },
  ] },
  "memory:trip:skopje.2": { kind: "memory", memory: {
    date: "2026-10-12", place: "北マケドニア・スコピエ",
    title: "バスで7時間、着いた街",
    quotes: ["なんかいい街です。平和です"],
    video: "NY9pzYrA-5o", at: 900, photo: "/game/story/memory-trip-skopje-2.webp",
    links: [{ label: "街の案内「スコピエ」", href: "/travel/north-macedonia/skopje" }],
  } },
  "reward:trip:skopje": { kind: "reward", act: "スコピエの行き先を受け取る", recipe: "スコピエ" },
  /* trip:sofia（ソフィア） */
  "talk:takashi.trip:sofia.1": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、次はソフィアだ。ブルガリアの首都だよ" },
    { who: "takashi", text: "あやとは朝7時のバスで、スコピエから向かったんだと" },
  ] },
  "memory:trip:sofia.2": { kind: "memory", memory: {
    date: "2026-11-12", place: "北マケドニア・スコピエ → ブルガリア・ソフィア",
    title: "ソフィア行きのバスで",
    quotes: ["次はブルガリアのソフィアです"],
    video: "4izd3enURM8", at: 2010,
    links: [{ label: "街の案内「ソフィア」", href: "/travel/bulgaria/sofia" }],
  } },
  "reward:trip:sofia": { kind: "reward", act: "ソフィアの行き先を受け取る", recipe: "ソフィア" },
  /* trip:bucharest（ブカレスト） */
  "talk:takashi.trip:bucharest.1": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、ブカレストは大きいぞ。人は200万人を超える" },
    { who: "takashi", text: "あやとはブルガリアから長いバスに揺られて、夜に着いたそうだ" },
  ] },
  "memory:trip:bucharest.2": { kind: "memory", memory: {
    date: "2026-11-22", place: "ルーマニア・ブカレスト",
    title: "着いた夜の第一印象",
    quotes: ["この街でかい。めちゃくちゃでかい。めっちゃ都会"],
    video: "ir-qwKKlr2k", at: 330,
    links: [{ label: "街の案内「ブカレスト」", href: "/travel/romania/bucharest" }],
  } },
  "reward:trip:bucharest": { kind: "reward", act: "ブカレストの行き先を受け取る", recipe: "ブカレスト" },
  /* trip:timisoara（ティミショアラ） */
  "talk:takashi.trip:timisoara.1": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、ティミショアラは乗り換えの街だ" },
    { who: "takashi", text: "あやとは誕生日の朝、次のバスまでの4時間で街を歩いたんだ" },
  ] },
  "memory:trip:timisoara.2": { kind: "memory", memory: {
    date: "2026-12-06", place: "ルーマニア・ティミショアラ",
    title: "乗り換えの朝、クリスマスマーケットの電飾",
    quotes: ["かわいらしい街なんかちょっとドイツっぽい感じがするね"],
    video: "j1xXGb6KfDc", at: 1260, photo: "/game/story/memory-trip-timisoara-2.webp",
    links: [{ label: "街の案内「ティミショアラ」", href: "/travel/romania/timisoara" }],
  } },
  "reward:trip:timisoara": { kind: "reward", act: "ティミショアラの行き先を受け取る", recipe: "ティミショアラ" },
  /* trip:belgrade（ベオグラード） */
  "talk:takashi.trip:belgrade.1": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、ベオグラードはセルビアの首都だ" },
    { who: "takashi", text: "あやとが着いた日は、道という道が凍っていたそうだ。足もとに気をつけてな" },
  ] },
  "memory:trip:belgrade.2": { kind: "memory", memory: {
    date: "2026-12-07", place: "セルビア・ベオグラード",
    title: "凍った街に着いた日",
    quotes: ["もう全ての道路が凍結してて"],
    video: "L0B8yAUmF04", at: 180,
    links: [{ label: "街の案内「ベオグラード」", href: "/travel/serbia/belgrade" }],
  } },
  "reward:trip:belgrade": { kind: "reward", act: "ベオグラードの行き先を受け取る", recipe: "ベオグラード" },

  /* ── ペットの物語（表4-5） ── */
  /* pet:pipo-castle（城主のピポ） */
  "talk:bird.pet:pipo-castle.1": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "この子はピポ。あやとの配信の、貯金箱にいる猫なんだ" },
    { who: "bird", text: "11月は、ルーマニアのドラキュラ城の城主の姿だったんだよ" },
  ] },
  "memory:pet:pipo-castle.2": { kind: "memory", memory: {
    date: "2026-11-02", place: "北マケドニア・スコピエ",
    title: "11月の貯金箱、はじめてのお披露目",
    quotes: ["ルーマニアのドラキュラ城をテーマにして"],
    video: "nRsDFgZmBqQ", at: 3870,
  } },
  "reward:pet:pipo-castle": { kind: "reward", act: "城主のピポを連れて帰る", recipe: "城主のピポ" },
  /* pet:kuro（まじょのクロ） */
  "talk:bird.pet:kuro.1": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "この子はクロ。ハロウィンの配信で、魔女の仮装のあやとと一緒にいた黒猫だよ" },
  ] },
  "memory:pet:kuro.2": { kind: "memory", memory: {
    date: "2026-10-25", place: "北マケドニア・スコピエ",
    title: "ハロウィンの演出、魔女の仮装",
    quotes: ["今のは魔女の仮装です"],
    video: "KNgGbR0zdIc", at: 5550,
  } },
  "reward:pet:kuro": { kind: "reward", act: "まじょのクロを連れて帰る", recipe: "まじょのクロ" },
  /* pet:kuro-bell（すずのクロ） */
  "talk:bird.pet:kuro-bell.1": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "この子もクロ。ハロウィンの貯金箱で、お菓子のバケツのまわりを歩き回っていたんだ" },
    { who: "bird", text: "応援が集まるほど、バケツからお菓子があふれていったんだって" },
  ] },
  "memory:pet:kuro-bell.2": { kind: "memory", memory: {
    date: "2026-10-24", place: "北マケドニア・スコピエ → マトカ渓谷",
    title: "お菓子があふれるハロウィンの貯金箱",
    quotes: ["猫ちゃんちょろちょろして可愛いでしょ"],
    video: "eHBAnQF56-E", at: 930,
  } },
  "reward:pet:kuro-bell": { kind: "reward", act: "すずのクロを連れて帰る", recipe: "すずのクロ" },
  /* pet:pipo-xmas（サンタのピポ） */
  "talk:bird.pet:pipo-xmas.1": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "サンタの姿のピポだ。12月の貯金箱から来たんだよ" },
    { who: "bird", text: "あやとはブカレストで、できたばかりの貯金箱を見せてくれたんだ" },
  ] },
  "memory:pet:pipo-xmas.2": { kind: "memory", memory: {
    date: "2026-12-02", place: "ルーマニア・ブカレスト",
    title: "12月の貯金箱",
    quotes: ["12月貯金箱作りました。可愛いでしょ"],
    video: "sM7InNg3vA0", at: 570,
  } },
  "reward:pet:pipo-xmas": { kind: "reward", act: "サンタのピポを連れて帰る", recipe: "サンタのピポ" },

  /* ── 名所の物語（表4-6。布を外すのは手順に数えないので、番号は 2 から） ── */
  /* landmark:white-stairs（ピラミッドの白い大階段） */
  "talk:bird.landmark:white-stairs.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ティラナのピラミッドだよ。あやとは白い大階段をてっぺんまで登って、夕日を待ったんだ" },
  ] },
  "memory:landmark:white-stairs.3": { kind: "memory", memory: {
    date: "2026-10-03", place: "アルバニア・ティラナ",
    title: "てっぺんで夕日を待つ",
    quotes: ["なんかこれが今ベストな綺麗さな気もする"],
    video: "hK0SwIeAxg0", at: 11820, photo: "/game/story/memory-landmark-white-stairs-3.webp",
    links: [{ label: "旅の記事", href: "/travel/albania/tirana/walk" }],
  } },
  "reward:landmark:white-stairs": { kind: "reward", act: "ピラミッドの白い大階段を撮れるようにする", recipe: "ピラミッドの白い大階段" },
  /* landmark:river-galleon（川に浮かぶ木の帆船） */
  "talk:bird.landmark:river-galleon.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "スコピエの川には、木の帆船が浮かんでいるんだ。あやとは着いた日に見つけたんだって" },
  ] },
  "memory:landmark:river-galleon.3": { kind: "memory", memory: {
    date: "2026-10-12", place: "北マケドニア・スコピエ",
    title: "川に浮かぶ木の帆船",
    quotes: ["かっこいい船あるやん"],
    video: "NY9pzYrA-5o", at: 2910, photo: "/game/story/memory-landmark-river-galleon-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje" }],
  } },
  "reward:landmark:river-galleon": { kind: "reward", act: "川に浮かぶ木の帆船を撮れるようにする", recipe: "川に浮かぶ木の帆船" },
  /* landmark:queue-diner（行列の食堂） */
  "talk:bird.landmark:queue-diner.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "スコピエの旧市街の、いつも行列のできる食堂だよ。あやとも並んで入ったんだ" },
  ] },
  "memory:landmark:queue-diner.3": { kind: "memory", memory: {
    date: "2026-10-14", place: "北マケドニア・スコピエ",
    title: "行列の食堂に並ぶ",
    quotes: ["噂のコスモスにやってきました。でもめっちゃ並んでるね"],
    video: "UQdkUSro9Ck", at: 3390, photo: "/game/story/memory-landmark-queue-diner-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/kosmos" }],
  } },
  "reward:landmark:queue-diner": { kind: "reward", act: "行列の食堂を撮れるようにする", recipe: "行列の食堂" },
  /* landmark:statue-bridge（銅像の橋） */
  "talk:bird.landmark:statue-bridge.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "スコピエの川のまわりは、銅像だらけなんだ。橋の欄干にも、ずらりと並んでいるよ" },
  ] },
  "memory:landmark:statue-bridge.3": { kind: "memory", memory: {
    date: "2026-10-15", place: "北マケドニア・スコピエ",
    title: "銅像だらけの広場",
    quotes: ["今まで見た広場の中でいっちゃん銅像多い"],
    video: "CKJvprUMOgA", at: 1320, photo: "/game/story/memory-landmark-statue-bridge-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/square" }],
  } },
  "reward:landmark:statue-bridge": { kind: "reward", act: "銅像の橋を撮れるようにする", recipe: "銅像の橋" },
  /* landmark:city-arch（凱旋門） */
  "talk:bird.landmark:city-arch.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "スコピエの広場の、白い石の大きな門だよ。ちょうど紅葉の季節だったんだって" },
  ] },
  "memory:landmark:city-arch.3": { kind: "memory", memory: {
    date: "2026-10-17", place: "北マケドニア・スコピエ",
    title: "白い石の門と紅葉",
    quotes: ["このマジこの広場綺麗やな"],
    video: "hk39U7ZEKCQ", at: 4890, photo: "/game/story/memory-landmark-city-arch-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/square" }],
  } },
  "reward:landmark:city-arch": { kind: "reward", act: "凱旋門を撮れるようにする", recipe: "凱旋門" },
  /* landmark:hill-fortress（丘の砦） */
  "talk:bird.landmark:hill-fortress.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "スコピエの丘の上の砦だよ。あやとは城壁をぐるっと一周歩いたんだ" },
  ] },
  "memory:landmark:hill-fortress.3": { kind: "memory", memory: {
    date: "2026-10-18", place: "北マケドニア・スコピエ",
    title: "城塞の頂上から",
    quotes: ["すごい景色だね"],
    video: "TDArug_te90", at: 2400, photo: "/game/story/memory-landmark-hill-fortress-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/kale" }],
  } },
  "reward:landmark:hill-fortress": { kind: "reward", act: "丘の砦を撮れるようにする", recipe: "丘の砦" },
  /* landmark:canyon-boathouse（渓谷の船着き場） */
  "talk:bird.landmark:canyon-boathouse.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "マトカ渓谷の船着き場だよ。岩山と紅葉に囲まれて、緑の水がたまっているんだ" },
  ] },
  "memory:landmark:canyon-boathouse.3": { kind: "memory", memory: {
    date: "2026-10-24", place: "北マケドニア・マトカ渓谷",
    title: "ダムの上から見た渓谷",
    quotes: ["これがダムになっててやばい"],
    video: "eHBAnQF56-E", at: 9210, photo: "/game/story/memory-landmark-canyon-boathouse-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/matka" }],
  } },
  "reward:landmark:canyon-boathouse": { kind: "reward", act: "渓谷の船着き場を撮れるようにする", recipe: "渓谷の船着き場" },
  /* landmark:terrace-cafe（並木のテラスカフェ） */
  "talk:bird.landmark:terrace-cafe.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "スコピエの紅葉の並木道にある、テラスのカフェだよ" },
  ] },
  "memory:landmark:terrace-cafe.3": { kind: "memory", memory: {
    date: "2026-10-27", place: "北マケドニア・スコピエ",
    title: "並木道のおしゃれ地区",
    quotes: ["おしゃれ地区に着きました"],
    video: "_XzkJJIvpOE", at: 2490, photo: "/game/story/memory-landmark-terrace-cafe-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/debar-maalo" }],
  } },
  "reward:landmark:terrace-cafe": { kind: "reward", act: "並木のテラスカフェを撮れるようにする", recipe: "並木のテラスカフェ" },
  /* landmark:honey-fair（はちみつ祭りの屋台） */
  "talk:bird.landmark:honey-fair.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "スコピエの広場に、はちみつだけの屋台がずらりと並んだお祭りがあったんだ" },
  ] },
  "memory:landmark:honey-fair.3": { kind: "memory", memory: {
    date: "2026-11-06", place: "北マケドニア・スコピエ",
    title: "はちみつ祭り",
    quotes: ["なんかお祭りやってるよ"],
    video: "O2rMcC78ADg", at: 4200,
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje" }],
  } },
  "reward:landmark:honey-fair": { kind: "reward", act: "はちみつ祭りの屋台を撮れるようにする", recipe: "はちみつ祭りの屋台" },
  /* landmark:spice-market（スパイスとオリーブの大市場） */
  "talk:bird.landmark:spice-market.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "スコピエの大きな市場だよ。オリーブとスパイスが山のように積まれていたんだって" },
  ] },
  "memory:landmark:spice-market.3": { kind: "memory", memory: {
    date: "2026-11-07", place: "北マケドニア・スコピエ",
    title: "土曜の大市場",
    quotes: ["マーケットすごいことになってるよ"],
    video: "XcZ21zrUY3g", at: 2610, photo: "/game/story/memory-landmark-spice-market-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje" }],
  } },
  "reward:landmark:spice-market": { kind: "reward", act: "スパイスとオリーブの大市場を撮れるようにする", recipe: "スパイスとオリーブの大市場" },
  /* landmark:mountain-cookie-stand（山の中腹のクッキー屋台） */
  "talk:bird.landmark:mountain-cookie-stand.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ヴォドノ山の中腹にある屋台だよ。あやとは山を登る途中で、ここでひと休みしたんだ" },
  ] },
  "memory:landmark:mountain-cookie-stand.3": { kind: "memory", memory: {
    date: "2026-11-08", place: "北マケドニア・スコピエ（ヴォドノ山）",
    title: "山の中腹で、ひと休み",
    quotes: ["山ん中のちっちゃいコンビニで休憩楽しいね"],
    video: "qAXRe3qQyvo", at: 4980, photo: "/game/story/memory-landmark-mountain-cookie-stand-3.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/vodno" }],
  } },
  "reward:landmark:mountain-cookie-stand": { kind: "reward", act: "山の中腹のクッキー屋台を撮れるようにする", recipe: "山の中腹のクッキー屋台" },
  /* landmark:yogurt-shop（ヨーグルトの店） */
  "talk:bird.landmark:yogurt-shop.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ソフィアのヨーグルトの店だよ。飲むヨーグルトが何種類も並んでいたんだって" },
  ] },
  "memory:landmark:yogurt-shop.3": { kind: "memory", memory: {
    date: "2026-11-13", place: "ブルガリア・ソフィア",
    title: "飲むヨーグルトの店",
    quotes: ["めっちゃいっぱいヨーグルトあるよ"],
    video: "jnKVIXn4qQs", at: 5370, photo: "/game/story/memory-landmark-yogurt-shop-3.webp",
    links: [{ label: "旅の記事", href: "/travel/bulgaria/sofia/yogurt" }],
  } },
  "reward:landmark:yogurt-shop": { kind: "reward", act: "ヨーグルトの店を撮れるようにする", recipe: "ヨーグルトの店" },
  /* landmark:xmas-market-theatre（劇場前のクリスマスマーケット） */
  "talk:bird.landmark:xmas-market-theatre.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ソフィアの劇場の前に立った、クリスマスマーケットだよ。あやとがはじめて歩いたマーケットなんだ" },
  ] },
  "memory:landmark:xmas-market-theatre.3": { kind: "memory", memory: {
    date: "2026-11-14", place: "ブルガリア・ソフィア",
    title: "劇場前のクリスマスマーケット",
    quotes: ["多分着きました。クリスマスマーケット"],
    video: "zDHHuafmP1A", at: 9390, photo: "/game/story/memory-landmark-xmas-market-theatre-3.webp",
    links: [{ label: "旅の記事", href: "/travel/bulgaria/sofia/xmas" }],
  } },
  "reward:landmark:xmas-market-theatre": { kind: "reward", act: "劇場前のクリスマスマーケットを撮れるようにする", recipe: "劇場前のクリスマスマーケット" },
  /* landmark:mineral-baths（黄色い湯の館） */
  "talk:bird.landmark:mineral-baths.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ソフィアの街の下には、温泉がわいているんだ。あやとは、建物の外の蛇口から出るお湯を見つけたんだって" },
  ] },
  "memory:landmark:mineral-baths.3": { kind: "memory", memory: {
    date: "2026-11-16", place: "ブルガリア・ソフィア",
    title: "街の下にわく温泉",
    quotes: ["あったかいよ。めっちゃめっちゃあったかい"],
    video: "2EKBYEnv850", at: 1110, photo: "/game/story/memory-landmark-mineral-baths-3.webp",
    links: [{ label: "旅の記事", href: "/travel/bulgaria/sofia/hotspring" }],
  } },
  "reward:landmark:mineral-baths": { kind: "reward", act: "黄色い湯の館を撮れるようにする", recipe: "黄色い湯の館" },
  /* landmark:column-theatre（柱の劇場） */
  "talk:bird.landmark:column-theatre.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ソフィアの国立劇場だよ。赤い壁と白い柱が目印なんだ" },
  ] },
  "memory:landmark:column-theatre.3": { kind: "memory", memory: {
    date: "2026-11-17", place: "ブルガリア・ソフィア",
    title: "赤い壁と白い柱の劇場",
    quotes: ["この劇場めっちゃかっこよくね"],
    video: "aGOz5otlEs8", at: 870, photo: "/game/story/memory-landmark-column-theatre-3.webp",
    links: [{ label: "旅の記事", href: "/travel/bulgaria/sofia" }],
  } },
  "reward:landmark:column-theatre": { kind: "reward", act: "柱の劇場を撮れるようにする", recipe: "柱の劇場" },
  /* landmark:xmas-market-big（スケート場のクリスマスマーケット） */
  "talk:bird.landmark:xmas-market-big.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ソフィアでいちばん大きなクリスマスマーケットだよ。スケート場の向こうに、大きなツリーが立っていたんだ" },
  ] },
  "memory:landmark:xmas-market-big.3": { kind: "memory", memory: {
    date: "2026-11-20", place: "ブルガリア・ソフィア",
    title: "スケート場越しのツリー",
    quotes: ["すごいもんが見えてきてるやんか"],
    video: "tr_YBmyLGUc", at: 5070, photo: "/game/story/memory-landmark-xmas-market-big-3.webp",
    links: [{ label: "旅の記事", href: "/travel/bulgaria/sofia/xmas-hotwine" }],
  } },
  "reward:landmark:xmas-market-big": { kind: "reward", act: "スケート場のクリスマスマーケットを撮れるようにする", recipe: "スケート場のクリスマスマーケット" },
  /* landmark:oldtown-terrace（旧市街の冬のテラス食堂） */
  "talk:bird.landmark:oldtown-terrace.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ブカレストの旧市街の食堂は、冬でも外で食べられるように、テラス席を囲っているんだ" },
  ] },
  "memory:landmark:oldtown-terrace.3": { kind: "memory", memory: {
    date: "2026-11-23", place: "ルーマニア・ブカレスト",
    title: "囲いのあるテラス席",
    quotes: ["冬でもあの外でご飯食べれる"],
    video: "43BT1vLo_ZA", at: 1890, photo: "/game/story/memory-landmark-oldtown-terrace-3.webp",
    links: [{ label: "旅の記事", href: "/travel/romania/bucharest" }],
  } },
  "reward:landmark:oldtown-terrace": { kind: "reward", act: "旧市街の冬のテラス食堂を撮れるようにする", recipe: "旧市街の冬のテラス食堂" },
  /* landmark:drip-coffee（ドリップコーヒーの店） */
  "talk:bird.landmark:drip-coffee.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ブカレストの小さなドリップコーヒーの店だよ。あやとは風邪の日に、ここであったまったんだ" },
  ] },
  "memory:landmark:drip-coffee.3": { kind: "memory", memory: {
    date: "2026-11-24", place: "ルーマニア・ブカレスト",
    title: "風邪の日のドリップコーヒー",
    quotes: ["いいやんか。いい匂いしてるよ"],
    video: "vXYYLJy1Uyc", at: 3840, photo: "/game/story/memory-landmark-drip-coffee-3.webp",
    links: [{ label: "旅の記事", href: "/travel/romania/bucharest" }],
  } },
  "reward:landmark:drip-coffee": { kind: "reward", act: "ドリップコーヒーの店を撮れるようにする", recipe: "ドリップコーヒーの店" },
  /* landmark:light-bookstore（光の本屋） */
  "talk:bird.landmark:light-bookstore.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ブカレストの、光があふれる本屋だよ。あやとはここで1時間ほど過ごしたんだって" },
  ] },
  "memory:landmark:light-bookstore.3": { kind: "memory", memory: {
    date: "2026-11-25", place: "ルーマニア・ブカレスト",
    title: "光の本屋",
    quotes: ["あ、これやん。本屋さんあったよ"],
    video: "YLda-SgcF6k", at: 2100, photo: "/game/story/memory-landmark-light-bookstore-3.webp",
    links: [{ label: "旅の記事", href: "/travel/romania/bucharest" }],
  } },
  "reward:landmark:light-bookstore": { kind: "reward", act: "光の本屋を撮れるようにする", recipe: "光の本屋" },
  /* landmark:ferris-wheel（観覧車） */
  "talk:bird.landmark:ferris-wheel.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "国民の館の前のクリスマスマーケットの観覧車だよ。フレッドと出会った夜に、あやとが乗ったんだ" },
  ] },
  "memory:landmark:ferris-wheel.3": { kind: "memory", memory: {
    date: "2026-11-29", place: "ルーマニア・ブカレスト",
    title: "観覧車に乗る",
    quotes: ["今から登っていきますね"],
    video: "AaHIlPiYMdI", at: 8610, photo: "/game/story/memory-landmark-ferris-wheel-3.webp",
    links: [{ label: "旅の記事", href: "/travel/romania/bucharest/nightlife" }],
  } },
  "reward:landmark:ferris-wheel": { kind: "reward", act: "観覧車を撮れるようにする", recipe: "観覧車" },
  /* landmark:space-capsule（宇宙カプセルの博物館） */
  "talk:bird.landmark:space-capsule.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ブカレストの博物館にある、宇宙船のカプセルだよ。ルーマニアの人も宇宙へ行ったんだって" },
  ] },
  "memory:landmark:space-capsule.3": { kind: "memory", memory: {
    date: "2026-12-01", place: "ルーマニア・ブカレスト",
    title: "宇宙船のカプセル",
    quotes: ["ドラゴンボールの宇宙移動するやつみたいだね"],
    video: "MozFyJWAoBs", at: 600,
    links: [{ label: "旅の記事", href: "/travel/romania/bucharest" }],
  } },
  "reward:landmark:space-capsule": { kind: "reward", act: "宇宙カプセルの博物館を撮れるようにする", recipe: "宇宙カプセルの博物館" },
  /* landmark:sarmale-diner（サルマーレの食堂） */
  "talk:bird.landmark:sarmale-diner.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ブカレストの、サルマーレの食堂だよ。チャンネル登録2000人のお祝いに、あやとが食べに来たんだ" },
  ] },
  "memory:landmark:sarmale-diner.3": { kind: "memory", memory: {
    date: "2026-12-04", place: "ルーマニア・ブカレスト",
    title: "登録2000人のお祝いの店",
    quotes: ["これです。ルーマニア料理店"],
    video: "NecEObN9ZA0", at: 3390, photo: "/game/story/memory-landmark-sarmale-diner-3.webp",
    links: [{ label: "旅の記事", href: "/travel/romania/bucharest" }],
  } },
  "reward:landmark:sarmale-diner": { kind: "reward", act: "サルマーレの食堂を撮れるようにする", recipe: "サルマーレの食堂" },
  /* landmark:cobble-street（石畳の飲み屋通り） */
  "talk:bird.landmark:cobble-street.2": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "ベオグラードの石畳の坂道だよ。食堂とカフェが並んでいて、クリスマスの飾りもかわいかったんだって" },
  ] },
  "memory:landmark:cobble-street.3": { kind: "memory", memory: {
    date: "2026-12-07", place: "セルビア・ベオグラード",
    title: "石畳の坂道",
    quotes: ["ちょっと石畳みになってるやん"],
    video: "L0B8yAUmF04", at: 1980, photo: "/game/story/memory-landmark-cobble-street-3.webp",
    links: [{ label: "旅の記事", href: "/travel/serbia/belgrade" }],
  } },
  "reward:landmark:cobble-street": { kind: "reward", act: "石畳の飲み屋通りを撮れるようにする", recipe: "石畳の飲み屋通り" },

  /* ── 料理の物語（表4-7） ── */
  /* dish:byrek（ほうれん草のパイ（ビュレク）） */
  "talk:nextlevel.dish:byrek.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "ティラナに着いた日、あやとはパン屋でほうれん草のパイを買って、公園で食べたんだって" },
    { who: "nextlevel", text: "中身はほうれん草じゃなくて、長ねぎみたいな野菜だったらしいよ" },
  ] },
  "memory:dish:byrek.2": { kind: "memory", memory: {
    date: "2026-09-28", place: "アルバニア・ティラナ",
    title: "公園で食べたほうれん草のパイ",
    quotes: ["うまい。見かけ通りの味"],
    video: "zjHZucyfrq8", at: 2700,
    links: [{ label: "街の案内「ティラナ」", href: "/travel/albania/tirana" }],
  } },
  "reward:dish:byrek": { kind: "reward", act: "ほうれん草のパイをティラナの通りに出す", recipe: "ほうれん草のパイ（ビュレク）" },
  /* dish:qofte（ミートボールのスープ） */
  "talk:nextlevel.dish:qofte.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "ティラナの大衆食堂ジェルトレで、あやとはミートボールのスープを頼んだんだ" },
    { who: "nextlevel", text: "スウェーデンに行ってから、ミートボールって言葉にあこがれてたんだって" },
  ] },
  "memory:dish:qofte.2": { kind: "memory", memory: {
    date: "2026-10-07", place: "アルバニア・ティラナ",
    title: "大衆食堂のミートボールのスープ",
    quotes: ["ミートボールっていう言葉にやられてこのスープにしましたね"],
    video: "3zGkoi8FuwM", at: 3870, photo: "/game/story/memory-dish-qofte-2.webp",
    links: [{ label: "旅の記事", href: "/travel/albania/tirana/gjelltore" }],
  } },
  "reward:dish:qofte": { kind: "reward", act: "ミートボールのスープをティラナの通りに出す", recipe: "ミートボールのスープ" },
  /* dish:kebapi（ケバピ（チェバピ）） */
  "talk:nextlevel.dish:kebapi.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "スコピエの食堂コスモスは、行列のできる人気の店なんだ" },
    { who: "nextlevel", text: "あやとはそこで、ケバピ5本と豆の煮込みのセットを頼んだんだよ" },
  ] },
  "memory:dish:kebapi.2": { kind: "memory", memory: {
    date: "2026-10-14", place: "北マケドニア・スコピエ",
    title: "行列の食堂のケバピ",
    quotes: ["あのソーセージみたいな感じで肉汁がわって広がる感じ"],
    video: "UQdkUSro9Ck", at: 4290, photo: "/game/story/memory-dish-kebapi-2.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/kosmos" }],
  } },
  "reward:dish:kebapi": { kind: "reward", act: "ケバピをスコピエの通りに出す", recipe: "ケバピ（チェバピ）" },
  /* dish:tavche（タヴチェ・グラフチェ） */
  "talk:nextlevel.dish:tavche.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "タヴチェ・グラフチェは、北マケドニアの豆の煮込みだよ" },
    { who: "nextlevel", text: "あやとは昔、豆が苦手だったのに、これはクリーミーで甘いって気に入ったんだって" },
  ] },
  "memory:dish:tavche.2": { kind: "memory", memory: {
    date: "2026-10-14", place: "北マケドニア・スコピエ",
    title: "豆の良さが分かった日",
    quotes: ["これ当たり。すごい当たり"],
    video: "UQdkUSro9Ck", at: 4470, photo: "/game/story/memory-dish-tavche-2.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/kosmos" }],
  } },
  "reward:dish:tavche": { kind: "reward", act: "タヴチェ・グラフチェをスコピエの通りに出す", recipe: "タヴチェ・グラフチェ" },
  /* dish:doner（ドネル・ケバブ） */
  "talk:nextlevel.dish:doner.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "スコピエの旧市街で、あやとはチキンのドネルを買って、城塞で夕日を待ちながら食べたんだ" },
    { who: "nextlevel", text: "スパイシーかって聞かれて、イエスって答えたら、激辛になったんだって" },
  ] },
  "memory:dish:doner.2": { kind: "memory", memory: {
    date: "2026-10-18", place: "北マケドニア・スコピエ",
    title: "うっかり激辛のドネル",
    quotes: ["激辛。でもめっちゃうまい"],
    video: "TDArug_te90", at: 10260,
    links: [{ label: "街の案内「スコピエ」", href: "/travel/north-macedonia/skopje" }],
  } },
  "reward:dish:doner": { kind: "reward", act: "ドネル・ケバブをスコピエの通りに出す", recipe: "ドネル・ケバブ" },
  /* dish:bakery（パンパンのパン） */
  "talk:nextlevel.dish:bakery.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "宿が急に閉まって引っ越した日、祝日で店が閉まるなか、パン屋のパンパンは開いてたんだ" },
    { who: "nextlevel", text: "前の日に自分で焼いたパンとそっくりな、レーズン入りのパンを見つけたんだって" },
  ] },
  "memory:dish:bakery.2": { kind: "memory", memory: {
    date: "2026-10-23", place: "北マケドニア・スコピエ",
    title: "自分で焼いたパンとくらべて",
    quotes: ["ちょっとばかし負けてるかもしれん。少しね"],
    video: "vZ2O8pabk1g", at: 10740, photo: "/game/story/memory-dish-bakery-2.webp",
    links: [{ label: "旅の記事", href: "/travel/north-macedonia/skopje/panpan" }],
  } },
  "reward:dish:bakery": { kind: "reward", act: "パンパンのパンをスコピエの通りに出す", recipe: "パンパンのパン" },
  /* dish:leca-chorba（レンズ豆のスープ（チョルバ）） */
  "talk:nextlevel.dish:leca-chorba.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "スコピエの旧市街の裏通りに、口コミがほとんど星5の食堂があったんだ" },
    { who: "nextlevel", text: "あやとはそこで、300円のレンズ豆のスープを食べたんだって" },
  ] },
  "memory:dish:leca-chorba.2": { kind: "memory", memory: {
    date: "2026-11-05", place: "北マケドニア・スコピエ",
    title: "星5ばかりの隠れた食堂",
    quotes: ["あ、こんな味なんや。なるほどね。僕が作ったやつと全然違うわ"],
    video: "rrGvgfbFNIc", at: 3330, photo: "/game/story/memory-dish-leca-chorba-2.webp",
    links: [{ label: "街の案内「スコピエ」", href: "/travel/north-macedonia/skopje" }],
  } },
  "reward:dish:leca-chorba": { kind: "reward", act: "レンズ豆のスープをスコピエの通りに出す", recipe: "レンズ豆のスープ（チョルバ）" },
  /* dish:banitsa（バニツァ） */
  "talk:nextlevel.dish:banitsa.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "バニツァは、ブルガリアのチーズのパイだよ" },
    { who: "nextlevel", text: "あやとはソフィアのパン屋フレバーで、卵とチーズのバニツァを選んだんだ。638円で、物価の高さに驚いてた" },
  ] },
  "memory:dish:banitsa.2": { kind: "memory", memory: {
    date: "2026-11-15", place: "ブルガリア・ソフィア",
    title: "パン屋のバニツァ",
    quotes: ["ゴロゴロチーズが美味しいです。びっくり"],
    video: "hJ6vFAGX3rI", at: 2550, photo: "/game/story/memory-dish-banitsa-2.webp",
    links: [{ label: "旅の記事", href: "/travel/bulgaria/sofia/banitsa" }],
  } },
  "reward:dish:banitsa": { kind: "reward", act: "バニツァをソフィアとブカレストの通りに出す", recipe: "バニツァ" },
  /* dish:musaka（ムサカ） */
  "talk:nextlevel.dish:musaka.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "ソフィアの女性市場の食堂は、料理を100gずつ量って売ってくれるんだ" },
    { who: "nextlevel", text: "あやとはそこで、念願のムサカにありつけたんだって。肉じゃがのオムレツみたいだったらしいよ" },
  ] },
  "memory:dish:musaka.2": { kind: "memory", memory: {
    date: "2026-11-17", place: "ブルガリア・ソフィア",
    title: "念願のムサカ",
    quotes: ["多分これ作れるよ。これ多分ね、家でも作れると思う"],
    video: "aGOz5otlEs8", at: 6570, photo: "/game/story/memory-dish-musaka-2.webp",
    links: [{ label: "街の案内「ソフィア」", href: "/travel/bulgaria/sofia" }],
  } },
  "reward:dish:musaka": { kind: "reward", act: "ムサカをソフィアとブカレストの通りに出す", recipe: "ムサカ" },
  /* dish:mekitsa（メキツァ（揚げパン）） */
  "talk:nextlevel.dish:mekitsa.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "メキツァは、ブルガリアの揚げパンだよ" },
    { who: "nextlevel", text: "あやとは蜂蜜とナッツをかけてもらって、コーヒーと一緒に食べたんだ。給食の揚げパンを思い出したんだって" },
  ] },
  "memory:dish:mekitsa.2": { kind: "memory", memory: {
    date: "2026-11-19", place: "ブルガリア・ソフィア",
    title: "給食の揚げパンの味",
    quotes: ["日本の揚げパンってよく似てるわ"],
    video: "KjB_aBsTIf0", at: 2730, photo: "/game/story/memory-dish-mekitsa-2.webp",
    links: [{ label: "旅の記事", href: "/travel/bulgaria/sofia/mekitsa" }],
  } },
  "reward:dish:mekitsa": { kind: "reward", act: "メキツァをソフィアとブカレストの通りに出す", recipe: "メキツァ（揚げパン）" },
  /* dish:sarmale（サルマーレ） */
  "talk:nextlevel.dish:sarmale.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "チャンネル登録2000人のお祝いに、あやとはブカレストでサルマーレを食べたんだ。フレッドも一緒だったんだって" },
    { who: "nextlevel", text: "サルマーレは、キャベツの漬け物でお肉を巻いた、ロールキャベツみたいな料理だよ" },
  ] },
  "memory:dish:sarmale.2": { kind: "memory", memory: {
    date: "2026-12-04", place: "ルーマニア・ブカレスト",
    title: "2000人のお祝いのサルマーレ",
    quotes: ["ロールキャベツをもうちょっと獣っぽくした感じの味かもしれん"],
    video: "NecEObN9ZA0", at: 4560, photo: "/game/story/memory-dish-sarmale-2.webp",
    links: [{ label: "旅の記事", href: "/travel/romania/bucharest/sarmale" }],
  } },
  "reward:dish:sarmale": { kind: "reward", act: "サルマーレをソフィアとブカレストの通りに出す", recipe: "サルマーレ" },
  /* dish:papanasi（パパナシ（揚げドーナツ）） */
  "talk:nextlevel.dish:papanasi.1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "ルーマニアの最後の日、あやとは雪のブカレストを歩いて、パパナシを食べに行ったんだ" },
    { who: "nextlevel", text: "揚げたドーナツに、ヨーグルトとジャムをかけて食べるんだって" },
  ] },
  "memory:dish:papanasi.2": { kind: "memory", memory: {
    date: "2026-12-05", place: "ルーマニア・ブカレスト",
    title: "ルーマニアの最後の日のパパナシ",
    quotes: ["普段やってこなかった組み合わせで、あの、美味しいですね。うわ、うまいわ"],
    video: "1wQXy-RaWN4", at: 3480, photo: "/game/story/memory-dish-papanasi-2.webp",
    links: [{ label: "旅の記事", href: "/travel/romania/bucharest/papanasi" }],
  } },
  "reward:dish:papanasi": { kind: "reward", act: "パパナシをソフィアとブカレストの通りに出す", recipe: "パパナシ（揚げドーナツ）" },
};

/**
 * **初めて起きたときの1行**（VS-26。表7-1 の「物語の外で補うもの」の要旨）。言うのは案内鳥で、1人1回・読み飛ばせる。
 * 鍵はサーバーの名前の表（`functions/src/game/v4/story.ts` の `TIP_NAMES`）と過不足なく一致させる
 * （`site/selftest/story_tips_selftest.mjs` が見張る）。増えるものを1つだけ言い、数（何個・何時間・確率）は書かない。
 * 趣味のレベルの1行は趣味ごと（増えるものは Ver.4 の仕様 V-C10-2 の「増える対象」）
 */
export const TIPS: Readonly<Record<string, string>> = {
  pick: "いいね。拾ったものは、持ち物に入るよ",
  "hobby:travel": "旅歩きの腕が上がったね。行ける街が、これからふえていくよ",
  "hobby:cook": "クッキングの腕が上がったね。作れる料理が、これからふえていくよ",
  "hobby:gourmet": "美食家の腕が上がったね。出会える店と料理が、これからふえていくよ",
  "hobby:photo": "名所写真家の腕が上がったね。撮れる名所が、これからふえていくよ",
  "hobby:pet": "ペットのお世話に慣れてきたね。いっしょに暮らせる子が、これからふえていくよ",
  petHungry: "おなかがすいたみたい。作った料理を、ご飯にあげてみよう",
  wearOpen: "着せ替えで選んだ姿で、配信のアラートにも出るよ",
};

/** **断られたときの一言**（相手に分かる言葉で、次にすることを出す。仕組みの話はしない） */
export const STORY_WHY: Readonly<Record<string, string>> = {
  "not-now": "先に済ませることがあるみたいです。もう一度見てから進めてください。",
  "not-yet": "まだ、待っている途中です。",
  wrong: "ちがうみたい。ヒントを見て、もう一度選んでください。",
  "no-item": "まだそろっていません。",
  "not-worn": "まだ付いていません。着せ替えで付けてから、もう一度押してください。",
  "bad-request": "うまく進めませんでした。もう一度押してください。",
  down: "島に届きませんでした。電波の良いところで、もう一度押してください。",
};

/**
 * **島の上の物語の層が出す、決まった字**（帯・決めるボタン・板の釦。`Layer4.tsx`）。手順ごとの字は上の台本の
 * `act` などを使い、ここには手順に依らない字だけを置く
 */
export const ISLE_WORDS = {
  /** 思い出の場面を開く（VS-4） */
  memory: "思い出を見る",
  /** 着せ替えの板を開く（VS-5 の身に付ける手順） */
  wear: "着せ替えを開く",
  /** ログインしていない人の帯（決定の記録 0139） */
  login: "ログインすると、旅や料理ができるよ",
  /** 会話の板の次の行 */
  next: "つぎへ",
  /** 板を閉じる */
  close: "とじる",
  /** 会話を最後まで飛ばす（会話の板の右上。手順は送るので、物語の進みは失わない。VU-40） */
  skip: "スキップ",
} as const;

/**
 * **ログインしていない人への、案内鳥のあいさつ**（VU-42。3行まで。最後は「閉じる」で終え、ログインのボタンは置かない。物語の進みは
 * ログインした人だけに残るので、ここでは手順を送らない）
 */
export const GREET: readonly Line[] = [
  { who: "bird", text: "おはよう。ここはあやと島。いまは、バルカンの島なんだ", em: ["あやと島", "バルカン"] },
  { who: "bird", text: "ぼくは案内鳥。あやとが旅した街のものが、少しずつこの島に集まってくるよ", em: ["案内鳥"] },
  { who: "bird", text: "ログインすると、ここから島のくらしが始まるよ。右上のメニューから入ってね" },
];

/**
 * **開き直したときの、案内鳥の言い直し**（VU-44。話す手順なら1行で。台詞を新しく作らず、名前と場所の印だけを言う）。
 * @param who 会う人
 * @return 1行
 */
export function resumeLine(who: Who): Line {
  return who === "bird"
    ? { who: "bird", text: "おかえり。ぼくはここにいるよ。印のところまで来てね" }
    : { who: "bird", text: `おかえり。${NPCS[who].name}が待ってるよ。印のところまで行ってみよう` };
}

/**
 * **報酬の手順で、もう持っていたレシピの一言**（VU-47。切り替えの前から遊んでいた人のほったらかしパン。同じものを
 * 2度渡さず、「もう作れるね」で終える。口の `got.story.had`）。
 * @param slug レシピ
 * @return 一言
 */
export function hadLine(slug: string): string {
  const s = Object.hasOwn(STEPS, `reward:recipe:${slug}`) ? STEPS[`reward:recipe:${slug}`] : null;
  return `${s && s.kind === "reward" ? s.recipe : slug}は、もう作れるね`;
}

/**
 * NPC と話す押せるものの字（「案内鳥と話す」。VS-2）。
 * @param who 話す人
 * @return 字
 */
export function talkAct(who: Who): string {
  return `${NPCS[who].name}と話す`;
}

/**
 * 「つぎの趣味を選ぶ」が島民レベルを待っているときの1行（導入クエストを終えても、選ぶ段に要る島民経験値はデイリーで
 * 貯める分が残る。選べる島民レベルは口が返す `chooseAt`。決定の記録 0102）。
 * @param level 選べるようになる島民レベル
 * @return 字
 */
export function waitChooseLine(level: number): string {
  return `島民レベル${level}で、つぎの趣味`;
}

/**
 * 島民レベルを待っているあいだの帯の補足（VU-43）。まだ終えていない依頼の1件を名前で言い、あといくつで届くかを添える（「暗殺者のパスタを
 * 作る・あと3,300」）。前は「デイリー依頼でたまる」と、仕組みの説明を言っていた。帯を押すとデイリー依頼の画面が開く。スマホの帯は補足が
 * 1行20字ほどで切れるので、収まらないときは数を省く（数は島民レベルの画面に出ている）
 * @param left 届くまでに要る島民経験値（口の `left`。返さない口では null）
 * @param ask まだ終えていない依頼の1件（`lead.ts` の `firstAsk`。依頼が届いていなければ渡さない）
 * @return 字（言うことが無ければ空）
 */
export function waitHint(left: number | null | undefined, ask?: string | null): string {
  const n = left ? `あと${left.toLocaleString("ja-JP")}` : "";
  const both = [ask, n].filter(Boolean).join("・");
  return ask && both.length > 22 ? ask : both;
}

/**
 * メインの章が段の趣味を待っているときの1行（VS-13。開く島民レベルは口が返す）。
 * @param chapter 待っている章
 * @param level 開く島民レベル（無ければ null）
 * @return 字
 */
export function waitChapterLine(chapter: string, level: number | null): string {
  const no = CHAPTERS[chapter]?.no ?? chapterLabel(chapter);
  return level !== null ? `島民レベル${level}で、${no}へ` : `前の話を読み終えると、${no}が始まります`;
}

/**
 * 名所の物語を聞き終えたのに、まだ撮れない人への、次の楽しみの1行（名所写真家を始めていない・腕がまだ届いていない）。
 * 前は、始めていない人には布を外すことも断っていた（決定の記録 0146）
 */
export const LATER_SHOT = {
  start: (name: string) => `名所写真家を始めたら、${name}を撮りに行こう！`,
  level: (name: string) => `名所写真家の腕が上がったら、${name}を撮りに行こう！`,
} as const;

/**
 * まだ撮れない人の、名所の物語の最後の手順の字（「撮れるようにする」と言わない）。
 * @param name 名所の名前（台本の `recipe`）
 * @return 字
 */
export const laterAct = (name: string): string => `${name}のお話を聞き終える`;

/**
 * 章の題を1行に（「第1話 アルバニアにつきました」「第5話（美食家）ビッグマック基準で115点」）。
 * @param id 章
 * @return 題（知らない章なら id のまま）
 */
export function chapterLabel(id: string): string {
  const c = CHAPTERS[id];
  if (!c) return id;
  return c.branch ? `${c.no}（${c.branch}）${c.title}` : `${c.no} ${c.title}`;
}

/**
 * **物が無くて帯の手順ができないあいだ、先にすること**（VU-67。`now.ts` の `lackOf`）。章の骨組みに無い、画面だけの案内で、
 * 口へは送らない。料理が無い・撮る素材が無いときは、章の手順（`k77:cook`・`k77:media1`）の字をそのまま使う
 */
export const LACK_STEPS: Readonly<Record<string, Extract<StepScript, { kind: "guide" }>>> = {
  "k77:lack:dine": { kind: "guide", act: { at: "料理通りで、", do: "dine" } },
  "k77:lack:sell": { kind: "guide", act: { at: "売店で、", do: "sell" } },
  "k77:lack:pick": { kind: "guide", act: { at: "島で、", do: "pick" } },
  /* 出した旅がまだ帰らないあいだ（`now.ts` の `lackOf`。乗り場で待たせず、島で遊べることを1つ指す。VU-66） */
  "k77:lack:wait": { kind: "guide", act: { at: "待つあいだ、島で", do: "pick" } },
  /* 火にかけた料理ができて、まだ受け取っていない（「コンロで料理を作る」のままだと、もう1品作るのだと読む） */
  "k77:lack:dish": { kind: "guide", act: { do: "dish" } },
  /* 旅の荷物が届いていて、次の旅に出る枠が無い（「旅に出る」のままだと、乗り場で出発のボタンが無い） */
  "k77:lack:trip": { kind: "guide", act: { do: "home" } },
  /* 食べる・撮る分のスタミナが足りない（店や展望の塔の前まで歩いてから断られた） */
  "k77:lack:rest": { kind: "guide", act: "ベンチでひと休みする" },
};

/**
 * 案内の一言。対象のある手順は、どこで（`at`）＋対象の名前の入った文（`named.ts`）。
 * @param s 台本
 * @param say 対象の名前の入った文（まだ入れていなければ、種類の言い方）
 * @return 一言
 */
export function guideAct(s: Extract<StepScript, { kind: "guide" }>, say?: string): string {
  return typeof s.act === "string" ? s.act : `${s.act.at ?? ""}${say ?? BARE4[s.act.do]}`;
}

/**
 * 歩く手順の一言（同じ場所へ2つの章で歩く手順は、その章の一言）。
 * @param s 台本
 * @param chapter 章
 * @return 一言（無ければ undefined）
 */
export function goLead(s: Extract<StepScript, { kind: "go" }>, chapter: string): Line | undefined {
  return s.by?.[chapter] ?? s.lead;
}

/**
 * 配信のその時刻へのリンク。
 * @param m 思い出の場面
 * @return URL
 */
export function memoryHref(m: Pick<Memory, "video" | "at">): string {
  return `https://www.youtube.com/watch?v=${m.video}&t=${m.at}s`;
}

/**
 * 時刻を「1:02:30」の形に。
 * @param sec 秒
 * @return 字
 */
export function timeLabel(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * 日付を「2026年9月28日」の形に。
 * @param ymd `YYYY-MM-DD`
 * @return 字
 */
export function dateLabel(ymd: string): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return `${y}年${m}月${d}日`;
}
