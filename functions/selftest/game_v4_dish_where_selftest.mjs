/**
 * **手に入れた品が、どこで使えるか分かって、行けば使えるか。**（`docs/island-game-v4-screens.md` VU-71・
 * `docs/island-game-v4.md` V-C04-3・決定の記録 0117）
 *
 *     node functions/selftest/game_v4_dish_where_selftest.mjs
 *     BREAK=w-seat node functions/selftest/game_v4_dish_where_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 美食家の料理を買って受け取った人が、どの店で食べられるか分からず「消えた」と思った（利用者の指摘 2026-12-23）。受け取ると
 * 準備中の行が消え、図鑑は影絵のまま、通りの席は重みで引くので、ほかの料理を持つ人ほど新しい料理が席に出なかった。
 * ここでは**全部の料理**を本物の口で買って物語を終え、口の答え（図鑑・飲食店街）と、画面が字と行き先を決める表
 * （`site/components/game/v4/story/whereNext.ts`）と、島の置き場（`district.ts`）を突き合わせる。
 */

import {register} from "node:module";
import {join} from "node:path";
import {pathToFileURL} from "node:url";
import {REPO, blind, build, load, ownAll, runAll} from "./game_harness.mjs";

build();
const SITE = join(REPO, "site");
register("data:text/javascript," + encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json")
  ? {...r, importAttributes: {...(ctx.importAttributes || {}), type: "json"}} : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      try { return json(await next(spec + ext, ctx), ctx); } catch {}
    }
    throw e;
  }
}`));
process.removeAllListeners("warning");

let W;
let D;
let LAY;
let S;
try {
  const at = (p) => import(pathToFileURL(join(SITE, "components/game", p)).href);
  [W, D, LAY, S] = await Promise.all([at("v4/story/whereNext.ts"), at("v4/district.ts"), at("layout.ts"), at("v4/story/script.ts")]);
} catch (e) {
  blind(`画面の側の表を読めない: ${String(e?.stack ?? e).slice(0, 300)}`);
}
const geo = LAY.makeGeo(D.ISLAND4);
const NET = geo.roadNet();
const HOME = NET.entry(D.ISLAND4.spawn.x, D.ISLAND4.spawn.y);
const FROM = NET.field([HOME.c], [HOME.d]);

const B = (file, from, to) => ({[file]: [[from, to]]});
const envs = new Map();
const envOf = (patches) => {
  const key = JSON.stringify(patches);
  if (!envs.has(key)) {
    const holder = {};
    /* 細工したファイルへ届かない読み込みは、細工なしで読む */
    const one = (n) => {
      try {
        return load(n, {holder, patches});
      } catch (e) {
        if (!String(e).includes("読み込みの道の外")) throw e;
        return load(n, {holder});
      }
    };
    const env = {go: one("game/v4/gourmet"), bv: one("game/v4/bookview"), en: one("game/v4/engine"), parts: one("game/v4/parts"),
      items: one("game/v4/items"), q: one("game/v4/quiz.gen"), c4: one("game/v4/content4"), 
      K: one("game/v4/k.gen").K, shelf: one("game/v4/shelf")};
    env.reg = env.en.registry(env.parts.PARTS);
    envs.set(key, env);
  }
  return envs.get(key);
};

/** 2026-12-23 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 23, 3, 0, 0);
const ISL = "balkans";
const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
const ctx = (uid, now = T0) => ({uid, now, world: {island: ISL, landmarks: 1}, seed: 7, op: "", place: "trial"});
let opN = 0;
/** 口に1操作を通す（断られたら落とす） */
function act(env, s, body, c) {
  const op = `op-where-${++opN}`;
  const p = env.en.parseAct4({op, ...body}, env.reg);
  need(p, `形が違う: ${JSON.stringify(body)}`);
  const r = env.en.act4(s, p.act, p.def, {...c, op}, env.reg);
  need(r.out?.ok ?? r.ok, `断られた: ${JSON.stringify(body)} ${JSON.stringify(r.out ?? r).slice(0, 120)}`);
  return r.s ?? r.doc ?? s;
}
/** 5つの趣味が開いた、レベルとコインの足りる人（中身は何も持っていない） */
function rich(env, uid) {
  const s = env.en.fresh4(uid, T0);
  for (const h of ["travel", "cook", "gourmet", "photo", "pet"]) s.hobbies = {...s.hobbies, [h]: {at: T0, by: "level"}};
  s.xp = {...s.xp, gourmet: 1e7, travel: 1e7, cook: 1e7, photo: 1e7, pet: 1e7};
  s.hobbyXp = {...(s.hobbyXp ?? {}), gourmet: 1e7, travel: 1e7, cook: 1e7, photo: 1e7, pet: 1e7};
  s.coins = 1e7;
  return s;
}
/** 料理1つを、本物の口で買って、物語を終える（章が渡す料理は終えた記録を書く） */
function take(env, s, id, c) {
  const story = `dish:${id}`;
  const row = env.shelf.dishTable4().find((x) => x.d.id === id);
  if (row.chapter) {
    s.story = {...s.story, done: {...(s.story?.done ?? {}), [story]: c.now}};
    return s;
  }
  let x = act(env, s, {type: "shelf.dish", dish: id}, c);
  for (const step of env.items.itemSteps4(story)) x = act(env, x, {type: "story.step", step}, c);
  return x;
}
const viewOf = (env, s, c) => ({gourmet: env.go.gourmetView(s, ISL, c.uid, c.now), book: env.bv.bookView4(s)});
const find = (v, key) => v.book.parts.flatMap((p) => p.items).find((x) => x.key === key);
/** 行き方の行き先が島に在り、降り立つ所から歩いて着く */
function reach(go) {
  const at = go.startsWith("eat:") ? D.EATS4.flatMap((e) => e.doors).find((e) => e.id === go)?.at : D.PLACES4[go]?.at;
  need(at, `行き先 ${go} が島に無い`);
  const e = NET.entry(at[0], at[1]);
  need(e && Number.isFinite(FROM[e.c]) && geo.walkable(at[0], at[1]), `行き先 ${go} (${at}) に歩いて着けない`);
}

const checks = [];
const add = (name, run) => checks.push({name, run: async (env) => (await run(env), true)});

add("W-1 どの料理も、受け取る手順が食べられる通りを言い、買って受け取ると、図鑑に名前と絵が出て、店・通りの名前と、歩いて着ける行き先が引ける。受け取った知らせも通りの名前を言う", (env) => {
  for (const {d} of env.shelf.dishTable4()) {
    const c = ctx(`uidWHERE-${d.id}`);
    const s0 = rich(env, c.uid);
    const s = take(env, s0, d.id, c);
    const v = viewOf(env, s, c);
    const it = find(v, `o:${d.id}`);
    need(it && it.own && it.name === d.name && it.art?.photo && it.at === null, `${d.id}: 図鑑で影絵のまま（${JSON.stringify(it ?? null)}）`);
    const n = W.nextOf4(`o:${d.id}`, v);
    need(n, `${d.id}: どこで食べられるかを引けない`);
    const st = env.go.streetOf(d);
    const name = st.name;
    need(n.at === name && n.line.includes(name) && n.line.includes(d.shop), `${d.id}: 店か通りの名前が無い（${n.line}）`);
    need(D.eatOf4(n.go)?.street === st.id, `${d.id}: 行き先 ${n.go} が ${st.id} の通りでない`);
    reach(n.go);
    /* 受け取る手順の字が、食べられる通りの名前を言う（10の料理で、よその通りなのに「料理通り」と言っていた。
       スフラキは章が渡し、次の手順が「料理通りの店へ行く」） */
    const act = S.STEPS[`reward:dish:${d.id}`]?.act;
    const says = act?.includes(name) || (st.id === "s1" && act?.includes(D.PLACES4.diner.name));
    need(says, `${d.id}: 受け取る手順が ${name} を言わない（${act}）`);
    const got = W.gotLines4([], [`dish:${d.id}`], v);
    need(got.length === 1 && got[0].line.includes(name), `${d.id}: 受け取った知らせが通りを言わない（${got.map((g) => g.line)}）`);
  }
});

add("W-2 どの料理も、受け取ったあとに行けば食べられる（ほかの料理を全部食べたことがある人でも、空いた席に出て、押すとその料理で始まる）", (env) => {
  for (const {d} of env.shelf.dishTable4()) for (let i = 0; i < 12; i++) {
    const c = ctx(`uidSEAT${i}-${d.id}`);
    let s = ownAll(rich(env, c.uid), T0 - 1000);
    for (const x of env.q.QUIZ_DISHES4) if (x.id !== d.id) s.dex = {...s.dex, [`o:${x.id}`]: T0 - 500};
    delete s.dex?.[`o:${d.id}`];
    s.story.done[`dish:${d.id}`] = T0;
    const v = viewOf(env, s, c);
    const st = v.gourmet.streets.find((x) => x.id === env.go.streetOf(d).id);
    const seat = st.seats.find((x) => x.free && x.dish?.id === d.id);
    need(seat, `${d.id}: 空いた席に出ていない（${st.seats.map((x) => x.dish?.id)}）`);
    need(W.nextOf4(`o:${d.id}`, v).line.includes("いま食べられます"), `${d.id}: いま食べられると言わない`);
    if (i) continue;
    s = act(env, s, {type: "gourmet.enter", street: st.id, seat: seat.seat, dish: d.id}, c);
    need(env.go.gourmetView(s, ISL, c.uid, c.now).play?.dish.id === d.id, `${d.id}: 入ったら別の料理だった`);
  }
});

add("W-3 席が全部準備中なら、次に空く時刻を言い、その時刻に席へ出る。まだの料理が席より多ければ、受け取った新しい順に出る", (env) => {
  const n = env.go.seatCount();
  for (const st of env.go.STREETS4) {
    const mine = env.shelf.dishTable4().filter((x) => x.street === st.id).map((x) => x.d.id);
    const c = ctx(`uidWAIT-${st.id}`);
    const s = rich(env, c.uid);
    s.story = {...s.story, done: Object.fromEntries(mine.map((id, i) => [`dish:${id}`, T0 - 1000 * i]))};
    s.local = {[ISL]: {seats: {[st.id]: Array.from({length: n}, (_, i) => T0 - 60_000 * (i + 1))}}};
    const v = viewOf(env, s, c);
    const own = v.gourmet.dishes.find((x) => x.id === mine[0]);
    need(own && own.seat === null && own.backAt === T0 - 60_000 * n + env.go.seatMs(), `${st.id}: 空く時刻が違う（${JSON.stringify(own)}）`);
    need(/に席が空きます/.test(W.nextOf4(`o:${mine[0]}`, v).line), `${st.id}: 空く時刻を言わない`);
    const later = viewOf(env, s, ctx(c.uid, T0 + env.go.seatMs()));
    const out = later.gourmet.streets.find((x) => x.id === st.id).seats.map((x) => x.dish?.id).sort();
    need(JSON.stringify(out) === JSON.stringify(mine.slice(0, n).sort()), `${st.id}: 新しく受け取った順に出ない（${out}）`);
  }
});

add("W-4 旅の行き先も、受け取ると図鑑に名前が出る。レシピ・行き先・名所・ペットの次に使う所は、島で歩いて着ける", (env) => {
  const c = ctx("uidOTHERS");
  const none = viewOf(env, rich(env, c.uid), c);
  const s = ownAll(rich(env, c.uid), T0);
  const v = viewOf(env, s, c);
  for (const [head, kind, ids] of [
    ["t", "trip", env.c4.CITIES4.map((x) => x.id)],
  ]) {
    for (const id of ids) {
      const it = find(v, `${head}:${id}`);
      need(it?.own && it.name, `${kind}:${id}: 図鑑で影絵のまま`);
    }
    need(ids.some((id) => !find(none, `${head}:${id}`)), `${kind}: 持っていない品まで図鑑に出ている`);
  }
  need(v.book.total.got === none.book.total.got, "まだ使っていない品が、図鑑の「n」に数えられた");
  for (const key of ["d:x", "t:x", "l:x", "p:x"]) reach(W.nextOf4(key, v).go);
});

const breaks = {
  "w-seat": {why: "空いた席の料理を、まだ食べていないものからでなく重みだけで引く（直す前）",
    patches: B("game/v4/gourmet", "const news = pool.filter((x) => x.d.id === next);", "const news = [];"), red: ["W-2", "W-3"]},
  "w-order": {why: "まだ食べていない料理を、受け取った順でなく重みで引く（直す前。席より多いと、いちばん新しい料理が出ないことがある）",
    patches: B("game/v4/gourmet", "const news = pool.filter((x) => x.d.id === next);",
      "const news = pool.filter((x) => fresh === null || fresh === void 0 ? void 0 : fresh.has(x.d.id));"), red: ["W-3"]},
  "w-book": {why: "受け取って食べていない料理を、図鑑で影絵にする（直す前）",
    patches: B("game/v4/bookview", "(0, items_1.storyId4)(\"dish\", id)", "\"none:\" + id"), red: ["W-1"]},
  "w-trip": {why: "行けるようになった都市を、図鑑で影絵にする（直す前）",
    patches: B("game/v4/bookview", "(0, travel_1.cityOwned4)(s, id)", "false"), red: ["W-4"]},
};
for (const b of Object.values(breaks)) b.red = b.red.map((h) => checks.find((c) => c.name.startsWith(h)).name);

await runAll({title: "手に入れた品が、どこで使えるか分かって、行けば使えるか", checks, breaks, envOf, mustPass: 3});
