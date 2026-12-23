/**
 * **画面が引く表（アイコン・人物・品・場所）。**（VU-6・VU-10・VU-11・VU-30）
 *
 * 人物の名前は物語の台本の表（`story/script.ts` の `NPCS`）、顔の絵は `site/public/game/art.json` の人物（`npc-*`）、
 * 品の名前と絵は品の表（`content/recipes.ts`・`content/apps.ts`・`pics.ts`）を引く。ここで名前や絵を書き写さない。
 * ここに在るのは、画面ごとの割り当て（どの趣味の先生は誰か・どの依頼は誰の頼みか）と、その人の一言だけ。
 */

import { appBySlug } from "@/content/apps";
import { gameSize, picSrc } from "../../art";
import { NPCS, type Who } from "../story/script";
import { artOfKey4, askText4, doOf4, nameOfKey4 } from "../name4";
import { foodPic4, mediaPic4, rarePic4 } from "../pics";
import { BARE4, shortName4, type DailyDo4 } from "../say4";
import type { BagItem4, Hobby4, Task4 } from "../api4";

/* ================================================================ メニューのアイコン（VU-6・VU-18） */

/** 画面を開くアイコンの鍵（`site/public/game/ui/menu4/<鍵>.webp`） */
export type Icon4 = "level" | "daily" | "bag" | "wear" | Hobby4 | "album" | "route" | "howto";

/** 画面を開くアイコンの全部（島に降りたあとの先読み） */
export const ICONS4: readonly Icon4[] = ["level", "daily", "bag", "wear", "travel", "cook", "gourmet", "photo", "pet", "album", "route", "howto"];

/** 画面を開くアイコンの絵 */
export const iconSrc4 = (k: Icon4): string => `/game/ui/menu4/${k}.webp`;

/**
 * アイコンの地の色（VU-18。色相を項目ごとに変え、明度をそろえる）。明度は見た目の明るさでそろえるため OKLCH の L を
 * 1つにし、色相だけを回す。地は絵の主な色の反対側に置く（銅の鍋は青緑・茶色のかばんは空色。暖色どうしを並べない）。
 * 同じ段で隣り合う項目は 35 度以上離す（基本: 島民レベル・デイリー依頼・持ち物・着せ替え／趣味: 旅歩き・クッキング・
 * 美食家・ペット・名所写真家）
 */
const ground = (hue: number) => `oklch(0.885 0.075 ${hue})`;
export const ICON_GROUND4: Record<Icon4, string> = {
  level: ground(300),
  daily: ground(95),
  bag: ground(235),
  wear: ground(15),
  travel: ground(265),
  cook: ground(195),
  gourmet: ground(55),
  pet: ground(340),
  photo: ground(150),
  album: ground(75),
  route: ground(175),
  howto: ground(120),
};

/** 趣味の名前（Ver.4 の5つ。メニューの並び: 旅歩き・クッキング・美食家・ペット・名所写真家） */
export const HOBBY_NAME4: Record<Hobby4, string> = {
  travel: "旅歩き",
  cook: "クッキング",
  gourmet: "美食家",
  pet: "ペット",
  photo: "名所写真家",
};
export const HOBBY_ORDER4: readonly Hobby4[] = ["travel", "cook", "gourmet", "pet", "photo"];

/* ================================================================ 人物（VU-25・VU-30） */

/** 人物の顔の絵（`art.json` の `npc-*`。無ければ台本の表の絵） */
const ART_KEY: Partial<Record<Who, string>> = { bird: "npc-guide", takashi: "npc-takashi", chef: "npc-chef", nextlevel: "npc-nextlevel", fred: "npc-fred", kitten: "npc-kitten" };

/**
 * 人物の名前と絵。子猫は `npc-kitten`（絵の表に入った）。台本の表の `art` は絵の鍵で URL ではないので、そのまま `<img>` に入れない
 * （鍵の字が入って、新規の人の島民レベルの札で子猫の絵が出なかった。受入の巡回 2026-12-16）。表に無ければ島のペットの子の絵（`pet-kuro`）。
 * @param who 人物
 * @return 名前と絵
 */
export function personOf(who: Who): { name: string; art: string } {
  const key = ART_KEY[who];
  const raw = NPCS[who].art;
  const art = (key ? gameSize(key)?.src : null) ?? (raw ? gameSize(raw)?.src : null) ?? (who === "kitten" ? gameSize("pet-kuro")?.src : null) ?? "/tip/bird-s.webp";
  return { name: NPCS[who].name, art };
}

/** 趣味の先生（物語の表2-1。名所写真家は案内鳥） */
export const TEACHER4: Record<Hobby4, Who> = { travel: "takashi", cook: "chef", gourmet: "nextlevel", photo: "bird", pet: "kitten" };

/** 島民レベルの画面の1行（趣味が開くレベル。先生の口調） */
export const HOBBY_LINE4: Record<Hobby4, string> = {
  travel: "タカシ、乗り場で待っとるぞ。旅は歩いてなんぼだ",
  cook: "宿の台所へ来い。まずは1品、作ってみな",
  gourmet: "料理通りに、おいしい店がたくさんあるんだよね。いっしょに行こうよ",
  photo: "展望の塔からの夕日、いっしょに撮りに行こうよ",
  pet: "ペットの家の前で、小さな子猫が待っているみたい",
};

/** 島民レベル1の1行（案内鳥） */
export const BIRD_FIRST4 = "ようこそ、あやと島へ。ぼくが案内するよ";
/** 島民レベルの画面の1行（趣味が開かない2以上のレベル。案内鳥の口調。レベルで順に回す） */
export const BIRD_LINES4: readonly string[] = [
  "島のくらしにも、だいぶ慣れてきたね",
  "今日はどこを歩こうか。ぼくもついていくよ",
  "島のみんなが、きみのことを話していたよ",
  "つぎの景色も、きっときれいだよ",
  "あやとも、きっと喜んでいるよ",
];

/* ================================================================ デイリー依頼（VU-28〜VU-30） */

/** すること → 頼む人・一言（対象の名前を入れる）・しに行く所（行き先の表の id） */
const DAILY4: Readonly<Record<DailyDo4, { who: Who; line: (name: string) => string; place: string }>> = {
  pick: { who: "bird", line: (n) => `${n}、拾ってきてくれる？`, place: "gather" },
  shake: { who: "bird", line: (n) => `${n}の木、揺すってみようよ`, place: "gather" },
  dig: { who: "bird", line: (n) => `${n}、そろそろ掘りごろだよ`, place: "gather" },
  trip: { who: "takashi", line: (n) => `タカシ、${n}の土産話を待っとるぞ`, place: "busstop" },
  cook: { who: "chef", line: (n) => `今日は、${n}の気分だな`, place: "kitchen" },
  dine: { who: "nextlevel", line: (n) => `${n}、食べに行ってみてよ`, place: "diner" },
  photo: { who: "bird", line: (n) => `${n}、撮ってきてほしいな`, place: "tower" },
  edit: { who: "nextlevel", line: (n) => `${n}、仕上げてみようよ`, place: "edit" },
  pet: { who: "bird", line: (n) => `${n}が、なでてほしそうだよ`, place: "petshop" },
  feed: { who: "bird", line: (n) => `${n}、おなかがすいたみたい`, place: "petshop" },
  bath: { who: "bird", line: (n) => `${n}を、さっぱりさせてあげて`, place: "petshop" },
  play: { who: "bird", line: (n) => `${n}が、遊びたがっているよ`, place: "petshop" },
  trick: { who: "bird", line: (n) => `${n}の芸、見てみたいな`, place: "petshop" },
  walk: { who: "bird", line: (n) => `${n}が、外を見ているよ`, place: "petshop" },
};

/** 依頼ですることの全部（自己テストが、選ぶ所の表と突き合わせる） */
export const DAILY_DO4 = Object.keys(DAILY4) as DailyDo4[];

/** 前の口の依頼（`on` が無い）の、頼む人の一言。消す条件は `say4.ts` の `BARE4` と同じ */
const BARE_LINE4 = "今日も、お願いできるかな";

/** 依頼1件の見せ方。`key` は対象の鍵（絵は部品 `Target4`）・`art` は対象の無い依頼の絵・`place` は行き先（無ければボタンを出さない） */
export type DailyLook4 = { who: Who; line: string; what: string; key: string | null; art: string; place: string | null };

/**
 * 依頼1件の、頼む人・一言・何を・行き先（VU-28・VU-30）。
 * @param t 口の依頼
 * @return 見せ方
 */
export function dailyLook4(t: Task4): DailyLook4 {
  const on = t.on ?? "";
  const d = doOf4(t) as DailyDo4 | null;
  const text = askText4({ ...t, on }, { n: t.need > 1 ? t.need : undefined, short: true });
  if (d && Object.hasOwn(DAILY4, d) && text) {
    const row = DAILY4[d];
    return { who: row.who, line: row.line(shortName4(nameOfKey4(on))), what: text, key: on, art: artOfKey4(on) ?? "", place: row.place };
  }
  /* 前の口の依頼（種類だけ）と、この画面の知らない依頼 */
  const old = (t.type === "gather" ? (t.target ?? "pick") : t.type) as DailyDo4;
  const row = Object.hasOwn(DAILY4, old) ? DAILY4[old] : null;
  return { who: row?.who ?? "bird", line: BARE_LINE4, what: row ? BARE4[old] : "島のお手伝い", key: null, art: (row && placeArt4(row.place)) ?? "/sprites/signpost.webp", place: row?.place ?? null };
}

/* ================================================================ 品（VU-31・VU-32） */

export type ItemLook4 = { name: string; art: string | null };

/** 持ち物のいちばん上の料理（絵の引けない品は、持ち物の画面と同じく数えない） */
export const dishInBag4 = (view: { bag?: { items: readonly BagItem4[] } | null }): BagItem4 | null =>
  view.bag?.items.find((x) => x.tab === "dish" && x.n > 0 && !!itemLook4(x).art) ?? null;

/**
 * 持ち物の品の名前と絵（品の表から引く）。絵が引けなければ `art` は null（格子に出さない。VU-10）。
 * @param it 口の持ち物の1つ
 * @return 名前と絵
 */
export function itemLook4(it: BagItem4): ItemLook4 {
  switch (it.tab) {
    case "food":
      return { name: it.name ?? it.id, art: foodPic4(it.id) };
    case "dish":
      return { name: nameOfKey4(`d:${it.id}`, it.name ?? it.id), art: artOfKey4(`d:${it.id}`, null) };
    case "media":
      return { name: it.name ?? it.id, art: mediaPic4(it.media?.photo) };
    case "rare":
      return { name: it.name ?? it.id, art: rarePic4(it.id) ?? (it.rareArt ? (gameSize(it.rareArt)?.src ?? null) : null) };
    case "tool": {
      const app = appBySlug(it.id);
      return { name: app?.name ?? it.name ?? it.id, art: app?.logo ?? null };
    }
  }
}

/* ================================================================ 場所（VU-38） */

/**
 * 場所の絵（`district.ts` の `PlaceId4` → 絵の表の鍵）。**島に建っている物と同じ絵**（島の定義 `island4.ts` の施設の型・店の絵）。
 * 行き方・デイリー依頼・島クエストは、全部この表を引く（前は画面ごとに前の島の建物の絵を持っていて、行き方で見た建物を
 * 探しても島に無かった。レビュー 2026-12-22）。島の建物を替えたらここも替える（`isle_cover_selftest.mjs` が突き合わせる）
 */
export const PLACE_ART4: Record<string, string> = {
  busstop: "bus-terminal",
  hostel: "han",
  kitchen: "stove-1:open",
  store: "discount-store",
  market: "market-stall-veg",
  diner: "eatery-newtown",
  tower: "tower",
  recipe: "recipe-shop",
  edit: "office-studio",
  petshop: "pet-shop",
  gather: "gather-olive-ripe",
};
export const placeArt4 = (id: string): string | null => {
  const k = PLACE_ART4[id];
  if (!k) return null;
  return k.startsWith("/") ? k : picSrc(k);
};

/** 料理通りの絵（地区 → その通りの店の前に置いてある小物。`island4.ts` の `EATERY_FRONT`） */
export const EATERY_ART4: Readonly<Record<string, string>> = { oldtown: "eatery-bazaar", ring: "eatery-newtown", newtown: "eatery-oldtown" };
/**
 * 料理通りの絵の道。
 * @param district 地区
 */
export const eateryArt4 = (district: string): string | null => (EATERY_ART4[district] ? picSrc(EATERY_ART4[district]) : null) ?? placeArt4("diner");

/** 場所で遊ぶ趣味（無い場所は、いつでも行ける） */
export const PLACE_HOBBY4: Record<string, Hobby4> = {
  busstop: "travel",
  kitchen: "cook",
  recipe: "cook",
  diner: "gourmet",
  edit: "gourmet",
  tower: "photo",
  petshop: "pet",
};
