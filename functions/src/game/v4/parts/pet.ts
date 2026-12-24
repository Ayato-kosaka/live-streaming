/**
 * **ペットの部品**（段9。`docs/island-game-v4.md` 15章 V-C08-1〜V-C08-9・
 * V-C09-1〜V-C09-6。#1770。移行の文書 表8-1 T-09）。
 *
 * 操作は3つ。どれもペットが開いていなければ `locked`（受け口が断る）。**スタミナを書かない**
 * （ペットの世話はスタミナを使わない。V-D03-3。動かしたら受け口の見張りが断る）。始めた1回の中の段の
 * 呼び出しは無い（`inPlay` を付けない）。
 *
 * | 操作 | 本文 | すること |
 * | --- | --- | --- |
 * | `pet.adopt` | `{pet}` | 配信で出会った動物をコインで迎える（K-47・K-48）→ `adoptPet`。 |
 * | | | その子の物語が始まり、終えると連れて帰る（V-C09-1。決定の記録 0092） |
 * | `pet.care` | `{pet, kind}` | なでる・お風呂・遊ぶ・芸・散歩（K-17・K-18・K-49・K-50）|
 * | | | → `petCare` |
 * | `pet.feed` | `{pet, key}` | 図鑑に載った料理の皿でご飯（満腹度で区切る。K-72）→ `petCare` |
 *
 * - **画面が送るのは「どの子に、何をするか」だけ**。満腹度・親密度・元気・時刻・経験値は送らせない
 *   （送っても読まない）。時刻は口の時計（`c.now`）、ほかは書類から読む
 * - 売る・手放す・病院の操作は置かない（V-C09-3・V-C08-6）。ペットから出るコインは無い
 * - 行動の名前は導入クエスト（K-77 の `adoptPet`・`petCare`）に
 *   そろえる。ペットを遊んだ数え（`level.ts` の `PLAY_EV`）も `petCare`
 *
 * 画面に返す欄 `pet`（`pet.ts` の `petView`）は、迎えられる動物・飼える数・次のコイン・1匹ごとの
 * 親密度と元気と満腹度と世話の次の時刻・覚えた芸・ご飯にできる皿。
 */

import {recipe4} from "../cook";
import {isPet} from "../catalog";
import {defineOp, type Part4} from "../engine";
import {
  adopt4,
  care4,
  feed4,
  isTimedCare,
  petView,
  petsNextAt4,
} from "../pet";
import {parseDishKey} from "../quality";
import {type CareKind} from "../cooldown";

const adoptOp = defineOp<{pet: string}>({
  type: "pet.adopt",
  hobby: "pet",
  parse: (b) => typeof b.pet === "string" && isPet(b.pet) ?
    {pet: b.pet} : null,
  run(s, b) {
    const r = adopt4(s, b.pet);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {adopted: r},
      did: [{ev: "adoptPet", on: `p:${b.pet}`}]};
  },
});

const careOp = defineOp<{pet: string; kind: CareKind}>({
  type: "pet.care",
  hobby: "pet",
  parse: (b) => typeof b.pet === "string" && isPet(b.pet) &&
    typeof b.kind === "string" && isTimedCare(b.kind) ?
    {pet: b.pet, kind: b.kind} : null,
  run(s, b, c) {
    const r = care4(s, b.pet, b.kind, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {cared: r},
      did: [{ev: "petCare", on: `p:${b.pet}`, care: b.kind}]};
  },
});

const feedOp = defineOp<{pet: string; key: string}>({
  type: "pet.feed",
  hobby: "pet",
  parse(b) {
    if (typeof b.pet !== "string" || !isPet(b.pet)) return null;
    const d = typeof b.key === "string" ? parseDishKey(b.key) : null;
    return d && recipe4(d.dish) ? {pet: b.pet, key: b.key as string} : null;
  },
  run(s, b, c) {
    const r = feed4(s, b.pet, b.key, c.world.island, c.now);
    if ("why" in r) return {ok: false, why: r.why};
    return {ok: true, got: {fed: r},
      did: [{ev: "petCare", on: `p:${b.pet}`, care: "feed"}]};
  },
});

/** ペットの部品 */
export const petPart: Part4 = {
  name: "pet",
  ops: [adoptOp, careOp, feedOp],
  view: (s, c) => petView(s, c.now),
  /* 元気と世話が戻る・おなかが減る */
  next: (s, c) => petsNextAt4(s, c.now),
};
