/**
 * **`POST /island-api/tally`（どの入口が見えて押されたかを数える口）が、人の動きを残さず、正しく足すか。**
 *
 *     node functions/selftest/tally_selftest.mjs
 *
 * 0=通った / 1=抜けたものがある / 2=確かめられなかった。決まりは決定の記録 0143、口の表は `docs/island-api.md` 18章。
 * 本物のルータ（`lib/islandApi.js`）を、偽の Firestore・止めた時計で動かす。**本番には1バイトも触らない。**
 *
 * | 足 | 見るもの |
 * | --- | --- |
 * | pass | 項目の種類ぜんぶが数えられ、日の書類が決めた形ちょうどになる。2人目で足される（外れたら 2） |
 * | mark | 印に入るのは回数・種別・日・時刻だけ。**届けた項目も、端末IDの字も、どこにも残らない** |
 * | plant | 名前・メール・uid・URL を載せて送っても、置き場のどこにも無い |
 * | item | 表に無い字・欠けた字・余った字の項目は捨て、ほかは数える。全部が駄目なら 400・書き込み0 |
 * | shape | 端末ID・日・区分・項目の数が形の外なら 400・書き込み0 |
 * | test | 試しの端末は書き込み0（対照は同じ送りかたのふつうの端末） |
 * | perday | 1台が1日に届けられる回数で 429。ほかの端末は数えられる |
 * | minute | 口ぜんぶの1分の枠で 429。あふれたことを1分に1回だけ記録に残す |
 * | table | 4つの表と1回の数が、画面（`site/lib/tally.ts`）と同じ。ページの表に `site/app` の面が全部在る |
 * | rules | `firestore.rules` が `islandTally` を名指しせず、最後の囲いの deny に落ちる |
 *
 * 対照（`BREAKS`）は、守りを1本ずつ外した写しで、**狙った足だけが赤くなる**ことを見る。
 */

import {execFileSync} from "node:child_process";
import {readFileSync, readdirSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import {arrayBody, codeOnly, stringsIn} from "../../tools/sprites/tsread.mjs";
import {newTestCid} from "../../tools/tip/test_device.mjs";

const FUNCTIONS = join(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = join(FUNCTIONS, "..");
const LIB = join(FUNCTIONS, "lib");

function nothing(why) {
  console.error(`確かめられません: ${why}`);
  process.exit(2);
}

/** 守りを外す写し。名前 → [探す字, 置き換える字, 赤くなるはずの足] */
const BREAKS = {
  rawmark: ["doc(`tally_${day}_${hash}`)", "doc(`tally_${day}_${cid}`)", ["mark"]],
  history: ["{ n: n + 1, kind: \"tally\",", "{ items, n: n + 1, kind: \"tally\",", ["mark", "plant"]],
  bodyrow: ["updatedAt: deps.now }, add)", "updatedAt: deps.now, by: body.by }, add)", ["plant"]],
  anyspot: ["has(exports.TALLY_SPOTS, a) && ", "", ["item"]],
  anydid: ["return has(exports.TALLY_DIDS, a) ? [kind, who, a] : null;", "return [kind, who, String(a)];", ["item", "plant"]],
  extra: ["if (rest.length)", "if (false)", ["item"]],
  anywho: ["if (!has(exports.TALLY_WHO, who))", "if (false)", ["shape"]],
  anyday: ["(day !== (0, streamEvents_1.jstDay)(deps.now) && day !== (0, streamEvents_1.jstDay)(deps.now - 86400000))", "false", ["shape"]],
  loosecid: ["CID.test(cid)", "cid.length >= 8", ["shape"]],
  long: [" || items.length > exports.TALLY_BATCH", "", ["shape"]],
  nosplit: ["if ((0, steps_1.isTestCid)(cid))", "if (false)", ["test"]],
  noquota: ["if (n >= exports.TALLY_PER_DAY)", "if (false)", ["perday"]],
  nominute: ["return allThisMinute <= exports.TALLY_PER_MIN_ALL;", "return true;", ["minute"]],
};

/* ---------------- 偽の置き場・時計 ---------------- */

const STORE = new Map();
let writes = 0;
let warns = 0;
let now = 0;
function merged(cur, data) {
  const out = {...(cur ?? {})};
  for (const [k, v] of Object.entries(data)) {
    if (v && typeof v === "object" && "__inc" in v) out[k] = (Number(out[k]) || 0) + v.__inc;
    else if (v && typeof v === "object" && !Array.isArray(v)) out[k] = merged(out[k], v);
    else if (v !== undefined) out[k] = v;
  }
  return out;
}
const snap = (key) => ({exists: STORE.has(key), data: () => STORE.get(key)});
const DB = {
  collection: (c) => ({doc: (id) => ({_key: `${c}/${id}`, get: async () => snap(`${c}/${id}`)})}),
  runTransaction: async (fn) => {
    let wrote = false;
    return fn({
      get: async (ref) => {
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
globalThis.fetch = async (url) => nothing(`外へ出ようとした: ${url}`);
Date.now = () => now;

console.log("# tsc を回して、いまの src から読み込む");
execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});

const nodeRequire = createRequire(import.meta.url);
function router(brk) {
  const done = new Map();
  const load = (name) => {
    if (done.has(name)) return done.get(name).exports;
    const file = join(LIB, `${name}.js`);
    let src = readFileSync(file, "utf8");
    if (brk && name === "tally") {
      const [from, to] = BREAKS[brk];
      if (src.split(from).length !== 2) nothing(`対照 ${brk} の細工が lib/tally.js に1か所だけ当たらない`);
      src = src.replace(from, () => to);
    }
    const mod = {exports: {}};
    done.set(name, mod);
    const req = (id) => {
      if (id === "firebase-admin") return admin;
      if (id === "firebase-functions") return {logger: {warn: () => (warns += 1), info() {}, error() {}}};
      if (id.startsWith("./") || id.startsWith("../")) return load(join(dirname(name), id));
      return nodeRequire(id);
    };
    new Function("require", "exports", "module", "__filename", "__dirname", src)(req, mod.exports, mod, file, dirname(file));
    return mod.exports;
  };
  const api = load("islandApi").islandApi;
  if (typeof api !== "function") nothing("lib/islandApi.js から islandApi を取り出せなかった");
  const post = (body) => new Promise((ok) => {
    let code = 200;
    const end = (o) => ok({code, body: o ?? null});
    const res = {on: () => res, set: () => res, setHeader: () => res, getHeader: () => undefined,
      status: (c) => ((code = c), res), json: end, send: end, end};
    api({method: "POST", path: "/island-api/tally", query: {}, headers: {}, body}, res);
  });
  return {post, tally: load("tally")};
}

/* ---------------- 足 ---------------- */

const T0 = Date.UTC(2026, 11, 26, 3);
const DAY = "2026-12-26";
let seq = 0;
const cid = () => `22222222-2222-4333-8444-${String(++seq).padStart(12, "0")}`;
const doc = () => STORE.get(`islandTally/${DAY}`);
const ALL = ["see home-now yt", "tap home-now yt", "next yt", "did home_yt", "came search first"];

async function legs(brk) {
  const {post, tally} = router(brk);
  const red = new Map();
  const leg = (name, good, why = "") => {
    if (!good) red.set(name, red.get(name) ?? why);
    else if (!red.has(name)) red.set(name, null);
  };
  const reset = () => {
    STORE.clear();
    tally.resetTallyForTest();
    writes = warns = 0;
    now = T0;
  };
  const send = (more = {}) => post({day: DAY, cid: cid(), who: "search", items: ALL, ...more});

  reset();
  const r = [await send(), await send({items: [...ALL, ALL[0]]}), await send({who: "usual", items: ["did visit"]})];
  leg("pass", r.map((x) => `${x.code} ${x.body?.counted}`).join() === "200 5,200 5,200 1" && JSON.stringify(doc()) === JSON.stringify({
    day: DAY, updatedAt: T0,
    see: {search: {"home-now": {yt: 2}}}, tap: {search: {"home-now": {yt: 2}}},
    next: {search: {yt: 2}}, did: {search: {home_yt: 2}, usual: {visit: 1}}, came: {search: {first: 2}},
  }), `${JSON.stringify(r)} ${JSON.stringify(doc())}`);

  reset();
  const a = cid();
  await send({cid: a});
  const marks = [...STORE].filter(([k]) => k.startsWith("islandRate/"));
  leg("mark", marks.length === 1 && Object.keys(marks[0][1]).sort().join() === "day,kind,n,updatedAt" &&
    !JSON.stringify([...STORE]).includes(a) && !/home|yt/.test(JSON.stringify(marks)), JSON.stringify(marks));

  reset();
  await send({by: "PLANT-namae", email: "PLANT@example.com", uid: "PLANT", ref: "https://PLANT.example/", items: [...ALL, "PLANT", "did PLANT"]});
  leg("plant", writes === 2 && !/PLANT/.test(JSON.stringify([...STORE])), JSON.stringify([...STORE]));

  const BAD = ["tap PLANT yt", "tap home-now", "tap home-now yt x", "did", "did PLANT", "did visit x", "next PLANT", "next yt x", "came search",
    "came google.com first", "came search PLANT", "see  yt", "", "constructor a b", "x".repeat(90), 5, null, {a: 1}, ["did visit"]];
  reset();
  const mixed = await send({items: [...BAD, "did visit"]});
  leg("item", mixed.code === 200 && mixed.body.counted === 1 && JSON.stringify(doc()) ===
    JSON.stringify({day: DAY, updatedAt: T0, did: {search: {visit: 1}}}), `${JSON.stringify(mixed)} ${JSON.stringify(doc())}`);
  const refused = async (name, more) => {
    const w = writes;
    const x = await send(more);
    leg(name, x.code === 400 && writes === w, `${JSON.stringify(more).slice(0, 80)} → ${x.code}・書き込み ${writes - w}`);
  };
  for (const one of BAD) await refused("item", {items: [one]});
  for (const more of [{cid: "x"}, {cid: undefined}, {cid: "someone@example.com"}, {day: "2026-12-24"}, {day: "2026-12-27"}, {day: null},
    {who: "PLANT"}, {who: undefined}, {who: "constructor"}, {items: "did visit"}, {items: []}, {items: undefined},
    {items: Array.from({length: tally.TALLY_BATCH + 1}, () => "did visit")}]) await refused("shape", more);
  leg("shape", (await send({day: "2026-12-25"})).code === 200, "きのうの日で送った分を数えない");

  reset();
  const t = await send({cid: newTestCid()});
  leg("test", t.code === 200 && writes === 0, `${JSON.stringify(t)} 書き込み ${writes}`);
  leg("test", (await send()).body?.counted === 5, "対照のふつうの端末が数えられない");

  reset();
  const b = cid();
  const codes = [];
  for (let i = 0; i <= tally.TALLY_PER_DAY; i += 1) codes.push((await send({cid: b, items: ["did visit"]})).code);
  leg("perday", codes.pop() === 429 && codes.every((x) => x === 200) && doc().did.search.visit === tally.TALLY_PER_DAY, JSON.stringify(doc()));
  leg("perday", (await send()).code === 200, "ほかの端末まで止めた");

  reset();
  const all = [];
  for (let i = 0; i <= tally.TALLY_PER_MIN_ALL; i += 1) all.push((await send()).code);
  const last = all.pop();
  await send();
  leg("minute", last === 429 && all.every((x) => x === 200) && warns === 1, `最後 ${last}・記録 ${warns}本`);
  now += 60000;
  leg("minute", (await send()).code === 200, "次の1分に戻らない");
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
const [mine, page] = ["functions/src/tally.ts", "site/lib/tally.ts"].map((f) => codeOnly(read(f)));
for (const name of ["TALLY_PAGES", "TALLY_SPOTS", "TALLY_TOS", "TALLY_DIDS"]) {
  const [x, y] = [mine, page].map((s) => stringsIn(arrayBody(s, name)).join());
  if (!x) nothing(`functions/src/tally.ts の ${name} が読めない`);
  say(`table ${name}`, x === y ? null : `${x} / ${y}`);
}
{
  const [x, y] = [mine, page].map((s) => /TALLY_BATCH = (\d+)/.exec(s)?.[1]);
  say("table TALLY_BATCH", x && x === y ? null : `${x} / ${y}`);
  const listed = new Set(stringsIn(arrayBody(mine, "TALLY_PAGES")));
  /* 机の面（design）と、面でない置き場は数えない */
  const pages = readdirSync(join(REPO, "site/app"), {withFileTypes: true}).filter((d) => d.isDirectory() && !/^_|\.|^(?:css|design)$/.test(d.name)).map((d) => d.name);
  const miss = pages.filter((p) => !listed.has(p));
  say("table site/app", pages.length > 10 && !miss.length ? null : `ページの表に無い: ${miss.join("・")}（両方の表に足す）`);
}
{
  const rules = read("firestore.rules");
  say("rules", !rules.includes("islandTally") && /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/.test(rules) ? null : "islandTally が開いている");
}

console.log("\n## 対照: 守りを1本ずつ外すと、狙った足だけが赤くなる");
for (const [name, [, , want]] of Object.entries(BREAKS)) {
  const got = [...await legs(name)].filter(([, why]) => why !== null).map(([k]) => k);
  say(`${name} → ${want.join("・")}`, got.sort().join() === [...want].sort().join() ? null : `赤 [${got.join("・")}]`);
}
console.log(bad ? `\n${bad}本 落ちた` : "\nぜんぶ通った");
process.exit(bad ? 1 : 0);
