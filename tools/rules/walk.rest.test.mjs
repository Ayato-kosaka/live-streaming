/**
 * 近景のほかの人の印（`gameWalk/{島}/walkers/{uid}`。`site/components/game/walkers.ts`・G-102〜G-104）を、
 * **REST だけ**で読み書きできるか・断るべきものを断るかを、エミュレータに確かめさせる（`here.rest.test.mjs` と同じ手）。
 *
 *   REPO=$(git rev-parse --show-toplevel)
 *   mkdir -p /tmp/rt && cd /tmp/rt
 *   cp "$REPO/firestore.rules" .
 *   printf '{"firestore":{"rules":"firestore.rules"},"emulators":{"firestore":{"port":8181},"ui":{"enabled":false},"singleProjectMode":true}}' > firebase.json
 *   npx --yes firebase-tools@13 emulators:start --only firestore --project demo-rules &
 *   node "$REPO/tools/rules/walk.rest.test.mjs"          # ポートを変えたら EMU=127.0.0.1:<ポート>
 *
 * 通行証（`gameWalkPass/{uid}`）は口（Admin）が置くものなので、ここではエミュレータの「owner」でルールを通さずに置く。
 */
const HOST = `http://${process.env.EMU ?? "127.0.0.1:8181"}`;
const PID = "demo-rules";
const BASE = `${HOST}/v1/projects/${PID}/databases/(default)/documents`;
const ISLAND = "balkans";

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const idToken = (uid) =>
  `${b64({ alg: "none", typ: "JWT" })}.${b64({
    iss: `https://securetoken.google.com/${PID}`,
    aud: PID,
    sub: uid,
    user_id: uid,
    auth_time: Math.floor(Date.now() / 1000),
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    firebase: { sign_in_provider: "google.com", identities: {} },
  })}.`;

let bad = 0;
async function t(name, want, fn) {
  let r;
  try {
    r = await fn();
  } catch (e) {
    r = { status: 0, body: String(e) };
  }
  const okNow = want === "ok" ? r.status === 200 : r.status === 403 || r.status === 400;
  if (!okNow) bad++;
  console.log(`${okNow ? "OK " : "NG "} ${want.padEnd(4)} ${name}  [${r.status}] ${JSON.stringify(r.body).slice(0, 160)}`);
  return r;
}
const call = async (url, init) => {
  const res = await fetch(url, init);
  let body;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { status: res.status, body };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const docName = (col, id) => `projects/${PID}/databases/(default)/documents/${col}/${id}`;
const walkName = (uid) => docName(`gameWalk/${ISLAND}/walkers`, uid);

/** 画面（`walkers.ts` の `fieldsOf`）と同じ形 */
function fields(icon, o = {}) {
  const f = {
    icon: { stringValue: icon },
    x: { doubleValue: 1442.5 },
    y: { doubleValue: 985.1 },
    dir: { stringValue: "side" },
    left: { booleanValue: true },
    walking: { booleanValue: true },
    gone: { booleanValue: false },
    ...o,
  };
  for (const k of Object.keys(f)) if (f[k] === undefined) delete f[k];
  return f;
}
const put = (uid, f, tok, transform = true) =>
  call(`${BASE}:commit`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(tok ? { authorization: `Bearer ${tok}` } : {}) },
    body: JSON.stringify({
      writes: [
        {
          update: { name: walkName(uid), fields: f },
          ...(transform ? { updateTransforms: [{ fieldPath: "seenAt", setToServerValue: "REQUEST_TIME" }] } : {}),
        },
      ],
    }),
  });
const pass = (uid, icon) =>
  call(`${BASE}:commit`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: "Bearer owner" },
    body: JSON.stringify({ writes: [{ update: { name: docName("gameWalkPass", uid), fields: { icon: { stringValue: icon } } } }] }),
  });
const read = (tok) =>
  call(`${BASE}/gameWalk/${ISLAND}:runQuery`, {
    method: "POST",
    headers: { "content-type": "application/json", ...(tok ? { authorization: `Bearer ${tok}` } : {}) },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "walkers" }],
        where: { fieldFilter: { field: { fieldPath: "seenAt" }, op: "GREATER_THAN", value: { timestampValue: new Date(Date.now() - 75000).toISOString() } } },
        orderBy: [{ field: { fieldPath: "seenAt" }, direction: "ASCENDING" }],
        limit: 60,
      },
    }),
  });

await call(`${HOST}/emulator/v1/projects/${PID}/databases/(default)/documents`, { method: "DELETE" });
const A = idToken("uidA");
const C = idToken("uidC");
await pass("uidA", "iconA");
await pass("uidB", "iconB");

/* ルールのはじめの評価は遅い（エミュレータが組み立てる）。1秒しばりの確かめが時間で通らないよう、先に1回温める */
await put("uidB", fields("iconB"), idToken("uidB"));
await t("本人が、通行証と同じ絵で置く", "ok", () => put("uidA", fields("iconA"), A));
await t("1秒たたずに置き直す", "deny", () => put("uidA", fields("iconA"), A));
await sleep(1100);
await t("1秒たって置き直す", "ok", () => put("uidA", fields("iconA", { walking: { booleanValue: false } }), A));
await sleep(1100);
await t("他人の絵を名乗る", "deny", () => put("uidA", fields("iconB"), A));
await t("他人の印に書く", "deny", () => put("uidB", fields("iconA"), A));
await t("通行証の無い人が置く", "deny", () => put("uidC", fields("iconA"), C));
await t("ログインしていない人が置く", "deny", () => put("uidA", fields("iconA"), null));
await t("手元の時計の seenAt", "deny", () => put("uidA", fields("iconA", { seenAt: { timestampValue: new Date().toISOString() } }), A, false));
await t("名前を足す", "deny", () => put("uidA", fields("iconA", { name: { stringValue: "だれか" } }), A));
await t("知らない向き", "deny", () => put("uidA", fields("iconA", { dir: { stringValue: "up" } }), A));
await t("島の外の位置", "deny", () => put("uidA", fields("iconA", { x: { doubleValue: 99999 } }), A));
await t("料理だけで位置が無い", "deny", () => put("uidA", fields("iconA", { dish: { stringValue: "banitsa" } }), A));
await t("手に持つ料理つき", "ok", () =>
  put("uidA", fields("iconA", { dish: { stringValue: "banitsa" }, wx: { doubleValue: 0.72 }, wy: { doubleValue: 0.58 }, ws: { doubleValue: 0.32 } }), A),
);
await sleep(1100);
/* 連れたペット（Ver.4 の V-A03-1）は種類の ID だけ受ける */
await t("連れたペットつき（Ver.4）", "ok", () => put("uidA", fields("iconA", { pet: { stringValue: "cat-tabby" } }), A));
await sleep(1100);
await t("ペットの ID に大文字・記号", "deny", () => put("uidA", fields("iconA", { pet: { stringValue: "Cat<b>" } }), A));
await sleep(1100); /* 前の確かめが誤って通っても、1秒の縛りで断られて見逃さないように */
await t("ペットの ID が31字", "deny", () => put("uidA", fields("iconA", { pet: { stringValue: "a".repeat(31) } }), A));
await sleep(1100); /* 前の確かめが誤って通っても、1秒の縛りで断られて見逃さないように */
await t("ペットが字でない", "deny", () => put("uidA", fields("iconA", { pet: { integerValue: "3" } }), A));
/* 手に持つ料理のほかの品（Ver.4 の珍品・外食・名所の写真。#1909 の残り）は、同じ置き場の画像の道と、写真かと、置き方 */
const at = { wx: { doubleValue: 0.72 }, wy: { doubleValue: 0.58 }, ws: { doubleValue: 0.32 } };
await sleep(1100);
await t("珍品を持つ（Ver.4）", "ok", () => put("uidA", fields("iconA", { item: { stringValue: "/game/item/rare-gear.webp" }, photo: { booleanValue: false }, ...at }), A));
await sleep(1100);
await t("外食の写真を持つ（Ver.4）", "ok", () => put("uidA", fields("iconA", { item: { stringValue: "/travel/north-macedonia/skopje/kosmos-cevapi-480.webp" }, photo: { booleanValue: true }, ...at }), A));
await sleep(1100);
await t("品の道が外（//）", "deny", () => put("uidA", fields("iconA", { item: { stringValue: "//evil.example/a.webp" }, photo: { booleanValue: true }, ...at }), A));
await sleep(1100);
await t("品の道に ..", "deny", () => put("uidA", fields("iconA", { item: { stringValue: "/game/../x.webp" }, photo: { booleanValue: true }, ...at }), A));
await sleep(1100);
await t("品の道が画像でない", "deny", () => put("uidA", fields("iconA", { item: { stringValue: "/game/item/x.svg" }, photo: { booleanValue: false }, ...at }), A));
await sleep(1100);
await t("品に写真かが無い", "deny", () => put("uidA", fields("iconA", { item: { stringValue: "/game/item/rare-gear.webp" }, ...at }), A));
await sleep(1100);
await t("品に置き方が無い", "deny", () => put("uidA", fields("iconA", { item: { stringValue: "/game/item/rare-gear.webp" }, photo: { booleanValue: false } }), A));
await sleep(1100);
await t("料理と品を一緒に", "deny", () => put("uidA", fields("iconA", { dish: { stringValue: "banitsa" }, item: { stringValue: "/game/item/rare-gear.webp" }, photo: { booleanValue: false }, ...at }), A));
await sleep(1100);
await t("写真かだけ", "deny", () => put("uidA", fields("iconA", { photo: { booleanValue: true } }), A));
/* 品の向き（#1979）。傾きは度、左右の反転は真偽。置き方と一緒のときだけ */
const gear = { item: { stringValue: "/game/item/rare-gear.webp" }, photo: { booleanValue: false }, ...at };
await sleep(1100);
await t("品を傾けて左右を返す", "ok", () => put("uidA", fields("iconA", { ...gear, wr: { doubleValue: -45 }, wf: { booleanValue: true } }), A));
await sleep(1100);
await t("料理を傾ける（整数の度）", "ok", () => put("uidA", fields("iconA", { dish: { stringValue: "banitsa" }, ...at, wr: { integerValue: "90" } }), A));
await sleep(1100);
await t("傾きが幅の外", "deny", () => put("uidA", fields("iconA", { ...gear, wr: { doubleValue: 181 } }), A));
await sleep(1100);
await t("反転が真偽でない", "deny", () => put("uidA", fields("iconA", { ...gear, wf: { stringValue: "true" } }), A));
await sleep(1100);
await t("品が無いのに傾き", "deny", () => put("uidA", fields("iconA", { wr: { doubleValue: 45 } }), A));
/* 島を広げたので、位置は 20,000 まで受ける（地図の担当の広げた島。決定の記録 0068 の第2版） */
await sleep(1100);
await t("広げた島の奥（19,500）", "ok", () => put("uidA", fields("iconA", { x: { doubleValue: 19500 }, y: { doubleValue: 19500 } }), A));
await sleep(1100);
await t("居なくなった印", "ok", () => put("uidA", fields("iconA", { gone: { booleanValue: true }, walking: { booleanValue: false } }), A));
await t("通行証を持つ人が読む", "ok", () => read(A));
await t("通行証の無い人が読む（ログインだけ）", "deny", () => read(C));
await t("ログインしていない人が読む", "deny", () => read(null));
await t("通行証をブラウザから読む", "deny", () => call(`${BASE}/gameWalkPass/uidA`, { headers: { authorization: `Bearer ${A}` } }));
await t("通行証をブラウザから書く", "deny", () =>
  call(`${BASE}:commit`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${C}` },
    body: JSON.stringify({ writes: [{ update: { name: docName("gameWalkPass", "uidC"), fields: { icon: { stringValue: "iconA" } } } }] }),
  }),
);

console.log(bad ? `\n${bad} 本 NG` : "\nぜんぶ OK");
process.exit(bad ? 1 : 0);
