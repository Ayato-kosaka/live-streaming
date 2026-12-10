/**
 * 島で受ける投げ銭を、**Stripe のテスト環境で、払ってからテスト用のアラートに出るまで**、
 * 本番の面（`/tip`・`/alertbox`）と口（`/island-api/tip/checkout`・`/stripe/webhook`）で通して確かめる
 * （#1405 段2。決定の記録 0017）。
 *
 *   node tools/tip/tip_e2e.mjs      # 回すのは Actions（`.github/workflows/tip_e2e.yml`）。作業箱では回さない
 *
 * 要るもの: `GOOGLE_APPLICATION_CREDENTIALS`（Firebase の管理の鍵。`google-github-actions/auth` が置く）・
 * `functions/node_modules`（firebase-admin）・`tools/sprites/node_modules`（playwright-core。版は上げない）。
 * 置き場は `TIP_E2E_OUT`（既定 `/tmp/tip-e2e`）。`pub/` の下が枝 `review-media/tip-e2e` に載る。
 *
 * ## 1回の回しでやること
 *
 * 1. 回す前の数を控える: 豚（`island/state.fund.box.island`）・`GET /island-api/fund` の総額・台帳
 *    （`islandTips` の件数と、そのうち `source: island`）・本番の支払い（`islandSiteTips` の `livemode: true`）・
 *    本番のアラートの1枚（`islandAlertFeed/{あやとの合言葉}`）の `seq`・`GET /state` の住人
 * 2. テスト用の合言葉（`islandFundConfig/tip.testAlertboxId`）が無ければ作って書く。**本番の合言葉と同じなら作り直す**
 *    （口はそのとき書かない作り。`functions/src/tip.ts` の `testAlertbox`）
 * 3. 試し専用の人を作る。**admin を持たない**新しい uid に、あやと本人のチャンネル（公開の ID。`site/content/site.ts`）を
 *    持たせる。名前も顔も「出す」にしないので、島の住人には載らない（`listResidents`）。載っていないことを `/state` で見る。
 *    **custom claim `tipTest: true` を付ける**（決定の記録 0029）。口は、この印が ID トークンにある人の支払い画面だけを
 *    テストの鍵で作る（本番の鍵に替えたあとも、ここはテストの支払いで回る）。印は片づけで消す
 * 4. その uid のカスタムトークンを面の上で ID トークンに替え、Firebase のログインの控え（`firebase:authUser:…`）と、
 *    面の「この端末は一度ログインした」の印（`site/lib/auth.tsx` の `SIGNED_IN`）を置いて開き直す。
 *    **ID トークンに `tipTest: true` が載っていなければ、払わずに止める**
 * 5. 対照を2つ: 禁止ワードを含むメッセージ → 払う前に 400 `ng word`／額 99 → 400（どちらも Stripe の画面へ行かない）。
 *    禁止ワードは**その場限りの印**（`ngtest…`）を足して当て、すぐ外す。本物の語は録画に写さない
 *    （語の一覧は公開しない決め。`tip.ts` の `tipConfig`）
 * 6. ¥100・¥1,000・¥10,000 の3回、アラート画面（`/alertbox?k=<テストの合言葉>`）を開き直してから `/tip` で払う。
 *    「支払う」を押した時刻 → 口が書いた時刻（`islandSiteTips.createdAt`）→ **アラートが出始めた時刻**
 *    （面のログ `notificationDisplayed`。下「出始め」）→ 名前と額が見えた時刻、を測る。
 *    **合格の線（5秒）は、出始めまで。** 高い段は名前の札が演出のあとに出る作り（アラートの作り。札は演出のあと4秒遅れて出る）なので、
 *    札が見えるまでを線にすると、作りどおりの段が毎回落ちる（2026-11-28 の回: ¥1,000 は 6.88秒・¥10,000 は 10.00秒で ×。#1477）。
 *    札が見えるまでも、表に出して控える。
 *    戻ってきた `/tip` が「届きました」の紙（`data-view="recorded"`）を出すまでも測る。
 *    **配信の演出**（#1481）: ¥10,000 の回だけ、額を入れたあと既定ではない札（`FX_PICK`。ハート）を押し、3回とも
 *    口へ送った本文の `effect`・台帳 `islandSiteTips.effect`・アラートの板（`data-tipfx-effect`）を期待（`fxWant`）と比べる
 * 7. 異常系（#1469。決定の記録 0023）:
 *    - 「払う」の連打（同じ瞬間に5回）→ 支払いの画面を頼んだ回数と、返ってきた支払いの画面の数（1つのはず）
 *    - 支払いの画面でブラウザの戻る・画面の「戻る」（`cancel_url`）→ 届いたと出ない・額とメッセージが残る
 *    - 払った直後にタブを閉じる（戻り先を開かせない）→ あとで `GET /tip/status` が `recorded` を返すまでの秒と、書いた道（`via`）
 *    - でたらめの `session` を付けた戻り先 → 届いたと出ない（口は 404）
 *    - 別の試しの人の `session` → 届いたと出ない（口は 404。払った本人には `recorded`）
 * 8. **本番の口の確かめ**（`TIP_E2E_LIVE_SMOKE=1`。ワークフローの入力 `live_smoke`。**既定は回さない**）:
 *    印（`tipTest`）の**無い**試しの人をもう1人作り、`POST /tip/checkout` で支払い画面を1枚だけ作って、
 *    **Session の ID の頭が `cs_live_` かだけを見る。** 画面は開かない・払わない（本番の Session は払わずに置けば24時間で切れる）。
 *    ID も URL も印字しない（頭の字だけ）。本番の鍵に切り替えた日に、ふつうの人の支払い画面が本番になったことを見るため（決定の記録 0029）
 * 9. 回したあとの数を、1 と突き合わせる。テストの1枚の `seq` は払えた回数ぶん増えているはず。
 *    **応援所の道のり（`islandSteps`）に、この回が入っていないか**も見る（決定の記録 0037）。ブラウザの箱は
 *    `test_device.mjs` の `tipContext` でだけ作り、端末IDを試しの頭の字に置くので、口は数えない。
 *    この回の端末の印（`islandRate/step-…`）が0枚なら入っていない（面が段を1回も送っていなければ「確かめられない」）。
 *    その日の数の前と後は、段の名前と人数だけを notes に出す（ほかの人の回も入るので、合否には使わない）
 * 10. **片づけはいつも**（落ちても）: 試しの人（2人。本番の口を見た回は3人）の `islandUsers`・`islandHere`・1日の枠（`islandRate`）・
 *    custom claim（`tipTest`）・Auth、足した印
 *
 * ## 支払いの画面の Session の ID
 *
 * 2026-11-23 と 11-28（1回目）の回は「checkout 200」のまま払う前で止まった。面は口の返事を受けたその場で
 * 支払いの画面へ移るので、**あとから `response.json()` で読むと中身が読めない**（URL が空に見える）。
 * いまは口の返事を面に渡す前に読み（`tapCheckout`）、ID は URL・支払いの画面が Stripe に出す要求・
 * 戻り先の `session` のどれかから拾う。拾えなければ、本番の鍵かどうか分からないので払わずに止める。
 * 支払いの画面の欄は枠（iframe）の中にあることもあるので、枠ぜんぶから探す（`firstVisible`）。
 *
 * ## ログに出さないもの（`docs/island-verify.md` 2章。Actions のログは公開）
 *
 * 鍵・テストの合言葉・あやとの合言葉・試しの uid・メール・トークン・Stripe の ID。見つけたその場で
 * `::add-mask::` を出し、値そのものは1度も印字しない。豚の額も出さない（同じか違うかだけ）。
 *
 * ## 録画と絵に映さないもの
 *
 * 支払いの画面（stripe.com の面と、その中の枠ぜんぶ）の、値の入った欄・打っている欄は、**ブラウザの中で**欄の場所を
 * 板で塗ってから撮る（`stripeVeil`）。テストの値でも映さない（あやとの決まり「録画にカード番号やメールを映さない」）。
 * だから録画・回ごとの絵・流れの動画のどれにも、塗った形でしか写らない。板は押す・打つを邪魔しない
 * （`pointer-events: none`）ので、欄を探す・打つ・見えているかの判定は変わらない。
 *
 * ## 流れの動画（¥1,000 の回。`flow.mp4`）
 *
 * あやとに見せる1本（左にスマホの幅の `/tip`、右に同じ時刻の配信の画面のアラート）の材料を、¥1,000 の回で撮る。
 *
 * - その回だけ、2枚の面のコマを**時刻つきで**残す（CDP の screencast。`OUT/flow/`。公開の枝には載せない）。
 *   Playwright の録画（`tip.webm`・`alert.webm`）は、速く届いたコマも1枚を 1/25 秒に数えて書くので、
 *   演出の山ほど間延びする。録画の頭からの秒では、2本の時刻を揃えられない
 *   （`tools/sprites/alert-record.mjs` が concat で踏んだのと同じこと。52秒が66.9秒になった）
 * - その回だけ、人の速さで押す（開いた面を見る間・額はボタンで選ぶ・メッセージは1字ずつ・最終確認を読む間）。
 *   支払いの画面では、日本で開いたときと同じ円を選ぶ（runner は米国にいるのでドルが先に選ばれている。選べなければそのまま）。
 *   合格の線は「支払う」を押した時刻から数えるので、手前の間は測りに入らない
 * - 区切りの時刻（開いた・額・最終確認・支払う・出始め・札・戻った・届きました・終わり）を `result.json` の `flow` に残す。
 *   並べて書き出すのは `tools/tip/tip_flow.mjs`（同じ job の次の段。ffmpeg は Actions の中だけで回す）
 *
 * ## 止まるところ
 *
 * - 試しの人の ID トークンに `tipTest: true` が載らなかったら、払わずに止める
 * - 支払いの画面が**本番**（`cs_live_`）だったら・Session の ID が拾えなかったら、払わずに止める
 *   （試しの印があっても、口がテストの鍵を持っていなければ本番の画面にはならず 503 で止まる作りだが、守りは2重に持つ）
 * - CAPTCHA が出たら**解かずに**止める
 *
 * 終了コード: 0=合格 / 1=回せたが、合格の条件に落ちたものがある / 2=回せなかった（準備の失敗・CAPTCHA・本番の鍵だった）
 */
import { mkdirSync, writeFileSync, readFileSync, appendFileSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { chromium } from "../sprites/node_modules/playwright-core/index.mjs";
import { chromePath } from "../sprites/chrome.mjs";
import { readArray, readConst, must } from "../sprites/tsread.mjs";
import { TEST_PREFIX, jstDay, stepCounts, stepDiff, stepMarks, stepsSent, tipContext } from "./test_device.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const admin = createRequire(join(root, "functions/package.json"))("firebase-admin");

export const SITE = (process.env.TIP_E2E_SITE || "https://ayato-arigato.com").replace(/\/+$/, "");
const OUT = process.env.TIP_E2E_OUT || "/tmp/tip-e2e";
/** 本番の口の確かめ（上の 8）を回すか。**`1` のときだけ**（既定は回さない） */
const LIVE_SMOKE = process.env.TIP_E2E_LIVE_SMOKE === "1";
const PUB = join(OUT, "pub");
const GHA = !!process.env.GITHUB_ACTIONS;

/* 公開の識別子は、**持っているファイルから読む**（ここに書き写さない。片方だけ直した日に黙ってずれる）。
   字で読むのは `tools/sprites/tsread.mjs` の1本だけ（自前の正規表現で TS を読まない。`tsread_selftest.mjs`） */
const FIREBASE = readConst(readFileSync(join(root, "site/lib/firebase.ts"), "utf8"), "FIREBASE");
const API_KEY = /^AIza[0-9A-Za-z_-]+$/.test(FIREBASE.apiKey ?? "") ? FIREBASE.apiKey : "";
const PROJECT = /^[a-z0-9-]+$/.test(FIREBASE.projectId ?? "") ? FIREBASE.projectId : "";
/** あやと本人のチャンネル（公開の ID。島の「YouTube チャンネル」の行 `LINKS` の `youtube` と同じもの） */
const CHANNEL = (() => {
  const links = must(
    readArray(readFileSync(join(root, "site/content/site.ts"), "utf8"), "LINKS", { keys: ["id", "href"], idKey: "id" }),
    "site/content/site.ts の LINKS"
  );
  const href = links.find((r) => r.id === "youtube")?.href ?? "";
  const id = href.split("/channel/")[1]?.split(/[/?#]/)[0] ?? "";
  return /^UC[0-9A-Za-z_-]{22}$/.test(id) ? id : "";
})();

/** アラートに出る名前。試しだと分かる字にする */
export const LABEL = "案内鳥のためし";
/** 段の違う3つ（`app/alertbox/themes.ts` の段） */
const ROUNDS = [100, 1000, 10000];
/**
 * 回ごとに押す配信の演出の札（#1481。`button.tip-fx-tile[data-fx=…]`）。**額の既定ではないもの**を選んで、
 * 選んだものが口・台帳・アラートまで届くかを見る。書いていない回は押さない（額の既定が届くか・100〜199 は送らないかを見る）
 */
const FX_PICK = { 10000: "heart" };
/**
 * 対照（`TIP_E2E_BREAK_FX=1`）: 札を押した回の期待を、**押さなかったときの既定**にすり替える。
 * その回が ❌ になって job が赤になるのを、一度見るため（¥10,000 なら期待がオーロラになる）
 */
const BREAK_FX = process.env.TIP_E2E_BREAK_FX === "1";
/** 演出の表（`site/content/tip.ts` の `TIP_EFFECTS`。id と、選べるようになる段の下の端）。期待はここから組む（書き写さない） */
const TIP_FX = must(
  readArray(readFileSync(join(root, "site/content/tip.ts"), "utf8"), "TIP_EFFECTS", { keys: ["id", "from"], idKey: "id" }),
  "site/content/tip.ts の TIP_EFFECTS"
).map((r) => ({ id: r.id, from: Number(r.from) }));
/** その額の既定の演出。**その額の段の、表で先に書いたもの**（`site/content/tip.ts` の `defaultEffect` と同じ決め）。100〜199 は `null` */
const fxDefault = (yen) => {
  const step = Math.max(0, ...TIP_FX.filter((e) => e.from <= yen).map((e) => e.from));
  return TIP_FX.find((e) => e.from === step)?.id ?? null;
};
/** その回に届くはずの演出: 押した札があればそれ（対照ではすり替える）、無ければ額の既定 */
const fxWant = (yen) => {
  const pick = FX_PICK[yen] ?? null;
  return pick && !BREAK_FX ? pick : fxDefault(yen);
};
/** 合格の線: 払ってから**アラートが出始める**まで（面のログ `notificationDisplayed`。名前の札が見えるまでではない） */
const LIMIT_MS = 5000;
/** アラート画面を開き直してから払うまで、少なくともこれだけ置く（購読の1枚目を控え終えるまで） */
const ALERT_SETTLE_MS = 8000;
const ALERTBOX_ID = /^[0-9a-f]{32}$/;
const ALERT_VIEW = { width: 432, height: 768 };
const PHONE_VIEW = { width: 390, height: 844 };
/** 流れの動画にする回の額（`ROUNDS` の1つ） */
const FLOW_YEN = 1000;
/** 流れの動画のコマの置き場（公開の枝 `pub/` の外） */
const FLOW_DIR = join(OUT, "flow");
/** コマを残す細かさ（1秒に何枚まで）。書き出しの fps と同じ（`tip_flow.mjs` の `FPS`） */
export const FLOW_FPS = 30;

/* ---------------------------------------------------------------- ログ */

const masked = new Set();
/** 出してはいけない値を、Actions に伏せさせる。**値そのものは印字しない** */
export function mask(v) {
  const s = String(v ?? "");
  if (s.length < 4 || masked.has(s)) return;
  masked.add(s);
  if (GHA) process.stdout.write(`::add-mask::${s}\n`);
}
/** 進みぐあいの1行。**素性も ID も入れない** */
const say = (s) => console.log(`[tip-e2e] ${s}`);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 投げられた理由を、伏せた値ごと1行に縮める（Playwright の失敗は URL を含むことがある。伏せてあるが短くする） */
export const why = (e) => String(e?.message ?? e).split("\n")[0].slice(0, 160);

/* ---------------------------------------------------------------- 結果 */

const result = {
  site: SITE,
  startedAt: new Date().toISOString(),
  rounds: [],
  legs: {},
  controls: {},
  /** 流れの動画の回（`FLOW_YEN`）の区切りの時刻（epoch ms）とコマの数。`tip_flow.mjs` がここから切る */
  flow: null,
  checks: [],
  stopped: null,
  notes: [],
};
/** 合格の条件1つ。`ok` が null は「確かめられなかった」 */
const check = (name, ok, detail = "") => {
  result.checks.push({ name, ok, detail });
  say(`${ok === true ? "OK " : ok === false ? "NG " : "?? "}${name}${detail ? `（${detail}）` : ""}`);
};

/* ---------------------------------------------------------------- Firebase */

let db;
let auth;
export function initAdmin() {
  const file = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!file) throw new Error("GOOGLE_APPLICATION_CREDENTIALS が無い");
  const sa = JSON.parse(readFileSync(file, "utf8"));
  if (!PROJECT || sa.project_id !== PROJECT) throw new Error("鍵のプロジェクトが site/lib/firebase.ts と違う");
  admin.initializeApp({ credential: admin.credential.cert(sa), projectId: PROJECT });
  db = admin.firestore();
  auth = admin.auth();
}

/** あやと（`admin`）の合言葉。**数えるだけで、値は出さない** */
export async function ownerKeys() {
  const q = await db.collection("islandUsers").where("admin", "==", true).limit(5).get();
  const keys = q.docs.map((d) => String(d.get("alertboxId") ?? "")).filter((k) => ALERTBOX_ID.test(k));
  keys.forEach(mask);
  return keys;
}

/** 試しの人のカスタムトークン（`initAdmin` のあと。**値は伏せる**） */
export async function customToken(uid) {
  const t = await auth.createCustomToken(uid);
  mask(t);
  return t;
}

export const feedSeq = async (k) => Number((await db.collection("islandAlertFeed").doc(k).get()).get("seq")) || 0;

/** 公開の口を叩く。**CDN の控えを避ける**ため、毎回ちがう問いを付ける（Hosting は問いごとに控える） */
async function getJson(path) {
  const u = `${SITE}${path}${path.includes("?") ? "&" : "?"}e2e=${Date.now()}`;
  try {
    const r = await fetch(u, { headers: { "cache-control": "no-cache" } });
    return { status: r.status, body: await r.json().catch(() => null) };
  } catch {
    return { status: 0, body: null };
  }
}

async function postJson(path, body, token) {
  try {
    const r = await fetch(`${SITE}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(body),
    });
    return { status: r.status, body: await r.json().catch(() => null) };
  } catch {
    return { status: 0, body: null };
  }
}

/**
 * この回の試しの端末が、応援所の道のりの数に入らなかったか（決定の記録 0037）。
 * 口が書いた印（端末IDで引くので、ほかの人の回は混ざらない）が0枚なら入っていない。
 * **面が1回も送っていなければ、確かめられない**（null）
 * @param {string[]} days 日本時間の暦日
 * @return {Promise<[boolean | null, string]>} 合否と中身
 */
export async function stepsCheck(days) {
  const sent = stepsSent();
  const marks = await stepMarks(db, [...new Set(days)]).catch(() => null);
  return [sent > 0 && marks !== null ? marks === 0 : null, `面が送った段 ${sent}回・口が書いた印 ${marks ?? "?"}枚`];
}

/** 回す前と後で比べる数。**額は持つが印字しない**（同じか違うかだけを出す） */
export async function snapshot(owners) {
  const [state, tips, tipsIsland, liveSite, fund, st, seqs] = await Promise.all([
    db.doc("island/state").get(),
    db.collection("islandTips").count().get(),
    db.collection("islandTips").where("source", "==", "island").count().get(),
    db.collection("islandSiteTips").where("livemode", "==", true).count().get(),
    getJson("/island-api/fund"),
    getJson("/island-api/state"),
    Promise.all(owners.map(feedSeq)),
  ]);
  const box = state.get("fund.box") ?? null;
  return {
    island: box && Object.prototype.hasOwnProperty.call(box, "island") ? box.island : null,
    tips: tips.data().count,
    tipsIsland: tipsIsland.data().count,
    liveSite: liveSite.data().count,
    fundStatus: fund.status,
    fundTotal: typeof fund.body?.total === "number" ? fund.body.total : null,
    residents: Array.isArray(st.body?.residents) ? st.body.residents : null,
    ownerSeqs: seqs,
  };
}

/** テスト用の合言葉。**無い・形が違う・本番と同じなら作り直す**。返すだけで、印字しない */
export async function testAlertbox(owners) {
  const ref = db.doc("islandFundConfig/tip");
  const cur = String((await ref.get()).get("testAlertboxId") ?? "");
  if (ALERTBOX_ID.test(cur) && !owners.includes(cur)) {
    mask(cur);
    return { key: cur, made: false };
  }
  const key = randomBytes(16).toString("hex");
  mask(key);
  await ref.set({ testAlertboxId: key }, { merge: true });
  return { key, made: true };
}

/* ---------------------------------------------------------------- 試しの人 */

/** 試しの人の印。**前の回が片づけ損ねた人も、これで拾って消す** */
const MARK = "tipE2e";
/**
 * 試しの人の custom claim（決定の記録 0029）。**口はこの印が ID トークンにある人の支払い画面だけを、テストの鍵で作る。**
 * 付けられるのは Admin SDK（この道具が持つ Firebase の管理の鍵）だけ。名前は `functions/src/tip.ts` の `isTipTester` と同じ
 */
const TIP_TEST_CLAIM = "tipTest";

/**
 * 試しの人を1人作る。
 * @param {string} uid uid（`tip-e2e-` で始める。前の回の片づけ損ねを拾えるように）
 * @param {boolean} claim 試しの印（`tipTest`）を付けるか。**付けないのは本番の口の確かめ（上の 8）だけ**
 */
export async function makeTester(uid, claim = true) {
  await auth.createUser({ uid, displayName: LABEL });
  /* **ID トークンを作る前に付ける**（印は、付けたあとに作られた ID トークンにだけ載る） */
  if (claim) await auth.setCustomUserClaims(uid, { [TIP_TEST_CLAIM]: true });
  const now = Date.now();
  /* **名前も顔も「出す」にしない**（`showName`・`showPhoto` が偽）。島の住人（`listResidents`）・
     いま島にいる人（`Here.tsx`）には、その2つのどちらかが真の人しか載らない。
     `handle` を先に入れておくのは、`POST /me` がチャンネルのハンドルを YouTube から引き直して
     あやと本人のハンドルを名前にするのを止めるため（`islandApi.ts` の `/me`） */
  await db.collection("islandUsers").doc(uid).set({
    channelId: CHANNEL,
    name: LABEL,
    handle: LABEL,
    showName: false,
    showPhoto: false,
    firstSeenAt: now,
    lastSeenAt: now,
    [MARK]: true,
  });
}

/** 1人ぶん消す。**無くても投げない**（2回呼ばれても同じ） */
export async function dropTester(uid, days) {
  const refs = [
    db.collection("islandUsers").doc(uid),
    db.collection("islandHere").doc(uid),
    ...days.flatMap((d) => ["tip", "tipstatus"].map((k) => db.collection("islandRate").doc(`${k}_${d}_${uid}`))),
  ];
  await Promise.all(refs.map((r) => r.delete().catch(() => null)));
  /* 印を先に外す（Auth を消すのがしくじっても、テストの支払いを作れる人を残さない） */
  const gone = (e) => {
    if (e?.code !== "auth/user-not-found") throw e;
  };
  await auth.setCustomUserClaims(uid, null).catch(gone);
  await auth.deleteUser(uid).catch(gone);
}

export async function testerGone(uid) {
  const doc = await db.collection("islandUsers").doc(uid).get();
  let authGone = false;
  try {
    await auth.getUser(uid);
  } catch (e) {
    authGone = e?.code === "auth/user-not-found";
  }
  return !doc.exists && authGone;
}

/** 前の回が片づけ損ねた試しの人（印つき）。今回のぶんと一緒に消す */
export async function leftovers() {
  const q = await db.collection("islandUsers").where(MARK, "==", true).limit(20).get();
  const ids = q.docs.map((d) => d.id).filter((id) => id.startsWith("tip-e2e-"));
  ids.forEach(mask);
  return ids;
}

/** UTC の日付（`islandApi.ts` の `today()` と同じ切り方）。1日の枠の書類IDに入る */
export const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/* ---------------------------------------------------------------- 禁止ワードの印 */

/**
 * 禁止ワードの対照に使う、**その場限りの語**。本物の語を打つと録画（公開の枝）に1語写るので使わない。
 * 足す前に欄が在ったかを控え、外すときに元の形へ戻す（欄が無かったなら欄ごと消す）
 */
async function addNgMarker() {
  const ref = db.doc("islandFundConfig/tip");
  const had = Array.isArray((await ref.get()).get("ngWords"));
  const word = `ngtest${randomBytes(4).toString("hex")}`;
  await ref.set({ ngWords: admin.firestore.FieldValue.arrayUnion(word) }, { merge: true });
  return { word, had };
}

async function removeNgMarker(m) {
  if (!m) return;
  const ref = db.doc("islandFundConfig/tip");
  await ref.update({ ngWords: admin.firestore.FieldValue.arrayRemove(m.word) });
  if (!m.had) {
    const left = (await ref.get()).get("ngWords");
    if (Array.isArray(left) && left.length === 0) await ref.update({ ngWords: admin.firestore.FieldValue.delete() });
  }
}

/* ---------------------------------------------------------------- アラート画面 */

/**
 * アラート画面の中で回す見張り。`window.__want`（名前・額・メッセージ）が置かれたら、
 * **見えた**時刻を `Date.now()` で書き込む（Node と同じ時計）。
 *
 * - 札の字は1字ずつ、縁取りの層と塗りの層の2枚で描かれる（`season/plate/RichText.tsx`）。
 *   だから「名前がそのまま続いて入っている」では探せない。**字の順に入っているか**（部分列）で探し、
 *   名前と額の両方を持ついちばん内側の箱を札とみなす
 * - **見えた**は、その箱と、中の字を持つ要素ぜんぶが、画面の中で大きさを持ち、不透明度（祖先ぜんぶの積）が
 *   0.3 を超えたとき。DOM に入っただけ（フェードの頭・動画の段の幕の手前）では数えない
 */
function alertWatch() {
  const norm = (s) => String(s || "").replace(/[\s,，、]/g, "");
  const op = (el) => {
    let o = 1;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return 0;
      o *= parseFloat(cs.opacity || "1");
    }
    return o;
  };
  const boxShown = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 4 && r.height > 4 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth && op(el) > 0.5;
  };
  const subseq = (hay, needle) => {
    const n = [...needle];
    let i = 0;
    for (const ch of hay) if (ch === n[i] && ++i === n.length) return true;
    return n.length === 0;
  };
  const has = (t, needles) => needles.every((n) => subseq(t, n));
  const deepest = (needles) => {
    const all = [...document.body.querySelectorAll("*")].filter((e) => has(norm(e.textContent), needles));
    return all.filter((e) => !all.some((c) => c !== e && e.contains(c)));
  };
  const leavesShown = (box) => {
    const ls = [box, ...box.querySelectorAll("*")].filter((e) =>
      [...e.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim())
    );
    return (
      ls.length > 0 &&
      ls.every((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && op(e) > 0.3;
      })
    );
  };
  const seen = (needles) => deepest(needles).some((e) => boxShown(e) && leavesShown(e));
  /** 島の応援の演出の板（`app/alertbox/tipfx/TipFx.tsx` の `data-tipfx-effect`）。板1枚につき、出た時刻と id を1度だけ控える */
  const fxSeen = new WeakSet();
  setInterval(() => {
    const w = window.__want;
    if (!w || !document.body) return;
    for (const c of document.querySelectorAll('canvas[data-tipfx="front"][data-tipfx-effect]')) {
      if (fxSeen.has(c)) continue;
      fxSeen.add(c);
      (w.fxs ??= []).push({ id: c.getAttribute("data-tipfx-effect"), at: Date.now() });
    }
    const body = norm(document.body.textContent);
    if (!w.arrive && ((w.text && body.includes(w.text)) || (has(body, [w.name, w.amount]) && deepest([w.name, w.amount]).length)))
      w.arrive = Date.now();
    if (!w.arrive) return;
    if (!w.plate && seen([w.name, w.amount])) w.plate = Date.now();
    if (!w.msg && w.text && body.includes(w.text) && seen([w.text])) w.msg = Date.now();
  }, 50);
  /* 地を暗くし、隅に時計を出す（録画で /tip の録画と突き合わせるため。押しどころには重ならない左下） */
  const put = () => {
    document.documentElement.style.background = "#3a4048";
    const d = document.createElement("div");
    d.style.cssText =
      "position:fixed;left:4px;bottom:4px;z-index:2147483647;font:11px/1.2 monospace;color:#fff;" +
      "background:rgba(0,0,0,.55);padding:2px 5px;border-radius:4px;pointer-events:none";
    document.body.appendChild(d);
    setInterval(() => {
      d.textContent = `${new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 22)} JST`;
    }, 100);
  };
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", put);
  else put();
}

/** アラートの見張りに、この回の名前・額・メッセージを置く */
const want = (page, yen, message) =>
  page.evaluate(
    (w) => {
      window.__want = w;
    },
    { name: LABEL.replace(/\s/g, ""), amount: String(yen), text: message.replace(/[\s,，、]/g, "") }
  );

/* ---------------------------------------------------------------- /tip */

/**
 * 面のログインを、**カスタムトークンで**置く（ポップアップは開かない）。
 *
 * 面は「この端末は一度ログインした」の印（`site/lib/auth.tsx` の `SIGNED_IN`）が無いと
 * firebase/auth を読まない。印と、Firebase の SDK が自分で置くログインの控え
 * （`firebase:authUser:<apiKey>:[DEFAULT]`。SDK は IndexedDB と localStorage の両方を見て、
 * 見つけたほうから IndexedDB へ移す）を置いてから開き直す。
 * トークンの引き替えは**面の上で**する（鍵がリファラで縛られていても通るように）
 */
/** カスタムトークンを ID トークンに替える窓口。面の上（`signIn`）と、面を開かない本番の口の確かめ（`liveSmoke`）と、
 * 非公開の問い合わせの確かめ（`tip_ask.mjs` が机の口を読む札を作る）が使う */
export const SIGN_IN_URL = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${API_KEY}`;

/**
 * カスタムトークンを ID トークンに替える。**面の上でも手元でも同じ1本**（`page.evaluate` に渡して面の上で回す）
 * @param {{token: string, url: string}} a トークンと窓口
 * @return {Promise<object>} `{ok, idToken, refreshToken, expiresIn}` か `{ok: false, status, code}`
 */
export async function exchangeToken({ token, url }) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, returnSecureToken: true }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.idToken) return { ok: false, status: r.status, code: String(j?.error?.message ?? "").slice(0, 40) };
  return { ok: true, idToken: j.idToken, refreshToken: j.refreshToken, expiresIn: Number(j.expiresIn) || 3600 };
}

export async function signIn(page, uid, token) {
  await page.goto(`${SITE}/tip`, { waitUntil: "domcontentloaded" });
  const got = await page.evaluate(exchangeToken, { token, url: SIGN_IN_URL });
  if (!got.ok) throw new Error(`カスタムトークンを引き替えられない（${got.status} ${got.code.replace(/[^A-Z_ ]/g, "")}）`);
  mask(got.idToken);
  mask(got.refreshToken);
  /* **試しの印が ID トークンに載っていなければ、ここで止める**（載っていないと、口は本番の鍵で支払い画面を作る） */
  if (!testerClaimed(got.idToken)) throw new Error(`ID トークンに ${TIP_TEST_CLAIM}: true が載っていない（払わない）`);
  const now = Date.now();
  await page.evaluate(
    ({ key, user }) => {
      localStorage.setItem(`firebase:authUser:${key}:[DEFAULT]`, JSON.stringify(user));
      localStorage.setItem("ayato-island-signedin", "1");
    },
    {
      key: API_KEY,
      user: {
        uid,
        displayName: LABEL,
        emailVerified: false,
        isAnonymous: false,
        providerData: [],
        stsTokenManager: {
          refreshToken: got.refreshToken,
          accessToken: got.idToken,
          expirationTime: now + got.expiresIn * 1000,
        },
        createdAt: String(now),
        lastLoginAt: String(now),
        apiKey: API_KEY,
        appName: "[DEFAULT]",
      },
    }
  );
  return got.idToken;
}

/**
 * ID トークンの中身に試しの印があるか。**中身は印字しない**（uid・メールが入っている）。
 * 署名はここでは確かめない（確かめるのは口。ここは「載ったか」を払う前に見るだけ）
 * @param {string} idToken ID トークン
 * @return {boolean} `tipTest` が真そのものなら true
 */
function testerClaimed(idToken) {
  try {
    const body = JSON.parse(Buffer.from(String(idToken).split(".")[1] ?? "", "base64url").toString("utf8"));
    return body?.[TIP_TEST_CLAIM] === true;
  } catch {
    return false;
  }
}

/** 数の欄。**字（aria-label）では探さない**（呼び名を替えた日に外れる。#1477 で「投げる額（円）」から替わった） */
export const AMOUNT = "input#tip-yen";

/**
 * `/tip` を開いて、額とメッセージの紙が出るまで待つ。出なければ、出た紙の見出しを添えて投げる。
 * `mark` は流れの動画の回の区切り（開いた・紙が出た）を控える
 */
export async function openForm(page, mark = () => {}) {
  await page.goto(`${SITE}/tip`, { waitUntil: "domcontentloaded" });
  mark("opened");
  try {
    await page.locator(AMOUNT).waitFor({ state: "visible", timeout: 30000 });
    mark("form");
  } catch {
    const h = await page.locator("section.tip-paper h2").first().textContent().catch(() => "");
    throw new Error(`入力の紙が出ない（出ていた紙: ${String(h || "なし").slice(0, 30)}）`);
  }
}

async function fillForm(page, yen, message) {
  await openForm(page);
  await page.locator(AMOUNT).fill(String(yen));
  await page.locator("textarea.tip-msg").fill(message);
}

/* ---------------------------------------------------------------- 流れの動画（¥1,000 の回）と、映さないもの */

/**
 * 支払いの画面の入力欄を、**ブラウザの中で**塗る・ぼかす（試しの面の context の init script。枠の中でも走る）。
 *
 * 効くのは stripe.com・stripe.network の面と枠だけ。
 *
 * - **塗る**: 値の入った欄・打っている欄（メール・カード番号・期限・CVC・名義・郵便番号）の上に、欄の形の板を重ねる。
 *   板は `<html>` の直下に置き（支払いの画面の React の木の外）、毎コマ欄の位置に合わせる（`position: fixed`。
 *   スクロールしても、位置を合わせてから描かれる）。押す・打つは邪魔しない（`pointer-events: none`）。
 *   2026-11-29 の2回目は、欄の要素に当てた `filter: blur(8px)` が、支払いの画面の作りで 0 近くに戻されていて
 *   （getComputedStyle で `blur(0.0008px)`。要素の見た目は支払いの画面が持っている）、絵の上では素のまま写っていた。
 *   だから要素の見た目には頼らず、**欄の場所**を上から塗る
 * - **ぼかす**: 欄の要素と、欄の外に字で出たメール・カード番号の形の字を持つ要素に `filter: blur()`（塗りの下の受け皿）
 *
 * 欄は開いた shadow root の中にもあるので辿る（1回目は light DOM しか見ず、届いていなかった）。
 * 欄は打つ前に出てきて、打つ前に欄へ入る（focus）ので、板は1字目より先に出ている。
 * 支払いの画面の CSP に止められないよう、`<style>` は足さずに要素の style を CSSOM で書く。
 * 打つ欄は `typeIn` も Playwright の locator（shadow root も辿る）で、打つ前と後にぼかす（`veilFields`。これも受け皿で、隠すのは板）
 */
export function stripeVeil() {
  let host = "";
  try {
    host = location.hostname;
  } catch {
    return;
  }
  if (!/(^|\.)stripe\.(com|network)$/.test(host)) return;
  /* 走ったかを、外から数えられるようにしておく（`veilProbe`） */
  window.__tipVeil = (window.__tipVeil || 0) + 1;
  const SKIP = /^(checkbox|radio|hidden|submit|button|image|reset|range|color|file)$/i;
  const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
  const CARD = /\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{2,4}/;
  const veil = (el) => {
    if (el.style.getPropertyValue("filter") !== "blur(8px)") el.style.setProperty("filter", "blur(8px)", "important");
  };
  /** 文書と、その中の開いた shadow root ぜんぶ */
  const roots = (root, out) => {
    out.push(root);
    for (const el of root.querySelectorAll("*")) if (el.shadowRoot) roots(el.shadowRoot, out);
    return out;
  };
  /** 塗る欄（見回りで足す）と、欄ごとの板 */
  const fields = new Set();
  const covers = new Map();
  window.__tipCover = () => [...covers.values()].filter((c) => c.style.display !== "none").length;
  const sweep = () => {
    const top = document.body || document.documentElement;
    if (!top) return;
    for (const r of roots(top, [])) {
      for (const el of r.querySelectorAll("input, textarea")) {
        if (el.tagName === "INPUT" && SKIP.test(el.type || "")) continue;
        veil(el);
        fields.add(el);
      }
      const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        const s = n.nodeValue || "";
        if (s.length < 200 && (EMAIL.test(s) || CARD.test(s)) && n.parentElement) veil(n.parentElement);
      }
    }
  };
  const place = () => {
    for (const el of fields) {
      let c = covers.get(el);
      let show = false;
      let r = null;
      if (el.isConnected) {
        let focused = false;
        try {
          focused = el.matches(":focus");
        } catch {
          /* 古い作り */
        }
        if (el.value || focused) {
          r = el.getBoundingClientRect();
          show = r.width > 4 && r.height > 4;
        }
      } else fields.delete(el);
      if (!show) {
        if (c && c.style.display !== "none") c.style.display = "none";
        continue;
      }
      if (!c) {
        c = document.createElement("div");
        c.setAttribute("aria-hidden", "true");
        c.style.cssText =
          "position:fixed;z-index:2147483647;pointer-events:none;border-radius:5px;" +
          "background:repeating-linear-gradient(135deg,#d5dae1 0 6px,#cbd1d9 6px 12px);display:none";
        (document.documentElement || document.body).appendChild(c);
        covers.set(el, c);
      }
      const box = `${Math.round(r.left + 2)},${Math.round(r.top + 2)},${Math.round(r.width - 4)},${Math.round(r.height - 4)}`;
      if (c.dataset.box !== box) {
        const [x, y, w, h] = box.split(",");
        Object.assign(c.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
        c.dataset.box = box;
      }
      if (c.style.display !== "block") c.style.display = "block";
    }
    requestAnimationFrame(place);
  };
  let queued = false;
  const soon = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      sweep();
    });
  };
  /* style の書き換えは数えない（板を毎コマ動かすので、数えると見回りが毎コマ走る） */
  new MutationObserver(soon).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["type", "class"] });
  setInterval(sweep, 150);
  soon();
  requestAnimationFrame(place);
}

/**
 * 1枚の面のコマを、**届いた時刻つきで** `dir` に残す（CDP の screencast。Playwright の録画とは別の口で、録画は止めない）。
 * 時刻は screencast が付ける壁の時計（epoch 秒。Node の `Date.now()` と同じ時計）。
 * 1/`FLOW_FPS` 秒の枠ごとに、いちばん新しいコマだけを書く（演出の山で速く届くコマは、同じ枠のぶんを捨てる）
 */
export async function startCam(ctx, page, dir, size) {
  mkdirSync(dir, { recursive: true });
  const cdp = await ctx.newCDPSession(page);
  const rows = [];
  const base = Date.now() / 1000;
  let pending = null;
  const flush = () => {
    if (!pending) return;
    const f = `${String(rows.length).padStart(6, "0")}.jpg`;
    writeFileSync(join(dir, f), Buffer.from(pending.data, "base64"));
    rows.push({ f, t: pending.t });
    pending = null;
  };
  cdp.on("Page.screencastFrame", (e) => {
    cdp.send("Page.screencastFrameAck", { sessionId: e.sessionId }).catch(() => null);
    const t = Number(e.metadata?.timestamp);
    if (!Number.isFinite(t)) return;
    const slot = Math.floor((t - base) * FLOW_FPS);
    if (pending && pending.slot !== slot) flush();
    pending = { slot, t, data: e.data };
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 85, maxWidth: size.width, maxHeight: size.height, everyNthFrame: 1 });
  return {
    async stop() {
      await cdp.send("Page.stopScreencast").catch(() => null);
      flush();
      await cdp.detach().catch(() => null);
      writeFileSync(join(dir, "frames.json"), JSON.stringify(rows));
      return { frames: rows.length, first: rows[0]?.t ?? null, last: rows.at(-1)?.t ?? null };
    },
  };
}

/** 2枚（`/tip` とアラート）のコマを撮り始める */
async function startCams(tipCtx, tip, alertCtx, alert) {
  const t = await startCam(tipCtx, tip, join(FLOW_DIR, "tip"), PHONE_VIEW);
  try {
    return { tip: t, alert: await startCam(alertCtx, alert, join(FLOW_DIR, "alert"), ALERT_VIEW) };
  } catch (e) {
    await t.stop();
    throw e;
  }
}

/** 撮り終える。**2回呼ばれても同じ**（止めたものは飛ばす）。コマの数と最初・最後の時刻を返す */
async function stopCams(cams) {
  const out = {};
  for (const k of ["tip", "alert"]) {
    const c = cams?.[k];
    if (!c) continue;
    cams[k] = null;
    out[k] = await c.stop().catch((e) => ({ error: why(e) }));
  }
  return out;
}

/** 要素を画面の真ん中（か頭）へ、なめらかに送る（流れの動画で、飛ばずに動いて見えるように） */
export async function glide(page, sel, block = "center") {
  const ok = await page
    .locator(sel)
    .first()
    .evaluate((e, b) => {
      e.scrollIntoView({ behavior: "smooth", block: b });
      return true;
    }, block)
    .catch(() => false);
  if (ok) await sleep(800);
}

/**
 * 流れの動画の回の入力。**人の速さで**: 開いた面を見る → 額のボタンを押す（無ければ欄に打つ）→ メッセージを1字ずつ。
 * 入る値は `fillForm` と同じ（額とメッセージ）。額のボタンで入らなかったら、欄に打ち直す
 */
async function fillFormSlow(page, yen, message, mark) {
  mark("open");
  await openForm(page, mark);
  await sleep(3500);
  await glide(page, ".tip-presets");
  const label = yen.toLocaleString("ja-JP");
  const preset = page
    .locator("button.tip-preset")
    .filter({ hasText: new RegExp(`^\\s*${label}\\D`) })
    .first();
  if (await preset.isVisible().catch(() => false)) await preset.click();
  const amount = page.locator(AMOUNT);
  if ((await amount.inputValue()).replace(/[,\s]/g, "") !== String(yen)) await amount.fill(String(yen));
  mark("amount");
  await sleep(1300);
  const box = page.locator("textarea.tip-msg");
  await glide(page, "textarea.tip-msg");
  await box.fill("");
  await box.pressSequentially(message, { delay: 120 });
  mark("message");
  await sleep(1300);
}

/** 流れの動画の回の最終確認の紙。見出しから「払う」まで、読む間を置いて送る */
async function readSlip(page, mark) {
  mark("check");
  await sleep(600);
  await glide(page, "section.tip-paper h2", "start");
  await sleep(4000);
  await glide(page, "button.tip-go");
  await sleep(1200);
  mark("pay");
}

/**
 * 支払いの画面の通貨の欄で、円を選ぶ（流れの動画の回だけ。日本で開いたときの形に揃える）。
 * 選べるのは字が「¥1,000」だけの押しどころ（支払うのボタンは選ばない）。選べなければ何もしない
 */
async function pickYen(page, yen) {
  const want = new RegExp(`^\\s*[¥￥]\\s*${yen.toLocaleString("en-US")}\\s*$`);
  for (const f of page.frames()) {
    const l = f
      .locator('button:not([type="submit"]), [role="radio"], [role="option"], label')
      .filter({ hasText: want })
      .first();
    if (await l.isVisible().catch(() => false)) {
      await l.click().catch(() => null);
      return "円を選んだ";
    }
  }
  return "選べなかった（そのまま）";
}

/**
 * 支払いの画面を頼んだ回の控え（頼んだ順）。`tapCheckout` が、返事を面に渡す前に書く。
 *
 * **面の返事を `response.json()` で後から読まない。** 面は返事を受けたその場で支払いの画面へ移るので、
 * 移ったあとは返事の中身が読めなくなる（2026-11-23 と 2026-11-28 の回は、これで「checkout 200」のまま
 * 払う前に止まっていた）。
 */
const taps = [];

/**
 * 面が口へ送った本文の演出（#1481）。本文に `effect` が**無ければ `null`**（100〜199 は送らない作り）、
 * あればその値（字でなければ JSON の字）。本文が読めなければ `undefined`
 */
const sentFx = (req) => {
  try {
    const b = JSON.parse(req.postData() ?? "");
    if (!b || typeof b !== "object") return undefined;
    if (!("effect" in b)) return null;
    return typeof b.effect === "string" ? b.effect : JSON.stringify(b.effect);
  } catch {
    return undefined;
  }
};

/** 支払いの画面を頼む口を、面に返す前に読む（中身は変えずにそのまま渡す）。URL はその場で伏せる。送った演出も控える */
export async function tapCheckout(ctx) {
  await ctx.route(
    (u) => u.href.startsWith(`${SITE}/island-api/tip/checkout`),
    async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      const t = { at: Date.now(), status: 0, url: "", error: null, fx: sentFx(route.request()) };
      taps.push(t);
      let resp;
      try {
        resp = await route.fetch();
      } catch {
        t.status = -1;
        return route.abort("failed");
      }
      const buf = await resp.body();
      let body = null;
      try {
        body = JSON.parse(buf.toString("utf8"));
      } catch {
        /* JSON でない返事 */
      }
      if (typeof body?.url === "string") {
        mask(body.url);
        t.url = body.url;
      }
      t.error = typeof body?.error === "string" ? body.error : null;
      t.status = resp.status();
      return route.fulfill({ response: resp, body: buf });
    }
  );
}

/** 頼んだ回（`n` 番目）の返事が来るまで待つ。`fx` は面が送った演出（`sentFx`） */
export async function tapAt(n, ms = 30000) {
  const end = Date.now() + ms;
  while (!(taps[n]?.status) && Date.now() < end) await sleep(100);
  const t = taps[n];
  return t?.status
    ? { status: t.status, body: { url: t.url || undefined, error: t.error ?? undefined }, fx: t.fx }
    : { status: 0, body: null, fx: t?.fx };
}

/** 応援所の演出の札を押して、選ばれた（`aria-pressed="true"`）のを見る。押せない・選ばれないなら false */
async function pickFx(page, id) {
  const tile = page.locator(`button.tip-fx-tile[data-fx="${id}"]`);
  try {
    await tile.click({ timeout: 10000 });
    await page.locator(`button.tip-fx-tile[data-fx="${id}"][aria-pressed="true"]`).waitFor({ state: "attached", timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/**
 * 回の演出の合否（#1481）。送った本文・台帳・アラートの板が、どれも期待（`fxWant`）と同じか。
 * アラートが出なかった回は、アラートを比べない（出たかどうかは別の確かめが落とす）
 */
function fxVerdict(r) {
  if (!("fxWant" in r)) return { ok: null, text: "—" };
  const name = (v) => (v === undefined ? "読めない" : v ?? "無し");
  const doc = r.doc ? r.doc.effect : undefined;
  const ok =
    r.fxPicked !== false &&
    r.fxSent === r.fxWant &&
    doc === r.fxWant &&
    (r.fxAlert === undefined || r.fxAlert === r.fxWant);
  const head = r.fxPick ? `${r.fxPick} を${r.fxPicked ? "押した" : "選べない"}・` : "";
  const alert = r.fxAlert === undefined ? "—" : name(r.fxAlert);
  return { ok, text: `${ok ? "○" : "❌"} 期待 ${name(r.fxWant)}（${head}送った ${name(r.fxSent)}・台帳 ${name(doc)}・アラート ${alert}）` };
}

/** 入力 → 最終確認 → 「払う」まで。口の返事（状態と中身）を返す。`onCheck` は最終確認の紙が出たところで呼ぶ（流れの動画の回の間） */
export async function pressPay(page, onCheck = null) {
  await toCheck(page);
  if (onCheck) await onCheck();
  const n0 = taps.length;
  await page.locator("button.tip-go").click();
  return tapAt(n0);
}

/** 入力の紙から、最終確認の紙へ（見出しの字ではなく、伝票が出たかで見る） */
export async function toCheck(page) {
  await page.locator("button.tip-go").click();
  await page.locator(".tip-slip").waitFor({ state: "visible", timeout: 15000 });
}

/**
 * 支払いの画面の Session の ID を拾う見張り。**画面の URL と、画面が出した要求の URL の両方**から拾う
 * （口が返す URL に ID が入っているとは限らない）。拾った ID はその場で伏せる
 */
export function watchSessions(page) {
  const ids = [];
  const grab = (u) => {
    for (const m of String(u).matchAll(/cs_(?:test|live)_[A-Za-z0-9]+/g)) {
      mask(m[0]);
      if (!ids.includes(m[0])) ids.push(m[0]);
    }
  };
  const onReq = (r) => {
    try {
      if (new URL(r.url()).hostname.endsWith("stripe.com")) grab(r.url());
    } catch {
      /* data: など */
    }
  };
  const onNav = (f) => {
    if (f === page.mainFrame()) grab(f.url());
  };
  page.on("request", onReq);
  page.on("framenavigated", onNav);
  return {
    ids,
    grab,
    stop() {
      page.off("request", onReq);
      page.off("framenavigated", onNav);
    },
  };
}

/** ID が拾えるまで待つ。拾えなければ空 */
export async function sessionOf(w, ms) {
  const end = Date.now() + ms;
  while (!w.ids.length && Date.now() < end) await sleep(200);
  return w.ids[0] ?? "";
}

/** 支払いの画面の URL の形（ホストと道の段。**長い段は字数だけ**。ID を出さない） */
function shapeOf(u) {
  try {
    const x = new URL(u);
    const segs = x.pathname.split("/").filter(Boolean).map((p) => (p.length > 16 ? `<${p.slice(0, 3)}…${p.length}字>` : p));
    return `${x.hostname}/${segs.join("/")}${x.hash ? " #…" : ""}`;
  } catch {
    return "URL でない";
  }
}

/**
 * いま `/tip` が出している紙。`data-view`（戻ってきた紙。`components/tip/TipBack.tsx`）を見る。
 * **前の画面（`?done=1` だけで出す紙）は `data-view` を持たない**ので、「届きました」の字でも見る
 */
export async function screenOf(page) {
  return page
    .evaluate(() => {
      const sec = document.querySelector("main section.tip-paper") ?? document.querySelector("section.tip-paper");
      const view = sec?.getAttribute("data-view") ?? "";
      const text = (sec?.textContent ?? "").replace(/\s+/g, "");
      /* 入力の紙か、**押せる**最終確認の紙（ブラウザの戻るで、控えから最終確認の紙のまま戻ってくることがある） */
      const go = document.querySelector("button.tip-go");
      const form =
        !!document.querySelector("input#tip-yen") ||
        (!!document.querySelector(".tip-slip") && !!go && !go.disabled);
      return { view, done: view === "recorded" || text.includes("届きました"), form };
    })
    .catch(() => ({ view: "", done: false, form: false }));
}

/**
 * 紙を見張る。`until(s)` が真になるか時間切れまで、150ms ごとに見る。**途中で一度でも「届きました」が出たら**覚える
 * （でたらめの session で、一瞬だけ出て消える形も赤にする）
 */
export async function watchScreen(page, until, ms) {
  const t0 = Date.now();
  const views = [];
  let doneAt = null;
  let last = null;
  while (Date.now() - t0 < ms) {
    last = await screenOf(page);
    if (last.view && views[views.length - 1] !== last.view) views.push(last.view);
    if (last.done && doneAt === null) doneAt = Date.now();
    if (until(last)) break;
    await sleep(150);
  }
  return { last, views, doneAt, at: Date.now() };
}

/** 入力の紙に、打ちかけの額とメッセージがそのまま出ているか（**値は印字しない**。合っているかだけ） */
async function draftShown(page, yen, message) {
  return page
    .evaluate(
      ({ yen, message }) => {
        const a = document.querySelector("input#tip-yen");
        const m = document.querySelector("textarea.tip-msg");
        if (a && m) return a.value.replace(/[,\s]/g, "") === yen && m.value === message;
        /* 最終確認の紙なら、伝票の額とメッセージ */
        const sy = document.querySelector(".tip-slip-yen dd");
        const sm = document.querySelector(".tip-slip-msg dd");
        return !!sy && !!sm && sy.textContent.replace(/[¥,\s円]/g, "") === yen && sm.textContent === message;
      },
      { yen, message }
    )
    .catch(() => false);
}

/** `GET /tip/status` を、その人の合言葉で1回聞く（`session` は伏せてある） */
export async function tipStatus(cs, idToken) {
  try {
    const r = await fetch(`${SITE}/island-api/tip/status?session=${encodeURIComponent(cs)}`, {
      headers: { authorization: `Bearer ${idToken}`, "cache-control": "no-cache" },
    });
    return { status: r.status, body: await r.json().catch(() => null) };
  } catch {
    return { status: 0, body: null };
  }
}

/* ---------------------------------------------------------------- Stripe の支払い画面 */

/** 候補のうち、見えている最初のもの。無ければ null */
async function firstVisible(page, sels, ms) {
  const end = Date.now() + ms;
  do {
    /* 支払いの画面の欄は、枠（iframe）の中に置かれることがある。**枠ぜんぶ**から探す */
    for (const f of page.frames()) {
      for (const s of sels) {
        const l = f.locator(s).first();
        if (await l.isVisible().catch(() => false)) return l;
      }
    }
    await sleep(200);
  } while (Date.now() < end);
  return null;
}

/** CAPTCHA の問いが**画面に出ている**か（見えない hCaptcha の枠は数えない） */
async function captchaShown(page) {
  for (const f of page.frames()) {
    if (!/captcha/i.test(f.url())) continue;
    try {
      const el = await f.frameElement();
      /* **人の目に見えているか**で決める。支払いの画面は見えない hCaptcha の枠を、大きさを持ったまま
         画面の外・不透明度 0 で置いている（2026-11-28 の回は、これを「出た」と読んで払う前に止まった。
         録画には問いが1度も写っていない）。画面の中にあって、祖先ぜんぶの不透明度の積が 0.1 を超えるときだけ */
      const seen = await el.evaluate((e) => {
        const r = e.getBoundingClientRect();
        if (r.width < 100 || r.height < 100) return null;
        if (r.bottom <= 0 || r.right <= 0 || r.top >= innerHeight || r.left >= innerWidth) return null;
        let o = 1;
        for (let x = e; x && x.nodeType === 1; x = x.parentElement) {
          const cs = getComputedStyle(x);
          if (cs.display === "none" || cs.visibility === "hidden") return null;
          o *= parseFloat(cs.opacity || "1");
        }
        return o > 0.1 ? `${Math.round(r.width)}x${Math.round(r.height)}` : null;
      });
      if (seen) {
        let host = "";
        try {
          host = new URL(f.url()).hostname;
        } catch {
          /* about:blank */
        }
        result.notes.push(`CAPTCHA の枠が見えた: ${host} ${seen}`);
        return true;
      }
    } catch {
      /* 枠が消えた */
    }
  }
  return false;
}

/** 欄が見つからなかったときに残す、画面の形（**入力した値は入れない**。欄の id・name・種類だけ） */
async function formShape(page) {
  const out = [];
  for (const f of page.frames()) {
    let host = "";
    try {
      host = new URL(f.url()).hostname;
    } catch {
      /* about:blank */
    }
    const rows = await f
      .evaluate(() =>
        [...document.querySelectorAll("input,select,button")]
          .filter((e) => e.offsetParent !== null)
          .slice(0, 30)
          .map((e) =>
            [e.tagName.toLowerCase(), e.id && `#${e.id}`, e.name && `name=${e.name}`, e.type, e.getAttribute("autocomplete"), e.dataset?.testid]
              .filter(Boolean)
              .join(" ")
          )
      )
      .catch(() => []);
    if (rows.length) out.push(`[${host || "?"}]`, ...rows);
  }
  return out.slice(0, 80);
}

/** 払い終わって `/tip?session=…` に戻ったか（`done=1` は口が外す日が来る。`session` で見る） */
const backOnTip = (u) => {
  try {
    const x = new URL(u);
    return !x.hostname.endsWith("stripe.com") && x.pathname.replace(/\/+$/, "") === "/tip" && /^cs_/.test(x.searchParams.get("session") ?? "");
  } catch {
    return false;
  }
};

/** 戻り先（`success_url`）を開かせない。**払った直後にタブを閉じた**のと同じ（戻り先の画面は1度も口に聞かない） */
async function blockReturn(page) {
  const hit = { n: 0 };
  await page.route(
    (u) => !u.hostname.endsWith("stripe.com") && u.pathname.replace(/\/+$/, "") === "/tip" && u.searchParams.has("session"),
    (r) => {
      hit.n += 1;
      return r.abort();
    }
  );
  return hit;
}

/** 支払いの画面のホストか（ぼかす面と枠） */
const onStripe = (f) => {
  try {
    return /(^|\.)stripe\.(com|network)$/.test(new URL(f.url()).hostname);
  } catch {
    return false;
  }
};
/** 支払いの画面の入力欄（打つ欄と、打った値が残る欄） */
const FIELD = 'input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="submit"]):not([type="button"])';
const BLUR = (e) => e.style.setProperty("filter", "blur(8px)", "important");

/**
 * 打つ。打つ前と後に、その欄へぼかしを直に当てる（Playwright の locator は開いた shadow root も辿る）。
 * これは受け皿で、字を隠すのは `stripeVeil` の板（支払いの画面は、欄の要素に当てた blur を 0 近くに戻す）
 */
const typeIn = async (l, text, delay = 25) => {
  await l.evaluate(BLUR).catch(() => null);
  await l.click();
  await l.pressSequentially(text, { delay });
  await l.evaluate(BLUR).catch(() => null);
};

/** 支払いの画面の欄ぜんぶに、ぼかしを直に当てる（`typeIn` の外で値が入った欄の受け皿。隠すのは `stripeVeil` の板） */
async function veilFields(page) {
  for (const f of page.frames().filter(onStripe)) {
    await f
      .locator(FIELD)
      .evaluateAll((els, blur) => els.forEach((e) => e.style.setProperty("filter", blur, "important")), "blur(8px)")
      .catch(() => null);
  }
}

/**
 * 塗り・ぼかしが効いているかの控え（流れの動画の回）。枠ごとに、見回りが走ったか・欄の数・値のある欄・
 * そのうちぼけている欄・出ている板の数。値のある最初の欄について、その場所のいちばん上の要素と、欄の見た目の値も控える
 * （欄の字を欄とは別に描いている作りを、次に直す人が読めるように）。**値そのものは読まない**
 */
async function veilProbe(page) {
  const out = [];
  for (const f of page.frames().filter(onStripe)) {
    const script = await f.evaluate(() => window.__tipVeil ?? 0).catch(() => null);
    const covers = await f.evaluate(() => (typeof window.__tipCover === "function" ? window.__tipCover() : null)).catch(() => null);
    const rows = await f
      .locator(FIELD)
      .evaluateAll((els) =>
        /* blur は 1px 以上で数える（支払いの画面は当てた blur を 0 近くに戻す。`blur(0.0008px)` を「ぼけている」と数えない） */
        els.map((e) => ({ v: !!e.value, b: Number((/blur\(([\d.]+)px\)/.exec(getComputedStyle(e).filter) ?? [])[1] ?? 0) >= 1 }))
      )
      .catch(() => []);
    const hit = await f
      .locator(FIELD)
      .evaluateAll((els) => {
        const e = els.find((x) => x.value);
        if (!e) return null;
        const d = (x) =>
          x
            ? `${x.tagName.toLowerCase()}${x.id ? `#${x.id}` : ""}${typeof x.className === "string" && x.className.trim() ? `.${x.className.trim().split(/\s+/).slice(0, 3).join(".")}` : ""}`
            : null;
        const r = e.getBoundingClientRect();
        const root = e.getRootNode();
        const at = (root.elementFromPoint ? root : document).elementFromPoint(r.left + 10, r.top + r.height / 2);
        const cs = getComputedStyle(e);
        const chain = [];
        for (let x = e.parentElement, i = 0; x && i < 4; x = x.parentElement, i++) {
          const s = getComputedStyle(x);
          chain.push(`${d(x)} filter=${s.filter} opacity=${s.opacity}`);
        }
        return {
          input: d(e),
          at: d(at),
          same: at === e,
          inShadow: root !== document,
          opacity: cs.opacity,
          color: cs.color,
          textFill: cs.webkitTextFillColor,
          filter: cs.filter,
          chain,
        };
      })
      .catch(() => null);
    out.push({
      host: new URL(f.url()).hostname,
      script,
      fields: rows.length,
      filled: rows.filter((x) => x.v).length,
      filledBlurred: rows.filter((x) => x.v && x.b).length,
      covers,
      ...(hit ? { hit } : {}),
    });
  }
  return out;
}

/**
 * テストカードで払う。押した時刻（`t0`）と、どう終わったかを返す。
 * **CAPTCHA が出たら解かずに `captcha` で返す**。
 * `flow`（流れの動画の回）を渡すと、打つ前に円を選び（`pickYen`）、押す前に埋めた画面を見る間を置く。
 * `cue(欄, 名前)` を渡すと、欄に打つ前と「支払う」を押す前に呼ぶ（端末別の動画が、押すところを丸で示す。`tip_devices.mjs`）。
 * 名前は email・card・exp・cvc・name・postal・submit
 */
export async function payOnStripe(page, email, shotBase, leave = null, flow = null, cue = null) {
  const show = async (l, k) => {
    if (cue) await cue(l, k).catch(() => null);
  };
  const failed = async (outcome) => {
    await page.screenshot({ path: `${shotBase}-${outcome}.png` }).catch(() => null);
    return { outcome, shape: await formShape(page) };
  };
  const emailBox = await firstVisible(
    page,
    ["#email", 'input[name="email"]', 'input[type="email"]', 'input[autocomplete="email"]'],
    30000
  );
  if (!emailBox) return failed("no-form");
  await veilFields(page);
  /* 通貨を選ぶ欄（Adaptive Pricing。runner は米国にいるのでドルが先に選ばれる）は、ふだんは触らない。
     ドルで払っても、Session と支払いの額は円のまま（Stripe の説明「integration currency and amount」）。
     口が書く額も円で、合格の線（額が合う）はそのまま当てられる。
     流れの動画の回だけは、日本で開いたときの形に揃えて円を選ぶ（`pickYen`。選べなければそのまま） */
  if (flow) {
    await sleep(1500);
    flow.currency = await pickYen(page, flow.yen);
    await sleep(1500);
  }
  /* 流れの動画の回は、人が打つ速さに寄せる（見て分かるように） */
  const d = flow ? 60 : 25;
  await show(emailBox, "email");
  await typeIn(emailBox, email, d);
  const CARD = ["#cardNumber", 'input[name="cardNumber"]', 'input[name="number"]', 'input[autocomplete="cc-number"]'];
  let card = await firstVisible(page, CARD, 4000);
  if (!card) {
    /* 支払い方法が畳まれているとき（カードの行を開く） */
    const opener = await firstVisible(
      page,
      ['[data-testid="card-accordion-item-button"]', "#payment-method-accordion-item-title-card", 'button:has-text("カード")'],
      3000
    );
    if (opener) await opener.click().catch(() => null);
    card = await firstVisible(page, CARD, 8000);
  }
  if (!card) return failed("no-card");
  await show(card, "card");
  await typeIn(card, "4242424242424242", d);
  const exp = await firstVisible(page, ["#cardExpiry", 'input[name="cardExpiry"]', 'input[name="expiry"]', 'input[autocomplete="cc-exp"]'], 5000);
  const cvc = await firstVisible(page, ["#cardCvc", 'input[name="cardCvc"]', 'input[name="cvc"]', 'input[autocomplete="cc-csc"]'], 5000);
  if (!exp || !cvc) return failed("no-card");
  /* 期限は先の月（2年後の12月） */
  const yy = String((new Date().getUTCFullYear() + 2) % 100).padStart(2, "0");
  await show(exp, "exp");
  await typeIn(exp, `12${yy}`, d);
  await show(cvc, "cvc");
  await typeIn(cvc, "123", d);
  const holder = await firstVisible(page, ["#billingName", 'input[name="billingName"]', 'input[autocomplete="cc-name"]'], 2000);
  if (holder) {
    await show(holder, "name");
    await typeIn(holder, "Tip E2E", d);
  }
  /* 請求先の国。日本にする（郵便番号が要らなくなる）。選べなければ、出ている国の形で郵便番号を入れる */
  const country = await firstVisible(
    page,
    ["select#billingCountry", 'select[name="billingCountry"]', 'select[name="country"]', 'select[autocomplete="country"]'],
    1500
  );
  let land = "";
  if (country) {
    await country.selectOption("JP").catch(() => null);
    land = await country.inputValue().catch(() => "");
  }
  const postal = await firstVisible(
    page,
    ["#billingPostalCode", 'input[name="billingPostalCode"]', 'input[name="postalCode"]', 'input[autocomplete="postal-code"]'],
    800
  );
  if (postal) {
    await show(postal, "postal");
    await typeIn(postal, land === "JP" ? "1000001" : "10001", d);
  }
  /* Link に情報を残す欄が立っていたら倒す（立っていると電話番号を求められる） */
  const keep = page.locator("#enableStripePass").first();
  if (await keep.isChecked().catch(() => false)) await keep.uncheck().catch(() => null);
  const submit = await firstVisible(
    page,
    ['button[data-testid="hosted-payment-submit-button"]', "button.SubmitButton", 'button[type="submit"]'],
    5000
  );
  if (!submit) return failed("no-submit");
  if (await captchaShown(page)) {
    await page.screenshot({ path: `${shotBase}-captcha.png` }).catch(() => null);
    return { outcome: "captcha" };
  }
  await veilFields(page);
  await page.screenshot({ path: `${shotBase}-stripe.png` }).catch(() => null);
  if (flow) {
    flow.veil = await veilProbe(page);
    await submit.scrollIntoViewIfNeeded().catch(() => null);
    await sleep(1500);
  }
  await show(submit, "submit");
  const t0 = Date.now();
  await submit.click();
  while (Date.now() - t0 < 90000) {
    /* 戻り先を止めてある回（タブを閉じる）は、Stripe が戻り先へ送り出した時点で「払い終わった」 */
    if (leave && leave.n > 0) return { outcome: "left", t0, back: Date.now() };
    /* 戻り先のホストは口が決める（`tip.ts` の `originOf`）。面の入口と違うホストに戻っても「戻った」と読む */
    if (backOnTip(page.url())) return { outcome: "done", t0, back: Date.now() };
    if (await captchaShown(page)) {
      await page.screenshot({ path: `${shotBase}-captcha.png` }).catch(() => null);
      return { outcome: "captcha", t0 };
    }
    await sleep(200);
  }
  await page.screenshot({ path: `${shotBase}-stuck.png` }).catch(() => null);
  const alerts = await page
    .locator('[role="alert"]')
    .allTextContents()
    .catch(() => []);
  return { outcome: "stuck", t0, alerts: alerts.map((s) => s.trim().slice(0, 60)).filter(Boolean).slice(0, 3) };
}

/** `islandSiteTips/{cs}` が書かれるまで待つ */
export async function waitSiteTip(cs, ms) {
  const ref = db.collection("islandSiteTips").doc(cs);
  const end = Date.now() + ms;
  do {
    const s = await ref.get();
    if (s.exists) return s.data();
    await sleep(300);
  } while (Date.now() < end);
  return null;
}

/** アラートの見張りが、見えた時刻を書くまで待つ */
async function waitAlert(page, until) {
  let w = null;
  do {
    w = await page.evaluate(() => window.__want).catch(() => null);
    if (w?.plate && w?.msg) return w;
    await sleep(200);
  } while (Date.now() < until);
  return w;
}

/* ---------------------------------------------------------------- 本体 */

/** 2枚を閉じて、録画を `pub/` に置く。**2回呼ばれても同じ**（閉じたものは飛ばす） */
async function saveVideos(open) {
  for (const [ctx, page, name] of [
    ["tipCtx", "tip", "tip.webm"],
    ["alertCtx", "alert", "alert.webm"],
  ]) {
    if (!open[ctx]) continue;
    const c = open[ctx];
    open[ctx] = null;
    await c.close().catch(() => null);
    await open[page]
      ?.video()
      ?.saveAs(join(PUB, name))
      .catch((e) => result.notes.push(`録画（${name}）を残せなかった: ${why(e)}`));
  }
}

/** 本番の口の確かめの合否の名前（表の行と、回さなかったときの控えで同じ字） */
const LIVE_CHECK = "本番の口: 印の無い人の支払い画面が cs_live_（開かない・払わない）";

/**
 * 本番の口の確かめ（頭の 8）。印（`tipTest`）の無い試しの人で支払い画面を1枚作り、**Session の ID の頭だけ**を見る。
 * 画面は開かない・払わない。ID・URL・トークンは見つけたその場で伏せ、印字するのは頭の字（`cs_live_`・`cs_test_`）だけ。
 * **落ちても片づける**（試しの人と1日の枠）
 */
async function liveSmoke() {
  const uidL = `tip-e2e-${randomBytes(6).toString("hex")}`;
  mask(uidL);
  const startedMs = Date.now();
  try {
    await makeTester(uidL, false);
    const token = await auth.createCustomToken(uidL);
    mask(token);
    const got = await exchangeToken({ token, url: SIGN_IN_URL });
    if (!got.ok) throw new Error(`カスタムトークンを引き替えられない（${got.status} ${got.code.replace(/[^A-Z_ ]/g, "")}）`);
    mask(got.idToken);
    mask(got.refreshToken);
    /* 印が載っていれば、口はテストの鍵で作る（本番の口を見たことにならない） */
    if (testerClaimed(got.idToken)) throw new Error(`印の無いはずの人の ID トークンに ${TIP_TEST_CLAIM} が載っている`);
    const attempt = `live-smoke-${randomBytes(12).toString("hex")}`;
    const co = await postJson("/island-api/tip/checkout", { yen: ROUNDS[0], message: "", attempt }, got.idToken);
    const url = typeof co.body?.url === "string" ? co.body.url : "";
    mask(url);
    const cs = url.match(/\/(cs_(?:live|test)_[A-Za-z0-9]+)/)?.[1] ?? "";
    mask(cs);
    const head = cs.startsWith("cs_live_") ? "cs_live_" : cs.startsWith("cs_test_") ? "cs_test_" : null;
    const err = typeof co.body?.error === "string" ? co.body.error.replace(/[^a-z ]/g, "").slice(0, 30) : null;
    result.legs.live = { status: co.status, head, error: err };
    check(LIVE_CHECK, co.status === 200 && head === "cs_live_", `${co.status} ${head ?? err ?? "ID が拾えない"}`);
  } catch (e) {
    result.legs.live = { status: null, head: null, error: why(e) };
    check(LIVE_CHECK, false, why(e));
  } finally {
    const days = [...new Set([utcDay(startedMs), utcDay(Date.now())])];
    await dropTester(uidL, days).catch((e) => result.notes.push(`本番の口を見た試しの人を消せなかった: ${why(e)}`));
    check("本番の口を見た試しの人が残っていない（islandUsers・Auth）", await testerGone(uidL).catch(() => false));
  }
}

const sec = (ms) => (typeof ms === "number" && Number.isFinite(ms) ? `${(ms / 1000).toFixed(2)}s` : "—");

async function main() {
  mkdirSync(PUB, { recursive: true });
  if (!API_KEY || !CHANNEL) {
    result.stopped = "公開の識別子が読めない（site/lib/firebase.ts・site/content/site.ts）";
    return 2;
  }
  /* 試しの端末の印が無い箱で本番の面を開くと、応援所の道のりの数に混ざる（決定の記録 0037） */
  if (!TEST_PREFIX) {
    result.stopped = "試しの端末の頭が読めない（functions/src/steps.ts の TEST_DEVICE）";
    return 2;
  }
  initAdmin();

  const owners = await ownerKeys();
  result.notes.push(`本番の合言葉: ${owners.length}本（値は出さない）`);
  const before = await snapshot(owners);
  const stepsDay = jstDay(Date.now());
  const stepsBefore = await stepCounts(db, stepsDay);
  say("回す前の数を控えた");

  const tk = await testAlertbox(owners);
  result.notes.push(tk.made ? "テスト用の合言葉を作って書いた" : "テスト用の合言葉はもう在った");
  const testSeq0 = await feedSeq(tk.key);

  const stale = await leftovers();
  if (stale.length) {
    await Promise.all(stale.map((u) => dropTester(u, [utcDay(Date.now()), utcDay(Date.now() - 864e5)])));
    result.notes.push(`前の回の試しの人を ${stale.length}人 片づけた`);
  }

  const startedMs = Date.now();
  const uid = `tip-e2e-${randomBytes(6).toString("hex")}`;
  mask(uid);
  /** 2人目の試しの人（よその人の session を開く足）。作ったら終わりに消す */
  let uidB = null;
  /** タブを閉じる足で払えた回（アラートの seq の数え合わせに足す） */
  let closedPaid = 0;
  let marker = null;
  let browser = null;
  /** 録画を持つ2枚。**落ちても**閉じて録画を残す（finally） */
  const open = { tipCtx: null, alertCtx: null, tip: null, alert: null };
  /** 流れの動画の回のコマ（2枚ぶん）。**落ちても**止めて書き残す（finally） */
  let cams = null;
  let exit = 0;
  try {
    await makeTester(uid);
    say("試しの人を作った（admin なし・名前も顔も出さない・試しの印 tipTest つき）");
    /* 住人に載っていないか（いる間に見る） */
    const during = await getJson("/island-api/state");
    const rs = Array.isArray(during.body?.residents) ? during.body.residents : null;
    const named = rs ? rs.filter((r) => String(r?.name ?? "").includes(LABEL)).length : null;
    check(
      "試しの人が島の住人に出ない",
      rs !== null && before.residents !== null ? rs.length === before.residents.length && named === 0 : null,
      rs ? `住人 ${before.residents?.length ?? "?"}→${rs.length}人・ためしの名前 ${named}件` : `/state ${during.status}`
    );

    const token = await auth.createCustomToken(uid);
    mask(token);
    const exe = chromePath();
    browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), headless: true });
    const ver = browser.version().split(".")[0];
    /* 面は phone の幅で開く（投げる人のほとんどはスマホ）。UA から Headless の字だけ外す */
    const phoneUA = `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${ver}.0.0.0 Mobile Safari/537.36`;
    const tipCtx = (open.tipCtx = await tipContext(browser, {
      viewport: PHONE_VIEW,
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: "ja-JP",
      timezoneId: "Asia/Tokyo",
      userAgent: phoneUA,
      recordVideo: { dir: join(OUT, "video-tip"), size: PHONE_VIEW },
    }));
    const alertCtx = (open.alertCtx = await tipContext(browser, {
      viewport: ALERT_VIEW,
      locale: "ja-JP",
      timezoneId: "Asia/Tokyo",
      recordVideo: { dir: join(OUT, "video-alert"), size: ALERT_VIEW },
    }));
    await alertCtx.addInitScript(alertWatch);
    /* 支払いの画面の欄は、ブラウザの中で塗ってから撮る（録画・絵・流れの動画のどれにも素のまま写さない） */
    await tipCtx.addInitScript(stripeVeil);
    await tapCheckout(tipCtx);
    const tip = (open.tip = await tipCtx.newPage());
    const alert = (open.alert = await alertCtx.newPage());
    /* アラートが**出始めた**時刻。面のログ（`lib/log.ts` の `sendLog` が console に出す1行の JSON）の
       `notificationDisplayed` を拾う（`functions/src/alertLog.ts` の `ALERT_LOG_EVENTS` と同じ名前。
       `tools/sprites/alert-perf.mjs` も同じ1行を読む）。**中身は印字しない**（名前・メッセージが入っている）。
       控えるのは時刻と額だけ */
    const shownAt = [];
    alert.on("console", (m) => {
      const t = m.text();
      if (!t.includes("notificationDisplayed")) return;
      try {
        const j = JSON.parse(t);
        if (j?.event !== "notificationDisplayed") return;
        const d = j.data ?? {};
        shownAt.push({ at: Date.now(), yen: Number(d.amount ?? d.jpy) });
      } catch {
        /* JSON でない1行 */
      }
    });
    /* Stripe の画面へ移った回数（対照で 0 のはず） */
    let toStripe = 0;
    tip.on("framenavigated", (f) => {
      if (f !== tip.mainFrame()) return;
      try {
        if (new URL(f.url()).hostname.endsWith("stripe.com")) toStripe++;
      } catch {
        /* about:blank */
      }
    });

    const idToken = await signIn(tip, uid, token);
    await openForm(tip);
    say("面にログインした（入力の紙が出た）");

    /* ---- 対照1: 禁止ワード ---- */
    marker = await addNgMarker();
    mask(marker.word);
    {
      const n0 = toStripe;
      await fillForm(tip, 100, `ためし ${marker.word}`);
      const r = await pressPay(tip);
      const shown = await tip
        .locator("#tip-msg-fail")
        .waitFor({ state: "visible", timeout: 10000 })
        .then(() => true)
        .catch(() => false);
      await sleep(1500);
      result.controls.ng = { status: r.status, error: r.body?.error ?? null, url: !!r.body?.url, toStripe: toStripe - n0, shown };
      check(
        "対照: 禁止ワード → 払う前に 400 ng word",
        r.status === 400 && r.body?.error === "ng word" && !r.body?.url && toStripe === n0 && shown,
        `${r.status} ${r.body?.error ?? "-"}・Stripe へ ${toStripe - n0}回・面の1行 ${shown ? "出た" : "出ない"}`
      );
    }
    await removeNgMarker(marker);
    marker = null;

    /* ---- 対照2: 額 99 ---- */
    {
      const n0 = toStripe;
      await fillForm(tip, 99, "");
      const disabled = await tip.locator("button.tip-go").isDisabled();
      await sleep(1000);
      const r = await postJson("/island-api/tip/checkout", { yen: 99, message: "" }, idToken);
      result.controls.yen99 = { status: r.status, error: r.body?.error ?? null, url: !!r.body?.url, toStripe: toStripe - n0, disabled };
      check(
        "対照: 額 99 → 400（面は押せない）",
        r.status === 400 && !r.body?.url && toStripe === n0 && disabled,
        `${r.status} ${r.body?.error ?? "-"}・Stripe へ ${toStripe - n0}回・面のボタン ${disabled ? "押せない" : "押せる"}`
      );
    }

    /* ---- 3回払う ---- */
    /** 払えた Session の ID（伏せてある。**result には入れない**——result.json は公開の枝に載る） */
    const paidIds = [];
    let alertOpened = false;
    for (let i = 0; i < ROUNDS.length; i++) {
      const yen = ROUNDS[i];
      const message = `島の投げ銭のためし（${i + 1}/${ROUNDS.length}）`;
      const row = { yen };
      result.rounds.push(row);
      const shot = join(PUB, `round${i + 1}-${yen}`);
      /* 流れの動画の回だけ、2枚の面のコマを時刻つきで残し、人の速さで押す（区切りの時刻は flow.marks。epoch ms） */
      const flow = yen === FLOW_YEN ? { yen, marks: {}, currency: null, cams: null } : null;
      const mark = (k) => {
        if (flow) flow.marks[k] = Date.now();
      };
      if (flow) {
        result.flow = flow;
        cams = await startCams(tipCtx, tip, alertCtx, alert).catch((e) => {
          result.notes.push(`流れの動画のコマを撮り始められなかった: ${why(e)}`);
          return null;
        });
        mark("cam");
      }

      /* アラート画面を開き直す（前の回のアラートが列に残って、次の回を待たせないように） */
      if (!alertOpened) {
        await alert.goto(`${SITE}/alertbox?k=${tk.key}`, { waitUntil: "domcontentloaded" });
        alertOpened = true;
      } else {
        await alert.reload({ waitUntil: "domcontentloaded" });
      }
      mark("alert");
      const alertAt = Date.now();
      await want(alert, yen, message);

      if (flow) await fillFormSlow(tip, yen, message, mark);
      else await fillForm(tip, yen, message);
      /* 配信の演出（#1481）: 札を押す回は、額を入れたあと・「内容を確認する」の前に押す */
      row.fxWant = fxWant(yen);
      row.fxPick = FX_PICK[yen] ?? null;
      if (row.fxPick) row.fxPicked = await pickFx(tip, row.fxPick);
      const ws = watchSessions(tip);
      const r = await pressPay(tip, flow ? () => readSlip(tip, mark) : null);
      row.fxSent = r.fx;
      const url = typeof r.body?.url === "string" ? r.body.url : "";
      mask(url);
      ws.grab(url);
      if (r.status !== 200 || !url) {
        ws.stop();
        row.outcome = `checkout ${r.status} ${r.body?.error ?? ""}`.trim();
        exit = 1;
        break;
      }
      if (!result.urlShape) result.urlShape = shapeOf(url);
      await tip.waitForURL((u) => u.hostname.endsWith("stripe.com"), { timeout: 30000 });
      mark("stripe");
      const cs = await sessionOf(ws, 15000);
      if (!cs) {
        ws.stop();
        /* **本番の鍵かどうか分からない。払わない。** */
        result.stopped = `支払いの画面の Session の ID を拾えなかった（URL の形: ${shapeOf(url)}）ので、払わずに止めた`;
        exit = 2;
        break;
      }
      if (cs.startsWith("cs_live_")) {
        ws.stop();
        /* **本番の鍵だった。払わない。** 支払い画面は放っておけば切れる */
        result.stopped = "支払い画面が本番（cs_live_）だったので、払わずに止めた";
        exit = 2;
        break;
      }
      const wait = ALERT_SETTLE_MS - (Date.now() - alertAt);
      if (wait > 0) await sleep(wait);

      const email = `tip-e2e-${randomBytes(4).toString("hex")}@example.com`;
      mask(email);
      const paid = await payOnStripe(tip, email, shot, null, flow);
      ws.stop();
      if (flow) {
        flow.marks.submit = paid.t0 ?? null;
        flow.marks.back = paid.back ?? null;
      }
      row.outcome = paid.outcome;
      if (paid.shape) row.shape = paid.shape;
      if (paid.alerts) row.alerts = paid.alerts;
      if (paid.outcome === "captcha") {
        result.stopped = "Stripe の支払い画面で CAPTCHA が出た（解かずに止めた）";
        exit = 2;
        break;
      }
      if (paid.outcome !== "done" && paid.outcome !== "stuck") {
        result.stopped = `Stripe の支払い画面を埋められない（${paid.outcome}）`;
        exit = 2;
        break;
      }
      /* 戻り先の `session` が、支払いの画面の ID と同じか */
      const backCs = (() => {
        try {
          return new URL(tip.url()).searchParams.get("session") ?? "";
        } catch {
          return "";
        }
      })();
      mask(backCs);
      row.sameSession = paid.outcome === "done" ? backCs === cs : null;
      paidIds.push(cs);
      const t0 = paid.t0;
      const [w, doc, scr] = await Promise.all([
        waitAlert(alert, t0 + 30000),
        waitSiteTip(cs, 40000),
        paid.outcome === "done"
          ? watchScreen(tip, (x) => ["recorded", "unknown", "notpaid"].includes(x.view), 60000)
          : Promise.resolve(null),
      ]);
      await alert.screenshot({ path: `${shot}-alert.png` }).catch(() => null);
      await tip.screenshot({ path: `${shot}-tip.png` }).catch(() => null);
      const t1 = doc ? Date.parse(String(doc.createdAt ?? "")) : NaN;
      row.stripeToApi = Number.isFinite(t1) ? t1 - t0 : null;
      row.apiToAlert = Number.isFinite(t1) && w?.plate ? w.plate - t1 : null;
      row.total = w?.plate ? w.plate - t0 : null;
      /* 押したあとで、この回の額（額が無い1行なら、押したあとの最初の1行）が出始めた時刻 */
      const st = shownAt.find((x) => x.at >= t0 && (!Number.isFinite(x.yen) || x.yen === yen));
      row.start = st ? st.at - t0 : null;
      row.arrive = w?.arrive ? w.arrive - t0 : null;
      row.msgAt = w?.msg ? w.msg - t0 : null;
      row.backAt = paid.back ? paid.back - t0 : null;
      row.plate = !!w?.plate;
      row.msgShown = !!w?.msg;
      row.screen = scr ? scr.views.join("→") || (scr.last.done ? "前の紙（届きました）" : "なし") : null;
      row.screenAt = scr && scr.last.view === "recorded" ? scr.at - t0 : null;
      row.doc = doc
        ? {
            livemode: doc.livemode,
            amount: doc.amount,
            status: doc.status,
            via: doc.via ?? null,
            message: doc.message === message,
            own: doc.uid === uid,
            /* 演出が無い行は `null`（選ばなかった・選べる前の行には書かない作り。`docs/island-db.md`） */
            effect: doc.effect == null ? null : String(doc.effect),
          }
        : null;
      say(`¥${yen}: ${paid.outcome}・Stripe→口 ${sec(row.stripeToApi)}・口→アラート ${sec(row.apiToAlert)}・出始め ${sec(row.start)}・札まで ${sec(row.total)}・画面 ${row.screen ?? "—"}`);
      if (flow) {
        flow.marks.start = st?.at ?? null;
        flow.marks.plate = w?.plate ?? null;
        flow.marks.msg = w?.msg ?? null;
        flow.marks.recorded = scr && scr.last.view === "recorded" ? scr.at : null;
        /* 札とメッセージを読める間（札が出てから6秒）・配送の絵が止まるまで（届きましたから4秒）撮ってから切る */
        const until = Math.max(Date.now() + 3000, (w?.plate ?? 0) + 6000, (flow.marks.recorded ?? 0) + 4000);
        await sleep(until - Date.now());
        mark("end");
        if (cams) flow.cams = await stopCams(cams);
        cams = null;
      } else {
        /* アラートを出しきるところまで録る（次の回で開き直す） */
        await sleep(i === ROUNDS.length - 1 ? 12000 : 3000);
      }
      /* アラートの板に出た演出（押したあとの最初の1枚。無ければ null）。アラートが出なかった回は比べない（undefined） */
      if (typeof row.start === "number" || row.plate) {
        const fxs = await alert.evaluate(() => window.__want?.fxs ?? []).catch(() => null);
        if (fxs) row.fxAlert = fxs.find((x) => x.at >= t0)?.id ?? null;
      }
      say(`¥${yen}: 演出 ${fxVerdict(row).text}`);
    }

    /* ---------------------------------------------------------------- 異常系（#1469） */
    /** 払うと危ない止まり方（CAPTCHA・本番の鍵・ID が拾えない）なら、払う足を回さない */
    const stoppedHard = () => /CAPTCHA|本番|拾えなかった/.test(result.stopped ?? "");

    /* ---- 払った直後にタブを閉じる → あとで GET /tip/status が recorded ---- */
    if (!stoppedHard()) {
      const p2 = await tipCtx.newPage();
      try {
        await fillForm(p2, 100, "タブを閉じるためし");
        const ws = watchSessions(p2);
        const r = await pressPay(p2);
        const url = typeof r.body?.url === "string" ? r.body.url : "";
        mask(url);
        ws.grab(url);
        await p2.waitForURL((u) => u.hostname.endsWith("stripe.com"), { timeout: 30000 });
        const cs = await sessionOf(ws, 15000);
        ws.stop();
        if (!cs || cs.startsWith("cs_live_")) throw new Error("Session の ID が拾えない・本番だった（払わない）");
        const hit = await blockReturn(p2);
        const email = `tip-e2e-${randomBytes(4).toString("hex")}@example.com`;
        mask(email);
        const paid = await payOnStripe(p2, email, join(PUB, "leg-close"), hit);
        if (paid.outcome === "captcha") {
          result.stopped = "Stripe の支払い画面で CAPTCHA が出た（解かずに止めた）";
          exit = 2;
        }
        /* **戻り先を1度も開かずに、タブを閉じる** */
        await p2.close().catch(() => null);
        if (paid.outcome === "left" || paid.outcome === "done") {
          closedPaid = 1;
          paidIds.push(cs);
          /* 閉じたあと、その人がもう一度 /tip を開いたのと同じ: 口に聞く（2秒おき・90秒まで） */
          let st = null;
          let at = null;
          for (let k = 0; k < 45; k++) {
            st = await tipStatus(cs, idToken);
            if (st.status === 200 && st.body?.state === "recorded") {
              at = Date.now();
              break;
            }
            await sleep(2000);
          }
          const doc = await waitSiteTip(cs, 5000);
          result.legs.close = {
            outcome: paid.outcome,
            status: st?.status ?? null,
            state: st?.body?.state ?? null,
            recordedAt: at ? at - paid.t0 : null,
            via: doc?.via ?? null,
            livemode: doc?.livemode ?? null,
            amount: doc?.amount ?? null,
          };
          check(
            "タブを閉じても、あとで /tip/status が recorded",
            at !== null && doc?.livemode === false && doc?.amount === 100,
            at
              ? `押してから ${sec(at - paid.t0)}・書いた道 ${doc?.via ?? "?"}`
              : `口 ${st?.status ?? "-"} ${st?.body?.state ?? st?.body?.error ?? ""}`
          );
        } else {
          result.legs.close = { outcome: paid.outcome, shape: paid.shape ?? null };
          check("タブを閉じても、あとで /tip/status が recorded", false, `払えなかった（${paid.outcome}）`);
        }
      } catch (e) {
        await p2.close().catch(() => null);
        check("タブを閉じても、あとで /tip/status が recorded", false, why(e));
      }
    }

    /* ---- 「払う」の連打 → 支払いの画面は1つ。そこからブラウザの戻る・画面の戻る ---- */
    if (!stoppedHard()) {
      const message = "連打と戻るのためし";
      try {
        await fillForm(tip, 100, message);
        await toCheck(tip);
        const n0 = taps.length;
        /* **同じ瞬間に5回**（描き直しの前に5回届く。指の連打より厳しい） */
        await tip.evaluate(() => {
          const b = document.querySelector("button.tip-go");
          for (let k = 0; k < 5; k++) b?.click();
        });
        await tip.waitForURL((u) => u.hostname.endsWith("stripe.com"), { timeout: 30000 });
        await sleep(3000);
        const mine = taps.slice(n0);
        const posts = mine;
        const pages = new Set(mine.map((t) => t.url).filter(Boolean));
        result.legs.rapid = { posts: posts.length, pages: pages.size };
        check("連打（同じ瞬間に5回）: 支払いの画面は1つ", pages.size === 1, `頼んだ ${posts.length}回・返ってきた支払いの画面 ${pages.size}つ`);

        /* ブラウザの戻る */
        await tip.goBack({ waitUntil: "domcontentloaded" });
        const b1 = await watchScreen(tip, (x) => x.form, 20000);
        const kept1 = await draftShown(tip, "100", message);
        await tip.screenshot({ path: join(PUB, "leg-back.png") }).catch(() => null);
        result.legs.back = { done: b1.doneAt !== null, form: b1.last.form, kept: kept1 };
        check(
          "支払いの画面からブラウザの戻る: 届いたと出ない・額とメッセージが残る",
          b1.doneAt === null && b1.last.form && kept1,
          `届いた ${b1.doneAt !== null ? "出た" : "出ない"}・入力か押せる最終確認 ${b1.last.form ? "出た" : "出ない"}・残った ${kept1 ? "はい" : "いいえ"}`
        );

        /* 支払いの画面の「戻る」（cancel_url）。最終確認の紙のまま戻っていたら、そこから払う */
        if (!(await tip.locator(".tip-slip").isVisible().catch(() => false))) await toCheck(tip);
        await tip.locator("button.tip-go").click();
        await tip.waitForURL((u) => u.hostname.endsWith("stripe.com"), { timeout: 30000 });
        const link = await firstVisible(
          tip,
          ['a[href$="/tip"]', 'a[href*="/tip?"]', '[data-testid="business-link"]', 'a[aria-label*="戻"]'],
          15000
        );
        if (!link) {
          result.legs.cancel = { link: false };
          check("支払いの画面の「戻る」: 届いたと出ない・額とメッセージが残る", null, "戻るのリンクが見つからない");
        } else {
          await link.click();
          await tip.waitForURL((u) => !u.hostname.endsWith("stripe.com"), { timeout: 30000 });
          const b2 = await watchScreen(tip, (x) => x.form, 20000);
          const kept2 = await draftShown(tip, "100", message);
          await tip.screenshot({ path: join(PUB, "leg-cancel.png") }).catch(() => null);
          result.legs.cancel = { link: true, done: b2.doneAt !== null, form: b2.last.form, kept: kept2 };
          check(
            "支払いの画面の「戻る」: 届いたと出ない・額とメッセージが残る",
            b2.doneAt === null && b2.last.form && kept2,
            `届いた ${b2.doneAt !== null ? "出た" : "出ない"}・入力か押せる最終確認 ${b2.last.form ? "出た" : "出ない"}・残った ${kept2 ? "はい" : "いいえ"}`
          );
        }
      } catch (e) {
        check("連打・戻る", false, why(e));
      }
    }

    /* ---- でたらめの session を付けた戻り先 ---- */
    {
      const fake = `cs_test_${randomBytes(48).toString("base64").replace(/[^A-Za-z0-9]/g, "").slice(0, 58)}`;
      mask(fake);
      await tip.goto(`${SITE}/tip?done=1&session=${fake}`, { waitUntil: "domcontentloaded" });
      const scr = await watchScreen(tip, (x) => ["unknown", "notpaid", "recorded"].includes(x.view), 20000);
      await sleep(1500);
      const after = await screenOf(tip);
      await tip.screenshot({ path: join(PUB, "leg-fake.png") }).catch(() => null);
      const api = await tipStatus(fake, idToken);
      const shown = scr.doneAt !== null || after.done;
      result.legs.fake = { done: shown, views: scr.views, api: api.status };
      check(
        "でたらめの session の戻り先: 届いたと出ない（口は 404）",
        !shown && api.status === 404,
        `紙 ${scr.views.join("→") || (after.done ? "届きました（前の紙）" : "なし")}・口 ${api.status}`
      );
    }

    /* ---- 別の試しの人の session ---- */
    if (paidIds.length) {
      uidB = `tip-e2e-${randomBytes(6).toString("hex")}`;
      mask(uidB);
      try {
        await makeTester(uidB);
        const tokenB = await auth.createCustomToken(uidB);
        mask(tokenB);
        const bCtx = await tipContext(browser, {
          viewport: PHONE_VIEW,
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
          locale: "ja-JP",
          timezoneId: "Asia/Tokyo",
          userAgent: phoneUA,
        });
        try {
          const bp = await bCtx.newPage();
          const idTokenB = await signIn(bp, uidB, tokenB);
          await bp.goto(`${SITE}/tip?done=1&session=${paidIds[0]}`, { waitUntil: "domcontentloaded" });
          const scr = await watchScreen(bp, (x) => ["unknown", "notpaid", "recorded"].includes(x.view), 20000);
          await sleep(1500);
          const after = await screenOf(bp);
          await bp.screenshot({ path: join(PUB, "leg-other.png") }).catch(() => null);
          const apiB = await tipStatus(paidIds[0], idTokenB);
          const apiA = await tipStatus(paidIds[0], idToken);
          const shown = scr.doneAt !== null || after.done;
          result.legs.other = { done: shown, views: scr.views, apiB: apiB.status, apiA: apiA.status, stateA: apiA.body?.state ?? null };
          check(
            "別の試しの人の session: 届いたと出ない（口は 404）",
            !shown && apiB.status === 404,
            `紙 ${scr.views.join("→") || (after.done ? "届きました（前の紙）" : "なし")}・口 ${apiB.status}`
          );
          check("払った本人が聞けば recorded", apiA.status === 200 && apiA.body?.state === "recorded", `${apiA.status} ${apiA.body?.state ?? apiA.body?.error ?? ""}`);
        } finally {
          await bCtx.close().catch(() => null);
        }
      } catch (e) {
        check("別の試しの人の session: 届いたと出ない（口は 404）", false, why(e));
      }
    } else {
      check("別の試しの人の session: 届いたと出ない（口は 404）", null, "払えた回が無い（比べる session が無い）");
    }

    await saveVideos(open);

    /* ---- 3回ぶんの合否 ---- */
    const done = result.rounds.filter((r) => r.doc);
    result.rounds.forEach((r) => {
      const y = `¥${r.yen.toLocaleString("ja-JP")}`;
      check(`${y}: アラートに名前・額・メッセージが出た`, !!(r.plate && r.msgShown), r.plate ? `合計 ${sec(r.total)}` : r.outcome ?? "");
      check(
        `${y}: 払ってからアラートが出始めるまで 5 秒以内`,
        typeof r.start === "number" ? r.start <= LIMIT_MS : false,
        typeof r.start === "number" ? `出始め ${sec(r.start)}・札まで ${sec(r.total)}` : "出始めを拾えない（面のログ notificationDisplayed が来ない）"
      );
      check(
        `${y}: islandSiteTips が livemode: false・額が合う`,
        !!r.doc && r.doc.livemode === false && r.doc.amount === r.yen && r.doc.status === "paid" && r.doc.message && r.doc.own,
        r.doc ? `livemode ${r.doc.livemode}・額 ${r.doc.amount === r.yen ? "合う" : "違う"}・${r.doc.status}・${r.doc.via ?? "?"}` : "書かれていない"
      );
      const fx = fxVerdict(r);
      check(`${y}: 配信の演出が、送った本文・台帳・アラートまで期待どおり`, fx.ok, fx.text);
      check(
        `${y}: 戻った /tip が、口に聞いてから「届きました」`,
        r.screenAt !== null && r.screenAt !== undefined && r.sameSession === true,
        r.screen ? `紙 ${r.screen}・${sec(r.screenAt)}` : r.outcome ?? ""
      );
    });
    if (result.rounds.length < ROUNDS.length && exit === 0) exit = 1;

    const testSeq1 = await feedSeq(tk.key);
    check(
      "テストのアラートの seq が払えた回数ぶん増えた",
      testSeq1 - testSeq0 === done.length + closedPaid && done.length === ROUNDS.length,
      `+${testSeq1 - testSeq0}（払えた ${done.length + closedPaid}回）`
    );
  } catch (e) {
    result.stopped = result.stopped ?? `途中で止まった: ${why(e)}`;
    exit = 2;
  } finally {
    /* 流れの動画の回の途中で止まったときも、撮れたコマは書き残す（`end` が無いので、動画にはしない） */
    if (cams && result.flow) result.flow.cams = await stopCams(cams);
    await saveVideos(open);
    if (browser) await browser.close().catch(() => null);
    if (marker) await removeNgMarker(marker).catch((e) => result.notes.push(`禁止ワードの印を外せなかった: ${why(e)}`));
    const days = [...new Set([utcDay(startedMs), utcDay(Date.now())])];
    await dropTester(uid, days).catch((e) => result.notes.push(`試しの人を消せなかった: ${why(e)}`));
    if (uidB) await dropTester(uidB, days).catch((e) => result.notes.push(`2人目の試しの人を消せなかった: ${why(e)}`));
  }

  /* ---- 本番の口（入力 live_smoke のときだけ。回す前と後の数え合わせの手前で、本番に何も書かないことも一緒に見る） ---- */
  if (LIVE_SMOKE) await liveSmoke();
  else result.notes.push("本番の口の確かめは回していない（入力 live_smoke が切ってある）");

  /* ---- 回す前と後 ---- */
  await sleep(3000);
  const after = await snapshot(owners);
  check("本番の豚（fund.box.island）が動かない", before.island === after.island, before.island === after.island ? "同じ" : "違う");
  check(
    "GET /island-api/fund の総額が動かない",
    before.fundStatus === 200 && after.fundStatus === 200 ? before.fundTotal === after.fundTotal : null,
    before.fundStatus === 200 && after.fundStatus === 200
      ? before.fundTotal === after.fundTotal
        ? "同じ"
        : "違う（Doneru の本物の投げ銭が入った回は、ここだけ動く）"
      : `${before.fundStatus}→${after.fundStatus}`
  );
  check("台帳 islandTips に入らない", before.tips === after.tips && before.tipsIsland === after.tipsIsland, `${before.tips}→${after.tips}件（島 ${before.tipsIsland}→${after.tipsIsland}）`);
  check("本番の支払い（livemode: true）が増えない", before.liveSite === after.liveSite, `${before.liveSite}→${after.liveSite}件`);
  check(
    "本番のアラートの1枚が動かない",
    before.ownerSeqs.length > 0 ? before.ownerSeqs.every((s, j) => s === after.ownerSeqs[j]) : null,
    before.ownerSeqs.length ? (before.ownerSeqs.every((s, j) => s === after.ownerSeqs[j]) ? "同じ" : "違う") : "あやとの合言葉が無い"
  );
  check("試しの人が残っていない（islandUsers・Auth。2人とも）", (await testerGone(uid)) && (!uidB || (await testerGone(uidB))));
  check("試しの回が応援所の道のりの数（islandSteps）に入らない", ...(await stepsCheck([jstDay(startedMs), jstDay(Date.now())])));
  result.notes.push(`応援所の道のりの数（${stepsDay}・日本時間）: ${stepDiff(stepsBefore, await stepCounts(db, stepsDay))}`);

  if (result.checks.some((c) => c.ok === false) && exit === 0) exit = 1;
  if (result.checks.some((c) => c.ok === null) && exit === 0) exit = 1;
  return exit;
}

/* ---------------------------------------------------------------- 表 */

function summary(code) {
  const L = [];
  const verdict = code === 0 ? "合格" : code === 1 ? "落ちた条件がある" : "回せなかった";
  L.push(`## 島の投げ銭を通しで確かめた（Stripe のテスト環境）— ${verdict}`);
  L.push("");
  L.push(`面: ${SITE}・始めた時刻 ${result.startedAt}`);
  if (result.stopped) L.push("", `**止まった: ${result.stopped}**`);
  L.push("");
  L.push("| 額 | Stripe → 口 | 口 → アラート | 出始め（押してからアラートが出始めるまで） | 出始めまで5秒以内 | 札まで（押してから名前・額が見えるまで） | メッセージ | 届いた（DOM） | /tip に戻った | 戻った面が「届きました」 | 書いた道 | 演出 |");
  L.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const r of result.rounds) {
    L.push(
      `| ¥${r.yen.toLocaleString("ja-JP")} | ${sec(r.stripeToApi)} | ${sec(r.apiToAlert)} | ${sec(r.start)} | ${
        typeof r.start === "number" ? (r.start <= LIMIT_MS ? "○" : "×") : "—"
      } | ${sec(r.total)} | ${r.msgShown ? `出た（${sec(r.msgAt)}）` : "出ない"} | ${sec(r.arrive)} | ${sec(r.backAt)} | ${
        r.screenAt !== null && r.screenAt !== undefined ? `${sec(r.screenAt)}（${r.screen}）` : r.screen ?? "—"
      } | ${r.doc?.via ?? "—"} | ${fxVerdict(r).text} |`
    );
  }
  if (!result.rounds.length) L.push("| — | — | — | — | — | — | — | — | — | — | — | — |");
  L.push("");
  L.push("「Stripe → 口」は「支払う」を押してから口が `islandSiteTips` に書いた時刻（`createdAt`）まで。");
  L.push("「口 → アラート」はそこから、アラート画面で名前と額の札が見えた（不透明度 0.3 超・大きさあり）まで。");
  L.push("「出始め」は「支払う」を押してから、アラートの面が出し始めた（面のログ `notificationDisplayed`）まで。**合格の線（5秒）はここ。** 高い段は名前の札が演出のあとに出る作りなので、札までは線にしない。");
  L.push("「戻った面が『届きました』」は「支払う」を押してから、戻った `/tip` が口に聞いて `recorded` の紙を出すまで（紙の移り）。");
  L.push(
    `「演出」は、期待（¥100〜199 は無し・札を押した回はその演出・ほかは額の既定。\`site/content/tip.ts\` の \`TIP_EFFECTS\` から組む）と、` +
      "面が口へ送った本文の `effect`・台帳 `islandSiteTips.effect`・アラートの板（`data-tipfx-effect`。アラートが出なかった回は —）を比べる（#1481）。" +
      `**1つでも違えば ❌ で、job は赤。**${BREAK_FX ? " **この回は対照（`TIP_E2E_BREAK_FX=1`）: 札を押した回の期待を額の既定にすり替えてある。**" : ""}`
  );
  const g = result.legs;
  L.push("", "| 異常系 | 数・秒 |", "| --- | --- |");
  L.push(`| 払った直後にタブを閉じる → /tip/status | ${g.close ? `${g.close.state ?? g.close.outcome}・${sec(g.close.recordedAt)}・道 ${g.close.via ?? "—"}` : "回していない"} |`);
  L.push(`| 「払う」を同じ瞬間に5回 | ${g.rapid ? `頼んだ ${g.rapid.posts}回・支払いの画面 ${g.rapid.pages}つ` : "回していない"} |`);
  L.push(`| 支払いの画面でブラウザの戻る | ${g.back ? `届いた ${g.back.done ? "出た" : "出ない"}・入力が残った ${g.back.kept ? "はい" : "いいえ"}` : "回していない"} |`);
  L.push(`| 支払いの画面の「戻る」 | ${g.cancel ? (g.cancel.link ? `届いた ${g.cancel.done ? "出た" : "出ない"}・入力が残った ${g.cancel.kept ? "はい" : "いいえ"}` : "戻るのリンクが無い") : "回していない"} |`);
  L.push(`| でたらめの session | ${g.fake ? `届いた ${g.fake.done ? "出た" : "出ない"}・紙 ${g.fake.views.join("→") || "—"}・口 ${g.fake.api}` : "回していない"} |`);
  L.push(`| 別の試しの人の session | ${g.other ? `届いた ${g.other.done ? "出た" : "出ない"}・紙 ${g.other.views.join("→") || "—"}・口 ${g.other.apiB}（本人 ${g.other.apiA} ${g.other.stateA ?? ""}）` : "回していない"} |`);
  L.push(`| 本番の口（印の無い人の支払い画面。開かない・払わない） | ${g.live ? `口 ${g.live.status ?? "—"}・ID の頭 ${g.live.head ?? "—"}${g.live.error ? `・${g.live.error}` : ""}` : "回していない（入力 live_smoke）"} |`);
  if (result.urlShape) L.push("", `支払いの画面の URL の形: \`${result.urlShape}\``);
  L.push("");
  L.push("| 確かめ | 結果 | 中身 |");
  L.push("| --- | --- | --- |");
  for (const c of result.checks) L.push(`| ${c.name} | ${c.ok === true ? "○" : c.ok === false ? "×" : "?"} | ${c.detail || ""} |`);
  const shapes = [...result.rounds, result.legs.close ?? {}].filter((r) => r.shape?.length);
  if (shapes.length) {
    L.push("", "<details><summary>支払い画面の欄（見つからなかったとき）</summary>", "", "```");
    for (const r of shapes) L.push(...r.shape);
    L.push("```", "</details>");
  }
  if (result.rounds.some((r) => r.alerts?.length)) {
    L.push("", `支払い画面の知らせ: ${result.rounds.flatMap((r) => r.alerts ?? []).join(" / ")}`);
  }
  if (result.notes.length) L.push("", ...result.notes.map((n) => `- ${n}`));
  if (result.flow) {
    const f = result.flow;
    const n = (k) => (typeof f.cams?.[k]?.frames === "number" ? `${f.cams[k].frames}枚` : "—");
    const v = Array.isArray(f.veil) ? f.veil.reduce((a, x) => [a[0] + x.filled, a[1] + (x.covers ?? 0)], [0, 0]) : null;
    L.push(
      "",
      `流れの動画の回（¥${f.yen.toLocaleString("ja-JP")}）: 支払いの画面の通貨 ${f.currency ?? "—"}・` +
        `値のある欄 ${v ? `${v[0]}・塗りの板 ${v[1]}` : "—"}・コマ /tip ${n("tip")}・アラート ${n("alert")}・` +
        `${f.marks.end ? "終わりまで撮れた" : "途中で止まった"}（動画にするのは次の段 \`tools/tip/tip_flow.mjs\`）`
    );
  }
  L.push("", "録画: 枝 `review-media/tip-e2e`（`alert.webm`・`tip.webm`・回ごとの絵）");
  return L.join("\n");
}

/* 端末別の動画（`tip_devices.mjs`）は、ここの試しの人・ログイン・支払いの画面の部品を import して使う。
   **import されたときは通しを回さない**（直に `node tools/tip/tip_e2e.mjs` で起こしたときだけ回す） */
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let code = 2;
  try {
    code = await main();
  } catch (e) {
    result.stopped = result.stopped ?? `準備で止まった: ${why(e)}`;
    code = 2;
  }
  result.finishedAt = new Date().toISOString();
  result.code = code;
  mkdirSync(PUB, { recursive: true });
  const md = summary(code);
  writeFileSync(join(PUB, "result.json"), JSON.stringify(result, null, 2));
  writeFileSync(join(OUT, "summary.md"), md + "\n");
  writeFileSync(join(PUB, "summary.md"), md + "\n");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  say(`終わり: ${code}`);
  process.exit(code);
}
