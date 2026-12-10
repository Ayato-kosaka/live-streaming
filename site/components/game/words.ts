/**
 * **遊ぶ層の字。** 断られた理由・施設の名前・「？」の説明・持ち物の名前・残り時間の言いかたを、1か所で持つ。
 *
 * 書くのは**その人がこれから何をするか**だけ（`docs/island-standards.md` §6）。
 * 時計がどこにあるか、誰が決めるか、のような仕組みの話はしない。絵文字は使わない。
 *
 * 声は2つに分ける（日本語の手引き P7）:
 * - **帯（`WHY` など、島の上の1行）は案内鳥の声。** ひらがな多め、語尾は「〜よ」「〜ね」「〜しよう」
 * - **「？」の説明（`HELP`）は、です・ます で2〜3文。** 数の仕組み（手数料・倍率・★の回数の表）は書かない
 *
 * **1つのものは1つの名前で呼ぶ**（P4）。施設の名前は `NAMES` から引き、パネルの見出し・島の札・
 * メニューのタイル・案内のことばで同じ字にする。
 */

import { ERRAND_TIERS, MARKET, MATERIALS, findHobby, type HobbyId, type ItemKey, type MaterialId, type Me, type Why } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { dishArt, materialArt } from "./art";

/**
 * 施設とパネルの名前（日本語の手引き 4章の用語の表）。第2版（G-136・G-139）の名前:
 * かまど広場・種の小屋・動物病院・野鳥の巣箱（野鳥が住む）。メニューのタイルは 持ち物・野鳥冒険・園芸手帳・
 * クッキング・ペット・建築観察・遊び方（G-139）
 */
export const NAMES = {
  kitchen: "かまど広場",
  farm: "畑",
  market: "市場",
  recipe: "レシピ屋",
  /* 冒険の入口と板の名前。「おつかい鶏」から改めた（あやと 2026-12-09「おつかい鶏って変な名前ですね。野鳥冒険に揃えましょう」。G-153）。
     出かける鳥そのものは「野鳥」（`HEN_NAME`） */
  errand: "野鳥冒険",
  seed: "種の小屋",
  vet: "動物病院",
  petshop: "ペット屋",
  coop: "野鳥の巣箱",
  bag: "持ち物",
  book: "料理図鑑",
  quest: "建築観察",
  wear: "きせかえ小屋",
  menu: "メニュー",
  route: "行き方",
  howto: "遊び方",
} as const;

/** 趣味のメニューの名前（G-139。園芸は「園芸手帳」）。レベルの1枚・札の頭は `HOBBY_NAME`（`HOBBIES` の名前） */
export const HOBBY_TILE: Readonly<Record<HobbyId, string>> = { errand: "野鳥冒険", farm: "園芸手帳", cook: "クッキング", pet: "ペット" };
export const hobbyName = (id: HobbyId) => findHobby(id)?.name ?? HOBBY_TILE[id];

/** 冒険に出かける鳥そのものの名前（G-153。前は「おつかい鶏」） */
export const HEN_NAME = "野鳥";

export type HelpId = Exclude<keyof typeof NAMES, "menu" | "route" | "howto" | "coop">;

/**
 * 材料の手に入れかた（持ち物の「？」・畑の注・足りないときの帯が、ここから引く。4か所が別々に言っていて、
 * いちばん確かな売店が抜けていた。レビュー r5 words）
 */
export const GET_FROM = "野鳥冒険・畑・売店・市場";

/**
 * 「？」の吹き出し（日本語の手引き 5章 H1〜H8）。何ができるか・どうすると何が起きるかを、です・ます で2〜3文。
 * 数の仕様は書かない（decisions2 1-1）
 */
export const HELP: Record<HelpId, string> = {
  kitchen:
    "料理を選んで作ると、しばらくしてできあがります。できた料理は、受け取ると持ち物に入ります。島のみんなで料理を作るほど、使えるかまどがふえていきます。",
  /* 2文。畑がふえる話は、まだ使えない畑の行が言う（レビュー r5 words。4文・仕組みの説明だった） */
  farm: "種の袋を買った野菜や小麦を植えると、しばらくして増えて返ってきます。肥料を使うと、ときどき豊作になります。",
  /* 1文40字まで。3つのタブ（買う・売りに出す・売り上げ）を言う。住人の注文は第2版で無くなった（G-46 廃止） */
  market: "ほかの人が売りに出した材料や料理を買えます。自分のものを売りに出すと、売れたコインは「売り上げ」で受け取れます。",
  recipe: "あやとが旅先の配信で作った料理のレシピを、コインで買えるお店です。クッキングのレベルが上がると、高い料理のレシピも買えるようになります。",
  errand:
    "野鳥が冒険に出て、料理の材料とコインを持って帰ってきます。野鳥がふえると、いっしょにいくつも出かけられます。",
  seed: "畑に植える作物の種の袋を買えるお店です。一度買った種は、ずっと植えられます。",
  vet: "病気になったペットを治してくれます。病院代はその子の値段の8割で、子ごとに違います。治った子は、また、いっしょに歩けます。",
  petshop: "島の猫たちを、コインで家族に迎えられます。迎えた子は、きせかえ小屋で選ぶと、いっしょに島を歩きます。",
  bag: `いま持っている材料と料理を見られます。材料は${GET_FROM}で、料理はかまどで手に入ります。`,
  book: "あやとが配信で作った料理の一覧です。作った料理は、配信で作った回も見られます。",
  /* 建て方（作る・冒険・収穫）と、島のみんなで進めることを言う。届ける操作は無い（G-117） */
  quest:
    "あやとが配信の街歩きで見た建物の図鑑です。島のみんなで料理を作ったり、冒険に出たり、作物を収穫したりすると、工事中の建物が建ちます。建った建物からは、見た日の配信をふり返れます。",
  wear: "料理や、めずらしい品を手に持った姿で、島を歩けます。ペット屋で迎えた子と、いっしょに歩くこともできます。",
};

/** 趣味のメニューの「？」（G-139。何ができるかを2文まで。数の仕組みは書かない） */
export const HOBBY_HELP: Readonly<Record<HobbyId, string>> = {
  errand: "野鳥を冒険に出すと、野鳥冒険のレベルが上がります。レベルが上がると、遠くの冒険に行けるようになり、早く帰ってきます。",
  farm: "畑で収穫すると、園芸のレベルが上がります。レベルが上がると、植えられる作物がふえて、早く育ちます。",
  cook: "かまどで料理を作ると、クッキングのレベルが上がります。レベルが上がると、高い料理のレシピが買えるようになり、早くできあがります。",
  pet: "連れて歩いた子に、自分で作った料理をあげると、ペットのレベルが上がります。レベルが上がると、迎えられる子がふえます。",
};

/** メニューのパネル右上の「？」（H9。タイルごとに1行。タイルと同じ並び）。メニューを組む側（`PlayLayer.tsx`）が読む */
export const MENU_HELP: readonly (readonly [string, string])[] = [
  [NAMES.bag, "いま持っている材料と料理"],
  [HOBBY_TILE.errand, "冒険のレベル・持ち帰った品・野鳥"],
  [HOBBY_TILE.farm, "園芸のレベル・収穫した作物・畑"],
  [HOBBY_TILE.cook, "クッキングのレベル・料理図鑑・かまど"],
  [HOBBY_TILE.pet, "ペットのレベル・迎えた子・ご飯"],
  [NAMES.quest, "配信で見た建物と、島のみんなで進める工事"],
  [NAMES.route, "行きたい所までの足あと"],
  [NAMES.howto, "あやと島の遊び方"],
  /* 並びはジュエル、コイン（G-152） */
  ["ジュエル", "かまどや冒険の待ち時間を、すぐ終わらせる石"],
  ["コイン", "冒険や売店で手に入り、レシピや買い物に使うお金"],
];

/** 「？」ボタンの読み上げ名 */
export const helpLabel = (name: string) => `${name}って？`;

/** 断られたときの1行（帯。案内鳥の声） */
export const WHY: Record<Why, string> = {
  signin: "ログインすると、ここで遊べるよ",
  closed: "いま島の遊びはお休み中みたい。少しあとで、もう一度ためしてね",
  "bad-request": "うまくいかなかったみたい。もう一度やってみてね",
  "no-recipe": "このレシピは、まだおぼえていないよ",
  "no-material": "材料が足りないよ。売店や冒険で集めよう",
  "no-seed": "この作物の種は、まだ持っていないよ。種屋で買おう",
  full: "いまはおなかいっぱいみたい。歩いたあとにあげてね",
  sick: "この子はいま病気だよ。動物病院で治してあげよう",
  busy: "いま使っているところだよ",
  "not-done": "まだできあがっていないよ",
  "stove-closed": "このかまどは、まだ使えないよ",
  "field-closed": "この畑は、まだ使えないよ",
  coins: "コインが足りないよ",
  locked: "レベルが上がると、えらべるようになるよ",
  jewels: "ジュエルが足りないよ",
  "no-character": "この姿では、料理を手に持てないよ",
  owned: "それは、もう持っているよ",
  "ad-limit": "広告は、きょうはもう見おわったよ。また明日ね",
  "ad-off": "いまは広告を見られないよ",
  limit: "きょうはここまで。また明日あそびに来てね",
  "listing-limit": `いちどに売りに出せるのは ${MARKET.maxListings}こまでだよ`,
  "sold-out": "ひと足ちがいで、売り切れちゃった",
  gone: "もう市場にないみたい",
};

/** 受け取っていないものの上限。いちどに売りに出せる数より先に当たったら、受け取りを促す */
export const UNCLAIMED_FULL = "受け取っていないものがあるよ。「売り上げ」で受け取ろう";

/**
 * 売りに出せない理由の1行。口は2つの上限（いちどに出せる数・受け取らずに持てる数）を同じ `listing-limit` で
 * 断るので、どちらに当たったかはこちらの持ち物から見分ける。
 */
export function listingWord(me: Pick<Me, "listings">): string {
  return me.listings.length >= MARKET.maxUnclaimed ? UNCLAIMED_FULL : WHY["listing-limit"];
}

/** 材料の名前 */
export const materialName = (id: MaterialId) => MATERIALS.find((m) => m.id === id)?.name ?? id;

/** 料理の名前 */
export const dishName = (slug: string) => recipeBySlug(slug)?.name ?? slug;

/** 料理の現地の名前（料理名が日本語の言い換えのときだけ。例「タヴチェ・グラフチェ」）。無ければ空 */
export const dishLocal = (slug: string) => recipeBySlug(slug)?.local ?? "";

/** 持ち物の鍵（`m:flour` `d:ajillo`）から、名前と絵 */
export function itemOf(key: ItemKey): { name: string; img: string; dish: boolean; id: string } {
  if (key.startsWith("d:")) {
    const slug = key.slice(2);
    const r = recipeBySlug(slug);
    return { name: r?.name ?? slug, img: dishArt(slug), dish: true, id: slug };
  }
  const id = key.slice(2) as MaterialId;
  return { name: materialName(id), img: materialArt(id), dish: false, id };
}

/** 料理の絵（島の上・パネル・きせかえ小屋の見本で同じ1枚。#1635） */
export const dishImg = dishArt;

/** おつかいの長さの名前（小冒険・中冒険・大冒険。名前の正は `content/game.ts` の `ERRAND_TIERS`） */
export const tierName = (id: string) => ERRAND_TIERS.find((t) => t.id === id)?.name ?? "";

/** 冒険の長さの印（乗り物の絵に重ねる1字。おつかいのパネルと共同クエストの冒険の行で同じ） */
export const TIER_MARK: Readonly<Record<string, string>> = { s: "小", m: "中", l: "大" };

/** 分を「15分」「2時間」「8時間」に */
export function minutesWord(min: number): string {
  if (min < 60) return `${Math.round(min)}分`;
  const h = Math.floor(min / 60);
  const m = Math.round(min - h * 60);
  return m ? `${h}時間${m}分` : `${h}時間`;
}

/** 残り（ミリ秒）を「あと 12:04」「あと 1時間20分」に */
export function leftWord(ms: number): string {
  if (ms <= 0) return "できあがり";
  const s = Math.ceil(ms / 1000);
  if (s < 3600) {
    const m = Math.floor(s / 60);
    return `あと ${m}:${String(s % 60).padStart(2, "0")}`;
  }
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return m ? `あと ${h}時間${m}分` : `あと ${h}時間`;
}

/** コインの数 */
export const coinWord = (n: number) => `${n.toLocaleString("ja-JP")}`;

/** 品の数。助数詞は「こ」にそろえる（「10つ」は誤り。レビュー r2 words・bugs）。 */
export const countWord = (n: number) => `${n.toLocaleString("ja-JP")}こ`;

/** 持っている数の1行。助数詞は料理が「皿」、材料が「こ」（6通りに割れていた。レビュー r5 words） */
export const haveWord = (n: number, dish = false) => (dish ? `持っている ${n.toLocaleString("ja-JP")}皿` : `持っている ${countWord(n)}`);

/** 「2026-10-12」を「2026年10月12日」に（建設クエストの思い出の日付） */
export function dateWord(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  return y && m && d ? `${y}年${Number(m)}月${Number(d)}日` : ymd;
}

/**
 * ペット屋の確かめの板（`PetShopSheet.tsx`・`petAsk.ts`）。迎えた子は手放せないので、1回の押しでは買わない
 * （レビュー r6 requests 高）。あつ森の「これをください？ はい／いいえ」の形で、板の口調（〜だよ）にそろえる
 */
export const PET_ASK = {
  q: (name: string) => `${name}を、家族に迎える？`,
  note: "一度迎えた子は手放せないよ",
  yes: "はい",
  no: "やめておく",
} as const;
