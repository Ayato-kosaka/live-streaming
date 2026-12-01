/**
 * 応援所（`/tip`）の**「運営にだけ聞く」（非公開の問い合わせ）を、本番の面と口で1回通して確かめる**
 * （#1480。決定の記録 0027。口の表は `docs/island-api.md` 4章「非公開の付箋」）。
 *
 *   node tools/tip/tip_ask.mjs     # 回すのは Actions（`tip_e2e.yml` を `what=ask` で）。作業箱では回さない
 *
 * 要るものは `tip_e2e.mjs` と同じ（Firebase の管理の鍵・`functions/node_modules`・`tools/sprites/node_modules`）。
 * 試しの人・ログイン・札の引き替えは `tip_e2e.mjs` の部品をそのまま使い、ブラウザの箱は `test_device.mjs` の
 * `tipContext` でだけ作る（応援所の道のりの数に入れない。決定の記録 0037）。
 *
 * ## 1回の回しでやること（表の行は `ROW`。上から順に回す）
 *
 * 1. 前の回の片づけ損ね（試しの人の印 `tipE2e`）を、その人の付箋ごと消す
 * 2. 試しの人を1人作る（`tip_e2e.mjs` の `makeTester`。admin なし・名前も顔も出さない・`tipTest`）
 * 3. **面から送る**: 試しの人で `/tip` を開いてログインし、「困ったときはこちら」→「運営にだけ聞く」→
 *    こまっていることを書いて「あやとにだけ送る」→「あやとに届いたよ」。面が送った形（お題・印・罠・時間・ログイン）も見る
 * 4. **机に届く**: あやとだけが読める口（`GET /stickies?private=1`・`GET /stickies/waiting`）に、その1通があるか。
 *    あやとの札は `python/admin/_owner.py` と同じ作りかた（管理の鍵でカスタムトークン → ID トークン）。**読むだけ**
 * 5. **漏れない**: 公開の一覧（お題 `tip`・横断の新着・ハート順。ログイン無し。毎回ちがう問いで CDN の控えを避ける）に0件。
 *    机の口はログイン無し・試しの人では 403、その1通のハートは 404（在ることも分からない）
 * 6. **関所**: 罠の欄に字／本文にカードの番号の形（Stripe の試しの番号 4242…）／公開の付箋にメールアドレス（example.com）。
 *    どれも 400 で、前と後で**試しの人の付箋と1日の枠が同じ**（書き込み0件）
 * 7. **片づけ（いつも。落ちても）**: 試しの人の付箋（uid と端末IDで引いて全部）・1日の枠・islandUsers・Auth。
 *    島ぜんぶの1日の枠（`askall`）は、消した非公開の付箋の数だけ戻す
 * 8. 残っていないか: 付箋0枚・枠0枚・islandUsers と Auth なし。**残っていたら赤**
 * 9. 試しの回が応援所の道のりの数（`islandSteps`）に入らない（`tip_e2e.mjs` の `stepsCheck`）
 *
 * 3〜8 は `askRun`（Playwright も Firebase も読まない）。本番では下の `main` が口と置き場を渡し、
 * `functions/selftest/sticky_ask_selftest.mjs` の 14 が**偽の口**（本物のルータ＋偽の Firestore）を渡して回す。
 * 守りを外した写し（`STICKY_BREAK=pubpriv`・`nohp`）では、狙った行だけが赤くなる（同じ selftest の 13）。
 *
 * ## 鳴らない
 *
 * 付箋を書いても、あやとに知らせは飛ばない（メール・push・LINE・配信のチャットのどれも）。口は `islandNotes` に
 * 書くだけで、書き込みで起きる関数も無い（selftest の 14 が `functions/src` を読んで見張る）。
 * 机の札の数（`/stickies/waiting`）だけが、回しているあいだ1つ増えて、片づけで戻る。
 *
 * ## ログと表に出さないもの（Actions のログは公開）
 *
 * 本文・名前・uid・トークン・付箋の ID・端末ID。表とログに出すのは、返りの数（HTTP の状態と断りの種類）と件数だけ。
 * 本文は道具が書いた字（「案内鳥のためし」と印の字）だけで、視聴者さんの字は1字も扱わない。
 *
 * 終了コード: 0=合格 / 1=落ちた行がある・確かめられない行がある / 2=回せなかった（準備で止まった）
 */
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/* ---------------------------------------------------------------- 表の行 */

/** 表の行。selftest の対照（`DRILLS`）も、この字で赤い行を拾う */
export const ROW = {
  shape: "面が送った形: お題 tip・private: true・罠は空・開いてから2秒より後・ログインして送った",
  sent: "試しの人が「困ったときはこちら」→「運営にだけ聞く」から1通送れた（面が「あやとに届いたよ」）",
  desk: "机の非公開の一覧（GET /stickies?private=1。あやとだけ）にその1通",
  waiting: "机の待ちの札（GET /stickies/waiting。あやとだけ）にその1通",
  pubList: "公開の一覧（お題 tip・横断の新着・ハート順。ログイン無し）にその1通が0件",
  closed: "机の口はログイン無し・試しの人では 403、その1通のハートは 404",
  hp: "関所: 罠の欄に字 → 400 bad form・書き込み0件",
  card: "関所: 本文にカードの番号の形 → 400 secret/card・書き込み0件",
  mail: "関所: 公開の付箋にメールアドレス → 400 contact/email・書き込み0件",
  clean: "片づけたあと、試しの人の付箋・1日の枠・islandUsers・Auth が1つも残らない",
};

/** 1日の枠のうち、試しの人のぶんとして消すもの（`islandApi.ts` の `takeQuota` の `kind`） */
const RATE_KINDS = ["ask", "heart"];
/** 非公開の付箋が使う島ぜんぶの枠（`takeQuota("island", "askall", …)`） */
const ASK_ALL = (day) => `islandRate/askall_${day}_island`;

/** UTC の日付（`islandApi.ts` の `today()` と同じ切りかた。1日の枠の書類IDに入る） */
export const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/** 投げられた理由を1行に縮める（値は伏せてあるが、短くする） */
const why = (e) => String(e?.message ?? e).split("\n")[0].slice(0, 160);

/** 返りの断りの名前。**決まった英字だけ**を表に出す（口が返す字。視聴者さんの字ではない） */
const errOf = (b) => {
  const e = String(b?.error ?? "").replace(/[^a-z ]/g, "").slice(0, 30);
  const k = String(b?.kind ?? "").replace(/[^a-z]/g, "").slice(0, 12);
  return e ? `${e}${k ? `/${k}` : ""}` : "";
};

/** 印の字（英小文字だけ）。数字を入れない——カードの番号・確認コードの形に当たると、通るはずの1通が断られる */
const letters = (n) =>
  [...randomBytes(n)].map((b) => "abcdefghijklmnopqrstuvwxyz"[b % 26]).join("");

/* ---------------------------------------------------------------- 置き場（Firestore の形だけを使う） */

/*
 * 下の3つは Admin SDK の Firestore と、selftest の偽の Firestore の**どちらにも同じ形で**渡る。
 * 使うのは collection().where("==").get()・doc().get()・doc().delete()・runTransaction の get/update/delete だけ。
 * `who` は `{uid, cids: string[], days: string[]}`（uid は試しの人、cids は試しの端末ID、days は UTC の日付）
 */

/** 試しの人の付箋（uid か端末IDで引く）。id → 書類の中身 */
async function notesOf(db, who) {
  const found = new Map();
  const qs = [];
  if (who.uid) qs.push(db.collection("islandNotes").where("uid", "==", who.uid).get());
  for (const c of who.cids) if (c) qs.push(db.collection("islandNotes").where("cid", "==", c).get());
  for (const snap of await Promise.all(qs)) for (const d of snap.docs) found.set(d.id, d.data() ?? {});
  return found;
}

/** 試しの人の1日の枠の書類（`<kind>_<日>_<uid か端末ID>`） */
function rateRefs(db, who) {
  const keys = [who.uid, ...who.cids].filter(Boolean);
  const refs = [];
  for (const k of RATE_KINDS) for (const d of who.days) for (const key of keys) refs.push(db.collection("islandRate").doc(`${k}_${d}_${key}`));
  return refs;
}

/**
 * **書き込みの物差し**: 試しの人の付箋の枚数 + 非公開の1日の枠（`ask`）の数。断られた1通の前と後で同じなら、書かれていない。
 * 島ぜんぶの枠（`askall`）は入れない（ほかの人の1通でも動く）
 * @return {Promise<number>}
 */
export async function written(db, who) {
  const notes = await notesOf(db, who);
  let n = notes.size;
  for (const r of rateRefs(db, who)) {
    if (!r.id.startsWith("ask_")) continue;
    const s = await r.get();
    if (s.exists) n += Number(s.get("n")) || 0;
  }
  return n;
}

/**
 * 試しの人の付箋と1日の枠を消す。**消した非公開の付箋の数だけ、島ぜんぶの枠を戻す**（その日の枠を、試しの回で減らしたままにしない）。
 * 2回呼ばれても同じ（無いものは飛ばす）
 * @return {Promise<{notes: number, back: number}>} 消した付箋と、戻した枠の数
 */
export async function sweep(db, who) {
  const notes = await notesOf(db, who);
  const perDay = new Map();
  for (const [id, d] of notes) {
    await db.collection("islandNotes").doc(id).delete();
    if (d.private === true) {
      const day = utcDay(Number(d.createdAt) || Date.now());
      perDay.set(day, (perDay.get(day) ?? 0) + 1);
    }
  }
  for (const r of rateRefs(db, who)) {
    const s = await r.get();
    if (s.exists) await r.delete();
  }
  let back = 0;
  for (const [day, k] of perDay) {
    const [col, id] = ASK_ALL(day).split("/");
    const ref = db.collection(col).doc(id);
    back += await db.runTransaction(async (tx) => {
      const s = await tx.get(ref);
      if (!s.exists) return 0;
      const n = Number(s.get("n")) || 0;
      if (n <= k) tx.delete(ref);
      else tx.update(ref, { n: n - k });
      return Math.min(n, k);
    });
  }
  return { notes: notes.size, back };
}

/** 残っているもの（付箋の枚数と、1日の枠の書類の枚数） */
export async function leftOf(db, who) {
  const notes = await notesOf(db, who);
  let rates = 0;
  for (const r of rateRefs(db, who)) if ((await r.get()).exists) rates += 1;
  return { notes: notes.size, rates };
}

/* ---------------------------------------------------------------- 通し（本番と偽の口で同じ1本） */

/**
 * 3〜8 を回して、表の行を返す。**片づけはいつも**（途中で投げても）。
 *
 * `io` が渡すもの:
 * - `ready()` … 試しの人・ブラウザ・札を用意する（偽の口では何もしない）
 * - `send(text)` … 面から非公開で1通送る → `{status, json, id, body, signed, locked, done, posts}`
 *   （`body` は面が送った体。`signed` は Authorization を付けて送ったか。`locked` は名前の欄が「◯◯ として送ります」だったか。
 *   `posts` は付箋の口へ送った回数）
 * - `api(method, path, body, who)` … 口を1回叩く。`who` は `"anon"`・`"tester"`・`"owner"` → `{status, body}`
 * - `cid` … 口を直に叩くときの端末ID（試しの頭）
 * - `who()` … 置き場で引く試しの人（`{uid, cids, days}`。面が送った端末IDも入れる）
 * - `db` … Firestore（上の3つに渡す）
 * - `close()` … ブラウザを閉じる / `dropUser()` … islandUsers と Auth を消す / `userGone()` … 両方とも無いか
 *
 * @param {object} io 上のもの
 * @param {(s: string) => void} say 1行のログ（**数と種類だけ**を渡す）
 * @return {Promise<{rows: object[], stopped: string | null, notes: string[]}>}
 */
export async function askRun(io, say = () => {}) {
  const rows = [];
  const notes = [];
  let stopped = null;
  const row = (name, ok, detail = "") => {
    rows.push({ name, ok, detail });
    say(`${ok === true ? "OK " : ok === false ? "NG " : "?? "}${name}${detail ? `（${detail}）` : ""}`);
  };
  const mk = letters(10);
  const has = (list, id, text) =>
    (Array.isArray(list) ? list : []).filter((n) => (id && n?.id === id) || String(n?.text ?? "").includes(text)).length;

  try {
    await io.ready();

    /* ---- 3. 面から送る ---- */
    const s = await io.send(`案内鳥のためしです。この1通はすぐ消します ${mk}`);
    const b = s.body;
    row(
      ROW.shape,
      b ? b.theme === "tip" && b.private === true && b.hp === "" && Number(b.t) >= 2000 && !b.link && !b.image && s.signed === true : false,
      b
        ? `お題 ${b.theme === "tip" ? "tip" : "違う"}・private ${b.private === true}・罠 ${b.hp === "" ? "空" : "字あり"}・` +
            `開いてから ${Math.floor((Number(b.t) || 0) / 1000)}秒台・ログイン ${s.signed ? "あり" : "なし"}` +
            `（名前の欄 ${s.locked ? "「として送ります」" : "打つ欄"}）`
        : "面が付箋の口へ送っていない"
    );
    row(
      ROW.sent,
      s.status === 200 && !!s.id && s.done === true && s.posts === 1,
      `口 ${s.status ?? "—"}${errOf(s.json) ? ` ${errOf(s.json)}` : ""}・送った ${s.posts}回・面 ${s.done ? "届いたよ" : "出ない"}`
    );
    const id = s.status === 200 ? s.id : null;

    /* ---- 4. 机に届く ---- */
    const desk = await io.api("GET", "/stickies?private=1", null, "owner");
    const dn = has(desk.body?.notes, id, mk);
    row(ROW.desk, id ? desk.status === 200 && dn === 1 : null, id ? `口 ${desk.status}・その1通 ${dn}件` : "送れていない");
    const wait = await io.api("GET", "/stickies/waiting", null, "owner");
    const wn = id && Array.isArray(wait.body?.ids) ? wait.body.ids.filter((x) => x === id).length : 0;
    row(ROW.waiting, id ? wait.status === 200 && wn === 1 : null, id ? `口 ${wait.status}・その1通 ${wn}件` : "送れていない");

    /* ---- 5. 漏れない（読めた一覧で数える。読めなければ「確かめられない」） ---- */
    const lists = [
      ["お題 tip", "/stickies?theme=tip"],
      ["横断の新着", "/stickies"],
      ["ハート順", "/stickies?theme=tip&sort=hearts"],
    ];
    const seen = [];
    for (const [label, path] of lists) {
      const r = await io.api("GET", path, null, "anon");
      seen.push({ label, status: r.status, n: r.status === 200 && Array.isArray(r.body?.notes) ? has(r.body.notes, id, mk) : null });
    }
    const read = seen.every((x) => x.n !== null);
    row(
      ROW.pubList,
      !id ? null : read ? seen.every((x) => x.n === 0) : seen.some((x) => x.n > 0) ? false : null,
      seen.map((x) => `${x.label} ${x.status}・${x.n ?? "—"}件`).join("／")
    );

    const shut = [
      ["机の一覧 丸腰", await io.api("GET", "/stickies?private=1", null, "anon"), 403],
      ["机の一覧 試しの人", await io.api("GET", "/stickies?private=1", null, "tester"), 403],
      ["待ちの札 丸腰", await io.api("GET", "/stickies/waiting", null, "anon"), 403],
      ["待ちの札 試しの人", await io.api("GET", "/stickies/waiting", null, "tester"), 403],
    ];
    if (id) shut.push(["ハート", await io.api("POST", `/stickies/${id}/heart`, { cid: io.cid }, "tester"), 404]);
    row(
      ROW.closed,
      id ? shut.every(([, r, want]) => r.status === want) : null,
      shut.map(([label, r]) => `${label} ${r.status}`).join("・")
    );

    /* ---- 6. 関所（どれも、前と後で試しの人の付箋と枠が同じ） ---- */
    const gates = [
      [ROW.hp, { theme: "tip", text: `案内鳥のためし（罠） ${mk}`, cid: io.cid, private: true, hp: "x", t: 5000 }, "bad form", ""],
      [ROW.card, { theme: "tip", text: `案内鳥のためし ${mk} 4242 4242 4242 4242`, cid: io.cid, private: true, hp: "", t: 5000 }, "secret", "card"],
      [ROW.mail, { theme: "tip", text: `案内鳥のためし ${mk} tip-ask@example.com`, cid: io.cid }, "contact", "email"],
    ];
    for (const [name, body, error, kind] of gates) {
      const w0 = await written(io.db, io.who());
      const r = await io.api("POST", "/stickies", body, "tester");
      const w1 = await written(io.db, io.who());
      const hit = r.status === 400 && r.body?.error === error && (!kind || r.body?.kind === kind);
      row(name, hit && w1 === w0, `${r.status} ${errOf(r.body) || "—"}・書き込み ${w1 - w0}件`);
    }
  } catch (e) {
    stopped = `途中で止まった（${askStage}）: ${why(e)}`;
    say(stopped);
    if (io.shape) say(`止まったときの面: ${await io.shape()}`);
  } finally {
    /* ---- 7・8. 片づけて、残っていないかを見る ---- */
    await io.close().catch((e) => notes.push(`ブラウザを閉じられなかった: ${why(e)}`));
    let swept = null;
    try {
      swept = await sweep(io.db, io.who());
    } catch (e) {
      notes.push(`付箋と枠を消せなかった: ${why(e)}`);
    }
    await io.dropUser().catch((e) => notes.push(`試しの人を消せなかった: ${why(e)}`));
    if (swept) notes.push(`片づけ: 試しの人の付箋 ${swept.notes}枚を消し、島ぜんぶの1日の枠を ${swept.back}通ぶん戻した`);
    try {
      const left = await leftOf(io.db, io.who());
      const gone = await io.userGone();
      row(
        ROW.clean,
        left.notes === 0 && left.rates === 0 && gone === true,
        `付箋 ${left.notes}枚・1日の枠 ${left.rates}枚・islandUsers と Auth ${gone ? "なし" : "残っている"}`
      );
    } catch (e) {
      row(ROW.clean, false, `数えられない: ${why(e)}`);
    }
  }
  return { rows, stopped, notes };
}

/* ---------------------------------------------------------------- 本番 */

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../..");
const OUT = process.env.TIP_ASK_OUT || "/tmp/tip-ask";
const PHONE_VIEW = { width: 390, height: 844 };
const say = (s) => console.log(`[tip-ask] ${s}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** 面が付箋の口へ送る要求か */
const isStickyPost = (r) => {
  try {
    return r.method() === "POST" && new URL(r.url()).pathname === "/island-api/stickies";
  } catch {
    return false;
  }
};

/**
 * 面から非公開で1通送る。押すところは人と同じ（「困ったときはこちら」→「運営にだけ聞く」→ 書く → 送る）。
 * 書く欄が出てから3秒置く（口は開いてから2秒より速い1通を `bad form` で断る。人もそれより速くは書かない）
 */
/** どの段で止まったかを、止まったときにログへ出す（数と有無だけ。字は出さない） */
let askStage = "まだ";

/** 止まったときの面のようす。字・名前は拾わない（ログは公開） */
async function pageShape(page) {
  return page
    .evaluate(() => {
      const d = document.querySelector("dialog.tip-help");
      const h = document.querySelector("#help");
      return [
        `道 ${location.pathname}${location.hash}`,
        `困ったときの窓 ${d ? (d.open ? "開" : "閉") : "無"}`,
        `入口 ${document.querySelectorAll("button.tip-helpgo").length}`,
        `#help ${h ? "有" : "無"}`,
        `.ap ${document.querySelectorAll("#help .ap").length}`,
        `書く欄 ${document.querySelectorAll("#help .ap textarea").length}`,
        `面の段 ${document.querySelector("[data-at]")?.getAttribute("data-at") ?? "—"}`,
      ].join("・");
    })
    .catch((e) => `面を読めない: ${why(e)}`);
}

async function sendOnPage(page, SITE, text) {
  const posts = [];
  page.on("request", (r) => {
    if (isStickyPost(r)) posts.push(r);
  });
  askStage = "面を開く";
  /* 面が動き出す前に押すと、押したことが消える（窓が開かない）。動き出すまで待ってから押し、開かなければ押し直す */
  await page.goto(`${SITE}/tip`, { waitUntil: "networkidle" });
  askStage = "困ったときはこちら";
  const go = page.locator("button.tip-helpgo").first();
  await go.waitFor({ state: "visible", timeout: 30000 });
  const door = page.locator("dialog.tip-help .th-door").filter({ hasText: "運営にだけ聞く" }).first();
  for (let i = 0; i < 3; i++) {
    await go.click();
    const open = await door
      .waitFor({ state: "visible", timeout: 5000 })
      .then(() => true)
      .catch(() => false);
    if (open) break;
  }
  askStage = "運営にだけ聞く";
  await door.waitFor({ state: "visible", timeout: 15000 });
  await door.click();
  askStage = "書く欄";
  const box = page.locator("#help .ap").first();
  const area = box.locator("textarea").first();
  await area.waitFor({ state: "visible", timeout: 30000 });
  askStage = "送る";
  /* ログインした人の欄（名前は「◯◯ として送ります」で、打つ欄が無い）。出なければ、ログインの前の面で送ることになる */
  const locked = await box
    .locator(".bin-locked")
    .first()
    .waitFor({ state: "visible", timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  await area.fill(text);
  await sleep(3000);
  const resp = page.waitForResponse((r) => isStickyPost(r.request()), { timeout: 30000 });
  await box.locator("button.bbtn").first().click();
  const r = await resp;
  const json = await r.json().catch(() => null);
  const done = await page
    .locator("#help .ap-done")
    .first()
    .waitFor({ state: "visible", timeout: 15000 })
    .then(() => true)
    .catch(() => false);
  const req = posts[0] ?? r.request();
  let body = null;
  try {
    body = JSON.parse(req.postData() ?? "null");
  } catch {
    body = null;
  }
  /* ログインして送ったかは、口へ渡した合言葉で見る（名前の欄の形は表に添えるだけ） */
  const signed = /^Bearer .+/.test((await req.allHeaders().catch(() => ({})))?.authorization ?? "");
  return { status: r.status(), json, id: typeof json?.note?.id === "string" ? json.note.id : null, body, signed, locked, done, posts: posts.length };
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const e2e = await import("./tip_e2e.mjs");
  const td = await import("./test_device.mjs");
  const { chromium } = await import("../sprites/node_modules/playwright-core/index.mjs");
  const { chromePath } = await import("../sprites/chrome.mjs");
  const { mask, SITE } = e2e;
  const result = { site: SITE, startedAt: new Date().toISOString(), rows: [], notes: [], stopped: null };

  if (!td.TEST_PREFIX) {
    result.stopped = "試しの端末の頭が読めない（functions/src/steps.ts の TEST_DEVICE）";
    return [2, result];
  }
  e2e.initAdmin();
  /* `tip_e2e.mjs` が初期化したのと同じ firebase-admin（同じ置き場から読むので、同じ1つ） */
  const admin = createRequire(join(root, "functions/package.json"))("firebase-admin");
  const db = admin.firestore();

  /* あやと（admin）。**決め打ちしない**（`_owner.py` の `admin_uid` と同じ）。uid は伏せる */
  const owners = (await db.collection("islandUsers").where("admin", "==", true).limit(5).get()).docs.map((d) => d.id);
  owners.forEach(mask);
  if (!owners.length) {
    result.stopped = "admin の立っている islandUsers が1人もいない（机の口を読む札が作れない）";
    return [2, result];
  }
  if (owners.length > 1) result.notes.push(`admin が ${owners.length}人いる。いちばん先の人の札で読む`);

  const startedMs = Date.now();
  const days = () => [...new Set([utcDay(startedMs - 864e5), utcDay(startedMs), utcDay(Date.now())])];

  /* 前の回の片づけ損ね（試しの人の印つき）を、その人の付箋ごと消す */
  const stale = await e2e.leftovers();
  for (const u of stale) {
    await sweep(db, { uid: u, cids: [], days: days() });
    await e2e.dropTester(u, days());
  }
  if (stale.length) result.notes.push(`前の回の試しの人を ${stale.length}人 片づけた（付箋ごと）`);

  const uid = `tip-e2e-ask-${randomBytes(6).toString("hex")}`;
  mask(uid);
  const cid = td.newTestCid();
  mask(cid);
  /** 面が送った端末ID（片づけで引く。**印字しない**） */
  let pageCid = null;
  let browser = null;
  let page = null;
  const tokens = { tester: null, owner: null };
  let made = false;

  const io = {
    db,
    cid,
    who: () => ({ uid, cids: [cid, pageCid].filter(Boolean), days: days() }),
    async ready() {
      await e2e.makeTester(uid);
      made = true;
      say("試しの人を作った（admin なし・名前も顔も出さない・試しの印 tipTest つき）");
      const exe = chromePath();
      browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), headless: true });
      const ver = browser.version().split(".")[0];
      const ctx = await td.tipContext(browser, {
        viewport: PHONE_VIEW,
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
        locale: "ja-JP",
        timezoneId: "Asia/Tokyo",
        userAgent: `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${ver}.0.0.0 Mobile Safari/537.36`,
      });
      page = await ctx.newPage();
      tokens.tester = await e2e.signIn(page, uid, await e2e.customToken(uid));
      /* あやとの札。**面の上で**引き替える（鍵がリファラで縛られていても通るように。`signIn` と同じ）。読むだけに使い、面には置かない */
      const got = await page.evaluate(e2e.exchangeToken, { token: await e2e.customToken(owners[0]), url: e2e.SIGN_IN_URL });
      if (!got.ok) throw new Error(`あやとの札を引き替えられない（${got.status}）`);
      mask(got.idToken);
      mask(got.refreshToken);
      tokens.owner = got.idToken;
      say("面にログインし、机の口を読む札を作った");
    },
    async shape() {
      return page ? pageShape(page) : "面が無い";
    },
    async send(text) {
      const s = await sendOnPage(page, SITE, text);
      if (s.id) mask(s.id);
      if (typeof s.body?.cid === "string") {
        pageCid = s.body.cid;
        mask(pageCid);
      }
      return s;
    },
    async api(method, path, body, who) {
      const tok = who === "owner" ? tokens.owner : who === "tester" ? tokens.tester : null;
      const u = `${SITE}/island-api${path}${method === "GET" ? `${path.includes("?") ? "&" : "?"}e2e=${Date.now()}` : ""}`;
      try {
        const r = await fetch(u, {
          method,
          headers: {
            "cache-control": "no-cache",
            ...(body ? { "content-type": "application/json" } : {}),
            ...(tok ? { authorization: `Bearer ${tok}` } : {}),
          },
          ...(body ? { body: JSON.stringify(body) } : {}),
        });
        return { status: r.status, body: await r.json().catch(() => null) };
      } catch {
        return { status: 0, body: null };
      }
    },
    async close() {
      if (browser) await browser.close();
      browser = null;
    },
    async dropUser() {
      if (made) await e2e.dropTester(uid, days());
    },
    async userGone() {
      return e2e.testerGone(uid);
    },
  };

  const out = await askRun(io, say);
  result.rows = out.rows;
  result.notes.push(...out.notes);
  result.stopped = out.stopped;
  /* 9. 道のりの数（面が段を1回も送っていなければ「確かめられない」） */
  const [ok, detail] = await e2e.stepsCheck([td.jstDay(startedMs), td.jstDay(Date.now())]);
  result.rows.push({ name: "試しの回が応援所の道のりの数（islandSteps）に入らない", ok, detail });
  say(`${ok === true ? "OK " : ok === false ? "NG " : "?? "}道のりの数（${detail}）`);
  result.notes.push("あやとへの知らせ: 付箋の口は書くだけで、書き込みで起きる関数も無い（メール・push・LINE・配信のチャットは鳴らない）");

  const code = result.stopped ? 2 : result.rows.every((r) => r.ok === true) ? 0 : 1;
  return [code, result];
}

/* ---------------------------------------------------------------- 表 */

function summary(code, result) {
  const verdict = code === 0 ? "合格" : code === 1 ? "落ちた行がある" : "回せなかった";
  const L = [`## 応援所の非公開の問い合わせを本番で通した — ${verdict}`, "", `面: ${result.site}・始めた時刻 ${result.startedAt}`];
  if (result.stopped) L.push("", `**止まった: ${result.stopped}**`);
  L.push("", "| 確かめ | 結果 | 数 |", "| --- | --- | --- |");
  for (const r of result.rows) L.push(`| ${r.name} | ${r.ok === true ? "OK" : r.ok === false ? "NG" : "?"} | ${r.detail || ""} |`);
  if (!result.rows.length) L.push("| — | — | — |");
  if (result.notes.length) L.push("", ...result.notes.map((n) => `- ${n}`));
  L.push("", "本文・名前・uid・トークン・付箋の ID は、表にもログにも出していない（数と種類だけ）。");
  return L.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let code = 2;
  let result = { site: process.env.TIP_E2E_SITE ?? "", startedAt: new Date().toISOString(), rows: [], notes: [], stopped: null };
  try {
    [code, result] = await main();
  } catch (e) {
    result.stopped = result.stopped ?? `準備で止まった: ${why(e)}`;
    code = 2;
  }
  const md = summary(code, result);
  mkdirSync(OUT, { recursive: true });
  writeFileSync(join(OUT, "result.json"), JSON.stringify({ ...result, code }, null, 2));
  writeFileSync(join(OUT, "summary.md"), md + "\n");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
  /* 注記にも同じ表を出す（ログ本体が読めない日でも、run の注記は `check-runs/{id}/annotations` から読める）。数と種類だけ */
  if (process.env.GITHUB_ACTIONS) {
    const line = result.rows.map((r) => `${r.ok === true ? "OK" : r.ok === false ? "NG" : "??"} ${r.name}（${r.detail || ""}）`);
    const head = `終了 ${code}${result.stopped ? `・止まった: ${result.stopped}` : ""}`;
    const esc = (s) => s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
    console.log(`::notice title=tip-ask::${esc([head, ...line].join("\n"))}`);
  }
  say(`終わり: ${code}`);
  process.exit(code);
}
