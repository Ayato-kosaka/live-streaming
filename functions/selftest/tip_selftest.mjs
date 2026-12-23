/**
 * 島で受ける投げ銭（`functions/src/tip.ts`。#1405）の確かめ。**鍵もネットも使わない。**
 *
 * ## 本物のルータを動かす
 *
 * `api_trust_selftest.mjs` と同じ手。`onRequest` を差し替えて `islandApi.ts` が
 * 登録した関数を掴み、Firestore は手元の Map、Stripe は**窓口だけ偽物**にする。
 *
 *     onRequest(opts, handler) → handler を持って帰る
 *     admin.firestore()        → 手元の Map（取引・`increment`・深い merge まで）
 *     admin.auth()             → 決め打ちの合言葉
 *     require("stripe")        → 支払い画面を作る・支払いを引くところだけ偽物。
 *                                **署名の確かめ（`Stripe.webhooks`）は本物**
 *     require("googleapis")    → YouTube の窓口（鍵・配信を探す・チャットに書く）だけ偽物。
 *                                **探すと、その鍵の持ち主の配信だけが返る**（本物と同じ）
 *     globalThis.fetch         → Doneru の累計（豚の額を測るため）
 *
 * 知らせの署名は `Stripe.webhooks.generateTestHeaderString` で作る。
 * 鍵は `whsec_selftest…` の偽物で、**本物の Stripe には1回も届かない。**
 * YouTube の鍵も偽の字で、**本番の配信のチャットには1回も書かない。**
 *
 * ## 先に「通る」を見る（`docs/island-standards.md` §15）
 *
 * 偽の置き場が壊れていると、どの口も 500 で落ちて「全部断られた」に見える。
 * 支払い画面が作れること・正しい知らせが書けることを先に見て、
 * どちらかが通らなければ数字を出さずに 2 で落ちる。
 *
 * ## 対照（§13）
 *
 * 守りを1本ずつ外した写しで自分をもう一度回し、**狙った足だけが**赤くなるかを見る。
 * 外したのに何も赤くならなければ、その守りは最初から効いていない。
 *
 * | `TIP_BREAK=` | 何を外すか | 赤くなるはずの足 |
 * | --- | --- | --- |
 * | `sig` | 署名を確かめずに本文を読む | 署名違い |
 * | `dup` | 「もう在るか」を見ない（前の安い門と、取引の中の門の両方） | 同じ知らせ2回 |
 * | `ng` | 禁止ワードを見ない | 禁止ワードの3本（当たらない足は通ったまま） |
 * | `live` | テストの支払いを本番として扱う | テストの支払いの2本＋チャットのテストの支払い |
 * | `chatlive` | テストの支払いでもチャットの1行を作る | チャットのテストの支払い |
 * | `chatdup` | `written` でなくてもチャットに書く | 同時に2通 |
 * | `chatkey` | 案内鳥の鍵が空でも窓口を作る | 鍵なし |
 * | `chatoff` | 配信していなくても書きに行く | 配信していない |
 * | `chatwho` | 書くのにあやとの鍵を使う | 配信中・本番 |
 * | `chatcatch` | YouTube が投げたものを飲まない | 例外でも 200 |
 * | `chatcap` | 待つ上限を外す | 上限まで |
 * | `tx5xx` | 書けなかった知らせに 200 を返す（飲む） | DB の一時的な失敗・書いた直後に落ちる・返金が落ちる |
 * | `async` | 後から確定した知らせ（`async_payment_succeeded`）を受けない | 後から確定（succeeded） |
 * | `unpaid` | 払われていない Session でも書く | 払われていない知らせ・後から確定の2本 |
 * | `owner` | `GET /tip/status` で本人かを見ない | 他人の session |
 * | `statuspaid` | `GET /tip/status` が、払い済みでも書かない | 遅れて届くの2本・聞いて書くのが落ちる・テストの Session・額の改ざん |
 * | `idem` | 支払い画面に idempotency key を渡さない | 連打の2本 |
 * | `quiet` | 照合で書いた1件も鳴らす | 届かないの2本・照合の本番とテストの混在 |
 * | `grace` | 払ったばかりの1件にも照合が触る | 30分より新しい |
 * | `diff` | 照合が食い違いを見ない | 額が食い違う・札の中身 |
 * | `chatsan` | 名前が「さん」で終わっても「さん」を足す | 「さん」で終わる名前 |
 * | `pmcard` | 支払い方法をカードに絞る（前の形） | 絞らない |
 * | `pmcoff` | 設定の ID があっても渡さない | 設定の ID を渡す |
 * | `pmcshape` | 設定の ID の形を見ない | 形の違う ID |
 * | `namesync` | Functions の面の名前だけを替える（サイトとずれる） | 名前の突き合わせ・支払い画面の中身 |
 * | `tester` | 誰でも試しの人にする（claim を見ない） | 鍵の4通りのうち本番が在る3本・claim の2本ほか |
 * | `testerbody` | 体の `tipTest` でも試しの人にする | claim の無い人は何を足しても本番 |
 * | `testertruthy` | claim が真そのものでなくても（`"true"`・`1`）試しの人にする | claim が真そのものでない |
 * | `testerlive` | 試しの人にテストの鍵が無ければ本番の鍵で作る | 本番の鍵だけ |
 * | `keyname` | 鍵の種類を字の頭ではなく変数の名前で決める | テストの鍵だけ・字の頭・いまの形ほか |
 * | `pmcpair` | 支払い方法の設定をいつも `STRIPE_TIP_PMC` から読む | 設定は鍵と対 |
 * | `mode` | 照らせた秘密の種類と知らせの `livemode` を突き合わせない | 本番の秘密の livemode:false・テストの秘密の livemode:true |
 * | `statuskey` | 画面の確かめがいつも本番の鍵で引く | Session の頭の鍵で引くほか |
 * | `chargekey` | 手数料をいつも本番の鍵で引く | テストの秘密の知らせの手数料 |
 * | `reconcileone` | 照合が1本目の鍵しか回さない | 照合の両方の鍵・片方がしくじるほか |
 *
 * `sig` は 12章の知らせの足も赤くする（署名を確かめないと、どの秘密で照らせたか＝
 * 本番かテストかも決まらない）。
 *
 * `dup` と `ng` も、チャットの足を赤くする（同じ守りに乗っているので）。
 * `dup` は、送り直し・同時・遅れて届く・照合のあとの知らせも赤くする
 * （どれも「もう在るか」の1本に乗っている）。
 *
 * ## 偽の置き場のしくじり（決定の記録 0023）
 *
 * `fail.txFails`（取引が何も書かずに投げる）・`fail.txCrash`（取引が**書き終えて
 * から**投げる）・`fail.setFails`（取引の外の書き込みが投げる）。取引は1本ずつ
 * 通す（本物はぶつかった取引をやり直させるので、結果は同じ）。
 * Stripe の側の Session は `sessions`（`onStripe()` で置く）。**偽の窓口は、本物と同じく
 * 自分の鍵の種類（本番・テスト）の Session と支払いだけを見せる**（決定の記録 0029）。
 *
 * 回しかた:
 *
 * ```bash
 * node functions/selftest/tip_selftest.mjs
 * ```
 *
 * 0=ぜんぶ通った / 1=抜けたものがある / 2=確かめられなかった
 */

import {execFileSync, spawn} from "node:child_process";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const LIB = join(FUNCTIONS, "lib");
const SELF = fileURLToPath(import.meta.url);
/** 外す守り。**親（対照を回す側）では空。** */
const BREAK = process.env.TIP_BREAK ?? "";

let ok = 0;
let bad = 0;
/** 落ちた足の名前。対照は子の出力からこれを拾う */
const fell = [];

/**
 * 1本の確かめ。
 * @param {string} name 足の名前（対照はこの名前で突き合わせる）
 * @param {boolean} good 通ったか
 * @param {string} [why] 落ちたときに出す中身（**偽の字だけ**）
 */
function check(name, good, why = "") {
  if (good) {
    ok += 1;
    console.log(`  ok   ${name}`);
    return;
  }
  bad += 1;
  fell.push(name);
  console.log(`  NG   ${name}${why ? ` — ${why}` : ""}`);
}

/** 確かめようがない。**数字を1つも出さずに落ちる。** */
const blind = (why) => {
  console.error(`確かめられなかった: ${why}`);
  process.exit(2);
};

/* ================= 偽の Firestore ================= */

/** コレクション名 → 書類ID → 中身。**ぜんぶ偽の字。** */
const store = new Map();
/** 起きた書き込み（`{col, id}` だけ） */
let writes = [];
/**
 * 次の1回だけ、この書類（`col/id`）を「無い」と読ませる。**同じ知らせが同時に
 * 2通来て、2通とも取引の手前の安い門をすり抜けた**形を作るため。
 */
let hideOnce = "";
/** 出たログ。**素性が出ていないかを最後に数える。** */
const logs = [];
/**
 * 置き場のしくじりを作る。**DB の一時的な失敗**と**書いた直後に落ちる**の2つ。
 * 当たるのは **`islandSiteTips` を読む取引だけ**（1日の枠の取引は落とさない）。
 * txFails: 次の n 回の取引が、何も書かずに投げる（`UNAVAILABLE`）
 * txCrash: 次の n 回の取引が、**書き終えてから**投げる（書いたのに返事が届かない）
 * setFails: 次の n 回の `set`（取引の外）が投げる
 */
let fail = {txFails: 0, txCrash: 0, setFails: 0};
const unavailable = () =>
  Object.assign(new Error("selftest unavailable"), {code: 14});

/** `FieldValue.increment` の印 */
const INC = Symbol("increment");

const isPlain = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v) && !v[INC];

/**
 * 書く中身を、いまの中身に当てる。**深い merge と `increment` まで。**
 * @param {unknown} cur いまの値
 * @param {unknown} v 書く値
 * @param {boolean} merge merge するか
 * @return {unknown} 当てたあとの値
 */
function apply(cur, v, merge) {
  if (v && typeof v === "object" && v[INC] !== undefined) {
    return (typeof cur === "number" ? cur : 0) + v[INC];
  }
  if (!isPlain(v)) return v;
  const base = merge && isPlain(cur) ? {...cur} : {};
  for (const [k, x] of Object.entries(v)) {
    base[k] = apply(base[k], x, merge);
  }
  return base;
}

function seed(col, id, v) {
  if (!store.has(col)) store.set(col, new Map());
  store.get(col).set(id, v);
}
const read = (col, id) => store.get(col)?.get(id);
const count = (col) => store.get(col)?.size ?? 0;

const snapOf = (col, id, v) => ({
  id,
  exists: v !== undefined,
  data: () => (v === undefined ? undefined : structuredClone(v)),
  get: (k) => (v === undefined ? undefined : v[k]),
  ref: refOf(col, id),
});

function refOf(col, id) {
  return {
    id,
    path: `${col}/${id}`,
    get: async () => {
      if (hideOnce === `${col}/${id}`) {
        hideOnce = "";
        return snapOf(col, id, undefined);
      }
      return snapOf(col, id, read(col, id));
    },
    set: async (v, opt) => {
      if (fail.setFails > 0) {
        fail.setFails -= 1;
        throw unavailable();
      }
      writes.push({col, id});
      seed(col, id, apply(read(col, id), v, !!opt?.merge));
    },
    update: async (v) => {
      writes.push({col, id});
      seed(col, id, apply(read(col, id), v, true));
    },
    delete: async () => {
      writes.push({col, id});
      store.get(col)?.delete(id);
    },
    collection: (sub) => query(`${col}/${id}/${sub}`),
  };
}

function query(col, q = {where: [], lim: 0}) {
  const next = (patch) => query(col, {...q, ...patch});
  return {
    doc: (id) => refOf(col, id),
    where: (f, op, v) => {
      if (!["==", "!=", "<", ">=", "in"].includes(op)) {
        blind(`偽の Firestore が知らない演算子: ${op}`);
      }
      return next({where: [...q.where, [f, op, v]]});
    },
    orderBy: () => next({}),
    limit: (n) => next({lim: n}),
    select: () => next({}),
    startAfter: () => next({}),
    get: async () => {
      let rows = [...(store.get(col) ?? new Map()).entries()].filter(
        ([, v]) => q.where.every(([f, op, want]) => {
          const x = v?.[f];
          if (op === "==") return x === want;
          if (op === "!=") return x !== want && x !== undefined;
          if (op === "<") return x < want;
          if (op === ">=") return x >= want;
          return Array.isArray(want) && want.includes(x);
        }),
      );
      if (q.lim) rows = rows.slice(0, q.lim);
      const docs = rows.map(([id, v]) => snapOf(col, id, v));
      return {empty: !docs.length, size: docs.length, docs,
        forEach: (f) => docs.forEach(f)};
    },
  };
}

const fakeDb = {
  collection: (name) => query(name),
  doc: (p) => {
    const i = p.indexOf("/");
    return refOf(p.slice(0, i), p.slice(i + 1));
  },
  getAll: async (...refs) => Promise.all(refs.map((r) => r.get())),
  /* **取引は1本ずつ通す**（本物は、同じ書類に触る取引がぶつかると片方を
     やり直させるので、結果は1本ずつ通したのと同じになる）。 */
  runTransaction: (fn) => {
    const run = txLock.then(async () => {
      let tips = false;
      const out = await fn({
        get: async (x) => {
          if (String(x.path).startsWith("islandSiteTips/")) {
            tips = true;
            if (fail.txFails > 0) {
              fail.txFails -= 1;
              throw unavailable();
            }
          }
          return x.get();
        },
        set: (r, v, o) => {
          writes.push({col: r.path.split("/")[0], id: r.id});
          seed(r.path.split("/")[0], r.id, apply(read(r.path.split("/")[0],
            r.id), v, !!o?.merge));
        },
        update: (r, v) => r.update(v),
        delete: (r) => r.delete(),
      });
      if (tips && fail.txCrash > 0) {
        fail.txCrash -= 1;
        throw unavailable();
      }
      return out;
    });
    txLock = run.catch(() => {});
    return run;
  },
};
/** 取引を1本ずつ通すための鎖 */
let txLock = Promise.resolve();

/** 合言葉。**ぜんぶ偽の字。** */
const TOKENS = {
  "tok-ayato": {uid: "uid-ayato", name: "おーなー"},
  "tok-a": {uid: "uid-a", name: "ひとりめ"},
  "tok-b": {uid: "uid-b", name: "ふたりめ"},
  "tok-c": {uid: "uid-c", name: "さんにんめ"},
  /* 試しの人（custom claim `tipTest: true`。本物は Admin SDK だけが付けられる）と、
     claim が真そのものでない2人（字の "true"・数の 1）。決定の記録 0029 */
  "tok-t": {uid: "uid-t", name: "ためし", tipTest: true},
  "tok-u": {uid: "uid-u", name: "もじ", tipTest: "true"},
  "tok-v": {uid: "uid-v", name: "いち", tipTest: 1},
};

const fakeAdmin = {
  apps: [],
  initializeApp: () => {
    fakeAdmin.apps.push({});
  },
  firestore: Object.assign(() => fakeDb, {
    FieldValue: {
      serverTimestamp: () => 0,
      delete: () => null,
      increment: (n) => ({[INC]: n}),
    },
    FieldPath: {documentId: () => "__name__"},
    Timestamp: {now: () => ({toMillis: () => Date.now()})},
    AggregateField: {count: () => ({}), sum: () => ({})},
  }),
  storage: () => {
    throw new Error("偽の admin は置き場を持たない");
  },
  auth: () => ({
    verifyIdToken: async (t) => {
      const who = TOKENS[t];
      if (!who) throw new Error("bad token");
      return who;
    },
  }),
};

const say = (a) =>
  a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ");
const fakeFunctions = {
  logger: {
    warn: (...a) => logs.push(`warn ${say(a)}`),
    info: (...a) => logs.push(`info ${say(a)}`),
    error: (...a) => logs.push(`error ${say(a)}`),
    debug: () => {},
  },
};

/* ================= 偽の Stripe（窓口だけ） ================= */

const nodeRequire = createRequire(join(FUNCTIONS, "package.json"));
/** 本物。**署名の確かめと、知らせの署名づくりはこちら。** */
const RealStripe = nodeRequire("stripe");
/**
 * 鍵の種類（字の頭）。**偽の窓口も、本物と同じく自分の種類のものだけを見せる**
 * （本番の鍵にテストの Session は見えない。逆も）。口が鍵を取り違えると、引けずに落ちる。
 * 偽の字の約束: `pi_test_` で始まる支払いはテストの側に、ほかは本番の側に在る。
 * @param {string} k 鍵
 * @return {string} `live` / `test` / `?`
 */
const modeOfKey = (k) => (/^(?:sk|rk)_live_/.test(k) ? "live" :
  /^(?:sk|rk)_test_/.test(k) ? "test" : "?");
/** 支払い画面を作った鍵の種類（`created` と同じ順） */
let createdWith = [];
/** Session を1つ引いた・並べた・支払いを引いた鍵の種類 */
let askedWith = [];
let listedWith = [];
let piWith = [];
/** この種類の鍵だけ、Session を並べるのがしくじる（空なら無し） */
let downMode = "";
/** 支払い画面を作ったときに渡された中身 */
let created = [];
/** 支払い画面を作ったときに渡された idempotency key（無ければ null） */
let createdKeys = [];
/** 鍵 → 最初に頼まれた中身と返したもの（**Stripe と同じく、同じ鍵には同じ返事**） */
let idem = new Map();
/** 支払いを引きに来たら、しくじるか */
let retrieveFails = false;
/**
 * Stripe の側に在る Session（画面の確かめと照合が引く）。ID → Session。
 * **偽の字だけ。** 本物の Stripe には1回も届かない。
 */
let sessions = new Map();
/** Session を引く・並べるのが、しくじるか */
let stripeDown = false;
/** Session を並べに来た回数・1つ引きに来た回数 */
let listed = 0;
let asked = 0;

const stripeRefusal = (type, extra = {}) =>
  Object.assign(new Error(`selftest ${type}`), {type, ...extra});

/**
 * 窓口の偽物。`new Stripe(key)` の形で作られる。
 * @param {string} key 鍵（使わない）
 */
function FakeStripe(key) {
  if (!(this instanceof FakeStripe)) return new FakeStripe(key);
  const mode = modeOfKey(key);
  const live = mode === "live";
  /** 本番の鍵には本番のものだけ、テストの鍵にはテストのものだけ */
  const mine = (s) => (s?.livemode === true) === live;
  this.checkout = {sessions: {
    create: async (p, opt) => {
      const k = opt?.idempotencyKey ?? null;
      createdKeys.push(k);
      const want = JSON.stringify(p);
      /* idempotency key は鍵（アカウントの本番・テスト）ごと（本物と同じ） */
      const ik = k ? `${mode}:${k}` : null;
      if (ik && idem.has(ik)) {
        const was = idem.get(ik);
        if (was.want !== want) throw stripeRefusal("StripeIdempotencyError");
        return was.out;
      }
      created.push(structuredClone(p));
      createdWith.push(mode);
      const out = {id: `cs_${live ? "live" : "test"}_selftest${created.length}`,
        url: `https://checkout.invalid/c/pay/x${created.length}`};
      if (ik) idem.set(ik, {want, out});
      return out;
    },
    retrieve: async (id, opt) => {
      asked += 1;
      askedWith.push(mode);
      if (stripeDown) throw stripeRefusal("StripeConnectionError");
      const s = sessions.get(id);
      if (!s || !mine(s)) {
        throw stripeRefusal("StripeInvalidRequestError",
          {code: "resource_missing", statusCode: 404});
      }
      const out = structuredClone(s);
      /* 頼まれたら手数料まで展開する（本物と同じ）。 */
      if ((opt?.expand ?? []).includes(
        "payment_intent.latest_charge.balance_transaction")) {
        out.payment_intent.latest_charge.balance_transaction = {net: 745};
      }
      return out;
    },
    list: async (p) => {
      if (stripeDown || downMode === mode) {
        throw stripeRefusal("StripeConnectionError");
      }
      listed += 1;
      listedWith.push(mode);
      let rows = [...sessions.values()]
        .filter((s) => mine(s) && s.created >= (p?.created?.gte ?? 0) &&
          (!p?.status || s.status === p.status))
        .sort((a, b) => b.created - a.created || (a.id < b.id ? -1 : 1));
      if (p?.starting_after) {
        rows = rows.slice(rows.findIndex((s) => s.id === p.starting_after) + 1);
      }
      const page = rows.slice(0, p?.limit ?? 10);
      return {data: structuredClone(page), has_more: rows.length > page.length};
    },
  }};
  this.paymentIntents = {retrieve: async (id) => {
    piWith.push(mode);
    if (retrieveFails) throw Object.assign(new Error("x"), {type: "Err"});
    if (String(id).startsWith("pi_test_") === live) {
      throw stripeRefusal("StripeInvalidRequestError",
        {code: "resource_missing", statusCode: 404});
    }
    return {latest_charge: {balance_transaction: {net: 745}}};
  }};
}
FakeStripe.webhooks = RealStripe.webhooks;

/* ================= 偽の YouTube（googleapis の窓口だけ） ================= */

/** あやとの鍵と案内鳥の鍵。**偽の字。** 窓口は、どちらの鍵で作られたかを覚える */
const RT_AYATO = "rt-ayato-selftest";
const RT_GUIDE = "rt-guide-selftest";
/** いま配信中のチャット。**偽の字。** */
const LIVE_CHAT = "chat-selftest-live";
/**
 * 偽の YouTube の様子。`setup()` で毎回入れ直す。
 * live: あやとが配信しているか / fails: 書くと断る / hangMs: 書くのにかかる時間
 * lists: 配信を探した鍵 / inserts: 書いた鍵・チャット・1行
 */
let yt = {};
const ytReset = () => {
  yt = {live: true, fails: false, hangMs: 0, lists: [], inserts: []};
};
ytReset();

/** `new google.auth.OAuth2(…)` の偽物。鍵（refresh token）だけを覚える。 */
class FakeOAuth2 {
  constructor() {
    this.rt = "";
  }
  setCredentials(c) {
    this.rt = String(c?.refresh_token ?? "");
  }
  async getAccessToken() {
    return {token: "at-selftest"};
  }
}

/** 断りの形（googleapis が投げるものと同じ欄）。**中身は偽の字。** */
const ytRefusal = (status, reason) =>
  Object.assign(new Error(`selftest refused ${status}`),
    {status, errors: [{reason}]});

/**
 * `google.youtube({auth})` の偽物。**探すと、その鍵の持ち主の配信だけが返る**
 * （`broadcastStatus` は本物でも持ち主の配信に絞る）。配信しているのはあやとだけ。
 * @param {object} o `{auth}`
 * @return {object} 窓口
 */
const fakeYoutube = ({auth}) => ({
  liveBroadcasts: {list: async (p) => {
    yt.lists.push({who: auth.rt, status: p?.broadcastStatus});
    const mine = auth.rt === RT_AYATO && yt.live &&
      p?.broadcastStatus === "active";
    return {data: {items: mine ?
      [{id: "b-selftest", snippet: {liveChatId: LIVE_CHAT}}] : []}};
  }},
  liveChatMessages: {
    insert: async (p) => {
      const sn = p?.requestBody?.snippet ?? {};
      /* **書きに来た時点で数える。** 待たせて返す回も、数は1回 */
      yt.inserts.push({who: auth.rt, chat: sn.liveChatId ?? null,
        text: sn.textMessageDetails?.messageText});
      if (!sn.liveChatId) throw ytRefusal(400, "liveChatNotFound");
      if (yt.fails) throw ytRefusal(403, "forbidden");
      if (yt.hangMs) await new Promise((r) => setTimeout(r, yt.hangMs));
      return {data: {}};
    },
    list: async () => ({data: {items: []}}),
  },
});

const RealGoogleapis = nodeRequire("googleapis");
/** 窓口と鍵だけ差し替える。ほかの口が使う `google.auth.GoogleAuth` などは本物のまま */
const fakeGoogle = Object.create(RealGoogleapis.google);
fakeGoogle.auth = Object.create(RealGoogleapis.google.auth);
fakeGoogle.auth.OAuth2 = FakeOAuth2;
fakeGoogle.youtube = fakeYoutube;
const fakeGoogleapis = {google: fakeGoogle};
/* あやとの窓口は読み込んだときに作られるので、読み込む前に鍵を入れる */
process.env.YOUTUBE_REFRESH_TOKEN = RT_AYATO;

/* ================= lib を読み込む ================= */

if (!BREAK) {
  console.log("# tsc を回して、いまの src から読み込む");
  try {
    execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"],
      {cwd: FUNCTIONS});
  } catch (e) {
    blind(`tsc が通らない: ${String(e).slice(0, 200)}`);
  }
}

/**
 * `TIP_BREAK=` → `lib/` のどのファイルの、どこをどう外すか。
 * [ファイル, 探す字, 置き換える字]
 */
const BREAKS = {
  sig: [["tip",
    "stripe_1.default.webhooks.constructEvent(raw, sig, secret)",
    "JSON.parse(raw.toString(\"utf8\"))",
  ]],
  dup: [["tip", "if (before.exists)", "if (false)"],
    ["tip", "if (cur.exists)", "if (false)"]],
  ng: [["tip", "return words.some((w) => m.includes(w));", "return false;"]],
  live: [["tip",
    "const livemode = o.livemode === true;",
    "const livemode = true;",
  ]],
  chatlive: [["tip",
    "const chat = livemode && conf ? (0, exports.tipChatLine)(name, yen, shown) : \"\";",
    "const chat = conf ? (0, exports.tipChatLine)(name, yen, shown) : \"\";",
  ]],
  chatdup: [["tip", "if (outcome === \"written\" && chat)", "if (chat)"]],
  chatkey: [["youtubeClient", "if (!token)\n        return null;", ""]],
  chatoff: [["liveChat", "if (!chat)\n        return \"not-live\";", ""]],
  chatwho: [["liveChat",
    "await yt.liveChatMessages.insert(",
    "await youtubeClient_1.youtube.liveChatMessages.insert(",
  ]],
  chatcatch: [["tip",
    ", (e) => ({ said: \"failed\", why: whyOf(e) })",
    "",
  ]],
  chatcap: [["tip", "Promise.race([said, late])", "said"]],
  /* ---- 決定の記録 0023（届かない・遅れる・落ちる） ---- */
  tx5xx: [["tip",
    "not written`, codeOf(e));\n            res.status(503).json({ error: \"try again\" });",
    "not written`, codeOf(e));\n            res.json({ received: true });",
  ]],
  async: [["tip",
    "event.type === \"checkout.session.async_payment_succeeded\"", "false"]],
  unpaid: [["tip",
    "if (s.payment_status !== \"paid\")\n        return { outcome: \"unpaid\", chat: \"\" };",
    "",
  ]],
  owner: [["tip", "if (v.uid !== who.uid) {", "if (false) {"],
    ["tip", "md.src !== exports.TIP_SRC || md.uid !== who.uid",
      "md.src !== exports.TIP_SRC"]],
  statuspaid: [["tip", "if (state !== \"paid\") {", "if (true) {"]],
  idem: [["tip",
    "idempotencyKey: `tip-checkout-${who.uid}-${attempt}`",
    "idempotencyKey: undefined",
  ]],
  quiet: [["tipReconcile", "notify: false,", "notify: true,"]],
  grace: [["tipReconcile",
    "if (now - paidAtOf(s) < exports.RECONCILE_GRACE_MS) {", "if (false) {"]],
  diff: [["tipReconcile", "const diff = differences(rec, s);",
    "const diff = [];"]],
  /* ---- #1477（呼び名・チャットの1行・支払い方法） ---- */
  chatsan: [["tip", "name.endsWith(\"さん\") ? name : ", ""]],
  pmcard: [["tip",
    "payment_method_configuration: tipPaymentConfig(key),",
    "payment_method_configuration: tipPaymentConfig(key), " +
      "allowed_payment_method_types: [\"card\"],",
  ]],
  pmcoff: [["tip",
    "payment_method_configuration: tipPaymentConfig(key),",
    "payment_method_configuration: undefined,",
  ]],
  pmcshape: [["tip", "return PMC_ID.test(v) ? v : undefined;",
    "return v || undefined;"]],
  namesync: [["tip", "exports.TIP_PLACE = \"あやと配信の応援所\";",
    "exports.TIP_PLACE = \"あやとに投げ銭\";"]],
  /* ---- 決定の記録 0029（本番の鍵とテストの鍵） ---- */
  tester: [["tip", "return t.uid === uid && t.tipTest === true;",
    "return true;"]],
  testerbody: [["tip",
    "const tester = keys.live ? await isTipTester(q.auth, who.uid) : false;",
    "const tester = keys.live ? (q.body.tipTest === true || " +
      "await isTipTester(q.auth, who.uid)) : false;",
  ]],
  testertruthy: [["tip", "t.tipTest === true;", "!!t.tipTest;"]],
  testerlive: [["tip",
    "return tester ? (_b = keys.test) !== null && _b !== void 0 ? _b : null : keys.live;",
    "return tester ? (_b = keys.test) !== null && _b !== void 0 ? _b : keys.live : keys.live;",
  ]],
  keyname: [["tip", "const mode = (0, exports.keyMode)(key);",
    "const mode = key ? (s.key === \"STRIPE_SECRET_KEY\" ? \"live\" : \"test\") : null;"]],
  pmcpair: [["tip",
    "pmc: ((_c = process.env[s.pmc]) !== null && _c !== void 0 ? _c : \"\").trim(),",
    "pmc: (process.env.STRIPE_TIP_PMC || \"\").trim(),",
  ]],
  mode: [["tip", "if ((event.livemode === true) !== (mode === \"live\")) {",
    "if (false) {"]],
  statuskey: [["tip", "const stripe = stripeFor(mode);",
    "const stripe = stripeFor(\"live\");"]],
  chargekey: [["tip", "stripeFor(livemode ? \"live\" : \"test\")",
    "stripeFor(\"live\")"]],
  reconcileone: [["tipReconcile",
    "const modes = [\"live\", \"test\"].filter((m) => !!keys[m]);",
    "const modes = [\"live\", \"test\"].filter((m) => !!keys[m]).slice(0, 1);",
  ]],  /* ---- 配信エフェクト（決定の記録 0038） ---- */
  fxbody: [["tip", "!(0, exports.canPickEffect)(effect, yen)", "false"]],
  fxmeta: [["tip", ", (typeof effect === \"string\" ? { effect } : {}));",
    ");"]],
  fxpaid: [["tip",
    "const effect = (0, exports.canPickEffect)(fx, yen) ? fx : null;",
    "const effect = fx || null;"]],
  fxfeed: [["tip",
    "at: paidAt }, (effect ? { effect } : {}))", "at: paidAt })"]],
  fxsync: [["tip", "{ id: \"radiance\", name: \"後光と金の花びら\", from: 10000 }",
    "{ id: \"radiance\", name: \"後光と金の花びら\", from: 5000 }"]],
  /* ---- 演出なし・キャラクターの希望（決定の記録 0050） ---- */
  fxnone: [["tip", "v === exports.TIP_FX_NONE || (0, exports.canChooseEffect)(v, yen)",
    "(0, exports.canChooseEffect)(v, yen)"]],
  wishlen: [["tip", "if (wished.length > exports.TIP_WISH_MAX) {", "if (false) {"]],
  wishchar: [["tip", "wished && !(await hasCharacter(channelId)) ? wished : \"\"",
    "wished"]],
};
if (BREAK && !BREAKS[BREAK]) blind(`知らない TIP_BREAK: ${BREAK}`);
/** 当たった細工の数。**読み込みのあとで、全部当たったかを見る** */
let broke = 0;

let handler = null;
/** 定期実行（`tipReconcile`）の本体 */
let scheduled = null;
const loaded = new Map();

function load(name) {
  if (loaded.has(name)) return loaded.get(name);
  const file = join(LIB, `${name}.js`);
  let src = readFileSync(file, "utf8");
  for (const [where, from, to] of BREAKS[BREAK] ?? []) {
    if (where !== name) continue;
    /* **当たらなかった細工を、黙って見逃さない。** 当たらなければ、
       壊していない字を測ることになる。 */
    if (!src.includes(from)) blind(`TIP_BREAK=${BREAK} が当たらなかった`);
    src = src.split(from).join(to);
    broke += 1;
  }
  const mod = {exports: {}};
  loaded.set(name, mod.exports);
  const req = (id) => {
    if (id === "firebase-admin") return fakeAdmin;
    if (id === "firebase-functions") return fakeFunctions;
    if (id === "firebase-functions/v2/https") {
      return {onRequest: (_o, h) => {
        handler = h;
        return h;
      }};
    }
    if (id === "firebase-functions/v2/scheduler") {
      return {onSchedule: (_o, h) => {
        if (name === "islandApi") scheduled = h;
        return h;
      }};
    }
    if (id === "stripe") return FakeStripe;
    if (id === "googleapis") return fakeGoogleapis;
    if (id.startsWith("./")) return load(id.slice(2));
    return nodeRequire(id);
  };
  new Function("require", "exports", "module", "__filename", "__dirname", src)(
    req, mod.exports, mod, file, dirname(file),
  );
  loaded.set(name, mod.exports);
  return mod.exports;
}

/** Doneru の累計。**豚の額を測るためだけ。** 本物の Doneru には届かない。 */
const DONERU = 1000;
globalThis.fetch = async (url) => {
  if (String(url).includes("doneru")) {
    return {ok: true, status: 200, json: async () => ({amount: DONERU})};
  }
  return {ok: true, status: 200, json: async () => ({items: []})};
};
process.env.DONERU_GOAL_KEY = "d".repeat(32);

try {
  load("islandApi");
} catch (e) {
  blind(`lib/islandApi.js を読み込めなかった: ${String(e).slice(0, 300)}`);
}
if (typeof handler !== "function") blind("onRequest から本体を取り出せなかった");
if (typeof scheduled !== "function") blind("onSchedule から照合の本体を取り出せなかった");
if (BREAK && broke !== BREAKS[BREAK].length) {
  blind(`TIP_BREAK=${BREAK} の細工が ${broke}/${BREAKS[BREAK].length} しか当たらなかった`);
}
/* **対照の子は、チャットを待つ上限を1秒に縮める。** 本物の数（4秒）で待つのは親の足が見ている。
   43本の子がどれも同じ4秒を寝て待ち、並べても1分近くが待ちだけだった（2026-12-23）。上限で返るか・
   上限の無い形（chatcap）で赤くなるかは、縮めた数でも同じに見える */
if (BREAK && loaded.get("tip")?.TIP_CHAT_WAIT_MS > 1000) {
  loaded.get("tip").TIP_CHAT_WAIT_MS = 1000;
}
/** 配信のチャットを待つ上限。**口の数をそのまま読む**（ここに数を写さない） */
const CHAT_WAIT = loaded.get("tip")?.TIP_CHAT_WAIT_MS;
if (!Number.isInteger(CHAT_WAIT) || CHAT_WAIT <= 0) {
  blind("tip.ts の TIP_CHAT_WAIT_MS が読めない");
}

/* ================= 叩く ================= */

/**
 * 鍵と署名の秘密。**ぜんぶ偽の字。** 仕込み（`setup`）は**両方の鍵がある形**（本番の鍵に替えたあと）。
 * 本番の知らせは本番の秘密で、テストの知らせはテストの秘密で署名する（`deliver`）。
 * いまの形（`STRIPE_SECRET_KEY` にテストの鍵だけ）は 12章で見る。
 */
const SK = "sk_test_selftest";
const SK_LIVE = "sk_live_selftest";
const WHSEC = "whsec_selftest_aaaaaaaaaaaaaaaa";
const WHSEC_TEST = "whsec_selftest_tttttttttttttttt";
/** あやとの合言葉と、テスト用の合言葉。**偽の字。** */
const OWNER_KEY = "a".repeat(32);
const TEST_KEY = "e".repeat(32);
const CH_A = "UCaaaaaaaaaaaaaaaaaaaaaa";
const CH_B = "UCbbbbbbbbbbbbbbbbbbbbbb";
const CH_T = "UCtttttttttttttttttttttt";

/** 仕込み。**ぜんぶ偽の字。** 鍵も毎回入れ直す。 */
function setup() {
  store.clear();
  created = [];
  createdKeys = [];
  idem = new Map();
  retrieveFails = false;
  sessions = new Map();
  stripeDown = false;
  listed = 0;
  asked = 0;
  createdWith = [];
  askedWith = [];
  listedWith = [];
  piWith = [];
  downMode = "";
  fail = {txFails: 0, txCrash: 0, setFails: 0};
  hideOnce = "";
  ytReset();
  process.env.STRIPE_SECRET_KEY = SK_LIVE;
  process.env.STRIPE_WEBHOOK_SECRET = WHSEC;
  process.env.STRIPE_SECRET_KEY_TEST = SK;
  process.env.STRIPE_WEBHOOK_SECRET_TEST = WHSEC_TEST;
  process.env.YOUTUBE_GUIDE_REFRESH_TOKEN = RT_GUIDE;
  delete process.env.STRIPE_TIP_PMC;
  delete process.env.STRIPE_TIP_PMC_TEST;
  seed("islandUsers", "uid-ayato", {admin: true, alertboxId: OWNER_KEY,
    channelId: "UCzzzzzzzzzzzzzzzzzzzzzz", name: "おーなー"});
  seed("islandUsers", "uid-a", {channelId: CH_A, handle: "@hitorime",
    name: "ひとりめ"});
  // チャンネルを結んでいない人
  seed("islandUsers", "uid-b", {name: "ふたりめ"});
  // よその人（チャンネルを結んである）
  seed("islandUsers", "uid-c", {channelId: CH_B, handle: "@sanninme",
    name: "さんにんめ"});
  // 試しの人と、claim が真そのものでない2人（どれもチャンネルを結んである）
  for (const u of ["uid-t", "uid-u", "uid-v"]) {
    seed("islandUsers", u, {channelId: CH_T, name: "ためしのひと"});
  }
  seed("islandFundConfig", "tip", {testAlertboxId: TEST_KEY,
    ngWords: ["ばかもの", "ＮＧワード"]});
  seed("island", "state", {fund: {box: {superchat: 5000, start: -2000,
    goal: {yen: 50000, label: "にせの目標"}}}});
}

/**
 * 1回叩く。**その回の書き込みの数を添えて返す。**
 * @param {object} c method / path / body / token / headers / raw
 * @return {Promise<object>} code / body / wrote
 */
async function call(c) {
  writes = [];
  const res = {
    code: 200, body: null, headers: {},
    status(n) {
      this.code = n;
      return this;
    },
    json(v) {
      this.body = v;
      return this;
    },
    set(k, v) {
      this.headers[String(k).toLowerCase()] = v;
      return this;
    },
    send(v) {
      this.body = v;
      return this;
    },
  };
  const headers = {...(c.headers ?? {})};
  if (c.token) headers.authorization = `Bearer ${c.token}`;
  const req = {
    path: `/island-api${c.path}`,
    method: c.method,
    headers,
    body: c.body ?? {},
    rawBody: c.raw,
    query: c.query ?? {},
  };
  try {
    await handler(req, res);
  } catch (e) {
    return {code: 599, body: {error: String(e).slice(0, 120)},
      wrote: writes.length};
  }
  return {code: res.code, body: res.body, wrote: writes.length};
}

const checkout = (body, token = "tok-a", headers = {}) =>
  call({method: "POST", path: "/tip/checkout", body, token, headers});

/** 島の口が作る metadata と同じ形（**この口が作った支払い**の印つき）。 */
const MD = {src: "island-tip", uid: "uid-a", channelId: CH_A,
  name: "@hitorime", message: "にせのメッセージ"};

/**
 * 払い終わった知らせ1通。
 * @param {object} o 変えるところ
 * @return {object} Stripe の Event の形
 */
function paidEvent(o = {}) {
  const livemode = o.livemode ?? true;
  return {
    id: o.evt ?? "evt_selftest_1",
    object: "event",
    type: o.type ?? "checkout.session.completed",
    livemode,
    created: Math.floor(Date.now() / 1000) - 5,
    data: {object: {
      id: o.session ?? (livemode ? "cs_live_selftest1" : "cs_test_selftest1"),
      object: "checkout.session",
      amount_total: o.yen ?? 777,
      currency: "jpy",
      payment_status: o.status ?? "paid",
      payment_intent: o.pi ??
        (livemode ? "pi_selftest_1" : "pi_test_selftest_1"),
      livemode,
      metadata: {...MD, ...(o.md ?? {})},
    }},
  };
}

/**
 * 知らせを送る。**署名は本物の道具で作る。**
 * @param {object} event 中身
 * **署名の鍵は、知らせの `livemode` に合ったほう**（本番の宛先・テストの宛先。決定の記録 0029）。
 * @param {object} [o] secret（署名の鍵）/ tamper（署名のあとで本文を変える）/ nosig
 * @return {Promise<object>} 返り
 */
function deliver(event, o = {}) {
  const payload = JSON.stringify(event);
  const sig = RealStripe.webhooks.generateTestHeaderString({
    payload,
    secret: o.secret ?? (event.livemode === true ? WHSEC : WHSEC_TEST),
  });
  const body = o.tamper ? payload.replace("777", "778") : payload;
  return call({
    method: "POST",
    path: "/stripe/webhook",
    headers: o.nosig ? {} : {"stripe-signature": sig},
    body: JSON.parse(body),
    raw: Buffer.from(body, "utf8"),
  });
}

const feedOf = (key) => read("islandAlertFeed", key);
const islandBox = () => read("island", "state")?.fund?.box?.island;

/* ================= 1. 先に「通る」を見る ================= */

console.log("\n# 1. 正しい頼みは通って、ちゃんと書かれる（先に見る）");
let passed = 0;
{
  setup();
  const r = await checkout({yen: 500, message: "がんばって"});
  const p = created[0] ?? {};
  const good = r.code === 200 && typeof r.body?.url === "string" && p.mode;
  check("支払い画面が作れる", !!good, `${r.code} ${JSON.stringify(r.body)}`);
  if (good) passed += 1;
}
{
  setup();
  const r = await deliver(paidEvent());
  const good = r.code === 200 && count("islandSiteTips") === 1 &&
    feedOf(OWNER_KEY)?.items?.length === 1;
  check("正しい知らせ → islandSiteTips 1件＋アラートの1枚に1件", good,
    `${r.code} ${JSON.stringify(r.body)} tips=${count("islandSiteTips")}`);
  if (good) passed += 1;
}
if (passed < 2) blind("通るはずの頼みが通らない（偽の置き場か読み込みが壊れている）");

/* ================= 2. 知らせ ================= */

console.log("\n# 2. Stripe からの知らせ");
{
  /* 鍵が違う・署名のあとで本文を変えた・署名が無い。**3つとも 400 と書き込み0。** */
  const seen = [];
  for (const o of [{secret: "whsec_wrong"}, {tamper: true}, {nosig: true}]) {
    setup();
    const r = await deliver(paidEvent(), o);
    seen.push(`${r.code}/${r.wrote}/${count("islandSiteTips")}`);
  }
  check("署名違い → 400 で何も書かない",
    seen.every((x) => x === "400/0/0"), seen.join(" "));
}
{
  setup();
  await deliver(paidEvent());
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  const item = feedOf(OWNER_KEY)?.items?.[0] ?? {};
  check("台帳の元に Stripe の値で書く（額・時刻・本番の印・支払いの ID）",
    t.amount === 777 && t.currency === "JPY" && t.livemode === true &&
      t.status === "paid" && t.paymentIntentId === "pi_selftest_1" &&
      t.channelId === CH_A && t.uid === "uid-a" &&
      t.displayNameSnapshot === "@hitorime" && t.settlementAmount === 745 &&
      Number.isInteger(t.paidAt) && t.paidAt % 1000 === 0,
    JSON.stringify({...t, uid: "…", channelId: "…"}));
  check("アラートの1件は {seq, who, yen, text, at} だけ（チャンネルも uid も入れない）",
    JSON.stringify(Object.keys(item).sort()) ===
      JSON.stringify(["at", "seq", "text", "who", "yen"]) &&
      item.seq === 1 && item.who === "@hitorime" && item.yen === 777 &&
      item.text === "にせのメッセージ" && feedOf(OWNER_KEY).seq === 1,
    JSON.stringify(item));
}
{
  /* **画面から来た額は使わない。** 支払い画面は 500円で作り、Stripe が 777円と
     知らせてきた（クーポン・作り直しなど）。入るのは 777円。 */
  setup();
  await checkout({yen: 500});
  await deliver(paidEvent({yen: 777}));
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  check("額は Stripe の知らせの値（作るときの 500 ではなく 777）",
    created[0]?.line_items?.[0]?.price_data?.unit_amount === 500 &&
      t.amount === 777 && feedOf(OWNER_KEY)?.items?.[0]?.yen === 777 &&
      islandBox() === 777,
    `${t.amount} / ${islandBox()}`);
}
{
  setup();
  const a = await deliver(paidEvent());
  const b = await deliver(paidEvent());
  const f = feedOf(OWNER_KEY) ?? {};
  check("同じ知らせ2回 → 1件のまま・seq も豚も1回だけ",
    a.code === 200 && b.code === 200 && count("islandSiteTips") === 1 &&
      f.seq === 1 && f.items?.length === 1 && islandBox() === 777,
    `seq=${f.seq} items=${f.items?.length} box=${islandBox()}`);
}
{
  setup();
  const r = await deliver(paidEvent({livemode: false}));
  const t = read("islandSiteTips", "cs_test_selftest1") ?? {};
  check("テストの支払い → テストの合言葉の1枚だけ。本番の1枚と豚は動かない",
    r.code === 200 && t.livemode === false &&
      feedOf(TEST_KEY)?.items?.length === 1 && feedOf(OWNER_KEY) === undefined &&
      islandBox() === undefined,
    `test=${feedOf(TEST_KEY)?.items?.length} owner=${!!feedOf(OWNER_KEY)} ` +
      `box=${islandBox()}`);
}
{
  /* テスト用の合言葉に、本番の合言葉が入っていた。**本番のアラートに出さない。** */
  setup();
  seed("islandFundConfig", "tip", {testAlertboxId: OWNER_KEY, ngWords: []});
  await deliver(paidEvent({livemode: false}));
  check("テスト用の合言葉が本番と同じなら、どの1枚にも書かない",
    feedOf(OWNER_KEY) === undefined && islandBox() === undefined &&
      count("islandSiteTips") === 1,
    `owner=${!!feedOf(OWNER_KEY)}`);
}
{
  setup();
  retrieveFails = true;
  const r = await deliver(paidEvent());
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  check("手数料が引けなくても受ける（settlementAmount は null）",
    r.code === 200 && t.amount === 777 && t.settlementAmount === null,
    String(t.settlementAmount));
}
{
  /* 支払い画面を作ったあとで禁止ワードが足された。払われたお金は受けるが、
     **配信には名前と額だけ**を出す。 */
  setup();
  await deliver(paidEvent({md: {message: "この ばかもの め"}}));
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  const item = feedOf(OWNER_KEY)?.items?.[0] ?? {};
  check("知らせを受けたときも禁止ワードを見る → アラートの字は空",
    item.text === "" && item.yen === 777 && t.message === "この ばかもの め",
    JSON.stringify(item));
}
{
  setup();
  await deliver(paidEvent());
  const before = JSON.stringify(feedOf(OWNER_KEY));
  const ref = await deliver({id: "evt_r", object: "event", type: "charge.refunded",
    livemode: true, created: 1, data: {object: {object: "charge", amount: 777,
      amount_refunded: 777, payment_intent: "pi_selftest_1"}}});
  const s1 = read("islandSiteTips", "cs_live_selftest1")?.status;
  const dis = await deliver({id: "evt_d", object: "event",
    type: "charge.dispute.created", livemode: true, created: 1,
    data: {object: {object: "dispute", payment_intent: "pi_selftest_1"}}});
  const s2 = read("islandSiteTips", "cs_live_selftest1")?.status;
  check("返金・払い戻し請求は status を直すだけ（アラートも豚も動かない）",
    ref.code === 200 && dis.code === 200 && s1 === "refunded" &&
      s2 === "disputed" && JSON.stringify(feedOf(OWNER_KEY)) === before &&
      islandBox() === 777,
    `${s1} / ${s2}`);
}
{
  /* この口が作っていない支払い（印が無い）・払われていない完了は書かない。 */
  setup();
  const a = await deliver(paidEvent({md: {src: ""}}));
  const b = await deliver(paidEvent({status: "unpaid", session: "cs_live_x2"}));
  check("この口の印が無い・払われていない知らせは書かない（200 で受ける）",
    a.code === 200 && b.code === 200 && count("islandSiteTips") === 0 &&
      feedOf(OWNER_KEY) === undefined,
    `${a.body?.outcome} / ${b.body?.outcome}`);
}
{
  setup();
  delete process.env.STRIPE_WEBHOOK_SECRET;
  delete process.env.STRIPE_WEBHOOK_SECRET_TEST;
  const r = await deliver(paidEvent());
  check("署名の鍵が無い → 503・書き込み0",
    r.code === 503 && r.body?.error === "tip not configured" && r.wrote === 0,
    `${r.code} ${r.wrote}`);
}

/* ================= 3. 支払い画面 ================= */

console.log("\n# 3. 支払い画面を作る口");
{
  setup();
  const r = await call({method: "POST", path: "/tip/checkout",
    body: {yen: 500}});
  check("未ログイン → 401・書き込み0", r.code === 401 && r.wrote === 0,
    `${r.code}`);
}
{
  setup();
  const r = await checkout({yen: 500}, "tok-b");
  check("チャンネルを結んでいない → 403 channel required・書き込み0",
    r.code === 403 && r.body?.error === "channel required" && r.wrote === 0,
    `${r.code} ${JSON.stringify(r.body)}`);
}
{
  setup();
  const seen = [];
  for (const yen of [99, 100000000, 100.5, "500", null, -100]) {
    const r = await checkout({yen});
    seen.push(`${JSON.stringify(yen)}:${r.code}/${r.wrote}`);
  }
  const edge = [await checkout({yen: 100}), await checkout({yen: 99999999})];
  check("yen 99・1億・小数・文字列・空・負 → 400・書き込み0（100 と 99,999,999 は通る）",
    seen.every((x) => x.endsWith(":400/0")) &&
      edge.every((r) => r.code === 200) && created.length === 2,
    seen.join(" "));
}
{
  setup();
  const long = await checkout({yen: 500, message: "あ".repeat(71)});
  const just = await checkout({yen: 500, message: "あ".repeat(70)});
  const notStr = await checkout({yen: 500, message: 12345});
  check("message 71字・文字列でない → 400（70字は通る）",
    long.code === 400 && long.wrote === 0 && notStr.code === 400 &&
      just.code === 200 && created[0]?.metadata?.message === "あ".repeat(70),
    `${long.code} / ${just.code} / ${notStr.code}`);
}
{
  /* **送ってきた channelId と名前は見ない。** 入るのは islandUsers のもの。 */
  setup();
  const r = await checkout({yen: 500, message: "やあ", channelId: CH_B,
    name: "にせもの", uid: "uid-ayato"});
  const md = created[0]?.metadata ?? {};
  check("body の channelId・名前・uid は見ない",
    r.code === 200 && md.channelId === CH_A && md.uid === "uid-a" &&
      md.name === "@hitorime",
    JSON.stringify({...md, uid: "…"}));
}
{
  setup();
  await checkout({yen: 1000, message: "やあ"},
    "tok-a", {"x-forwarded-host": "live-streaming-d3cac.web.app"});
  await checkout({yen: 1000}, "tok-a", {"host": "evil.invalid"});
  const [a, b] = created;
  const pd = a?.line_items?.[0]?.price_data ?? {};
  check("支払い画面の中身（payment・jpy・品名・戻り先・印）",
    a?.mode === "payment" && pd.currency === "jpy" && pd.unit_amount === 1000 &&
      pd.product_data?.name === "1,000ちゅ～る（あやと配信の応援所）" &&
      pd.product_data?.description ===
        "メッセージを、あやとの配信のアラートに出します" &&
      !/寄付|ドネーション/.test(JSON.stringify(a)) &&
      a.success_url === "https://live-streaming-d3cac.web.app/tip" +
        "?session={CHECKOUT_SESSION_ID}" &&
      a.cancel_url === "https://live-streaming-d3cac.web.app/tip" &&
      b?.success_url ===
        "https://ayato-arigato.com/tip?session={CHECKOUT_SESSION_ID}" &&
      a.metadata?.src === "island-tip" &&
      a.payment_intent_data?.metadata?.message === "やあ",
    JSON.stringify({mode: a?.mode, success: a?.success_url,
      evil: b?.success_url}));
}
{
  /* **支払い方法をコードで絞らない**（決定の記録 0025）。出すものはダッシュボードの設定が決める。
     設定の ID が無ければ、欄ごと送らない（＝アカウントの既定の設定） */
  setup();
  await checkout({yen: 500});
  const a = created[0] ?? {};
  check("支払い方法をコードで絞らない（allowed_payment_method_types も payment_method_types も無い・設定の ID が無ければ既定）",
    created.length === 1 && a.allowed_payment_method_types === undefined &&
      a.payment_method_types === undefined &&
      a.payment_method_configuration === undefined,
    JSON.stringify({allowed: a.allowed_payment_method_types,
      types: a.payment_method_types, pmc: a.payment_method_configuration}));
}
{
  setup();
  process.env.STRIPE_TIP_PMC = "pmc_1SelfTestConfig000000";
  await checkout({yen: 500});
  const a = created[0] ?? {};
  check("設定の ID（STRIPE_TIP_PMC）があれば payment_method_configuration で渡す",
    created.length === 1 &&
      a.payment_method_configuration === "pmc_1SelfTestConfig000000",
    String(a.payment_method_configuration));
}
{
  /* 形の違う字を渡すと、Stripe が支払い画面そのものを断る。**渡さずに既定の設定で作る** */
  setup();
  const got = [];
  for (const v of ["pm_card_visa", "pmc_", "pmc_abc def0000", "  ", "pmc_x;y=1"]) {
    process.env.STRIPE_TIP_PMC = v;
    const r = await checkout({yen: 500});
    got.push(`${r.code}:${String(created.at(-1)?.payment_method_configuration)}`);
  }
  check("設定の ID の形が違う・空白だけ → 渡さない（既定の設定で作る）",
    got.every((g) => g === "200:undefined") && created.length === 5,
    got.join(" "));
}
{
  setup();
  const hit = await checkout({yen: 500, message: "この ばかもの め"});
  check("禁止ワードが当たる → 400 ng word・書き込み0",
    hit.code === 400 && hit.body?.error === "ng word" && hit.wrote === 0 &&
      created.length === 0,
    `${hit.code} ${JSON.stringify(hit.body)}`);
}
{
  setup();
  /* 語の側は「ＮＧワード」（全角・大文字）で入れてある。打つ側は半角小文字。
     もう1語「ばかもの」は、打つ側を全角の空白なし・カタカナ混じりにしない形で見る。 */
  const a = await checkout({yen: 500, message: "これは ngワード です"});
  const b = await checkout({yen: 500, message: "これは ＮＧﾜｰﾄﾞ です"});
  check("全角・大文字・半角カナでも当たる → 400",
    a.code === 400 && b.code === 400 && created.length === 0,
    `${a.code} / ${b.code}`);
}
{
  setup();
  const r = await checkout({yen: 500, message: "ばかうけ おいしい"});
  check("禁止ワードに当たらない → 通る", r.code === 200 && created.length === 1,
    `${r.code}`);
}
{
  /* 設定が読めない・無い日は止めない（語が無いものとして通す）。 */
  setup();
  store.get("islandFundConfig").delete("tip");
  const r = await checkout({yen: 500, message: "この ばかもの め"});
  check("禁止ワードの設定が無くても止めない", r.code === 200, `${r.code}`);
}
{
  setup();
  seed("islandRate", `tip_${new Date().toISOString().slice(0, 10)}_uid-a`,
    {n: 100});
  const r = await checkout({yen: 500});
  check("1人1日100枚を超えたら 429", r.code === 429 && created.length === 0,
    `${r.code}`);
}
{
  setup();
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_SECRET_KEY_TEST;
  const a = await checkout({yen: 500});
  const b = await call({method: "POST", path: "/tip/checkout", body: {}});
  check("鍵が無い → 503 tip not configured（未ログインでも）・書き込み0",
    a.code === 503 && b.code === 503 &&
      a.body?.error === "tip not configured" && a.wrote === 0 && b.wrote === 0,
    `${a.code} / ${b.code}`);
}

/* ================= 3b. 呼び名（サイトと Functions で同じ字） ================= */

console.log("\n# 3b. 呼び名・面の名前・掛け声が、サイト（site/content/tip.ts）と同じ字");
{
  /* サイトと Functions は別々に配るので、片方から読めない。**2か所が同じ字かを毎回見る**。
     サイトの側は TypeScript をその場で JS にして読む（字を正規表現で抜かない。テンプレートの字も同じに読む） */
  const ts = nodeRequire("typescript");
  const src = readFileSync(join(FUNCTIONS, "../site/content/tip.ts"), "utf8");
  const js = ts.transpileModule(src, {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const site = {};
  new Function("exports", "require", js)(site, () => ({}));
  const fn = loaded.get("tip") ?? {};
  const keys = ["TIP_NAME", "TIP_PLACE", "TIP_CHEER"];
  const diff = keys.filter((k) =>
    typeof site[k] !== "string" || !site[k] || site[k] !== fn[k]);
  check("呼び名・面の名前・掛け声が、サイトと Functions で同じ字",
    diff.length === 0, diff.map((k) => `${k}: site ${site[k]} / functions ${fn[k]}`).join(" | "));
}

/* ================= 3c. 配信エフェクト（決定の記録 0036・0038） ================= */

/* 足の名前（対照の WANT からも引く） */
const F_SYNC = "演出の表・額ごとの選べるもの・選ばなかったときの演出が、サイトと Functions で同じ";
const F_NONE = "(a) effect 無し → 作れる・metadata にも支払いの metadata にも effect が無い";
const F_OK = "(b) 1,000円で snow → 通る・metadata.effect と支払いの metadata.effect に snow";
const F_TIER = "(c) 200円で aurora（その額で選べない）→ 400 bad effect・支払い画面を作らない";
const F_UNKNOWN = "(d) 知らない id・字でない → 400 bad effect・支払い画面を作らない";
const F_PAID = "(e) 正しい effect の知らせ → 台帳とアラートの1件に effect";
const F_FORGED = "(f) metadata を書き換えて額に合わない effect → 台帳にもアラートにも書かない（お金と言葉は受ける）";
const F_LOG = "(f) 書かなかった effect は、ログに形と長さだけ（id・名前・メッセージを出さない）";
const F_NONE_OK = "(g) 「なし」（none）は 100円でも 1万円でも通る・metadata にも支払いの metadata にも effect: none";
const F_NONE_PAID = "(h) none の知らせ → 台帳とアラートの1件に effect: none（どの額でも）";
const W_OK = "(i) キャラクターの希望 → metadata と台帳に wish・アラートの1件・チャット・ログには無い";
const W_LONG = "(j) 希望は100字ちょうどまで通る・101字 → 400 wish too long・字でない → 400 bad wish（支払い画面を作らない）";
const W_EMPTY = "(k) 希望が空・空白だけ・無い → metadata にも台帳にも wish の欄が無い";
const W_HAS = "(l) キャラクターがもう居る人の希望 → 黙って捨てる（200・metadata に wish が無い）";

console.log("\n# 3c. 配信エフェクト（選べるものだけ運ぶ。決定の記録 0038）");
{
  /* サイト（持ち主）と Functions（写し）を、表そのものと、額ごとの答えで突き合わせる。
     関数の中身がずれても（A と B の片方だけ替えた）、表が同じでも赤になる */
  const ts = nodeRequire("typescript");
  const src = readFileSync(join(FUNCTIONS, "../site/content/tip.ts"), "utf8");
  const js = ts.transpileModule(src, {compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020}}).outputText;
  const site = {};
  new Function("exports", "require", js)(site, () => ({}));
  const fn = loaded.get("tip") ?? {};
  const amounts = [0, 1, 99, 100, 199, 200, 201, 499, 500, 999, 1000, 1999,
    2000, 4999, 5000, 9999, 10000, 10001, 99999999, NaN];
  const ids = (f, y) => (typeof f === "function" ? f(y).map((e) => e.id) : null);
  const bad = [];
  if (JSON.stringify(site.TIP_EFFECTS) !== JSON.stringify(fn.TIP_EFFECTS) ||
      !Array.isArray(site.TIP_EFFECTS) || site.TIP_EFFECTS.length === 0) {
    bad.push("TIP_EFFECTS");
  }
  for (const y of amounts) {
    if (JSON.stringify(ids(site.choosableEffects, y)) !==
        JSON.stringify(ids(fn.choosableEffects, y))) bad.push(`選べるもの ${y}`);
    if (typeof site.defaultEffect !== "function" ||
        site.defaultEffect(y) !== fn.defaultEffect?.(y)) bad.push(`選ばない ${y}`);
  }
  /* 「なし」の印（決定の記録 0050）も同じ字か */
  if (!site.TIP_FX_NONE || site.TIP_FX_NONE !== fn.TIP_FX_NONE) {
    bad.push("TIP_FX_NONE");
  }
  check(F_SYNC, bad.length === 0, bad.slice(0, 6).join(" | "));
}
{
  setup();
  const r = await checkout({yen: 500, message: "やあ"});
  const p = created[0] ?? {};
  check(F_NONE,
    r.code === 200 && !!p.metadata && !("effect" in p.metadata) &&
      !("effect" in (p.payment_intent_data?.metadata ?? {})),
    `${r.code} ${JSON.stringify(Object.keys(p.metadata ?? {}))}`);
}
{
  setup();
  const r = await checkout({yen: 1000, message: "やあ", effect: "snow"});
  const p = created[0] ?? {};
  check(F_OK,
    r.code === 200 && p.metadata?.effect === "snow" &&
      p.payment_intent_data?.metadata?.effect === "snow",
    `${r.code} ${JSON.stringify(r.body)} ${p.metadata?.effect}`);
}
{
  setup();
  const r = await checkout({yen: 200, message: "やあ", effect: "aurora"});
  check(F_TIER,
    r.code === 400 && r.body?.error === "bad effect" && created.length === 0,
    `${r.code} ${JSON.stringify(r.body)} 作った ${created.length}`);
}
{
  setup();
  const rs = [];
  for (const effect of ["zzz", "Snow", "snow ", "", 1, {id: "snow"}, ["snow"]]) {
    rs.push(await checkout({yen: 10000, message: "やあ", effect}));
  }
  check(F_UNKNOWN,
    rs.every((r) => r.code === 400 && r.body?.error === "bad effect") &&
      created.length === 0,
    `${rs.map((r) => r.code).join(",")} 作った ${created.length}`);
}
{
  setup();
  const r = await deliver(paidEvent({yen: 1500, md: {effect: "snow"}}));
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  const item = feedOf(OWNER_KEY)?.items?.[0] ?? {};
  check(F_PAID,
    r.code === 200 && t.effect === "snow" && item.effect === "snow" &&
      JSON.stringify(Object.keys(item).sort()) ===
        JSON.stringify(["at", "effect", "seq", "text", "who", "yen"]),
    `${r.code} 台帳 ${t.effect} / 1件 ${JSON.stringify(item)}`);
}
{
  /* 支払い画面は 1万円で aurora を通したが、Stripe が知らせてきた額は 777円（書き換え・
     クーポン）。**知らせの額で確かめ直す**ので、777円では aurora は選べない */
  setup();
  const at = logs.length;
  const r = await deliver(paidEvent({md: {effect: "aurora"}}));
  const r2 = await deliver(paidEvent({evt: "evt_selftest_2",
    session: "cs_live_selftest2", pi: "pi_selftest_2", yen: 10000,
    md: {effect: "<script>にせ"}}));
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  const t2 = read("islandSiteTips", "cs_live_selftest2") ?? {};
  const items = feedOf(OWNER_KEY)?.items ?? [];
  check(F_FORGED,
    r.code === 200 && r2.code === 200 && t.amount === 777 &&
      t.message === "にせのメッセージ" && !("effect" in t) &&
      t2.amount === 10000 && !("effect" in t2) &&
      items.length === 2 && items.every((x) => !("effect" in x)),
    `${r.code}/${r2.code} 台帳 ${t.effect}/${t2.effect} 1件 ${JSON.stringify(items.map((x) => x.effect))}`);
  const said = logs.slice(at).join("\n");
  check(F_LOG,
    said.includes("effect dropped (id/6)") &&
      said.includes("effect dropped (other/") &&
      !/aurora|script|にせ|hitorime|cs_live/.test(said),
    said.slice(0, 200));
}

{
  setup();
  const r1 = await checkout({yen: 100, message: "やあ", effect: "none"});
  const r2 = await checkout({yen: 10000, message: "やあ", effect: "none"});
  check(F_NONE_OK,
    r1.code === 200 && r2.code === 200 && created.length === 2 &&
      created.every((p) => p.metadata?.effect === "none" &&
        p.payment_intent_data?.metadata?.effect === "none"),
    `${r1.code}/${r2.code} ${created.map((p) => p.metadata?.effect).join(",")}`);
}
{
  setup();
  const r = await deliver(paidEvent({yen: 150, md: {effect: "none"}}));
  const r2 = await deliver(paidEvent({evt: "evt_selftest_2",
    session: "cs_live_selftest2", pi: "pi_selftest_2", yen: 5000,
    md: {effect: "none"}}));
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  const t2 = read("islandSiteTips", "cs_live_selftest2") ?? {};
  const items = feedOf(OWNER_KEY)?.items ?? [];
  check(F_NONE_PAID,
    r.code === 200 && r2.code === 200 && t.effect === "none" &&
      t2.effect === "none" && items.length === 2 &&
      items.every((x) => x.effect === "none"),
    `${r.code}/${r2.code} 台帳 ${t.effect}/${t2.effect} 1件 ${JSON.stringify(items.map((x) => x.effect))}`);
}

/* ================= 3d. キャラクターの希望（決定の記録 0050） ================= */

console.log("\n# 3d. キャラクターの希望（配信に出さない・まだ居ない人だけ）");
const WISH = "しろいうさぎ、口ぐせはぴょん";
{
  setup();
  const at = logs.length;
  const r = await checkout({yen: 1000, message: "やあ", wish: `  ${WISH} `});
  const p = created[0] ?? {};
  const d = await deliver(paidEvent({yen: 1000, md: {wish: WISH}}));
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  const item = feedOf(OWNER_KEY)?.items?.[0] ?? {};
  const chat = JSON.stringify(yt.inserts);
  const said = logs.slice(at).join("\n");
  check(W_OK,
    r.code === 200 && p.metadata?.wish === WISH &&
      p.payment_intent_data?.metadata?.wish === WISH &&
      d.code === 200 && t.wish === WISH && !("wish" in item) &&
      !JSON.stringify(item).includes("うさぎ") && !chat.includes("うさぎ") &&
      !said.includes("うさぎ"),
    `${r.code}/${d.code} md ${p.metadata?.wish === WISH} 台帳 ${t.wish === WISH} 1件 ${"wish" in item}`);
}
{
  setup();
  const ok100 = await checkout({yen: 500, message: "", wish: "あ".repeat(100)});
  const made = created.length;
  const rs = [];
  rs.push(await checkout({yen: 500, message: "", wish: "あ".repeat(101)}));
  for (const wish of [1, {a: 1}, ["x"], true]) {
    rs.push(await checkout({yen: 500, message: "", wish}));
  }
  check(W_LONG,
    ok100.code === 200 && made === 1 &&
      created[0]?.metadata?.wish === "あ".repeat(100) &&
      rs[0].code === 400 && rs[0].body?.error === "wish too long" &&
      rs.slice(1).every((r) => r.code === 400 && r.body?.error === "bad wish") &&
      created.length === 1,
    `${ok100.code} ${rs.map((r) => `${r.code}:${r.body?.error}`).join(",")} 作った ${created.length}`);
}
{
  setup();
  const rs = [];
  for (const wish of ["", "   ", undefined, null]) {
    rs.push(await checkout({yen: 500, message: "やあ", wish}));
  }
  const d = await deliver(paidEvent({yen: 500}));
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  check(W_EMPTY,
    rs.every((r) => r.code === 200) && created.length === 4 &&
      created.every((p) => !("wish" in p.metadata) &&
        !("wish" in (p.payment_intent_data?.metadata ?? {}))) &&
      d.code === 200 && !("wish" in t),
    `${rs.map((r) => r.code).join(",")} ${created.map((p) => "wish" in p.metadata).join(",")} 台帳 ${"wish" in t}`);
}
{
  setup();
  seed("islandCharacter", "c-a", {channelId: CH_A, name: "ひとりめのこ"});
  const r = await checkout({yen: 1000, message: "やあ", wish: WISH});
  const p = created[0] ?? {};
  check(W_HAS,
    r.code === 200 && !!p.metadata && !("wish" in p.metadata) &&
      !("wish" in (p.payment_intent_data?.metadata ?? {})),
    `${r.code} ${JSON.stringify(Object.keys(p.metadata ?? {}))}`);
}
{
  setup();
  const r = await call({method: "GET", path: "/state"});
  const g = r.body?.fundGoal;
  seed("island", "state", {fund: {box: {goal: {yen: 1, label: "たび",
    use: "飛行機代"}}}});
  const r2 = await call({method: "GET", path: "/state"});
  check("GET /state の fundGoal は目標の名前と使いみちだけ（無ければ use の欄が無い）",
    r.code === 200 && g?.label === "にせの目標" && !("use" in (g ?? {})) &&
      JSON.stringify(r2.body?.fundGoal) ===
        JSON.stringify({label: "たび", use: "飛行機代"}),
    `${JSON.stringify(g)} / ${JSON.stringify(r2.body?.fundGoal)}`);
}

/* ================= 4. 豚と字の長さ ================= */

console.log("\n# 4. 豚の額と、画面に配る字の長さ");
{
  setup();
  const r = await call({method: "GET", path: "/state"});
  const l = r.body?.limits ?? {};
  check("GET /state の limits に tipYenMin・tipYenMax・tipMessageMax・tipWishMax",
    l.tipYenMin === 100 && l.tipYenMax === 99999999 && l.tipMessageMax === 70 &&
      l.tipWishMax === 100,
    JSON.stringify(l));
}
const abFund = () =>
  call({method: "GET", path: `/alertbox/${OWNER_KEY}/fund`});
const fund = () => call({method: "GET", path: "/fund"});
{
  /* 焼き直しに `island` の欄がまだ無い日。本番の支払いが1件も無ければ 0 が正しい。 */
  setup();
  const a = await abFund();
  const f = await fund();
  const want = -2000 + 5000 + DONERU;
  check("欄が無く、本番の支払いも無い → 0 として足す（豚も /fund も同じ額）",
    a.code === 200 && a.body?.currentAmount === want &&
      f.code === 200 && f.body?.total === want,
    `${a.code} ${a.body?.currentAmount} / ${f.code} ${f.body?.total}`);
}
{
  setup();
  await deliver(paidEvent());
  const a = await abFund();
  const f = await fund();
  const want = -2000 + 5000 + 777 + DONERU;
  check("本番の支払いで豚が伸びる（豚・/fund の total・given が同じだけ）",
    a.body?.currentAmount === want && f.body?.total === want &&
      f.body?.given === 5000 + 777 + DONERU,
    `${a.body?.currentAmount} / ${f.body?.total} / ${f.body?.given}`);
}
{
  /* 欄が無いのに本番の支払いが在る（焼き直しが欄を落とした）。**0 を作らない。** */
  setup();
  seed("islandSiteTips", "cs_live_old", {livemode: true, amount: 300});
  const a = await abFund();
  const f = await fund();
  check("欄が無いのに本番の支払いが在る → 豚も /fund も 503（0 を作らない）",
    a.code === 503 && f.code === 503, `${a.code} / ${f.code}`);
}
{
  /* テストの支払いしか無いなら、0 が正しい（テストは豚に入れない）。 */
  setup();
  seed("islandSiteTips", "cs_test_old", {livemode: false, amount: 300});
  const a = await abFund();
  check("テストの支払いしか無い → 0 として足す",
    a.code === 200 && a.body?.currentAmount === -2000 + 5000 + DONERU,
    `${a.code} ${a.body?.currentAmount}`);
}

/* ================= 5. 配信のチャット ================= */

console.log("\n# 5. 配信していれば、案内鳥としてチャットに1行（決定の記録 0019）");
/** その足のあいだに出た「tip chat:」のログ */
const chatLogsSince = (at) =>
  logs.slice(at).filter((l) => l.includes("tip chat:"));
/** 決めた形の1行（あやと 2026-11-23。**一字一句この字**） */
const LINE_1000 =
  "@hitorimeさん、1,000ちゅ～る、「にせのメッセージ」ないちゅ～る👏👏👏";
{
  setup();
  const at = logs.length;
  const r = await deliver(paidEvent({yen: 1000}));
  const w = yt.inserts[0] ?? {};
  check("配信中・本番 → 案内鳥として1回だけ・字が決めた形と一字一句同じ（探すのはあやとの鍵）",
    r.code === 200 && r.body?.outcome === "written" &&
      yt.inserts.length === 1 && w.text === LINE_1000 &&
      w.who === RT_GUIDE && w.chat === LIVE_CHAT &&
      yt.lists.length === 1 && yt.lists[0].who === RT_AYATO &&
      JSON.stringify(chatLogsSince(at)) ===
        JSON.stringify(["info tip chat: said"]),
    JSON.stringify({n: yt.inserts.length, who: w.who, text: w.text,
      lists: yt.lists, logs: chatLogsSince(at)}));
}
{
  setup();
  const got = [];
  for (const [yen, sid] of [[100, "cs_live_c1"], [1000, "cs_live_c2"],
    [12345678, "cs_live_c3"]]) {
    await deliver(paidEvent({yen, session: sid}));
  }
  for (const w of yt.inserts) got.push(String(w.text).split("、")[1]);
  check("数は3桁区切り（100ちゅ～る・1,000ちゅ～る・12,345,678ちゅ～る）",
    JSON.stringify(got) === JSON.stringify(
      ["100ちゅ～る", "1,000ちゅ～る", "12,345,678ちゅ～る"]),
    JSON.stringify(got));
}
{
  setup();
  yt.live = false;
  const at = logs.length;
  const r = await deliver(paidEvent());
  check("配信していない → チャット0回（探すのは1回だけ）・200",
    r.code === 200 && r.body?.outcome === "written" &&
      count("islandSiteTips") === 1 && yt.inserts.length === 0 &&
      yt.lists.length === 1 &&
      JSON.stringify(chatLogsSince(at)) ===
        JSON.stringify(["info tip chat: not-live"]),
    JSON.stringify({n: yt.inserts.length, lists: yt.lists.length,
      logs: chatLogsSince(at)}));
}
{
  setup();
  const at = logs.length;
  const r = await deliver(paidEvent({livemode: false}));
  check("テストの支払い → チャット0回（配信も探さない）",
    r.code === 200 && r.body?.outcome === "written" &&
      yt.inserts.length === 0 && yt.lists.length === 0 &&
      chatLogsSince(at).length === 0,
    JSON.stringify({n: yt.inserts.length, lists: yt.lists.length}));
}
{
  setup();
  const a = await deliver(paidEvent());
  const b = await deliver(paidEvent());
  check("同じ知らせ2回 → チャット1回",
    a.body?.outcome === "written" && b.body?.outcome === "already" &&
      yt.inserts.length === 1,
    `${a.body?.outcome} / ${b.body?.outcome} / ${yt.inserts.length}`);
}
{
  /* 2通とも、取引の手前の安い門（「もう在るか」）をすり抜けた。
     取引の中で `written` になるのは1通だけで、2通目は `already`。 */
  setup();
  const a = await deliver(paidEvent());
  hideOnce = "islandSiteTips/cs_live_selftest1";
  const b = await deliver(paidEvent());
  check("同じ知らせが同時に2通（手前の門をすり抜けた）→ 2通目は already・チャット1回",
    hideOnce === "" && a.body?.outcome === "written" &&
      b.body?.outcome === "already" && count("islandSiteTips") === 1 &&
      yt.inserts.length === 1,
    `${a.body?.outcome} / ${b.body?.outcome} / ${yt.inserts.length} ` +
      `hide=${hideOnce === "" ? "used" : "unused"}`);
}
{
  setup();
  await deliver(paidEvent({md: {message: ""}}));
  check("メッセージなし → 「」ごと出さない",
    yt.inserts.length === 1 &&
      yt.inserts[0].text === "@hitorimeさん、777ちゅ～る、ないちゅ～る👏👏👏",
    String(yt.inserts[0]?.text));
}
{
  setup();
  await deliver(paidEvent({md: {message: "この ばかもの め"}}));
  check("禁止ワードに当たる → 「」ごと出さない（名前と額は出す）",
    yt.inserts.length === 1 &&
      yt.inserts[0].text === "@hitorimeさん、777ちゅ～る、ないちゅ～る👏👏👏",
    String(yt.inserts[0]?.text));
}
{
  setup();
  await deliver(paidEvent({md: {name: ""}}));
  check("名前が無い → 名無しさん（さんを重ねない）",
    yt.inserts[0]?.text ===
      "名無しさん、777ちゅ～る、「にせのメッセージ」ないちゅ～る👏👏👏",
    String(yt.inserts[0]?.text));
}
{
  /* 名前そのものが「さん」で終わる人。「〇〇さんさん」と読ませない */
  setup();
  await deliver(paidEvent({md: {name: "ひとりめさん"}}));
  const t = String(yt.inserts[0]?.text);
  check("名前が「さん」で終わる → さんを重ねない",
    t === "ひとりめさん、777ちゅ～る、「にせのメッセージ」ないちゅ～る👏👏👏",
    t);
}
{
  /* いちばん長い1行（名前 64字・最大の額・メッセージ 70字）が、YouTube の1行の上限（200字）に収まる。
     数えるのは UTF-16 の長さ（絵文字は2つ）。**切らずに書けることを、口の作った字で見る** */
  setup();
  await deliver(paidEvent({yen: 99999999,
    md: {name: "な".repeat(64), message: "め".repeat(70)}}));
  const t = String(yt.inserts[0]?.text);
  check("いちばん長い1行でも 200字以内（切らない・掛け声まで入る）",
    t.length <= 200 && t.endsWith("ないちゅ～る👏👏👏") &&
      t.includes("「" + "め".repeat(70) + "」") &&
      t.startsWith("な".repeat(64) + "さん、99,999,999ちゅ～る、"),
    `${t.length}字`);
  console.log(`  いちばん長い1行: ${t.length}字（UTF-16）`);
}
{
  setup();
  delete process.env.YOUTUBE_GUIDE_REFRESH_TOKEN;
  const at = logs.length;
  const r = await deliver(paidEvent());
  check("鍵なし → チャット0回・配信も探さない・ログ1行・200",
    r.code === 200 && r.body?.outcome === "written" &&
      count("islandSiteTips") === 1 && yt.inserts.length === 0 &&
      yt.lists.length === 0 &&
      JSON.stringify(chatLogsSince(at)) ===
        JSON.stringify(["warn tip chat: no-key"]),
    JSON.stringify({code: r.code, n: yt.inserts.length,
      lists: yt.lists.length, logs: chatLogsSince(at)}));
}
{
  setup();
  yt.fails = true;
  const at = logs.length;
  const r = await deliver(paidEvent());
  check("書くのが例外を投げても 200（台帳は入っている）",
    r.code === 200 && r.body?.outcome === "written" &&
      count("islandSiteTips") === 1 && yt.inserts.length === 1 &&
      JSON.stringify(chatLogsSince(at)) ===
        JSON.stringify(["warn tip chat: failed (403 forbidden)"]),
    JSON.stringify({code: r.code, logs: chatLogsSince(at)}));
}
{
  /* YouTube が上限より3秒長く黙る。**返事は上限で返る。** */
  setup();
  yt.hangMs = CHAT_WAIT + 3000;
  const at = logs.length;
  const t0 = Date.now();
  const r = await deliver(paidEvent());
  const ms = Date.now() - t0;
  check("書くのが返ってこなくても、待つのは上限まで・200",
    r.code === 200 && r.body?.outcome === "written" &&
      ms >= CHAT_WAIT - 50 && ms < CHAT_WAIT + 1500 &&
      yt.inserts.length === 1 &&
      JSON.stringify(chatLogsSince(at)) ===
        JSON.stringify(["warn tip chat: timeout"]),
    `${r.code} ${ms}ms (上限 ${CHAT_WAIT}ms) ${JSON.stringify(chatLogsSince(at))}`);
  console.log(`  待った時間: ${ms}ms（上限 ${CHAT_WAIT}ms）`);
}

/* ================= 7. 置き場がしくじる・知らせが重なる ================= */

console.log("\n# 7. 置き場がしくじっても、払われた1件は1件で残る（決定の記録 0023）");
/** その足の、本番の1件ぶんの様子（件数・アラートの seq・豚・チャット） */
const one = () =>
  `tips=${count("islandSiteTips")} seq=${feedOf(OWNER_KEY)?.seq} ` +
  `box=${islandBox()} chat=${yt.inserts.length}`;
const ONE = "tips=1 seq=1 box=777 chat=1";
const NONE = "tips=0 seq=undefined box=undefined chat=0";
const QUIET = "tips=1 seq=undefined box=777 chat=0";
{
  setup();
  fail.txFails = 1;
  const a = await deliver(paidEvent());
  const mid = count("islandSiteTips");
  const b = await deliver(paidEvent());
  check("DB の一時的な失敗 → 503・何も入らない → Stripe の送り直しで1件",
    a.code === 503 && a.body?.error === "try again" && mid === 0 &&
      b.code === 200 && b.body?.outcome === "written" && one() === ONE,
    `${a.code} ${mid} / ${b.code} ${b.body?.outcome} / ${one()}`);
}
{
  setup();
  fail.txCrash = 1;
  const a = await deliver(paidEvent());
  const mid = count("islandSiteTips");
  const b = await deliver(paidEvent());
  /* 1回目は書けたのに返事が届かなかった。**チャットは1回欠ける**
     （2回書くより1回欠けるほうがよい。決定の記録 0019）が、記録・アラート・豚は1回。 */
  check("DB に書いた直後に落ちる → 503 → 送り直しは already（二重にならない）",
    a.code === 503 && mid === 1 && b.code === 200 &&
      b.body?.outcome === "already" &&
      one() === "tips=1 seq=1 box=777 chat=0",
    `${a.code} ${mid} / ${b.code} ${b.body?.outcome} / ${one()}`);
}
{
  setup();
  const rs = [];
  for (let i = 0; i < 4; i += 1) rs.push(await deliver(paidEvent()));
  check("同じ知らせが4回 → 1件・アラート1回・豚1回・チャット1回",
    rs.every((r) => r.code === 200) &&
      rs.filter((r) => r.body?.outcome === "written").length === 1 &&
      one() === ONE,
    `${rs.map((r) => r.body?.outcome).join(",")} / ${one()}`);
}
{
  setup();
  const rs = await Promise.all([deliver(paidEvent()), deliver(paidEvent()),
    deliver(paidEvent())]);
  check("同じ知らせが同時に3通（本当に並んで）→ 1件・チャット1回",
    rs.every((r) => r.code === 200) &&
      rs.filter((r) => r.body?.outcome === "written").length === 1 &&
      one() === ONE,
    `${rs.map((r) => r.body?.outcome).join(",")} / ${one()}`);
}
{
  setup();
  await deliver(paidEvent());
  fail.setFails = 1;
  const refund = {id: "evt_r", object: "event", type: "charge.refunded",
    livemode: true, created: 1, data: {object: {object: "charge", amount: 777,
      amount_refunded: 777, payment_intent: "pi_selftest_1"}}};
  const a = await deliver(refund);
  const mid = read("islandSiteTips", "cs_live_selftest1")?.status;
  const b = await deliver(refund);
  check("返金を書くのが落ちる → 503 → 送り直しで status が変わる（豚は動かない）",
    a.code === 503 && mid === "paid" && b.code === 200 &&
      read("islandSiteTips", "cs_live_selftest1")?.status === "refunded" &&
      islandBox() === 777,
    `${a.code} ${mid} / ${b.code} / box=${islandBox()}`);
}

/* ================= 8. 後から確定する支払い ================= */

console.log("\n# 8. 後から確定する支払い（PayPay・コンビニなど）");
{
  setup();
  const a = await deliver(paidEvent({status: "unpaid"}));
  const mid = one();
  const b = await deliver(paidEvent({evt: "evt_selftest_2",
    type: "checkout.session.async_payment_succeeded"}));
  check("完了（まだ）→ 書かない（processing）→ 確定（succeeded）で1件・アラート・豚・チャット1回",
    a.code === 200 && a.body?.outcome === "processing" && mid === NONE &&
      yt.lists.length === 1 &&
      b.code === 200 && b.body?.outcome === "written" && one() === ONE,
    `${a.body?.outcome} ${mid} / ${b.body?.outcome} ${one()}`);
}
{
  setup();
  const a = await deliver(paidEvent({status: "unpaid"}));
  const b = await deliver(paidEvent({evt: "evt_selftest_3", status: "unpaid",
    type: "checkout.session.async_payment_failed"}));
  check("完了（まだ）→ 落ちた（failed）→ 0件・アラートも豚もチャットも動かない",
    a.body?.outcome === "processing" && b.code === 200 &&
      b.body?.outcome === "failed" && one() === NONE,
    `${a.body?.outcome} / ${b.body?.outcome} / ${one()}`);
}

/* ================= 9. 画面の確かめ（GET /tip/status） ================= */

console.log("\n# 9. 払った本人が「届いたか」を聞く（GET /tip/status）");
/**
 * Stripe の側に在る Session を1つ置く。**偽の字だけ。**
 * @param {object} o 変えるところ（paidAgo: 払ってからの ms）
 * @return {object} 置いた Session
 */
function onStripe(o = {}) {
  const livemode = o.livemode ?? true;
  const id = o.session ??
    (livemode ? "cs_live_selftest1" : "cs_test_selftest1");
  const paidAt = Date.now() - (o.paidAgo ?? 2 * 60 * 60 * 1000);
  const s = {
    id, object: "checkout.session", livemode,
    created: Math.floor((paidAt - 60 * 1000) / 1000),
    status: o.sstatus ?? "complete",
    payment_status: o.status ?? "paid",
    amount_total: o.yen ?? 777,
    currency: "jpy",
    metadata: {...MD, ...(o.md ?? {})},
    payment_intent: {
      id: o.pi ?? (livemode ? "pi_selftest_1" : "pi_test_selftest_1"),
      object: "payment_intent",
      status: o.pistatus ?? "succeeded",
      latest_charge: {id: "ch_selftest", object: "charge",
        created: Math.floor(paidAt / 1000),
        refunded: !!o.refunded, disputed: !!o.disputed,
        balance_transaction: "txn_selftest"},
    },
  };
  sessions.set(id, s);
  return s;
}
const ask = (session, token = "tok-a", extra = {}) =>
  call({method: "GET", path: "/tip/status", token,
    query: session === undefined ? {...extra} : {session, ...extra}});
{
  setup();
  onStripe({paidAgo: 3000});
  await deliver(paidEvent());
  const r = await ask("cs_live_selftest1");
  check("通常: 知らせのあとに聞く → recorded と額だけ（Stripe は引かない）",
    r.code === 200 && asked === 0 &&
      JSON.stringify(r.body) === JSON.stringify({state: "recorded", yen: 777}),
    `${r.code} asked=${asked} ${JSON.stringify(r.body)}`);
}
{
  /* 払って画面に戻ったのが、知らせより先だった。 */
  setup();
  onStripe({paidAgo: 3000});
  const r = await ask("cs_live_selftest1");
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  const mid = one();
  const late = await deliver(paidEvent());
  check("Webhook が遅れて届く: 先に聞く → 同じ1本で書いて recorded（Stripe の額・時刻・手数料）",
    r.code === 200 && r.body?.state === "recorded" && r.body?.yen === 777 &&
      t.via === "status" && t.amount === 777 && t.settlementAmount === 745 &&
      Math.abs(t.paidAt - (Date.now() - 3000)) < 2500,
    `${r.code} ${JSON.stringify(r.body)} via=${t.via} net=${t.settlementAmount}`);
  check("Webhook が遅れて届く: 遅れた知らせは already（1件・アラート1回・豚1回・チャット1回）",
    mid === ONE && late.code === 200 && late.body?.outcome === "already" &&
      one() === ONE,
    `${mid} / ${late.body?.outcome} / ${one()}`);
}
{
  setup();
  const seen = [];
  for (const [o, want] of [
    [{status: "unpaid", pistatus: "processing"}, "processing"],
    [{status: "unpaid", pistatus: "requires_action"}, "processing"],
    [{status: "unpaid", pistatus: "requires_payment_method"}, "failed"],
    [{status: "unpaid", pistatus: "canceled"}, "failed"],
    [{sstatus: "expired", status: "unpaid"}, "expired"],
    [{sstatus: "open", status: "unpaid"}, "unpaid"],
  ]) {
    sessions.clear();
    onStripe(o);
    const r = await ask("cs_live_selftest1");
    seen.push(`${want}:${r.code}/${r.body?.state}/${r.body?.yen}`);
  }
  check("処理中・落ちた・切れた・まだ → その状態を返すだけ（足さない・完了扱いにしない）",
    seen.every((x) => {
      const [want, got] = x.split(":");
      return got === `200/${want}/777`;
    }) && one() === NONE,
    `${seen.join(" ")} / ${one()}`);
}
{
  setup();
  onStripe({session: "cs_live_only_on_stripe"});
  await deliver(paidEvent());
  const body404 = JSON.stringify({error: "not found"});
  const tries = [
    ["よその人の記録", await ask("cs_live_selftest1", "tok-c")],
    ["よその人の Stripe の Session", await ask("cs_live_only_on_stripe", "tok-c")],
    ["でたらめの Session", await ask("cs_live_nothing_here")],
    ["形が違う", await ask("../islandSiteTips/x")],
    ["session なし", await ask(undefined)],
  ];
  check("他人の session・でたらめの session → 404（どれも同じ返事・記録の有無を漏らさない・書かない）",
    tries.every(([, r]) => r.code === 404 &&
      JSON.stringify(r.body) === body404) &&
      count("islandSiteTips") === 1 &&
      !read("islandSiteTips", "cs_live_only_on_stripe"),
    tries.map(([n, r]) => `${n}:${r.code}`).join(" "));
}
{
  setup();
  onStripe();
  const r = await call({method: "GET", path: "/tip/status",
    query: {session: "cs_live_selftest1"}});
  stripeDown = true;
  const d = await ask("cs_live_selftest1");
  check("未ログイン → 401／Stripe に届かない → 503（どちらも書かない）",
    r.code === 401 && d.code === 503 && count("islandSiteTips") === 0,
    `${r.code} / ${d.code}`);
}
{
  setup();
  onStripe({paidAgo: 3000});
  fail.txFails = 1;
  const a = await ask("cs_live_selftest1");
  const b = await ask("cs_live_selftest1");
  check("聞いたときに書くのが落ちる → 503 → 聞き直しで recorded（1件）",
    a.code === 503 && b.code === 200 && b.body?.state === "recorded" &&
      one() === ONE,
    `${a.code} / ${b.code} ${b.body?.state} / ${one()}`);
}
{
  setup();
  onStripe({livemode: false, paidAgo: 3000});
  const r = await ask("cs_test_selftest1");
  const t = read("islandSiteTips", "cs_test_selftest1") ?? {};
  check("本番とテストの混在: テストの Session を聞く → テストの印・テストの1枚だけ・豚もチャットも動かない",
    r.body?.state === "recorded" && t.livemode === false &&
      feedOf(TEST_KEY)?.items?.length === 1 &&
      feedOf(OWNER_KEY) === undefined &&
      islandBox() === undefined && yt.inserts.length === 0,
    `${r.body?.state} live=${t.livemode} ${one()}`);
}
{
  /* 聞く側が額を付けてきても見ない。**額は Stripe の Session の値だけ。** */
  setup();
  onStripe({yen: 777, paidAgo: 3000});
  const r = await ask("cs_live_selftest1", "tok-a", {yen: "1", amount: "1"});
  check("額の改ざん: 聞く側の額は見ない（Stripe の 777 だけ）",
    r.body?.yen === 777 &&
      read("islandSiteTips", "cs_live_selftest1")?.amount === 777 &&
      islandBox() === 777,
    `${r.body?.yen} / ${islandBox()}`);
}

/* ================= 10. 支払い画面を2回作らない ================= */

console.log("\n# 10. 連打しても支払い画面は1枚（Stripe の idempotency key）");
const AT1 = "attempt-selftest-0001";
const AT2 = "attempt-selftest-0002";
{
  setup();
  const a = await checkout({yen: 500, attempt: AT1});
  const b = await checkout({yen: 500, attempt: AT1});
  check("同じ合言葉で2回 → 同じ鍵で頼む・画面は1枚・同じ URL",
    a.code === 200 && b.code === 200 && a.body?.url === b.body?.url &&
      created.length === 1 && createdKeys.length === 2 &&
      createdKeys.every((k) => k === `tip-checkout-uid-a-${AT1}`),
    `${created.length} ${JSON.stringify(createdKeys)}`);
}
{
  setup();
  await checkout({yen: 500, attempt: AT1});
  await checkout({yen: 500, attempt: AT2});
  await checkout({yen: 500, attempt: AT1}, "tok-c");
  const re = await checkout({yen: 600, attempt: AT1});
  const bad = [await checkout({yen: 500, attempt: "short"}),
    await checkout({yen: 500, attempt: 1234567890123456}),
    await checkout({yen: 500, attempt: "a/b".repeat(8)})];
  const none = await checkout({yen: 500});
  check("合言葉が違う・人が違う → 別の画面／同じ合言葉で別の額 → 409／形が違う → 400／無し → 鍵なし",
    created.length === 4 && new Set(createdKeys.slice(0, 3)).size === 3 &&
      re.code === 409 && re.body?.error === "attempt reused" &&
      bad.every((r) => r.code === 400 && r.body?.error === "bad attempt") &&
      none.code === 200 && createdKeys[createdKeys.length - 1] === null,
    `${created.length} ${re.code} ${bad.map((r) => r.code)} ` +
      `${JSON.stringify(createdKeys)}`);
}

/* ================= 11. 1時間ごとの照合 ================= */

console.log("\n# 11. 1時間ごとに Stripe と突き合わせる（tipReconcile）");
const report = () => read("islandFundHealth", "tipReconcile") ?? {};
{
  /* 知らせが1通も届かなかった（宛先の設定違い・署名の鍵の入れ替えなど）。 */
  setup();
  onStripe();
  await scheduled();
  const t = read("islandSiteTips", "cs_live_selftest1") ?? {};
  const r1 = report();
  const mid = one();
  const looked = yt.lists.length;
  await scheduled();
  const r2 = report();
  const late = await deliver(paidEvent());
  check("Webhook が届かない → 照合で1件（Stripe の額・時刻・手数料）・アラートもチャットも鳴らない・豚は1回",
    t.via === "reconcile" && t.amount === 777 && t.settlementAmount === 745 &&
      t.status === "paid" && t.livemode === true &&
      Math.abs(t.paidAt - (Date.now() - 2 * 60 * 60 * 1000)) < 5000 &&
      mid === QUIET && looked === 0 &&
      r1.recoveredNow === 1 && r1.recoveredCount === 1 && r1.ok === true,
    `via=${t.via} ${mid} now=${r1.recoveredNow}`);
  check("照合をもう1回・遅れた知らせが来ても → 1件のまま・豚は1回・鳴らない",
    r2.recoveredNow === 0 && r2.recoveredCount === 1 &&
      late.body?.outcome === "already" && one() === QUIET,
    `${r2.recoveredNow}/${r2.recoveredCount} ${late.body?.outcome} ${one()}`);
}
{
  setup();
  onStripe({paidAgo: 5 * 60 * 1000});
  await scheduled();
  check("払って30分より新しい・記録なし → 照合は触らない（知らせと画面の確かめに任せる）",
    count("islandSiteTips") === 0 && report().fresh === 1 &&
      report().recoveredNow === 0,
    `tips=${count("islandSiteTips")} fresh=${report().fresh}`);
}
{
  setup();
  onStripe({yen: 777});
  seed("islandSiteTips", "cs_live_selftest1", {livemode: true, amount: 999,
    status: "paid", uid: "uid-a", via: "webhook"});
  onStripe({session: "cs_live_selftest_refunded", refunded: true});
  seed("islandSiteTips", "cs_live_selftest_refunded", {livemode: true,
    amount: 777, status: "paid", uid: "uid-a", via: "webhook"});
  await scheduled();
  const r = report();
  const whats = (r.mismatched ?? []).map((x) => `${x.id}:${x.what}`).sort();
  check("照合で額が食い違う → 直さずに札へ（ID の頭と欄の名前だけ）",
    read("islandSiteTips", "cs_live_selftest1")?.amount === 999 &&
      read("islandSiteTips", "cs_live_selftest_refunded")?.status === "paid" &&
      r.mismatchedCount === 2 &&
      JSON.stringify(whats) === JSON.stringify(
        ["cs_live_selftest:amount", "cs_live_selftest:status"]) &&
      r.recoveredNow === 0 && count("islandSiteTips") === 2,
    JSON.stringify(r.mismatched));
}
{
  setup();
  onStripe({session: "cs_live_selftest_l", livemode: true});
  onStripe({session: "cs_test_selftest_t", livemode: false, yen: 500});
  await scheduled();
  check("本番とテストの混在（照合）: テストは livemode false で書き、豚に入れない",
    read("islandSiteTips", "cs_live_selftest_l")?.livemode === true &&
      read("islandSiteTips", "cs_test_selftest_t")?.livemode === false &&
      islandBox() === 777 && feedOf(TEST_KEY) === undefined,
    `box=${islandBox()}`);
}
{
  setup();
  onStripe({session: "cs_live_selftest_other", md: {src: ""}});
  onStripe({session: "cs_live_selftest_broken", md: {channelId: ""}});
  onStripe({session: "cs_live_selftest_unpaid", status: "unpaid",
    pistatus: "processing"});
  await scheduled();
  const r = report();
  check("島の印が無い・払われていない → 数えない／印はあるが欄が欠けている → 書かずに札へ",
    count("islandSiteTips") === 0 && r.sessions === 1 &&
      JSON.stringify(r.unfixable) ===
        JSON.stringify([{id: "cs_live_selftest", what: "fields"}]),
    `${r.sessions} ${JSON.stringify(r.unfixable)}`);
}
{
  setup();
  onStripe();
  fail.txFails = 1;
  await scheduled();
  const r1 = report();
  await scheduled();
  const r2 = report();
  check("照合で書くのが落ちる → 札に write → 次の回で1件",
    r1.unfixableCount === 1 && r1.unfixable?.[0]?.what === "write" &&
      r2.unfixableCount === 0 && r2.recoveredNow === 1 &&
      count("islandSiteTips") === 1 && islandBox() === 777,
    `${JSON.stringify(r1.unfixable)} / ${r2.recoveredNow}`);
}
{
  setup();
  onStripe();
  stripeDown = true;
  await scheduled();
  const a = report();
  delete process.env.STRIPE_SECRET_KEY;
  delete process.env.STRIPE_SECRET_KEY_TEST;
  await scheduled();
  const b = report();
  check("Stripe に届かない・鍵が無い → 札に理由（ok でない）・何も書かない",
    a.ok === false && a.why === "stripe" && b.ok === false &&
      b.why === "no-key" && count("islandSiteTips") === 0,
    `${a.why} / ${b.why}`);
}
{
  /* 窓の中に 150件。いちばん古い1件だけ記録が無い（2ページ目にある）。 */
  setup();
  for (let i = 0; i < 150; i += 1) {
    const id = `cs_live_selftest_p${String(i).padStart(3, "0")}`;
    onStripe({session: id, paidAgo: (2 + i / 100) * 60 * 60 * 1000});
    if (i < 149) {
      seed("islandSiteTips", id, {livemode: true, amount: 777,
        status: "paid", uid: "uid-a", via: "webhook"});
    }
  }
  onStripe({session: "cs_live_selftest_old",
    paidAgo: 9 * 24 * 60 * 60 * 1000});
  await scheduled();
  const r = report();
  check("ページを跨いでも窓の中は全部見る（150件・2ページ）・窓の外（9日前）は触らない",
    listedWith.filter((m) => m === "live").length === 2 &&
      r.sessions === 150 && r.recoveredNow === 1 &&
      count("islandSiteTips") === 150 &&
      !read("islandSiteTips", "cs_live_selftest_old") && r.ok === true,
    `listed=${listedWith.join(",")} sessions=${r.sessions} ` +
      `now=${r.recoveredNow}`);
}
{
  setup();
  onStripe();
  onStripe({session: "cs_live_selftest_m", yen: 500});
  seed("islandSiteTips", "cs_live_selftest_m", {livemode: true, amount: 1,
    status: "paid", uid: "uid-a", via: "webhook"});
  await scheduled();
  const text = JSON.stringify(report());
  const leaked = [
    ["uid", /uid-/], ["チャンネルID", /UC[A-Za-z0-9_-]{22}/],
    ["名前", /hitorime|ひとりめ/], ["メッセージ", /にせのメッセージ/],
    ["額", /\b(777|500)\b/], ["ID の全部", /cs_live_selftest_m|selftest1/],
  ].filter(([, re]) => re.test(text)).map(([n]) => n);
  check("照合の札に名前・uid・チャンネル・額・メッセージ・ID の全部が無い",
    leaked.length === 0 && /"recoveredCount":1/.test(text) &&
      /"mismatchedCount":1/.test(text),
    leaked.join(" / "));
}

/* ================= 12. 本番の鍵とテストの鍵 ================= */

console.log("\n# 12. 本番の鍵とテストの鍵（決定の記録 0029）");
/** 鍵の入れ方。**ぜんぶ偽の字。** 書かなかった変数は消す */
function keysAre(o) {
  const all = {STRIPE_SECRET_KEY: null, STRIPE_WEBHOOK_SECRET: null,
    STRIPE_SECRET_KEY_TEST: null, STRIPE_WEBHOOK_SECRET_TEST: null, ...o};
  for (const [k, v] of Object.entries(all)) {
    if (v === null) delete process.env[k];
    else process.env[k] = v;
  }
}
const LIVE_ONLY = {STRIPE_SECRET_KEY: SK_LIVE, STRIPE_WEBHOOK_SECRET: WHSEC};
/** **いまの形**: `STRIPE_SECRET_KEY` と `STRIPE_WEBHOOK_SECRET` に、テストの鍵と秘密 */
const TEST_NOW = {STRIPE_SECRET_KEY: SK, STRIPE_WEBHOOK_SECRET: WHSEC_TEST};
/** 切り替えの1段目: テストの鍵と秘密を `_TEST` に移した */
const TEST_MOVED = {STRIPE_SECRET_KEY_TEST: SK,
  STRIPE_WEBHOOK_SECRET_TEST: WHSEC_TEST};
const BOTH = {...LIVE_ONLY, ...TEST_MOVED};
/**
 * 支払い画面を1枚頼んで、どちらの鍵で作られたか。`200:live` / `503:-` の形
 * @param {string} token 合言葉
 * @param {object} [o] body / headers / query
 * @return {Promise<string>} 返りの番号と鍵の種類
 */
async function madeWith(token, o = {}) {
  const n = createdWith.length;
  const r = await call({method: "POST", path: "/tip/checkout",
    body: o.body ?? {yen: 500}, token, headers: o.headers, query: o.query});
  return `${r.code}:${createdWith.length > n ? createdWith.at(-1) : "-"}`;
}
const same = (got, want) => JSON.stringify(got) === JSON.stringify(want);
{
  setup();
  keysAre(LIVE_ONLY);
  const got = [await madeWith("tok-a"), await madeWith("tok-t")];
  check("鍵: 本番の鍵だけ → ふつうの人は本番・試しの人は 503（試しの人に本番の支払い画面を作らない）",
    same(got, ["200:live", "503:-"]), got.join(" "));
}
{
  const got = [];
  for (const k of [TEST_NOW, TEST_MOVED]) {
    setup();
    keysAre(k);
    got.push(await madeWith("tok-a"), await madeWith("tok-t"));
  }
  check("鍵: テストの鍵だけ（STRIPE_SECRET_KEY にでも _TEST にでも）→ ふつうの人も試しの人もテスト（今までどおり）",
    same(got, ["200:test", "200:test", "200:test", "200:test"]),
    got.join(" "));
}
{
  setup();
  keysAre(BOTH);
  const got = [await madeWith("tok-a"), await madeWith("tok-c"),
    await madeWith("tok-t")];
  check("鍵: 両方 → ふつうの人は本番・試しの人はテスト",
    same(got, ["200:live", "200:live", "200:test"]), got.join(" "));
}
{
  setup();
  keysAre({});
  const got = [await madeWith("tok-a"), await madeWith("tok-t"),
    await madeWith(undefined)];
  check("鍵: どちらも無い → 誰でも 503（未ログインでも）・支払い画面0枚",
    same(got, ["503:-", "503:-", "503:-"]) && created.length === 0,
    got.join(" "));
}
{
  /* 変数の名前ではなく、字の頭。入れ違い・制限つきの鍵（rk_）・頭の分からない鍵 */
  const got = [];
  for (const k of [
    {STRIPE_SECRET_KEY: SK, STRIPE_SECRET_KEY_TEST: SK_LIVE},
    {STRIPE_SECRET_KEY: "rk_live_selftest", STRIPE_SECRET_KEY_TEST:
      "rk_test_selftest"},
    {STRIPE_SECRET_KEY: "pk_live_selftest", STRIPE_SECRET_KEY_TEST:
      "whsec_selftest"},
    {STRIPE_SECRET_KEY: "sk_selftest", STRIPE_SECRET_KEY_TEST: SK},
  ]) {
    setup();
    keysAre(k);
    got.push(`${await madeWith("tok-a")}/${await madeWith("tok-t")}`);
  }
  check("鍵の種類は字の頭で決める（入れ違いでも・rk_ でも。頭の分からない鍵は使わない）",
    same(got, ["200:live/200:test", "200:live/200:test", "503:-/503:-",
      "200:test/200:test"]),
    got.join(" "));
}
{
  /* 支払い方法の設定は、鍵と同じ行のもの。入れ違いの形でも、行で対になる */
  const got = [];
  for (const [k, pmc] of [
    [BOTH, {STRIPE_TIP_PMC: "pmc_1SelfTestLive0000000",
      STRIPE_TIP_PMC_TEST: "pmc_1SelfTestTest0000000"}],
    [{STRIPE_SECRET_KEY: SK, STRIPE_SECRET_KEY_TEST: SK_LIVE},
      {STRIPE_TIP_PMC: "pmc_1SelfTestTest0000000",
        STRIPE_TIP_PMC_TEST: "pmc_1SelfTestLive0000000"}],
  ]) {
    setup();
    keysAre(k);
    Object.assign(process.env, pmc);
    for (const t of ["tok-a", "tok-t"]) {
      await madeWith(t);
      got.push(`${createdWith.at(-1)}:` +
        String(created.at(-1)?.payment_method_configuration).slice(13, 17));
    }
  }
  check("支払い方法の設定は鍵と対（本番の鍵の行の STRIPE_TIP_PMC・テストの鍵の行の STRIPE_TIP_PMC_TEST）",
    same(got, ["live:Live", "test:Test", "live:Live", "test:Test"]),
    got.join(" "));
}
{
  /* **claim の無い人が、体・ヘッダ・クエリで試しの人を名乗る。** どれも見ない */
  setup();
  keysAre(BOTH);
  const lie = {tipTest: true, test: true, livemode: false, mode: "test",
    claims: {tipTest: true}};
  const got = [
    await madeWith("tok-a", {body: {yen: 500, ...lie}}),
    await madeWith("tok-a", {headers: {"x-tip-test": "1",
      "x-firebase-claims": "{\"tipTest\":true}", "stripe-mode": "test"}}),
    await madeWith("tok-a", {query: {tipTest: "true", test: "1",
      livemode: "false"}}),
    await madeWith("tok-c", {body: {yen: 500, ...lie},
      headers: {"x-tip-test": "1"}, query: {tipTest: "true"}}),
  ];
  check("claim の無い人はテストにならない（体・ヘッダ・クエリに何を足しても本番）",
    same(got, ["200:live", "200:live", "200:live", "200:live"]),
    got.join(" "));
}
{
  setup();
  keysAre(BOTH);
  const got = [await madeWith("tok-u"), await madeWith("tok-v")];
  check("claim が真そのものでない（字の \"true\"・数の 1）→ テストにならない",
    same(got, ["200:live", "200:live"]), got.join(" "));
}
{
  setup();
  keysAre(BOTH);
  const a = await deliver(paidEvent({livemode: false}), {secret: WHSEC});
  setup();
  keysAre(LIVE_ONLY);
  const b = await deliver(paidEvent({livemode: false}), {secret: WHSEC});
  check("知らせ: 本番の秘密で照らせた livemode:false → 400 mode mismatch・何も書かない",
    [a, b].every((r) => r.code === 400 && r.body?.error === "mode mismatch" &&
      r.wrote === 0) && count("islandSiteTips") === 0,
    `${a.code} ${a.body?.error} ${a.wrote} / ${b.code} ${b.body?.error}`);
}
{
  setup();
  keysAre(BOTH);
  const a = await deliver(paidEvent(), {secret: WHSEC_TEST});
  /* いまの形（STRIPE_WEBHOOK_SECRET がテストの秘密）でも同じ */
  setup();
  keysAre(TEST_NOW);
  const b = await deliver(paidEvent(), {secret: WHSEC_TEST});
  check("知らせ: テストの秘密で照らせた livemode:true → 400 mode mismatch・何も書かない（豚も動かない）",
    [a, b].every((r) => r.code === 400 && r.body?.error === "mode mismatch" &&
      r.wrote === 0) && count("islandSiteTips") === 0 &&
      islandBox() === undefined,
    `${a.code} ${a.body?.error} / ${b.code} ${b.body?.error}`);
}
{
  setup();
  keysAre(BOTH);
  const got = [];
  for (const live of [true, false]) {
    const r = await deliver(paidEvent({livemode: live}),
      {secret: "whsec_selftest_zzzzzzzzzzzzzzzz"});
    got.push(`${r.code}/${r.body?.error}/${r.wrote}`);
  }
  check("知らせ: どちらの秘密でも照らせない → 400 bad signature・何も書かない",
    same(got, ["400/bad signature/0", "400/bad signature/0"]) &&
      count("islandSiteTips") === 0,
    got.join(" "));
}
{
  /* 照らせた秘密の種類どおりに書く。テストの支払いの手数料は、テストの鍵で引く */
  setup();
  keysAre(BOTH);
  const t = await deliver(paidEvent({livemode: false,
    session: "cs_test_selftest_w", pi: "pi_test_selftest_w"}));
  const l = await deliver(paidEvent());
  const tr = read("islandSiteTips", "cs_test_selftest_w") ?? {};
  const lr = read("islandSiteTips", "cs_live_selftest1") ?? {};
  check("知らせ: テストの秘密の livemode:false はテスト（手数料もテストの鍵で引く）・本番の秘密の livemode:true は本番",
    t.code === 200 && t.body?.outcome === "written" && tr.livemode === false &&
      tr.settlementAmount === 745 && l.code === 200 && lr.livemode === true &&
      lr.settlementAmount === 745 && feedOf(TEST_KEY)?.items?.length === 1 &&
      feedOf(OWNER_KEY)?.items?.length === 1 && islandBox() === 777,
    `${t.code} net=${tr.settlementAmount} / ${l.code} net=${lr.settlementAmount} ` +
      `pi=${piWith.join(",")}`);
}
{
  /* 秘密だけ残っていて、対の鍵が無い。本番の知らせかテストの知らせか決められないので、照らさない */
  setup();
  keysAre({STRIPE_WEBHOOK_SECRET: WHSEC, ...TEST_MOVED});
  const a = await deliver(paidEvent());
  setup();
  keysAre({STRIPE_WEBHOOK_SECRET: WHSEC});
  const b = await deliver(paidEvent());
  check("知らせ: 対の鍵が無い秘密では照らさない（ほかの秘密があれば 400・どれも無ければ 503）",
    a.code === 400 && a.body?.error === "bad signature" && b.code === 503 &&
      b.body?.error === "tip not configured" && count("islandSiteTips") === 0,
    `${a.code} ${a.body?.error} / ${b.code} ${b.body?.error}`);
}
{
  /* **いまの形**（STRIPE_SECRET_KEY・STRIPE_WEBHOOK_SECRET にテストの鍵と秘密）は、何もしなくても今までどおり */
  setup();
  keysAre(TEST_NOW);
  const made = [await madeWith("tok-a"), await madeWith("tok-t")];
  const w = await deliver(paidEvent({livemode: false}));
  onStripe({livemode: false, session: "cs_test_selftest_n"});
  onStripe({session: "cs_live_selftest_n"});
  await scheduled();
  const r = report();
  check("いまの形（STRIPE_SECRET_KEY にテストの鍵）→ 支払い画面はテスト・テストの知らせは書く・照合はテストの鍵だけ",
    same(made, ["200:test", "200:test"]) && w.code === 200 &&
      w.body?.outcome === "written" &&
      read("islandSiteTips", "cs_test_selftest1")?.livemode === false &&
      read("islandSiteTips", "cs_test_selftest_n")?.livemode === false &&
      !read("islandSiteTips", "cs_live_selftest_n") &&
      same(r.modes, ["test"]) && r.livemode === false && r.ok === true &&
      islandBox() === undefined,
    `${made.join(" ")} / ${w.code} ${w.body?.outcome} / ` +
      `modes=${JSON.stringify(r.modes)} live=${r.livemode}`);
}
{
  setup();
  keysAre(BOTH);
  onStripe({livemode: false, session: "cs_test_selftest_s",
    md: {uid: "uid-t", channelId: CH_T}, paidAgo: 3000});
  onStripe({session: "cs_live_selftest_s", paidAgo: 3000});
  const a = await ask("cs_test_selftest_s", "tok-t");
  const aw = askedWith.join(",");
  const b = await ask("cs_live_selftest_s", "tok-a");
  check("画面の確かめ: Session の頭の鍵で引く（cs_test_ はテストの鍵・cs_live_ は本番の鍵）",
    a.code === 200 && a.body?.state === "recorded" && aw === "test" &&
      b.code === 200 && b.body?.state === "recorded" &&
      askedWith.join(",") === "test,live" &&
      read("islandSiteTips", "cs_test_selftest_s")?.livemode === false &&
      read("islandSiteTips", "cs_live_selftest_s")?.livemode === true,
    `${a.code} ${a.body?.state} / ${b.code} ${b.body?.state} / ` +
      `asked=${askedWith.join(",")}`);
}
{
  setup();
  keysAre(LIVE_ONLY);
  onStripe({livemode: false, session: "cs_test_selftest_s",
    md: {uid: "uid-t", channelId: CH_T}, paidAgo: 3000});
  const r = await ask("cs_test_selftest_s", "tok-t");
  check("画面の確かめ: その種類の鍵が無い → 503（Stripe を引かない・書かない）",
    r.code === 503 && r.body?.error === "tip not configured" &&
      askedWith.length === 0 && count("islandSiteTips") === 0,
    `${r.code} ${r.body?.error} asked=${askedWith.length}`);
}
{
  setup();
  keysAre(BOTH);
  onStripe({session: "cs_live_selftest_r"});
  onStripe({livemode: false, session: "cs_test_selftest_r",
    md: {uid: "uid-t", channelId: CH_T}});
  await scheduled();
  const r = report();
  check("照合: 本番とテストの両方の鍵を回す（1件ずつ書く・札に modes・テストは豚に入れない）",
    read("islandSiteTips", "cs_live_selftest_r")?.livemode === true &&
      read("islandSiteTips", "cs_test_selftest_r")?.livemode === false &&
      same(r.modes, ["live", "test"]) && r.livemode === true &&
      r.ok === true && r.sessions === 2 && r.recoveredNow === 2 &&
      same([...listedWith].sort(), ["live", "test"]) && islandBox() === 777,
    `modes=${JSON.stringify(r.modes)} listed=${listedWith.join(",")} ` +
      `now=${r.recoveredNow} box=${islandBox()}`);
}
{
  setup();
  keysAre(BOTH);
  downMode = "live";
  onStripe({session: "cs_live_selftest_r"});
  onStripe({livemode: false, session: "cs_test_selftest_r",
    md: {uid: "uid-t", channelId: CH_T}});
  await scheduled();
  const r = report();
  check("照合: 片方の鍵がしくじっても、もう片方は見る（札は ok でない・理由は stripe）",
    !read("islandSiteTips", "cs_live_selftest_r") &&
      read("islandSiteTips", "cs_test_selftest_r")?.livemode === false &&
      r.ok === false && r.why === "stripe" && r.recoveredNow === 1,
    `ok=${r.ok} why=${r.why} now=${r.recoveredNow}`);
}
{
  /* **試しの人のテストの支払いは、どの合計にも入らない。** 3つの道（知らせ・画面の確かめ・照合）の
     どれで書いても。測る前に「本番の支払いなら動くはず」も同じ足で見る（対照） */
  setup();
  keysAre(BOTH);
  const deskYen = loaded.get("fundDesk")?.islandTipYen;
  if (typeof deskYen !== "function") blind("fundDesk.ts の islandTipYen が読めない");
  const f0 = await fund();
  const b0 = await abFund();
  const made = await madeWith("tok-t", {body: {yen: 1000, message: "ためし"}});
  const tmd = {uid: "uid-t", channelId: CH_T, name: "ためしのひと"};
  const w = await deliver(paidEvent({livemode: false, yen: 1000,
    session: "cs_test_selftest_t1", pi: "pi_test_selftest_t1", md: tmd}));
  onStripe({livemode: false, session: "cs_test_selftest_t2",
    pi: "pi_test_selftest_t2", md: tmd, paidAgo: 3000});
  const st = await ask("cs_test_selftest_t2", "tok-t");
  onStripe({livemode: false, session: "cs_test_selftest_t3",
    pi: "pi_test_selftest_t3", md: tmd});
  await scheduled();
  const f1 = await fund();
  const b1 = await abFund();
  const rows = ["t1", "t2", "t3"].map((x) =>
    read("islandSiteTips", `cs_test_selftest_${x}`));
  const quiet = made === "200:test" && w.body?.outcome === "written" &&
    st.body?.state === "recorded" &&
    rows.every((x) => x?.livemode === false && deskYen(x) === null) &&
    islandBox() === undefined && f0.code === 200 && f1.code === 200 &&
    f1.body?.total === f0.body?.total && f1.body?.given === f0.body?.given &&
    b1.body?.currentAmount === b0.body?.currentAmount &&
    feedOf(OWNER_KEY) === undefined && yt.inserts.length === 0 &&
    yt.lists.length === 0 && feedOf(TEST_KEY)?.items?.length === 2;
  /* 対照: 同じ仕込みで本番の支払い1件 → 豚・/fund・本番のアラート・チャット・机の数が動く */
  await deliver(paidEvent());
  const f2 = await fund();
  const lr = read("islandSiteTips", "cs_live_selftest1");
  const moved = islandBox() === 777 && f2.body?.total === f0.body?.total + 777 &&
    feedOf(OWNER_KEY)?.items?.length === 1 && yt.inserts.length === 1 &&
    deskYen(lr) === 777;
  check("テストの支払い（試しの人）は合計に入らない（豚・/fund・豚の口・机の数・本番のアラート・チャット）／本番の1件は入る",
    quiet && moved,
    `made=${made} rows=${rows.map((x) => x?.livemode).join(",")} ` +
      `box=${islandBox()} owner=${feedOf(OWNER_KEY)?.items?.length} ` +
      `chat=${yt.inserts.length} test=${feedOf(TEST_KEY)?.items?.length} ` +
      `quiet=${quiet} moved=${moved}`);
}

/* ================= 6. ログ ================= */

console.log("\n# 6. ログに素性・額・メッセージ・Stripe の ID・チャットの1行が出ない");
{
  const text = logs.join("\n");
  const leaked = [
    ["uid", /uid-(a|b|ayato)/], ["チャンネルID", /UC[A-Za-z0-9_-]{22}/],
    ["名前", /hitorime|ひとりめ|名無しさん/],
    ["メッセージ", /にせのメッセージ|ばかもの/],
    ["額", /\b777\b|¥\d|12,345,678/], ["Stripe の ID", /\b(cs|pi|evt)_[A-Za-z0-9_]+/],
    ["チャットの1行", /ちゅ～る|ありやと/],
  ].filter(([, re]) => re.test(text)).map(([n]) => n);
  check("ログに素性・額・メッセージ・Stripe の ID・チャットの1行が出ない",
    leaked.length === 0 && logs.length > 0, leaked.join(" / "));
  console.log(`  出たログ: ${logs.length} 行`);
}

/* ================= 対照 ================= */

/** 外した守り → 赤くなってほしい足（**これと1本も違ってはいけない**） */
const C_TEST = "テストの支払い → チャット0回（配信も探さない）";
const C_RACE =
  "同じ知らせが同時に2通（手前の門をすり抜けた）→ 2通目は already・チャット1回";
const C_RACE3 = "同じ知らせが同時に3通（本当に並んで）→ 1件・チャット1回";
const C_CRASH =
  "DB に書いた直後に落ちる → 503 → 送り直しは already（二重にならない）";
const C_ASYNC =
  "完了（まだ）→ 書かない（processing）→ 確定（succeeded）で1件・アラート・豚・チャット1回";
const C_LATE =
  "Webhook が遅れて届く: 遅れた知らせは already（1件・アラート1回・豚1回・チャット1回）";
const C_MIXSTATUS =
  "本番とテストの混在: テストの Session を聞く → テストの印・テストの1枚だけ・豚もチャットも動かない";
const C_LOST =
  "Webhook が届かない → 照合で1件（Stripe の額・時刻・手数料）・アラートもチャットも鳴らない・豚は1回";
const C_LOST2 = "照合をもう1回・遅れた知らせが来ても → 1件のまま・豚は1回・鳴らない";
const C_MIXREC =
  "本番とテストの混在（照合）: テストは livemode false で書き、豚に入れない";
/* ---- 12章（決定の記録 0029） ---- */
const K_LIVE = "鍵: 本番の鍵だけ → ふつうの人は本番・試しの人は 503（試しの人に本番の支払い画面を作らない）";
const K_TEST = "鍵: テストの鍵だけ（STRIPE_SECRET_KEY にでも _TEST にでも）→ ふつうの人も試しの人もテスト（今までどおり）";
const K_BOTH = "鍵: 両方 → ふつうの人は本番・試しの人はテスト";
const K_HEAD = "鍵の種類は字の頭で決める（入れ違いでも・rk_ でも。頭の分からない鍵は使わない）";
const K_PMC = "支払い方法の設定は鍵と対（本番の鍵の行の STRIPE_TIP_PMC・テストの鍵の行の STRIPE_TIP_PMC_TEST）";
const K_LIE = "claim の無い人はテストにならない（体・ヘッダ・クエリに何を足しても本番）";
const K_TRUTHY = "claim が真そのものでない（字の \"true\"・数の 1）→ テストにならない";
const W_LIVESEC = "知らせ: 本番の秘密で照らせた livemode:false → 400 mode mismatch・何も書かない";
const W_TESTSEC = "知らせ: テストの秘密で照らせた livemode:true → 400 mode mismatch・何も書かない（豚も動かない）";
const W_NONE = "知らせ: どちらの秘密でも照らせない → 400 bad signature・何も書かない";
const W_BOTH = "知らせ: テストの秘密の livemode:false はテスト（手数料もテストの鍵で引く）・本番の秘密の livemode:true は本番";
const W_PAIR = "知らせ: 対の鍵が無い秘密では照らさない（ほかの秘密があれば 400・どれも無ければ 503）";
const K_NOW = "いまの形（STRIPE_SECRET_KEY にテストの鍵）→ 支払い画面はテスト・テストの知らせは書く・照合はテストの鍵だけ";
const S_HEAD = "画面の確かめ: Session の頭の鍵で引く（cs_test_ はテストの鍵・cs_live_ は本番の鍵）";
const S_NOKEY = "画面の確かめ: その種類の鍵が無い → 503（Stripe を引かない・書かない）";
const R_BOTH = "照合: 本番とテストの両方の鍵を回す（1件ずつ書く・札に modes・テストは豚に入れない）";
const R_HALF = "照合: 片方の鍵がしくじっても、もう片方は見る（札は ok でない・理由は stripe）";
const T_SUMS = "テストの支払い（試しの人）は合計に入らない（豚・/fund・豚の口・机の数・本番のアラート・チャット）／本番の1件は入る";
const WANT = {
  /* 署名を確かめないと、どの秘密で照らせたか（＝本番かテストか）も決まらない。
     最初の秘密（本番）で照らせたことになり、テストの知らせが mode mismatch で落ちる */
  sig: [
    "署名違い → 400 で何も書かない",
    "テストの支払い → テストの合言葉の1枚だけ。本番の1枚と豚は動かない",
    "テスト用の合言葉が本番と同じなら、どの1枚にも書かない",
    C_TEST,
    W_TESTSEC,
    W_NONE,
    W_BOTH,
    W_PAIR,
    T_SUMS,
  ],
  dup: [
    "同じ知らせ2回 → 1件のまま・seq も豚も1回だけ",
    "同じ知らせ2回 → チャット1回",
    C_RACE,
    C_CRASH,
    "同じ知らせが4回 → 1件・アラート1回・豚1回・チャット1回",
    C_RACE3,
    C_LATE,
    C_LOST2,
  ],
  ng: [
    "知らせを受けたときも禁止ワードを見る → アラートの字は空",
    "禁止ワードが当たる → 400 ng word・書き込み0",
    "全角・大文字・半角カナでも当たる → 400",
    "禁止ワードに当たる → 「」ごと出さない（名前と額は出す）",
  ],
  live: [
    "テストの支払い → テストの合言葉の1枚だけ。本番の1枚と豚は動かない",
    "テスト用の合言葉が本番と同じなら、どの1枚にも書かない",
    C_TEST,
    C_MIXSTATUS,
    C_MIXREC,
    W_BOTH,
    K_NOW,
    S_HEAD,
    R_BOTH,
    R_HALF,
    T_SUMS,
  ],
  chatlive: [C_TEST, C_MIXSTATUS, T_SUMS],
  chatdup: [C_RACE, C_RACE3],
  chatkey: ["鍵なし → チャット0回・配信も探さない・ログ1行・200"],
  chatoff: ["配信していない → チャット0回（探すのは1回だけ）・200"],
  chatwho: [
    "配信中・本番 → 案内鳥として1回だけ・字が決めた形と一字一句同じ（探すのはあやとの鍵）",
  ],
  chatcatch: ["書くのが例外を投げても 200（台帳は入っている）"],
  chatcap: ["書くのが返ってこなくても、待つのは上限まで・200"],
  tx5xx: [
    "DB の一時的な失敗 → 503・何も入らない → Stripe の送り直しで1件",
    C_CRASH,
    "返金を書くのが落ちる → 503 → 送り直しで status が変わる（豚は動かない）",
  ],
  async: [C_ASYNC],
  unpaid: [
    "この口の印が無い・払われていない知らせは書かない（200 で受ける）",
    C_ASYNC,
    "完了（まだ）→ 落ちた（failed）→ 0件・アラートも豚もチャットも動かない",
  ],
  owner: [
    "他人の session・でたらめの session → 404（どれも同じ返事・記録の有無を漏らさない・書かない）",
  ],
  statuspaid: [
    "Webhook が遅れて届く: 先に聞く → 同じ1本で書いて recorded（Stripe の額・時刻・手数料）",
    C_LATE,
    "聞いたときに書くのが落ちる → 503 → 聞き直しで recorded（1件）",
    C_MIXSTATUS,
    "額の改ざん: 聞く側の額は見ない（Stripe の 777 だけ）",
    S_HEAD,
    T_SUMS,
  ],
  idem: [
    "同じ合言葉で2回 → 同じ鍵で頼む・画面は1枚・同じ URL",
    "合言葉が違う・人が違う → 別の画面／同じ合言葉で別の額 → 409／形が違う → 400／無し → 鍵なし",
  ],
  quiet: [C_LOST, C_LOST2, C_MIXREC, T_SUMS],
  grace: [
    "払って30分より新しい・記録なし → 照合は触らない（知らせと画面の確かめに任せる）",
  ],
  diff: [
    "照合で額が食い違う → 直さずに札へ（ID の頭と欄の名前だけ）",
    "照合の札に名前・uid・チャンネル・額・メッセージ・ID の全部が無い",
  ],
  chatsan: ["名前が「さん」で終わる → さんを重ねない"],
  pmcard: [
    "支払い方法をコードで絞らない（allowed_payment_method_types も payment_method_types も無い・設定の ID が無ければ既定）",
  ],
  pmcoff: [
    "設定の ID（STRIPE_TIP_PMC）があれば payment_method_configuration で渡す",
    K_PMC,
  ],
  pmcshape: ["設定の ID の形が違う・空白だけ → 渡さない（既定の設定で作る）"],
  namesync: [
    "呼び名・面の名前・掛け声が、サイトと Functions で同じ字",
    "支払い画面の中身（payment・jpy・品名・戻り先・印）",
  ],
  /* ---- 12章（決定の記録 0029） ---- */
  /* 誰でも試しの人になると、ふつうの人の支払い画面がテストの鍵（とその行の設定）で作られる */
  tester: [
    "設定の ID（STRIPE_TIP_PMC）があれば payment_method_configuration で渡す",
    K_LIVE, K_BOTH, K_HEAD, K_PMC, K_LIE, K_TRUTHY,
  ],
  testerbody: [K_LIE],
  testertruthy: [K_TRUTHY],
  testerlive: [K_LIVE],
  keyname: [K_TEST, K_HEAD, K_PMC, W_TESTSEC, K_NOW],
  pmcpair: [K_PMC],
  mode: [W_LIVESEC, W_TESTSEC],
  statuskey: [C_MIXSTATUS, S_HEAD, S_NOKEY, T_SUMS],
  chargekey: [W_BOTH],
  reconcileone: [C_MIXREC, R_BOTH, R_HALF, T_SUMS],
  /* ---- 配信エフェクト（決定の記録 0038） ---- */
  /* 口が選べるかを見ない → 選べない・知らない id がそのまま支払い画面に乗る */
  fxbody: [F_TIER, F_UNKNOWN],
  /* 通ったものを metadata に写さない → 選んだ演出が運ばれない */
  fxmeta: [F_OK, F_NONE_OK],
  /* 台帳を書く1本が、知らせの額で確かめ直さない → 書き換えた effect が台帳とアラートに乗る（ログにも出ない） */
  fxpaid: [F_FORGED, F_LOG],
  /* アラートの1枚に運ばない */
  fxfeed: [F_PAID, F_NONE_PAID],
  /* Functions の写しだけがずれる */
  fxsync: [F_SYNC],
  /* ---- 決定の記録 0050 ---- */
  /* 「なし」を通さない → 口が 400・台帳にも残らない */
  fxnone: [F_NONE_OK, F_NONE_PAID],
  /* 希望の字数を見ない → 101字が支払い画面に乗る */
  wishlen: [W_LONG],
  /* キャラクターが居る人の希望を捨てない */
  wishchar: [W_HAS],
};

/* `TIP_NODRILL=1` で対照を飛ばす（足を足しているあいだだけ。CI では空）。 */
if (!BREAK && !process.env.TIP_NODRILL) {
  console.log("\n# 対照: 守りを1本ずつ外して、狙った足だけが赤くなる");
  /* **子は4本ずつ並べて起こす。** 子の時間のほとんどはチャットの上限を待つ
     足（`TIP_CHAT_WAIT_MS`）の寝ている時間で、CPU は食わない。1本ずつだと
     対照だけで2分かかる。並べても子どうしは何も書き合わない（`lib/` は親が
     書き出し済みで、子は `tsc` を回さない）。結果は WANT の順に出す。 */
  const runChild = (name) => new Promise((done) => {
    const c = spawn(process.execPath, [SELF], {
      env: {...process.env, TIP_BREAK: name},
    });
    let stdout = "";
    let stderr = "";
    c.stdout.on("data", (b) => {
      stdout += b;
    });
    c.stderr.on("data", (b) => {
      stderr += b;
    });
    c.on("close", (status) => done({status, stdout, stderr}));
  });
  const names = Object.keys(WANT);
  const results = new Map();
  /* 4つの列で、空いた列が次を取る（4本ずつの組で待つと、組の遅い1本をほかの3つが待つ） */
  const queue = [...names];
  await Promise.all(Array.from({length: 4}, async () => {
    for (let n = queue.shift(); n; n = queue.shift()) {
      results.set(n, await runChild(n));
    }
  }));
  for (const [name, want] of Object.entries(WANT)) {
    const r = results.get(name);
    const got = (r.stdout ?? "").split("\n")
      .filter((l) => l.startsWith("  NG   "))
      .map((l) => l.slice(7).split(" — ")[0]);
    const same = r.status === 1 && got.length === want.length &&
      want.every((w) => got.includes(w));
    check(`TIP_BREAK=${name} → 赤いのは狙った ${want.length} 本だけ`, same,
      `終了 ${r.status} / 赤 [${got.join(" | ")}]` +
        (r.status === 2 ? ` / ${String(r.stderr).slice(0, 160)}` : ""));
  }
}

console.log(`\n通った ${ok} / 落ちた ${bad}`);
if (bad) console.log(`落ちた足: ${fell.join(" / ")}`);
process.exit(bad ? 1 : 0);
