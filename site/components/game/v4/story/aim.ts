/**
 * **島の上の物語の層の判断**（物語の仕様 `docs/island-game-v4-story.md` VS-2・VS-3・VS-4・VS-5・表7-1。#1810）。
 * 口が返す物語の欄（`view.story`）と、主人公のいる所から、次の3つを決める純粋な関数だけを置く。描くのは `Layer4.tsx`。
 *
 * 1. **上の帯の1行**（VS-3）: メインの章の手順。メインの章が段の趣味を待っているか終わっているときだけ、レシピの物語の手順。
 *    字は台本（`script.ts`）の字だけを使う
 * 2. **目的地**（VS-3）: 帯の手順の行き先（場所の ID か点）。行き先の無い手順は null。間違った印より、印なしを選ぶ
 * 3. **借りる決めるボタン**: 近づいた NPC と話す・物語の操作を始める・物語の先生の、終えた会話の最後の1行
 *
 * - 島の画面の遊び場の動き（料理する・売店に入る など）を、物語がふさがないようにする。長く続く手順（品をそろえる・
 *   待つ）と、メニューからも開ける手順（図鑑・着せ替えなど）と、物語の先生の一言は、遊び場の前（`focus` がある所）では借りない
 * - 趣味を1回やる手順（`play:`。第8話から。VS-27）も送らない（口が行動から読む）
 * - **画面を開く手順（`open:`）は層から送らない**（板が開いたときに板の部品が送る。`open4.ts`）。導入クエストの手順（`k77:`）と
 *   `choose` も送らない（口が行動から読む）
 *
 * React も `@/` も読まない（自己テスト `site/selftest/story_layer_selftest.mjs` がその場で tsc に通して読むため）。
 */

import { now4 } from "../clock4";
import { keeperStand } from "../../keepers";
import type { XY } from "../../islands/types";
import { GATHER4, GATHER_FOODS4, ISLAND4, RESTS4, placeOf, restNear, type DistrictId4 } from "../district";
import { PLACE_BOARD4 } from "../signs4";
import { waitLeft } from "./left";
import { stepOf, storyLabel } from "./items";
import {
  ISLE_WORDS,
  NPCS,
  STORY_WHY,
  goLead,
  guideAct,
  laterAct,
  talkAct,
  waitChapterLine,
  waitChooseLine,
  type Line,
  type StepScript,
  type Who,
} from "./script";
import { why4 } from "../why4";
import type { Why4 } from "../api4";

/* ======================================================= 口の形（`api4.ts` の `StoryStep4`・`Story4` と同じ形。api4 を読まない） */

/** 章のいまの手順 */
export type StepNow = {
  chapter: string;
  step: string;
  until: number | null;
  progress?: { n: number; need: number };
  choices?: readonly string[];
  /** 品をそろえる手順の、要る食材ごとの数（`api4.ts` の `StoryStep4.needs`） */
  needs?: readonly { food: string; n: number; have: number; at: readonly string[]; city?: string; level?: number; trip?: string }[];
  /** 買った中身の物語の、終えるまでに残っている手順の数（`api4.ts` の `StoryStep4.left`） */
  left?: number;
  /** 名所の物語を終えても、まだ撮れない訳（`api4.ts` の `StoryStep4.later`） */
  later?: "start" | "level";
  /** 対象の名前を入れた文と、対象の鍵（口は返さない。`named.ts` の `withNames` が足す） */
  say?: string;
  on?: string;
};

/** 物語の欄 */
export type StoryNow = {
  chapter: string | null;
  ready: boolean;
  level: number | null;
  step: StepNow | null;
  open: readonly StepNow[];
  done: readonly string[];
  /** 「つぎの趣味を選ぶ」が島民レベルを待っているなら、選べるようになる島民レベル（決定の記録 0102） */
  chooseAt?: number | null;
  /** 島民レベルを待っているなら、届くまでにあといくつの島民経験値が要るか（口の `left`。古い口は返さない） */
  left?: number | null;
  /**
   * 帯の手順の代わりに指す1つ（口は返さない）。物が無くて帯の手順ができないあいだの、先にすること（`now.ts` の `withLack`。
   * `why` は足りないもの）と、物語の続きを指すあいだの、その手順（`now.ts` の `ledStory`）
   */
  lack?: { st: StepNow; why: string } | null;
  /** 追う物語（端末に保存した選び。`follow.ts` の `withFollow`。始まっていない物語なら見ない） */
  follow?: string | null;
};

/** 採集ポイント（口の `gather.points` のうち、ここが読む所） */
export type PointNow = { kind: string; spot: number; food?: string; verb?: string };

/** 判断に要る、いまの島のようす */
export type Here = {
  /** その点に着いているか（島の画面の `near`） */
  near: (at: XY) => boolean;
  /** 決めるボタンが向いている遊び場の鍵（無ければ null） */
  focus: string | null;
  /** 主人公の足元（まだ無ければ null） */
  pos: XY | null;
  /** いる地区（まだ無ければ null） */
  district: DistrictId4 | null;
  /** 出ている採集ポイント */
  points: readonly PointNow[];
  /** いま要る食材（手順の料理の足りない材料。`now.ts` の `needFoods`。決まらなければ無いか空） */
  need?: readonly string[];
};

/* ======================================================= 章の骨組み */

/**
 * **章の手順の並び**（サーバーの `functions/src/game/v4/story.ts` の `STORY` の写し）。物語の先生の「終えた会話」を
 * 決めるのに使う。写しなので、自己テストが毎回サーバーの骨組みと過不足・並びまで突き合わせる
 */
export const CHAPTER_STEPS: Readonly<Record<string, readonly string[]>> = {
  c1: ["talk:bird.c1", "memory:c1", "k77:pick", "k77:shake", "talk:nextlevel.c1end"],
  c2: ["talk:takashi.c2", "k77:dispatch", "memory:c2", "talk:takashi.c2end"],
  c3: [
    "talk:chef.c3", "reward:recipe:assassins-pasta", "memory:recipe:assassins-pasta.5", "k77:cook",
    "memory:c3", "talk:nextlevel.c3", "k77:eat", "open:book", "wear:dish", "memory:recipe:assassins-pasta.8",
    "talk:chef.c3end",
  ],
  c4: [
    "talk:nextlevel.c4", "tap:dishes", "memory:c4", "k77:sellShop", "k77:receiveTrip", "memory:trip:tirana.2", "go:market", "talk:fred.c4",
    "memory:recipe:raisin-walnut-bread.1", "k77:buyRecipe", "k77:n:cook:40", "memory:recipe:raisin-walnut-bread.3",
    "open:level", "talk:nextlevel.c4end", "memory:recipe:raisin-walnut-bread.6", "choose",
  ],
  c5g: [
    "talk:nextlevel.c5g", "reward:dish:sufllaqe", "memory:dish:sufllaqe.2", "go:diner", "k77:media1", "memory:c5g", "go:rest", "go:edit", "k77:enqueue", "k77:receiveEdit",
    "talk:takashi.c5", "k77:trip2city", "open:daily", "talk:nextlevel.c5end",
  ],
  c5p: [
    "talk:bird.c5p", "go:tower", "k77:media1", "memory:c5p", "go:rest", "go:edit", "k77:enqueue", "k77:receiveEdit",
    "talk:takashi.c5", "k77:trip2city", "open:daily", "talk:bird.c5end",
  ],
  c6: [
    "talk:nextlevel.c6", "reward:dish:sufllaqe", "memory:dish:sufllaqe.2", "k77:media2", "k77:sellMedia", "open:buffs", "k77:cook2", "talk:takashi.c6", "k77:dispatch2", "memory:c6",
    "talk:takashi.c6end",
  ],
  c7: [
    "talk:bird.c7", "go:store", "go:diner-back", "talk:kitten.c7", "memory:c7", "go:petshop", "k77:adoptPet", "k77:petCare",
    "wear:pet", "talk:bird.c7end",
  ],
  c8: ["talk:bird.c8", "go:tower", "play:photo", "talk:nextlevel.c8", "memory:c8", "talk:bird.c8end"],
  c9: ["talk:takashi.c9", "play:dispatch", "talk:nextlevel.c9", "memory:c9", "talk:takashi.c9end"],
  "recipe:hottarakashi-bread": [
    "talk:fred.bread", "memory:bread1", "go:market", "own:flour:2", "go:kitchen", "talk:chef.bread", "quiz:water", "tap:knead",
    "wait:ferment", "tap:lid", "memory:bread2", "wait:rest", "tap:bake", "memory:bread3", "reward:recipe:hottarakashi-bread",
  ],
};

/* ======================================================= 手順の台本を引く */

/** 手順の種類（台本に無い id は null） */
export function kindOf(step: string): StepScript["kind"] | null {
  return stepOf(step)?.kind ?? null;
}

/** 手順の台本を、種類を決めて引く */
function scriptOf<K extends StepScript["kind"]>(step: string, kind: K): Extract<StepScript, { kind: K }> | null {
  const s = stepOf(step);
  return s && s.kind === kind ? (s as Extract<StepScript, { kind: K }>) : null;
}

/**
 * **層が `story.step` を送ってよい手順か。** 画面を開く手順（`open:`）は板の部品が送り、導入クエスト（`k77:`）と
 * `choose` は口が行動から読む。どれも層からは送らない（二重に送らない）。
 * @param step 手順の id
 * @return 送ってよいか
 */
export function layerSends(step: string): boolean {
  const k = kindOf(step);
  return k !== null && k !== "guide" && k !== "open";
}

/** 章と手順の鍵（同じ手順が2つの章に出るので、章ごとに分ける） */
export function stepKey(st: StepNow): string {
  return `${st.chapter}:${st.step}`;
}

/* ======================================================= 1. 上の帯の1行（VS-3） */

/**
 * **帯に出す手順。** 追う物語（`follow`）を選んでいて、それが始まっていればその手順。ほかはメインの章の手順を先に出す。メインの章が段の趣味を待っている（`ready` が false）か、
 * 終わっている（`chapter` が null）ときだけ、レシピの物語（始まっている章のうちメインでないもの）の手順を出す。
 * @param story 物語の欄
 * @return 手順（無ければ null）
 */
export function bandStep(story: StoryNow): StepNow | null {
  /* 物が無くてできない手順は、先にすることに替える（追う物語の手順でも同じ） */
  if (story.lack) return story.lack.st;
  /* 追う物語を選んでいれば、その物語のいまの手順（左上の札を押して選ぶ・図鑑の「物語を見る」。オーナー 2026-12-20） */
  if (story.follow) {
    const f = story.open.find((x) => x.chapter === story.follow);
    if (f) return f;
  }
  if (story.chapter !== null && story.ready) return story.step;
  return story.open.find((x) => x.chapter !== story.chapter) ?? null;
}

/**
 * 手順の一言（帯の字）。台本の字だけを使う（話す・3択は「〇〇と話す」、思い出の場面は「思い出を見る」）。
 * @param st 手順
 * @return 字（台本に無い手順は null）
 */
export function actOf(st: StepNow): string | null {
  const s = stepOf(st.step);
  if (!s) return null;
  switch (s.kind) {
    case "guide":
      return guideAct(s, st.say);
    case "talk":
    case "quiz":
      return talkAct(s.who);
    case "memory":
      return ISLE_WORDS.memory;
    case "reward":
      return st.later ? laterAct(s.recipe) : s.act;
    case "go":
    case "open":
    case "own":
    case "tap":
    case "wait":
    case "wear":
      return s.act;
  }
}

/** 帯の1行（`n` は導入クエストの進み「12/40」） */
export type Band = { text: string; n: string | null };

/**
 * **上の帯の1行。** 帯に出す手順が無く、メインの章が段の趣味を待っているときは、始まる島民レベルの1行を出す。
 * @param story 物語の欄（無ければ帯を出さない）
 * @return 帯（出さないなら null）
 */
export function bandOf(story: StoryNow | null | undefined): Band | null {
  if (!story) return null;
  const st = bandStep(story);
  if (st) {
    const text = actOf(st);
    if (!text) return null;
    const p = st.progress;
    return { text, n: p && p.need > 1 ? `${Math.min(p.n, p.need)}/${p.need}` : null };
  }
  if (story.chooseAt) return { text: waitChooseLine(story.chooseAt), n: null };
  if (story.chapter !== null && !story.ready) return { text: waitChapterLine(story.chapter, story.level), n: null };
  return null;
}

/**
 * **帯が島民レベルを待っているか**（進める手順が1つも無く、つぎの話・つぎの趣味が島民レベルで開く）。このあいだの帯は、
 * 補足にまだの依頼の1件とあといくつかを出し、押すとデイリー依頼の画面を開く（VU-43・VS-3）。
 * @param story 物語の欄
 * @return 待っているか
 */
export function levelWait(story: StoryNow | null | undefined): boolean {
  return !!story && bandStep(story) === null && !story.ready && story.chapter !== null && story.level !== null;
}

/* ======================================================= 2. 目的地（VS-3） */

/**
 * 行き先。`route` は島の画面の行き方に渡すもの（場所の ID か点）、`at` は着いたかを見る点。`gather` は採集のポイントのときだけ
 * （どの種類の何番めか。同じ点でも、決めるボタンは拾う・揺するで別）
 */
export type Aim = { route: string | XY; at: XY; gather?: { kind: string; spot: number } };

/** 話す人の、島の主の id（案内鳥は `npc-guide`。子猫は主ではない） */
export function npcOf(who: Who): string | null {
  if (who === "kitten") return null;
  return who === "bird" ? "npc-guide" : `npc-${who}`;
}

/**
 * 話す人の立ち位置（描き手と同じ点。子猫は料理通りの奥の店）。
 * @param who 話す人
 * @return 点（立たない人は null）
 */
export function standOf(who: Who): XY | null {
  if (who === "kitten") return placeOf("diner")?.back ?? null;
  const id = npcOf(who);
  return id ? keeperStand(ISLAND4, id) : null;
}

/**
 * **導入クエストの行動をする場所**（鍵は `k77:` を除いた行動と `choose`）。場所の ID か、次の決まり:
 * `gather:<種類>` は出ている採集ポイントのうち、いま要る食材（`Here.need`。`now.ts` の `needFoods`）のポイントで、立っている所にいちばん近いもの（要る食材が決まらないか、そのポイントが出ていなければ食材を問わず近いもの）、`media:chosen` は選んだ趣味の場所（第5話の
 * 分かれ）、`media:remaining` は選ばなかった趣味の場所。**確かでないものは null**（間違った印より、印なし）。
 *
 * - 食べる（`eat`）は持ち物の板でする（VU-32。島に行き先を持たない。板の入口は `now.ts` の `BOARD_STEPS`）。美食家の店で食べるのは `media1` / `media2`
 * - 売店で売る（`sellShop`）は売店: 島の売店の板の「売る」の欄が、食材・料理・メディア素材を買い取る（移行の文書 表8-15。
 *   第4話で素材を持たない人も、食材か料理を1つ売れば進む）
 * - 趣味を選ぶ（`choose`）は島民レベルの板で選ぶ（場所ではない）
 */
export const GUIDE_AT: Readonly<Record<string, string | null>> = {
  pick: "gather:pick",
  shake: "gather:shake",
  dispatch: "busstop",
  cook: "kitchen",
  eat: null,
  receiveTrip: "busstop",
  sellShop: "store",
  buyRecipe: "recipe",
  "n:cook:40": "kitchen",
  media1: "media:chosen",
  enqueue: "edit",
  receiveEdit: "edit",
  trip2city: "busstop",
  media2: "media:remaining",
  sellMedia: "store",
  cook2: "kitchen",
  dispatch2: "busstop",
  adoptPet: "petshop",
  petCare: "petshop",
  choose: null,
  /* 第8話から先の趣味の手順（`play:<行動>`。VS-27。口が行動から読む） */
  "play:photo": "tower",
  "play:dispatch": "busstop",
};

/** 物が無いあいだに先にすること（`script.ts` の `LACK_STEPS`）の行き先 */
const LACK_AT: Readonly<Record<string, string>> = { "lack:dine": "diner", "lack:sell": "store", "lack:pick": "gather:pick", "lack:wait": "gather:pick", "lack:dish": "kitchen", "lack:trip": "busstop" };

/**
 * 最初に拾う食材（第1話「落ちているものを拾う」）。第3話のパスタに使うトマトを先に指す（どれを拾っても進む。拾ったものが
 * 2つ先の話で料理になり、同じ所をもう一度歩かせない。決定の記録 0115）。そのポイントが出ていなければ、いちばん近いもの
 */
const FIRST_PICK: readonly string[] = ["tomato"];

/** 美食家・名所写真家の場所（料理通りの店・展望台） */
const MEDIA_AT = { gourmet: "diner", photo: "tower" } as const;

/** 場所の ID の行き先 */
function placeAim(id: string): Aim | null {
  const p = placeOf(id);
  return p ? { route: id, at: p.at } : null;
}

/** 点の行き先 */
const pointAim = (at: XY | null | undefined): Aim | null => (at ? { route: at, at } : null);

/** ポイントの食材（口の `food`。無ければ島の場所ごとの表 `GATHER_FOODS4`） */
function foodOf(p: PointNow): string | undefined {
  return p.food ?? (GATHER_FOODS4 as Record<string, readonly string[] | undefined>)[p.kind]?.[p.spot];
}

/**
 * 採集ポイントまでの遠さ（縦は 1.4 倍に縮めて測る。島の上の置き場は `district.ts` の `GATHER4`。置き場の無いポイントは無限に遠い）。
 * 「いちばん近い」は、どこでもこれで測る（前は、手順の行き先だけが宿の戸口からの直線で測り、目の前の実を通り過ぎさせた）
 * @param p ポイント
 * @param x 測る所
 * @param y 測る所
 * @return 遠さ
 */
export function pointDist(p: { kind: string; spot: number }, x: number, y: number): number {
  const at = (GATHER4 as Readonly<Record<string, readonly XY[]>>)[p.kind]?.[p.spot];
  return at ? Math.hypot(at[0] - x, (at[1] - y) * 1.4) : Infinity;
}

/**
 * 出ている採集ポイントのうち、立っている所（まだ無ければ宿の戸口）にいちばん近いもの（無ければ null）。
 * いま要る食材（`need`）が決まっていれば、その食材のポイントのうち近いもの。要る食材のポイントが1つも出ていないとき・要る食材が
 * 決まらないときだけ、食材を問わず近いもの
 * @param kind ポイントの種類（null なら問わない）
 * @param here 出ているポイントと、立っている所
 * @param need いま要る食材
 * @return ポイント
 */
function gatherPoint<P extends PointNow>(kind: string | null, here: { points: readonly P[]; pos?: Here["pos"] }, need: readonly string[] = []): P | null {
  const from = here.pos ?? placeOf("hostel")?.at;
  if (!from) return null;
  const all = here.points.filter((p) => (kind === null || p.kind === kind) && Number.isFinite(pointDist(p, from[0], from[1])));
  const fit = all.filter((p) => need.includes(foodOf(p) ?? ""));
  return (fit.length ? fit : all).reduce<P | null>((a, p) => (a && pointDist(a, from[0], from[1]) <= pointDist(p, from[0], from[1]) ? a : p), null);
}

/** その採集のポイントへの行き先 */
function gatherAim(kind: string | null, here: Pick<Here, "points"> & { pos?: Here["pos"] }, need: readonly string[] = []): Aim | null {
  const best = gatherPoint(kind, here, need);
  if (!best) return null;
  const at = (GATHER4 as Readonly<Record<string, readonly XY[]>>)[best.kind][best.spot];
  return { route: at, at, gather: { kind: best.kind, spot: best.spot } };
}

/** 手順の行き先の決まり（場所の ID か `gather:<種類>`・`media:…`。無ければ null） */
const guideTo = (step: string): string | null => {
  const ev = step.startsWith("k77:") ? step.slice("k77:".length) : step;
  return Object.hasOwn(GUIDE_AT, ev) ? GUIDE_AT[ev] : (LACK_AT[ev] ?? null);
};

/** 採集の手順が探す食材（いま要る食材。最初に拾う手順で決まっていなければ `FIRST_PICK`） */
const gatherNeed = (step: string, need: readonly string[]): readonly string[] => (need.length || step !== "k77:pick" ? need : FIRST_PICK);

/**
 * **採集の手順の印が指すポイント**（帯が「トマトを拾う」と言う食材を、印と同じ1つにする。`named.ts`）。
 * @param st 手順
 * @param here 出ている採集ポイントと、立っている所（分からなければ宿の戸口から測る）
 * @param need いま要る食材
 * @return ポイント（採集の手順でない・ポイントが無いなら null）
 */
export function pointFor<P extends PointNow>(st: StepNow, here: { points: readonly P[]; pos?: Here["pos"] }, need: readonly string[]): P | null {
  const to = guideTo(st.step);
  return to?.startsWith("gather:") ? gatherPoint(to.slice("gather:".length), here, gatherNeed(st.step, need)) : null;
}

/** 行き先を引くのに要る、いまのようす（立っている所は、まだ分からなければ無くてよい） */
export type AimHere = Pick<Here, "district" | "points" | "need"> & { pos?: Here["pos"] };

/**
 * **手順の行き先。**
 * - `talk:<who>.<場面>`・3択 → その NPC の立ち位置（3択は前は行き先が無く、帯が「シェフおじと話す」と言うのに相手への印が消えた）
 * - `go:<ID>` → 場所の点。`go:diner-back` は料理通りの奥の店、`go:rest` はいる地区の休む場所
 * - 導入クエストの行動 → `GUIDE_AT`
 * - 決まった回数押す → 台本の `act` が台所・コンロと言えば宿の台所
 * - ほか（思い出の場面・待つ・品をそろえる・レシピ・画面を開く・身に付ける）→ null
 * 台本の手順の種類を足したら、ここに書かないと型検査で落ちる（黙って「行き先なし」にしない）
 * @param st 手順
 * @param here いまのようす
 * @param done 終えた章（選ばなかった趣味を決めるのに使う）
 * @return 行き先（無ければ null）
 */
export function aimOf(st: StepNow | null, here: AimHere, done: readonly string[] = []): Aim | null {
  if (!st) return null;
  const s = stepOf(st.step);
  if (!s) return null;
  switch (s.kind) {
    case "talk":
    case "quiz":
      return pointAim(standOf(s.who));
    case "go": {
      const id = st.step.slice("go:".length);
      if (id === "diner-back") return pointAim(placeOf("diner")?.back);
      if (id === "rest") return pointAim(RESTS4.find((r) => r.district === here.district)?.at);
      return placeAim(id);
    }
    case "guide": {
      if (st.step === "k77:lack:rest") return pointAim((RESTS4.find((r) => r.district === here.district) ?? RESTS4[0]).at);
      const need = here.need ?? [];
      if (need.length && COOKING.test(st.step)) {
        const g = gatherAim(null, here, need);
        if (g) return g;
      }
      const to = guideTo(st.step);
      if (!to) return null;
      if (to.startsWith("gather:")) return gatherAim(to.slice("gather:".length), here, gatherNeed(st.step, need));
      if (to === "media:chosen") {
        return st.chapter === "c5g" ? placeAim(MEDIA_AT.gourmet) : st.chapter === "c5p" ? placeAim(MEDIA_AT.photo) : null;
      }
      if (to === "media:remaining") {
        if (done.includes("c5g")) return placeAim(MEDIA_AT.photo);
        if (done.includes("c5p")) return placeAim(MEDIA_AT.gourmet);
        return null;
      }
      return placeAim(to);
    }
    case "tap":
      return /台所|コンロ/.test(s.act) ? placeAim("kitchen") : null;
    case "memory":
    case "wait":
    case "own":
    case "reward":
    case "open":
    case "wear":
      return null;
    default:
      return s satisfies never;
  }
}

/** 行き先の鍵（行き先が替わったときだけ印を出し直す） */
export function aimKey(a: Aim | null): string {
  if (!a) return "";
  return typeof a.route === "string" ? a.route : `${a.route[0]},${a.route[1]}`;
}

/* ======================================================= 歩く手順（着いたら1回送る） */

/**
 * **着いただけでは済まない歩く手順。** 市場は、中を1度見たら済む（`enteredGo`）。前は戸口に着いただけで次の手順に替わり、
 * 「市場をのぞく」を押す前に帯がレシピ屋を指して、市場で何ができるかを1度も見ないまま通り過ぎた（決定の記録 0115）
 */
export const LOOK_IN: ReadonlySet<string> = new Set(["go:market"]);

/**
 * **着いた歩く手順。** 始まっている章のいまの手順のうち、`go:` で、行き先に着いているもの（`go:rest` は、いる所が
 * いる地区の休む場所の中。`LOOK_IN` の手順は見ない）。帯に出す手順を先に見る。
 * @param story 物語の欄
 * @param here いまのようす
 * @return 着いた手順（無ければ null）
 */
export function arrivedGo(story: StoryNow, here: Here): StepNow | null {
  if (!here.pos) return null;
  const band = bandStep(story);
  const all = band ? [band, ...story.open.filter((x) => x !== band)] : [...story.open];
  for (const st of all) {
    if (kindOf(st.step) !== "go" || LOOK_IN.has(st.step)) continue;
    if (st.step === "go:rest") {
      const r = restNear(here.pos);
      if (r && r.district === here.district) return st;
      continue;
    }
    const a = aimOf(st, here, story.done);
    if (a && here.near(a.at)) return st;
  }
  return null;
}

/**
 * **入った建物の歩く手順。** 始まっている章のいまの手順のうち、`go:` で、開いた板の建物が行き先のもの（帯の手順を先に。どの建物が
 * どの板かは `signs4.ts` の `PLACE_BOARD4`）。島の画面で建物を押すと、描き手が戸口まで歩いてすぐ板が開くので、板のあいだは
 * `arrivedGo` を見ない。閉じたときも戸口が「着いた」の近さの外のことがあり、「売店に寄る」で売店に入って小麦を買っても進まなかった
 * （オーナー 2026-12-20。記録 #398）。建物に入ったら、その建物の歩く手順を済ませる
 * @param story 物語の欄
 * @param board 開いた板の名前（無ければ null）
 * @return 済ませる手順（無ければ null）
 */
export function enteredGo(story: StoryNow, board: string | null): StepNow | null {
  if (!board) return null;
  const opens = PLACE_BOARD4 as Readonly<Record<string, string | null>>;
  const band = bandStep(story);
  const all = band ? [band, ...story.open.filter((x) => x !== band)] : [...story.open];
  for (const st of all) {
    const place = st.step.startsWith("go:") ? st.step.slice("go:".length) : "";
    if (Object.hasOwn(opens, place) && opens[place] === board) return st;
  }
  return null;
}

/**
 * **そろった品をそろえる手順**（口の `needs` が全部そろっているもの。帯の手順を先に）。そろったら押さなくても進める
 * （売店で小麦を買っても何も起きず、「もう一度押す」を知らなければ止まった。記録 #398）。`needs` を返さない口では見ない。
 * @param story 物語の欄
 * @return 手順（無ければ null）
 */
export function ownReady(story: StoryNow): StepNow | null {
  const band = bandStep(story);
  const all = band ? [band, ...story.open.filter((x) => x !== band)] : [...story.open];
  return all.find((st) => st.step.startsWith("own:") && !!st.needs?.length && st.needs.every((x) => x.have >= x.n)) ?? null;
}

/* ======================================================= 3. 借りる決めるボタン */

/** 物語の先生（島の画面の立ち話の字を持たない。近づけば、終えた会話の最後の1行を出す） */
export const TEACHERS: readonly Who[] = ["takashi", "chef", "bird"];

/**
 * 手順を、もう終えたか（その手順を持つ章が終わっているか、その章のいまの手順より前にあるか）。
 * @param step 手順の id
 * @param story 物語の欄
 * @return 終えたか
 */
export function stepPassed(step: string, story: StoryNow): boolean {
  for (const [ch, steps] of Object.entries(CHAPTER_STEPS)) {
    const i = steps.indexOf(step);
    if (i < 0) continue;
    if (story.done.includes(ch)) return true;
    const now = story.open.find((x) => x.chapter === ch);
    if (now && steps.indexOf(now.step) > i) return true;
  }
  return false;
}

/**
 * **物語の先生の、終えた会話のうち、いちばん新しい場面の最後の1行**（台詞を新しく作らない。VS-24）。
 * まだ一度も話していなければ null。先生でない人（フレッド・ネクストレベルニキ・子猫）も null（島の立ち話に任せる）。
 * @param who 話す人
 * @param story 物語の欄
 * @return 1行
 */
export function recallOf(who: Who, story: StoryNow): Line | null {
  if (!TEACHERS.includes(who)) return null;
  let last: Line | null = null;
  for (const steps of Object.values(CHAPTER_STEPS)) {
    for (const id of steps) {
      const s = scriptOf(id, "talk");
      if (!s || s.who !== who || !stepPassed(id, story)) continue;
      last = s.lines[s.lines.length - 1] ?? last;
    }
  }
  return last;
}

/** 借りる決めるボタンの中身（何をするか） */
export type Want =
  /** 自分の手順の NPC と話す */
  | { kind: "talk"; st: StepNow; who: Who }
  /** 物語の操作を始める（思い出の場面・押す・3択・待つ・品をそろえる・レシピ・画面を開く・身に付ける） */
  | { kind: "step"; st: StepNow }
  /** 物語の先生の、終えた会話の最後の1行 */
  | { kind: "recall"; who: Who; line: Line };

/** その場で1度で済む手順か（思い出・受け取る）。済めば決めるボタンは住人に戻るので、住人の「話す」より先に出してよい */
export const settles4 = (st: StepNow): boolean => {
  const k = kindOf(st.step);
  return k === "memory" || k === "reward";
};

/**
 * コンロの前に立っているとき、帯の相手（シェフおじ）と話せる近さ（縦は 1.4 倍に縮めて測る）。中庭の口のコンロに立つ所まで
 */
export const BESIDE = 120;

/**
 * コンロの前で、帯の話す手順の相手がすぐそばにいるか。帯が「シェフおじと話す」なのに、決めるボタンが「宿の台所のコンロで
 * 料理する」と別の事を言っていた。料理は、コンロの絵を押せばこのあいだも始められる（ふさがない。VU-43）
 * @param focus いま前にいる遊び場
 * @param dist 相手までの遠さ
 * @return そばにいるか
 */
export const besideCook = (focus: string | null, dist: number | null): boolean => !!focus && (focus === "kitchen" || focus.startsWith("cook:")) && dist !== null && dist < BESIDE;

/** 遊び場の前でも借りる手順（1回で済み、物語の板からしかできない） */
const STRONG = new Set<StepScript["kind"]>(["memory", "reward", "quiz", "tap"]);
/** 遊び場の前では借りない手順（長く続く・メニューからも開ける） */
const WEAK = new Set<StepScript["kind"]>(["open", "wear", "own", "wait"]);
/** 短く、行き先の決まった手順（このあいだは物語の先生の一言を借りない。島のボタンはふさがない。VU-43 の注） */
const ONLY_STORY = new Set<StepScript["kind"]>(["talk", "go", "memory", "quiz", "reward", "tap"]);

/**
 * 導入クエストの行動の場所の「まわり」（縦は 1.4 倍に縮めて測る）。行動の場所の主が立つ所まで入る近さ
 * （乗り場とタカシおじさん 約 71・宿の台所とシェフおじ 約 77）
 */
const OWN_NEAR = 160;

/**
 * 帯の手順が、いまここで決めるボタンを持つか（短く行き先の決まった手順か、導入クエストの行動の場所のまわりにいる）。
 * このあいだは物語の先生の一言を借りない（乗り場で「旅に出る」の手順なのに「タカシおじさんと話す」が出ていた。受入の巡回 2026-12-15）
 */
function bandOwnsHere(band: StepNow, here: Here, done: readonly string[]): boolean {
  const k = kindOf(band.step);
  if (k !== null && ONLY_STORY.has(k)) return true;
  if (k !== "guide" || !here.pos) return false;
  const a = aimOf(band, here, done);
  return a !== null && Math.hypot(here.pos[0] - a.at[0], (here.pos[1] - a.at[1]) * 1.4) < OWN_NEAR;
}

/** 帯の外の中身の物語で、どこでもできる手順（思い出・3択・受け取る・品をそろえる・待つ。押す手順は行き先が無いときだけ） */
const SIDE = new Set<StepScript["kind"]>(["memory", "quiz", "reward", "own", "wait", "tap"]);

/**
 * **帯に出ていない中身の物語の、いまここで始められる手順**（始めた順の頭から1つ）。メインの章の手順と帯の手順は入れない。
 * 待つ手順は待ち終えたときだけ（待っているあいだ決めるボタンを取らない）、押す手順は行き先（台所）の無いものだけ
 * （台所の押す手順は、着いたときに上の会話・押すの並びが借りる）。
 * @param story 物語の欄
 * @param band 帯の手順
 * @param here いまのようす
 * @param now いま（待つ手順の締め切りと比べる）
 * @return 手順（無ければ null）
 */
export function sideStepOf(story: StoryNow, band: StepNow | null, here: Here, now: number): StepNow | null {
  for (const st of story.open) {
    if (st === band || st.chapter === story.chapter || (band && st.chapter === band.chapter)) continue;
    const k = kindOf(st.step);
    if (k === null || !SIDE.has(k)) continue;
    if (k === "wait" && (st.until === null || st.until > now)) continue;
    if (k === "tap" && aimOf(st, here, story.done) !== null) continue;
    return st;
  }
  return null;
}

/**
 * **借りる決めるボタン。** 上から順に1つ:
 * 1. 始まっている章のいまの手順（帯の手順を先に）が `talk:` で、その NPC に近づいている → その NPC と話す。
 *    `tap:` で行き先（台所）に着いている → 押す
 * 2. 帯の手順が、どこでもできる物語の操作 → それを始める（品をそろえる・待つ・画面を開く・身に付けるは、遊び場の前では借りない）
 * 3. 遊び場の前でなく、帯に出ていない中身の物語（チュートリアルのあいだに買ったレシピなど）の手順が、どこでもできる操作 → それを始める
 *    （`sideStepOf`）
 * 4. 物語の先生に近づいていて、遊び場の前でなく、帯の手順がここで決めるボタンを持たない → 終えた会話の最後の1行
 * @param story 物語の欄
 * @param here いまのようす
 * @param now いま（待つ手順の締め切りと比べる）
 * @return 借りるもの（借りないなら null）
 */
export function wantOf(story: StoryNow, here: Here, now: number = now4()): Want | null {
  const band = bandStep(story);
  const all = band ? [band, ...story.open.filter((x) => x !== band)] : [...story.open];
  for (const st of all) {
    const talk = scriptOf(st.step, "talk");
    if (talk) {
      const at = standOf(talk.who);
      if (at && here.near(at)) return { kind: "talk", st, who: talk.who };
      continue;
    }
    if (kindOf(st.step) === "tap") {
      const a = aimOf(st, here, story.done);
      if (a && here.near(a.at)) return { kind: "step", st };
    }
  }
  if (band) {
    const k = kindOf(band.step);
    const anywhere = k === "tap" ? aimOf(band, here, story.done) === null : k !== null && STRONG.has(k);
    if (anywhere || (k !== null && WEAK.has(k) && here.focus === null)) return { kind: "step", st: band };
  }
  /* 帯に出ていない中身の物語（チュートリアルのあいだに買ったレシピ・行き先）の、どこでもできる手順。帯はメインの章を出すので、
     ここで借りないと思い出・品をそろえる・待つ・受け取るから先へ進めず、買ったレシピが開かなかった（オーナー 2026-12-20
     「レシピを買っても解放できない」）。遊び場の前では借りない（チュートリアルの施設のボタンをふさがない） */
  if (here.focus === null) {
    const side = sideStepOf(story, band, here, now);
    if (side) return { kind: "step", st: side };
  }
  if (here.focus === null && !(band && bandOwnsHere(band, here, story.done))) {
    for (const who of TEACHERS) {
      const at = standOf(who);
      if (!at || !here.near(at)) continue;
      const line = recallOf(who, story);
      if (line) return { kind: "recall", who, line };
    }
  }
  return null;
}

/**
 * 借りるボタンの字。
 *
 * 名所の物語の最後の手順は、名所の名前を言わない（「名所のお話を聞き終える」「名所を撮れるようにする」）。名前は帯が言う。
 * 名前ごと出すと2行に入りきらず、「ピラミッドの白い大階段のお話を…」と、何をするかの字が切れた（VU-66-2）
 * @param w 借りるもの
 * @return 字
 */
export function wantLabel(w: Want): string {
  if (w.kind === "talk" || w.kind === "recall") return talkAct(w.who);
  const s = stepOf(w.st.step)!;
  if (s.kind === "wear") return ISLE_WORDS.wear;
  const act = actOf(w.st) ?? "";
  return s.kind === "reward" && w.st.step.startsWith("reward:landmark:") ? act.replace(s.recipe, "名所") : act;
}

/**
 * 続けて板に出せる手順か（層の板で1つ進めたあと、次の手順をそのまま出す）。話す手順は続けない（NPC からは
 * 話しかけない。VS-2）。押す手順は、行き先が無いか着いているときだけ。
 * @param st 次の手順
 * @param here いまのようす
 * @param done 終えた章
 * @return 続けるか
 */
export function chainable(st: StepNow, here: Pick<Here, "near" | "district" | "points">, done: readonly string[] = []): boolean {
  const k = kindOf(st.step);
  if (k === "memory" || k === "quiz" || k === "reward" || k === "own" || k === "wait") return true;
  if (k === "tap") {
    const a = aimOf(st, here, done);
    return a === null || here.near(a.at);
  }
  return false;
}

/* ======================================================= 島のボタンは物語の手順でふさがない（VU-43 の注） */

/** 島の画面の決めるボタンの種類（物語の層が借りない、島の画面のボタン） */
export type IsleAct =
  /** 近くの住人と「話す」 */
  | { kind: "folk" }
  /** 採集ポイント（`point` は口の採集ポイントの種類 pick・shake。揺する所には掘る食材もある） */
  | { kind: "gather"; point: string }
  /** 施設・建物（描き手の遊び場の鍵） */
  | { kind: "spot"; id: string };

/*
 * **物語の手順は「案内」であって「ふさぎ」ではない**（VU-43 の注。オーナー 2026-12-20「チュートリアル中であっても、
 * そのゲームの操作は何でもできるようにしてほしい」）。どの手順のあいだも、島の全部の施設・乗り場・採集ポイント・住人・
 * 島の外へ出るボタンは、手順が無いときと同じに出す。ここには「出さない」を決める判断を置かない。
 * 物語が求める操作は、住人の「話す」より先に決めるボタンに出す（下の `storyAsks`。`Isle4.tsx` の `askedId`）。
 * 前は `isleActFits`（話す・歩く・思い出・押す・第1話の拾う／揺する・料理の回数のあいだ施設をふさぐ）と `now.ts` の
 * `onlyPlace`・`spotFits`（施設を手順の場所1つに絞る）があり、料理の回数の手順のあいだレシピ屋に入れなかった（2026-12-20）
 */

/** 決めるボタンの候補（`Isle4.tsx` が組む。無いものは null） */
export type IsleChoice<A> = {
  /** 「行き方」で頼まれた用事の行き先に着いて、そこで押すもの（`errand4.ts`） */
  errand?: A | null;
  /** 開いている店・屋台の「入る」（届いているあいだは、採集・住人・求める操作より先。VU-103） */
  shop?: A | null;
  /** 物語の層が借りた、その場でしかできない手順（物語の相手と話す・行き先で押す。`claim` の `here`） */
  here: A | null;
  /** 物語の手順が求める島の操作のうち、いま届くもの（`storyAsks`） */
  asked: A | null;
  /** `asked` が、向いている遊び場（`spot`）そのものか */
  askedIsSpot: boolean;
  /** 物語の層が借りた、その場で1度で済む手順（`settles4`）。遊び場の外でだけ、「話す」より先 */
  soon?: A | null;
  /** 近くの住人の「話す」 */
  folk: A | null;
  /** 描き手が向いている遊び場（施設・乗り場・採集ポイント・島の外へ出る）。物語の手順では消さない */
  spot: A | null;
  /** 物語の層が借りた、どこでもできる手順（思い出・3択・待つ・画面を開く…） */
  anywhere: A | null;
};

/**
 * **決めるボタンの順**（VU-43 の注。オーナー 2026-12-16 #384・2026-12-20）。上から1つ:
 * 0. 遊ぶ人が「行き方」で選んだ行き先に着いたら、そこで押すもの（台所の前に物語の相手がいて、「話す」だけが出て台所に入れなかった。
 *    「話す」は小さいボタンで隣に出す。`Isle4.tsx` の `side`。2026-12-23・記録 #441）
 * 1. その場でしかできない物語の手順 1の2. 開いている店・屋台に「入る」（VU-103） 2. 物語の求める島の操作 3. 近くの住人の「話す」 4. 向いている遊び場
 * 5. どこでもできる物語の手順。ただし、その場で1度で済む手順（思い出・受け取る）は、遊び場の外では 3 より先
 * - 物語の求める操作（2）が、向いている遊び場と別の遊び場なら、向いている遊び場を先にする（手順が無いときと同じ並び）。
 *   レシピ屋の戸口から拾う所まで届く近さなので、料理の回数の手順のあいだ、レシピ屋の前で「トマトを拾う」が先に出ていた。
 *   求める操作が住人の「話す」に勝つのは、描き手が住人のほうを向いて遊び場の向きが無いときだけ
 * - どこでもできる物語の手順（5）は、遊び場の前では遊び場の後（思い出の手順のあいだ、レシピ屋の前で「思い出を見る」が
 *   決めるボタンを取り、店に入れなかった。どこでもできる手順は、遊び場から離れれば出る）
 * @param c 候補
 * @return 出す1つ（無ければ null）
 */
export function isleOrder<A>(c: IsleChoice<A>): A | null {
  const asked = c.spot !== null && !c.askedIsSpot ? null : c.asked;
  const soon = c.spot === null ? c.soon : null;
  return c.errand ?? c.here ?? c.shop ?? asked ?? soon ?? c.folk ?? c.spot ?? c.anywhere ?? null;
}

/** 料理を作る物語の手順（第3話の作る・第4話の料理の回数・第6話の2つ目のレシピ。`now.ts` の `COOK_STEP` と同じ） */
export const COOKING = /^k77:(cook|cook2|n:cook:\d+)$/;

/**
 * **島のボタンが、いまの物語の手順の求める操作か**（求める操作は、近くの住人の「話す」より先に決めるボタンに出す。
 * `Isle4.tsx`）。第3話「コンロで料理を作る」で、帯が「オリーブを揺する」なのに、揺する所のそばの住人の「話す」が決めるボタンを
 * 取ると「揺する」が押せない。乗り場の「旅に出る」も、そばを歩く住人の「話す」にふさがれていた（受入の巡回 npc-folk 2026-12-16）。
 * - 第1話の「拾う」「揺する」: その種類の採集ポイント
 * - 料理を作る手順（`COOKING`）: 採集ポイント（足りない食材を採る）と宿の台所
 * - 1回で済む導入クエストの行動（旅に出る・レシピを買う・売店で売る…）と市場をのぞく（`LOOK_IN`）: 行動の場所の施設（`aimOf` の行き先）
 * - ほか（住人と話す・待つ・画面を開く・帯の無い人）は求めない（住人の「話す」を先に出す。チュートリアル中も住人と話せる。#384）
 * 物語の相手と話す・台所で押すは、物語の層が借りるボタン（`claim` の `here`）が受け持つ（ここでは見ない）
 * @param story 物語の欄
 * @param act 島のボタン
 * @param here いまのようす（行動の場所を引くのに使う）
 * @param spotOf 場所の ID → 遊び場の鍵（`Isle4.tsx` の表。無ければ場所の ID のまま）
 * @param to いまの1つの行き先（`lead4.ts` の `leadOf4`。帯・印と同じ）。無ければ帯の手順の行き先
 * @return 求める操作か
 */
export function storyAsks(
  story: StoryNow | null | undefined,
  act: IsleAct,
  here: Pick<Here, "district" | "points">,
  spotOf: (place: string) => string | undefined = (p) => p,
  to: Aim | null = null,
): boolean {
  if (act.kind === "folk" || !story) return false;
  const st = bandStep(story);
  if (!st) return false;
  /* 第1話の「拾う」「揺する」が求めるのは、その種類の採集ポイントだけ（ほかの種類も押せるが、決めるボタンの先には出さない） */
  if (st.step === "k77:pick" || st.step === "k77:shake") return act.kind === "gather" && act.point === st.step.slice("k77:".length);
  if (st.step === "k77:lack:pick" || st.step === "k77:lack:wait") return act.kind === "gather";
  /* 食べる手順で満タン: いまの1つは「揺すって、おなかをすかせる」（`now.ts` の `eatFull`）。揺する所を、そばの住人の「話す」に取らせない */
  if (to?.gather && !COOKING.test(st.step)) return act.kind === "gather" && act.point === to.gather.kind;
  if (COOKING.test(st.step)) return act.kind === "gather" || act.id === "kitchen";
  if (act.kind !== "spot" || (kindOf(st.step) !== "guide" && !LOOK_IN.has(st.step))) return false;
  const a = to ?? aimOf(st, here, story.done);
  return !!a && typeof a.route === "string" && (spotOf(a.route) ?? a.route) === act.id;
}

/* ======================================================= 身に付ける */

/** 着せ替え（口の `book.wear` のうち、ここが読む所） */
export type WearNow = { item?: string | null; pet?: string | null } | null | undefined;

/**
 * 身に付ける手順の枠が、付いていそうか（送る前の見当。決めるのは口。品の枠は図鑑の料理の鍵 `d:`・外食の鍵 `o:`）。
 * @param step 手順の id（`wear:dish`・`wear:pet`）
 * @param w 着せ替え
 * @return 付いていそうか
 */
export function wearFilled(step: string, w: WearNow): boolean {
  if (step === "wear:dish") return typeof w?.item === "string" && /^[do]:/.test(w.item);
  if (step === "wear:pet") return typeof w?.pet === "string" && w.pet !== "";
  return false;
}

/* ======================================================= 送ったあとの一言 */

/** 進めた結果（`api4.ts` の `Stepped4` のうち、ここが読む所） */
export type SteppedNow = { chapter: string; recipe?: string; finished: boolean };

/**
 * 進めたあとの一言（レシピが開いた・章を読み終えた。ほかは次の手順が帯に出るだけ）。
 * @param got 進めた結果
 * @return 字か null
 */
export function doneLine(got: SteppedNow | null | undefined): string | null {
  if (!got) return null;
  if (got.recipe) {
    const r = scriptOf(`reward:recipe:${got.recipe}`, "reward");
    return `${r ? r.recipe : got.recipe}のレシピが開きました。`;
  }
  if (got.finished) return `${storyLabel(got.chapter)}、おしまい。`;
  return null;
}

/**
 * 断られたときの一言（相手に分かる言葉で、次にすることを出す。仕組みの話はしない）。
 * @param why 断りの理由
 * @param st 送った手順
 * @param story 返ってきた物語の欄（無ければ送る前のもの）
 * @param now いま（ミリ秒）
 * @return 字
 */
export function whyLine(why: string, st: StepNow, story: StoryNow | null | undefined, now: number): string {
  if (why === "no-item") return scriptOf(st.step, "own")?.lack ?? STORY_WHY["no-item"];
  if (why === "not-worn") return scriptOf(st.step, "wear")?.lack ?? STORY_WHY["not-worn"];
  if (why === "not-yet") {
    const cur = story?.open.find((x) => x.chapter === st.chapter);
    const left = waitLeft(cur?.until ?? st.until, now);
    const line = waitingLine(scriptOf(st.step, "wait")?.label);
    return left ? `${line}（${left}）` : line;
  }
  /* 手入れ中・混み合い・ログイン切れは、ほかの操作と同じ字（前は、どれも「もう一度押してください」だった） */
  return why4("story.step", why as Why4);
}

/**
 * まだ待っている途中、の1行。待つものの名前（台本の `label`）から作る（豆を浸す・漬ける・冷やすも、前は「生地はふくらんで
 * いる途中」と言っていた）。「一次発酵」は「一次発酵の途中」、「冷やす」「漬ける」は「冷やしている」「漬けている」。
 * @param label 待つものの名前（台本に無ければ決まった1行）
 * @return 1行
 */
export function waitingLine(label: string | undefined): string {
  if (!label) return STORY_WHY["not-yet"];
  if (/す$/.test(label)) return `まだ、${label.slice(0, -1)}しているところです。`;
  if (/[えけせてねへめれげぜでべ]る$/.test(label)) return `まだ、${label.slice(0, -1)}ているところです。`;
  return `まだ、${label}の途中です。`;
}

/**
 * 歩く手順の一言（章ごとの一言があればそれ）。
 * @param st 手順
 * @return 1行（無ければ null）
 */
export function goLeadOf(st: StepNow): Line | null {
  const s = scriptOf(st.step, "go");
  return s ? (goLead(s, st.chapter) ?? null) : null;
}

/**
 * **帯の知らせで出す、歩く手順の一言の手順。** 層の板から進めた続きでなく今の手順になった歩く手順（読み直した・
 * 島の行動で手前の手順が済んだ。例: 第4話の `k77:sellShop` のあとの `go:market`）の一言は、板を開かずに島の帯の知らせで
 * 出す（NPC からは話しかけない。VS-2）。帯の手順が歩く手順で、一言があり、**まだ着いていない**ときだけ返す
 * （着いたあとに、これから行く所の一言を出さない）。1回だけにするのは描く側（出した一言を覚える）。
 * @param story 物語の欄
 * @param here いまのようす（足元がまだ無ければ出さない）
 * @return 一言を出す手順（出さないなら null）
 */
export function leadToSay(story: StoryNow, here: Here): StepNow | null {
  if (!here.pos) return null;
  const st = bandStep(story);
  if (!st || kindOf(st.step) !== "go" || !goLeadOf(st)) return null;
  const a = arrivedGo(story, here);
  return a && stepKey(a) === stepKey(st) ? null : st;
}

/**
 * 歩く手順の一言を、島の帯の知らせの字にする（「ネクストレベルニキ「市場では、…」」）。
 * @param line 一言
 * @return 字
 */
export function leadSay(line: Line): string {
  return `${NPCS[line.who].name}「${line.text}」`;
}
