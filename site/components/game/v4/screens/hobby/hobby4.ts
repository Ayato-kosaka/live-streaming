/**
 * **趣味の画面が読む口の欄の形と、増えるもの・島クエストの見せ方の表。**（VU-20〜VU-23）
 *
 * - 口の欄の形は、サーバーの返り値の写し（`functions/src/game/v4/hobbyview.ts`・`coop.ts`・`bookview.ts`・`pet.ts`）。
 *   画面は式を組み直さない（VU-27）。ここに在るのは、口の値 → 絵と字の割り当てだけ
 * - 名前と絵は品の表（料理の記録・`pics.ts`・`art.json`）とメニューのアイコンを引く。ここで名前や絵を書き写さない（VU-11）
 * - 字は遊ぶ人の言葉だけ（VU-8）。「上限」「累計」「旅枠」「同時処理」「合図」などの内部の言い方を出さない
 */

import type { WhereView4 } from "../../story/whereNext";
import { gameSize } from "../../../art";
import type { AskKind4, Asks4, CoopRow4, Count4, Hobby4, Plot4, View4 } from "../../api4";
import { askText4, canName4, nameOfKey4 } from "../../name4";
import { GATHER_FOODS4, SHAKE_TREES4 } from "../../district";
import type { Do4 } from "../../say4";
import { INK4, dishUrl4 } from "../../dishArt4";
import { dishPic4, foodPic4, mediaPic4 } from "../../pics";
import { HOBBY_NAME4, PLACE_ART4, iconSrc4 } from "../table4";
import { cityArt4 } from "../place/look4";
import type { Mark4Key } from "../place/Marks4";
import { tidyRow4 } from "./tidy4";
import { TERMS4 } from "../../terms4";

/* ================================================================ 口の欄の形 */

/** 伸びる能力（`hobbyview.ts` の `HobbySkill4`） */
export type HobbySkill4 = "carry" | "grace" | "cookLuck" | "edit" | "rareMeet" | "camera" | "trick";

/** そのレベルで増えるもの1つ（`hobbyview.ts` の `HobbyGain4`。`where` は本人から見た在りか。古い口は返さない） */
export type HobbyGain4 =
  | { kind: "city"; id: string; name: string; food: string; where?: Where4 }
  | { kind: "ride"; id: "walk" | "bus" | "mini" | "flix"; name: string }
  | { kind: "recipe"; id: string; where?: Where4; travel?: number }
  | { kind: "star"; n: number }
  | { kind: "dish"; id: string | null; name: string | null; photo: string | null; where: Where4 }
  | { kind: "landmark"; name: string | null; photo: string | null; where?: MarkWhere4 }
  | { kind: "pets"; n: number }
  | { kind: "skill"; id: HobbySkill4 };

/** レシピ屋で買う中身の、本人から見た在りか（`shelf.ts` の `Where4`。どこで手に入るか） */
export type Where4 = "done" | "story" | "chapter" | "shelf" | "wait" | "later";
/** 名所の、本人から見た様子（`hobbyview.ts` の `MarkWhere4`） */
export type MarkWhere4 = "shot" | "ready" | "veil" | "build" | "later";

/**
 * 料理の在りかの字（美食家の画面の「増えるもの」の2行目。どこで手に入るかを、遊ぶ人の言葉で。2026-12-21 の指摘:
 * 「？？？」が並ぶだけで、レシピ屋で買えることが分からなかった）。
 */
export const DISH_WHERE4: Record<Where4, string> = {
  shelf: "レシピ屋で買える料理",
  story: "買った料理（受け取る前）",
  done: "料理通りで食べられる料理",
  chapter: "お話の中で受け取る料理",
  wait: "お話が進むとレシピ屋に並ぶ料理",
  later: "レベルが上がるとレシピ屋に並ぶ料理",
};

/** 料理の在りかの短い字（梯子の行の名前の下。どこで手に入るか） */
export const DISH_WHERE_SHORT4: Record<Where4, string> = {
  shelf: "レシピ屋で買える",
  story: "受け取る前",
  done: "料理通りで食べられる",
  chapter: "お話でもらう",
  wait: "お話が進むと並ぶ",
  later: "レシピ屋に並ぶ",
};

/**
 * 行き先とレシピの在りかの字（カードの1行目）。レベルが上がって増えるのは「レシピ屋で買える」までで、使えるのは買ってお話を
 * 終えたあと。前は「行ける都市」「作れるレシピ」と言っていて、レベルが上がったのに行けない・作れないと見えた（2026-12-22 の点検）
 */
export const CITY_WHERE4: Record<Where4, string> = {
  shelf: "レシピ屋で買える行き先",
  story: "買った行き先（お話のとちゅう）",
  done: "行ける都市",
  chapter: "お話の中で行けるようになる都市",
  wait: "お話が進むとレシピ屋に並ぶ行き先",
  later: "レシピ屋に並ぶ行き先",
};
export const RECIPE_WHERE4: Record<Where4, string> = {
  shelf: "レシピ屋で買えるレシピ",
  story: "買ったレシピ（お話のとちゅう）",
  done: "作れるレシピ",
  chapter: "お話の中で受け取るレシピ",
  wait: "お話が進むとレシピ屋に並ぶレシピ",
  later: "レシピ屋に並ぶレシピ",
};
/** 名所の字（建つ・布を外すまで撮れない。`later` は、建っていてレベルだけ足りないもの） */
export const MARK_WHERE4: Record<MarkWhere4, string> = {
  shot: "撮った名所",
  ready: "撮れる名所",
  veil: "布を外すと撮れる名所",
  build: "島に建つと撮れる名所",
  later: "撮れるようになる名所",
};

/** 同じものの短い字（梯子の行の名前の下） */
const CITY_SHORT4: Record<Where4, string> = { ...DISH_WHERE_SHORT4, story: "お話のとちゅう", done: "行ける", chapter: "お話で行ける" };
const RECIPE_SHORT4: Record<Where4, string> = { ...DISH_WHERE_SHORT4, story: "お話のとちゅう", done: "作れる" };
const MARK_SHORT4: Record<MarkWhere4, string> = { shot: "撮った", ready: "撮れる", veil: "布を外すと撮れる", build: "島に建つと撮れる", later: "" };

/**
 * 梯子の行の、名前の下に添える短い字（どこで手に入るか・いま使えるか）。
 * @param g 増えるもの
 * @return 字（添えることが無ければ空）
 */
export function gainShort4(g: HobbyShow4): string {
  switch (g.kind) {
    case "dish":
      return DISH_WHERE_SHORT4[g.where] ?? "";
    case "city":
      return g.where ? (CITY_SHORT4[g.where] ?? "") : "";
    case "recipe":
      return g.travel ? `旅歩きのレベル${g.travel}で並ぶ` : g.where ? (RECIPE_SHORT4[g.where] ?? "") : "";
    case "landmark":
      return g.where ? (MARK_SHORT4[g.where] ?? "") : "";
    case "marks":
      return marksHow4(g);
    /* 名前がそのまま「何が増えるか」を言う物 */
    case "pets":
    case "ride":
    case "skill":
    case "star":
      return "";
  }
}

/**
 * もう手にあるか。レシピ屋で買うもの・名所は在りかで決まり、ほか（乗り物・星・腕前など）はレベルが届けば手に入る。
 * @param g 増えるもの（レベルの届いた段のもの）
 * @return 手にあれば true
 */
export const gainGot4 = (g: HobbyGain4): boolean =>
  g.kind === "landmark" ? !g.where || g.where === "shot" || g.where === "ready" : g.kind === "city" || g.kind === "recipe" || g.kind === "dish" ? !g.where || g.where === "done" : true;

/** 梯子の1段 */
export type HobbyStep4 = { level: number; gains: HobbyGain4[] };

/** 趣味1つ（`engine.ts` の `view4` の `hobbies[]`） */
export type HobbyRow4 = {
  id: Hobby4;
  open: boolean;
  by: string | null;
  level: number;
  xp?: number;
  into?: number;
  need?: number;
  cap?: number;
  ladder?: HobbyStep4[];
};

/** 図鑑の項目（`bookview.ts` の `BookItem4`。まだのものは `key` も null） */
export type BookItem4 = {
  key: string | null;
  at: number | null;
  name?: string;
  best?: number;
  n?: number;
  failed?: true;
  /** 出る通りの名前（外食。まだ会っていない料理にも付く。V-E03-1） */
  street?: string;
  /** 見かけた料理（外食。のぞいたが、まだ食べていない） */
  met?: { id: string; name: string; at: number; /** レシピ屋に並ぶ習熟度（まだ届いていないときだけ） */ level?: number };
  /** もう撮った光（名所。`photo.ts` の `LIGHTS4`） */
  lights?: string[];
  src?: { date: string; v: string; t?: number };
  art?: { photo: string; card: boolean; v: string; date: string; mark: "video" | "camera" };
  items?: BookItem4[];
};

/** 図鑑の部 */
export type BookPart4 = "cook" | "dine" | "sight" | "trip" | "pet";

/** 図鑑の欄 */
export type BookView4 = { parts: { id: BookPart4; got: number; of: number; items: BookItem4[] }[] };

/** ペット1匹の様子（`pet.ts` の `PetOne4`） */
export type PetOne4 = {
  id: string;
  name: string;
  art: string | null;
  bond: number;
  energy: { v: number; max: number };
  full: { v: number; max: number; low: boolean };
  tricks: { learned: string[]; next: { id: string; n: number; need: number } | null };
};

/** ペットの欄（`pet.ts` の `PetView4`。お世話の札が読む所だけ） */
export type PetView4 = {
  cap: number;
  have: number;
  pets: PetOne4[];
  trickNames: { id: string; name: string }[];
  /** ペットの家で会える子（図鑑のまだの子の名前と絵に使う） */
  shop?: { id: string; name: string; art: string; adopted: boolean }[];
};

/** 趣味の画面が読む口の答え（`View4` に、ほかの部品の欄を足したもの） */
export type HobbyView4 = Omit<View4, "hobbies"> & {
  hobbies: HobbyRow4[];
  book?: BookView4;
  pet?: PetView4;
  /** 持っている料理（どの店で食べられるか。`story/whereNext.ts` が読む） */
  gourmet?: WhereView4["gourmet"];
};

/* ================================================================ 部と趣味（VU-22） */

/** 趣味 → 図鑑の部（1対1） */
export const PART_OF4: Record<Hobby4, BookPart4> = { cook: "cook", gourmet: "dine", photo: "sight", travel: "trip", pet: "pet" };

/** 図鑑の札の上の「n / m」の言葉 */
export const BOOK_LABEL4: Record<Hobby4, string> = {
  cook: "作った料理",
  gourmet: "食べた料理",
  photo: "撮った名所",
  travel: "旅で見つけたもの",
  pet: "迎えた子と覚えた芸",
};

/* ================================================================ 増えるもの（VU-21） */

/** 増えるもの1つの見せ方 */
export type GainLook4 = {
  /** 絵（星の行は null。星の部品で描く） */
  art: string | null;
  /** 絵を影絵にする（まだ行っていない店・撮っていない名所） */
  shade?: boolean;
  /** 名前（1行目） */
  label: string;
  /** 何が増えたか（2行目） */
  what: string;
  /** 星の行の数 */
  stars?: number;
  /** 伸びる能力の図（`Marks4.tsx`）。前は趣味のアイコンの同じ絵が縦に並び、違いが字でしか分からなかった */
  mark?: Mark4Key;
  /** 絵が写真（料理・名所。縦長・横長のまま。画面は角丸の正方形に切りそろえる） */
  photo?: boolean;
};

/** 乗り物の絵（乗り場の絵の表。徒歩は旅歩きのアイコン） */
const RIDE_ART: Record<string, string> = { bus: "errand-citybus", mini: "errand-minibus", flix: "errand-coach" };

/** 星の行の言葉（何の星か。VU-21 の表） */
const STAR_WHAT: Partial<Record<Hobby4, string>> = {
  cook: "作れる料理の星",
  gourmet: "作れる動画素材の星",
  photo: "撮れる写真素材の星",
};

/**
 * 伸びる能力の1行（遊ぶ人の言葉。どれだけ伸びるかの数は出さない。V-C01-5）。
 * @param id 能力
 * @return 字
 */
function skillLine(id: HobbySkill4): string {
  switch (id) {
    case "carry":
      return "旅で持ち帰る食材が増える";
    case "grace":
      return "ちょうどいい時を逃しにくくなる";
    case "cookLuck":
      return "いい星の料理ができやすくなる";
    case "edit":
      return "ショートの編集が早くなる";
    case "rareMeet":
      return "珍しい店に出会いやすくなる";
    case "camera":
      return "カメラの動きがゆっくりになる";
    case "trick":
      return "芸を早く覚えるようになる";
    default:
      /* 画面の知らない能力（口のほうが新しい） */
      return "できることが増える";
  }
}

/** 伸びる能力の短い字（梯子の行。長い1行は「次のレベルで増えるもの」のカード。数は出さない。V-C01-5） */
const SKILL_SHORT4: Record<HobbySkill4, string> = {
  carry: "持ち帰りが増える",
  grace: "合図を逃しにくい",
  cookLuck: "いい星が出やすい",
  edit: "編集が早い",
  rareMeet: "珍しい店に会いやすい",
  camera: "カメラがゆっくり",
  trick: "芸を早く覚える",
};
/** 伸びる能力の図 */
const SKILL_MARK4: Record<HobbySkill4, Mark4Key> = { carry: "basket", grace: "bell", cookLuck: "spark", edit: "film", rareMeet: "find", camera: "camera", trick: "trick" };
/**
 * 梯子の行の、伸びる能力の短い字。
 * @param id 能力
 * @return 字
 */
export const skillShort4 = (id: HobbySkill4): string => SKILL_SHORT4[id] ?? "できることが増える";

/**
 * 画面に出す増えるもの1つ。`marks` は、まだ名前の分からない名所を、同じ様子（撮れる・布を外すと撮れる・島に建つと撮れる）
 * どうしでまとめた1つ（「？？？」を名所の数だけ並べない）。
 */
export type HobbyShow4 = HobbyGain4 | { kind: "marks"; n: number; where?: MarkWhere4 };

/** まとめた名所の様子の字（撮れるもの・レベルだけ足りないものは空。「撮れる名所が2か所増える」と言う） */
export const marksHow4 = (g: { where?: MarkWhere4 }): string => (g.where === "veil" || g.where === "build" ? MARK_SHORT4[g.where] : "");

/**
 * その段の増えるものを、画面に出す形にする（まだ名前の分からない名所だけ、様子ごとの数の1つにまとめる）。
 * @param gains 口の並び
 * @return 出す並び
 */
export function packGains4(gains: readonly HobbyGain4[]): HobbyShow4[] {
  const key = (g: HobbyGain4): string | null => (g.kind === "landmark" && !g.name ? marksHow4(g) : null);
  const keys = gains.map(key);
  return gains.flatMap((g, i): HobbyShow4[] => {
    if (g.kind !== "landmark" || keys[i] === null) return [g];
    if (keys.indexOf(keys[i]) !== i) return [];
    return [{ kind: "marks", n: keys.filter((k) => k === keys[i]).length, ...(g.where ? { where: g.where } : {}) }];
  });
}

/** 梯子の1行（伸びだけの同じ段が続くところは、`from`〜`to` の1行にまとめる） */
export type LadderRow4 = {
  from: number;
  to: number;
  state: "done" | "next" | "later";
  /** 中身が全部手にある（レベルが届いていても、買っていない・建っていないものが1つでもあれば false。「済み」でなく「開いた」と出す） */
  got: boolean;
  gains: HobbyShow4[];
};

/**
 * 梯子の行。増えるものが無い段は出さず、いまより先で最初に増える段を「次」にする（上げても何も増えない段が「次」として
 * 強調されていた）。伸びる能力だけの同じ段が続くところは、1行にまとめる。
 * @param ladder 口の梯子
 * @param lv いまのレベル
 * @return 行
 */
export function ladderRows4(ladder: readonly HobbyStep4[], lv: number): LadderRow4[] {
  const next = ladder.find((s) => s.level > lv && s.gains.length)?.level;
  const skills = (g: readonly HobbyShow4[]) => (g.every((x) => x.kind === "skill") ? g.map((x) => (x.kind === "skill" ? x.id : "")).join() : null);
  const out: LadderRow4[] = [];
  for (const s of ladder) {
    if (!s.gains.length) continue;
    const got = s.gains.every(gainGot4);
    const row: LadderRow4 = { from: s.level, to: s.level, state: s.level <= lv ? "done" : s.level === next ? "next" : "later", got, gains: packGains4(s.gains) };
    const old = out[out.length - 1];
    const same = skills(row.gains);
    if (old && old.state === row.state && row.state !== "next" && same && skills(old.gains) === same) old.to = s.level;
    else out.push(row);
  }
  return out;
}

/**
 * 増えるもの1つの絵と字。
 * @param h 趣味
 * @param g 増えるもの
 * @return 見せ方（絵が引けなければ趣味のアイコン）
 */
export function gainLook4(h: Hobby4, g: HobbyShow4): GainLook4 {
  const icon = iconSrc4(h);
  switch (g.kind) {
    case "city":
      /* 都市の絵は乗り場の行き先と同じ（前はその都市の食材の絵で、街の名前の横にトマトが出た） */
      return { art: cityArt4(g.id) ?? foodPic4(g.food) ?? icon, label: g.name, what: (g.where && CITY_WHERE4[g.where]) || "レシピ屋に並ぶ行き先" };
    case "ride":
      return { art: (RIDE_ART[g.id] ? gameSize(RIDE_ART[g.id])?.src : null) ?? iconSrc4("travel"), label: g.name, what: "乗れる乗り物" };
    case "recipe":
      return { art: dishPic4(g.id) ?? icon, label: nameOfKey4(`d:${g.id}`, "新しいレシピ"), what: g.travel ? `旅歩きのレベル${g.travel}で並ぶレシピ` : (g.where && RECIPE_WHERE4[g.where]) || "レシピ屋に並ぶレシピ" };
    case "star":
      if (!(g.n > 0)) break;
      return { art: null, label: `星${g.n}まで`, what: STAR_WHAT[h] ?? "星", stars: g.n };
    case "dish":
      /* 街で見かけた料理（まだ並ばない）: 図鑑と同じ影絵と名前 */
      if (g.where === "later" && g.id && g.name) return { art: dishUrl4(g.id, INK4), label: g.name, what: "レシピ屋に並ぶ、見かけた料理" };
      return g.name
        ? { art: mediaPic4(g.photo) ?? icon, photo: !!g.photo, label: g.name, what: DISH_WHERE4[g.where] ?? DISH_WHERE4.shelf }
        : { art: icon, shade: true, label: "？？？", what: DISH_WHERE4[g.where] ?? DISH_WHERE4.later };
    case "landmark": {
      const what = (g.where && MARK_WHERE4[g.where]) || "撮れる名所";
      return g.name ? { art: g.photo ?? icon, photo: !!g.photo, label: g.name, what } : { art: icon, shade: true, label: "？？？", what };
    }
    case "marks":
      return { art: icon, mark: "sight", label: `名所が${g.n}か所`, what: marksHow4(g) || "撮れるようになる" };
    case "pets":
      return { art: icon, label: `${g.n}匹まで暮らせる`, what: "いっしょに暮らせる子" };
    case "skill":
      return { art: icon, mark: SKILL_MARK4[g.id], label: skillLine(g.id), what: "上手になる" };
  }
  /* 口が画面の知らない種類を返しても、画面を落とさない（サイトと口は別々に配るので、版の違うあいだが必ずある。
     「入れる店」（`shop`）を料理（`dish`）に替えた 2026-12-22 に、開きっぱなしの画面が2度落ちた） */
  return { art: icon, label: "？？？", what: "増えるもの", shade: true };
}

/**
 * 習熟度が上がった瞬間の、増えたもののカードの行（第1工程の祝いの部品 `ui/notice.tsx` の `Gain4` の `rows`）。
 * 島民レベルの返事（`screens/reply4.ts`）が、趣味のレベルが上がったときに呼ぶ。
 * @param raw 上がったあとの趣味の行（口の答え）
 * @param from 上がる前のレベル（その次の段から、いまのレベルまでを全部出す）
 * @return 行（増えるものが無ければ空。祝いだけ出る）
 */
export function hobbyGainRows4(raw: HobbyRow4 | undefined, from: number): { art: string; label: string; note?: string }[] {
  const row = tidyRow4(raw);
  if (!row?.ladder) return [];
  const out: { art: string; label: string; note?: string }[] = [];
  for (const st of row.ladder) {
    if (st.level <= from || st.level > row.level) continue;
    /* レベルが届いてもまだ並ばないものは、増えたと言わない */
    const real = st.gains.filter((g) => !((g.kind === "city" || g.kind === "recipe" || g.kind === "dish") && g.where === "wait"));
    for (const g of packGains4(real)) {
      const look = gainLook4(row.id, g);
      out.push({ art: look.art ?? iconSrc4(row.id), label: look.label, note: look.what });
    }
  }
  return out.slice(0, 6);
}

/* ================================================================ 島クエスト（VU-23） */

/** 趣味 → 島の発展の行（ペットは持たない。口が `hobby` を返さないときの読み） */
export const ROW_OF4: Partial<Record<Hobby4, CoopRow4["kind"]>> = { travel: "tripSlot", cook: "stove", gourmet: "editSlot", photo: "landmark" };

/**
 * 次に増える番号（いまの数の次から、次の段の数まで）。段で2つ以上増えるとき（コンロは K-70 で 2台 → 4台）は、
 * 増える番号を全部書く。「4台目のコンロ」だけでは、3台目を飛ばすように読める（2026-12-21 の指摘）。
 * @param cur いまの数
 * @param n 次の段の数
 * @param unit 番号の後ろ（「台目」「つ目」）
 * @return 番号の言葉（例: 「3台目」「3台目と4台目」「3〜5台目」）
 */
export const nextNums4 = (cur: number, n: number, unit: string): string => {
  const from = Math.min(cur + 1, n);
  if (n <= from) return `${n}${unit}`;
  if (n === from + 1) return `${from}${unit}と${n}${unit}`;
  return `${from}〜${n}${unit}`;
};

/**
 * 島クエストの行の見せ方。`nextArt` は、いまの数から、次に増えるもの1つの絵の鍵（無ければ `art`。建物の絵を2度並べると、何が
 * 増えるのか絵で分からない）。`next` は、いまの数と次の段の数から「次に増えるもの」の言葉。
 * 建物の絵は、いまの島に建っている物（`PLACE_ART4`）から引く（前の版の島の停留所や編集所の絵が残っていた）
 */
export const QUEST4: Record<CoopRow4["kind"], { title: string; unit: string; art: string; nextArt?: (cur: number) => string; next: (n: number, cur: number) => string }> = {
  tripSlot: { title: "いちどに待てる旅の荷物", unit: "つ", art: PLACE_ART4.busstop, nextArt: () => "errand-coach", next: (n, cur) => `${nextNums4(cur, n, "つ目")}の荷物` },
  /* 台所は宿の中にある。大きい絵は宿、次に増えるものはコンロ */
  stove: { title: "宿の台所のコンロ", unit: "台", art: PLACE_ART4.hostel, nextArt: (cur) => `stove-${(cur % 8) + 1}:open`, next: (n, cur) => `${nextNums4(cur, n, "台目")}のコンロ` },
  /* 机だけの絵は無いので、机とパソコンの見える窓の絵を寄せて見せる（`Hobby4.tsx` の `data-look="desk"`） */
  editSlot: { title: "編集所の編集の机", unit: "台", art: PLACE_ART4.edit, nextArt: () => "shorts-studio", next: (n, cur) => `${nextNums4(cur, n, "台目")}の編集の机` },
  landmark: { title: "島に建つ名所", unit: "か所", art: "xmas-market-big:built", nextArt: () => "plot-scaffold", next: () => "次の名所" },
};

/** 進める遊び（数えの種類）→ いま終えられるものを引く欄（口の `asks.can`）と、その遊びの対象を言う言葉 */
const CAN_OF4: Record<Count4, { can: readonly AskKind4[]; any: string }> = {
  cook: { can: ["cook"], any: "料理" },
  trip: { can: ["trip"], any: "街の荷物" },
  dine: { can: ["dine"], any: "お店の料理" },
  shot: { can: ["photo"], any: "名所の写真" },
  gather: { can: ["pick", "shake"], any: "食材" },
  edit: { can: ["edit"], any: "動画や写真" },
};
/** 施設の行に例として並べる数（どれでも進むので、全部は並べない） */
const NEED_MAX4 = 3;

/** 対象の鍵・することの文（「アヒージョを作る」）・本人がいまできるか */
export type Need4 = { key: string; say: string; can: boolean };

/** 揺すって採る食材（オリーブの林）。採集のほかの食材は、拾うか掘る */
const TREE4: ReadonlySet<string> = new Set(SHAKE_TREES4.map((spot) => GATHER_FOODS4.shake[spot]));
/** 対象の鍵の頭 → すること（名所に効くものを、動きまで言う） */
const DO_OF4: Readonly<Record<string, (id: string) => Do4>> = {
  d: () => "cook",
  o: () => "dine",
  t: () => "go",
  l: () => "photo",
  s: () => "dine",
  m: (id) => (GATHER_FOODS4.pick.includes(id) ? "pick" : TREE4.has(id) ? "shake" : "dig"),
};
/**
 * 対象の鍵を、することの文にする（名前だけでは、作るのか食べるのかが分からない）。
 * @param key 対象の鍵
 * @return 文（この画面の知らない鍵は null）
 */
export function needSay4(key: string): string | null {
  const as = DO_OF4[key.split(":")[0]]?.(key.slice(2));
  return as && canName4(key) ? askText4({ on: key }, { as, short: true }) : null;
}

const needs = (keys: readonly string[], can: (key: string) => boolean): Need4[] =>
  keys.flatMap((key) => {
    const say = needSay4(key);
    return say ? [{ key, say, can: can(key) }] : [];
  });

/**
 * 施設の行（コンロ・旅の枠・編集の机）を進めるもの（VU-23）。いま作れる料理・行ける街・手もとの素材から3つまでと、
 * ほかのものでも進むことの1行。まだ1つもできない人には、1品だけを例に出さない（その品でないと進まないように読める）
 * @param by 進める遊びの種類
 * @param asks 口の `asks`
 * @return 例と1行
 */
export function rowNeeds4(by: readonly Count4[], asks: Asks4 | undefined): { list: Need4[]; line: string } {
  const rows = by.flatMap((k) => (CAN_OF4[k] ? [CAN_OF4[k]] : []));
  const list = needs(rows.flatMap((r) => r.can).flatMap((c) => asks?.can[c] ?? []), () => true).slice(0, NEED_MAX4);
  const any = rows.map((r) => r.any).join("や");
  return { list, line: any ? `${list.length ? "ほかの" : "どの"}${any}でも進みます` : "" };
}

/**
 * 名所1軒に効くもの（いまできるものを先に）。
 * @param p 建設中の名所
 * @param asks 口の `asks`
 * @param dishes 持っているお店の料理（食事の依頼は通りを名指すので、料理ができるかは `asks` に無い）
 * @return 対象
 */
export function plotNeeds4(p: Plot4, asks: Asks4 | undefined, dishes: readonly { id: string }[] = []): Need4[] {
  const can = new Set([...Object.values(asks?.can ?? {}).flat(), ...dishes.map((d) => `o:${d.id}`)]);
  return needs([...p.likes, ...(p.shot ? [p.shot] : [])], (key) => can.has(key)).sort((a, b) => Number(b.can) - Number(a.can));
}

/** 布をかぶっている名所の名前（2か所までは名指し） */
export const veilNames4 = (ids: readonly string[]) => {
  const names = ids.map((id) => `l:${id}`).filter(canName4).map((k) => nameOfKey4(k));
  return names.length ? `${names.slice(0, 2).join("と")}${names.length > 2 ? "など" : ""}` : "建った名所";
};

/** 趣味の名前（表の1か所を引く） */
export const hobbyName4 = (h: Hobby4) => HOBBY_NAME4[h];
