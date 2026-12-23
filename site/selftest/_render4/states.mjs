/**
 * 画面 × 状態の検査だけが使う、端の状態（撮影の道具 `game_tour.mjs` の `STATES` に足す分）。
 * どれも、口の決まりの表（料理・行き先・名所・ペット）から組む。中身の id を手で書かない（増えたら、ここも増える）
 */

const HOUR = 3_600_000;

export async function more(G, of) {
  const F = "functions/src/game/v4/";
  const [C, Q, P, X, L, CH, GM] = await Promise.all([`${F}cook.ts`, `${F}quiz.gen.ts`, `${F}photo.ts`, `${F}content4.ts`, `${F}level.ts`, `${F}chapter.ts`, "site/content/game.ts"].map(G.imp));
  const rich = async (d, now) => of("rich").patch(d, now);
  const from = "existing";
  const marks = P.landmarks4();

  /** 何でも持っている人（全部のレシピ・行き先・料理・名所・珍品・芸・アプリ。星は1つの品で2種類ずつ） */
  const max = async (doc, now) => {
    const r = await rich(doc, now);
    const t = now - HOUR;
    const done = { ...r.story.done };
    for (const c of ["c1", "c2", "c3", "c4", "c5g", "c6", "c7", "c8"]) done[c] = t;
    const bag = {}, dex = {}, best = {}, cooked = {}, rares = {};
    for (const m of GM.MATERIALS) bag[`m:${m.id}`] = 5;
    for (const m of X.CITY_FOODS4) bag[`m:${m}`] = 3;
    for (const x of C.RECIPES4) {
      done[`recipe:${x.id}`] = t;
      for (const s of [2, 5]) bag[`d:${x.id}:${s}`] = 2;
      dex[`d:${x.id}`] = t;
      best[`d:${x.id}`] = 5;
      cooked[x.id] = 12;
    }
    for (const x of Q.QUIZ_DISHES4) {
      done[`dish:${x.id}`] = t;
      for (const s of [2, 5]) bag[`v:${x.id}:${s}`] = 2;
      dex[`o:${x.id}`] = t;
      best[`o:${x.id}`] = 5;
    }
    for (const m of marks) {
      done[`landmark:${m.plot.id}`] = t;
      for (const s of [1, 4]) bag[`f:${m.plot.id}:${s}`] = 1;
      dex[`l:${m.plot.id}`] = t;
      best[`l:${m.plot.id}`] = 4;
    }
    for (const b of ["spelieve", "nanikore", "nanitabeyo"]) bag[`b:${b}`] = 2;
    for (const c of X.CITIES4) {
      done[`trip:${c.id}`] = t;
      dex[`t:${c.id}`] = t;
      for (const f of c.regional) dex[`m:${f}`] = t;
      for (const x of c.rares) {
        rares[x] = 2;
        dex[`r:${x}`] = t;
      }
    }
    for (const p of GM.PETS) {
      done[`pet:${p.id}`] = t;
      dex[`p:${p.id}`] = t;
      for (const k of X.PET_TRICKS4) dex[`k:${p.id}.${k.id}`] = t;
    }
    return { ...r, recipes: C.RECIPES4.map((x) => x.id), bag, rares, dex: { ...r.dex, ...dex }, best: { ...r.best, ...best }, cooked: { ...r.cooked, ...cooked }, pets: GM.PETS.map((p) => p.id), coins: 999_999, residentXp: L.levelFloor(30), xp: { travel: 9e6, cook: 9e6, gourmet: 9e6, photo: 9e6, pet: 9e6 }, story: { ...r.story, done, items: [] } };
  };
  const built = async (db, now) => db.doc(`gameIsland/${CH.CHAPTER4}`).set({ open: Object.fromEntries(marks.map((m) => [m.plot.id, now - 24 * HOUR])) });
  const seed = of("rich").seed;

  return [
    { id: "max", label: "何でも持っている人", from, patch: max, seed: built },
    { id: "empty", label: "5つとも開いていて、何も持っていない人", from, seed, patch: async (d, now) => ({ ...(await rich(d, now)), bag: {}, rares: {}, dex: {}, best: {}, cooked: {}, pets: [], petState: {}, trips: {} }) },
    { id: "poor", label: "コインもジュエルも無い人", from, seed, patch: async (d, now) => ({ ...(await rich(d, now)), coins: 0 }) },
    { id: "buffed", label: "アプリを3つとも使っている人", from, seed, patch: async (d, now) => ({ ...(await of("life").patch(d, now)), buffs: { nanikore: { left: 3, at: now, trip: null }, spelieve: { left: 1, at: now, trip: null }, nanitabeyo: { left: 3, at: now, trip: null } } }) },
    { id: "bought-dish", label: "美食家の料理を2品買って、受け取る前の人", from, patch: async (d, now) => { const r = await of("gourmet").patch(d, now); return { ...r, story: { ...r.story, items: ["dish:bakery", "dish:leca-chorba"] } }; } },
    { id: "bought-pet", label: "ペットを迎えて、会いに行く前の人", from, seed, patch: async (d, now) => { const r = await rich(d, now); const id = GM.PETS.find((p) => !(r.pets ?? []).includes(p.id)).id; return { ...r, pets: [...(r.pets ?? []), id], story: { ...r.story, items: [...(r.story.items ?? []), `pet:${id}`] } }; } },
  ];
}
