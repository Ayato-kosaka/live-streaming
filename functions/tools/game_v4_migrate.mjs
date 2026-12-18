/**
 * **島のくらし Ver.4 への移行を、本番の置き場で回す**（`docs/island-game-v4-migration.md` 表3-4 の 5-5）。
 * `store.ts` の `runMigrate` を、口と同じ firebase-admin でそのまま呼ぶだけ。
 *
 *     node functions/tools/game_v4_migrate.mjs <dry|apply> <移行の時刻 ms> <実行の番号>
 *
 * 本番では `python/admin/game_v4_migrate.py` が、目印が `stop` で読めることを先に確かめてから呼ぶ。
 * `runMigrate` も書く前に目印を読み直し、`stop` でなければ1件も書かない（VM-32。守りは2重）。
 *
 * 資格情報は Actions の Google Cloud 認証（`GOOGLE_APPLICATION_CREDENTIALS`）を使う。
 *
 * 出す行は `件数|` で始まる。件数と合否だけで、uid・書類 ID・名前は出さない。
 *
 * 終了コード 0=通った（ok） / 1=通らなかった（目印・止まる理由・突き合わせ） / 2=回せない。
 */

import {existsSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FN = join(HERE, "..");
const LIB = join(FN, "lib", "game", "v4", "store.js");
const TAG = "件数|";

/**
 * 回せないので止める。
 * @param {string} why 理由
 */
function blind(why) {
  console.error(`${TAG}回せません: ${why}`);
  process.exit(2);
}

const [mode, nowArg, runId] = process.argv.slice(2);
if (mode !== "dry" && mode !== "apply") blind("回し方は dry か apply");
const now = Number(nowArg);
if (!Number.isFinite(now) || now <= 0) blind("移行の時刻が読めない");
if (!/^[a-z0-9-]{4,40}$/.test(runId ?? "")) blind("実行の番号が読めない");
if (!existsSync(LIB)) blind("functions/lib が無い（npm --prefix functions run build を先に回す）");

const require = createRequire(import.meta.url);
const admin = require(join(FN, "node_modules", "firebase-admin"));
const project = process.env.BQ_PROJECT_ID || process.env.GOOGLE_CLOUD_PROJECT;
admin.initializeApp(project ? {projectId: project} : {});
const db = admin.firestore();
const st = require(LIB);

let r;
try {
  r = await st.runMigrate(db, mode, {now}, runId);
} catch (e) {
  /* 取引の中で止まった。中身に人を指す字が混ざりうるので、理由の字は出さない */
  console.error(`${TAG}途中で止まりました（${String(e?.constructor?.name ?? "Error")}）`);
  process.exit(1);
}

const out = [];
out.push(`回し方: ${r.mode} 通った: ${r.ok ? "はい" : "いいえ"} 理由: ${r.why}`);
out.push(`書いた: ${r.wrote}`);
out.push(`予定: ${Object.entries(r.n).map(([k, v]) => `${k}=${v}`).join(" ")}`);
out.push(`止まる理由: ${r.stops.length} 種類`);
out.push(`突き合わせ: 通る=${r.checks.filter((c) => c.ok).length} ` +
  `落ちる=${r.checks.filter((c) => !c.ok).length} / ${r.checks.length}`);
for (const c of r.checks) out.push(`突き合わせ ${c.id}: ${c.ok ? "通る" : "落ちる"}`);
for (const line of out) console.log(`${TAG}${line}`);
process.exit(r.ok ? 0 : 1);
