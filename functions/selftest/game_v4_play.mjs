/**
 * **本物の操作だけで、趣味の1回を遊び切る手**（見張りが共有する道具。これ自体は見張りではない）。
 *
 * 段ごとの操作（始める・合図・答える・撮る・終える）を順に送り、時刻も本物の決まりどおりに進める。書類を直に
 * 書き換えないので、「数えた」「終えられる」を、人が遊んだときと同じ道で確かめられる。
 *
 * どの手も `h`（`act(書類, 本文, 時刻)` と `view(書類, 時刻)`）を受け取り、最後の操作の結果に、終わった時刻 `now` を
 * 足して返す。途中の操作が断られたら投げる。
 */

import {nextEat} from "./game_harness.mjs";

/** 断られたら投げる */
function pass(r, what) {
  if (!r.ok) throw new Error(`${what}（${r.why}）`);
  return r;
}

/**
 * クッキング: 1品をコンロで作る。
 * @param {object} h 操作を通す口
 * @param {object} s 書類
 * @param {string} recipe レシピ
 * @param {number} t いま
 * @param {Array<number | null>} taps 合図ごとの押し方（ずれの ms か、押さない null。足りなければ最後をくり返す）
 * @param {number} stove コンロの番号
 * @return {object} 受け取る操作の結果
 */
export function cook(h, s, recipe, t, taps = [0], stove = 1) {
  const start = pass(h.act(s, {type: "cook.start", stove, recipe}, t), "調理を始められない");
  let cur = start.s;
  let p = start.got.cook.play;
  let now = t;
  for (let j = 0; j < 40 && !p.done && p.next; j++) {
    const tap = taps[Math.min(j, taps.length - 1)];
    const {i, at} = p.next;
    now += Math.max(0, at - p.clock);
    const sh = pass(h.act(cur, {type: "cook.show", stove, i}, now), `合図 ${i} を出せない`);
    /* 逃しは、出ているあいだを見ていて過ぎたときだけ（V-X08-4） */
    now += tap === null ? p.grace : 100;
    const r = pass(h.act(sh.s, {type: "cook.step", stove, i, t: tap === null ? null : at + tap}, now), `合図 ${i} を送れない`);
    cur = r.s;
    p = r.got.cook.play;
  }
  if (!p.done) now += Math.max(0, p.durMs - p.clock);
  return {...h.act(cur, {type: "cook.end", stove}, now), now};
}

/**
 * 旅歩き: 旅に出して、`after` ms あと（無ければ荷物が届く時刻）に受け取る。
 * @param {object} h 操作を通す口
 * @param {object} s 書類
 * @param {{city: string, ride: string}} o 行き先と乗り物
 * @param {number} t いま
 * @param {number=} after 出してから受け取るまで
 * @return {object} `{go, take, now}`
 */
export function trip(h, s, {city, ride}, t, after) {
  const go = pass(h.act(s, {type: "trip.go", city, ride}, t), "旅に出せない");
  const {slot} = go.got.sent;
  const now = after === undefined ? go.s.trips[slot].endsAt : t + after;
  return {go, take: h.act(go.s, {type: "trip.take", slot}, now), now};
}

/**
 * 美食家: 次に入れる店が開くまで待って入り、`answers` 問だけ答えて食べ終える（店は時刻表で現れる。V-C04-2）。
 * @param {object} h 操作を通す口
 * @param {object} s 書類
 * @param {{go: object, world: object, want: Function}} o 美食家の exports・島の様子（`eats` を持つ）・店を選ぶ条件
 * @param {number} t いま
 * @param {number} answers 答える問の数
 * @return {object} `{enter, finish, now, eat}`
 */
export function dine(h, s, {go, world, want}, t, answers) {
  const eat = nextEat(go, s, world, t, want);
  const enter = pass(h.act(s, eat.body, eat.now), "入店できない");
  let cur = enter.s;
  let now = eat.now;
  for (let i = 0; i < answers; i++) {
    now += 5000;
    cur = pass(h.act(cur, {type: "gourmet.answer", i, picked: [1]}, now), "答えられない").s;
  }
  now += 1000;
  return {enter, finish: h.act(cur, {type: "gourmet.finish"}, now), now, eat};
}

/**
 * 名所写真家: 撮影を始め、回ごとに星がいちばん高い（`best`）か低い時刻で押して、撮り終える。
 * @param {object} h 操作を通す口
 * @param {object} s 書類
 * @param {number} t いま
 * @param {boolean} best 星の高い時刻で押すか
 * @return {object} 撮り終える操作の結果
 */
export function photo(h, s, t, best = true) {
  const start = pass(h.act(s, {type: "photo.start"}, t), "撮影を始められない");
  let cur = start.s;
  const at = cur.play.photo.startedAt;
  const {total} = h.view(cur, t).photo.play;
  let last = 0;
  for (let i = 0; i < total; i++) {
    let pick = null;
    for (let x = last + 100; x < last + 20_000; x += 50) {
      const r = h.act(cur, {type: "photo.shoot", i, t: x}, at + x);
      if (!r.ok) continue;
      const star = r.got.shot.star ?? 0;
      if (!pick || (best ? star > pick.star : star < pick.star)) pick = {star, r, x};
    }
    if (!pick) throw new Error(`回 ${i} を撮れない`);
    cur = pick.r.s;
    last = pick.x;
  }
  const now = at + last + 1000;
  return {...h.act(cur, {type: "photo.finish"}, now), now};
}

/**
 * ショート編集所: 素材1本を列に入れ、`after` ms あとに受け取る。
 * @param {object} h 操作を通す口
 * @param {object} s 書類
 * @param {string} key 素材の鍵
 * @param {number} t いま
 * @param {number} after 入れてから受け取るまで
 * @return {object} `{add, take, now}`
 */
export function edit(h, s, key, t, after) {
  const add = pass(h.act(s, {type: "edit.add", items: {[key]: 1}}, t), "列に入れられない");
  return {add, take: h.act(add.s, {type: "edit.take"}, t + after), now: t + after};
}
