/**
 * **`POST /island-api/flow`（島に着いた・YouTube へ出たを数える口）が、人を残さず、正しく1回だけ数えるか。**
 *
 *     node functions/selftest/flow_selftest.mjs
 *
 * 0=通った / 1=抜けたものがある / 2=確かめられなかった。決まりは決定の記録 0125、口の表は `docs/island-api.md` 17章。
 * 本物のルータ（`lib/islandApi.js`）を、偽の Firestore・偽の索引・止めた時計で動かす。**本番には1バイトも触らない。**
 *
 * | 足 | 見るもの |
 * | --- | --- |
 * | pass | 着いた・出たが 200 で数えられ、日の書類が決めた形ちょうどになる（ここが外れたら 2） |
 * | once | 同じ端末・同じ出来事・同じ来かた・同じ日の2回目は数えない（面が違っても）。別の端末・別の来かたは数える |
 * | plant | 参照元の URL・検索語・名前・メール・uid を載せて送っても、置き場のどこにも無い |
 * | mark | 1日1回の印に、着いた面の道も端末IDの字も入らない（端末ごとの「見た面」の記録にしない・票や付箋の端末IDと目で突き合わせられない） |
 * | page | 索引に無い道・問い合わせの字の付いた道は 400、書き込み0 |
 * | kind | 表に無い出来事・来かた・形の違う端末ID（メール・`/` 入り）は 400、書き込み0 |
 * | day | 着いた日は、きょうかきのう（日本時間）だけ。ほかは 400、書き込み0 |
 * | test | 試しの端末は、着いたも出たも数えず、書き込み0（対照は同じ送りかたのふつうの端末） |
 * | order | 出たが先に届いても、着いたは1・出たは1（率が100%を超えない） |
 * | night | 日をまたいで出た人は、着いた日の書類に入る |
 * | daily | きのうも着いて出た人が、きょう「出た → 着いた」の順で届いても、きょうの着いた1・出た1になる（きのうの数は動かない） |
 * | unread | 索引が読めないあいだは 503・書き込み0。読めたら数える |
 * | fresh | 出したばかりの面は5分で数えられる。でたらめの道を投げ続けても、索引を読むのは5分に1回 |
 * | minute | 口ぜんぶの1分の枠で 429。あふれたことを1分に1回だけ記録に残す |
 * | flood | 同じ端末の重ね送り・でたらめの道の連打のあとでも、ほかの人は数えられる |
 * | table | 出来事と来かたの字の並びが、画面（`site/lib/flow.ts`）と同じ |
 * | rules | `firestore.rules` が `islandFlow` を名指しせず、最後の囲いの deny に落ちる |
 *
 * ## 対照
 *
 * 書き出した `lib/flow.js` の守りを1本ずつ外した写しで回し、**狙った足だけが赤くなる**ことを見る（`BREAKS`）。
 * 当たらない細工は 2。
 */

import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {arrayBody, codeOnly, stringsIn} from "../../tools/sprites/tsread.mjs";
import {newTestCid} from "../../tools/tip/test_device.mjs";

const FUNCTIONS = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(FUNCTIONS, "..");
const LIB = join(FUNCTIONS, "lib");

/** 確かめられない。**数字を1つも出さずに落ちる**（`docs/island-standards.md` §15） */
function nothing(why) {
  console.error(`確かめられません: ${why}`);
  process.exit(2);
}

/** 守りを外す写し。名前 → [探す字, 置き換える字, 赤くなるはずの足] */
const BREAKS = {
  noonce: ["if (ev === \"land\" ? landed : await seen(\"out\"))\n            return false;", "", ["once", "order", "daily"]],
  nopage: ["if (!known)\n        return no(400, \"bad page\");", "", ["page", "fresh", "flood"]],
  nokind: ["if (!(0, exports.isFlowSource)(from))", "if (false)", ["kind"]],
  nosplit: ["if ((0, steps_1.isTestCid)(cid))", "if (false)", ["test"]],
  noland: ["if (!landed) {\n            const m = mark(\"land\");", "if (!landed && ev === \"land\") {\n            const m = mark(\"land\");", ["order", "daily"]],
  /* 着いた日を読まず、届いた日に付ける */
  nonight: ["deps.db, cid, event, from, page, day, deps.now, deps.inc", "deps.db, cid, event, from, page, (0, streamEvents_1.jstDay)(deps.now), deps.now, deps.inc", ["night", "day"]],
  anyday: ["(day !== (0, streamEvents_1.jstDay)(deps.now) && day !== (0, streamEvents_1.jstDay)(deps.now - 86400000))", "false", ["day"]],
  loosecid: ["CID.test(cid)", "cid.length >= 8", ["kind"]],
  nominute: ["return allThisMinute <= exports.FLOW_PER_MIN_ALL;", "return true;", ["minute"]],
  quiet: ["firebase_functions_1.logger.warn(", "void (", ["minute"]],
  nodone: ["if (done.has(id))", "if (false)", ["flood"]],
  rawmark: ["return { kind, id: `${kind}_${day}_${hash}` };", "return { kind, id: `${kind}_${day}_${cid}` };", ["mark"]],
  noretry: ["const PAGES_RETRY_MS = 5 * 60 * 1000;", "const PAGES_RETRY_MS = -1;", ["fresh"]],
  pathmark: ["const { kind, id } = markOf(e, from, day, cid);", "const { kind, id } = markOf(e, `${from}-${page.slice(1).replace(/\\//g, \"-\")}`, day, cid);", ["mark", "once"]],
  bodyrow: ["const add = { day, updatedAt: now };", "const add = { day, updatedAt: now, ...globalThis.__flowBody };", ["pass", "plant"]],
};

/* ---------------- 偽の置き場・索引・時計 ---------------- */

const STORE = new Map();
let writes = 0;
let warns = 0;
/** 入れ子も足し合わせる merge（Firestore の `set(…, {merge: true})` と同じ） */
function merged(cur, data) {
  const out = {...(cur ?? {})};
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && "__inc" in v) out[k] = (Number(out[k]) || 0) + v.__inc;
    else if (v && typeof v === "object") out[k] = merged(out[k], v);
    else out[k] = v;
  }
  return out;
}
const refOf = (col, id) => ({_key: `${col}/${id}`, get: async () => snap(`${col}/${id}`)});
const snap = (key) => ({exists: STORE.has(key), data: () => STORE.get(key)});
const DB = {
  collection: (c) => ({doc: (id) => refOf(c, id)}),
  runTransaction: async (fn) => {
    let wrote = false;
    return fn({
      get: async (ref) => {
        /* 本物の取引は、書いたあとに読むと投げる */
        if (wrote) throw new Error("reads after writes");
        return snap(ref._key);
      },
      set: (ref, data, opts) => {
        wrote = true;
        writes += 1;
        STORE.set(ref._key, merged(opts?.merge ? STORE.get(ref._key) : null, data));
      },
    });
  },
};
const admin = {
  apps: [],
  initializeApp: () => admin.apps.push({}),
  firestore: Object.assign(() => DB, {
    FieldValue: {increment: (n) => ({__inc: n}), delete: () => null, serverTimestamp: () => 0},
    FieldPath: {documentId: () => "__name__"},
  }),
  storage: () => ({bucket: () => ({})}),
  auth: () => ({verifyIdToken: async () => {
    throw new Error("bad token");
  }}),
};

const SITEMAP = "https://ayato-arigato.com/sitemap.xml";
const world = {pages: [], down: false, reads: 0, now: 0};
globalThis.fetch = async (url) => {
  if (String(url) !== SITEMAP) nothing(`知らない先へ出ようとした: ${url}`);
  world.reads += 1;
  if (world.down) return {ok: false, status: 500, text: async () => ""};
  const xml = world.pages.map((p) => `<url><loc>https://ayato-arigato.com${p}</loc><image:image><image:loc>https://ayato-arigato.com/x.webp</image:loc></image:image></url>`).join("");
  return {ok: true, status: 200, text: async () => `<?xml version="1.0"?><urlset>${xml}</urlset>`};
};
Date.now = () => world.now;

console.log("# tsc を回して、いまの src から読み込む");
execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});

const nodeRequire = createRequire(import.meta.url);
/** ルータを1つ組み立てる。`brk` があれば `flow` だけ守りを外した写しにする */
function router(brk) {
  const done = new Map();
  const load = (name) => {
    if (done.has(name)) return done.get(name).exports;
    const file = join(LIB, `${name}.js`);
    let src = readFileSync(file, "utf8");
    if (brk && name === "flow") {
      const [from, to] = BREAKS[brk];
      if (src.split(from).length !== 2) nothing(`対照 ${brk} の細工が lib/flow.js に1か所だけ当たらない`);
      src = src.replace(from, () => to);
    }
    const mod = {exports: {}};
    done.set(name, mod);
    const req = (id) => {
      if (id === "firebase-admin") return admin;
      if (id === "firebase-functions") return {logger: {warn: () => (warns += 1), info() {}, error() {}}};
      if (id.startsWith("./")) return load(join(dirname(name), id));
      if (id.startsWith("../")) return load(join(dirname(name), id));
      return nodeRequire(id);
    };
    new Function("require", "exports", "module", "__filename", "__dirname", src)(req, mod.exports, mod, file, dirname(file));
    return mod.exports;
  };
  const api = load("islandApi").islandApi;
  if (typeof api !== "function") nothing("lib/islandApi.js から islandApi を取り出せなかった");
  const flow = load("flow");
  const post = (body) => new Promise((ok) => {
    globalThis.__flowBody = body;
    let code = 200;
    const end = (o) => ok({code, body: o ?? null});
    const res = {on: () => res, set: () => res, setHeader: () => res, getHeader: () => undefined,
      status: (c) => ((code = c), res), json: end, send: end, end};
    api({method: "POST", path: "/island-api/flow", query: {}, headers: {}, body}, res);
  });
  return {post, flow};
}

/* ---------------- 足 ---------------- */

const T0 = Date.UTC(2026, 11, 24, 3, 0, 0); // JST 12:00
const DAY = "2026-12-24";
const SOFIA = "/travel/bulgaria/sofia";
const KIMCHI = "/kitchen/kimchi";
let seq = 0;
const cid = () => `22222222-2222-4333-8444-${String(++seq).padStart(12, "0")}`;
const flowDoc = (day = DAY) => STORE.get(`islandFlow/${day}`);
const sum = (o) => Object.values(o ?? {}).reduce((a, v) => a + (typeof v === "number" ? v : sum(v)), 0);
const PLANT = {referrer: "https://www.google.com/search?q=PLANT-kensaku", q: "PLANT-kensaku", host: "PLANT.example", by: "PLANT-namae",
  email: "plant@example.com", uid: "uid-plant", token: "eyJplant"};

async function legs(brk) {
  const {post, flow} = router(brk);
  const red = new Map();
  const leg = (name, good, why = "") => {
    /* 1つの足で何度も見る。**先に通っても、あとの外れを落とさない** */
    if (!good) red.set(name, red.get(name) ?? why);
    else if (!red.has(name)) red.set(name, null);
  };
  const reset = () => {
    STORE.clear();
    flow.resetFlowForTest();
    writes = 0;
    warns = 0;
    Object.assign(world, {pages: ["", "/travel", SOFIA, KIMCHI], down: false, reads: 0, now: T0});
  };
  /* 日を言わなければ、いま着いた人 */
  const jst = (ms = world.now) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
  const land = (c, page = SOFIA, from = "search", more = {}) => post({event: "land", from, page, day: jst(), cid: c, ...more});
  const out = (c, page = SOFIA, from = "search", more = {}) => post({event: "out", from, page, day: jst(), cid: c, ...more});
  const refused = async (name, run, code) => {
    const w = writes;
    const r = await run();
    leg(name, r.code === code && writes === w, `返り ${r.code} ${JSON.stringify(r.body)}・書き込み ${writes - w}`);
  };

  reset();
  const a = cid();
  let r = [await land(a), await out(a), await land(cid(), "/", "none")];
  leg("pass", r.every((x) => x.code === 200 && x.body?.counted === true) && JSON.stringify(flowDoc()) === JSON.stringify(
    {day: DAY, updatedAt: T0, land: {search: {[SOFIA]: 1}, none: {"/": 1}}, out: {search: {[SOFIA]: 1}}}), `${JSON.stringify(r)} ${JSON.stringify(flowDoc())}`);

  /* 毎回、別の実例に当たる。手元の覚えが無くても、置き場の印が止める */
  r = [];
  for (const run of [() => land(a), () => land(a, KIMCHI), () => out(a), () => land(a, KIMCHI, "ai"), () => land(cid())]) {
    flow.resetFlowForTest();
    r.push(await run());
  }
  leg("once", r.map((x) => x.body?.counted).join() === "false,false,false,true,true" && flowDoc().land.search[SOFIA] === 2 &&
    !flowDoc().land.search[KIMCHI] && flowDoc().land.ai[KIMCHI] === 1, `${JSON.stringify(r)} ${JSON.stringify(flowDoc())}`);

  reset();
  const b = cid();
  await land(b, SOFIA, "search", PLANT);
  await out(b, SOFIA, "search", PLANT);
  const all = JSON.stringify([...STORE]);
  leg("plant", writes > 0 && !/PLANT|plant@|uid-plant|eyJplant/.test(all), all);
  const marks = [...STORE].filter(([k]) => k.startsWith("islandRate/"));
  leg("mark", marks.length === 2 && marks.every(([k, v]) => !/sofia|travel/.test(k + JSON.stringify(v)) && !(k + JSON.stringify(v)).includes(b) &&
    Object.keys(v).sort().join() === "day,kind,n,updatedAt"), JSON.stringify(marks));

  reset();
  for (const p of ["/nai", `${SOFIA}?q=PLANT`, `${SOFIA}#x`, "https://example.com/", "/" + "a".repeat(300), "", null, {a: 1}, "/x.webp"]) {
    await refused("page", () => land(cid(), p), 400);
  }
  leg("page", (await land(cid(), `${SOFIA}/`)).body?.counted === true && flowDoc().land.search[SOFIA] === 1, "末尾の斜線を同じ面に束ねない");

  for (const x of [{event: "PLANT"}, {event: undefined}, {from: "google.com"}, {from: undefined}, {from: "constructor"}, {cid: "x"}, {cid: undefined},
    {cid: "someone@example.com"}, {cid: "aaaaaaa/bb/cccc"}, {cid: "aaaaaaa/bbbb"}, {cid: `${cid()}x`}]) {
    await refused("kind", () => post({event: "land", from: "search", page: SOFIA, day: DAY, cid: cid(), ...x}), 400);
  }
  for (const day of ["2026-12-22", "2026-12-25", "PLANT", "", undefined, 20261224]) {
    await refused("day", () => land(cid(), SOFIA, "search", {day}), 400);
  }
  leg("day", (await land(cid(), SOFIA, "search", {day: "2026-12-23"})).body?.counted === true && sum(flowDoc("2026-12-23")?.land) === 1, "きのうの日で送った分を数えない");

  reset();
  const t = newTestCid();
  r = [await land(t), await out(t)];
  leg("test", r.every((x) => x.code === 200 && x.body?.counted === false) && writes === 0 && !STORE.size, `${JSON.stringify(r)} 書き込み ${writes}`);
  leg("test", (await land(cid())).body?.counted === true, "対照のふつうの端末が数えられない");

  reset();
  const c = cid();
  r = [await out(c)];
  flow.resetFlowForTest();
  r.push(await land(c));
  leg("order", r.map((x) => x.body?.counted).join() === "true,false" && sum(flowDoc().land) === 1 && sum(flowDoc().out) === 1, JSON.stringify(flowDoc()));

  reset();
  const d = cid();
  world.now = Date.UTC(2026, 11, 24, 14, 50); // JST 23:50
  await land(d);
  world.now = Date.UTC(2026, 11, 24, 15, 10); // JST 翌 00:10
  r = [await out(d, SOFIA, "search", {day: DAY}), await out(d, SOFIA, "search", {day: DAY})];
  leg("night", r.map((x) => x.body?.counted).join() === "true,false" && sum(flowDoc()?.out) === 1 && !flowDoc("2026-12-25"),
    `${JSON.stringify(r)} ${JSON.stringify([...STORE].filter(([k]) => k.startsWith("islandFlow")))}`);

  reset();
  const e = cid();
  await land(e);
  await out(e);
  const before = JSON.stringify(flowDoc());
  world.now += 24 * 3600000;
  r = [await out(e, KIMCHI)];
  flow.resetFlowForTest();
  r.push(await land(e, KIMCHI));
  leg("daily", r.map((x) => x.body?.counted).join() === "true,false" && JSON.stringify(flowDoc()) === before &&
    JSON.stringify([flowDoc("2026-12-25")?.land, flowDoc("2026-12-25")?.out]) === JSON.stringify([{search: {[KIMCHI]: 1}}, {search: {[KIMCHI]: 1}}]),
    `${JSON.stringify(r)} ${JSON.stringify([...STORE].filter(([k]) => k.startsWith("islandFlow")))}`);

  reset();
  world.down = true;
  await refused("unread", () => land(cid()), 503);
  world.down = false;
  world.now += 6 * 60000;
  leg("unread", (await land(cid())).code === 200, "読めるようになっても数えない");
  world.down = true;
  world.now += 2 * 3600000;
  leg("unread", (await land(cid())).code === 200, "1度読めた一覧を、読めなかった回に捨てた");

  reset();
  await land(cid());
  for (let i = 0; i < 20; i += 1) await land(cid(), `/nai-${i}`);
  leg("fresh", world.reads === 1, `でたらめの道20本で、索引を ${world.reads}回 読んだ`);
  world.pages.push("/travel/new");
  leg("fresh", (await land(cid(), "/travel/new")).code === 400, "索引を読み直す前に、知らない面を数えた");
  world.now += 6 * 60000;
  leg("fresh", (await land(cid(), "/travel/new")).code === 200 && world.reads === 2, `出したばかりの面が数えられない（索引 ${world.reads}回）`);

  reset();
  const codes = [];
  for (let i = 0; i <= flow.FLOW_PER_MIN_ALL; i += 1) codes.push((await land(cid())).code);
  const last = codes.pop();
  leg("minute", last === 429 && codes.every((x) => x === 200), `最後 ${last}`);
  await land(cid());
  leg("minute", warns === 1, `枠を超えた記録が ${warns}本`);
  world.now += 60000;
  leg("minute", (await land(cid())).code === 200, "次の1分に戻らない");

  reset();
  const g = cid();
  await land(cid());
  /* 同じ瞬間に重ねて送る分も入れる */
  await Promise.all(Array.from({length: flow.FLOW_PER_MIN_ALL}, () => land(g)));
  for (let i = 0; i < flow.FLOW_PER_MIN_ALL; i += 1) await land(cid(), "/nai");
  const other = await land(cid());
  leg("flood", other.body?.counted === true && sum(flowDoc().land) === 3, `ほかの人の返り ${JSON.stringify(other)}・着いた ${sum(flowDoc()?.land)}`);

  return red;
}

let bad = 0;
const say = (name, why) => {
  console.log(`  ${why === null ? "ok  " : "NG  "} ${name}${why === null ? "" : ` — ${why}`}`);
  if (why !== null) bad += 1;
};
const base = await legs("");
if (base.get("pass") !== null) nothing(`通るはずのものが通らない: ${base.get("pass")}`);
for (const [name, why] of base) say(name, why);

const read = (p) => readFileSync(join(REPO, p), "utf8");
for (const name of ["FLOW_EVENTS", "FLOW_SOURCES"]) {
  const [x, y] = ["functions/src/flow.ts", "site/lib/flow.ts"].map((f) => stringsIn(arrayBody(codeOnly(read(f)), name)).join());
  if (!x) nothing(`functions/src/flow.ts の ${name} が読めない`);
  say(`table ${name}`, x === y ? null : `${x} / ${y}`);
}
{
  const rules = read("firestore.rules");
  say("rules", !rules.includes("islandFlow") && /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/.test(rules) ? null : "islandFlow が開いている");
}

console.log("\n## 対照: 守りを1本ずつ外すと、狙った足だけが赤くなる");
for (const [name, [, , want]] of Object.entries(BREAKS)) {
  const got = [...await legs(name)].filter(([, why]) => why !== null).map(([k]) => k);
  say(`${name} → ${want.join("・")}`, got.sort().join() === [...want].sort().join() ? null : `赤 [${got.join("・")}]`);
}
console.log(bad ? `\n${bad}本 落ちた` : "\nぜんぶ通った");
process.exit(bad ? 1 : 0);
