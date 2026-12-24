/**
 * **旅歩きの部品**（段4。`docs/island-game-v4.md` 10章・16章。#1765）。
 *
 * 操作は2つ。どちらも旅歩きが開いていなければ `locked`（受け口が断る）。**スタミナを書かない**
 * （旅歩きはスタミナを使わない。V-D03-2・V-D03-3。動かしたら受け口の見張りが断る）。
 *
 * | 操作 | 本文 | すること |
 * | --- | --- | --- |
 * | `trip.go` | `{city, ride}` | 空いている旅枠に旅を出す（持ち帰りは出発で決める） |
 * | `trip.take` | `{slot}` | 帰った旅を受け取る（食材・コイン・珍品・経験値） |
 *
 * 行動は、出すと `dispatch`（と `trip2city`・`dispatch2`）、受け取ると `receiveTrip`。
 *
 * 出した旅を取り消す操作は置かない（V-C01-3）。旅のあいだも、ほかの操作は全部できる（V-C01-1）。
 * 画面に返す欄 `travel` は、都市・乗り物・かかる時間と、出ている旅の帰る時刻だけ（V-C01-5）。
 */

import {soonest4} from "../cooldown";
import {defineOp, type Part4} from "../engine";
import {isObj} from "../shape";
import {
  dispatchTrip,
  findCity,
  isRide,
  receiveTrip,
  travelView,
  type Ride4,
} from "../travel";

/**
 * 島の旅枠の数（口が島の書類から読む。読めていなければ、はじめから在る1つ）。
 * @param {object} world 島の様子
 * @return {number} 旅枠の数
 */
function slotsOf(world: {tripSlots?: number}): number {
  const n = Number(world.tripSlots);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

const goOp = defineOp<{city: string; ride: Ride4}>({
  type: "trip.go",
  hobby: "travel",
  parse: (b) => typeof b.city === "string" && findCity(b.city) &&
    typeof b.ride === "string" && isRide(b.ride) ?
    {city: b.city, ride: b.ride} : null,
  run(s, b, c) {
    const r = dispatchTrip(s, b.city, b.ride, slotsOf(c.world), c.seed, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    const {did, ...sent} = r;
    return {ok: true, got: {sent}, did};
  },
});

const takeOp = defineOp<{slot: string}>({
  type: "trip.take",
  hobby: "travel",
  parse: (b) => typeof b.slot === "string" && /^trip-\d{1,3}$/.test(b.slot) ?
    {slot: b.slot} : null,
  run(s, b, c) {
    const r = receiveTrip(s, b.slot, c.world.island, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {trip: r},
      did: [{ev: "receiveTrip", on: r.city ? `t:${r.city}` : null}]};
  },
});

/** 旅歩きの部品 */
export const travelPart: Part4 = {
  name: "travel",
  ops: [goOp, takeOp],
  view: (s, c) => travelView(s, slotsOf(c.world), c.now),
  /* 旅が着く時刻 */
  next: (s, c) => soonest4(Object.values(isObj(s.trips) ? s.trips : {})
    .map((t) => (isObj(t) ? Number(t.endsAt) : null)), c.now),
};
