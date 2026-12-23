/**
 * **切り替えの前の試しの部品**（段2。運営とテスターが、島民レベル・導入クエスト・デイリーの
 * 進み方を、遊びの部品がそろう前に手で確かめるためのもの）。
 *
 * - どの操作も `trialOnly`。**試しの書類（`gameTrial`）でしか受けない。** 切り替えのあと
 *   （本番の書類）では、口が形を見た段で断る（`closed`。1日の枠も使わない）
 * - `trial.event` は、遊びの部品が出すのと同じ名前の行動を1つ出す。行動は本物と同じ受け口
 *   （`engine.ts` の `credit`）を通るので、導入クエスト・デイリー・島民レベルの動きは本物と同じ。
 *   開いていない趣味の行動は、本物と同じく `locked` で断る
 * - `trial.xp` は趣味の経験値を足す（趣味のレベルの上がり方を確かめるため）。導入クエストの
 *   クッキングの段の終わりは、料理を決まった回数作ること（K-77 の `n:<趣味>:<回数>`）なので、
 *   経験値では進まない。`trial.event` で遊んだ行動を出して進める
 * - `trial.reset` は試しの書類を始めた日の形に戻す
 *
 * 遊びの部品（3〜7段）がそろったら、この部品ごと外してよい（`parts.ts` の1行）。
 */

import {EV_TO_KIND, ensureDaily} from "../daily";
import {NEVER4, defineOp, fresh4, type Part4} from "../engine";
import {PLAY_EV, condOf, introSteps} from "../level";
import {HOBBIES4, type Hobby4, type Life4} from "../shape";

/** 行動を出すのに開いていなければならない趣味（`media` は美食家か名所写真家のどちらか） */
const NEEDS: Readonly<Record<string, Hobby4 | "media">> = {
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
  for (const ev of Object.keys(EV_TO_KIND)) out.add(ev);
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
function evOpen(s: Life4, ev: string): boolean {
  const need = NEEDS[ev];
  if (!need) return true;
  if (need === "media") return !!s.hobbies?.gourmet || !!s.hobbies?.photo;
  return !!s.hobbies?.[need];
}

const eventOp = defineOp<{ev: string}>({
  type: "trial.event",
  trialOnly: true,
  parse: (b) => typeof b.ev === "string" && trialEvents().includes(b.ev) ?
    {ev: b.ev} : null,
  run(s, b) {
    if (!evOpen(s, b.ev)) return {ok: false, why: "locked"};
    return {ok: true, got: {ev: b.ev}, events: [b.ev]};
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
    s.xp = {...s.xp, [b.hobby]: (Number(s.xp?.[b.hobby]) || 0) + b.n};
    return {ok: true, got: {hobby: b.hobby, xp: b.n}};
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
