/**
 * **切り替えの前の試しの部品**（段2。運営とテスターが、島民レベル・導入クエスト・デイリーの
 * 進み方を、遊びの部品がそろう前に手で確かめるためのもの）。
 *
 * - どの操作も `trialOnly`。**試しの書類（`gameTrial`）でしか受けない。** 切り替えのあと
 *   （本番の書類）では、口が形を見た段で断る（`closed`。1日の枠も使わない）
 * - `trial.event` は、遊びの部品が出すのと同じ形の行動（`did.ts` の `Did4`）を1つ出す。
 *   対象（`on`。`d:<料理>` など。世話は `p:<子>:<世話>`）を書かなければ、今日の依頼の対象を、
 *   無ければ見本の1つを付ける。行動は本物と同じ受け口
 *   （`engine.ts` の `credit`）を通るので、導入クエスト・デイリー・島民レベルの動きは本物と同じ。
 *   開いていない趣味の行動は、本物と同じく `locked` で断る
 * - `trial.xp` は趣味の経験値を足す（趣味のレベルの上がり方を確かめるため）。導入クエストの
 *   クッキングの段の終わりは、料理を決まった回数作ること（K-77 の `n:<趣味>:<回数>`）なので、
 *   経験値では進まない。`trial.event` で遊んだ行動を出して進める
 * - `trial.reset` は試しの書類を始めた日の形に戻す
 *
 * 遊びの部品（3〜7段）がそろったら、この部品ごと外してよい（`parts.ts` の1行）。
 */

import {PETS4} from "../catalog";
import {CITIES4} from "../content4";
import {RECIPES4} from "../cook";
import {askOf4, ensureDaily} from "../daily";
import {DEED4, DID_EVS4, deedOf4, type Did4} from "../did";
import {NEVER4, defineOp, fresh4, type Part4} from "../engine";
import {GATHER_FOODS} from "../gather";
import {PLAY_EV, condOf, introSteps} from "../level";
import {QUIZ_DISHES4} from "../quiz.gen";
import {plotOrder} from "../../rules.gen";
import {CARES4, type Care4} from "../pet";
import {HOBBIES4, type Hobby4, type Life4} from "../shape";

/** 行動を出すのに開いていなければならない趣味（`media` は美食家か名所写真家のどちらか） */
const NEEDS: Readonly<Record<Did4["ev"], Hobby4 | "media" | null>> = {
  pick: null,
  shake: null,
  sellShop: null,
  dispatch: "travel",
  receiveTrip: "travel",
  trip2city: "travel",
  dispatch2: "travel",
  cook: "cook",
  cook2: "cook",
  eat: "cook",
  buyRecipe: "cook",
  dine: "gourmet",
  photo: "photo",
  enqueue: "media",
  receiveEdit: "media",
  sellMedia: "media",
  adoptPet: "pet",
  petCare: "pet",
};

/** 対象を書かないときに付ける見本（頭の字は、書いた対象の形を見るのにも使う） */
const SAMPLE: Readonly<Record<Did4["ev"], string>> = {
  pick: `m:${GATHER_FOODS.pick[0].food}`,
  shake: `m:${GATHER_FOODS.shake[0].food}`,
  sellShop: `m:${GATHER_FOODS.pick[0].food}`,
  dispatch: `t:${CITIES4[0].id}`,
  dispatch2: `t:${CITIES4[0].id}`,
  trip2city: `t:${CITIES4[1].id}`,
  receiveTrip: `t:${CITIES4[0].id}`,
  cook: `d:${RECIPES4[0].id}`,
  cook2: `d:${RECIPES4[1].id}`,
  eat: `d:${RECIPES4[0].id}`,
  buyRecipe: `d:${RECIPES4[1].id}`,
  dine: `o:${QUIZ_DISHES4[0].id}`,
  photo: `l:${plotOrder()[0].id}`,
  enqueue: `o:${QUIZ_DISHES4[0].id}`,
  receiveEdit: `o:${QUIZ_DISHES4[0].id}`,
  sellMedia: `o:${QUIZ_DISHES4[0].id}`,
  adoptPet: `p:${PETS4[0]}`,
  petCare: `p:${PETS4[0]}`,
};

/**
 * 行動の名前か。
 * @param {string} ev 名前
 * @return {boolean} 行動なら true
 */
function isEv(ev: string): ev is Did4["ev"] {
  return (DID_EVS4 as readonly string[]).includes(ev);
}

/**
 * 試しの行動を、部品が返すのと同じ形にする。
 * @param {string} ev 行動
 * @param {string=} on 対象（無ければ見本）
 * @return {Did4 | null} 行動（対象の形が行動と合わなければ null）
 */
function didOf(ev: Did4["ev"], on: string | undefined): Did4 | null {
  const key = on ?? SAMPLE[ev];
  const media = ev === "enqueue" || ev === "receiveEdit" || ev === "sellMedia";
  const heads = ev === "sellShop" ? ["m:", "d:", "v:", "f:", "r:"] :
    media ? ["o:", "l:"] : [SAMPLE[ev].slice(0, 2)];
  if (!heads.includes(key.slice(0, 2)) || key.length > 64) return null;
  if (ev !== "petCare") return {ev, on: key} as Did4;
  const [head, id, care = "pet"] = key.split(":");
  return isCare(care) ? {ev, on: `${head}:${id}`, care} as Did4 : null;
}

/**
 * 世話の名前か。
 * @param {string} x 字
 * @return {boolean} 世話なら true
 */
function isCare(x: string): x is Care4 {
  return (CARES4 as readonly string[]).includes(x);
}

/**
 * 今日の、まだ終えていない依頼の対象（その行動で進むもの）。
 * @param {Life4} s 書類
 * @param {string} ev 行動
 * @return {string | undefined} 対象の字（無ければ undefined）
 */
function askedOf(s: Life4, ev: Did4["ev"]): string | undefined {
  const deed = deedOf4({ev, on: SAMPLE[ev]} as Did4);
  if (!deed) return undefined;
  const {daily} = DEED4[deed.kind];
  return s.daily?.tasks.find((t) => t.done === null && t.type === daily &&
    (!deed.spot || askOf4(t)?.verb === "pick" === (deed.spot === "pick")) &&
    askOf4(t))?.on ?? undefined;
}

/**
 * 試しで出せる行動（導入クエストの1度の手順・デイリーの数える行動・趣味を遊んだ行動）。
 * `media1`・`media2` は、美食家・名所写真家の行動から受け口が作るので、ここでは出さない。
 * @return {string[]} 行動
 */
export function trialEvents(): string[] {
  const out = new Set<string>();
  for (const st of introSteps()) {
    const c = condOf(st.ev);
    if (c.kind === "once") out.add(c.ev);
  }
  for (const ev of DID_EVS4) {
    if (deedOf4({ev, on: SAMPLE[ev]} as Did4)) out.add(ev);
  }
  for (const ev of Object.values(PLAY_EV)) out.add(ev);
  out.delete("media1");
  out.delete("media2");
  return [...out].sort();
}

/**
 * その行動を出してよいか（開いている趣味）。
 * @param {Life4} s 書類
 * @param {string} ev 行動
 * @return {boolean} 出してよいか
 */
function evOpen(s: Life4, ev: Did4["ev"]): boolean {
  const need = NEEDS[ev];
  if (!need) return true;
  if (need === "media") return !!s.hobbies?.gourmet || !!s.hobbies?.photo;
  return !!s.hobbies?.[need];
}

const eventOp = defineOp<{ev: Did4["ev"]; on?: string}>({
  type: "trial.event",
  trialOnly: true,
  parse(b) {
    if (typeof b.ev !== "string" || !isEv(b.ev) ||
      !trialEvents().includes(b.ev)) return null;
    if (b.on !== undefined && typeof b.on !== "string") return null;
    return didOf(b.ev, b.on) ? {ev: b.ev, on: b.on} : null;
  },
  run(s, b) {
    if (!evOpen(s, b.ev)) return {ok: false, why: "locked"};
    const did = didOf(b.ev, b.on ?? askedOf(s, b.ev));
    if (!did) return {ok: false, why: "bad-request"};
    return {ok: true, got: {ev: did.ev, on: did.on}, did: [did]};
  },
});

const xpOp = defineOp<{hobby: Hobby4; n: number}>({
  type: "trial.xp",
  trialOnly: true,
  parse: (b) => typeof b.hobby === "string" &&
    (HOBBIES4 as readonly string[]).includes(b.hobby) &&
    typeof b.n === "number" && Number.isInteger(b.n) && b.n >= 1 &&
    b.n <= 10000 ? {hobby: b.hobby as Hobby4, n: b.n} : null,
  run(s, b) {
    if (!s.hobbies?.[b.hobby]) return {ok: false, why: "locked"};
    s.xp = {...s.xp, [b.hobby]: s.xp[b.hobby] + b.n};
    return {ok: true, got: {}};
  },
});

const resetOp = defineOp<Record<string, never>>({
  type: "trial.reset",
  trialOnly: true,
  parse: () => ({}),
  run(s, _b, c) {
    for (const k of Object.keys(s)) delete (s as Record<string, unknown>)[k];
    Object.assign(s, fresh4(c.uid, c.now));
    ensureDaily(s, c.world, c.uid, c.now);
    return {ok: true, got: {reset: true}};
  },
});

/** 試しの部品 */
export const trialPart: Part4 = {
  name: "trial",
  ops: [eventOp, xpOp, resetOp],
  view: (_s, c) => c.place === "trial" ? {events: trialEvents()} : null,
  /* 試しの行動の一覧だけを返す */
  next: NEVER4,
};
