/**
 * **島のくらし Ver.4 の物語の台本**（第1話〜第7話・レシピの物語「ほったらかしパン」）。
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
 * - 思い出の場面は、表3-1・表4-1 の動画 ID と時刻を持つ。**チャットのコメントは持たない**（U-S1 が未決）
 * - 話す人は表2-1 の NPC の名前で出す。**顔の絵は人物の表（`site/public/game/art.json` の `npc-*` の行と、その `face`
 *   の切り出し）1つから引く**（VU-11・VU-41）。ここは鍵だけを持ち、絵の道を持たない。台本の人物と人物の表は
 *   `site/selftest/story_face_selftest.mjs` が突き合わせる
 * - 強調（`em`）は1色で、初めて出る固有名詞と場所の名前だけ（VU-40）
 * - 視聴者さんの名前・チャンネル・チャットの本文は入れない
 *
 * React も `@/` も読まない（見張りがその場で tsc に通して読むため）。
 */

/** 話す人（表2-1 の NPC と、第7話の子猫） */
export type Who = "bird" | "nextlevel" | "takashi" | "chef" | "fred" | "kitten";

/**
 * NPC の名前と、人物の表の鍵（`art` は `site/public/game/art.json` の行の鍵。顔はその行の `face` で切り出す。
 * 表に行がまだ無い人物は、同じ大きさの枠だけ取っておく。名前の頭文字や字で代えない。VU-10）
 */
export type Npc = { name: string; art: string; color: string };

/** **話す人**（表2-1。名前は配信での呼び名のまま。VS-9。絵は人物の表の鍵） */
export const NPCS: Readonly<Record<Who, Npc>> = {
  bird: { name: "案内鳥", art: "npc-guide", color: "#3d7fb8" },
  nextlevel: { name: "ネクストレベルニキ", art: "npc-nextlevel", color: "#3f8a4f" },
  takashi: { name: "タカシおじさん", art: "npc-takashi", color: "#2f8f83" },
  chef: { name: "シェフおじ", art: "npc-chef", color: "#c2701f" },
  fred: { name: "フレッド", art: "npc-fred", color: "#b5483b" },
  /* 子猫の絵（島の立ち姿と顔）はまだ無い。人物の表に `npc-kitten` の行が入るまで、顔は枠だけ（自己テストが待ちとして数える） */
  kitten: { name: "子猫", art: "npc-kitten", color: "#6b6258" },
};

/** 章の題 */
export type ChapterScript = { no: string; branch?: string; title: string };

/** **章の題**（表3-1・表4-1。id はサーバーの `STORY` の章） */
export const CHAPTERS: Readonly<Record<string, ChapterScript>> = {
  c1: { no: "第1話", title: "アルバニアにつきました" },
  c2: { no: "第2話", title: "結構好きかもしれん" },
  c3: { no: "第3話", title: "暗殺者のパスタ" },
  c4: { no: "第4話", title: "ネクストレベル" },
  c5g: { no: "第5話", branch: "美食家", title: "ビッグマック基準で115点" },
  c5p: { no: "第5話", branch: "名所写真家", title: "夕日の大階段" },
  c6: { no: "第6話", title: "最後の1席" },
  c7: { no: "第7話", title: "弟頑張れ" },
  bread: { no: "レシピの物語", title: "ほったらかしパン" },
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
   * あやとの配信の画面の `at` の前後から撮った1枚で、視聴者さんの名前・アイコン・チャット・投げ銭の札が
   * 写っていないものだけを置く（VS-4）。無い場面は、写真の代わりに時刻の札を出す
   */
  photo?: string;
  links?: readonly MemoryLink[];
  /** 場面の前に、NPC が言う一言 */
  lead?: Line;
};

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
  | { kind: "reward"; act: string; recipe: string }
  /** 画面を開く（図鑑・島民レベル・デイリー・アプリの棚。`act` は「〇〇を開く」） */
  | { kind: "open"; act: string; lead?: Line }
  /** 着せ替えで付ける（付いているかはサーバーが見る。`lack` は付いていないときの一言） */
  | { kind: "wear"; act: string; lack: string; lead?: Line }
  /** 導入クエストの手順と、趣味を選ぶ手順。案内の一言だけ（送らない）。章で言い方が変わるときは `by` */
  | { kind: "guide"; act: string; by?: Readonly<Record<string, string>> };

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
    quotes: ["奇跡的にバスに乗れました", "今日はいい日になりそうだね"],
    video: "HjSLfg57t7E", at: 390,
    links: [{ label: "記事「ティラナ空港からバスで市街へ」", href: "/travel/albania/tirana/airport" }],
  } },
  "go:hostel": { kind: "go", act: "宿へ行く",
    lead: { who: "bird", text: "まずは宿へ行こう。乗り場から歩いてすぐだよ", em: ["宿"] } },
  "talk:nextlevel.c1": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "やあ、新しい人だね。この宿へようこそ" },
    { who: "nextlevel", text: "朝ごはん、まだでしょ。宿のまわりに、拾えるものが落ちてるよ" },
  ] },
  "k77:pick": { kind: "guide", act: "宿のまわりで、落ちているものを拾う" },
  "k77:shake": { kind: "guide", act: "木を揺するか、土を掘る" },
  "talk:nextlevel.c1end": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "いいね。いま拾ったぶんも、島の名所が建つ力になるんだ" },
    { who: "nextlevel", text: "ここで暮らすなら、乗り場にも顔を出しておくといいよ。みんなをタカシって呼ぶおじさんがいるんだ", em: ["乗り場", "タカシ"] },
  ] },

  /* ───────── 第2話 結構好きかもしれん ───────── */
  "go:busstop": { kind: "go", act: "乗り場へ行く" },
  "talk:takashi.c2": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "やあ、タカシ！ ……ん？ 日本の人は、みんなタカシだろう？" },
    { who: "takashi", text: "わしはジョージアから、いろんな国を回ってきた。旅はいいぞ", em: ["ジョージア"] },
    { who: "takashi", text: "まずは近くの街まで、旅に出してごらん。何を持ち帰るかは、帰ってのお楽しみだ" },
  ] },
  "k77:dispatch": { kind: "guide", act: "乗り場から、はじめての旅に出す" },
  "memory:c2": { kind: "memory", memory: {
    date: "2026-09-29", place: "アルバニア・ティラナ",
    title: "「史上最悪のホステル」の翌朝",
    quotes: ["結構好きかもしれん"],
    video: "-XSFRIeEpSw", at: 60,
  } },
  "talk:takashi.c2end": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "いい顔になったな、タカシ。旅は、帰りを待つのも楽しいもんだ" },
    { who: "takashi", text: "宿の台所に、料理の好きなおやじがいる。会ってみるといい", em: ["宿の台所"] },
  ] },

  /* ───────── 第3話 暗殺者のパスタ ───────── */
  "go:kitchen": { kind: "go", act: "宿の台所へ行く" },
  "talk:chef.c3": { kind: "talk", who: "chef", lines: [
    { who: "chef", text: "おっ、新入りか。この台所は、わしの城みたいなもんだ" },
    { who: "chef", text: "お近づきのしるしに、あやとがティラナで作ってたパスタを教えよう。フライパン1つで、麺を揚げて作るんだ", em: ["ティラナ"] },
    { who: "chef", text: "鍋がときどき呼ぶから、そのとき1回押すんだ" },
  ] },
  "reward:recipe:assassins-pasta": { kind: "reward", act: "レシピを教わる", recipe: "暗殺者のパスタ" },
  "k77:cook": { kind: "guide", act: "コンロで料理を作る" },
  "talk:nextlevel.c3": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "わっ、いいにおい。ひと皿もらっていいの？" },
    { who: "nextlevel", text: "……うまい！ 人と食べるごはんって、いいね" },
  ] },
  "memory:c3": { kind: "memory", memory: {
    date: "2026-10-06", place: "アルバニア・ティラナ",
    title: "火力の弱いコンロで、約1か月ぶりのクッキング",
    quotes: ["今まで食べたトマトパスタの中で一番うまい", "人と一緒に食べなさいっていう教えなんよ"],
    video: "GRd0d7d7Ngg", at: 3750,
    links: [{ label: "料理のページ「暗殺者のパスタ」", href: "/kitchen/assassins-pasta" }],
  } },
  "k77:eat": { kind: "guide", act: "自分の分も食べて、元気をつけよう" },
  "open:book": { kind: "open", act: "図鑑を開く",
    lead: { who: "chef", text: "作った料理は図鑑に載るんだ。あやとが作った回の配信も見られるぞ" } },
  "wear:dish": { kind: "wear", act: "着せ替えで、作った料理を手に持つ",
    lack: "まだ料理を手に持っていません。着せ替えで料理を付けてから、もう一度押してください。",
    lead: { who: "nextlevel", text: "そのパスタ、持って歩いたら、みんな振り向くよ" } },
  "k77:receiveTrip": { kind: "guide", act: "旅から帰ってきたら、乗り場で受け取る" },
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
    quotes: ["その友達の口癖がネクストレベル"],
    video: "cpOZCgtD4GI", at: 4620,
    lead: { who: "nextlevel", text: "ピカピカだ。これは……ネクストレベル！" },
  } },
  "k77:sellShop": { kind: "guide", act: "売店で、あまったものを売る" },
  /* 市場はパンの章でも歩く（同じ場所。第4話とパンが同時に市場の前なら、1度着けば両方とも済む） */
  "go:market": { kind: "go", act: "市場へ行く", by: {
    c4: { who: "nextlevel", text: "市場では、ほかの人が出した材料が買えるし、作った料理も並べられるよ" },
    bread: { who: "fred", text: "まずは小麦だね。市場まで歩いて、買っておいで" },
  } },
  "go:recipe": { kind: "go", act: "レシピ屋へ行く",
    lead: { who: "nextlevel", text: "レシピ屋にも行ってみなよ。旅先の料理を集めてる人がいるんだ" } },
  "talk:fred.c4": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "いらっしゃい。ここはレシピ屋。旅先の料理を、1枚ずつ集めてるんだ" },
    { who: "fred", text: "気になるレシピがあったら、持っていってね" },
  ] },
  "k77:buyRecipe": { kind: "guide", act: "レシピ屋でレシピを1つ買う" },
  "k77:n:cook:40": { kind: "guide", act: "宿のみんなに、料理を40回ふるまう（コンロは並べて使える）" },
  "open:level": { kind: "open", act: "島民レベルを開く",
    lead: { who: "nextlevel", text: "40回も作ったら、腕が上がったね。島民レベルも上がって、新しい趣味を1つ始められるよ" } },
  "talk:nextlevel.c4end": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "みんな大喜びだったよ。すっかり宿の一員だね" },
    { who: "nextlevel", text: "旅も料理も、島の『趣味』なんだ。つぎに覚える趣味を決めよう" },
    { who: "nextlevel", text: "ぼくは料理通りへ、案内鳥は展望台へ案内できるよ" },
  ] },
  choose: { kind: "guide", act: "つぎに始める趣味を、美食家か名所写真家から1つ選ぶ" },

  /* ───────── 第5話（美食家）ビッグマック基準で115点 ───────── */
  "talk:nextlevel.c5g": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "料理通りに、うまい店があるんだ。行こう" },
    { who: "nextlevel", text: "空いてる席で食べると、店の人が料理のことを聞いてくるよ" },
  ] },
  "go:diner": { kind: "go", act: "料理通りの店へ行く" },
  "k77:media1": { kind: "guide", act: "選んだ趣味を1回やる", by: {
    c5g: "空いている席で食べて、問いに答える",
    c5p: "展望台から、島の名所を撮る",
  } },
  "memory:c5g": { kind: "memory", memory: {
    date: "2026-09-30", place: "アルバニア・ティラナ",
    title: "チキンとポテトが入ったスフラキ",
    quotes: ["115点ぐらいだと思います"], note: "ビッグマックを100点として",
    video: "cpOZCgtD4GI", at: 2100,
    links: [{ label: "記事「ティラナのスフラキ」", href: "/travel/albania/tirana/sufllaqe" }],
  } },
  "go:rest": { kind: "go", act: "近くの休む場所へ行く", by: {
    c5g: { who: "nextlevel", text: "食べ歩くと疲れるね。ここで休むと、すぐ元気が戻るよ" },
    c5p: { who: "bird", text: "歩き回ると疲れるね。ここで休むと、すぐ元気が戻るよ" },
  } },
  "go:edit": { kind: "go", act: "ショート編集所へ行く" },
  "k77:enqueue": { kind: "guide", act: "編集所に素材を入れる" },
  "k77:receiveEdit": { kind: "guide", act: "編集ができたら受け取る" },
  "talk:takashi.c5": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "おう、タカシ。この島にも、だいぶ慣れてきたな" },
    { who: "takashi", text: "そろそろ、もう少し遠くの街へも行ってみないか" },
  ] },
  "k77:trip2city": { kind: "guide", act: "2つ目の街へ旅に出す" },
  "open:daily": { kind: "open", act: "今日のデイリーを開く",
    lead: { who: "takashi", text: "島のみんなの頼まれごとも、気が向いたら手伝ってやってくれ。島民レベルが上がって、次の趣味が開くぞ" } },
  "talk:nextlevel.c5end": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "いい顔で食べるね。次は、ミートボールのスープの食堂も行ってみなよ" },
  ] },

  /* ───────── 第5話（名所写真家）夕日の大階段 ───────── */
  "talk:bird.c5p": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "広場の展望台から見える名所は、島のみんなで建てたものなんだ" },
    { who: "bird", text: "あやとも、ティラナで白い大階段を見に行ったんだよ。いまなら夕日の時間だね" },
  ] },
  "go:tower": { kind: "go", act: "広場の展望台へ行く" },
  "memory:c5p": { kind: "memory", memory: {
    date: "2026-10-03", place: "アルバニア・ティラナ",
    title: "ピラミッドの白い大階段",
    quotes: ["階段が白くて……その上に青い空", "アルバニアめっちゃええわ"],
    video: "hK0SwIeAxg0", at: 10920,
    links: [{ label: "記事「ティラナの中心を歩いて回ってきた」", href: "/travel/albania/tirana/walk" }],
  } },
  "talk:bird.c5end": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "いい一枚。あやとは、大階段で夕日が沈むまで見ていたんだって" },
  ] },

  /* ───────── 第6話 最後の1席 ───────── */
  "talk:nextlevel.c6": { kind: "talk", who: "nextlevel", lines: [
    { who: "nextlevel", text: "まだやってない趣味も、1回やってみなよ" },
    { who: "nextlevel", text: "料理通りの奥の店も、展望台からのながめも、どっちもいいところだよ" },
  ] },
  "k77:media2": { kind: "guide", act: "まだやっていない趣味を1回やる（店で食べるか、名所を撮る）" },
  "k77:sellMedia": { kind: "guide", act: "撮った素材を、売店で売る" },
  "open:buffs": { kind: "open", act: "売店のアプリの棚を開く",
    lead: { who: "nextlevel", text: "あやとが作ったアプリなんだって。旅や食べ歩きの助けになるよ" } },
  "k77:cook2": { kind: "guide", act: "2つ目のレシピで料理を作る" },
  "talk:takashi.c6": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "タカシ、聞いたか。あやとがティラナを出て、北マケドニアへ向かう朝の話だ" },
    { who: "takashi", text: "黄色い2番の市バスでターミナルまで行って、スコピエ行きの、最後の1席に乗れたんだと" },
    { who: "takashi", text: "わしらも、もう一度出かけようじゃないか" },
  ] },
  "k77:dispatch2": { kind: "guide", act: "もう一度、旅に出す" },
  "memory:c6": { kind: "memory", memory: {
    date: "2026-10-12", place: "アルバニア・ティラナ → 北マケドニア・スコピエ",
    title: "スコピエ行きの最後の1席",
    quotes: ["最後の1席になんとか間に合った"],
    video: "yk-by7R7iPA", at: 4200,
  } },
  "talk:takashi.c6end": { kind: "talk", who: "takashi", lines: [
    { who: "takashi", text: "世界は狭いぞ、タカシ。わしもいつか、スコピエで会うかもしれん" },
  ] },

  /* ───────── 第7話 弟頑張れ ───────── */
  "talk:bird.c7": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "料理通りの奥の店先に、子猫の兄弟がいるんだって" },
    { who: "bird", text: "あやとはスコピエで、店先の子猫におやつをあげたんだ。売店に寄っていこう" },
  ] },
  "go:store": { kind: "go", act: "売店に寄る" },
  "go:diner-back": { kind: "go", act: "料理通りの奥の店へ行く" },
  "talk:kitten.c7": { kind: "talk", who: "kitten", lines: [
    { who: "kitten", text: "にゃあ（おやつのにおいに気づいて、寄ってきた）" },
    { who: "kitten", text: "……にゃっ（なでようとしたら、ぴょんと逃げてしまった）" },
  ] },
  "memory:c7": { kind: "memory", memory: {
    date: "2026-11-05", place: "北マケドニア・スコピエ",
    title: "旧市街の裏通り、スープの店の前の兄弟",
    quotes: ["弟頑張れ。弟頑張れ", "欲しいな。欲しいな。猫"],
    video: "rrGvgfbFNIc", at: 6630,
    links: [
      { label: "記事「スコピエで野良猫に餌付けしてきた」", href: "/travel/north-macedonia/skopje/stray-cats" },
      { label: "ショート「動物嫌いの僕が、海外の野良猫に餌付けしてみた！」", href: "https://www.youtube.com/shorts/Xw88ceuDHUc" },
    ],
  } },
  "go:petshop": { kind: "go", act: "ペットの家へ行く",
    lead: { who: "bird", text: "ペットの家に行ってみよう。あの子に、また会えるかもしれないよ" } },
  "k77:adoptPet": { kind: "guide", act: "ペットの家で、子猫を迎える" },
  "k77:petCare": { kind: "guide", act: "迎えた子をなでる" },
  "wear:pet": { kind: "wear", act: "着せ替えで、迎えた子を連れて歩く",
    lack: "まだ連れて歩いていません。着せ替えで迎えた子を付けてから、もう一度押してください。",
    lead: { who: "bird", text: "いっしょに歩くと、うれしそうだね" } },
  "talk:bird.c7end": { kind: "talk", who: "bird", lines: [
    { who: "bird", text: "あやとのときは、なでさせてもらえなかったんだって" },
    { who: "bird", text: "よかったね。おなかがすいたら、作った料理をあげてね" },
  ] },

  /* ───────── レシピの物語 ほったらかしパン ───────── */
  "talk:fred.bread": { kind: "talk", who: "fred", lines: [
    { who: "fred", text: "いらっしゃい。あやとがスコピエの宿で焼いたパンの話、聞いた？" },
    { who: "fred", text: "こねて、あとは一晩ほったらかすだけなんだって" },
  ] },
  "memory:bread1": { kind: "memory", memory: {
    date: "2026-10-29", place: "北マケドニア・スコピエ",
    title: "はかりの無いホステルで",
    quotes: ["放置してたら勝手に生地の発酵とかが出来上がってる"],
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
    quotes: ["ガスまみれになってるよ", "めっちゃでかくなってる"],
    video: "nb2Cg9rmlM0", at: 930,
  } },
  "wait:rest": { kind: "wait", act: "もう一度ふくらむのを待つ", label: "二次発酵", ready: "そろそろ、焼きごろです。" },
  "tap:bake": { kind: "tap", act: "コンロで焼き上げる", label: "焼く", taps: 3 },
  "memory:bread3": { kind: "memory", memory: {
    date: "2026-10-30", place: "北マケドニア・スコピエ",
    title: "焼き上がり",
    quotes: ["マジでパン屋さんすぎる", "外はサクサク、中はふんわり"],
    video: "28Tcc0c5sNE", at: 3330,
    links: [
      { label: "料理のページ「ほったらかしパン」", href: "/kitchen/hottarakashi-bread" },
      { label: "ショート「海外ホステルでの、はかり無しの量り方」", href: "https://www.youtube.com/shorts/y2b07xe2-nk" },
    ],
  } },
  "reward:recipe:hottarakashi-bread": { kind: "reward", act: "レシピを受け取る", recipe: "ほったらかしパン" },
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
  wearOpen: "ここで選んだ姿で、配信のアラートにも出るよ",
};

/** **断られたときの一言**（相手に分かる言葉で、次にすることを出す。仕組みの話はしない） */
export const STORY_WHY: Readonly<Record<string, string>> = {
  "not-now": "先に済ませることがあるみたいです。もう一度見てから進めてください。",
  "not-yet": "生地は、まだふくらんでいる途中です。",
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
  /** 会話の板の次の行 */
  next: "つぎへ",
  /** 板を閉じる */
  close: "とじる",
  /** 会話を最後まで飛ばす（会話の板の右上。手順は送るので、物語の進みは失わない。VU-40） */
  skip: "スキップ",
  /** ログインしていない人への、案内鳥のあいさつの最後の1押し（VU-42） */
  signIn: "ログインしてはじめる",
  /** 初めの会話のあと、手で1回やらせる（近くの食材を拾う。VU-43）。帯の1行 */
  warm: "近くの食材を拾う",
} as const;

/**
 * **ログインしていない人への、案内鳥のあいさつ**（VU-42。3行まで。最後はログインの1押しで終える。物語の進みは
 * ログインした人だけに残るので、ここでは手順を送らない）
 */
export const GREET: readonly Line[] = [
  { who: "bird", text: "おはよう。ここはあやと島。いまは、バルカンの島なんだ", em: ["あやと島", "バルカン"] },
  { who: "bird", text: "ぼくは案内鳥。あやとが旅した街のものが、少しずつこの島に集まってくるよ", em: ["案内鳥"] },
  { who: "bird", text: "ログインすると、ここから島のくらしが始まるよ。いっしょに歩こう" },
];

/** 初めの会話のあと、手で1回やらせるときの案内鳥の1行（VU-43。近くの食材を拾う） */
export const WARM_LINE: Line = { who: "bird", text: "まずは、足もとの食材を拾ってみよう。印のところだよ" };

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
 * メインの章が段の趣味を待っているときの1行（VS-13。開く島民レベルは口が返す）。
 * @param chapter 待っている章
 * @param level 開く島民レベル（無ければ null）
 * @return 字
 */
export function waitChapterLine(chapter: string, level: number | null): string {
  const no = CHAPTERS[chapter]?.no ?? chapterLabel(chapter);
  return level !== null ? `島民レベル ${level} になると、${no}が始まります` : `前の話を読み終えると、${no}が始まります`;
}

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
 * 案内の一言（章で言い方が変わる手順は、その章の一言）。
 * @param s 台本
 * @param chapter 章
 * @return 一言
 */
export function guideAct(s: Extract<StepScript, { kind: "guide" }>, chapter: string): string {
  return s.by?.[chapter] ?? s.act;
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
export function memoryHref(m: Memory): string {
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
