/**
 * **島のくらし（ゲーム）の市場が、決まりどおりに売り買いするか（#1633）。**
 *
 *     node functions/selftest/game_market_selftest.mjs
 *     BREAK=race node functions/selftest/game_market_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 決まりは `docs/island-game.md` 6章（G-40〜G-45）と G-94。本物の
 * `lib/game/http.js` → `store.js` → `market.js` を、偽の Firestore
 * （`game_harness.mjs`。取引は、読んだものをほかが書き換えていたらやり直す。
 * 読むたびに順番を譲るので、同時に投げた2本は本当に途中で交わる）で叩く。
 *
 * 1. 最後の1個を2人が同時に買うと、売れるのは1回だけ（ぶつかった片方はやり直して sold-out）
 * 2. 取り下げと買いがぶつかっても、品は増えも減りもしない
 * 3. コインが足りなければ `coins`。出品にもくらしにも何も書かない
 * 4. 自分の出品は買えない（G-41）
 * 5. 同時に出せるのは `MARKET.maxListings` まで（G-42）
 * 6. 売り上げは出品に貯まり、手数料を引いて出した人が受け取る。買う人の取引は
 *    出した人のくらしを書かない（G-44・G-94）。期限が過ぎたら残りが戻る
 * 7. 売り台は段ごとの残りだけ。名前は出さない。期限の過ぎたものは出さない
 * 8. 市場の形の違う要求は 400、何も書かない（G-95）
 * 9. いちばん安く、いちばん早く出されたものから売る（G-43）
 * 10. 期限の過ぎた出品が買いの窓（`BUY_SCAN`）を埋めていても、その先の売り中が買える
 *     （#1633 の見直し 1。見直しの再現そのまま）
 * 11. 買えなかった回も、見かけた期限切れは下げる。出した人はあとで受け取れる
 * 12. 受け取っていない出品が `MARKET.maxUnclaimed` なら出せない。くらしの一覧から欠けない
 * 13. 売り台は温かいインスタンスで `BOARD_CACHE_MS` 持つ（CDN を通らない叩きかたでも読まない）
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写しで回し直して、**狙った確かめだけが**赤くなるかを見る。
 * 1と2の対照は「取引の外で読む」細工で、本当にぶつかり負けを見ているかを確かめる。
 */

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

const T0 = Date.UTC(2026, 11, 8, 3, 0, 0);
const BREAD = "d:hottarakashi-bread";
const FLOUR = "m:flour";

process.env.GAME_OPEN = "1";
delete process.env.GAME_ADS_MOCK;

const R = load("game/rules.gen", {holder: {}});
if (!R.MARKET?.lots?.length) blind("rules.gen が読めない");
const P = R.priceSteps(BREAD);

/**
 * 読み込み直して、まっさらの島を1つ作る。
 * @param {object} patches 細工
 * @return {object} 叩く道具一式
 */
function envOf(patches) {
  const holder = {};
  const fdb = makeDb();
  holder.db = fdb.db;
  const http = load("game/http", {holder, patches});
  const clock = {t: T0};
  const {call, quota} = caller(http, clock);
  let n = 0;
  const op = () => `op-${String(++n).padStart(6, "0")}`;
  const mk = (tok, body) => call("POST", "/game/market", tok, {op: op(), ...body});
  const me = (tok) => call("GET", "/game/me", tok);
  const pid = (uid) => `gamePlayers/${R.GAME_ISLAND}_${uid}`;
  const doc = (p) => fdb.docs.get(p)?.v;
  const poke = (p, f) => {
    const d = fdb.docs.get(p) ?? {v: {}, ver: 0};
    f(d.v);
    fdb.docs.set(p, {v: d.v, ver: d.ver + 1000});
  };
  /* はじめて、袋とコインを置く */
  const ready = async (tok, uid, bag, coins) => {
    await me(tok);
    poke(pid(uid), (v) => {
      v.bag = bag;
      v.coins = coins;
    });
  };
  const listingDocs = () => [...fdb.docs].filter(([p]) => p.startsWith("gameListings/"))
    .map(([p, d]) => ({id: p.split("/")[1], ...d.v}));
  const mark = () => fdb.stats.writes.length;
  const wrote = (from) => fdb.stats.writes.slice(from)
    .filter((p) => /^game(Players|Island|Listings)\//.test(p));
  return {fdb, clock, call, quota, op, mk, me, pid, doc, poke, ready, listingDocs, mark, wrote};
}

const why = (r) => `${r.status} ${JSON.stringify(r.body).slice(0, 220)}`;
/**
 * 出品を直に置く（窓や上限の確かめの材料）。id は32桁の16進。
 * @param {object} E 道具一式
 * @param {number} i 何件目か（id になる）
 * @param {object} v 変えるところ
 */
const putListing = (E, i, v) => E.poke(`gameListings/${i.toString(16).padStart(32, "0")}`,
  (d) => Object.assign(d, {
    island: R.GAME_ISLAND, seller: `uidZZZZZZ${i}`, key: FLOUR, price: R.priceSteps(FLOUR)[0],
    step: 0, qty: 1, left: 1, sold: 0, proceeds: 0, createdAt: T0 - 96 * 3600e3,
    expiresAt: T0 - 24 * 3600e3, status: "open", live: true, updatedAt: T0 - 96 * 3600e3, ...v,
  }));
const bagOf = (E, uid, key) => E.doc(E.pid(uid))?.bag?.[key] ?? 0;
const coinsOf = (E, uid) => E.doc(E.pid(uid))?.coins;

const checks = [
  {
    name: "1 最後の1個を2人が同時に買うと、売れるのは1回だけ",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[BREAD]: 1}, 0);
      const l = await E.mk("Bearer a", {type: "list", key: BREAD, lot: 1, step: 2});
      if (!l.body.ok) return `出せない ${why(l)}`;
      await E.ready("Bearer b", UID.b, {}, 1000);
      await E.ready("Bearer c", UID.c, {}, 1000);
      const r0 = E.fdb.stats.retries;
      const [rb, rc] = await Promise.all([
        E.mk("Bearer b", {type: "buy", key: BREAD, qty: 1, maxStep: 4}),
        E.mk("Bearer c", {type: "buy", key: BREAD, qty: 1, maxStep: 4}),
      ]);
      const oks = [rb, rc].filter((r) => r.body.ok);
      const sold = [rb, rc].filter((r) => r.body.why === "sold-out");
      if (oks.length !== 1 || sold.length !== 1) return `${why(rb)} / ${why(rc)}`;
      if (E.fdb.stats.retries === r0) return "ぶつからなかった（確かめになっていない）";
      const [x] = E.listingDocs();
      if (x.left !== 0 || x.sold !== 1 || x.status !== "done") return `出品 ${JSON.stringify(x)}`;
      if (x.proceeds !== P[2] - R.marketFee(P[2])) return `売り上げ ${x.proceeds}`;
      const got = bagOf(E, UID.b, BREAD) + bagOf(E, UID.c, BREAD);
      const spent = 2000 - coinsOf(E, UID.b) - coinsOf(E, UID.c);
      return (got === 1 && spent === P[2]) || `品 ${got}・払った ${spent}`;
    },
  },
  {
    name: "2 取り下げと買いがぶつかっても、品は増えも減りもしない",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[BREAD]: 1}, 0);
      await E.mk("Bearer a", {type: "list", key: BREAD, lot: 1, step: 0});
      const id = E.listingDocs()[0]?.id;
      await E.ready("Bearer b", UID.b, {}, 1000);
      const r0 = E.fdb.stats.retries;
      /* 買いを先に投げる。買いが先に書き終わり、取り下げは読み直しになる */
      const [rb, rc] = await Promise.all([
        E.mk("Bearer b", {type: "buy", key: BREAD, qty: 1, maxStep: 4}),
        E.mk("Bearer a", {type: "cancel", id}),
      ]);
      const oks = [rc, rb].filter((r) => r.body.ok).length;
      if (E.fdb.stats.retries === r0) return "ぶつからなかった（確かめになっていない）";
      const [x] = E.listingDocs();
      const total = bagOf(E, UID.a, BREAD) + bagOf(E, UID.b, BREAD) + x.left;
      if (total !== 1) return `品が ${total} 個になった（取り下げ ${why(rc)} / 買い ${why(rb)}）`;
      return oks === 1 || `両方とも通った・両方とも断られた ${why(rc)} / ${why(rb)}`;
    },
  },
  {
    name: "3 コインが足りなければ coins。出品にもくらしにも何も書かない",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[BREAD]: 3}, 0);
      await E.mk("Bearer a", {type: "list", key: BREAD, lot: 3, step: 0});
      await E.ready("Bearer b", UID.b, {}, P[0] * 2);
      const w0 = E.mark();
      const r = await E.mk("Bearer b", {type: "buy", key: BREAD, qty: 3, maxStep: 0});
      if (r.body.ok || r.body.why !== "coins") return why(r);
      if (E.wrote(w0).length) return `${E.wrote(w0).join(" ")} を書いた`;
      const [x] = E.listingDocs();
      return (x.left === 3 && coinsOf(E, UID.b) === P[0] * 2) || JSON.stringify(x);
    },
  },
  {
    name: "4 自分の出品は買えない（G-41）",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[BREAD]: 1}, 1000);
      await E.mk("Bearer a", {type: "list", key: BREAD, lot: 1, step: 0});
      const own = await E.mk("Bearer a", {type: "buy", key: BREAD, qty: 1, maxStep: 4});
      if (own.body.ok || own.body.why !== "sold-out") return `自分のが買えた ${why(own)}`;
      /* いちばん安いのが自分のでも、飛ばして次のを買う */
      await E.ready("Bearer c", UID.c, {[BREAD]: 1}, 0);
      await E.mk("Bearer c", {type: "list", key: BREAD, lot: 1, step: 3});
      const r = await E.mk("Bearer a", {type: "buy", key: BREAD, qty: 1, maxStep: 4});
      if (!r.body.ok || r.body.got?.spent !== P[3]) return `よその人のを買えない ${why(r)}`;
      const mine = E.listingDocs().find((x) => x.seller === UID.a);
      return mine.left === 1 || `自分の出品が減った ${JSON.stringify(mine)}`;
    },
  },
  {
    name: "5 同時に出せるのは MARKET.maxListings まで",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[FLOUR]: 20}, 0);
      for (let i = 0; i < R.MARKET.maxListings; i++) {
        const r = await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0});
        if (!r.body.ok) return `${i + 1} 本目 ${why(r)}`;
      }
      const w0 = E.mark();
      const over = await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0});
      if (over.body.ok || over.body.why !== "listing-limit") return why(over);
      if (E.wrote(w0).length) return `${E.wrote(w0).join(" ")} を書いた`;
      const id = E.listingDocs()[0].id;
      const c = await E.mk("Bearer a", {type: "cancel", id});
      if (!c.body.ok) return `取り下げられない ${why(c)}`;
      const again = await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0});
      if (!again.body.ok) return `取り下げたのに出せない ${why(again)}`;
      return bagOf(E, UID.a, FLOUR) === 20 - R.MARKET.maxListings || `袋 ${bagOf(E, UID.a, FLOUR)}`;
    },
  },
  {
    name: "6 売り上げは出品に貯まり、手数料を引いて受け取る。期限が過ぎたら残りが戻る",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[BREAD]: 3}, 0);
      await E.mk("Bearer a", {type: "list", key: BREAD, lot: 3, step: 2});
      await E.ready("Bearer b", UID.b, {}, 1000);
      const w0 = E.mark();
      const r = await E.mk("Bearer b", {type: "buy", key: BREAD, qty: 2, maxStep: 2});
      if (!r.body.ok || r.body.got?.bought !== 2) return why(r);
      if (E.wrote(w0).includes(E.pid(UID.a))) return "買う人の取引が、出した人のくらしを書いた（G-94）";
      const gross = 2 * P[2];
      const net = gross - R.marketFee(gross);
      const m1 = await E.me("Bearer a");
      if (m1.body.listings[0]?.proceeds !== net || "seller" in m1.body.listings[0]) {
        return `出品の売り上げ ${why(m1)}`;
      }
      const c1 = await E.mk("Bearer a", {type: "claim"});
      if (!c1.body.ok || c1.body.got?.coins !== net || c1.body.me.coins !== net) return `受け取り ${why(c1)}`;
      if (1000 - coinsOf(E, UID.b) - net !== R.marketFee(gross)) return "手数料のぶん以外でコインが消えた・湧いた";
      E.clock.t += R.MARKET.hours * 3600_000 + 1;
      const c2 = await E.mk("Bearer a", {type: "claim"});
      if (!c2.body.ok || c2.body.me.bag[BREAD] !== 1) return `売れ残りが戻らない ${why(c2)}`;
      const [x] = E.listingDocs();
      if (x.left !== 0 || x.live !== false || x.status !== "done") return `出品 ${JSON.stringify(x)}`;
      const c3 = await E.mk("Bearer a", {type: "claim"});
      return c3.body.why === "gone" || `2度受け取れた ${why(c3)}`;
    },
  },
  {
    name: "7 売り台は段ごとの残りだけ。名前は出さない。期限の過ぎたものは出さない",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[BREAD]: 3, [FLOUR]: 1}, 0);
      await E.ready("Bearer c", UID.c, {[BREAD]: 1}, 0);
      await E.mk("Bearer a", {type: "list", key: BREAD, lot: 3, step: 2});
      await E.mk("Bearer c", {type: "list", key: BREAD, lot: 1, step: 2});
      await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0});
      const b = await E.call("GET", "/game/market");
      const want = {
        [BREAD]: [{step: 2, price: P[2], qty: 4}],
        [FLOUR]: [{step: 0, price: R.priceSteps(FLOUR)[0], qty: 1}],
      };
      if (JSON.stringify(b.body.board) !== JSON.stringify(want)) return why(b);
      const text = JSON.stringify(b.body);
      if (text.includes(UID.a) || text.includes(UID.c) || text.includes("seller")) return "名前が出た";
      if (!String(b.headers["Cache-Control"]).includes("s-maxage=30")) return `CDN ${JSON.stringify(b.headers)}`;
      E.clock.t += R.MARKET.hours * 3600_000;
      const late = await E.call("GET", "/game/market");
      return JSON.stringify(late.body.board) === "{}" || `期限の過ぎたものが出た ${why(late)}`;
    },
  },
  {
    name: "8 市場の形の違う要求は 400、何も書かない",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[FLOUR]: 20}, 1000);
      const q0 = E.quota.get(`game-market_${UID.a}`) ?? 0;
      const w0 = E.mark();
      const op = "op-bad-0001";
      for (const b of [
        {op, type: "list", key: FLOUR, lot: 2, step: 0},
        {op, type: "list", key: FLOUR, lot: 1, step: R.MARKET.steps.length},
        {op, type: "list", key: "m:gold", lot: 1, step: 0},
        {op, type: "buy", key: FLOUR, qty: R.MARKET.maxBuy + 1, maxStep: 0},
        {op, type: "buy", key: FLOUR, qty: 0, maxStep: 0},
        {op, type: "cancel", id: "abc"},
        {op, type: "sell"},
      ]) {
        const r = await E.call("POST", "/game/market", "Bearer a", b);
        if (r.status !== 400 || r.body.why !== "bad-request") return `${JSON.stringify(b)} → ${why(r)}`;
      }
      if (E.wrote(w0).length) return `${E.wrote(w0).join(" ")} を書いた`;
      const q1 = E.quota.get(`game-market_${UID.a}`) ?? 0;
      /* 余計な欄（言い値の値段）は捨てる。段の値段で出る */
      const ok = await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0, price: 1});
      const [x] = E.listingDocs();
      if (!ok.body.ok || x.price !== R.priceSteps(FLOUR)[0]) return `言い値が通った ${JSON.stringify(x)}`;
      return q1 === q0 || `枠を ${q1 - q0} 使った`;
    },
  },
  {
    name: "9 いちばん安く、いちばん早く出されたものから売る（G-43）",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[BREAD]: 2}, 0);
      await E.ready("Bearer c", UID.c, {[BREAD]: 1}, 0);
      await E.mk("Bearer a", {type: "list", key: BREAD, lot: 1, step: 3});
      E.clock.t += 1000;
      await E.mk("Bearer c", {type: "list", key: BREAD, lot: 1, step: 1});
      E.clock.t += 1000;
      await E.mk("Bearer a", {type: "list", key: BREAD, lot: 1, step: 1});
      await E.ready("Bearer b", UID.b, {}, 1000);
      const r = await E.mk("Bearer b", {type: "buy", key: BREAD, qty: 2, maxStep: 4});
      if (!r.body.ok || r.body.got?.spent !== 2 * P[1]) return why(r);
      const left = E.listingDocs().sort((x, y) => x.createdAt - y.createdAt).map((x) => x.left);
      return JSON.stringify(left) === "[1,0,0]" || `残り ${JSON.stringify(left)}`;
    },
  },
  {
    name: "10 期限の過ぎた出品が買いの窓を埋めていても、その先の売り中が買える",
    run: async (E) => {
      /* 受け取りに来ない40人の売れ残り（4日前に出し、1日前に期限切れ） */
      for (let i = 0; i < 40; i++) putListing(E, i);
      await E.ready("Bearer a", UID.a, {[FLOUR]: 5}, 0);
      const l = await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0});
      if (!l.body.ok) return `出せない ${why(l)}`;
      await E.ready("Bearer b", UID.b, {}, 1000);
      const b = await E.mk("Bearer b", {type: "buy", key: FLOUR, qty: 1, maxStep: 4});
      if (!b.body.ok || b.body.got?.bought !== 1) return `嘘の sold-out ${why(b)}`;
      const open = E.listingDocs().filter((x) => x.status === "open" && x.expiresAt <= T0);
      return open.length === 0 || `期限切れが売り中のまま ${open.length} 件`;
    },
  },
  {
    name: "11 買えなかった回も、見かけた期限切れは下げる。出した人はあとで受け取れる",
    run: async (E) => {
      for (let i = 0; i < 39; i++) putListing(E, i);
      await E.ready("Bearer c", UID.c, {}, 0);
      putListing(E, 39, {seller: UID.c});
      await E.ready("Bearer b", UID.b, {}, 1000);
      const b = await E.mk("Bearer b", {type: "buy", key: FLOUR, qty: 1, maxStep: 4});
      if (b.body.why !== "sold-out") return `売るものが無いのに ${why(b)}`;
      const docs = E.listingDocs();
      if (docs.some((x) => x.status !== "done")) return "期限切れが売り中のまま";
      if (coinsOf(E, UID.b) !== 1000 || bagOf(E, UID.b, FLOUR) !== 0) return "買えなかったのに買う人が動いた";
      const c = await E.mk("Bearer c", {type: "claim"});
      return (c.body.ok && c.body.me.bag[FLOUR] === 1) || `下げた売れ残りが戻らない ${why(c)}`;
    },
  },
  {
    name: "12 受け取っていない出品が MARKET.maxUnclaimed なら出せない。くらしの一覧から欠けない",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[FLOUR]: 5}, 0);
      /* 売り切れて、売り上げを受け取っていないもの */
      for (let i = 0; i < R.MARKET.maxUnclaimed; i++) {
        putListing(E, i, {seller: UID.a, status: "done", left: 0, sold: 1, proceeds: 10,
          expiresAt: T0 + 3600e3, createdAt: T0 - i});
      }
      const m = await E.me("Bearer a");
      if (m.body.listings?.length !== R.MARKET.maxUnclaimed) {
        return `一覧が ${m.body.listings?.length} 件（${R.MARKET.maxUnclaimed} 件あるはず）`;
      }
      const l1 = await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0});
      if (l1.body.why !== "listing-limit" || bagOf(E, UID.a, FLOUR) !== 5) return `上限で出せた ${why(l1)}`;
      const c = await E.mk("Bearer a", {type: "claim"});
      if (!c.body.ok || c.body.got?.coins !== 10 * R.MARKET.maxUnclaimed) return `受け取れない ${why(c)}`;
      const l2 = await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0});
      return l2.body.ok || `受け取ったのに出せない ${why(l2)}`;
    },
  },
  {
    name: "13 売り台は温かいインスタンスで BOARD_CACHE_MS 持つ",
    run: async (E) => {
      await E.ready("Bearer a", UID.a, {[FLOUR]: 5}, 0);
      await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 0});
      const r0 = E.fdb.stats.reads;
      const b1 = await E.call("GET", "/game/market");
      if (E.fdb.stats.reads === r0) return "1回目に読まなかった（確かめになっていない）";
      await E.mk("Bearer a", {type: "list", key: FLOUR, lot: 1, step: 1});
      E.clock.t += 29_000;
      const r1 = E.fdb.stats.reads;
      const b2 = await E.call("GET", "/game/market");
      if (E.fdb.stats.reads !== r1) return `30秒のうちに読み直した（${E.fdb.stats.reads - r1} 件）`;
      if (JSON.stringify(b2.body) !== JSON.stringify(b1.body)) return "控えと違う答え";
      E.clock.t += 2_000;
      const b3 = await E.call("GET", "/game/market");
      return (b3.body.board[FLOUR]?.length === 2) || `30秒たっても古いまま ${why(b3)}`;
    },
  },
];

const breaks = {
  race: {
    why: "買いの候補を取引の外で読む",
    patches: {"game/store": [["tx.get(listings()", "(async (q) => q.get())(listings()"]]},
    red: [checks[0].name],
  },
  cancel: {
    why: "取り下げる出品を取引の外で読む",
    patches: {"game/store": [["lRef ? tx.get(lRef)", "lRef ? lRef.get()"]]},
    red: [checks[1].name],
  },
  coins: {
    why: "買う人の残高を見ない",
    patches: {"game/store": [["if (next.coins < f.spent)", "if (false)"]]},
    red: [checks[2].name],
  },
  own: {
    why: "自分の出品を飛ばさない",
    patches: {"game/market": [["&& d.seller !== uid)", ")"]]},
    red: [checks[3].name],
  },
  limit: {
    why: "同時に出せる数を見ない",
    patches: {"game/store": [["if (openNow >= rules_gen_1.MARKET.maxListings)", "if (false)"]]},
    red: [checks[4].name],
  },
  expire: {
    why: "期限が過ぎても残りを戻さない",
    patches: {"game/store": [["const back = expired || l.status !== \"open\" ? l.left : 0;",
      "const back = 0;"]]},
    /* 11 も赤くなる: 下げた売れ残りを、出した人が受け取りに来る */
    red: [checks[5].name, checks[10].name],
  },
  board: {
    why: "期限の過ぎた出品も売り台に数える",
    patches: {"game/market": [[
      "return d.status === \"open\" && d.expiresAt > now && d.left > 0;",
      "return d.status === \"open\" && d.left > 0;",
    ]]},
    /* 11 も赤くなる: 同じ見分けで、期限の過ぎた出品を売らない */
    red: [checks[6].name, checks[10].name],
  },
  lots: {
    why: "決まった口数の外の個数を通す",
    patches: {"game/market": [["!rules_gen_1.MARKET.lots.includes(lot)", "false"]]},
    red: [checks[7].name],
  },
  retry: {
    why: "期限切れを下げて買えなかった回を、やり直さない",
    patches: {"game/store": [[
      "if (!first.out.ok && first.out.why === \"sold-out\" && first.swept > 0) {",
      "if (false) {",
    ]]},
    red: [checks[9].name],
  },
  sweep: {
    why: "期限切れを見かけても下げない",
    patches: {"game/store": [["if (l.status === \"open\" && l.expiresAt <= now) {", "if (false) {"]]},
    red: [checks[9].name, checks[10].name],
  },
  sweeplive: {
    why: "下げた期限切れを、出した人が受け取れないようにする",
    patches: {"game/store": [["{ status: \"done\", updatedAt: now }",
      "{ status: \"done\", live: false, updatedAt: now }"]]},
    red: [checks[10].name],
  },
  unclaimed: {
    why: "受け取っていない出品の数を見ない",
    patches: {"game/store": [["if (mine.length >= rules_gen_1.MARKET.maxUnclaimed)", "if (false)"]]},
    red: [checks[11].name],
  },
  boardcache: {
    why: "売り台をインスタンスで持たない",
    patches: {"game/store": [[
      "if (boardCache && Math.abs(now - boardCache.at) < exports.BOARD_CACHE_MS) {",
      "if (false) {",
    ]]},
    red: [checks[12].name],
  },
  order: {
    why: "高いものから売る",
    patches: {"game/market": [[".sort((a, b) => a.price - b.price ||",
      ".sort((a, b) => b.price - a.price ||"]]},
    red: [checks[8].name],
  },
};

await runAll({
  title: "島のくらしの市場",
  checks,
  breaks,
  envOf,
  mustPass: 7,
});
