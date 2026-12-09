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

import { ERRAND_TIERS, MARKET, MATERIALS, type ItemKey, type MaterialId, type Me, type Why } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { dishArt, materialArt } from "./art";

/** 施設とパネルの名前（日本語の手引き 4章の用語の表） */
export const NAMES = {
  kitchen: "かまどの広場",
  farm: "畑",
  market: "市場",
  recipe: "レシピ屋",
  errand: "小鳥のおつかい",
  bag: "持ち物",
  book: "料理図鑑",
  quest: "建物図鑑",
  wear: "きせかえ小屋",
  menu: "メニュー",
} as const;

export type HelpId = Exclude<keyof typeof NAMES, "menu">;

/**
 * 材料の手に入れかた（持ち物の「？」・畑の注・足りないときの帯が、ここから引く。4か所が別々に言っていて、
 * いちばん確かな売店が抜けていた。レビュー r5 words）
 */
export const GET_FROM = "小鳥のおつかい・畑・売店・市場";

/**
 * 「？」の吹き出し（日本語の手引き 5章 H1〜H8）。何ができるか・どうすると何が起きるかを、です・ます で2〜3文。
 * 数の仕様は書かない（decisions2 1-1）
 */
export const HELP: Record<HelpId, string> = {
  kitchen:
    "料理を選んで作ると、しばらくしてできあがります。できた料理は、受け取ると持ち物に入ります。島で遊ぶみんなで料理を作るほど、使えるかまどがふえていきます。",
  /* 2文。畑がふえる話は、まだ使えない畑の行が言う（レビュー r5 words。4文・仕組みの説明だった） */
  farm: "野菜や小麦を植えると、しばらくして増えて返ってきます。肥料を使うと、ときどき豊作になります。",
  /* 1文40字まで。4つのタブのうち「売り上げ」「注文」も言う（レビュー r5 words・owner_r3） */
  market:
    "ほかの人が売りに出した材料や料理を買えます。自分のものを売りに出すと、売れたコインは「売り上げ」で受け取れます。「注文」では、島の住人に料理や作物をとどけるとお礼がもらえます。",
  recipe:
    "あやとが旅先の配信で作った料理のレシピを、コインで買えるお店です。同じ料理をくり返し作って★をふやすと、次のレシピが並びます。",
  errand:
    "小鳥が冒険に出て、料理の材料とコインを持って帰ってきます。冒険は小・中・大の3つで、大きいほど時間がかかり、たくさん持って帰ります。",
  bag: `持っている材料と料理を見られます。材料は${GET_FROM}で、料理はかまどで手に入ります。`,
  book: "あやとが配信で作った料理の一覧です。同じ料理を作るほど★（熟練度）がふえて、早く作れるようになります。料理ごとに、配信で作った回も見られます。",
  /* 建て方（とどける・冒険）と、島のみんなで進めることを言う（オーナーの指摘2・レビュー r5 words） */
  quest:
    "あやとが配信の街歩きで見た建物の図鑑です。工事中の建物に料理をとどけたり、小鳥を冒険に出したりして、島のみんなで建てます。建った建物からは、見た日の配信をふり返れます。",
  wear: "料理や、めずらしい品を手に持った姿で、島を歩けます。ペット屋で迎えた子と、いっしょに歩くこともできます。",
};

/** メニューのパネル右上の「？」（H9。タイルごとに1行）。メニューを組む側（`PlayLayer.tsx`）が読む */
export const MENU_HELP: readonly (readonly [string, string])[] = [
  [NAMES.bag, "持っている材料と料理"],
  [NAMES.book, "作った料理と★"],
  /* タイルと同じ並び。畑はタイルを外した（島の畑から開く。決定の記録 0066 段8）ので、ここにも出さない */
  [NAMES.quest, "配信で見た建物と、その建て方"],
  ["コイン", "市場の注文やおつかいで手に入り、レシピや買い物に使うお金"],
  ["ジュエル", "かまどや小鳥の待ち時間を、すぐ終わらせる石"],
];

/** 「？」ボタンの読み上げ名 */
export const helpLabel = (name: string) => `${name}って？`;

/** 断られたときの1行（帯。案内鳥の声） */
export const WHY: Record<Why, string> = {
  signin: "ログインすると、ここで遊べるよ",
  closed: "いま島の遊びはお休み中みたい。少しあとで、もう一度ためしてね",
  "bad-request": "うまくいかなかったみたい。もう一度やってみてね",
  "no-recipe": "このレシピは、まだおぼえていないよ",
  "no-material": "材料が足りないよ。売店やおつかいで集めよう",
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

/** 小鳥のおつかいの長さの名前（小冒険・中冒険・大冒険。名前の正は `content/game.ts` の `ERRAND_TIERS`） */
export const tierName = (id: string) => ERRAND_TIERS.find((t) => t.id === id)?.name ?? "";

/** 冒険の長さの印（小鳥の絵に重ねる1字。おつかいのパネルと建設クエストの冒険の行で同じ） */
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
