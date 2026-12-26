/**
 * 島のくらし Ver.4 の**図鑑の並びと着せ替え**（`docs/island-game-v4.md` 17章 V-E03-1・V-E03-4・
 * V-E03-5・V-A02-1〜V-A02-3・V-E06-1、22章 V-H03-1〜V-H03-5。段10。#1771）。
 *
 * - 図鑑の5つの部（料理・外食・名所・旅の記録・ペット）を、全部の対象（分母）と、載った対象で並べる。
 *   載った対象は、載った時刻の新しい順に先頭（いまの G-141）。まだのものは、そのあとに、もとの並び
 *   （料理はレシピの値段の順・名所は見た日の順・ほかは一覧の順）で影絵にする（V-E03-4）。**影絵は鍵も
 *   返さない**（鍵・名前・出典・絵・星は、載ったものだけ。名所の正体は撮れるまで明かさない。V-C06-2）
 * - 項目ごとに、元になった配信（日付と動画の id）を持つ（V-E03-5）。外食は美食家の在庫（`quiz.gen.ts`）、
 *   名所は予定地の `seen`、旅の記録は `content4.ts` の `src`。**料理は、名前と同じく画面が料理の
 *   記録（`site/content/recipes.ts` の `streams`）から引く**（サーバーは料理の slug だけを持つ。
 *   `GAME_RECIPES` の決まり）。ペットは、投げ銭のアラートの季節の動物で、配信の入口を持たない
 * - 動画素材と写真素材・外食と名所の絵は、`mediaRef4` の1本で引く（写真の道・配信の id・日付の共通の参照。
 *   美食家と名所写真家が画面に返す絵と同じ表を読む）。書類には鍵だけを持ち、写真の道を写さない（V-H03-2）
 * - 着せ替えは品1枠とペット1枠（V-A02-1）。品は、図鑑に自分で載せたか、いま手元に在る対象（`book.ts` の
 *   `mayHold4`）のうち、手に持つ絵を持つもの（`holdArt4`）。図鑑に載っている品は、売っても食べても外れない。
 *   市場で買っただけの品は、手元から無くなったら外れる（V-A02-2・V-A02-3・決定の記録 0141）
 * - 返すのは、品の鍵・名前・星・時刻・絵・出典だけ。あやと島カードの持ち主・視聴者さんの名前・
 *   チャンネル・uid は返さない（V-H03-5）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {PETS} from "../rules.gen";
import {bagEntries4} from "./bag";
import {
  bookKind4, handKey4, inHand4, mayHold4, type BookPart4,
} from "./book";
import {foodName4, rareInfo4} from "./catalog";
import {RECIPES4, recipe4, recipePrice4} from "./cook";
import {
  CITIES4,
  CITY_FOODS4,
  NEW_RARES4,
  PET_TRICKS4,
  RARE_SRC4,
  type StreamSrc4,
} from "./content4";
import {type World4} from "./level";
import {landmarkOf, landmarkView, landmarks4, shotLights4} from "./photo";
import {QUIZ_DISHES4} from "./quiz.gen";
import {streetOf} from "./streets";
import {type Life4} from "./shape";
import {
  dishTable4, dishWhere4, foodCity4, recipeWhere4, tripWhere4, type Where4,
} from "./shelf";
import {heldLevel4, markWhere4, marks4, type MarkWhere4} from "./where4";

/* ======================================================= 絵の参照（22章） */

/**
 * 素材の絵の参照（V-H03-1・V-H03-2）。`photo` は写真の道（あやと島カードの写真か、無ければ独自の絵）、
 * `card` はあやと島カードの写真か、`mark` はカード風の枠に付ける印（動画素材はビデオ・写真素材はカメラ）
 */
export type MediaRef4 = {
  photo: string;
  card: boolean;
  v: string;
  date: string;
  mark: "video" | "camera";
};

/**
 * **素材の絵の参照（1本だけ）。** 動画素材 `v:` と外食 `o:` は美食家の在庫の料理、写真素材 `f:` と
 * 名所 `l:` は名所写真家の名所から引く。ほかの鍵は null。
 * @param {string} key 持ち物か図鑑の鍵
 * @return {MediaRef4 | null} 参照
 */
export function mediaRef4(key: string): MediaRef4 | null {
  const [head, id] = key.split(":");
  if (!id) return null;
  if (head === "v" || head === "o") {
    const d = QUIZ_DISHES4.find((x) => x.id === id);
    return d ? {photo: d.photo, card: d.card, v: d.v, date: d.date,
      mark: "video"} : null;
  }
  if (head === "f" || head === "l") {
    const m = landmarkOf(id);
    if (!m) return null;
    const lv = landmarkView(m);
    return {photo: lv.photo, card: lv.card, v: lv.videoId, date: lv.date,
      mark: "camera"};
  }
  return null;
}

/* ======================================================= 手に持つ絵 */

/** 手に持つ絵（品の枠に付けたときに描くもの。描き方は8段目） */
export type Hold4 =
  | {kind: "dish"; recipe: string}
  | ({kind: "media"} & MediaRef4)
  | {kind: "rare"; art: string};

/**
 * その対象が手に持つ絵を持つか（V-A02-2）。料理はレシピ（絵は料理の記録の絵）、外食と名所は素材の絵、
 * 珍品は絵の鍵（まだ描いていない新しい珍品は持たない）。品の枠に付けられない種類は null。
 * @param {string} key 図鑑の鍵
 * @return {Hold4 | null} 絵
 */
export function holdArt4(key: string): Hold4 | null {
  const k = bookKind4(key);
  if (!k?.wear) return null;
  const id = key.slice(k.head.length + 1);
  if (k.head === "d") return recipe4(id) ? {kind: "dish", recipe: id} : null;
  if (k.head === "r") {
    const art = rareInfo4(id).art;
    return art ? {kind: "rare", art} : null;
  }
  const m = mediaRef4(key);
  return m ? {kind: "media", ...m} : null;
}

/**
 * 品の枠に付けられるか（図鑑に自分で載せたか、いま手元に在って〈`book.ts` の `mayHold4`〉、手に持つ絵を持つ。
 * V-A02-2）。
 * @param {Life4} s 書類
 * @param {string} key 図鑑の鍵
 * @return {boolean} 付けられるか
 */
export function canWear4(s: Life4, key: string): boolean {
  return mayHold4(s, key) && holdArt4(key) !== null;
}

/* ======================================================= 図鑑の並び */

/**
 * まだのものの手に入れ方。料理と外食は、習熟度の画面とレシピ屋の棚と同じ在りか（`shelf.ts` の `recipeWhere4`・
 * `dishWhere4`）から決める。前は章が渡すかどうかだけで分け、棚に並んでいないレシピまで全部「レシピ屋で買える」と
 * 言っていた（2026-12-22 の点検）
 * - `shop`: いまレシピ屋に並んでいる
 * - `story`: 章の物語で受け取る（`CHAPTER_ITEMS4`）
 * - `bought`: 買って、物語のとちゅう
 * - `later`: その趣味のレベルが上がるとレシピ屋に並ぶ
 * - `wait`: 材料の街に旅歩きのレベルが届くか、前の物語を終えるとレシピ屋に並ぶ
 *
 * 名所は `shot`（展望の塔で撮る）・`veil`（布を外す）・`build`（島に建つのを待つ）・`grow`（レベルがまだ）、
 * 旅の記録は `trip`（地域の素材）・`rare`（珍品）と、まだ行けない街の `goal`（行き先を買う）・
 * `far`（レベルがまだ）、ペットは `adopt`（ペットの家で迎える）。どの部の影絵にも付ける
 * （料理だけに付けていたので、ほかの図鑑は「？？？」が並ぶだけだった）
 */
export type BookHow4 = "shop" | "story" | "bought" | "later" | "wait" |
  "shot" | "trip" | "rare" | "adopt" | "goal" | "far" |
  "veil" | "build" | "grow";

/** 名所の在りか → 図鑑の開き方（撮ったものは影絵にならないので `shot` は来ない） */
const HOW_OF_MARK4: Readonly<Record<MarkWhere4, BookHow4>> = {
  shot: "shot", ready: "shot", veil: "veil", build: "build", later: "grow",
};

/** 行き先の在りか → その街で見つかる品の開き方（行ける街なら、品ごとの `trip`・`rare`） */
const HOW_OF_TRIP4: Readonly<Record<Where4, BookHow4 | null>> = {
  done: null, shelf: "goal", story: "bought", chapter: "story", wait: "wait",
  later: "far",
};

/** 在りか → 図鑑の開き方（持っているものは影絵にならないので `done` は来ない） */
const HOW_OF4: Readonly<Record<Where4, BookHow4>> = {
  shelf: "shop", story: "bought", chapter: "story", done: "story",
  wait: "wait", later: "later",
};

/**
 * 図鑑の項目1つ。まだのもの（影絵）は `key: null` と `at: null` だけ（料理は失敗の記録も、旅の記録と
 * ペットは子の項目も）。影絵からは対象を辿れない（名所の正体は撮れるまで明かさない。V-C06-2）
 */
export type BookItem4 = {
  key: string | null;
  /** 載った時刻（まだなら null） */
  at: number | null;
  name?: string;
  /** 最高品質（料理・外食・名所） */
  best?: number;
  /**
   * 手に入れた数（趣味の画面の図鑑の札。VU-22）。書類が数を持つものだけ: 料理は作った皿数
   * （`cooked`）だけ。外食・名所・地域の素材・珍品は、手に入れた数を持たないので付けない
   * （珍品の `rares` は手元の数で、売ると減る。決定の記録 0141）
   */
  n?: number;
  /** もう撮った光（名所。朝・雪・夕やけ・夜・昼。1つも無ければ付けない） */
  lights?: string[];
  /** 作ろうとして失敗したことがある（料理） */
  failed?: true;
  /**
   * 手に入れたが、まだ使っていないもの（持っていて作っていないレシピ・受け取って食べていない料理）。図鑑には載って
   * いない（`at` は null）が、影絵にしない（鍵を返す）。影絵のままだと、受け取った品が図鑑のどこにも見えず、消えた
   * ように見えた（#384 ⑭・VU-94）
   */
  own?: true;
  /** 出る通りの名前（外食。まだ会っていない料理にも付ける。V-E03-1） */
  street?: string;
  /**
   * 見かけた料理（外食。のぞいたが、まだ食べていない）。画面は影絵と名前と、会った日を出す。載った数には入れない。
   * `level` は、レシピ屋に並ぶ習熟度（まだ届いていないときだけ。「レベルが上がると」だけでは、次に何をすればよいか
   * 分からない。V-C04-13）
   */
  met?: {id: string; name: string; at: number; level?: number};
  /**
   * まだのものの手に入れ方（影絵だけ。`BookHow4`）。どの品かは明かさない（鍵・名前は返さない）
   */
  how?: BookHow4;
  /** `how` が `wait` で、材料の街に旅歩きのレベルが届いていないときの、要るレベル */
  travel?: number;
  /** 元になった配信（料理は画面が料理の記録から引く） */
  src?: StreamSrc4 & {t?: number};
  /** 素材の絵（外食・名所） */
  art?: MediaRef4;
  /** 品の枠に付けられる */
  wear?: true;
  /** ペットの枠で連れて歩ける（迎えた子） */
  walk?: true;
  /** 旅の記録は都市ごとの地域の素材と珍品、ペットは覚えた芸 */
  items?: BookItem4[];
};

/**
 * 図鑑に載っていないが、手元に在って手に持てる品（市場で買っただけの品。V-A02-2）。着せ替えの一覧が並べる分だけを
 * 返す（料理の名前は画面が料理の記録から引く。絵は、外食と名所の写真だけが道を持つ）
 */
export type HandItem4 = {
  key: string;
  /** 手に入れた時刻 */
  at: number;
  name?: string;
  art?: {photo: string};
  wear: true;
};

/** 図鑑の部1つ */
export type BookSection4 = {
  id: BookPart4;
  /** 載った数と分母（部の中の鍵の数。旅の記録は都市・地域の素材・珍品の鍵を重ねずに数える） */
  got: number;
  of: number;
  items: BookItem4[];
};

/** 対象の一覧の1行（鍵と、載ったときに付ける中身） */
type Entry = {key: string; fill: () => Omit<BookItem4, "key" | "at">};

/**
 * まだのものに手に入れ方を付ける（載ったものはそのまま）。
 * @param {BookItem4} it 項目
 * @param {BookHow4} how 手に入れ方
 * @return {BookItem4} 同じ項目
 */
function withHow(it: BookItem4, how: BookHow4): BookItem4 {
  if (it.at === null) it.how = how;
  return it;
}

/**
 * 1つの項目にする（まだのものも中身を付けて数え・並べ、画面に返す前に `veil` が影絵にする）。
 * @param {Life4} s 書類
 * @param {Entry} e 一覧の1行
 * @return {BookItem4} 項目
 */
function itemOf(s: Life4, e: Entry): BookItem4 {
  const at = s.dex?.[e.key];
  const got = at !== undefined;
  const b = got && bookKind4(e.key)?.best ? Number(s.best?.[e.key]) || 0 : 0;
  return {key: e.key, at: got ? Number(at) || 0 : null, ...e.fill(),
    ...(b > 0 ? {best: b} : {}),
    ...(got && canWear4(s, e.key) ? {wear: true as const} : {})};
}

/**
 * **影絵にする。** まだのものから、鍵・名前・出典・絵を外す（料理の失敗の印と、子の項目だけ残す）。
 * 画面に返す図鑑は、必ずここを通す（V-E03-4・V-C06-2）。
 * @param {BookItem4[]} items 並べた項目
 * @return {BookItem4[]} 画面に返す項目
 */
function veil(items: BookItem4[]): BookItem4[] {
  return items.map((x) => {
    const kids = x.items ? {items: veil(x.items)} : {};
    if (x.at !== null) return {...x, ...kids};
    const failed = x.failed ? {failed: true as const} : {};
    /* 持っているレシピは、作る前でも鍵だけ返す（名前と絵は画面が料理の記録から引く） */
    if (x.own) {
      return x.key?.startsWith("d:") ?
        {key: x.key, at: null, own: true as const, ...failed} :
        {...x, at: null, ...kids};
    }
    return {key: null, at: null, ...failed,
      ...(x.how ? {how: x.how} : {}),
      ...(x.travel ? {travel: x.travel} : {}),
      ...(x.street ? {street: x.street} : {}),
      ...(x.met ? {met: x.met} : {}), ...kids};
  });
}

/**
 * 載ったものを載った時刻の新しい順に先頭、まだのものはもとの並びで後ろ（G-141）。
 * @param {BookItem4[]} items もとの並びの項目
 * @return {BookItem4[]} 並べたもの
 */
function g141(items: BookItem4[]): BookItem4[] {
  const got = items.map((x, i) => ({x, i})).filter((v) => v.x.at !== null)
    .sort((a, b) => Number(b.x.at) - Number(a.x.at) || a.i - b.i)
    .map((v) => v.x);
  return [...got, ...items.filter((x) => x.at === null)];
}

/**
 * 料理の部（作った料理・最高品質・失敗の記録）。並びはレシピの値段の順で、まだ作っていないものは、
 * 持っているレシピ（`own`）を開いていないレシピ（影絵。`how` に開き方）より前に置く（`g141` は
 * まだのものをこの並びのまま後ろに置く）。
 * @param {Life4} s 書類
 * @return {BookItem4[]} 項目（並べる前）
 */
function cookItems(s: Life4): BookItem4[] {
  const own = new Set(Array.isArray(s.recipes) ? s.recipes : []);
  const lv = heldLevel4(s, "cook");
  const order = RECIPES4.map((r, i) => ({r, i}))
    .sort((a, b) => Number(own.has(b.r.id)) - Number(own.has(a.r.id)) ||
      recipePrice4(a.r) - recipePrice4(b.r) || a.i - b.i);
  return order.map(({r}) => {
    const made = Math.floor(Number(s.cooked?.[r.id]) || 0);
    const it = itemOf(s, {key: `d:${r.id}`,
      fill: () => (made > 0 ? {n: made} : {})});
    if (s.fails?.[r.id] !== undefined) it.failed = true;
    if (it.at === null) {
      if (own.has(r.id)) it.own = true;
      else {
        const w = recipeWhere4(s, r, lv);
        it.how = HOW_OF4[w.where];
        if (it.how === "wait" && w.travel) it.travel = w.travel;
      }
    }
    return it;
  });
}

/**
 * 外食の部（美食家の在庫の店と料理。V-E03-1）。4つの段で埋まる: まだ（出会える通りの名前だけ。`street`）→ 見かけた
 * （`met`。のぞいた日・料理の名前・通り）→ レシピがある（`own`）→ 食べた。数に入れるのは食べたものだけ。いま開いて
 * いるか・次はいつかは、どの段でも返さない（V-C04-15）。手に入れ方は、レシピ屋の棚と同じ在りか（`dishWhere4`）から決める。
 * 受け取って、まだ食べていない料理は `own`（影絵にせず、どの店で食べられるかを画面が出す。VU-94）。
 * @param {Life4} s 書類
 * @return {BookItem4[]} 項目
 */
function dineItems(s: Life4): BookItem4[] {
  const lv = heldLevel4(s, "gourmet");
  const rows = new Map(dishTable4().map((row) => [row.d.id, row]));
  return QUIZ_DISHES4.map((d) => {
    const row = rows.get(d.id);
    const where = row ? dishWhere4(s, row, lv) : "later";
    const it = itemOf(s, {key: `o:${d.id}`, fill: () => {
      const art = mediaRef4(`o:${d.id}`);
      return {name: d.name, src: {date: d.date, v: d.v},
        ...(art ? {art} : {})};
    }});
    const street = streetOf(d)?.name;
    const at = street ? {street} : {};
    if (it.at !== null) return {...it, ...at};
    if (where === "done") return {...it, ...at, own: true as const};
    const met = s.met?.[d.id];
    return withHow({...it, ...at, ...(typeof met === "number" ?
      {met: {id: d.id, name: d.name, at: met,
        ...(row && row.level > lv && where === "later" ?
          {level: row.level} : {})}} : {})}, HOW_OF4[where]);
  });
}

/**
 * 名所の部（撮れる名所）。並びは見た日の順。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @return {BookItem4[]} 項目
 */
function sightItems(s: Life4, world: World4): BookItem4[] {
  const marks = marks4(s, world);
  const order = landmarks4().map((m, i) => ({m, i}))
    .sort((a, b) => a.m.plot.seen.date.localeCompare(b.m.plot.seen.date) ||
      a.i - b.i);
  return order.map(({m}) => withHow(itemOf(s, {key: `l:${m.plot.id}`,
    fill: () => {
      const art = mediaRef4(`l:${m.plot.id}`);
      const lights = shotLights4(s, m.plot.id);
      return {name: m.plot.name, ...(lights.length ? {lights} : {}),
        src: {date: m.plot.seen.date, v: m.plot.seen.videoId,
          ...(m.plot.seen.t ? {t: Number(m.plot.seen.t)} : {})},
        ...(art ? {art} : {})};
    }}), HOW_OF_MARK4[markWhere4(s, m, marks)]));
}

/**
 * 珍品の出典（新しい珍品は `NEW_RARES4`、いまの珍品は `RARE_SRC4`）。
 * @param {string} id 珍品
 * @return {StreamSrc4 | null} 出典
 */
function rareSrc(id: string): StreamSrc4 | null {
  return NEW_RARES4.find((r) => r.id === id)?.src ?? RARE_SRC4[id] ?? null;
}

/**
 * 旅の記録の部（都市ごとに、行ったこと・見つけた地域の素材・珍品）。地域の素材 `m:` は都市を持たないので、
 * 出る都市の全部に並べる（表1-5 の下の注）。都市をまたぐ地域の素材の出典は、その行の都市の配信。
 * @param {Life4} s 書類
 * @return {BookItem4[]} 都市の項目（中に素材と珍品）
 */
function tripItems(s: Life4): BookItem4[] {
  const lv = heldLevel4(s, "travel");
  return CITIES4.map((c, i) => {
    const how = HOW_OF_TRIP4[tripWhere4(s, i, lv)];
    const foods = c.regional.map((f) => {
      const own = CITY_FOODS4.find((x) => x.id === f)?.src ?? c.src;
      return withHow(itemOf(s, {key: `m:${f}`,
        fill: () => ({name: foodName4(f), src: own})}),
      /* 同じ食材が、もう行けるほかの街で採れるなら「旅で見つける」 */
      how && foodCity4(s, f)?.where ? how : "trip");
    });
    const rares = c.rares.map((r) => withHow(itemOf(s, {key: `r:${r}`,
      fill: () => ({name: rareInfo4(r).name, src: rareSrc(r) ?? c.src})}),
    how ?? "rare"));
    const city = itemOf(s, {key: `t:${c.id}`,
      fill: () => ({name: c.name, src: c.src})});
    return {...city, items: [...foods, ...rares]};
  });
}

/**
 * **迎えた子を表に出してよいか**（V-C09-5 の改め。#1872・決定の記録 0098）。迎えていて、かつ
 * ペットの趣味が開いているときだけ。書類（`pets`・`wear.pet`）は消さず変えないので、趣味が開けば
 * 同じ子がそのまま戻る。着せ替え・図鑑の「連れて歩ける」・アラートの札・ペットの欄が、ここ1か所を見る。
 * @param {Life4} s 書類
 * @param {unknown} id ペットの id
 * @return {boolean} 出してよいか
 */
export function petShown4(s: Life4, id: unknown): boolean {
  return typeof id === "string" && !!s.hobbies?.pet &&
    (s.pets ?? []).includes(id);
}

/**
 * ペットの部（迎えた動物と、覚えた芸）。芸は、ペットの段が書く図鑑の `k:<ペット>.<芸>` を、芸の並び
 * （`PET_TRICKS4`。覚える順）で子に並べる。まだ迎えていない子の芸も影絵で並べ、分母に入れる。
 * @param {Life4} s 書類
 * @return {BookItem4[]} 項目
 */
function petItems(s: Life4): BookItem4[] {
  return PETS.map((p) => {
    const items = PET_TRICKS4.map((t) => itemOf(s, {key: `k:${p.id}.${t.id}`,
      fill: () => ({name: t.name})}));
    const it = withHow(itemOf(s, {key: `p:${p.id}`,
      fill: () => ({name: p.name})}), "adopt");
    if (it.at !== null && petShown4(s, p.id)) it.walk = true;
    return {...it, items};
  });
}

/**
 * 部の中の鍵（重ねずに）と、そのうち載った数。
 * @param {BookItem4[]} items 項目
 * @return {{got: number, of: number}} 数
 */
function countOf(items: BookItem4[]): {got: number; of: number} {
  const all = new Map<string, boolean>();
  const walk = (xs: BookItem4[]) => {
    for (const x of xs) {
      const k = String(x.key);
      all.set(k, (all.get(k) ?? false) || x.at !== null);
      if (x.items) walk(x.items);
    }
  };
  walk(items);
  return {got: [...all.values()].filter(Boolean).length, of: all.size};
}

/**
 * 品の向きの欄（#1979）。**傾けず返さないなら欄を足さない**（前からの書類・答えの形を変えない）。
 * @param {object} w 着せ替え
 * @return {object} `r`（度）・`f`（左右の反転）
 */
export function turn4(w: {r?: unknown; f?: unknown}):
  {r?: number; f?: boolean} {
  return {
    ...(typeof w.r === "number" && Number.isFinite(w.r) && w.r !== 0 ?
      {r: w.r} : {}),
    ...(w.f === true ? {f: true} : {}),
  };
}

/** 画面に返す着せ替え（V-A02-1） */
export type WearView4 = {
  item: string | null;
  pet: string | null;
  x: number;
  y: number;
  s: number;
  /** 傾き（度）と左右の反転（傾けず返さないなら欄が無い） */
  r?: number;
  f?: boolean;
  /** 付けた品の手に持つ絵（外れた・描けない品なら null） */
  hold: Hold4 | null;
  /**
   * 付けた品が図鑑に載っていないとき（市場で買っただけの品）の、いま手元に在る数。全部手放すと外れる（V-A02-3）。
   * 画面が、最後の1つを手放す前に1行で言う。図鑑に載っている品・何も付けていないときは欄が無い
   */
  hand?: number;
};

/** 画面に返す図鑑の欄 */
export type BookView4 = {
  parts: BookSection4[];
  /** 全部の部の、載った数と分母（V-E06-1） */
  total: {got: number; of: number};
  wear: WearView4;
  /**
   * 図鑑に載っていないが、いま手元に在って手に持てる品（市場で買っただけの品。V-A02-2）。新しく手に入れた順。
   * 図鑑の部にも数にも入らない（V-E03-2）
   */
  hand: HandItem4[];
};

/** 部の並び（V-E03-1 の順） */
export const BOOK_PARTS4: readonly BookPart4[] =
  ["cook", "dine", "sight", "trip", "pet"];

/**
 * 画面に返す着せ替え。
 * @param {Life4} s 書類
 * @return {WearView4} 形
 */
export function wearView4(s: Life4): WearView4 {
  const w = s.wear ?? {item: null, x: 0, y: 0, s: 0, pet: null};
  const item = typeof w.item === "string" && canWear4(s, w.item) ?
    w.item : null;
  const pet = petShown4(s, w.pet) ? w.pet as string : null;
  return {item, pet, x: w.x, y: w.y,
    s: w.s, ...turn4(w), hold: item ? holdArt4(item) : null,
    ...(item && s.dex?.[item] === undefined ? {hand: inHand4(s, item)} : {})};
}

/**
 * 図鑑に載っていないが、いま手元に在って手に持てる品（星のちがう同じ品は1つにまとめる）。
 * @param {Life4} s 書類
 * @return {HandItem4[]} 新しく手に入れた順
 */
function handItems4(s: Life4): HandItem4[] {
  const got = new Map<string, number>();
  for (const [bag] of bagEntries4(s, s.island)) {
    const key = handKey4(bag);
    if (!key || s.dex?.[key] !== undefined || !canWear4(s, key)) continue;
    got.set(key, Math.max(got.get(key) ?? 0, Number(s.bagAt?.[bag]) || 0));
  }
  return [...got].sort((a, b) => b[1] - a[1]).map(([key, at]) => {
    const id = key.slice(2);
    const photo = mediaRef4(key)?.photo;
    const name = key.startsWith("r:") ? rareInfo4(id).name :
      QUIZ_DISHES4.find((d) => `o:${d.id}` === key)?.name ??
        (key.startsWith("l:") ? landmarkOf(id)?.plot.name : undefined);
    return {key, at, ...(name ? {name} : {}),
      ...(photo ? {art: {photo}} : {}), wear: true as const};
  });
}

/**
 * **画面に返す図鑑の欄。**
 * @param {Life4} s 書類
 * @param {World4} world 島の様子（名所が建ったか）
 * @return {BookView4} 形
 */
export function bookView4(s: Life4, world: World4): BookView4 {
  const raw: Record<BookPart4, BookItem4[]> = {
    cook: cookItems(s),
    dine: dineItems(s),
    sight: sightItems(s, world),
    trip: tripItems(s),
    pet: petItems(s),
  };
  const parts = BOOK_PARTS4.map((id) => ({id, ...countOf(raw[id]),
    items: veil(g141(raw[id]))}));
  const total = parts.reduce((a, p) => ({got: a.got + p.got, of: a.of + p.of}),
    {got: 0, of: 0});
  return {parts, total, wear: wearView4(s), hand: handItems4(s)};
}
