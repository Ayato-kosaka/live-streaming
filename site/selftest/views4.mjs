/**
 * **画面に渡す「くらし」を、本物の口の中身（`functions/src/game/v4/`）で作る。**（確かめどうしで使う手。これ自体は確かめではない）
 *
 *     import { views4 } from "./views4.mjs";
 *     const V = await views4();        // { new, empty, bought, mid, rich, max, poor, buffs, full, stall } … 名前 → 口の答え `me`
 *
 * 手で書いた答えは、口の形が変わっても緑のままになる。ここは撮影の台（`tools/sprites/game_tour.mjs`）と同じ偽の置き場に
 * 書類を置き、`serve4` に聞いた答えをそのまま返す。
 */
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { SITE, stop } from "./parts4.mjs";

process.removeAllListeners("warning");

/** @return {Promise<{ views: Record<string, object>, now: number, game: object }>} */
export async function views4(want = null) {
  const ROOT = join(SITE, "..");
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  let T, G, C, Q, P, CO, L, CH, GM, IT;
  try {
    T = await imp("tools/sprites/game_tour.mjs");
    G = await T.loadGame();
    const F = "functions/src/game/v4/";
    [C, Q, P, CO, L, CH, GM, IT] = await Promise.all([imp(`${F}cook.ts`), imp(`${F}quiz.gen.ts`), imp(`${F}photo.ts`), imp(`${F}content4.ts`), imp(`${F}level.ts`), imp(`${F}chapter.ts`), imp("site/content/game.ts"), imp(`${F}items.ts`)]);
  } catch (e) {
    stop(`口の中身を読めない（${String(e?.message ?? e).split("\n")[0]}）`);
  }
  const now = Date.now();
  const H = 3_600_000;
  const st = (id) => T.STATES.find((s) => s.id === id) ?? stop(`撮影の台に状態 ${id} が無い`);
  const rich = (d) => st("rich").patch(d, now);
  const built = async (db) => db.doc(`gameIsland/${CH.CHAPTER4}`).set({ open: Object.fromEntries(P.landmarks4().map((m) => [m.plot.id, now - 24 * H])) });
  const lm = P.landmarks4()[0].plot.id;
  /** 物語を終えた印から、その中身の分を外す */
  const undo = (done, ids) => Object.fromEntries(Object.entries(done).filter(([k]) => !ids.some((i) => k === i || k.startsWith(`${i}:`))));
  const pets = GM.PETS.map((p) => p.id);
  const all = {
    /* 始めたて */
    new: { from: "new" },
    /* 5つの趣味は開いていて、持ち物・素材・ペットが1つも無い */
    empty: { from: "existing", patch: async (d) => ({ ...(await rich(d)), bag: {}, bagAt: {}, rares: {}, pets: [], petState: {}, trips: {}, edit: undefined }) },
    /* 5つの趣味が開いた人 */
    rich: { from: "existing", patch: rich, seed: st("rich").seed },
    /* 買える5種（レシピ・行き先・料理・ペット・布を外した名所）を1つずつ、買った直後 */
    bought: {
      from: "existing",
      patch: async (d) => {
        const r = await rich(d);
        const rec = C.RECIPES4.filter((x) => !x.story && x.id !== "hottarakashi-bread" && !IT.chapterGiven4({ kind: "recipe", id: x.id })).map((x) => x.id);
        const own = Array.isArray(r.recipes) ? r.recipes : Object.keys(r.recipes);
        const done = undo(r.story.done, [...rec.map((x) => `recipe:${x}`), ...CO.CITIES4.slice(3).map((c) => `trip:${c.id}`), ...Q.QUIZ_DISHES4.map((x) => `dish:${x.id}`), ...pets.map((x) => `pet:${x}`), `landmark:${lm}`]);
        return { ...r, coins: 50_000, recipes: own.filter((x) => !rec.includes(x)), pets: [pets[0]], xp: { ...r.xp, pet: 9e6, gourmet: 9e6 }, story: { ...r.story, done, items: [] } };
      },
      seed: built,
      acts: [
        (me) => ({ type: "recipe.buy", recipe: me.cook.shelf[0].id }),
        (me) => ({ type: "shelf.trip", city: me.shelf.travel[0].id }),
        (me) => ({ type: "shelf.dish", dish: me.shelf.gourmet[0].id }),
        (me) => ({ type: "pet.adopt", pet: me.pet.shop.find((x) => !x.adopted).id }),
        { type: "landmark.unveil", landmark: lm },
      ],
    },
    /* その続き: レシピの物語は材料をそろえる所まで、ほかの4つは最後まで進めた（迎えた子は家に来た） */
    mid: {
      get from() { return all.bought.from; },
      patch: (d) => all.bought.patch(d),
      seed: built,
      get acts() {
        const next = (me) => me.story.open.find((x) => x.chapter.includes(":") && !x.step.startsWith("own:"));
        return [...all.bought.acts, { while: (me) => next(me) && { type: "story.step", step: next(me).step } }];
      },
    },
    /* 何でも持っている人（星ちがいの同じ品を含む） */
    max: {
      from: "existing",
      patch: async (d) => {
        const r = await rich(d);
        const t = now - H;
        const done = { ...r.story.done };
        for (const [k, ids] of [["recipe", C.RECIPES4.map((x) => x.id)], ["trip", CO.CITIES4.map((x) => x.id)], ["dish", Q.QUIZ_DISHES4.map((x) => x.id)], ["landmark", P.landmarks4().map((m) => m.plot.id)], ["pet", pets]]) for (const id of ids) done[`${k}:${id}`] = t;
        const bag = {};
        for (const m of GM.MATERIALS) bag[`m:${m.id}`] = 5;
        for (const x of C.RECIPES4) for (const s of [1, 3, 5]) bag[`d:${x.id}:${s}`] = 2;
        for (const x of Q.QUIZ_DISHES4) for (const s of [2, 5]) bag[`v:${x.id}:${s}`] = 2;
        for (const m of P.landmarks4()) for (const s of [1, 4]) bag[`f:${m.plot.id}:${s}`] = 1;
        for (const b of ["spelieve", "nanikore", "nanitabeyo"]) bag[`b:${b}`] = 2;
        return { ...r, recipes: C.RECIPES4.map((x) => x.id), bag, pets, coins: 999_999, residentXp: L.levelFloor(30), xp: { travel: 9e6, cook: 9e6, gourmet: 9e6, photo: 9e6, pet: 9e6 }, story: { ...r.story, done, items: [] } };
      },
      seed: built,
    },
    /* コインが1つも無い */
    poor: { from: "existing", patch: async (d) => ({ ...(await rich(d)), coins: 0 }), seed: st("rich").seed },
    /* 効き目のあるアプリを3つとも使っている（口の `buff.use` で使う） */
    buffs: {
      from: "existing",
      patch: async (d) => {
        const r = await rich(d);
        return { ...r, bag: { ...r.bag, "b:spelieve": 1, "b:nanikore": 1, "b:nanitabeyo": 1 } };
      },
      seed: st("rich").seed,
      acts: ["spelieve", "nanikore", "nanitabeyo"].map((app) => ({ type: "buff.use", app })),
    },
    /* 編集所がいっぱい（口の `edit.add` で、入るだけ入れる） */
    full: {
      from: "existing",
      patch: async (d) => {
        const r = await rich(d);
        return { ...r, bag: { ...r.bag, ...Object.fromEntries(Q.QUIZ_DISHES4.map((x) => [`v:${x.id}:3`, 20])) } };
      },
      seed: st("rich").seed,
      fill: true,
    },
    /* 市場に出している最中（一部が売れた・まだ売れない）・売り台にほかの人の品・旅と編集の途中。`as` はもう1人 */
    stall: {
      from: "existing",
      patch: async (d) => {
        const r = await rich(d);
        return { ...r, bag: { ...r.bag, "m:tomato": 20, "m:flour": 20, "d:ajillo:5": 5 } };
      },
      seed: st("rich").seed,
      acts: [
        { type: "market.list", key: "d:ajillo:5", lot: 3, step: 0 },
        { type: "market.list", key: "m:tomato", lot: 5, step: 0 },
        { as: "other", type: "market.buy", key: "d:ajillo:5", qty: 1, maxStep: 0 },
        { as: "other", type: "market.list", key: "m:flour", lot: 10, step: 1 },
        { type: "trip.go", city: "tirana", ride: "bus" },
      ],
    },
  };
  const out = {};
  for (const [name, s] of Object.entries(all)) {
    if (want && !want.includes(name)) continue;
    const { db } = G.harness.makeDb();
    const uid = "tour";
    const who = { operator: false, tester: false, open: true };
    await db.doc(G.sv.SWITCH_PATH).set({ mode: "v4", cutoverAt: 0, marketStopAt: null });
    if (s.from === "existing") {
      for (const id of (s.acts ?? []).some((a) => a.as) ? [uid, "other"] : [uid]) {
        const o = G.mig.migratePlayer({ ...T.EXISTING_V3(now), uid: id }, { now });
        await db.doc(G.sv.pathOf("live", id)).set(s.patch ? await s.patch(o.doc) : o.doc);
      }
    }
    if (s.seed) await s.seed(db, now);
    let n = 0;
    const call = async ({ as: id = uid, ...rest } = {}) => {
      const body = rest.type ? rest : null;
      const op = `views-${String(n + 1).padStart(12, "0")}`;
      const act = body ? G.eng.parseAct4({ ...body, op }, G.parts.REG4) : null;
      if (body && !act) stop(`口が「${body.type}」の形を読めない（${name}）`);
      const world = await G.sv.readWorld(db);
      const route = G.sv.routeOf(await G.sv.readSwitch4(db), who);
      const r = await G.sv.serve4(db, { uid: id, who, now, seed: (1234567 + ++n * 2654435761) >>> 0, world, route, act, card: null }, G.parts.REG4);
      if (body && !r.ok) stop(`口が「${body.type}」を断った（${name}: ${r.why}）`);
      return r.me;
    };
    let me = await call();
    for (const a of s.acts ?? []) {
      if (a.while) for (let b, i = 0; (b = a.while(me)) && i < 60; i++) me = await call(b);
      else me = await call(typeof a === "function" ? a(me) : a);
    }
    if (s.acts) me = await call();
    if (s.fill) {
      const room = me.edit.cap - me.edit.used;
      const items = {};
      let left = room;
      for (const m of me.edit.media) {
        const k = Math.min(m.n, left);
        if (k > 0) items[m.key] = k;
        left -= k;
      }
      me = await call({ type: "edit.add", items });
    }
    out[name] = JSON.parse(JSON.stringify(me));
  }
  return { views: out, now, game: { RECIPES4: C.RECIPES4, dishes: Q.QUIZ_DISHES4, pets: GM.PETS, landmarks: P.landmarks4().map((m) => m.plot), cities: CO.CITIES4 } };
}
