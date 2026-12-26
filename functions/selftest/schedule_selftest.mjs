/**
 * **`/island-api/schedule`（配信中か・予約枠・休みと時刻）が、嘘を言わず、YouTube を引きすぎないか。**
 *
 *     node functions/selftest/schedule_selftest.mjs
 *
 * 0=通った / 1=抜けたものがある / 2=確かめられなかった。決まりは決定の記録 0146、口の表は `docs/island-api.md` 19章。
 * 本物の `lib/islandApi.js` のルータを、偽の Firestore・偽の YouTube・止めた時計で動かす。**本番には1バイトも触らない。**
 */
import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const FUNCTIONS = join(dirname(fileURLToPath(import.meta.url)), "..");
const LIB = join(FUNCTIONS, "lib");
const STORE = new Map();
let now = 0;
let asked = [];
let tube = {active: [], upcoming: [], byId: {}, fail: false};
let uid = null;

const merge = (a, b) => ({...(a ?? {}), ...b});
const ref = (key) => ({
  _key: key,
  get: async () => ({exists: STORE.has(key), data: () => STORE.get(key), get: (k) => STORE.get(key)?.[k]}),
  set: async (d, o) => void STORE.set(key, JSON.parse(JSON.stringify(o?.merge ? merge(STORE.get(key), d) : d))),
});
const DB = {
  collection: (c) => ({doc: (id) => ref(`${c}/${id}`)}),
  runTransaction: async (fn) => fn({get: (r) => r.get(), set: (r, d) => r.set(d)}),
};
const admin = {
  apps: [], initializeApp: () => admin.apps.push({}),
  firestore: Object.assign(() => DB, {
    FieldValue: {increment: (n) => n, delete: () => null, serverTimestamp: () => 0},
    FieldPath: {documentId: () => "__name__"},
  }),
  storage: () => ({bucket: () => ({})}),
  auth: () => ({verifyIdToken: async () => {
    if (!uid) throw new Error("bad token");
    return {uid};
  }}),
};
Date.now = () => now;
execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});

const nodeRequire = createRequire(import.meta.url);
const done = new Map();
function load(name) {
  if (done.has(name)) return done.get(name).exports;
  const file = join(LIB, `${name}.js`);
  const mod = {exports: {}};
  done.set(name, mod);
  if (name === "youtubeClient") {
    mod.exports = {
      oauth2Client: {getAccessToken: async () => null}, guideYoutube: () => null,
      youtube: {liveBroadcasts: {list: async (q) => {
        asked.push(q.id ? "id" : q.broadcastStatus);
        if (tube.fail) throw new Error("quota");
        return {data: {items: q.id ? [tube.byId[q.id[0]]].filter(Boolean) : tube[q.broadcastStatus]}};
      }}},
    };
    return mod.exports;
  }
  const req = (id) => id === "firebase-admin" ? admin :
    id === "firebase-functions" ? {logger: {warn() {}, info() {}, error() {}}} :
      id.startsWith("./") || id.startsWith("../") ? load(join(dirname(name), id)) : nodeRequire(id);
  new Function("require", "exports", "module", "__filename", "__dirname", readFileSync(file, "utf8"))(req, mod.exports, mod, file, dirname(file));
  return mod.exports;
}
const api = load("islandApi").islandApi;
if (typeof api !== "function") {
  console.error("確かめられません: islandApi を取り出せなかった");
  process.exit(2);
}
const call = (method, path, body = {}, auth = "") => new Promise((ok) => {
  let code = 200;
  const end = (o) => ok({code, body: o ?? null});
  const res = {on: () => res, set: () => res, setHeader: () => res, getHeader: () => undefined,
    status: (c) => ((code = c), res), json: end, send: end, end};
  api({method, path: `/island-api${path}`, query: {}, headers: auth ? {authorization: `Bearer ${auth}`} : {}, body}, res);
});

let bad = 0;
const ok = (what, good, got) => {
  console.log(`${good ? "ok  " : "NG  "}${what}${good ? "" : ` — ${JSON.stringify(got)}`}`);
  if (!good) bad++;
};
const T0 = Date.parse("2026-12-26T21:30:00+09:00");
const MIN = 60_000;
const b = (id, o = {}) => ({id, snippet: {title: `題${id}`, ...o}, status: {privacyStatus: o.p ?? "public", lifeCycleStatus: o.l ?? "live"}});
const reset = () => {
  STORE.clear(); asked = []; now = T0; uid = null;
  tube = {active: [], upcoming: [], byId: {}, fail: false};
};
const get = async () => (await call("GET", "/schedule")).body;

reset();
let r = await get();
ok("何も無い夜: 確かめは付き、配信も予約も予定も空", r.known === true && r.live === null && !r.booked.length && !r.plans.length, r);
ok("一覧を引くのは2回（配信中・予約）だけ", asked.join() === "active,upcoming", asked);
now += 3 * MIN; await get();
ok("4分たつまで引き直さない", asked.length === 2, asked);
now += 2 * MIN; await Promise.all([get(), get(), get()]);
ok("重なった3つの要求で、引き直しは1回ぶん", asked.length === 4, asked);

reset(); now = Date.parse("2026-12-26T12:00:00+09:00"); await get(); now += 9 * MIN; await get();
ok("昼は10分空ける", asked.length === 2, asked);

reset();
tube.active = [b("priv", {p: "unlisted"}), b("test", {l: "testing"})];
tube.upcoming = [
  b("old", {l: "ready", scheduledStartTime: "1970-01-01T00:00:00Z"}),
  b("far", {l: "ready", scheduledStartTime: "2027-06-01T13:00:00Z"}),
  b("hid", {l: "ready", p: "private", scheduledStartTime: "2026-12-27T13:00:00Z"}),
  b("b2", {l: "ready", scheduledStartTime: "2026-12-31T13:00:00Z"}),
  b("b1", {l: "ready", scheduledStartTime: "2026-12-27T13:00:00Z"}),
];
r = await get();
ok("限定公開・試しの配信を、配信中と言わない", r.live === null, r.live);
ok("予約は公開で、日の確かなものだけ、早い順", r.booked.map((x) => x.id).join() === "b1,b2", r.booked);

reset();
tube.active = [b("v1", {actualStartTime: "2026-12-26T12:28:00Z"})];
r = await get();
ok("配信中の1本が出る", r.live?.id === "v1" && r.live.at === "2026-12-26T12:28:00Z", r.live);
tube.active = []; tube.byId = {v1: b("v1", {l: "complete", actualStartTime: "2026-12-26T12:28:00Z", actualEndTime: "2026-12-26T15:00:00Z"})};
now += 5 * MIN; r = await get();
ok("終わったら、さっきの配信になる", r.live === null && r.last?.id === "v1" && r.last.endedAt !== "", r);
reset();
tube.active = [b("v2")]; await get(); tube.active = []; tube.byId = {v2: b("v2", {p: "private"})};
now += 5 * MIN; r = await get();
ok("非公開にした回は、さっきの配信に出さない", r.last === null, r.last);

reset();
tube.active = [b("v3")]; await get(); tube.fail = true; now += 5 * MIN; r = await get();
ok("YouTube が落ちたら、前の答えのまま", r.known === true && r.live?.id === "v3", r);
now += 20 * MIN; r = await get();
ok("20分より古い答えで、配信中と言わない", r.known === false && r.live === null, r);

reset();
const rest = {date: "2026-12-27", kind: "rest", title: "おやすみ"};
ok("鍵の無い人は入れられない", (await call("POST", "/schedule", rest)).code === 403 && !STORE.has("island/streamPlans"));
uid = "u1"; STORE.set("users/u1", {admin: false});
ok("あやとでない人は入れられない", (await call("POST", "/schedule", rest, "t")).code === 403);
ok("あやとでない人は消せない", (await call("DELETE", "/schedule/2026-12-27", {}, "t")).code === 403);
for (const k of [...STORE.keys()]) if (k.endsWith("/u1")) STORE.delete(k);
STORE.set("islandUsers/u1", {admin: true}); STORE.set("users/u1", {admin: true});
let w = await call("POST", "/schedule", rest, "t");
ok("あやとは休みを入れられる", w.code === 200 && w.body.plans[0]?.kind === "rest", w);
ok("入れた休みが、読む口に出る", (await get()).plans.map((p) => `${p.date} ${p.kind}`).join() === "2026-12-27 rest");
w = await call("POST", "/schedule", {date: "2026-12-27", kind: "live", at: "20:30"}, "t");
ok("同じ日は入れ替わる", w.body.plans.length === 1 && w.body.plans[0].at === "20:30", w);
for (const [why, body] of [
  ["暦に無い日", {date: "2026-02-30", kind: "rest"}], ["きのうより前", {date: "2026-12-24", kind: "rest"}],
  ["遠すぎる日", {date: "2028-12-24", kind: "rest"}], ["知らない種類", {date: "2026-12-28", kind: "x"}],
  ["読めない時刻", {date: "2026-12-28", kind: "live", at: "25:00"}], ["休みに時刻", {date: "2026-12-28", kind: "rest", at: "22:00"}],
]) {
  w = await call("POST", "/schedule", body, "t");
  ok(`${why}は受けない`, w.code === 400, w);
}
w = await call("DELETE", "/schedule/2026-12-27", {}, "t");
ok("いつもどおりに戻せる", w.code === 200 && w.body.plans.length === 0, w);
await call("POST", "/schedule", {date: "2026-12-26", kind: "rest"}, "t");
now += 3 * 86400_000;
w = await call("POST", "/schedule", {date: "2026-12-31", kind: "live", at: "22:00"}, "t");
ok("過ぎた日は、入れるついでに掃く", Object.keys(STORE.get("island/streamPlans").rows).join() === "2026-12-31", STORE.get("island/streamPlans"));

console.log(bad ? `\n${bad}件、抜けています` : "\n全部通った");
process.exit(bad ? 1 : 0);
