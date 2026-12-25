/**
 * **名所写真家の部品**（段7。`docs/island-game-v4.md` 13章。#1768）。
 *
 * 操作は3つ（V-X08-2: 始める・段ごとに送る・終える。どれも1操作1取引で、同じ番号の2度目は受け口が前の結果を返す）。
 *
 * - `photo.start`（`{shade}`）: 展望台で、選んだ影（枠の番号）に撮影の機会を1つ使い、スタミナ K-12 `photo` を
 *   1度だけ払う。番号の無い呼び出し（影を選べる前の画面）は、いちばん先の枠の影。終えていない1回があれば、その続き
 *   （何も使わない）。島に名所が無ければ `no-landmark`、その番号の影が無ければ
 *   `no-target`、機会が無ければ `no-chance`
 * - `photo.shoot`（`{i, t}`）: 1回撮る。送るのは押した時刻（遊んでいる時間の ms）だけ。判定はサーバー（V-X08-1）
 * - `photo.finish`（`{}`）: いちばん良い星で写真素材・図鑑・経験値を付け、撮れた名所を明かす。撮れたときだけ
 *   行動 `photo` を出す
 *
 * - どの操作も名所写真家が開いていなければ `locked`（受け口が断る）。スタミナに触るのは `photo.start` だけで、
 *   `stamina: "photo"` を書く（受け口の見張りが、それ以外の動きを断る）
 * - 行動 `photo` は**写真を得た撮影**のときだけ出す（導入クエストの「選んだ趣味を遊ぶ」・デイリーの「名所を撮る」・
 *   島の数え `shot`。V-C06-12「3回とも失敗した機会は経験値にならない」と同じ線）
 * - 撮る・終えるは始めた1回の中の段の呼び出し（`inPlay`）。1日の枠は `game4-act` でなく `game4-play`
 *   （K-63 × `PLAY_CALLS`）で数える（段5・段6と同じ）。1回の呼び出しは3回撮る + 終える の4回で、`PLAY_CALLS` に
 *   収まる。始めるは始める呼び出しなので `game4-act`
 *
 * 画面に返す欄 `photo`（`photo.ts` の `photoView`）は、霧の中の影・撮影の機会・カメラの通り道・撮った回の星。
 * 影が何の名所かと、判定の幅は返さない。
 */

import {soonest4} from "../cooldown";
import {dayEnd4} from "../day";
import {defineOp, type Part4} from "../engine";
import {wishOf4} from "../daily";
import {
  SHOTS4,
  finishPhoto,
  parseShotT,
  photoView,
  shotsNextAt4,
  shootPhoto,
  startPhoto,
} from "../photo";

const startOp = defineOp<{shade: number | null}>({
  type: "photo.start",
  hobby: "photo",
  stamina: "photo",
  parse: (b) => {
    const i = b.shade ?? null;
    const ok = i === null ||
      (typeof i === "number" && Number.isInteger(i) && i >= 0);
    return ok ? {shade: i as number | null} : null;
  },
  run(s, b, c) {
    const r = startPhoto(s, c.world, c.now, c.seed, c.op, c.uid, b.shade,
      wishOf4(s, c.now));
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {started: {resumed: r.resumed, id: r.play.id}}};
  },
});

const shootOp = defineOp<{i: number; t: number}>({
  type: "photo.shoot",
  hobby: "photo",
  inPlay: true,
  parse: (b) => {
    const i = b.i;
    const t = parseShotT(b.t);
    if (typeof i !== "number" || !Number.isInteger(i) || i < 0 ||
      i >= SHOTS4 || t === null) {
      return null;
    }
    return {i, t};
  },
  run(s, b, c) {
    const r = shootPhoto(s, b.i, b.t, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    const star = Number(r.step.judge) || 0;
    return {ok: true, got: {shot: {i: r.step.i, star: star > 0 ? star : null,
      already: r.already}}};
  },
});

const finishOp = defineOp<Record<string, never>>({
  type: "photo.finish",
  hobby: "photo",
  inPlay: true,
  parse: () => ({}),
  run(s, _b, c) {
    const r = finishPhoto(s, c.world, c.now, c.seed);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {photo: r},
      did: r.star > 0 && r.landmark ?
        [{ev: "photo", on: `l:${r.landmark.id}`}] : []};
  },
});

/** 名所写真家の部品 */
export const photoPart: Part4 = {
  name: "photo",
  ops: [startOp, shootOp, finishOp],
  view: (s, c) => photoView(s, c.world, c.now, c.uid, wishOf4(s, c.now)),
  /* 次に戻る撮影の機会 */
  next: (s, c) => soonest4([shotsNextAt4(s, c.world.island, c.now),
    dayEnd4(c.now)], c.now),
};
