/**
 * **島のくらし（ゲーム）のジュエルと広告の時短が、決まりどおりに付いて・減って・消えるか（#1633）。**
 *
 *     node functions/selftest/game_jewel_selftest.mjs
 *     BREAK=revoke node functions/selftest/game_jewel_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 決まりは `docs/island-game.md` 5章（G-50〜G-57）。本物の `lib/game/http.js`
 * （→ `store.js` → `reducer.js` → `ledger.js`）と、本物の `lib/tip.js`
 * （`recordPaid` と、署名を確かめる知らせの口）を、**同じ偽の Firestore** に差して叩く。
 * 知らせの署名は本物の `Stripe.webhooks` で作る。鍵は偽の字で、Stripe には1回も届かない。
 * 時計は口の時計と `Date.now` をそろえる（投げ銭の口はいまの時刻で付ける）。
 *
 * 1. 期限（付いた日から `SKIP.jewelDays`）が来たら使えない・数えない
 * 2. 使うのは、消える日の近いものから
 * 3. 返金で取り消す。使ったぶんは負い目になり、負い目を埋めるまで使えない。2通目は何もしない
 * 4. 負い目が残っていれば、手元にジュエルがあっても使えない
 * 5. 投げ銭のジュエルは `GAME_JEWEL_TIPS` が "1" で、本番の支払いだけ。同じ1件は1回。
 *    ¥100 ごとに1つで、**1回にも月にも上限が無い**（¥20,000 で 200。0051 決定4）
 * 6. 広告の券は1回きり・短い期限・その人だけ
 * 7. 広告は1日 `SKIP.adPerDay` 回まで。日が変われば戻る
 * 8. 広告を止めている（`GAME_ADS_MOCK` が "1" でない）あいだは `ad-off`
 * 9. テスト・運営のジュエルを付けられるのはあやとだけ。同じ操作の番号は1回
 * 10. 広告の券は、出してから `SKIP.adMinMs` たつまで進まない（`not-done`。券は残る）
 * 11. 一部の返金は、残った額で付く数まで減らす。使ったぶんは負い目。何度来ても1回
 * 12. 期限の過ぎた使い残しで窓が埋まっても、使えるジュエルが見えて使える
 * 13. 窓より多く持っていても、消える日の近いものから使う（G-53）
 * 14. ジュエルの読みで「取引が閉じている」と答えられても、時短は1回だけやり直して通る。
 *     減るのは1回ぶん。同じ番号の2度目は何も減らさない（#1633 の見直し 9）
 * 15. はじめのジュエル（`SKIP.starterJewels`。0051 決定5）は、ほかのジュエルと同じく
 *     付いた日から `SKIP.jewelDays` で消え、時短に使える
 * 16. 配信していないときの投げ銭と、照合で見つけた投げ銭には付けない（メッセージが
 *     配信に出ないので、付けるとジュエルだけを売ることになる。G-52）
 * 17. 案内の最後の段（`tutorial.end`。運営の決定 6-5）は、はじめのジュエルの残りで払える用事を
 *     1つ終わらせ、なお残る分を0にそろえる。ほかのジュエルは減らさない。2度目は何も変えない
 * 18. 運営のジュエルは、切り替えのあと（目印が `v4`）も付けられ、Ver.4 の口（`/game/v4/me`）の残りに見える。
 *     版の前に付けた分と同じ台帳。付けられるのはあやとだけのまま。止めているあいだは付けない
 *
 * 1〜14 は、はじめのジュエルを使い切った人で確かめる（`start`。数を混ぜない）。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写しで回し直して、**狙った確かめだけが**赤くなるかを見る。
 */

import {createRequire} from "node:module";
import {
  UID,
  blind,
  build,
  caller,
  load,
  makeDb,
  runAll,
} from "./game_harness.mjs";

build();

const nodeRequire = createRequire(import.meta.url);
const RealStripe = nodeRequire("stripe");

const T0 = Date.UTC(2026, 11, 8, 3, 0, 0);
const MIN = 60_000;
const DAY = 86_400_000;
/** **偽の鍵。** 字の頭だけ本番の形（`tipKeys` が本番の鍵と読む） */
const SK_LIVE = "sk_live_selftest";
const WHSEC = "whsec_selftest_jewel_aaaaaaaaaaaa";

process.env.GAME_OPEN = "1";
delete process.env.GAME_TESTERS;
process.env.STRIPE_SECRET_KEY = SK_LIVE;
process.env.STRIPE_WEBHOOK_SECRET = WHSEC;
delete process.env.STRIPE_SECRET_KEY_TEST;
delete process.env.STRIPE_WEBHOOK_SECRET_TEST;

/** いまの島の時計。`Date.now` もこれを見る */
let CLOCK = {t: T0};
Date.now = () => CLOCK.t;

const R = load("game/rules.gen", {holder: {}});
if (!R.SKIP?.jewelDays) blind("rules.gen が読めない");

/* 細工を、読み込む側ごとに分ける（`load` は、読み込まなかった細工を投げる）。
   決まりの写し（`game/rules.gen`）は両方が読む */
/** いま配信しているか（偽の YouTube の答え）。1本ごとに「している」に戻す */
const ON_AIR = {v: true};
const TIP_SIDE = new Set(["tip", "game/ledger", "game/rules.gen"]);
const GAME_SIDE = new Set(["game/http", "game/store", "game/reducer", "game/ledger", "game/rules.gen"]);
const pick = (patches, side) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => side.has(k)));

const clean = (v, max) =>
  String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, max);

/**
 * 読み込み直して、まっさらの島を1つ作る。
 * @param {object} patches 細工
 * @return {object} 叩く道具一式
 */
function envOf(patches) {
  ON_AIR.v = true;
  process.env.GAME_ADS_MOCK = "1";
  process.env.GAME_JEWEL_TIPS = "1";
  const holder = {};
  const fdb = makeDb();
  holder.db = fdb.db;
  const http = load("game/http", {holder, patches: pick(patches, GAME_SIDE)});
  const tip = load("tip", {
    holder,
    patches: pick(patches, TIP_SIDE),
    stubs: {
      liveChat: {
        sayOnLiveAsGuide: async () => "not-live",
        liveChatId: () => (ON_AIR.v === "hang" ? new Promise(() => {}) :
          Promise.resolve(ON_AIR.v ? "chat-selftest" : null)),
      },
      idToken: {verifiedClaims: async () => null},
    },
  });
  /* 対照の回だけ、YouTube の答えを待つ上限を縮める。本物の数（2秒）で待つのは素の回が見ている。
     23本の対照がどれも同じ2秒を寝て待ち、この1本の時間の8割が待ちだった（2026-12-23） */
  if (Object.keys(patches).length) {
    if (!(tip.TIP_LIVE_WAIT_MS > 200)) blind("tip.ts の TIP_LIVE_WAIT_MS が読めない");
    tip.TIP_LIVE_WAIT_MS = 200;
  }
  const clock = {t: T0};
  CLOCK = clock;
  const {call, quota} = caller(http, clock);
  let n = 0;
  const op = () => `op-${String(++n).padStart(6, "0")}`;
  const act = (tok, body) => call("POST", "/game/act", tok, {op: op(), ...body});
  const me = (tok) => call("GET", "/game/me", tok);
  const grant = (uid, k, o = {}) => call("POST", "/game/jewels", o.tok ?? "Bearer owner",
    {op: o.op ?? op(), uid, n: k, source: o.source ?? "operator"});
  const pid = (uid) => `gamePlayers/${R.GAME_ISLAND}_${uid}`;
  const doc = (p) => fdb.docs.get(p)?.v;
  const poke = (p, f) => {
    const d = fdb.docs.get(p) ?? {v: {}, ver: 0};
    f(d.v);
    fdb.docs.set(p, {v: d.v, ver: d.ver + 1000});
  };
  /** 払われた1件を、照合の道（知らせない）で書く。額と ID は Stripe の値の形 */
  const paid = (o) => tip.recordPaid({
    id: o.session,
    object: "checkout.session",
    amount_total: o.yen,
    currency: "jpy",
    payment_status: "paid",
    created: Math.floor(clock.t / 1000),
    livemode: o.live ?? true,
    payment_intent: {
      id: o.pi ?? `pi_${o.session}`,
      latest_charge: {
        created: Math.floor(clock.t / 1000),
        balance_transaction: {net: o.yen - Math.ceil(o.yen * 0.036)},
      },
    },
    metadata: {src: "island-tip", uid: o.uid ?? UID.a,
      channelId: "UCselftestselftestselftest", name: "にせの名前", message: ""},
  }, {livemode: o.live ?? true, paidAt: null, via: o.via ?? "webhook", notify: (o.via ?? "webhook") !== "reconcile", clean});
  /** 署名つきの知らせを1通送る */
  const deliver = async (event) => {
    const payload = JSON.stringify(event);
    const sig = RealStripe.webhooks.generateTestHeaderString({payload, secret: WHSEC});
    const out = {status: 200, body: undefined};
    const res = {
      set: () => res,
      status: (k) => {
        out.status = k;
        return res;
      },
      json: (b) => {
        out.body = b;
      },
    };
    await tip.handleTip({
      method: "POST",
      path: "/stripe/webhook",
      body: JSON.parse(payload),
      rawBody: Buffer.from(payload, "utf8"),
      signature: sig,
    }, res, {whoIs: async () => null, takeQuota: async () => true, clean});
    return out;
  };
  const refund = (pi, evt = "evt_refund_1", amount = 300, refunded = amount) => deliver({
    id: evt,
    object: "event",
    type: "charge.refunded",
    livemode: true,
    created: Math.floor(clock.t / 1000),
    data: {object: {object: "charge", amount, amount_refunded: refunded,
      payment_intent: pi}},
  });
  /** ジュエル1件を直に置く（窓の確かめの材料）。版も進める */
  const lot = (uid, id, v) => poke(`${pid(uid)}/jewels/${id}`, (d) => Object.assign(d, {
    n: 1, left: 1, usable: true, source: "operator", ref: id,
    grantedAt: T0 - 200 * DAY, ...v,
  }));
  const mark = () => fdb.stats.writes.length;
  const wrote = (from) => fdb.stats.writes.slice(from)
    .filter((p) => /^game(Players|Island|Listings)\//.test(p)).length;
  return {http, fdb, clock, call, quota, op, act, me, grant, pid, doc, poke, paid, refund,
    lot, mark, wrote};
}

const why = (r) => `${r.status} ${JSON.stringify(r.body).slice(0, 220)}`;
const jw = async (E, tok = "Bearer a") => (await E.me(tok)).body?.jewels;
const UID_OF = {"Bearer a": UID.a, "Bearer b": UID.b};
/**
 * 遊び始めて、はじめのジュエルを使い切った人にする（1〜14 の数に混ぜない）。
 * 使い切った1件と同じ形（残り 0・窓の外）に直す。はじめのジュエルそのものは 15 で見る
 */
const start = async (E, tok = "Bearer a") => {
  const r = await E.me(tok);
  /* 大冒険に出られる野鳥冒険のレベルにしておく（G-111。広告の時短を大冒険で確かめる） */
  E.poke(E.pid(UID_OF[tok]), (v) => {
    v.xp = {...v.xp, errand: R.LEVEL_XP[R.errandLevel("l") - 1]};
  });
  const p = `${E.pid(UID_OF[tok])}/jewels/starter`;
  if (!E.doc(p)) return r;
  E.poke(p, (v) => {
    v.left = 0;
    v.usable = false;
  });
  return r;
};
/** 15分のおつかいを出して、ジュエルで終わらせる。受け取りまで */
const jewelErrand = async (E, tok = "Bearer a") => {
  const s = await E.act(tok, {type: "errand.start", tier: "s"});
  if (!s.body.ok) return s;
  const k = await E.act(tok, {type: "skip", job: "errand", source: "jewel"});
  if (k.body.ok) await E.act(tok, {type: "errand.collect"});
  else {
    E.clock.t += 15 * MIN;
    await E.act(tok, {type: "errand.collect"});
  }
  return k;
};

const checks = [
  {
    name: "1 期限が来たら使えない・数えない",
    run: async (E) => {
      await start(E);
      const g = await E.grant(UID.a, 3);
      if (!g.body?.ok || g.body.granted !== 3) return `付けられない ${why(g)}`;
      const j0 = await jw(E);
      if (j0.n !== 3 || j0.nextExpiry !== T0 + R.SKIP.jewelDays * DAY) {
        return `付いた直後 ${JSON.stringify(j0)}`;
      }
      E.clock.t = T0 + R.SKIP.jewelDays * DAY;
      const j1 = await jw(E);
      if (j1.n !== 0 || j1.nextExpiry !== null) return `期限の日 ${JSON.stringify(j1)}`;
      const k = await jewelErrand(E);
      return k.body.why === "jewels" || `期限の過ぎたもので進めた ${why(k)}`;
    },
  },
  {
    name: "2 使うのは、消える日の近いものから",
    run: async (E) => {
      await start(E);
      await E.grant(UID.a, 2, {op: "op-early-001"});
      E.clock.t = T0 + 10 * DAY;
      await E.grant(UID.a, 2, {op: "op-later-001"});
      const k = await jewelErrand(E);
      if (!k.body.ok) return `進められない ${why(k)}`;
      const early = E.doc(`${E.pid(UID.a)}/jewels/operator_op-early-001`);
      const later = E.doc(`${E.pid(UID.a)}/jewels/operator_op-later-001`);
      if (early?.left !== 1 || later?.left !== 2) {
        return `早いほう ${early?.left}・遅いほう ${later?.left}`;
      }
      const j = await jw(E);
      return (j.n === 3 && j.nextExpiry === T0 + R.SKIP.jewelDays * DAY) ||
        `見せる数 ${JSON.stringify(j)}`;
    },
  },
  {
    name: "3 返金で取り消す。使ったぶんは負い目、埋めるまで使えない。2通目は何もしない",
    run: async (E) => {
      await start(E);
      const p = await E.paid({session: "cs_live_jewel1", yen: 300});
      if (p.outcome !== "written") return `書けない ${p.outcome}`;
      if ((await jw(E)).n !== 3) return `付かない ${JSON.stringify(await jw(E))}`;
      for (let i = 0; i < 2; i++) {
        const k = await jewelErrand(E);
        if (!k.body.ok) return `使えない ${why(k)}`;
      }
      const r1 = await E.refund("pi_cs_live_jewel1");
      if (r1.status !== 200) return `返金の知らせ ${r1.status}`;
      const j1 = await jw(E);
      if (j1.n !== 0 || j1.debt !== 2) return `取り消したあと ${JSON.stringify(j1)}`;
      const lot = E.doc(`${E.pid(UID.a)}/jewels/tip_cs_live_jewel1`);
      if (lot?.revoked !== true || lot.left !== 0) return `取り消しの印 ${JSON.stringify(lot)}`;
      await E.refund("pi_cs_live_jewel1", "evt_refund_2");
      if ((await jw(E)).debt !== 2) return "2通目で負い目が動いた";
      await E.grant(UID.a, 1);
      const j2 = await jw(E);
      if (j2.n !== 0 || j2.debt !== 1) return `1つ付けたあと ${JSON.stringify(j2)}`;
      const k1 = await jewelErrand(E);
      if (k1.body.why !== "jewels") return `負い目のあるうちに使えた ${why(k1)}`;
      await E.grant(UID.a, 5);
      const j3 = await jw(E);
      if (j3.n !== 4 || j3.debt !== 0) return `5つ付けたあと ${JSON.stringify(j3)}`;
      const k2 = await jewelErrand(E);
      return k2.body.ok || `埋めたのに使えない ${why(k2)}`;
    },
  },
  {
    name: "4 負い目が残っていれば、手元にジュエルがあっても使えない",
    run: async (E) => {
      await start(E);
      await E.grant(UID.a, 3);
      /* 手で直した・古い版の書類のように、負い目と残りが両方ある */
      E.poke(E.pid(UID.a), (v) => {
        v.jewelDebt = 1;
      });
      const at = E.mark();
      const k = await jewelErrand(E);
      if (k.body.why !== "jewels") return `使えた ${why(k)}`;
      const j = await jw(E);
      return (j.n === 3 && j.debt === 1 && E.wrote(at) > 0) || `残り ${JSON.stringify(j)}`;
    },
  },
  {
    name: "5 投げ銭のジュエルは止めを外したときの本番の支払いだけ。同じ1件は1回。¥100 ごとに1つ・上限なし",
    run: async (E) => {
      await start(E);
      delete process.env.GAME_JEWEL_TIPS;
      const off = await E.paid({session: "cs_live_off", yen: 300});
      process.env.GAME_JEWEL_TIPS = "1";
      if (off.outcome !== "written" || (await jw(E)).n !== 0) {
        return `止めているのに付いた ${off.outcome} ${JSON.stringify(await jw(E))}`;
      }
      const test = await E.paid({session: "cs_test_t1", yen: 300, live: false});
      if (test.outcome !== "written" || (await jw(E)).n !== 0) {
        return `テストの支払いで付いた ${test.outcome} ${JSON.stringify(await jw(E))}`;
      }
      await E.paid({session: "cs_live_a", yen: 300});
      const again = await E.paid({session: "cs_live_a", yen: 300});
      if (again.outcome !== "already" || (await jw(E)).n !== 3) {
        return `同じ1件で2回 ${again.outcome} ${JSON.stringify(await jw(E))}`;
      }
      /* **1回の上限は無い**: ¥20,000 で 200（前の上限なら 50） */
      await E.paid({session: "cs_live_b", yen: 20000});
      const b = E.doc(`${E.pid(UID.a)}/jewels/tip_cs_live_b`);
      if (b?.n !== 200 || (await jw(E)).n !== 203) return `¥20,000 で ${b?.n}（合わせて ${(await jw(E)).n}）`;
      /* **月の上限も無い**: 同じ月にもう一度 ¥20,000 で、また 200（前の上限なら月 100 で止まる） */
      await E.paid({session: "cs_live_c", yen: 20000});
      await E.paid({session: "cs_live_d", yen: 50});
      const j = await jw(E);
      if (j.n !== 403) return `同じ月の2回目 ${j.n}`;
      const g = E.doc(`${E.pid(UID.a)}/jewels/tip_cs_live_a`);
      if (g?.source !== "tip" || g.n !== 3 || g.ref !== "cs_live_a") return `1件 ${JSON.stringify(g)}`;
      if ("jewelMonth" in (E.doc(E.pid(UID.a)) ?? {})) return "月の数え（jewelMonth）を書いた";
      return !E.doc(`${E.pid(UID.a)}/jewels/tip_cs_live_d`) || "0 の1件を書いた";
    },
  },
  {
    name: "6 広告の券は1回きり・短い期限・その人だけ",
    run: async (E) => {
      await start(E);
      await E.act("Bearer a", {type: "errand.start", tier: "l"});
      const end0 = T0 + R.errandMinutes("l", R.errandLevel("l")) * MIN;
      const t = await E.act("Bearer a", {type: "ad.ticket"});
      const id = t.body.got?.ticket;
      if (!t.body.ok || !/^[a-f0-9]{32}$/.test(id ?? "")) return `券 ${why(t)}`;
      E.clock.t += R.SKIP.adMinMs;
      const s1 = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: id});
      if (!s1.body.ok || s1.body.me.errand.endsAt !== end0 - R.SKIP.adMinutes * MIN) {
        return `1回目 ${why(s1)}`;
      }
      const s2 = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: id});
      if (s2.status !== 400 || s2.body.me.errand.endsAt !== end0 - R.SKIP.adMinutes * MIN) {
        return `同じ券で2回 ${why(s2)}`;
      }
      /* よその人の券は使えない */
      await start(E, "Bearer b");
      await E.act("Bearer b", {type: "errand.start", tier: "l"});
      const tb = (await E.act("Bearer b", {type: "ad.ticket"})).body.got?.ticket;
      E.clock.t += R.SKIP.adMinMs;
      const sx = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: tb});
      if (sx.status !== 400) return `よその人の券 ${why(sx)}`;
      /* 期限の過ぎた券 */
      const t3 = (await E.act("Bearer a", {type: "ad.ticket"})).body.got?.ticket;
      E.clock.t += 16 * MIN;
      const s3 = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: t3});
      return s3.status === 400 || `期限の過ぎた券 ${why(s3)}`;
    },
  },
  {
    name: "7 広告は1日 SKIP.adPerDay 回まで。日が変われば戻る",
    run: async (E) => {
      await start(E);
      await E.act("Bearer a", {type: "errand.start", tier: "l"});
      for (let i = 0; i < R.SKIP.adPerDay; i++) {
        const id = (await E.act("Bearer a", {type: "ad.ticket"})).body.got?.ticket;
        E.clock.t += R.SKIP.adMinMs;
        const s = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: id});
        if (!s.body.ok) return `${i + 1}回目 ${why(s)}`;
      }
      const over = await E.act("Bearer a", {type: "ad.ticket"});
      if (over.body.why !== "ad-limit" || over.body.me.ads.left !== 0) return `上限を超えた ${why(over)}`;
      E.clock.t += DAY;
      await E.act("Bearer a", {type: "errand.collect"});
      await E.act("Bearer a", {type: "errand.start", tier: "l"});
      const id = (await E.act("Bearer a", {type: "ad.ticket"})).body.got?.ticket;
      E.clock.t += R.SKIP.adMinMs;
      const s = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: id});
      return (s.body.ok && s.body.me.ads.left === R.SKIP.adPerDay - 1) || `次の日 ${why(s)}`;
    },
  },
  {
    name: "8 広告を止めているあいだは ad-off",
    run: async (E) => {
      delete process.env.GAME_ADS_MOCK;
      try {
        const m = await start(E);
        const a = m.body.ads;
        if (a.enabled !== false || a.left !== 0) return `見せる広告 ${JSON.stringify(a)}`;
        const t = await E.act("Bearer a", {type: "ad.ticket"});
        if (t.body.why !== "ad-off") return `券 ${why(t)}`;
        await E.act("Bearer a", {type: "errand.start", tier: "s"});
        const s = await E.act("Bearer a",
          {type: "skip", job: "errand", source: "ad", ticket: "0".repeat(32)});
        return s.body.why === "ad-off" || `時短 ${why(s)}`;
      } finally {
        process.env.GAME_ADS_MOCK = "1";
      }
    },
  },
  {
    name: "9 テスト・運営のジュエルを付けられるのはあやとだけ。同じ操作の番号は1回",
    run: async (E) => {
      const at = E.mark();
      const no = await E.grant(UID.a, 5, {tok: "Bearer a"});
      if (no.status !== 403 || E.wrote(at) !== 0) return `あやとでない人が付けた ${why(no)}`;
      for (const [k, source] of [[0, "test"], [E.http.OPERATOR_JEWELS_MAX + 1, "test"], [5, "tip"],
        [5, "starter"]]) {
        const b = await E.grant(UID.a, k, {source});
        if (b.status !== 400) return `形の違う頼み ${k} ${source} ${why(b)}`;
      }
      if (E.wrote(at) !== 0) return "断ったのに書いた";
      const g1 = await E.grant(UID.a, 5, {op: "op-grant-001", source: "test"});
      const g2 = await E.grant(UID.a, 5, {op: "op-grant-001", source: "test"});
      if (g1.body.granted !== 5 || g2.body.granted !== 0 || g2.body.already !== true) {
        return `${why(g1)} / ${why(g2)}`;
      }
      /* はじめて来る前に付けたものも、来たら見える（はじめのジュエルと足して） */
      const j = await jw(E);
      return (j.n === 5 + R.SKIP.starterJewels && j.debt === 0) || `見せる数 ${JSON.stringify(j)}`;
    },
  },
  {
    name: "10 広告の券は、出してから SKIP.adMinMs たつまで進まない（券は残る）",
    run: async (E) => {
      await start(E);
      await E.act("Bearer a", {type: "errand.start", tier: "l"});
      const end0 = T0 + R.errandMinutes("l", R.errandLevel("l")) * MIN;
      const id = (await E.act("Bearer a", {type: "ad.ticket"})).body.got?.ticket;
      const s0 = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: id});
      if (s0.status !== 200 || s0.body.why !== "not-done" || s0.body.me.errand.endsAt !== end0 ||
        s0.body.me.ads.left !== R.SKIP.adPerDay) {
        return `出してすぐ進んだ ${why(s0)}`;
      }
      E.clock.t += R.SKIP.adMinMs - 1;
      const s1 = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: id});
      if (s1.body.why !== "not-done") return `1ミリ秒前に進んだ ${why(s1)}`;
      E.clock.t += 1;
      const s2 = await E.act("Bearer a", {type: "skip", job: "errand", source: "ad", ticket: id});
      return (s2.body.ok && s2.body.me.errand.endsAt === end0 - R.SKIP.adMinutes * MIN) ||
        `見終わったのに進まない（同じ券） ${why(s2)}`;
    },
  },
  {
    name: "11 一部の返金は、残った額で付く数まで減らす。使ったぶんは負い目。何度来ても1回",
    run: async (E) => {
      await start(E);
      /* 使っていない1件: ¥5,000 のうち ¥2,000 を返す → 30 個残る */
      await E.paid({session: "cs_live_part0", yen: 5000});
      await E.refund("pi_cs_live_part0", "evt_part0", 5000, 2000);
      const g0 = E.doc(`${E.pid(UID.a)}/jewels/tip_cs_live_part0`);
      if (g0?.n !== R.jewelsForTip(3000) || g0.left !== g0.n || (await jw(E)).debt !== 0) {
        return `使っていない1件 ${JSON.stringify(g0)}`;
      }
      /* 3つ使った1件: ¥5,000 のうち ¥4,900 を返す → 1 個だけ残し、使いすぎた2つは負い目 */
      await E.paid({session: "cs_live_part1", yen: 5000});
      E.poke(`${E.pid(UID.a)}/jewels/tip_cs_live_part0`, (v) => {
        v.left = 0;
        v.usable = false;
      });
      for (let i = 0; i < 3; i++) {
        const k = await jewelErrand(E);
        if (!k.body.ok) return `使えない ${why(k)}`;
      }
      await E.refund("pi_cs_live_part1", "evt_part1", 5000, 4900);
      const j1 = await jw(E);
      const g1 = E.doc(`${E.pid(UID.a)}/jewels/tip_cs_live_part1`);
      if (j1.n !== 0 || j1.debt !== 2 || g1?.n !== 1 || g1.left !== 0) {
        return `¥4,900 を返したあと ${JSON.stringify(j1)} ${JSON.stringify(g1)}`;
      }
      /* 同じ知らせがもう一度・返した額の小さい知らせが後から来ても、動かない */
      await E.refund("pi_cs_live_part1", "evt_part1b", 5000, 4900);
      await E.refund("pi_cs_live_part1", "evt_part1c", 5000, 4000);
      const j2 = await jw(E);
      if (j2.debt !== 2 || E.doc(`${E.pid(UID.a)}/jewels/tip_cs_live_part1`)?.n !== 1) {
        return `2通目で動いた ${JSON.stringify(j2)}`;
      }
      /* あとで全額を返すと、残した1つも負い目になる（使った3つぶん） */
      await E.refund("pi_cs_live_part1", "evt_part1d", 5000, 5000);
      const j3 = await jw(E);
      return j3.debt === 3 || `全額を返したあと ${JSON.stringify(j3)}`;
    },
  },
  {
    name: "12 期限の過ぎた使い残しで窓が埋まっても、使えるジュエルが見えて使える",
    run: async (E) => {
      await start(E);
      for (let i = 0; i < 200; i++) {
        E.lot(UID.a, `old_${String(i).padStart(3, "0")}`, {expiresAt: T0 - DAY + i});
      }
      await E.grant(UID.a, 3);
      const j = await jw(E);
      if (j.n !== 3) return `見える数 ${JSON.stringify(j)}`;
      const k = await jewelErrand(E);
      return (k.body.ok && (await jw(E)).n === 2) || `使えない ${why(k)}`;
    },
  },
  {
    name: "13 窓より多く持っていても、消える日の近いものから使う（G-53）",
    run: async (E) => {
      await start(E);
      for (let i = 0; i < 200; i++) {
        E.lot(UID.a, `a_${String(i).padStart(3, "0")}`, {expiresAt: T0 + 50 * DAY + i});
      }
      E.lot(UID.a, "z_soonest", {expiresAt: T0 + DAY});
      const k = await jewelErrand(E);
      if (!k.body.ok) return `使えない ${why(k)}`;
      const z = E.doc(`${E.pid(UID.a)}/jewels/z_soonest`);
      return (z.left === 0 && z.usable === false) || `いちばん早く消えるものが残った ${JSON.stringify(z)}`;
    },
  },
  {
    name: "14 取引が閉じたと答えられても、時短は1回だけやり直して通る。減るのは1回ぶん",
    run: async (E) => {
      await start(E);
      await E.grant(UID.a, 3);
      const s = await E.act("Bearer a", {type: "errand.start", tier: "s"});
      if (!s.body.ok) return `出せない ${why(s)}`;
      /* 本物の Firestore の見本（emulator）が返した答えそのもの。SDK はこれをやり直さない */
      E.fdb.faults.push({
        when: (x) => x.kind === "query" && x.path.endsWith("/jewels"),
        err: Object.assign(
          new Error("3 INVALID_ARGUMENT: Transaction is invalid or closed"), {code: 3}),
      });
      const body = {op: "op-closed-0001", type: "skip", job: "errand", source: "jewel"};
      const k = await E.call("POST", "/game/act", "Bearer a", body);
      if (E.fdb.faults.length) return "閉じた答えを1回も返していない（確かめになっていない）";
      if (!k.body?.ok) return `やり直さずに落ちた ${why(k)}`;
      const j1 = await jw(E);
      if (j1.n !== 2) return `減った数が違う ${JSON.stringify(j1)}`;
      const again = await E.call("POST", "/game/act", "Bearer a", body);
      const j2 = await jw(E);
      return (again.body?.ok && j2.n === 2) || `同じ番号の2度目で動いた ${why(again)} ${JSON.stringify(j2)}`;
    },
  },
  {
    name: "15 はじめのジュエルは、ほかのジュエルと同じく付いた日から SKIP.jewelDays で消え、時短に使える",
    run: async (E) => {
      const S = R.SKIP.starterJewels;
      const m = await E.me("Bearer a");
      if (m.body.jewels.n !== S || m.body.jewels.nextExpiry !== T0 + R.SKIP.jewelDays * DAY) {
        return `はじめ ${JSON.stringify(m.body.jewels)}`;
      }
      const g = E.doc(`${E.pid(UID.a)}/jewels/starter`);
      if (g?.source !== "starter" || g.expiresAt !== T0 + R.SKIP.jewelDays * DAY) return `1件 ${JSON.stringify(g)}`;
      const k = await jewelErrand(E);
      if (!k.body.ok || (await jw(E)).n !== S - 1) return `使えない ${why(k)}`;
      E.clock.t = T0 + R.SKIP.jewelDays * DAY;
      const j = await jw(E);
      if (j.n !== 0 || j.nextExpiry !== null) return `期限の日 ${JSON.stringify(j)}`;
      const k2 = await jewelErrand(E);
      return k2.body.why === "jewels" || `期限の過ぎたはじめのジュエルで進めた ${why(k2)}`;
    },
  },
  {
    name: "16 配信していないとき・YouTube が答えないときの投げ銭と、照合で見つけた投げ銭には付けない（お金は待たずに書く）",
    run: async (E) => {
      await start(E);
      ON_AIR.v = false;
      const off = await E.paid({session: "cs_live_offair", yen: 500});
      ON_AIR.v = true;
      if (off.outcome !== "written") return `配信外の1件が書けない ${off.outcome}`;
      if ((await jw(E)).n !== 0 || E.doc(`${E.pid(UID.a)}/jewels/tip_cs_live_offair`)) {
        return `配信していないのに付いた ${JSON.stringify(await jw(E))}`;
      }
      const rec = await E.paid({session: "cs_live_found", yen: 500, via: "reconcile"});
      if (rec.outcome !== "written" || (await jw(E)).n !== 0) {
        return `照合の1件で付いた ${rec.outcome} ${JSON.stringify(await jw(E))}`;
      }
      /* YouTube が答えなくても、お金は待たずに書き、ジュエルは付けない */
      ON_AIR.v = "hang";
      const t0 = Date.now();
      const hang = await E.paid({session: "cs_live_hang", yen: 500});
      ON_AIR.v = true;
      if (hang.outcome !== "written" || (await jw(E)).n !== 0) {
        return `答えない YouTube で ${hang.outcome} ${JSON.stringify(await jw(E))}`;
      }
      if (Date.now() - t0 > 6000) return `答えない YouTube を ${Date.now() - t0}ms 待った`;
      const on = await E.paid({session: "cs_live_onair", yen: 500});
      return (on.outcome === "written" && (await jw(E)).n === 5) ||
        `配信中の1件で付かない ${on.outcome} ${JSON.stringify(await jw(E))}`;
    },
  },
  {
    name: "17 案内の最後の段は、はじめのジュエルで用事を1つ終わらせて残りを0にそろえる（ほかのジュエルは減らさない）",
    run: async (E) => {
      const S = R.SKIP.starterJewels;
      if (!(S >= 2)) return `はじめのジュエルが ${S}（残りを確かめられない）`;
      await E.me("Bearer a");
      const g = await E.grant(UID.a, 3);
      if (!g.body?.ok) return `付けられない ${why(g)}`;
      /* 小のおつかい（はじめのジュエル1つで払える）を出したまま、案内の最後の段へ */
      const s = await E.act("Bearer a", {type: "errand.start", tier: "s"});
      if (!s.body.ok) return `おつかいを出せない ${why(s)}`;
      const k = await E.act("Bearer a", {type: "tutorial.end"});
      if (!k.body.ok) return `通らない ${why(k)}`;
      const j = await jw(E);
      if (j.starter !== 0 || j.n !== 3) return `残りが0にそろっていない・ほかを減らした ${JSON.stringify(j)}`;
      const c = await E.act("Bearer a", {type: "errand.collect"});
      if (!c.body.ok) return `用事が終わっていない ${why(c)}`;
      /* 2度目（別の端末から）は何も変えない */
      const k2 = await E.act("Bearer a", {type: "tutorial.end"});
      const j2 = await jw(E);
      return (k2.body.ok && j2.n === 3 && j2.starter === 0) ||
        `2度目で動いた ${why(k2)} ${JSON.stringify(j2)}`;
    },
  },
  {
    name: "18 運営のジュエルは、切り替えのあとも付けられて Ver.4 の残りに見える。あやとだけ・同じ番号は1回・止めているあいだは付けない",
    run: async (E) => {
      const SW = "gameConfig/switch";
      const mode = (m) => E.poke(SW, (v) => {
        v.mode = m;
      });
      /* 切り替えの前に付けた分（同じ台帳に残っていること） */
      const g0 = await E.grant(UID.a, 3, {op: "op-v4-before", source: "operator"});
      if (!g0.body?.ok) return `切り替えの前に付けられない ${why(g0)}`;
      mode("v4");
      const left4 = async () => {
        const r = await E.call("GET", "/game/v4/me", "Bearer a");
        return r.status === 200 ? r.body.me?.boost?.jewels?.n : why(r);
      };
      const n0 = await left4();
      if (n0 !== 3) return `Ver.4 の口に、前の分が見えない（見本） ${n0}`;
      const at = E.mark();
      const no = await E.grant(UID.a, 5, {tok: "Bearer a"});
      const anon = await E.call("POST", "/game/jewels", undefined,
        {op: "op-v4-anon", uid: UID.a, n: 5, source: "operator"});
      if (no.status !== 403 || anon.status !== 403 || E.wrote(at) !== 0) {
        return `あやとでない人が付けた ${why(no)} / ${why(anon)}`;
      }
      const g1 = await E.grant(UID.a, 5, {op: "op-v4-grant", source: "operator"});
      const g2 = await E.grant(UID.a, 5, {op: "op-v4-grant", source: "operator"});
      if (g1.body.granted !== 5 || g2.body.granted !== 0 || g2.body.already !== true) {
        return `${why(g1)} / ${why(g2)}`;
      }
      const n1 = await left4();
      if (n1 !== 8) return `付けた分が Ver.4 の口に見えない ${n1}`;
      /* 付けても、Ver.4 の書類の形はそのまま（版と、くらしの中身が変わらない） */
      if (E.doc(E.pid(UID.a))?.v !== 4) return `書類の版が変わった ${E.doc(E.pid(UID.a))?.v}`;
      for (const m of ["stop", "check"]) {
        mode(m);
        const w = E.mark();
        const r = await E.grant(UID.a, 5);
        if (r.status !== 503 || r.body.why !== "maintenance" || E.wrote(w) !== 0) {
          return `${m} で付いた ${why(r)}`;
        }
      }
      return true;
    },
  },
];

const breaks = {
  v4closed: {
    why: "切り替えのあとは、運営のジュエルを断る（前の形。補てんの道が無い）",
    patches: {"game/http": [["!(grant && gate === \"v4\")", "true"]]},
    red: [checks[17].name],
  },
  v4tx: {
    why: "口は通すが、付ける取引が切り替えのあとを断る",
    patches: {"game/store": [["=== \"paused\")\n        throw new GamePaused();", "!== \"v3\")\n        throw new GamePaused();"]]},
    red: [checks[17].name],
  },
  tutorialend: {
    why: "案内の最後の段で、はじめのジュエルの残りを0にそろえない",
    patches: {"game/reducer": [[
      /* 統合の第8周（fb189f2）で行の長さをそろえたとき、そろえる更新を `updates` に分けた。外すのは送る1行 */
      "effects.push({ kind: \"jewels\", updates });",
      "void 0;",
    ]]},
    red: [checks[16].name],
  },
  onair: {
    why: "配信しているか・鳴らす道かを見ずに付ける",
    patches: {"tip": [[
      "const jewels = allowed && o.notify && await onAirNow();",
      "const jewels = allowed;",
    ]]},
    red: [checks[15].name],
  },
  expiry: {
    why: "期限の過ぎたジュエルも使える（窓の問いと、読んだあとの選り分けの両方を外す）",
    patches: {"game/ledger": [
      [".filter((g) => !g.revoked && g.left > 0 && g.expiresAt > now)",
        ".filter((g) => !g.revoked && g.left > 0)"],
      [".where(\"expiresAt\", \">\", now)", ".where(\"expiresAt\", \">\", 0)"],
    ]},
    /* 15 も赤くなる: はじめのジュエルも同じ期限で消える */
    red: [checks[0].name, checks[11].name, checks[14].name],
  },
  nearest: {
    why: "消える日の遠いものから使う",
    patches: {"game/ledger": [[".sort((a, b) => a.expiresAt - b.expiresAt ||",
      ".sort((a, b) => b.expiresAt - a.expiresAt ||"]]},
    /* 13 も赤くなる: 窓の中でも、使う順は読んだあとの並べ替えが決める */
    red: [checks[1].name, checks[12].name],
  },
  revoke: {
    why: "取り消しで、使ったぶんを負い目にしない",
    patches: {"game/ledger": [[
      "const used = Math.max(0, grant.n - Math.max(0, grant.left));",
      "const used = 0;",
    ]]},
    /* 11 も赤くなる: 一部の返金のあとに全額を返すと、残した1つぶんが負い目になる */
    red: [checks[2].name, checks[10].name],
  },
  debt: {
    why: "負い目があっても使える",
    patches: {"game/reducer": [["if (next.jewelDebt > 0)", "if (false)"]]},
    red: [checks[3].name],
  },
  tipcap: {
    why: "投げ銭1回に、前の上限（50）を付け直す",
    patches: {"game/rules.gen": [[
      "return Math.floor(amountJpy / 100);",
      "return Math.min(Math.floor(amountJpy / 100), 50);",
    ]]},
    red: [checks[4].name],
  },
  jewelflag: {
    why: "止め（GAME_JEWEL_TIPS）を見ずに、本番の支払いにはいつも付ける",
    patches: {"tip": [[
      "const allowed = livemode && process.env.GAME_JEWEL_TIPS === \"1\";",
      "const allowed = livemode;",
    ]]},
    red: [checks[4].name],
  },
  starterdays: {
    why: "はじめのジュエルの期限を、ほかのジュエルより長くする",
    patches: {"game/store": [[
      "days: rules_gen_1.SKIP.jewelDays,\n    }, life.jewelDebt);",
      "days: 100000,\n    }, life.jewelDebt);",
    ]]},
    red: [checks[14].name],
  },
  livetips: {
    why: "テストの支払いにもジュエルを付ける",
    patches: {"tip": [[
      "const allowed = livemode && process.env.GAME_JEWEL_TIPS === \"1\";",
      "const allowed = process.env.GAME_JEWEL_TIPS === \"1\";",
    ]]},
    red: [checks[4].name],
  },
  once: {
    why: "使った券を消さない",
    patches: {"game/reducer": [["next.adTicket = null;", ""]]},
    red: [checks[5].name],
  },
  ttl: {
    why: "券の期限を見ない",
    patches: {"game/reducer": [["|| t.exp <= now)", ")"]]},
    red: [checks[5].name],
  },
  cap: {
    why: "広告の1日の上限を見ない",
    patches: {"game/reducer": [["if (usedToday >= rules_gen_1.SKIP.adPerDay)", "if (false)"]]},
    red: [checks[6].name],
  },
  adsoff: {
    why: "広告の止めを見ない",
    patches: {"game/http": [["return process.env.GAME_ADS_MOCK === \"1\";", "return true;"]]},
    red: [checks[7].name],
  },
  opgate: {
    why: "誰でもジュエルを付けられる",
    patches: {"game/http": [["if (!owner) {", "if (false) {"]]},
    red: [checks[8].name, checks[17].name],
  },
  adage: {
    why: "出してすぐの広告の券でも進める",
    patches: {"game/reducer": [["if (now - t.at < rules_gen_1.SKIP.adMinMs)", "if (false)"]]},
    red: [checks[9].name],
  },
  partial: {
    why: "一部の返金ではジュエルを減らさない",
    patches: {"tip": [[
      "await cutTipJewels(idOf(c.payment_intent), c.amount - c.amount_refunded);",
      "void 0;",
    ]]},
    red: [checks[10].name],
  },
  partialdebt: {
    why: "一部の返金で、使いすぎたぶんを負い目にしない",
    patches: {"game/ledger": [[
      "Math.max(0, debt) + cut - fromLeft", "Math.max(0, debt)",
    ]]},
    red: [checks[10].name],
  },
  window: {
    why: "窓の問いで期限の過ぎたものを外さない（前の形）",
    patches: {"game/ledger": [[".where(\"expiresAt\", \">\", now)", ".where(\"expiresAt\", \">\", 0)"]]},
    red: [checks[11].name],
  },
  order: {
    why: "窓を消える日の順に切らない（前の形）",
    patches: {"game/ledger": [[".orderBy(\"expiresAt\", \"asc\")", ""]]},
    red: [checks[12].name],
  },
  closed: {
    why: "取引が閉じたと答えられたら、やり直さずに投げる（SDK のまま）",
    patches: {"game/store": [["if (!closedTx(e))", "if (true)"]]},
    red: [checks[13].name],
  },
};

await runAll({
  title: "島のくらしのジュエルと広告",
  checks,
  breaks,
  envOf,
  mustPass: 7,
});
