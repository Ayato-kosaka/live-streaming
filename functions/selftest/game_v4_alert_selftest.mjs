/**
 * **Ver.4 の着せ替え（手に持つ品・連れて歩く子）が、キャラクターの札を通って投げ銭のアラートの名簿まで届くか。**
 * （仕様 `docs/island-game-v4-screens.md` VU-36・`docs/island-game-v4.md` V-A06-1・V-A02-4・V-C09-4）
 *
 *     node functions/selftest/game_v4_alert_selftest.mjs
 *     BREAK=al-nowire node functions/selftest/game_v4_alert_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 前は取り付け（`islandApi.ts`）が書類の道（`characterPath`）を渡しておらず、Ver.4 の口の写し（`syncCard4`）は
 * いつも `no-character` で止まっていた（調査 2026-12-14 の K2）。ここで見るのは、その道の端から端まで:
 *
 * - AL-1 取り付けが、Ver.4 の口に `wardrobe.ts` の `characterPath` を渡している（書き出した JS を読む）
 * - AL-2 `characterPath` は、結んだチャンネルで1人だけ当たる人の書類の道。持たない・結んでいない・2人当たる人は null（C-4）
 * - AL-3 本物の引き当てを差した Ver.4 の口で、持つ人の `wear.set` が札（`wearing.item`・`wearing.pet`）に写り、
 *   いまの版の `wearing.dish` と `outfit` は残る（R55）。名簿（`shapeFull`）の `wear4` に品と子が出て、`held` も残る。
 *   キャラクターを持たない人の `wear.set` は、キャラクターの書類に1字も書かない（V-A02-4）
 * - AL-3b 品の傾きと左右の反転（#1979）が札と名簿に写り、戻せば欄ごと消える
 * - AL-4 名簿は、崩れた写し（外の道の写真・`..`・知らない種類・崩れた子の id）を出さない。写した人（uid）と品の鍵は
 *   返さない。Ver.4 がまだ写していない書類は `wear4: null`（アラートはいまの料理を描く）
 * - AL-5 写しは本人のくらしの書類だけを読み、図鑑に載っていない品・迎えていない子は写さない（送られた値を使わない）
 *
 * - AL-7 買っただけの品を手に持っていて、手元から無くなったら、同じ取引で札からも外れる（V-A02-3・決定の記録 0141）
 * - AL-6 札への写しがしくじっても、着せ替えの答えは通る（書類には残っている）。同じ操作の番号を送り直すと、札が追いつく
 *
 * 本物の `lib/wardrobe.js`・`lib/islandCharacter.js`・`lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。
 * 本番にも資格情報にも触らない。足（確かめ）の名前の頭は AL。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが赤くなるかを見る
 * （`docs/island-standards.md` §15）。**どの足にも対照が1本以上ある。**
 */

import {readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {CHANNELS, UID, blind, build, caller, fixedCrypto, load, makeDb, runAll} from "./game_harness.mjs";

build();

const LIB = join(dirname(fileURLToPath(import.meta.url)), "..", "lib");
const STOCK = "game/v4/quiz.gen";

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
/** `a` のチャンネルのキャラクターの書類（偽の id）。`c` は結んでいるが持たない */
const CHAR_A = "islandCharacter/selftestalertaaaaaaaa";
/** 同じチャンネルを2人が名乗る書類（2人当たったら決めない） */
const TWIN = "UCselftestTWINTWINTWINTW";
/** いまの版の持つ料理（`wearing.dish`。R55 で残すもの） */
const DISH3 = {slug: "biryani", x: 0.72, y: 0.58, s: 0.32, at: "2026-12-01T00:00:00.000Z", by: "u"};

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}

/**
 * 細工を当てた一式を作る（置き場はいつもまっさら）。
 * @param {object} patches 細工（`{lib からの名前: [[外す字, 入れる字]]}`）。`islandApi` は字を読むだけ
 * @return {object} 一式
 */
function envOf(patches) {
  const f = makeDb();
  const holder = {db: f.db};
  const qg = load(STOCK, {holder});
  const only = (rel) => (patches[rel] ? {[rel]: patches[rel]} : {});
  const env = {
    f,
    holder,
    qg,
    h4: load("game/v4/http4", {holder, patches: {...only("game/v4/http4"), ...only("game/v4/serve"),
      ...only("game/v4/alert4"), ...only("game/v4/bookview")}, stubs: {[STOCK]: qg, crypto: fixedCrypto(7)}}),
    sv: load("game/v4/serve", {holder, patches: {...only("game/v4/serve"), ...only("game/v4/alert4"),
      ...only("game/v4/bookview")},
      stubs: {[STOCK]: qg}}),
    W: load("wardrobe", {holder, patches: {...only("wardrobe"), ...only("islandCharacter")}}),
    IC: load("islandCharacter", {holder, patches: only("islandCharacter")}),
    cat: load("game/v4/catalog", {holder}),
  };
  let api = readFileSync(join(LIB, "islandApi.js"), "utf8");
  for (const [from, to] of patches.islandApi ?? []) {
    if (!api.includes(from)) throw new Error(`細工が当たらない（islandApi）: ${from}`);
    api = api.split(from).join(to);
  }
  env.api = api;
  /* 書類: a は1人だけ当たる。2人が同じチャンネルを名乗る組も置く（引き当ての守りを見るため） */
  f.docs.set(CHAR_A, {v: {channelId: CHANNELS["Bearer a"], wearing: {outfit: "o1", dish: DISH3}}, ver: 0});
  f.docs.set("islandCharacter/selftesttwin1aaaaaaa", {v: {channelId: TWIN, wearing: {}}, ver: 0});
  f.docs.set("islandCharacter/selftesttwin2aaaaaaa", {v: {channelId: TWIN, wearing: {}}, ver: 0});
  return env;
}

/**
 * Ver.4 の口を、本物の引き当て（`wardrobe.ts` の `characterPath`・`walkPass`）を差して叩く道具。
 * 切り替えの目印を Ver.4 にして、本番の行き先で回す。くらしの書類は試しで作ってから本番の置き場へ写す。
 * @param {object} env 一式
 * @return {Promise<object>} `{call, life}`（`life(uid)` は本番のくらしの書類）
 */
async function live(env) {
  const gate = {open: false, testers: new Set([UID.t, UID.a, UID.c])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  const clock = {t: T0};
  const {call, deps} = caller(http, clock);
  deps.characterPath = env.W.characterPath;
  deps.walkPass = env.W.walkPass;
  /* 試しのくらしを作って、本番の置き場へ写す（品を図鑑に・子を迎えた形にする） */
  for (const tok of ["Bearer a", "Bearer c"]) {
    const r = await call("GET", "/game/v4/me", tok);
    need(r.status === 200 && r.body.ok, `試しのくらしが作れない（${tok} ${r.status} ${r.body?.why}）`);
  }
  env.f.docs.set("gameConfig/switch", {v: {mode: "v4"}, ver: 0});
  for (const u of [UID.a, UID.c]) {
    const d = env.f.docs.get(env.sv.pathOf("trial", u))?.v;
    need(d, "試しのくらしが無い");
    const v = structuredClone(d);
    v.dex = {...(v.dex ?? {}), "r:gear": T0, [`o:${env.qg.QUIZ_DISHES4[0].id}`]: T0};
    v.pets = [env.cat.PETS4[0]];
    /* 迎えた子は、ペットの趣味が開いているときだけ写る（V-C09-5 の改め。#1872） */
    v.hobbies = {...(v.hobbies ?? {}), pet: {at: T0, by: "level"}};
    env.f.docs.set(env.sv.pathOf("live", u), {v, ver: 0});
  }
  return {call, life: (u) => env.f.docs.get(env.sv.pathOf("live", u))?.v};
}

let opN = 0;
const wear = (item, pet, extra = {}) => ({op: `op-al-${++opN}`, type: "wear.set", item, pet, ...extra});
/** キャラクターの書類への書き込みの数 */
const charWrites = (f) => f.stats.writes.filter((p) => p.startsWith("islandCharacter/")).length;

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

add("AL-1 取り付け（`islandApi.ts`）が、Ver.4 の口に `wardrobe.ts` の `characterPath` を渡している（渡さないと札に1回も写らない。K2）", async (env) => {
  const at = env.api.indexOf("game.handleGame(");
  need(at >= 0, "取り付けが見つからない");
  const call = env.api.slice(at, env.api.indexOf("})", at) + 2);
  need(/characterPath:\s*wardrobe_1\.characterPath/.test(call), "Ver.4 の口に書類の道（characterPath）を渡していない");
  need(/walkPass:\s*wardrobe_1\.walkPass/.test(call), "通行証（walkPass）を渡していない（読みの対照）");
  return true;
});

add("AL-2 `characterPath` は、結んだチャンネルで1人だけ当たる人の書類の道だけを返す。持たない・結んでいない・2人当たる人は null（C-4）", async (env) => {
  const got = await Promise.all([CHANNELS["Bearer a"], CHANNELS["Bearer c"], undefined, TWIN].map((c) => env.W.characterPath(c)));
  need(got[0] === CHAR_A, `持つ人の道が違う: ${got[0]}`);
  need(got[1] === null && got[2] === null && got[3] === null, `持たない・結んでいない・2人当たる人に道を返した: ${JSON.stringify(got.slice(1))}`);
  return true;
});

add("AL-3 本物の引き当てで、持つ人の `wear.set` が札に写る（品は口が決めた絵・子は迎えた子）。`wearing.dish` と `outfit` は残り、名簿の `wear4` に品と子・`held` にいまの料理が出る。持たない人はキャラクターの書類に書かない", async (env) => {
  const {call} = await live(env);
  const pet = env.cat.PETS4[0];
  const r = await call("POST", "/game/v4/act", "Bearer a", wear("r:gear", pet, {x: 0.3, y: 0.6, s: 0.3}));
  need(r.status === 200 && r.body.ok && r.body.me?.card === true, `持つ人の着せ替えが通らない（${r.status} ${r.body?.why} ${r.body?.me?.card}）`);
  const w = env.f.docs.get(CHAR_A).v.wearing;
  need(w.item?.key === "r:gear" && w.item?.hold?.kind === "rare" && w.item?.hold?.art === "rare-gear",
    `品が札に写らない: ${JSON.stringify(w.item)}`);
  need(w.item.x === 0.3 && w.item.y === 0.6 && w.item.s === 0.3 && w.pet === pet, `位置か子が違う: ${JSON.stringify(w)}`);
  need(JSON.stringify(w.dish) === JSON.stringify(DISH3) && w.outfit === "o1", `いまの版の料理か全身の絵を書き換えた: ${JSON.stringify(w)}`);
  const out = env.IC.shapeFull("selftestalertaaaaaaaa", env.f.docs.get(CHAR_A).v);
  need(JSON.stringify(out.wear4) === JSON.stringify({item: {hold: {kind: "rare", art: "rare-gear"}, x: 0.3, y: 0.6, s: 0.3}, pet}),
    `名簿の wear4 が違う: ${JSON.stringify(out.wear4)}`);
  need(out.held?.dish === "biryani", `名簿の held（いまの版の料理）が消えた: ${JSON.stringify(out.held)}`);
  /* 写真の品（外食）も、口が自分の表から決めた道で写る */
  const o = `o:${env.qg.QUIZ_DISHES4[0].id}`;
  const p = await call("POST", "/game/v4/act", "Bearer a", wear(o, null));
  need(p.status === 200 && p.body.ok, `写真の品が付けられない（${p.status} ${p.body?.why}）`);
  const out2 = env.IC.shapeFull("selftestalertaaaaaaaa", env.f.docs.get(CHAR_A).v);
  need(out2.wear4?.item?.hold?.kind === "media" && out2.wear4.item.hold.photo === env.qg.QUIZ_DISHES4[0].photo && out2.wear4.pet === null,
    `写真の品が名簿に出ない: ${JSON.stringify(out2.wear4)}`);
  const n = charWrites(env.f);
  const c = await call("POST", "/game/v4/act", "Bearer c", wear("r:gear", pet));
  need(c.status === 200 && c.body.ok && c.body.me?.card === false, `持たない人の着せ替えが通らない（${c.status} ${c.body?.why}）`);
  need(charWrites(env.f) === n, "キャラクターを持たない人の着せ替えで、キャラクターの書類に書いた");
  return true;
});

add("AL-3b 品の傾き `r` と左右の反転 `f`（#1979）が、書類・画面の答え・札・名簿に写る。送らなければいまのまま、0度・返さないに戻せば欄ごと消える（前からの形と同じ）。幅の外・字は断る", async (env) => {
  const {call} = await live(env);
  const post = async (extra) => {
    const r = await call("POST", "/game/v4/act", "Bearer a", wear("r:gear", null, extra));
    const w = env.f.docs.get(CHAR_A).v.wearing?.item ?? {};
    const out = env.IC.shapeFull("selftestalertaaaaaaaa", env.f.docs.get(CHAR_A).v).wear4?.item ?? {};
    return {ok: r.status === 200 && r.body.ok, w, out, body: r.body};
  };
  const a = await post({x: 0.3, y: 0.6, s: 0.3});
  need(a.ok && !("r" in a.w) && !("f" in a.w) && !("r" in a.out) && !("f" in a.out), `向きを送っていないのに欄がある: ${JSON.stringify(a)}`);
  const b = await post({r: -45, f: true});
  need(b.ok && b.w.r === -45 && b.w.f === true && b.out.r === -45 && b.out.f === true && b.w.x === 0.3, `向きが写らない: ${JSON.stringify(b)}`);
  const c = await post({x: 0.4});
  need(c.ok && c.out.r === -45 && c.out.f === true && c.out.x === 0.4, `送らない向きが変わった: ${JSON.stringify(c)}`);
  for (const bad of [{r: 181}, {r: -181}, {r: "45"}, {r: null}, {f: 1}, {f: "true"}]) {
    const d = await post(bad);
    need(!d.ok && d.w.r === -45, `形の違う向きを受けた: ${JSON.stringify(bad)}`);
  }
  const e = await post({r: 0, f: false});
  need(e.ok, `戻せない: ${JSON.stringify(e.body)}`);
  need(!("r" in e.w) && !("f" in e.w), `戻したのに欄が残る: ${JSON.stringify(e.w)}`);
  return true;
});

add("AL-4 名簿は崩れた写しを出さない（外の道・`//`・`..` の写真・知らない種類・崩れた絵の鍵や子の id）。写した人と品の鍵は返さない。Ver.4 がまだ写していない書類は `wear4: null`", async (env) => {
  const shape = (wearing) => env.IC.shapeFull("selftestalertaaaaaaaa", {channelId: "x", wearing});
  const pos = {x: 0.5, y: 0.5, s: 0.3, at: "2026-12-01T00:00:00.000Z", by: "uid-secret", key: "o:secret-key"};
  const good = shape({item: {...pos, hold: {kind: "media", photo: "/guide/a/b-400.webp", v: "vid", date: "2026-10-01", card: false, mark: "camera"}}, pet: "kuro"});
  need(JSON.stringify(good.wear4) === JSON.stringify({item: {hold: {kind: "media", photo: "/guide/a/b-400.webp"}, x: 0.5, y: 0.5, s: 0.3}, pet: "kuro"}),
    `ふつうの写しが名簿に出ない: ${JSON.stringify(good.wear4)}`);
  need(!/uid-secret|secret-key/.test(JSON.stringify(good)), "写した人か品の鍵を名簿に返した");
  for (const hold of [
    {kind: "media", photo: "https://evil.example/x.webp"},
    {kind: "media", photo: "//evil.example/x.webp"},
    {kind: "media", photo: "/guide/../../x.webp"},
    {kind: "media", photo: "/guide/x.webp?k=1"},
    {kind: "rare", art: "../rare-gear"},
    {kind: "dish", recipe: "Biryani!"},
    {kind: "video", src: "/x.webp"},
  ]) {
    const bad = shape({item: {...pos, hold}, pet: "../kuro"});
    need(bad.wear4 && bad.wear4.item === null && bad.wear4.pet === null, `崩れた写しを名簿に出した: ${JSON.stringify(hold)} → ${JSON.stringify(bad.wear4)}`);
  }
  const old = shape({outfit: "o1", dish: DISH3});
  need(old.wear4 === null && old.held?.dish === "biryani", `Ver.4 がまだ写していない人の wear4 が null でない: ${JSON.stringify(old.wear4)}`);
  const off = shape({outfit: "o1", dish: DISH3, item: null, pet: null});
  need(JSON.stringify(off.wear4) === JSON.stringify({item: null, pet: null}), `Ver.4 で外した人が、写していない人と同じに見える: ${JSON.stringify(off.wear4)}`);
  return true;
});

add("AL-5 写し（`syncCard4`）は本人のくらしの書類だけを読み、図鑑にも手元にも無い品・迎えていない子は写さない", async (env) => {
  const {call, life} = await live(env);
  /* 先にふつうに付けて、札に品と子がある形にする（写さない側に倒れたのか、何も書かなかったのかを分ける） */
  const r0 = await call("POST", "/game/v4/act", "Bearer a", wear("r:gear", env.cat.PETS4[0]));
  need(r0.status === 200 && r0.body.ok && env.f.docs.get(CHAR_A).v.wearing.item?.key === "r:gear", "札に品が写らない（見本）");
  const v = life(UID.a);
  /* くらしの書類の着せ替えが、図鑑に無い品と迎えていない子を指している（画面からは付けられない形） */
  v.wear = {...v.wear, item: "r:dragon-shaver", pet: env.cat.PETS4[1]};
  env.f.docs.set(env.sv.pathOf("live", UID.a), {v, ver: 9});
  need(v.dex["r:dragon-shaver"] === undefined && !v.pets.includes(env.cat.PETS4[1]), "見本が崩れている");
  const r = await env.sv.syncCard4(env.f.db, {route: "live", uid: UID.a, now: T0, card: CHAR_A});
  need(r.ok, `写せない: ${JSON.stringify(r)}`);
  const w = env.f.docs.get(CHAR_A).v.wearing;
  need(w.item === null && w.pet === null, `図鑑に無い品か迎えていない子を写した: ${JSON.stringify({item: w.item, pet: w.pet})}`);
  return true;
});

add("AL-6 札への写しがしくじっても、着せ替えの答えは 200 で通り、くらしに残る（写せなかったことは答えに出さない）。同じ操作の番号を送り直すと札が追いつき、くらしは動かない", async (env) => {
  const {call, life} = await live(env);
  const pet = env.cat.PETS4[0];
  /* キャラクターの書類に触る取引だけが落ちる置き場にする（混み合い・置き場の一時の不調の形） */
  const doc = env.f.db.doc;
  let down = true;
  env.f.db.doc = (p) => {
    if (down && p === CHAR_A) throw new Error("ABORTED: selftest");
    return doc.call(env.f.db, p);
  };
  const body = wear("r:gear", pet);
  const r = await call("POST", "/game/v4/act", "Bearer a", body)
    .catch((e) => ({status: 500, body: {why: String(e?.message ?? e)}}));
  need(r.status === 200 && r.body.ok, `写しのしくじりで着せ替えが断られた（${r.status} ${r.body?.why}）`);
  need(!/cardFailed|ABORTED/.test(JSON.stringify(r.body)), "写しのしくじりの中身を答えに出した");
  need(life(UID.a).wear?.item === "r:gear", "着せ替えがくらしに残っていない");
  need(!env.f.docs.get(CHAR_A).v.wearing.item, "落ちたはずの写しが書かれた（見本が効いていない）");
  /* 送り直し: 書類はもう同じ番号を知っているので書かない。札だけが追いつく */
  down = false;
  const before = JSON.stringify(life(UID.a));
  const r2 = await call("POST", "/game/v4/act", "Bearer a", body);
  need(r2.status === 200 && r2.body.ok, `送り直しが通らない（${r2.status} ${r2.body?.why}）`);
  need(env.f.docs.get(CHAR_A).v.wearing.item?.key === "r:gear", "送り直しても札が追いつかない");
  need(JSON.stringify(life(UID.a)) === before, "送り直しでくらしが動いた");
  /* もう1度送っても、差が無いので札に書かない */
  const n = charWrites(env.f);
  await call("POST", "/game/v4/act", "Bearer a", body);
  need(charWrites(env.f) === n, "差が無いのに札へ書いた");
  return true;
});

add("AL-7 市場で買っただけの品を手に持っていて、最後の1つが手元から無くなると、同じ取引で札（アラート・島の住人）からも外れる。くらしと札のどちらかだけが変わることは無い。連れて歩く子と前の料理は残り、2つ在るうちの1つ・図鑑に載せた品を売っても外れず、変わらない札には書かない（V-A02-3・V-A06-1・決定の記録 0141）", async (env) => {
  const {call, life} = await live(env);
  const pet = env.cat.PETS4[0];
  const path = env.sv.pathOf("live", UID.a);
  const v = life(UID.a);
  v.rares = {...v.rares, boza: 2, gear: 1};
  v.bagAt = {...v.bagAt, "r:boza": T0 - 1000};
  env.f.docs.set(path, {v, ver: 9});
  const w = await call("POST", "/game/v4/act", "Bearer a", wear("r:boza", pet));
  const card = () => env.f.docs.get(CHAR_A).v.wearing;
  need(w.body.ok && card().item?.key === "r:boza" && card().pet, `買った品が札に写らない（${w.body.why}・${JSON.stringify(card())}）`);
  const sell = (key) => call("POST", "/game/v4/act", "Bearer a", {op: `op-al-${++opN}`, type: "shop.sell", key, n: 1});
  const n0 = charWrites(env.f);
  const r1 = await sell("r:boza");
  need(r1.body.ok && card().item?.key === "r:boza" && charWrites(env.f) === n0, "まだ1つ在るのに札が変わった・札に書いた");
  /* 札に書けないときは、くらしも変わらない（同じ取引） */
  const doc = env.f.db.doc;
  let down = true;
  env.f.db.doc = (p) => {
    if (down && p === CHAR_A) throw new Error("ABORTED: selftest");
    return doc.call(env.f.db, p);
  };
  const bad = await sell("r:boza").catch(() => ({status: 500, body: {}}));
  need(!bad.body.ok && life(UID.a).rares.boza === 1 && life(UID.a).wear.item === "r:boza" && card().item?.key === "r:boza",
    "札に書けないのに、くらしだけが変わった");
  down = false;
  const r2 = await sell("r:boza");
  need(r2.body.ok && life(UID.a).wear.item === null, `売っても、手に持ったまま（${r2.body.why}）`);
  need(card().item === null && card().pet && card().dish, `札から外れない・子か前の料理まで消えた（${JSON.stringify(card())}）`);
  /* 図鑑に載せた品は、売っても札に残る */
  await call("POST", "/game/v4/act", "Bearer a", wear("r:gear", pet));
  const n1 = charWrites(env.f);
  const r3 = await sell("r:gear");
  need(r3.body.ok && card().item?.key === "r:gear" && charWrites(env.f) === n1, "図鑑に載せた品が、売ったら札から外れた・札に書いた");
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "al-nowire": {why: "取り付けが Ver.4 の口に書類の道を渡さない（前の形。K2）",
    patches: B("islandApi", "characterPath: wardrobe_1.characterPath,", ""),
    red: ["AL-1"]},
  "al-twin": {why: "2人当たっても書類の道を返す",
    patches: B("wardrobe", "hit.docs.length !== 1", "hit.docs.length < 1"),
    red: ["AL-2"]},
  "al-nopath": {why: "書類の道を返さない（持つ人の札に写らない）",
    patches: B("wardrobe", "return id ? islandCharacter_1.CHARACTERS.doc(id).path : null;", "return null;"),
    red: ["AL-2", "AL-3", "AL-3b", "AL-5", "AL-6", "AL-7"]},
  "al-noturn": {why: "品の向き（傾き・左右の反転）を札に写さない（#1979）",
    patches: B("game/v4/alert4", "(0, bookview_1.turn4)(card)", "{}"),
    red: ["AL-3b"]},
  "al-dish": {why: "Ver.4 の写しで、いまの版の料理（wearing.dish）を消す",
    patches: B("game/v4/alert4", "\"wearing.pet\": card.pet, updatedAt", "\"wearing.pet\": card.pet, \"wearing.dish\": null, updatedAt"),
    red: ["AL-3", "AL-7"]},
  "al-photo": {why: "名簿が写真の道を確かめない（外の道を配信に出せる）",
    patches: B("islandCharacter", "PHOTO_PATH.test(h.photo) && !h.photo.split(\"/\").includes(\"..\")", "true"),
    red: ["AL-4"]},
  "al-always": {why: "Ver.4 がまだ写していない書類にも wear4 を返す（いまの版の料理がアラートから消える）",
    patches: B("islandCharacter", "if (!w || !(\"item\" in w || \"pet\" in w))", "if (!w)"),
    red: ["AL-4"]},
  "al-stay": {why: "手元から無くなって外れても、札に写さない（配信のアラートと島の住人だけ、持ったままになる）",
    patches: B("game/v4/serve", "heldOut4(raw, out.s, job) ?", "false ?"),
    red: ["AL-7"]},
  "al-dex": {why: "図鑑にも手元にも無い品も写す",
    patches: B("game/v4/alert4", "canWear4)(s, w.item)", "holdArt4)(w.item) !== null"),
    red: ["AL-5"]},
  "al-throw": {why: "写しのしくじりを、着せ替えの失敗として返す（前の形）",
    patches: B("game/v4/serve", "cardFailed = e instanceof Error ? e.message : \"?\";", "throw e;"),
    red: ["AL-6"]},
  "al-again": {why: "送り直しでは札に写さない（前の形。写しがしくじると、次に着せ替えるまで古いまま）",
    patches: B("game/v4/serve", "if (r.ok && ((_b = job.act)", "if (r.ok && r.wrote && ((_b = job.act)"),
    red: ["AL-6"]},
  "al-pet": {why: "迎えていない子も写す",
    patches: B("game/v4/bookview", "((_b = s.pets) !== null && _b !== void 0 ? _b : []).includes(id)", "true"),
    red: ["AL-5"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`AL-1` など）で書き、ここで確かめの名前に直す */
const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
for (const c of checks) {
  if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
}

await runAll({
  title: "Ver.4 の着せ替えを、キャラクターの札と投げ銭のアラートの名簿へ（VU-36）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
