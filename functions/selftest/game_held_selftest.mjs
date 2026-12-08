/**
 * **持たせた料理をキャラクターへ写す道（`wardrobe.ts` の `syncHeldDish`）が、
 * 続けて持ち替えても、くらしのいまの料理を残すか（#1633 の見直し 8）。**
 *
 *     node functions/selftest/game_held_selftest.mjs
 *     BREAK=outside node functions/selftest/game_held_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/wardrobe.js` を、取引がぶつかればやり直す偽の Firestore
 * （`game_harness.mjs`）に差して叩く。写す道の中で「くらしを読んだ直後」に
 * 割り込み、くらしの `wear` を持ち替えて、2本目の写しを最後まで走らせる。
 * 1本目が古い読みのまま書き終えると、キャラクターは前の料理に戻る。
 *
 * 1. 1本目の途中で持ち替えて2本目が写し終えても、残るのはくらしのいまの料理
 * 2. 持たせていなければ、写した料理を外す（割り込みなしの、ふつうの1回）
 *
 * 細かい決まり（本人だけ・作った料理だけ・幅の中だけ・枠）は `wardrobe_selftest.mjs`。
 *
 * ## 対照
 *
 * 守りを外した写しで回し直して、**狙った確かめだけが**赤くなるかを見る。
 */

import {blind, build, load, makeDb, runAll} from "./game_harness.mjs";

build();

const UID = "uidHELDHELDHELDHELDHELDHELD";
const CH = "UCselftestheldheldheldheld";
const CHAR = "islandCharacter/heldchar0001";
const POS = {x: 0.7, y: 0.6, s: 0.3};

const R = load("game/rules.gen", {holder: {}});
const [X, Y] = R.GAME_RECIPES.map((r) => r.slug);
if (!X || !Y) blind("rules.gen の料理が読めない");
const PLAYER = `gamePlayers/${R.GAME_ISLAND}_${UID}`;

/**
 * 読み込み直して、まっさらの置き場を1つ作る。くらしを読んだ直後に1回だけ割り込める。
 * @param {object} patches 細工
 * @return {object} 道具一式
 */
function envOf(patches) {
  const fdb = makeDb();
  const hook = {fn: null};
  /* くらしを読んだ直後に、1回だけ割り込む（取引の中でも外でも） */
  const fire = async (path) => {
    if (path !== PLAYER || !hook.fn) return;
    const f = hook.fn;
    hook.fn = null;
    await f();
  };
  const wrapDoc = (r) => ({
    ...r,
    get: async () => {
      const snap = await r.get();
      await fire(r.path);
      return snap;
    },
  });
  const db = {
    ...fdb.db,
    collection: (name) => {
      const c = fdb.db.collection(name);
      return name === "gamePlayers" ? {...c, doc: (id) => wrapDoc(c.doc(id))} : c;
    },
    runTransaction: (fn) => fdb.db.runTransaction((tx) => fn({
      ...tx,
      get: async (x) => {
        const snap = await tx.get(x);
        await fire(x.path);
        return snap;
      },
    })),
  };
  const W = load("wardrobe", {holder: {db}, patches});
  const poke = (p, f) => {
    const d = fdb.docs.get(p) ?? {v: {}, ver: 0};
    f(d.v);
    fdb.docs.set(p, {v: d.v, ver: d.ver + 1000});
  };
  poke(CHAR, (v) => Object.assign(v, {channelId: CH, wearing: {outfit: "first"}}));
  poke(PLAYER, (v) => Object.assign(v, {
    made: 1, wear: {dish: X, ...POS}, cooked: {[X]: 1, [Y]: 1},
  }));
  const held = () => fdb.docs.get(CHAR)?.v?.wearing?.dish ?? null;
  return {W, fdb, hook, poke, held};
}

const checks = [
  {
    name: "1 1本目の途中で持ち替えて2本目が写し終えても、残るのはくらしのいまの料理",
    run: async (E) => {
      /* 1本目がくらし（X）を読んだ直後に、Y へ持ち替えて、2本目を最後まで写す */
      let second = null;
      E.hook.fn = async () => {
        E.poke(PLAYER, (v) => {
          v.wear = {dish: Y, ...POS};
        });
        second = await E.W.syncHeldDish(UID, CH);
      };
      const first = await E.W.syncHeldDish(UID, CH);
      if (!second?.ok || !first?.ok) return `写せない ${JSON.stringify([first, second])}`;
      const h = E.held();
      if (h?.slug !== Y) return `キャラクターが前の料理のまま（${h?.slug}。くらしは ${Y}）`;
      return (h.x === POS.x && h.by === UID) || `位置か写した人が違う ${JSON.stringify(h)}`;
    },
  },
  {
    name: "2 持たせていなければ、写した料理を外す",
    run: async (E) => {
      const a = await E.W.syncHeldDish(UID, CH);
      if (!a.ok || E.held()?.slug !== X) return `写せない ${JSON.stringify(a)}`;
      E.poke(PLAYER, (v) => {
        v.wear = {dish: null, ...POS};
      });
      const b = await E.W.syncHeldDish(UID, CH);
      return (b.ok && b.changed && E.held() === null) || `外れない ${JSON.stringify(b)}`;
    },
  },
];

const breaks = {
  outside: {
    why: "くらしとキャラクターを取引の外で読む（前の形）",
    patches: {wardrobe: [[
      "await Promise.all([tx.get(ref), tx.get(playerDoc(uid))]);",
      "await Promise.all([ref.get(), playerDoc(uid).get()]);",
    ]]},
    red: [checks[0].name],
  },
  unhold: {
    why: "くらしで外しても、キャラクターの料理を外さない",
    patches: {wardrobe: [["changed: now !== null", "changed: false"]]},
    red: [checks[1].name],
  },
};

await runAll({
  title: "持たせた料理をキャラクターへ写す",
  checks,
  breaks,
  envOf,
  mustPass: 1,
});
