/**
 * 島のくらし Ver.4 の**趣味の画面の習熟度の札に返すもの**（`docs/island-game-v4-screens.md`
 * VU-21・VU-27。`docs/island-game-v4.md` 16章 V-C10-1〜V-C10-5）。
 *
 * - **経験値の進み**（`hobbyXp4`）: 累計・いまのレベルの頭からの分・次のレベルまでに要る分（K-51）。
 *   上限のレベルでは要る分を 0 にする。5つの趣味で同じ表を読む
 * - **レベルの梯子**（`hobbyLadder4`）: レベル1から上限まで、そのレベルで増えるものの並び。中身と数は
 *   V- と K- の表のまま（VU-21）で、**各趣味の部品の関数をそのまま呼ぶ**（式を写さない）:
 *
 * | 趣味 | 増えるもの（中身） | 伸びるもの（能力。V-C10-2） |
 * | --- | --- | --- |
 * | 旅歩き | レシピ屋に並ぶ行き先・乗れる乗り物（K-25） | 持ち帰る食材の上乗せ（K-22） |
 * | クッキング | レシピ屋に並ぶレシピ（レシピの段）・料理の星の上限（K-52） | 押せる時間（K-69）・高い星の出やすさ（K-71） |
 * | 美食家 | 飲食店街に出る料理（K-37。棚と同じ表）・動画素材の星（K-52） | 編集の速さ（K-44）・珍しい店の出会いやすさ（K-37） |
 * | 名所写真家 | 撮れるようになる名所（K-39 の段）・写真素材の星の上限（K-52） | カメラの動きの遅さ（K-40） |
 * | ペット | いっしょに暮らせる子の数（K-48） | 芸の覚えやすさ（K-50） |
 *
 * - **行き先・レシピ・料理・名所には、本人から見た在りか（`where`）を添える。** レベルが上がって増えるのは「買える」
 *   「撮れる」ところまでで、手に入るのは買って物語を終えたとき・名所が建って布を外したとき。レベルだけで済みと言うと、
 *   もらえていない不具合に見えた（`shelf.ts` の `Where4`・ここの `MarkWhere4`）
 * - **名所は、まだ撮っていないものの正体を返さない**（図鑑の影絵と同じ。V-E03-4・V-C06-2）。図鑑に
 *   載ったものだけ名前と絵を返し、ほかは数だけ（`name: null`）。料理は、まだのレベルの料理だけ正体を返さない
 *   （いまのレベルの料理はレシピ屋の棚に名前が出ている）
 * - 能力は「伸びた」ことだけを返す（`skill`）。計算の途中の数は返さない（VU-8）。持ち帰る食材だけは
 *   遊ぶ人の数（食材 +N）なので `n` を付ける
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）と各部品の関数からだけ読む。
 */

import {floorXp4, level4} from "./catalog";
import {islandPlots4} from "./chapter";
import {RECIPES4, cookLevel, graceMs} from "./cook";
import {
  editMs4,
  gourmetLevel,
  streetsOf4,
  weightOf,
} from "./gourmet";
import {K} from "./k.gen";
import {type World4} from "./level";
import {petCap, trickNeed} from "./pet";
import {
  builtOf,
  camSpeed4,
  landmarks4,
  type Landmark4,
  landmarkView,
  photoLevel,
  unlockLv,
  unveiledOf4,
} from "./photo";
import {hobbyLevel4} from "./mastery";
import {starCap} from "./quality";
import {
  dishTable4,
  dishWhere4,
  recipeWhere4,
  tripWhere4,
  type Where4,
} from "./shelf";
import {
  CITIES4,
  RIDES4,
  RIDE_NAMES,
  cityLevel,
  levelBonus,
  rideLevel,
  type Ride4,
} from "./travel";
import {type Hobby4, type Life4} from "./shape";

/* ======================================================= 経験値の進み */

/** 趣味の経験値の進み（画面の帯と分数） */
export type HobbyXp4 = {
  /** 累計 */
  xp: number;
  /** いまのレベルの頭から入った分 */
  into: number;
  /** 次のレベルまでに要る分（上限のレベルなら 0） */
  need: number;
  /** レベルの上限（K-51） */
  cap: number;
};

/**
 * **趣味の経験値の進み**（K-51。レベルは `level4` と同じ読み）。
 * @param {Life4} s 書類
 * @param {Hobby4} h 趣味
 * @return {HobbyXp4} 進み
 */
export function hobbyXp4(s: Life4, h: Hobby4): HobbyXp4 {
  const xp = Math.max(0, Number(s.xp?.[h]) || 0);
  const lv = level4(xp);
  const {cum, cap} = K["K-51"];
  const top = lv >= cap || lv >= cum.length;
  const floor = floorXp4(lv);
  return {xp, into: top ? 0 : xp - floor,
    need: top ? 0 : cum[lv] - floor, cap};
}

/* ======================================================= レベルの梯子 */

/** 能力（伸びるもの。V-C10-2） */
export type HobbySkill4 =
  /** 旅歩き: 持ち帰る食材が増える（K-22。増える数は返さない。V-C01-5） */
  | "carry"
  /** クッキング: 押せる時間がのびる（K-69） */
  | "grace"
  /** クッキング: 高い星が出やすくなる（K-71） */
  | "cookLuck"
  /** 美食家: ショートの編集が早くなる（K-44） */
  | "edit"
  /** 美食家: 珍しい店に出会いやすくなる（K-37） */
  | "rareMeet"
  /** 名所写真家: カメラの動きがゆっくりになる（K-40） */
  | "camera"
  /** ペット: 芸を早く覚える（K-50） */
  | "trick";

/**
 * 名所1つの、本人から見た様子（名前は返さない）。
 * - `shot`: 撮った
 * - `ready`: 撮れる（建って、布を外して、物語を終えた）
 * - `veil`: 建っていて、まだ布を外していない（物語のとちゅうも）
 * - `build`: まだ島に建っていない（レベルが届いていなくても。上がっただけでは撮れないので先に言う）
 * - `later`: 建っていて、名所写真家のレベルが上がると撮れる
 */
export type MarkWhere4 = "shot" | "ready" | "veil" | "build" | "later";

/** そのレベルで増えるもの1つ */
export type HobbyGain4 =
  /** レシピ屋に並ぶ行き先（`food` はその都市でしか出ない地域の素材。絵に使う） */
  | {kind: "city"; id: string; name: string; food: string; where: Where4}
  /** 乗れる乗り物 */
  | {kind: "ride"; id: Ride4; name: string}
  /**
   * レシピ屋に並ぶレシピ（名前と絵は画面が料理の記録から引く）。`travel` は、材料の採れる街に旅歩きのレベルが
   * 届いていないときの、要るレベル
   */
  | {kind: "recipe"; id: string; where: Where4; travel?: number}
  /** 星の上限（作れる料理・作れる動画素材・撮れる写真素材の星） */
  | {kind: "star"; n: number}
  /**
   * 飲食店街に出る料理（レシピ屋の美食家の棚と同じ表）。`where` はどこで手に入るか（`shelf.ts` の `Where4`）。
   * まだのレベルの料理は `id`・`name`・`photo` が null
   */
  | {kind: "dish"; id: string | null; name: string | null;
      photo: string | null; where: Where4}
  /** 撮れる名所（撮ったことのない名所は `name`・`photo` が null） */
  | {kind: "landmark"; name: string | null; photo: string | null;
      where: MarkWhere4}
  /** いっしょに暮らせる子の数 */
  | {kind: "pets"; n: number}
  /** 伸びる能力（どれだけ伸びるかの数は返さない。画面で仕組みを説明しない。V-C01-5） */
  | {kind: "skill"; id: HobbySkill4};

/** 梯子の1段 */
export type HobbyStep4 = {level: number; gains: HobbyGain4[]};

/**
 * レベル `lv` で値が前のレベルより良くなったか（能力の段を、各部品の関数の値で見る）。
 * @param {number} lv レベル（2 から）
 * @param {function(number): number} f 値（大きいほど良い）
 * @return {boolean} 良くなったか
 */
const grew = (lv: number, f: (n: number) => number): boolean =>
  lv >= 2 && f(lv) > f(lv - 1);

/**
 * 星の上限が上がるレベルか（K-52。レベル1はその上限）。
 * @param {number} lv レベル
 * @return {HobbyGain4[]} 星の行（変わらなければ空）
 */
function starGain(lv: number): HobbyGain4[] {
  return lv === 1 || starCap(lv) > starCap(lv - 1) ?
    [{kind: "star", n: starCap(lv)}] : [];
}

/**
 * 旅歩きのそのレベルで増えるもの。
 * @param {Life4} s 書類
 * @param {number} lv レベル
 * @return {HobbyGain4[]} 並び
 */
function travelAt(s: Life4, lv: number): HobbyGain4[] {
  const own = s.hobbies?.travel ? hobbyLevel4(s, "travel") : 0;
  const out: HobbyGain4[] = [];
  CITIES4.forEach((c, i) => {
    if (cityLevel(i) === lv) {
      out.push({kind: "city", id: c.id, name: c.name, food: c.regional[0],
        where: tripWhere4(s, i, own)});
    }
  });
  for (const r of RIDES4) {
    if (rideLevel(r) === lv) {
      out.push({kind: "ride", id: r, name: RIDE_NAMES[r]});
    }
  }
  if (grew(lv, levelBonus)) {
    out.push({kind: "skill", id: "carry"});
  }
  return out;
}

/**
 * クッキングのそのレベルで増えるもの（物語で開くレシピはレシピ屋に並ばないので入れない。V-C03-7）。
 * @param {Life4} s 書類
 * @param {number} lv レベル
 * @return {HobbyGain4[]} 並び
 */
function cookAt(s: Life4, lv: number): HobbyGain4[] {
  const own = s.hobbies?.cook ? cookLevel(s) : 0;
  const out: HobbyGain4[] = RECIPES4
    .filter((r) => !r.story && r.tier === lv)
    .map((r) => ({kind: "recipe" as const, id: r.id,
      ...recipeWhere4(s, r, own)}));
  out.push(...starGain(lv));
  if (grew(lv, graceMs)) out.push({kind: "skill", id: "grace"});
  if (lv >= 2 && Number(K["K-71"].highPerLevel) > 0) {
    out.push({kind: "skill", id: "cookLuck"});
  }
  return out;
}


/**
 * 美食家のそのレベルで増えるもの（その章の島の飲食店街に出る料理。V-C04-7: 飲食店街に出るのは、レシピ屋で買って物語を
 * 終えた料理だけ）。料理はレシピ屋の美食家の棚と**同じ表**（`shelf.ts` の `dishTable4`）から並べ、どこで手に入るか
 * （`where`）を添える。いまのレベルで手に入る料理（棚に並ぶ・物語のとちゅう・持っている・章で受け取る）は名前と絵を返す
 * （棚に名前が出ているので隠さない）。まだのレベルの料理は正体を返さない（`name`・`photo` が null。V-E03-4）。
 * @param {Life4} s 書類
 * @param {number} lv レベル
 * @param {string} island 章の島
 * @return {HobbyGain4[]} 並び
 */
function gourmetAt(s: Life4, lv: number, island: string): HobbyGain4[] {
  const streets = new Set(streetsOf4(island).map((x) => x.id));
  /* まだ始めていない人のレシピ屋には美食家の棚が出ない（`shelfView4`）。習熟度は 0 と読み、「レシピ屋で買える」と言わない
     （決定の記録 0105。物語のとちゅう・持っている・章で受け取る料理は、始める前でもそのまま） */
  const own = s.hobbies?.gourmet ? gourmetLevel(s) : 0;
  const out: HobbyGain4[] = [];
  for (const row of dishTable4()) {
    if (row.level !== lv || !streets.has(row.street)) continue;
    const where = dishWhere4(s, row, own);
    const known = where !== "later";
    out.push({kind: "dish", id: known ? row.d.id : null,
      name: known ? row.d.name : null,
      photo: known ? row.d.photo : null, where});
  }
  out.push(...starGain(lv));
  if (grew(lv, (n) => -editMs4(n))) out.push({kind: "skill", id: "edit"});
  if (lv > K["K-37"].unlockLv.rare && grew(lv, (n) => weightOf("rare", n))) {
    out.push({kind: "skill", id: "rareMeet"});
  }
  return out;
}

/** 章の島ごとの名所（`marksOf` の答え。名所の並びは動かないので、島ごとに1回だけ組む） */
const MARKS_OF = new Map<string, readonly Landmark4[]>();

/**
 * その章の島の名所（読み出しのたび・段ごとに名所の並びを組み直さない。決定の記録 0105）。
 * @param {string} island 章の島
 * @return {Landmark4[]} 名所
 */
function marksOf(island: string): readonly Landmark4[] {
  const hit = MARKS_OF.get(island);
  if (hit) return hit;
  const here = new Set(islandPlots4(island).map((p) => p.id));
  const out = landmarks4().filter((m) => here.has(m.plot.id));
  MARKS_OF.set(island, out);
  return out;
}

/**
 * 名所写真家のそのレベルで増えるもの（その章の島の名所。撮ったことのある名所だけ名前と絵を返す）。
 * @param {Life4} s 書類
 * @param {number} lv レベル
 * @param {World4} world 島の様子（章の島）
 * @param {ReadonlySet<string>} built 建った名所
 * @param {ReadonlySet<string>} open 撮れる名所（布を外して、物語を終えた）
 * @return {HobbyGain4[]} 並び
 */
function photoAt(s: Life4, lv: number, world: World4,
  built: ReadonlySet<string>, open: ReadonlySet<string>): HobbyGain4[] {
  const own = s.hobbies?.photo ? photoLevel(s) : 0;
  const out: HobbyGain4[] = [];
  for (const m of marksOf(world?.island ?? "")) {
    if (unlockLv(m.order) !== lv) continue;
    const shot = s.dex?.[`l:${m.plot.id}`] !== undefined;
    out.push({kind: "landmark", name: shot ? m.plot.name : null,
      photo: shot ? landmarkView(m).photo : null,
      where: shot ? "shot" : !built.has(m.plot.id) ? "build" :
        lv > own ? "later" : open.has(m.plot.id) ? "ready" : "veil"});
  }
  out.push(...starGain(lv));
  if (grew(lv, (n) => -camSpeed4(n))) out.push({kind: "skill", id: "camera"});
  return out;
}

/**
 * ペットのそのレベルで増えるもの。
 * @param {number} lv レベル
 * @return {HobbyGain4[]} 並び
 */
function petAt(lv: number): HobbyGain4[] {
  const out: HobbyGain4[] = [];
  if (lv === 1 || petCap(lv) > petCap(lv - 1)) {
    out.push({kind: "pets", n: petCap(lv)});
  }
  if (grew(lv, (n) => -trickNeed(n))) out.push({kind: "skill", id: "trick"});
  return out;
}

/**
 * **趣味のレベルの梯子**（レベル1から上限まで。VU-21）。
 * @param {Life4} s 書類
 * @param {Hobby4} h 趣味
 * @param {World4} world 島の様子（章の島の店と名所を見る）
 * @return {HobbyStep4[]} 梯子
 */
export function hobbyLadder4(s: Life4, h: Hobby4, world: World4):
  HobbyStep4[] {
  const island = world?.island ?? "";
  const out: HobbyStep4[] = [];
  /* 建った名所と撮れる名所は段で変わらない。段ごとに数え直さず、梯子の頭で1回だけ数える */
  const marks = h === "photo" ? {
    built: new Set(builtOf(world).map((m) => m.plot.id)),
    open: unveiledOf4(s, world),
  } : null;
  for (let lv = 1; lv <= K["K-51"].cap; lv++) {
    const gains =
      h === "travel" ? travelAt(s, lv) :
        h === "cook" ? cookAt(s, lv) :
          h === "gourmet" ? gourmetAt(s, lv, island) :
            marks ? photoAt(s, lv, world, marks.built, marks.open) : petAt(lv);
    out.push({level: lv, gains});
  }
  return out;
}
