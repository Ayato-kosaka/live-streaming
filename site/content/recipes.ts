/**
 * クッキング配信で作ってきた料理のスタンプ帳。
 * クッキングは「企画会議 → 買い出し → 調理」の3日構成が基本なので、
 * 関係する配信をまとめて `streams` に持つ。
 */
export type RecipeStream = { label: "企画会議" | "買い出し" | "調理" | "リベンジ" | "配信"; date: string; videoId: string; title: string };

/**
 * どんな料理か。
 *
 * 国だけで絞ると、25品がジョージアに固まっていて絞り込みの意味がない。
 * 「粉もの続きの週」「イワシで3日」のような、実際にあったかたよりは
 * 国ではなく料理の種類のほうに出るので、こちらの軸を足した。
 */
export type RecipeKind = "rice" | "meat" | "fish" | "flour" | "soup" | "side" | "sweet";

export const KINDS: { id: RecipeKind; label: string }[] = [
  { id: "rice", label: "ごはん・麺" },
  { id: "flour", label: "粉もの" },
  { id: "meat", label: "肉" },
  { id: "fish", label: "魚" },
  { id: "soup", label: "汁もの" },
  { id: "side", label: "副菜" },
  { id: "sweet", label: "甘いもの" },
];

export const kindLabel = (k: RecipeKind) => KINDS.find((x) => x.id === k)?.label ?? k;

export type Recipe = {
  slug: string;
  name: string;
  emoji: string;
  /**
   * スタンプに使うスプライト名（`site/public/sprites` の `dish-<品>`。一覧は `content/sprites.json`）。
   *
   * **1品につき1枚。同じ絵を2品で使わない。** スタンプ帳は「押した数だけ違う絵が並ぶ」から
   * 図鑑に見える。同じ皿が2つ並んだ瞬間、絵ではなく飾りになる。
   * 料理を足したら、その品の絵を1枚描く（`.claude/skills/chatgpt-image/` 10章）。ほかの品の絵を使い回さない。
   */
  icon: string;
  country: string; // countries.slug
  kind: RecipeKind;
  date: string; // 完成した日
  note: string;
  /** 現地の名前（料理名が日本語の言い換えのとき。島の料理図鑑・レシピ屋・かまどで名前の下に小さく出す） */
  local?: string;
  /**
   * 料理図鑑（島のくらし）で、作った料理のカードに出す一言（30〜40字）。配信で本当にあったことだけ（`note` と議事録から）。
   * 仕様は書かない。作っていない料理には出さない
   */
  line?: string;
  streams: RecipeStream[];
};

export const RECIPES: Recipe[] = [
  {
    slug: "egg-sandwich",
    name: "卵サンド",
    emoji: "🥪",
    icon: "dish-egg-sandwich",
    country: "uk",
    kind: "flour",
    date: "2025-02-03",
    note: "チェスターのホステルにコンロが無かったので、卵サンドで乗り切った回。",
    streams: [{ label: "調理", date: "2025-02-03", videoId: "u9jY4KyIHKQ", title: "キッチンにコンロ無かったけど、卵サンド食べてみた" }],
  },
  {
    slug: "roast-chicken",
    name: "丸鶏ロースト",
    emoji: "🍗",
    icon: "dish-roast-chicken",
    country: "uk",
    kind: "meat",
    date: "2025-02-10",
    note: "イギリスの鶏を丸ごと焼いた。ここからクッキング配信が本格化した。",
    streams: [
      { label: "買い出し", date: "2025-02-09", videoId: "5_zIl5EvcMo", title: "イギリスで鶏肉買いにいこー" },
      { label: "調理", date: "2025-02-10", videoId: "5D_7RU9cX8A", title: "イギリス鶏、丸ごと焼いたので食べていきまーす！" },
    ],
  },
  {
    slug: "tortilla",
    name: "トルティーヤ",
    emoji: "🌯",
    icon: "dish-tortilla",
    country: "belgium",
    kind: "flour",
    date: "2025-03-26",
    note: "リエージュで。スネちゃまの誕生日をお祝いしながら作った。",
    streams: [{ label: "調理", date: "2025-03-26", videoId: "mnI9zAyPBTU", title: "ベルギー🇧🇪リエージュでトルティーヤを作りました" }],
  },
  {
    slug: "garlic-tomato",
    name: "ニンニクましましましましましトマト",
    emoji: "🍅",
    icon: "dish-garlic-tomato",
    country: "azerbaijan",
    kind: "side",
    date: "2025-07-06",
    note: "名前がそのまま料理名になった一品。ましが5回。",
    streams: [{ label: "調理", date: "2025-07-06", videoId: "9Q1ghbbZDqs", title: "アゼルバイジャン🇦🇿でニンニクましましましましましトマト作りました" }],
  },
  {
    slug: "az-salad",
    name: "アゼルバイジャン風サラダ",
    emoji: "🥗",
    icon: "dish-az-salad",
    country: "azerbaijan",
    kind: "side",
    date: "2025-07-16",
    note: "現地の食べ方を真似して作ったサラダ。",
    streams: [{ label: "調理", date: "2025-07-16", videoId: "MS6fQfPDsDo", title: "アゼルバイジャン🇦🇿風サラダ作りました" }],
  },
  {
    slug: "az-curry",
    name: "アゼルバイジャン風チキン無水スパイスカレー",
    emoji: "🍛",
    icon: "dish-az-curry",
    country: "azerbaijan",
    kind: "soup",
    date: "2025-07-17",
    note: "水を使わないカレー。スパイスは現地のマーケットで揃えた。",
    streams: [{ label: "調理", date: "2025-07-17", videoId: "_0MiXG6Qwsw", title: "アゼルバイジャン🇦🇿風チキン無水スパイスカレー作りました" }],
  },
  {
    slug: "gyoza",
    name: "水餃子",
    emoji: "🥟",
    icon: "dish-gyoza",
    country: "georgia",
    kind: "rice",
    date: "2025-07-22",
    note: "皮から作った水餃子。ジョージアにはヒンカリという似た料理がある。",
    streams: [{ label: "調理", date: "2025-07-22", videoId: "YkGHXQywuUE", title: "ジョージア🇬🇪で水餃子作りました" }],
  },
  {
    slug: "carbonara",
    name: "カルボナーラ",
    emoji: "🍝",
    icon: "dish-carbonara",
    country: "georgia",
    kind: "rice",
    date: "2025-08-05",
    note: "買い出しと調理を2日に分けた、いまの3日構成の原型。",
    streams: [
      { label: "買い出し", date: "2025-08-04", videoId: "aL_ApWXgWoM", title: "カルボナーラの具材買いに行こ！" },
      { label: "調理", date: "2025-08-05", videoId: "GIyGaIhXt2M", title: "カルボナーラつくろぞーー" },
    ],
  },
  {
    slug: "russian-soup",
    name: "ロシア風鶏野菜スープ",
    emoji: "🍲",
    icon: "dish-russian-soup",
    country: "georgia",
    kind: "soup",
    date: "2025-10-13",
    note: "「作ってみたい」から翌日に実際に作った回。",
    streams: [
      { label: "企画会議", date: "2025-10-12", videoId: "JhnGIj_w3Is", title: "ロシア風野菜スープとやらを作ってみたい！" },
      { label: "調理", date: "2025-10-13", videoId: "fguIWqpU7xA", title: "【雑談】ロシア風鶏野菜スープができました" },
    ],
  },
  {
    slug: "kebab",
    name: "ケバブ",
    emoji: "🥙",
    icon: "dish-kebab",
    country: "georgia",
    kind: "meat",
    date: "2026-02-17",
    note: "バトゥミ最終日の深夜に作った。",
    streams: [{ label: "調理", date: "2026-02-17", videoId: "hnVwWLDS6B8", title: "ケバブ作る" }],
  },
  {
    slug: "shkmeruli-pasta",
    name: "シュクメルリパスタ",
    emoji: "🧄",
    icon: "dish-shkmeruli-pasta",
    country: "georgia",
    kind: "rice",
    date: "2026-04-17",
    note: "1回目は失敗した。翌日リベンジして大食いした、珍しい2部作。",
    streams: [
      { label: "調理", date: "2026-04-16", videoId: "K3Ox6Yf0LWc", title: "【失敗】シュクメルリパスタ作って大食いして見た" },
      { label: "リベンジ", date: "2026-04-17", videoId: "xTRLyM9Pzxg", title: "今度こそシュクメルリパスタ作って大食いして見た" },
    ],
  },
  {
    slug: "tomato-chicken-rice",
    name: "トマトチキンライス",
    emoji: "🍚",
    icon: "dish-tomato-chicken-rice",
    country: "armenia",
    kind: "rice",
    date: "2026-05-16",
    note: "アルメニアの宿のキッチンで。",
    streams: [{ label: "調理", date: "2026-05-16", videoId: "AZwmL3H25TA", title: "アルメニアでトマトチキンライス作ります" }],
  },
  {
    slug: "french-toast",
    name: "ジョージア風フレンチトースト",
    emoji: "🍞",
    icon: "dish-french-toast",
    country: "georgia",
    kind: "flour",
    date: "2026-05-25",
    note: "材料探しにマーケットへ行くところから3本立てになった回。",
    streams: [
      { label: "買い出し", date: "2026-05-24", videoId: "nzf06yFqIkk", title: "ジョージア風フレンチトーストの材料探しにマーケットいきます" },
      { label: "調理", date: "2026-05-25", videoId: "_Azl32caALw", title: "ジョージア風フレンチトースト作るで！" },
    ],
  },
  {
    slug: "az-pilaf",
    name: "アゼルバイジャン風ピラフ",
    emoji: "🍛",
    icon: "dish-az-pilaf",
    country: "georgia",
    kind: "rice",
    date: "2026-06-02",
    note: "アゼルバイジャンで食べた味を、ジョージアで再現した。",
    streams: [{ label: "調理", date: "2026-06-02", videoId: "A-gx1RqF0Cg", title: "アゼルバイジャン風ピラフ作ります！" }],
  },
  {
    slug: "okonomiyaki",
    name: "ジョージア風お好み焼き",
    emoji: "🥞",
    icon: "dish-okonomiyaki",
    country: "georgia",
    kind: "flour",
    date: "2026-06-12",
    note: "ソースから自作した。前日にソース作りの回がある。",
    streams: [
      { label: "買い出し", date: "2026-06-11", videoId: "SuG4RSzvQ0U", title: "ジョージア風お好み焼きソース作ろうか！" },
      { label: "調理", date: "2026-06-12", videoId: "7msFTwtmLrE", title: "ジョージア風お好み焼きを作ります！" },
    ],
  },
  {
    slug: "tempura",
    name: "ジョージア風天ぷら",
    emoji: "🍤",
    icon: "dish-tempura",
    country: "georgia",
    kind: "side",
    date: "2026-06-19",
    note: "企画会議から始まった天ぷら。",
    streams: [
      { label: "企画会議", date: "2026-06-17", videoId: "tKLZa989tCs", title: "ジョージア風天ぷらの企画会議や" },
      { label: "調理", date: "2026-06-19", videoId: "Q3f5230slnk", title: "ジョージアで天ぷら作ります" },
    ],
  },
  {
    slug: "kamatama-udon",
    name: "ジョージア風釜玉チーズうどん",
    emoji: "🍜",
    icon: "dish-kamatama-udon",
    country: "georgia",
    kind: "rice",
    date: "2026-06-26",
    note: "麺から打った。ジョージアのチーズと合わせた変化球。",
    streams: [
      { label: "買い出し", date: "2026-06-25", videoId: "baIpMjZRFpE", title: "ジョージアでうどんの麺作ります" },
      { label: "調理", date: "2026-06-26", videoId: "p6dOZMX2lAE", title: "ジョージア風釜玉チーズうどん作ります" },
    ],
  },
  {
    slug: "compote",
    name: "ジョージア風コンポート",
    emoji: "🍑",
    icon: "dish-compote",
    country: "georgia",
    kind: "sweet",
    date: "2026-07-02",
    note: "タイトルが「ジョジアデコンポトツクル」だった回。",
    streams: [{ label: "調理", date: "2026-07-02", videoId: "pcATx8Qq4s8", title: "ジョジアデコンポトツクル" }],
  },
  {
    slug: "galette",
    name: "ジョージア風ガレット",
    emoji: "🥞",
    icon: "dish-galette",
    country: "georgia",
    kind: "flour",
    date: "2026-07-03",
    note: "翌日のクレープと合わせて2日連続の粉物。",
    streams: [{ label: "調理", date: "2026-07-03", videoId: "4uICARYwXbY", title: "ジョージア風ガレット作ります！" }],
  },
  {
    slug: "crepe",
    name: "ジョージア風クレープ",
    emoji: "🥐",
    icon: "dish-crepe",
    country: "georgia",
    kind: "flour",
    date: "2026-07-04",
    note: "ガレットの翌日。甘い方。",
    streams: [{ label: "調理", date: "2026-07-04", videoId: "zQJSiKL0D3U", title: "ジョージア風クレープ作ります！" }],
  },
  {
    slug: "korokke",
    name: "ジョージア風コロッケ",
    emoji: "🥔",
    icon: "dish-korokke",
    country: "georgia",
    kind: "side",
    date: "2026-07-09",
    note: "たねを作る日と揚げる日で分けた。",
    streams: [
      { label: "買い出し", date: "2026-07-08", videoId: "I5O7KhOAuV0", title: "ジョージア風コロッケのたねつくる" },
      { label: "調理", date: "2026-07-09", videoId: "e-UXOUdzTLU", title: "ジョージア風コロッケの作るで！" },
    ],
  },
  {
    slug: "nanban-5",
    name: "ジョージア風南蛮漬け5種",
    emoji: "🐟",
    icon: "dish-nanban-5",
    country: "georgia",
    kind: "fish",
    date: "2026-07-16",
    note: "タレを作る日、漬ける日、食べる日の3日がかり。5種類を食べ比べた。",
    streams: [
      { label: "企画会議", date: "2026-07-14", videoId: "uTgvBEi0FsM", title: "ジョージア風南蛮漬け5種のタレ作ります" },
      { label: "買い出し", date: "2026-07-15", videoId: "yftA1HCSLiQ", title: "ジョージア風南蛮漬け5種の浸けます！" },
      { label: "調理", date: "2026-07-16", videoId: "c6FFPcY8Tac", title: "ジョージア風南蛮漬け5種をついに食べます！" },
    ],
  },
  {
    slug: "iwashi-hiyashi",
    name: "イワシの冷やし中華",
    emoji: "🍜",
    icon: "dish-iwashi-hiyashi",
    country: "georgia",
    kind: "rice",
    date: "2026-07-22",
    note: "「ジョージアイワシ祭り」3連戦の1日目。",
    streams: [
      { label: "企画会議", date: "2026-07-21", videoId: "n-BJIqSuH9M", title: "ジョージアでクッキング企画会議や！" },
      { label: "調理", date: "2026-07-22", videoId: "lAzVgZ_DdTw", title: "ジョージアでイワシの冷やし中華作ります！" },
    ],
  },
  {
    slug: "iwashi-shioyaki",
    name: "イワシの塩焼き",
    emoji: "🐟",
    icon: "dish-iwashi-shioyaki",
    country: "georgia",
    kind: "fish",
    date: "2026-07-23",
    note: "イワシ祭り2日目。いちばんシンプルな食べ方。",
    streams: [{ label: "調理", date: "2026-07-23", videoId: "SQXQOF1_Qhg", title: "ジョージアでイワシの塩焼き作ります！" }],
  },
  {
    slug: "iwashi-paella",
    name: "イワシのパエリア",
    emoji: "🥘",
    icon: "dish-iwashi-paella",
    country: "georgia",
    kind: "rice",
    date: "2026-07-24",
    note: "イワシ祭り最終日。3日間イワシを食べ続けた。",
    streams: [{ label: "調理", date: "2026-07-24", videoId: "EjRXQuzubLo", title: "ジョージアイワシ祭り最終日！イワシのパエリア作ります！" }],
  },
  {
    slug: "tamagoyaki",
    name: "卵焼きと酢の物",
    emoji: "🍳",
    icon: "dish-tamagoyaki",
    country: "georgia",
    kind: "side",
    date: "2026-07-30",
    note: "翌日の唐揚げ定食の副菜を先に作った回。",
    streams: [{ label: "調理", date: "2026-07-30", videoId: "Z0AI9LY0Z2U", title: "卵焼きと酢の物つくろーー！" }],
  },
  {
    slug: "karaage-teishoku",
    name: "唐揚げ定食",
    emoji: "🍱",
    icon: "dish-karaage-teishoku",
    country: "georgia",
    kind: "meat",
    date: "2026-07-31",
    note: "「本気のクッキング」と銘打った定食一式。",
    streams: [{ label: "調理", date: "2026-07-31", videoId: "ZcchwhRE_Ks", title: "本気のクッキングや！！唐揚げ定食つくるぞ！！" }],
  },
  {
    slug: "acqua-pazza",
    name: "アクアパッツァ",
    emoji: "🐠",
    icon: "dish-acqua-pazza",
    country: "georgia",
    kind: "fish",
    date: "2026-08-07",
    note: "カズベキの山の宿で作った。買い出しの日から2日がかり。",
    streams: [
      { label: "買い出し", date: "2026-08-06", videoId: "jwh1FeaQwzE", title: "カズベキでアクアパッツァの材料買います" },
      { label: "調理", date: "2026-08-07", videoId: "dkmw3DHDMX4", title: "カズベキでアクアパッツァつくるぞー！" },
    ],
  },
  {
    slug: "margherita",
    name: "マルゲリータピザ",
    emoji: "🍕",
    icon: "dish-margherita",
    country: "georgia",
    kind: "flour",
    date: "2026-08-14",
    note: "生地から。買い出しの日も配信した。",
    streams: [
      { label: "買い出し", date: "2026-08-13", videoId: "mXs3RCOS1JQ", title: "マルゲリータピザの材料買いに行こ" },
      { label: "調理", date: "2026-08-14", videoId: "9WpNkeeUWs0", title: "マルゲリータピザのつくるぞ！！" },
    ],
  },
  {
    slug: "german-potato",
    name: "ジョージア風ジャーマンポテト",
    emoji: "🥔",
    icon: "dish-german-potato",
    country: "georgia",
    kind: "side",
    date: "2026-08-19",
    note: "「どーやってつくろ」から始まった回。",
    streams: [{ label: "調理", date: "2026-08-19", videoId: "aymUG1Q0Kec", title: "ジョージア風ジャーマンポテトどーやってつくろ！" }],
  },
  {
    slug: "fruit-juice",
    name: "ジョージア風フルーツジュース",
    emoji: "🧃",
    icon: "dish-fruit-juice",
    country: "georgia",
    kind: "sweet",
    date: "2026-08-20",
    note: "市場のフルーツを絞った。",
    streams: [{ label: "調理", date: "2026-08-20", videoId: "qMmJYgQww8Y", title: "ジョージア風フルーツジュースつくろ！" }],
  },
  {
    slug: "ojakhuri",
    name: "オジャフリ",
    emoji: "🍖",
    icon: "dish-ojakhuri",
    country: "georgia",
    kind: "meat",
    date: "2026-08-21",
    note: "ジョージアの家庭料理。肉とじゃがいもを一緒に炒める。",
    streams: [{ label: "調理", date: "2026-08-21", videoId: "xo1eYfB4RyU", title: "ジョージア料理オジャフリつくろーー！！" }],
  },
  {
    slug: "takikomi-gohan",
    name: "炊き込みご飯",
    emoji: "🍙",
    icon: "dish-takikomi-gohan",
    country: "georgia",
    kind: "rice",
    date: "2026-08-28",
    note: "1回の配信で3品つくった日の1品目。炊飯器の水加減が多めで、やわらかめに炊き上がった。",
    streams: [{ label: "調理", date: "2026-08-28", videoId: "YjiWI5reVCo", title: "ジョージアで炊き込みご飯、茶碗蒸し、ポトフ作ります" }],
  },
  {
    slug: "chawanmushi",
    name: "茶碗蒸し",
    emoji: "🍮",
    icon: "dish-chawanmushi",
    country: "georgia",
    kind: "side",
    date: "2026-08-28",
    note: "だしの代わりにカップラーメンのスープで作った。ちゃんと固まった。",
    streams: [{ label: "調理", date: "2026-08-28", videoId: "YjiWI5reVCo", title: "ジョージアで炊き込みご飯、茶碗蒸し、ポトフ作ります" }],
  },
  {
    slug: "pot-au-feu",
    name: "ポトフ",
    emoji: "🥬",
    icon: "dish-pot-au-feu",
    country: "georgia",
    kind: "soup",
    date: "2026-08-28",
    note: "3品目。傷みかけたじゃがいもを入れるかどうかでチャットが割れた。キャベツは手でちぎって鍋へ。",
    streams: [{ label: "調理", date: "2026-08-28", videoId: "YjiWI5reVCo", title: "ジョージアで炊き込みご飯、茶碗蒸し、ポトフ作ります" }],
  },
  {
    slug: "oshinko",
    name: "おしんこ",
    emoji: "🥒",
    icon: "dish-oshinko",
    country: "georgia",
    kind: "side",
    date: "2026-09-03",
    note: "きゅうりとキャベツの塩漬け。翌日のチキンカツのために、かたいパンから生パン粉も作った。",
    streams: [{ label: "調理", date: "2026-09-03", videoId: "5-1bHix5X1s", title: "おしんこつくろかーー！！" }],
  },
  {
    slug: "chicken-katsu-don",
    name: "チキンカツとじ丼",
    emoji: "🥩",
    icon: "dish-chicken-katsu-don",
    country: "georgia",
    kind: "rice",
    date: "2026-09-04",
    note: "衣づけに卵ではなくマヨネーズを使った回。前の日に漬けたおしんこを添えて食べた。",
    streams: [{ label: "調理", date: "2026-09-04", videoId: "TGO_a-3ZwHM", title: "チキンカツトジ丼作ります！重大発表もあるよん" }],
  },
  {
    slug: "pepper-pot-au-feu",
    name: "胡椒のポトフ",
    emoji: "🍲",
    icon: "dish-pepper-pot-au-feu",
    country: "georgia",
    kind: "soup",
    date: "2026-09-09",
    note: "スリランカと日本のコラボでつくった鍋。レンズ豆・鶏・にんじん・じゃがいもを胡椒でまとめて、チャットでは「洋風サムゲタン」と呼ばれた。",
    streams: [{ label: "調理", date: "2026-09-09", videoId: "l5ODV6hfCLQ", title: "北欧旅まであと２日！トトロクッキング！" }],
  },
  {
    slug: "karaage",
    name: "唐揚げ",
    emoji: "🍗",
    icon: "dish-karaage",
    country: "georgia",
    kind: "meat",
    date: "2026-09-10",
    note: "片栗粉も小麦粉も無いまま揚げたので、チャットでは「唐揚げもとい揚げ鳥」と呼ばれた。ジョージア最後のクッキングで、きゅうりのキューちゃんも一緒に漬けた。",
    streams: [{ label: "調理", date: "2026-09-10", videoId: "MLFOSFG_Y80", title: "北欧旅まであと1日！最後のクッキング！！" }],
  },
  {
    slug: "assassins-pasta",
    name: "暗殺者のパスタ",
    emoji: "🍝",
    icon: "dish-assassins-pasta",
    country: "albania",
    kind: "rice",
    date: "2026-10-06",
    note: "フライパン1つで、トマトのスープを少しずつ足しながら麺を焼きつける。IH の火力が足りずお湯はケトルで沸かした。作りかたは、見ている人が代わるがわる教えてくれた。",
    line: "作りかたは、見ている人が代わるがわる教えてくれた",
    streams: [
      { label: "調理", date: "2026-10-06", videoId: "GRd0d7d7Ngg", title: "遂に遂に遂に遂に遂に遂に遂に遂に遂に遂に遂に遂に遂に遂に遂に暗殺者のパスタ" },
    ],
  },
  {
    slug: "choco-cheesecake",
    name: "チョコチーズケーキ",
    emoji: "🍰",
    icon: "dish-choco-cheesecake",
    country: "albania",
    kind: "sweet",
    date: "2026-10-09",
    note: "前の日の買い出しではクリームチーズが見つからず、店を変えて手に入れた。土台はチョコのコーンフレークを袋に入れて叩き、トルココーヒーの鍋の底で潰して、ヌテラで固めた。泡立て器が無いので材料はコップで混ぜ、焼いたのは電子レンジ。",
    line: "見た目は「茶碗蒸しみたい」、味は「想像の500倍うまい」",
    streams: [
      { label: "買い出し", date: "2026-10-08", videoId: "0BqO781Gq2Q", title: "アルバニアでチーズケーキの材料買いに行こー！！" },
      { label: "調理", date: "2026-10-09", videoId: "yGEacTlskmY", title: "アルバニアでチーズケーキつくろか！" },
    ],
  },
  {
    slug: "chicken-cream-stew",
    name: "チキンクリームシチュー",
    emoji: "🥣",
    icon: "dish-chicken-cream-stew",
    country: "north-macedonia",
    kind: "soup",
    date: "2026-10-16",
    note: "企画会議のルーレットで決まったのはクラムチャウダーだったが、買い出しであさりが見つからなかった。骨つきの手羽先を茹でた汁をスープにして、バターと小麦粉からルゥを手作りし、クリームシチューになった。コンソメのつもりで買った袋の中身はパスタで、それもそのまま鍋に入れた。",
    line: "コンソメのつもりで買った袋の中身はパスタ。それも鍋に入れた",
    streams: [
      { label: "企画会議", date: "2026-10-15", videoId: "CKJvprUMOgA", title: "北マケドニアで今週の企画会議や！" },
      { label: "調理", date: "2026-10-16", videoId: "E2oGYjnVQSA", title: "北マケドニアでグラムチャウダー作ります" },
    ],
  },
  {
    slug: "cheese-olive-focaccia",
    name: "チーズオリーブフォカッチャ",
    emoji: "🫓",
    icon: "dish-cheese-olive-focaccia",
    country: "north-macedonia",
    kind: "flour",
    date: "2026-10-22",
    note: "フライパン1つで作るワンパンフォカッチャ。強力粉もはかりも無く、発酵がうまく進まずに何度もやり直して3時間かかった。入れそびれたオリーブは、焼く前に指で開けた穴へ押し込んだ。",
    line: "発酵がうまく進まず、3時間かかったワンパンフォカッチャ",
    streams: [
      { label: "買い出し", date: "2026-10-21", videoId: "0upPnKMc5po", title: "北マケドニアでフライパンパンパン作りの作戦会議&買い出しや" },
      { label: "調理", date: "2026-10-22", videoId: "VusdZVyjgjQ", title: "北マケドニアでチーズオリーブフォカッチャつくろー！" },
    ],
  },
  {
    slug: "olive-margherita",
    name: "オリーブのマルゲリータ",
    emoji: "🍕",
    icon: "dish-olive-margherita",
    country: "north-macedonia",
    kind: "flour",
    date: "2026-10-26",
    note: "生地は、スーパーで買った半分焼いてある冷凍のもの。ニンニクをオリーブオイルで炒めてトマトを煮つめたソースを塗り、オリーブとモッツァレラを乗せた。オーブンに入れるときは、ピザの世界チャンピオンの掛け声「バーイバーイ」をまねた。",
    line: "オーブンに入れるときは、掛け声「バーイバーイ」をまねた",
    streams: [
      { label: "調理", date: "2026-10-26", videoId: "814E2V_257A", title: "🇲🇰北マケドニアでマルゲリータピザつくろ！" },
    ],
  },
  {
    slug: "hottarakashi-bread",
    name: "ほったらかしパン",
    emoji: "🥖",
    icon: "dish-hottarakashi-bread",
    country: "north-macedonia",
    kind: "flour",
    date: "2026-10-30",
    note: "はかりが無く、500mlのペットボトルとコップに水を移し替えて強力粉300gを割り出した。一晩ねかせた生地をプレーンとオリーブ入りの2本に焼き、鉄板に移すときに潰したプレーンは中が詰まったが、焼き上がりに本人は「パン屋さんすぎる」と叫んだ。",
    line: "焼き上がりに、本人は「パン屋さんすぎる」と叫んだ",
    streams: [
      { label: "買い出し", date: "2026-10-29", videoId: "urwD3EmjTxs", title: "🇲🇰北マケドニアのほったらかしパン&アヒージョの準備や！" },
      { label: "配信", date: "2026-10-30", videoId: "nb2Cg9rmlM0", title: "🇲🇰北マケドニアのほったらかしパンの一次発酵の経過確認や！" },
      { label: "配信", date: "2026-10-30", videoId: "C_AABuDPw1c", title: "🇲🇰北マケドニアのほったらかしパンの二次発酵や！" },
      { label: "調理", date: "2026-10-30", videoId: "28Tcc0c5sNE", title: "🇲🇰北マケドニアのほったらかしパン&アヒージョつくるぞー！！！" },
    ],
  },
  {
    slug: "ajillo",
    name: "アヒージョ",
    emoji: "🍄",
    icon: "dish-ajillo",
    country: "north-macedonia",
    kind: "meat",
    date: "2026-10-30",
    note: "パンが焼けるのを待つあいだに、ChatGPT に聞いた作りかたで仕込んだ。ピーマンはやめてマッシュルームにし、鶏肉とフライドポテトのように切ったじゃがいもをニンニクのオリーブオイルで煮て、焼きたてのパンにつけて食べた。",
    line: "パンが焼けるのを待つあいだに仕込み、焼きたてのパンにつけた",
    streams: [
      { label: "買い出し", date: "2026-10-29", videoId: "urwD3EmjTxs", title: "🇲🇰北マケドニアのほったらかしパン&アヒージョの準備や！" },
      { label: "調理", date: "2026-10-30", videoId: "28Tcc0c5sNE", title: "🇲🇰北マケドニアのほったらかしパン&アヒージョつくるぞー！！！" },
    ],
  },
  {
    slug: "raisin-walnut-bread",
    name: "レーズンくるみパン",
    emoji: "🍞",
    icon: "dish-raisin-walnut-bread",
    country: "north-macedonia",
    kind: "flour",
    date: "2026-11-02",
    note: "前の日にこねて丸一日発酵させた生地に、オーブンでローストしたくるみと、ぬるま湯で戻したレーズンを混ぜて焼いた。フランス語のパンの動画を ChatGPT に通訳させながらまねて、焼き上がりは外がカリカリ、硬さは本人いわく「靴みたい」。",
    line: "外はカリカリ、硬さは本人いわく「靴みたい」",
    streams: [
      { label: "調理", date: "2026-11-02", videoId: "nRsDFgZmBqQ", title: "🇲🇰北マケドニアでレーズンくるみパンつくっちゃおかなーーー" },
    ],
  },
  {
    slug: "tavce-gravce",
    name: "白インゲンのトマトグラタン",
    emoji: "🫘",
    icon: "dish-tavce-gravce",
    country: "north-macedonia",
    kind: "side",
    date: "2026-11-09",
    note: "企画会議のルーレットで当たったのは、前に店で食べた北マケドニアの家庭料理タヴチェ・グラフチェ。じっくりゆでた白インゲンを玉ねぎとニンニク、パプリカパウダー、トマトで煮て、浅い耐熱皿が無いので小さな鍋ごと200度のオーブンで焼いた。食べてみると、本人いわく「パプリカパウダー煮込みグラタン」。",
    local: "タヴチェ・グラフチェ",
    line: "食べてみると、本人いわく「パプリカパウダー煮込みグラタン」",
    streams: [
      { label: "企画会議", date: "2026-11-06", videoId: "O2rMcC78ADg", title: "🇲🇰北マケドニアが久々に晴れたぞーー" },
      { label: "調理", date: "2026-11-09", videoId: "WiSPWzjqZZA", title: "🇲🇰北マケドニアの白インゲントマトグラタンつくろか！！" },
    ],
  },
  {
    slug: "biryani",
    name: "ビリヤニ",
    emoji: "🍛",
    icon: "dish-biryani",
    country: "bulgaria",
    kind: "rice",
    date: "2026-11-18",
    note: "前に一人で作って米が硬く味も薄かった失敗を洗い出し、鶏肉をヨーグルトとスパイスで一晩漬け、浸水させた米を炒めた玉ねぎと鶏肉の上に平らに重ねて炊いた。コンソメを入れ忘れて途中で水に溶いて足し、底はべちゃっとしたものの、ひと口目は本人いわく「お店の味や」。",
    line: "底はべちゃっとしたけれど、ひと口目は「お店の味や」",
    streams: [
      { label: "企画会議", date: "2026-11-16", videoId: "2EKBYEnv850", title: "🇧🇬ブルガリアの温泉みに行こか！" },
      { label: "調理", date: "2026-11-18", videoId: "sOvaH0tBzSg", title: "🇧🇬ブルガリアのビリヤニつくります！" },
    ],
  },
  {
    slug: "chicken-couscous",
    name: "チキンクスクス",
    emoji: "🥘",
    icon: "dish-chicken-couscous",
    country: "romania",
    kind: "rice",
    date: "2026-11-27",
    note: "前の晩に雨で買い出しができず、品目だけ決めた北アフリカのクスクスに、鶏肉と玉ねぎ・にんじん・ピーマンとパプリカをトマトペーストとスパイスで煮たスープを添えた。クスクスは芯が残ってレンジにかけると塊になったが、スープは本人いわく「お店の味」。",
    line: "クスクスは塊になったけれど、スープは「お店の味」",
    streams: [
      { label: "企画会議", date: "2026-11-26", videoId: "oMPiUcccEJs", title: "🇷🇴ルーマニアでクッキング配信の準備しよか" },
      { label: "調理", date: "2026-11-27", videoId: "9znUNPkikBQ", title: "🇷🇴ルーマニアでクスクスつくります" },
    ],
  },
  {
    slug: "chicken-sukiyaki",
    name: "鶏肉のすき焼き",
    emoji: "🍲",
    icon: "dish-chicken-sukiyaki",
    country: "romania",
    kind: "meat",
    date: "2026-12-02",
    note: "牛肉は高いので鶏肉、砂糖のかわりに蜂蜜で作った、はじめてのすき焼き。白菜・長ねぎ・もみじ形のにんじん・白滝のかわりの春雨を入れ、ご飯は鍋で3合炊いた。醤油を入れすぎて慌てたが、蜂蜜で立て直して「めっちゃ美味しい」と完食。現地の友人の家のキッチンで作った。",
    line: "醤油を入れすぎて慌てたけれど、蜂蜜で立て直して完食",
    streams: [
      { label: "買い出し", date: "2026-12-01", videoId: "MozFyJWAoBs", title: "🇷🇴ルーマニアの建国記念日なので、軍事博物館行きます&アジアスーパー" },
      { label: "調理", date: "2026-12-02", videoId: "sM7InNg3vA0", title: "🇷🇴ルーマニアですき焼き作って友達にカッコつけたい" },
    ],
  },
  {
    slug: "chicken-curry",
    name: "チキンカレー",
    emoji: "🍛",
    icon: "dish-chicken-curry",
    country: "romania",
    kind: "rice",
    date: "2026-12-03",
    note: "旧市街のアジアの食材店で買った辛口のルーで作った、日本式のチキンカレー。隠し味は蜂蜜。ご飯は鍋で炊き、水加減はチャットに止められながら直した。すき焼きの翌日、同じ友人と作って食べた。",
    line: "隠し味は蜂蜜。すき焼きの翌日、同じ友人と作って食べた",
    streams: [
      { label: "買い出し", date: "2026-12-01", videoId: "MozFyJWAoBs", title: "🇷🇴ルーマニアの建国記念日なので、軍事博物館行きます&アジアスーパー" },
      { label: "調理", date: "2026-12-03", videoId: "PVvrm5ddR3M", title: "🇷🇴ルーマニアで現地民にカレー作って感動させたい" },
    ],
  },
];

export const recipeBySlug = (slug: string) => RECIPES.find((r) => r.slug === slug);

/**
 * 何日がかりだったか。**配信の本数ではなく、日で数える。**
 * ほったらかしパンは 10/30 に発酵を見る回・二次発酵の回・焼く回の3本を回したので、
 * 本数で数えると2日の品が「4日がかり」になる。
 */
export const recipeDays = (r: Recipe) => new Set(r.streams.map((s) => s.date)).size;

/**
 * 料理のために回した配信の本数。**同じ配信を2品で数えない。**
 * 1本で何品も作った日（2026-08-28 の3品、2026-10-30 のパンとアヒージョ）は、
 * どの品の `streams` にも同じ配信が入っている。足し合わせると、その日のぶんだけ多く出る。
 */
export const COOKING_STREAMS = new Set(RECIPES.flatMap((r) => r.streams.map((s) => s.videoId))).size;

/**
 * 何品目か。図鑑の番号にあたる。
 * 作った順（古い順）に1から振る。あとから料理が増えても、
 * 前に押したスタンプの番号は変わらない。
 */
const ORDER = [...RECIPES].sort((a, b) => (a.date < b.date ? -1 : 1)).map((r) => r.slug);
export const recipeNo = (slug: string) => ORDER.indexOf(slug) + 1;
