/**
 * **遊び方の面（`/play`）の字と章立てと絵の置き場。ゲームの中の「？」の字も、ここが正。**
 * （`docs/island-game-v4-screens.md` VU-39・VU-11・VU-46。`docs/island-standards.md` §33.13・§36.8。決定の記録 0114）
 *
 * ## 1か所に持つ
 *
 * ゲームの中の「？」（`help4.ts`・`Help4.tsx`）は、ここの節の字を**そのまま**出す。遊び方の面も同じ節を出すので、
 * 同じことを2か所で書かない（VU-39）。「？」を持つ節は `tip`（「？」の名前）を持ち、字は2〜3文（§33.13）。
 * どの画面のどこに「？」を置くかは `help4.ts` の `HELP4_PLACE`。
 *
 * ## 章（VU-39 の並び。0114）
 *
 * この島のこと・はじめの一歩・5つの趣味・島の過ごし方・旅の思い出・ショート編集所・みんなで育てる・島のくらしの道具・困ったとき。
 * 上から読むと「誰の何の島か → まず何をする → 何を楽しむ → どう過ごす」になる順。**画面の部品の説明（メニュー・持ち物など）は
 * 先に出さず、「島のくらしの道具」にたたんで置く。** 1つの章に、絵は1つ（`art`・`pairs`）か、画面の写しの組（節の `fig`）。
 *
 * ## 書き方
 *
 * - です・ます。1つの節は、何をすると何が起きるかを短く、あたたかく（`docs/island-design.md` 5章。「〜できます」を並べない）
 * - **数（分・コイン・個数・確率）と仕組み（式・段・手数料）は書かない**（§6・VU-8）。数は「5つの趣味」の5だけ
 * - 宿題の言葉（連続・日課・順位・「今日だけ」）は書かない（V-G02-3）
 * - いまの版に無い遊び（V-X01-1・V-H01-2・V-C08-6）は書かない
 * - 画面の札の名前は、画面と同じ字にする（「習熟度」「図鑑」「島クエスト」は趣味の画面の札。VU-20）
 *
 * ## 絵は2種類
 *
 * - `art`: この面のために描いた挿し絵（`site/public/play/art/<id>.webp`）。頼み書きは
 *   `.claude/skills/chatgpt-image/game/play.json`、焼くのは `tools/game/play_art.py`。操作は見せず、何が楽しいかを見せる
 * - `fig`: 実際のゲームの画面の撮影（`site/public/play/fig/<id>.webp`）。撮り方は `tools/sprites/play_figs.mjs` の1つの台本。
 *   操作と画面を見せる。**主人公のほかの人は写さない**（撮影の箱では代わりの絵になり、同じ人が何人も重なって写る）
 *
 * `shot`・`alt` は、そのまま代替の字になる。島の絵の写しや旧版の画面の写しを借りない（VU-47）。
 * 絵が置き場に無いあいだ、面はその絵を出さない（壊れた枠を出さない）。全部そろっているかは自己テスト
 * `functions/selftest/game_v4_pages_selftest.mjs` が見る。
 *
 * 版を分ける定数は置かない（VU-63。遊び方の面は Ver.4 の遊び方だけを出す）。
 */

/** 1文。塊ごとに折ってよい（`components/ui/Phrase.tsx`）。最後の塊は「。」で終わる */
export type Line4 = readonly string[];

/** 画面の写しの置き場。絵は `site/public/play/fig/<id>.webp`。`shot` は写っているもの（代替の字） */
export type Fig4 = { id: string; shot: string };

/** 描いた挿し絵の置き場。絵は `site/public/play/art/<id>.webp` */
export type Art4 = { id: string; alt: string };

/** 旅の写真と、そこから生まれた島の絵の組（`site/public/play/art/pair-<id>-photo.webp`・`pair-<id>-game.webp`） */
export type Pair4 = { id: string; title: string; when: string; photo: string; game: string };

/** 「？」の名前（ゲームの中で「？」を置く画面ごと。並びは `help4.ts` の `HELP4_BOARDS`） */
export const TIP4_IDS = [
  "travel",
  "cook",
  "gourmet",
  "photo",
  "pet",
  "level",
  "daily",
  "book",
  "wear",
  "shop",
  "market",
  "studio",
  "coop",
] as const;
export type Tip4Id = (typeof TIP4_IDS)[number];

/**
 * 節の絵の印（メニューのアイコン `site/public/game/ui/menu4/<icon>-128.webp`。メニューに無い店は、
 * ゲームの建物の絵を小さくした `site/public/play/art/mark-<icon>.webp`）
 */
export type Icon4 = "travel" | "cook" | "gourmet" | "photo" | "pet" | "level" | "daily" | "bag" | "wear" | "route" | "howto" | "walk" | "store" | "market";

/**
 * 章の中の節。`tip` を持つ節の字は、そのままゲームの中の「？」になる。`catch4` は節の題の下の、楽しさの1行。
 */
export type Play4Part = {
  id: string;
  title: string;
  catch4?: Line4;
  icon?: Icon4;
  tip?: Tip4Id;
  lines: readonly Line4[];
  art?: Art4;
  fig?: Fig4;
};

/** 章の id（VU-39 の並び） */
export const PLAY4_IDS = ["about", "start", "hobby", "day", "memory", "studio", "together", "tools", "help"] as const;
export type Play4Id = (typeof PLAY4_IDS)[number];

/**
 * 章1つ。`tip` を持つ章は、章の字がそのままゲームの中の「？」になる。`shape` は節の見せ方:
 * `steps`＝番号つきで写しを横に送る・`cards`＝挿し絵の大きい札・`folds`＝たたんで並べる
 */
export type Play4Chapter = {
  id: Play4Id;
  title: string;
  lines: readonly Line4[];
  tip?: Tip4Id;
  art?: Art4;
  fig?: Fig4;
  pairs?: readonly Pair4[];
  shape?: "steps" | "cards" | "folds";
  parts?: readonly Play4Part[];
};

export const PLAY4_CHAPTERS: readonly Play4Chapter[] = [
  {
    id: "about",
    title: "この島のこと",
    lines: [
      ["あやとは、", "世界のどこかから", "毎晩配信している旅人です。"],
      ["配信で作った料理。", "歩いた街。", "見上げた建物。", "その旅が、", "歩いて遊べる島になりました。"],
      ["配信を見たことがなくても", "大丈夫。", "遊んでいるうちに、", "あやとの旅が", "少しずつ見えてきます。"],
    ],
    pairs: [
      {
        id: "ship",
        title: "川に浮かぶ帆船",
        when: "スコピエ・2026年10月",
        photo: "旅の写真。スコピエの川に浮かぶ、赤茶色の木の帆船",
        game: "島の名所になった帆船。雪の積もった甲板と、灯りのともる窓",
      },
      {
        id: "bridge",
        title: "銅像の並ぶ橋",
        when: "スコピエ・2026年10月",
        photo: "旅の写真。銅像と街灯が両側に並ぶ石の橋と、奥の白い柱の建物",
        game: "島の名所になった橋。四隅に銅像が立つ、雪の積もった石の橋",
      },
      {
        id: "biryani",
        title: "作り直したビリヤニ",
        when: "ソフィア・2026年11月",
        photo: "旅の写真。白い皿に盛った、鶏肉とにんじんのビリヤニ",
        game: "島で作れる料理になったビリヤニ。鍋いっぱいの黄色い米と骨つきの鶏肉",
      },
    ],
  },
  {
    id: "start",
    title: "はじめの一歩",
    lines: [["まずは", "ここまで。", "あとは、", "島の人が教えてくれます。"]],
    shape: "steps",
    parts: [
      {
        id: "land",
        title: "島に降りる",
        lines: [["「島を歩く」を押すと", "広場に到着。", "案内鳥が", "飛んで迎えに来ます。"]],
        fig: { id: "start", shot: "初めて島に降りたところ。乗り場に立つ主人公と、下の板で話しかけてくる案内鳥" },
      },
      {
        id: "walk",
        title: "歩いてみる",
        lines: [["スティックを倒した向きに", "歩きます。", "そばに行くと", "右下にボタンが出て、", "店に入ったり、", "話したり。"]],
        fig: { id: "walk", shot: "売店の前に立つ主人公。左下にスティック、右下に「売店に入る」のボタン" },
      },
      {
        id: "gather",
        title: "拾ってみる",
        lines: [["木を揺すると、", "何か落ちてきます。", "島のあちこちに、", "料理に使う食材が。"]],
        fig: { id: "gather", shot: "木のそばに立つ主人公。右下に木を揺するボタン" },
      },
      {
        id: "talk",
        title: "話してみる",
        lines: [["次にすることは", "画面の上に出ています。", "島の人に会いに行くと、", "物語が進みます。"]],
        fig: { id: "story", shot: "タカシおじさんと話しているところ。下の会話の板に、顔の絵と名前の札" },
      },
    ],
  },
  {
    id: "hobby",
    title: "5つの趣味",
    lines: [["はじまりは旅歩き。", "島民レベルが上がると、", "新しい趣味が", "ひとつずつ増えていきます。"]],
    shape: "cards",
    parts: [
      {
        id: "travel",
        title: "旅歩き",
        icon: "travel",
        tip: "travel",
        catch4: ["あやとが歩いた街へ、", "乗り物で出かけよう。"],
        lines: [
          ["乗り場で", "行き先の街と乗り物を選んで、", "出発します。"],
          ["街で見つけた", "食材や", "めずらしい品は、", "あとから荷物で", "島に届きます。"],
          ["習熟度が上がるほど、", "行ける街と", "乗り物が増えていきます。"],
        ],
        art: { id: "travel", alt: "バスの乗り口で振り返って笑うあやと。足もとに、野菜の入ったかごとはちみつの瓶" },
        fig: { id: "travel", shot: "乗り場の画面。行き先の街の絵と、乗り物の絵が並ぶ" },
      },
      {
        id: "cook",
        title: "クッキング",
        icon: "cook",
        tip: "cook",
        catch4: ["配信で作ったあの一皿を、", "自分の手で。"],
        lines: [
          ["宿の中庭のコンロの前で、", "レシピを選んで", "火にかけます。"],
          ["コンロの上に", "フライ返しの印が出たら、", "焦げる前に", "火を見に行きましょう。"],
          ["習熟度が上がるほど、", "作れる料理と", "星の多いひと皿が", "増えていきます。"],
        ],
        art: { id: "cook", alt: "石のかまのある台所で、真っ赤なパスタを混ぜるあやと。横でスマホがその様子を撮っている" },
        fig: { id: "cook", shot: "宿の中庭。コンロの前で鍋を振るあやとと、コンロの上に浮かぶ丸い印" },
      },
      {
        id: "gourmet",
        title: "美食家",
        icon: "gourmet",
        tip: "gourmet",
        catch4: ["旅で食べたあの味を、", "食べ歩き。"],
        lines: [
          ["歩いていると流れてくる", "いい匂いをたどって、", "灯りのついたお店を、", "店じまいの前に見つけます。"],
          ["レシピを持っている料理の", "お店に入って、", "食べながら問いに答えて", "写真を撮ると、", "図鑑に載ります。"],
          ["まだ持っていない料理は、", "窓からのぞいて覚えて、", "いつか食べに行きましょう。"],
        ],
        art: { id: "gourmet", alt: "旧市街の路地の席で、土鍋の料理をスマホで撮るあやと" },
        fig: { id: "gourmet", shot: "灯りのついた小さなお店の前。隣はまだ閉まったお店。右下に「入る」のボタン" },
      },
      {
        id: "photo",
        title: "名所写真家",
        icon: "photo",
        tip: "photo",
        catch4: ["島に建った名所を、", "塔の上からぱしゃり。"],
        lines: [
          ["旧市街の塔に登って、", "霧の中の好きな影に", "輪を重ねて離します。"],
          ["影が光ったときに", "うまく撮れると、", "図鑑に載って、", "写真素材が手に入ります。"],
          ["習熟度が上がるほど、", "撮れる名所と", "星の多い写真が", "増えていきます。"],
        ],
        art: { id: "photo", alt: "塔の上でカメラをのぞくあやと。下に、橋の架かる川と海辺の観覧車のある街" },
        fig: { id: "photo", shot: "展望の塔からの眺め。海の霧の中に名所の影が並び、金の輪が1つに重なっている" },
      },
      {
        id: "pet",
        title: "ペット",
        icon: "pet",
        tip: "pet",
        catch4: ["なでて、食べて、", "いっしょに島を歩こう。"],
        lines: [
          ["ペットの家で迎えた子は、", "着せ替えで選ぶと", "いっしょに島を歩きます。"],
          ["おなかがすいたら", "作った料理をあげて、", "なでたり、", "遊んだり。", "なかよくなるほど、", "芸も覚えます。"],
        ],
        art: { id: "pet", alt: "庭にしゃがんで、黒猫のピポの頭をなでるあやと" },
        fig: { id: "pet", shot: "ペットの家の画面。迎えた子の絵と、なでる・遊ぶなどのお世話のボタン" },
      },
    ],
  },
  {
    id: "day",
    title: "島の過ごし方",
    lines: [
      ["届いた旅の荷物を開けて、", "おみやげで一皿。", "島を離れる前に、", "次の街へ行っておく。"],
      ["急がなくて大丈夫。", "おみやげも", "仕上がった編集も、", "受け取りに来るまで", "待っています。"],
    ],
    art: { id: "evening", alt: "夕暮れの広場。ベンチでくつろぐあやとと、隣で眠る黒猫のピポ。乗り場にバスがとまっている" },
    shape: "folds",
    parts: [
      {
        id: "daily",
        title: "デイリー依頼",
        icon: "daily",
        tip: "daily",
        lines: [
          ["島の人から、", "毎日いくつか", "頼みごとが届きます。"],
          ["手伝うと、", "お礼にコインと", "島民経験値。", "気が向いたときだけで", "大丈夫です。"],
        ],
        fig: { id: "daily", shot: "デイリー依頼の画面。頼んだ人の顔と一言、頼みごと、もらえるものが並ぶ" },
      },
    ],
  },
  {
    id: "memory",
    title: "旅の思い出",
    lines: [
      ["売店で買い物をしたら、", "配信で買い出しをした日のこと。", "料理をしたら、", "台所に立った日のこと。"],
      ["物語がひとつ進むたびに、", "旅の写真と出来事が", "ひとつ届きます。", "メニューのアルバムで、", "いつでも見返せます。"],
    ],
    art: { id: "album", alt: "窓辺の机に開いた旅のアルバム。橋や雪山の写真が貼られ、案内鳥が次の一枚をくわえている" },
  },
  {
    id: "studio",
    title: "ショート編集所",
    tip: "studio",
    lines: [
      ["旅で集めた動画と写真の素材を入れると、", "順番に編集されて、", "仕上がるとコインになります。"],
      ["島を離れているあいだも", "編集は進みます。"],
      ["素材を入れたら、", "付箋に", "ショートの案を書いて貼ると、", "その日いちどだけ、", "入れてある編集が", "ぜんぶ仕上がります。"],
    ],
    art: { id: "studio", alt: "屋根裏の編集所で、黄色い付箋を掲げて喜ぶあやと。後ろの板に色とりどりの付箋" },
    fig: { id: "studio", shot: "ショート編集所の画面。編集中の枠と、入れる素材の絵" },
  },
  {
    id: "together",
    title: "みんなで育てる",
    tip: "coop",
    lines: [
      ["島では、", "いくつもの名所を", "いっしょに建てています。", "どの料理を作り、", "どの街へ行くかで、", "ぐんと進む名所がかわります。"],
      ["建った名所は塔から写真に撮れて、", "コンロや", "いちどに待てる旅の荷物も", "増えていきます。"],
    ],
    art: { id: "together", alt: "組んだ足場の中で建っていく石の門。島の人たちが力を合わせ、案内鳥が旗を運ぶ" },
    fig: { id: "coop", shot: "趣味の画面の島クエストの札。いま建てている名所の進みと、それぞれによく合う料理・街" },
  },
  {
    id: "tools",
    title: "島のくらしの道具",
    lines: [["ぜんぶ、", "右上のメニューか", "島の店にあります。", "使うときに", "のぞいてみてください。"]],
    shape: "folds",
    parts: [
      {
        id: "level",
        title: "島民レベル",
        icon: "level",
        tip: "level",
        lines: [
          ["島で遊ぶと", "島民経験値がたまって、", "島民レベルが上がります。"],
          ["お祝いにコインが届いて、", "新しい趣味も始まります。"],
          ["左右の矢印で、", "この先に待っているものも", "のぞけます。"],
        ],
        fig: { id: "level", shot: "島民レベルの画面。いまのレベルと、案内鳥の一言、次のレベルまでの帯" },
      },
      {
        id: "book",
        title: "図鑑",
        icon: "howto",
        tip: "book",
        lines: [
          ["作った料理・食べた料理・", "撮った名所・", "旅で見つけたもの・", "迎えた子が、", "趣味ごとの図鑑に載ります。"],
          ["残るのは、", "いちばん良い星。"],
          ["料理を押すと、", "あやとが配信で作った回も", "見られます。"],
        ],
        fig: { id: "book", shot: "クッキングの図鑑。作った料理の絵と星、まだ作っていない料理の影絵" },
      },
      {
        id: "bag",
        title: "持ち物",
        icon: "bag",
        lines: [
          ["食材・料理・", "動画と写真の素材・", "めずらしい品は、", "持ち物に入ります。"],
          ["料理は、", "食べると元気が戻ります。", "手に持って歩くのも", "楽しいですよ。"],
        ],
        fig: { id: "bag", shot: "持ち物の画面。食材・料理・素材の絵の格子" },
      },
      {
        id: "wear",
        title: "着せ替え",
        icon: "wear",
        tip: "wear",
        lines: [
          ["着せ替えで", "姿を選んで、", "図鑑に載せた料理や品、", "市場で買った品を", "手に持って歩けます。"],
          ["迎えた子を選ぶと、", "いっしょに島を歩きます。"],
        ],
        fig: { id: "wear", shot: "着せ替えの画面。上の大きな見本と、姿・手に持つもの・いっしょに歩く子の札" },
      },
      {
        id: "shop",
        title: "売店",
        icon: "store",
        tip: "shop",
        lines: [
          ["売店では食材を買えて、", "作った料理や集めたもの、", "旅で見つけためずらしい品は", "コインに換わります。"],
          ["アプリの棚には、", "あやとが作ったアプリが。", "旅や食べ歩き、", "撮影を助けてくれます。"],
        ],
        fig: { id: "shop", shot: "売店の画面。食材の格子とアプリの棚" },
      },
      {
        id: "recipe",
        title: "レシピ屋",
        icon: "cook",
        lines: [
          ["料理のレシピ、", "旅の行き先、", "お店で食べる料理が", "並ぶお店です。"],
          ["買った品の", "お話を聞き終えると、", "使えるようになりますよ。"],
          ["趣味のレベルが上がるたび、", "棚に新しい品が増えていきます。"],
        ],
      },
      {
        id: "market",
        title: "市場",
        icon: "market",
        tip: "market",
        lines: [
          ["市場には、", "ほかの人が売りに出した", "食材・料理・素材や、", "めずらしい品が並びます。"],
          ["買った料理やめずらしい品は、", "持っている間、", "着せ替えで手に持って歩けます。"],
          ["自分の品を出しておくと、", "売れたぶんのコインを", "あとで受け取れます。"],
        ],
        fig: { id: "market", shot: "市場の画面。売りに出す品を持ち物から選ぶところ" },
      },
    ],
  },
  {
    id: "help",
    title: "困ったとき",
    lines: [["つまずいたら、", "ここを見てください。"]],
    shape: "folds",
    parts: [
      {
        id: "next",
        title: "次に何をしたらいい？",
        lines: [
          ["画面の上に、", "次にすることが出ています。", "押すと、", "足あとが道を教えてくれます。"],
          ["もちろん、", "寄り道も", "大歓迎です。"],
        ],
      },
      {
        id: "route",
        title: "行きたい場所が見つからない",
        lines: [
          ["メニューの「行き方」で場所を選ぶと、", "足あとが道を教えてくれます。"],
          ["「自動で歩く」を押すと、", "そこまで歩いてくれます。"],
        ],
        fig: { id: "route", shot: "行き方の画面。島の場所の絵と名前が、地区ごとに並ぶ" },
      },
      {
        id: "tired",
        title: "元気がなくなった",
        lines: [["木を揺すったり", "土を掘ったりすると、", "元気が減ります。", "料理を食べるか、", "島の休む場所でひと休み。", "時間がたっても戻ります。"]],
      },
      {
        id: "save",
        title: "続きから遊びたい",
        lines: [["ログインすると、", "遊んだぶんが残ります。", "スマホでもパソコンでも、", "続きからどうぞ。"]],
      },
      {
        id: "heavy",
        title: "動きが重い・画面が止まった",
        lines: [["ほかのタブやアプリを閉じて、", "もう一度ひらいてみてください。", "ログインしていれば、", "遊んだぶんは残っています。"]],
      },
    ],
  },
];

/** 扉の絵（横長と、スマホの縦長） */
export const PLAY4_HERO: Art4 = { id: "cover", alt: "海に張り出した木の足場から島に手を振るあやと。迎えに飛んでくる案内鳥と、石畳の街が段々に重なる海の上の島" };
/** 扉の絵のスマホの縦長の置き場 */
export const PLAY4_HERO_TALL = "cover-tall";

/** 面の題（貼られたときの題） */
export const PLAY4_TITLE_TAIL = "あやとの旅を遊ぶ、のんびり島ぐらし";

/** h1 の下の1行 */
export const PLAY4_LEAD_PARTS = ["旅する配信者あやとの", "毎晩の配信から生まれた、", "のんびり暮らす島のゲームです。"];

/** 検索と、貼られたときの一文 */
export const PLAY4_DESCRIPTION =
  "旅する配信者あやとの配信から生まれた島で、旅歩き・料理・食べ歩き・撮影・ペットを楽しむ無料のブラウザゲーム「あやと島」の遊び方。配信で作った料理や旅先で見た名所が島に登場します。はじめ方、5つの趣味、島の過ごし方、困ったときの答えをまとめました。";

/** 面の終わりの一言（頭のボタンをもう1つ置く前） */
export const PLAY4_END_PARTS = ["さあ、", "あやとの旅の続きを", "いっしょに。"];

/** 画面の写しの置き場の一覧（章・節の順） */
export function play4Figs(): Fig4[] {
  return PLAY4_CHAPTERS.flatMap((c) => [c.fig, ...(c.parts ?? []).map((p) => p.fig)]).filter((f): f is Fig4 => !!f);
}

/** 描いた挿し絵の置き場の一覧（扉・章・節の順。`site/public/play/art/<id>.webp`） */
export function play4Arts(): string[] {
  return [
    PLAY4_HERO.id,
    PLAY4_HERO_TALL,
    ...PLAY4_CHAPTERS.flatMap((c) => [
      ...(c.art ? [c.art.id] : []),
      ...(c.pairs ?? []).flatMap((p) => [`pair-${p.id}-photo`, `pair-${p.id}-game`]),
      ...(c.parts ?? []).flatMap((p) => [
        ...(p.art ? [p.art.id] : []),
        ...(p.icon === "store" || p.icon === "market" ? [`mark-${p.icon}`] : []),
      ]),
    ]),
  ];
}

/** 「？」の字を持つ節（章か節）。名前 → 題と字 */
export function play4Tips(): Map<Tip4Id, { title: string; lines: readonly Line4[]; chapter: string }> {
  const out = new Map<Tip4Id, { title: string; lines: readonly Line4[]; chapter: string }>();
  for (const c of PLAY4_CHAPTERS) {
    /* 「みんなで育てる」の章は、画面では「島クエスト」の札（VU-20） */
    if (c.tip) out.set(c.tip, { title: TIP4_NAME[c.tip] ?? c.title, lines: c.lines, chapter: c.id });
    for (const p of c.parts ?? []) if (p.tip) out.set(p.tip, { title: p.title, lines: p.lines, chapter: p.id });
  }
  return out;
}

/** 「？」の名前が章の題と違うもの（画面の札の名前と同じ字にする） */
export const TIP4_NAME: Partial<Record<Tip4Id, string>> = { coop: "島クエスト" };

/** 節の id から、節を引く（「？」が節の字を借りるとき。`help4.ts`） */
export const play4Part = (id: string): Play4Part | undefined => PLAY4_CHAPTERS.flatMap((c) => c.parts ?? []).find((p) => p.id === id);

/** 字の塊をつないで、文の並びにする（「？」の吹き出しの字） */
export const joinLines4 = (lines: readonly Line4[]) => lines.map((l) => l.join("")).join("");
