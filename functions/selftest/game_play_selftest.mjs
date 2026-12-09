/**
 * **島のくらし（ゲーム）の口が、遊びの決まりどおりに動くか（#1633）。**
 *
 *     node functions/selftest/game_play_selftest.mjs
 *     BREAK=dedupe node functions/selftest/game_play_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 決まりは `docs/island-game.md`（G-20〜G-27・G-30〜G-33・G-90〜G-96）。
 * 本物の `lib/game/http.js` → `store.js` → `reducer.js` を、偽の Firestore
 * （`game_harness.mjs`。取引はぶつかるとやり直す）で叩く。時計は口に渡す。
 *
 * 1. はじめての人に `STARTER` と最初のレシピと、はじめのジュエル（`SKIP.starterJewels`）。2度目は配らない
 * 2. 同じ操作の番号の2度目は、前の結果を返して何も書かない（G-92）
 * 3. できる前に受け取ると `not-done`、何も書かない
 * 4. レシピが無ければ `no-recipe`
 * 5. 開いていないかまどは `stove-closed`。島が数えて開いたら使える（G-31）
 * 6. 山札の種は、どの答えにも出ない（G-21）
 * 7. 持ち帰りはサーバーが決める。山札を順にめくり、送った値は使わない（G-90）
 * 8. 形の違う要求は 400 `bad-request`、1日の枠も使わず何も書かない（G-95）
 * 9. 出す前の関所（`GAME_OPEN`）。あやとと試しの人だけ。誰でも読む2本は開いたまま
 * 10. 島の開きは1分に1回まとめ、一度開いたものは閉じない（G-33・G-93）
 * 11. 案内の時短は、はじめのジュエルで行う。前の出どころ `tutorial` は形の違う要求（400）。
 *     案内の印（`Me.tutorial`）は、その用事を一度受け取ると消える（G-50・G-86。0051 決定5）
 * 12. 持たせられるのは、一度自分で作った料理だけ（G-27）
 * 13. レシピ屋は、並びで1つ前の料理を星 `RECIPE_STARS_TO_UNLOCK` まで作るまで `locked`。
 *     値段は `recipePrice`。足りなければ `coins`（G-24。決定の記録 0054）
 * 14. 持たせたら、本人のキャラクターへ写す道を1回だけ呼ぶ（決定の記録 0057）
 * 15. 描いたキャラクターの無い人の `wear` は `no-character`（何も書かない・写さない）。
 *     持っている人は通る。引き当ては本物の `wardrobe.ts`（G-28。0051 決定2）
 * 16. はじめのジュエルは、同時に2通の「はじめて」が来ても1件だけ（くらしも1回だけ作る）
 * 17. くらしの書類だけを作り直しても、はじめのジュエルは配り直さない
 * 18. 建物は島に置かれてからの数で建つ（届けた料理の皿数・おつかいの長さごとの回数。長い冒険は短い条件も埋める）。
 *     はじめて見たまとめで、条件の鍵ごとの「置かれたときの数」（`base`）と直近7日に遊んだ人数（`people`）を控え、
 *     条件の数は人数の係数を掛けたもの。置いた日には建たない。控えは一度書いたら変えない。
 *     かまどは、どの料理でも島の累計のまま（G-33・G-35。決定の記録 0054）
 * 19. おつかいを受け取ると、島でその長さを1回だけ数える（出しただけでは数えない。建設クエストの条件）
 * 20. 建設クエストに料理を届ける（`deliver`）: 手元から消え、その予定地の数が増える。同じ番号の2度目は何もしない。
 *     足りなければ `no-material`、残りより多ければ残りの分だけ（続けて届けても、数え札を取引の中で読み直す）。
 *     置かれる前・届け終わった・建った予定地は `gone`（決定の記録 0054）
 * 21. 一度レシピ屋に並んだレシピは、あとで1つ前の料理が変わっても閉じない（くらしの控え `shelf`。0054）
 * 22. 住人の注文に納める（`order`）: 皿が減り、お礼が入る。同じ番号の2度目は何もしない。納めた注文・料理の違う番号は `gone`、
 *     皿が足りなければ `no-material`、1日 `ORDERS.perDay` 枚を超えると `limit`。板は朝4時で入れ替わる（決定の記録 0054・5-2）
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、
 * **狙った確かめだけが**赤くなるかを見る。
 */

import {
  CHANNELS,
  TOKENS,
  UID,
  blind,
  build,
  caller,
  fixedCrypto,
  load,
  makeDb,
  runAll,
} from "./game_harness.mjs";

build();

/** 時計の起点（日本時間 2026-12-08 12:00） */
const T0 = Date.UTC(2026, 11, 8, 3, 0, 0);
const MIN = 60_000;
const DAY = 86_400_000;
const BREAD = "hottarakashi-bread";
/**
 * 山札の種（口の乱数は `fixedCrypto` で決まった並びにする）。種を毎回引いていたころは、
 * 7 の小さいおつかいで、めずらしい品（決定の記録 0061。小で 0.5%）が出た回だけ落ちていた
 * （1回の実行で7を32回回すので、およそ4回に1回）。この種は、7 の1回目でめずらしい品が出て
 * 2回目は出ない（7 の答えの両方の形を通る）。めくった枚数を進めない対照（deck）の2回目も、
 * 正しい札と違う札になる
 */
const SEED = 904042528;
/** キャラクターの書類（偽の id）。`a` のチャンネルに1枚、`c` のチャンネルに2枚（決めない。C-4） */
const CHAR_A = "islandCharacter/selftestcharaaaaaaaaaaaa";
const CHAR_C1 = "islandCharacter/selftestcharcccccccccc01";
const CHAR_C2 = "islandCharacter/selftestcharcccccccccc02";
/* キャラクターの引き当て（本物の `wardrobe.js`）に当てる細工だけを、そちらの読み込みに渡す */
const WARD_SIDE = new Set(["wardrobe", "islandCharacter"]);
const pick = (patches, keep) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => WARD_SIDE.has(k) === keep));

process.env.GAME_OPEN = "1";
delete process.env.GAME_ADS_MOCK;
delete process.env.GAME_TESTERS;

const R = load("game/rules.gen", {holder: {}});
if (!R.STARTER || !R.GAME_RECIPES?.length) blind("rules.gen が読めない");

/**
 * 読み込み直して、まっさらの島を1つ作る。
 * @param {object} patches 細工
 * @return {object} 叩く道具一式
 */
function envOf(patches) {
  const holder = {};
  const fdb = makeDb();
  holder.db = fdb.db;
  const http = load("game/http", {holder, patches: pick(patches, false), stubs: {crypto: fixedCrypto(SEED)}});
  const W = load("wardrobe", {holder, patches: pick(patches, true)});
  const clock = {t: T0};
  const {call, quota, deps} = caller(http, clock);
  /* 描いたキャラクターを持つ人か: 本物の引き当て（`hasCharacter`）を、同じ偽の Firestore で */
  deps.hasCharacter = W.hasCharacter;
  /* 持たせた料理をキャラクターへ写す道（借りもの）。呼ばれた回を覚え、細工で投げさせる */
  const held = {calls: [], fail: false};
  deps.syncHeld = async (uid, channelId) => {
    held.calls.push([uid, channelId]);
    if (held.fail) throw new Error("写せない");
  };
  let n = 0;
  const op = () => `op-${String(++n).padStart(6, "0")}`;
  const act = (tok, body) => call("POST", "/game/act", tok, {op: op(), ...body});
  const me = (tok) => call("GET", "/game/me", tok);
  const pid = (uid) => `gamePlayers/${R.GAME_ISLAND}_${uid}`;
  const doc = (p) => fdb.docs.get(p)?.v;
  /* 書類を直に書き換える（試しの材料を置く）。版も進める */
  const poke = (p, f) => {
    const d = fdb.docs.get(p) ?? {v: {}, ver: 0};
    f(d.v);
    fdb.docs.set(p, {v: d.v, ver: d.ver + 1000});
  };
  poke(CHAR_A, (v) => Object.assign(v, {channelId: CHANNELS["Bearer a"]}));
  poke(CHAR_C1, (v) => Object.assign(v, {channelId: CHANNELS["Bearer c"]}));
  poke(CHAR_C2, (v) => Object.assign(v, {channelId: CHANNELS["Bearer c"]}));
  /* 遊びの入れ物への書き込みの数（1日の枠は偽物の外なので入らない） */
  const mark = () => fdb.stats.writes.length;
  const wrote = (from) => fdb.stats.writes.slice(from)
    .filter((p) => /^game(Players|Island|Listings)\//.test(p)).length;
  /* ちょうどその道への書き込みの数 */
  const wroteTo = (from, path) => fdb.stats.writes.slice(from).filter((p) => p === path).length;
  return {http, fdb, clock, call, quota, op, act, me, pid, doc, poke, mark, wrote, wroteTo, held};
}

const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const why = (r) => `${r.status} ${JSON.stringify(r.body).slice(0, 200)}`;

const checks = [
  {
    name: "1 はじめての人に STARTER と最初のレシピ。2度目は配らない",
    run: async (E) => {
      const r = await E.me("Bearer a");
      const b = r.body;
      if (r.status !== 200) return why(r);
      const starters = R.GAME_RECIPES.filter((x) => x.starter).map((x) => x.slug);
      if (b.coins !== R.STARTER.coins || !eq(b.bag, R.STARTER.bag)) return `配りもの ${why(r)}`;
      if (!eq(b.recipes, starters) || !eq(b.seen, starters)) return `レシピ ${why(r)}`;
      if (!eq(b.tutorial, {cook: true, errand: true})) return `はじめの1回 ${why(r)}`;
      if (!eq(b.stoves, {"stove-1": null})) return `かまど ${why(r)}`;
      /* はじめのジュエル。期限はほかのジュエルと同じく付いた日から `SKIP.jewelDays` 日 */
      if (!eq(b.jewels, {n: R.SKIP.starterJewels, nextExpiry: T0 + R.SKIP.jewelDays * DAY, debt: 0,
        starter: R.SKIP.starterJewels})) {
        return `はじめのジュエル ${why(r)}`;
      }
      const lot = E.doc(`${E.pid(UID.a)}/jewels/starter`);
      if (lot?.source !== "starter" || lot.n !== R.SKIP.starterJewels || lot.usable !== true) {
        return `台帳の1件 ${JSON.stringify(lot)}`;
      }
      const c = await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      if (!c.body.ok) return `焼けない ${why(c)}`;
      const r2 = await E.me("Bearer a");
      if (r2.body.bag["m:flour"] !== 2 || r2.body.coins !== R.STARTER.coins) {
        return `2度目に配り直した ${why(r2)}`;
      }
      return r2.body.jewels.n === R.SKIP.starterJewels || `ジュエルが変わった ${why(r2)}`;
    },
  },
  {
    name: "2 同じ操作の番号の2度目は、前の結果を返して何も書かない（G-92）",
    run: async (E) => {
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      E.clock.t += 21 * MIN;
      const op = E.op();
      const body = {op, type: "cook.collect", stove: "stove-1"};
      const r1 = await E.call("POST", "/game/act", "Bearer a", body);
      const w0 = E.mark();
      const r2 = await E.call("POST", "/game/act", "Bearer a", body);
      if (!r1.body.ok || !r2.body.ok) return `2度目が通らない ${why(r2)}`;
      if (!eq(r1.body.got, r2.body.got)) return `答えが違う ${why(r2)}`;
      if (E.wrote(w0)) return `2度目で ${E.wrote(w0)} 回書いた`;
      if (r2.body.me.bag[`d:${BREAD}`] !== 1 || r2.body.me.cooked[BREAD] !== 1) {
        return `皿が2枚 ${why(r2)}`;
      }
      const shards = [...E.fdb.docs].filter(([p]) => p.includes("/shards/"))
        .reduce((a, [, d]) => a + (d.v.cooks?.[BREAD] ?? 0), 0);
      if (shards !== 1) return `島で ${shards} 回数えた`;
      /* 2つの端末から同じ番号が同時に来ても、1回 */
      const rev = r2.body.me.rev;
      const twin = {op: E.op(), type: "errand.start", tier: "s"};
      const retries = E.fdb.stats.retries;
      const [a, b] = await Promise.all([
        E.call("POST", "/game/act", "Bearer a", twin),
        E.call("POST", "/game/act", "Bearer a", twin),
      ]);
      if (!a.body.ok || !b.body.ok) return `同時の2通 ${why(a)} / ${why(b)}`;
      if (E.fdb.stats.retries === retries) return "同時の2通がぶつからなかった（確かめになっていない）";
      /* 答えの `me` は取引のあとに読むので、遅いほうは2通とも済んだあとの姿 */
      const after = Math.max(a.body.me.rev, b.body.me.rev);
      if (after !== rev + 1) return `同時の2通で rev が ${after - rev} 進んだ`;
      return true;
    },
  },
  {
    name: "3 できる前に受け取ると not-done、何も書かない",
    run: async (E) => {
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "errand.start", tier: "s"});
      E.clock.t += 14 * MIN;
      const w0 = E.mark();
      const r = await E.act("Bearer a", {type: "errand.collect"});
      if (r.status !== 200 || r.body.ok || r.body.why !== "not-done") return why(r);
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      if (!r.body.me?.errand) return `おつかいが消えた ${why(r)}`;
      await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      E.clock.t += 5 * MIN;
      const c = await E.act("Bearer a", {type: "cook.collect", stove: "stove-1"});
      if (c.body.why !== "not-done") return `調理 ${why(c)}`;
      E.clock.t += 1 * MIN;
      const ok = await E.act("Bearer a", {type: "errand.collect"});
      return ok.body.ok === true || `終わったのに受け取れない ${why(ok)}`;
    },
  },
  {
    name: "4 レシピが無ければ no-recipe",
    run: async (E) => {
      await E.me("Bearer a");
      const w0 = E.mark();
      const r = await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: "ajillo"});
      if (r.body.ok || r.body.why !== "no-recipe") return why(r);
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      return eq(r.body.me.bag, R.STARTER.bag) || `袋が変わった ${why(r)}`;
    },
  },
  {
    name: "4b 料理ごとに持てる数（DISH_CAP）に届いていれば full。何も書かない。1皿減れば作れる（6-1）",
    run: async (E) => {
      await E.me("Bearer a");
      const slug = R.recipeOrder()[0];
      const recipe = R.findRecipe(slug);
      const bag = {[`d:${slug}`]: R.DISH_CAP};
      for (const [m, n] of Object.entries(recipe.uses)) bag[R.materialKey(m)] = (n ?? 0) * 2;
      E.poke(E.pid(UID.a), (v) => {
        v.recipes = [slug];
        v.bag = {...bag};
      });
      const w0 = E.mark();
      const r = await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug});
      if (r.body.ok || r.body.why !== "full") return `上限なのに作れた ${why(r)}`;
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      E.poke(E.pid(UID.a), (v) => {
        v.bag = {...bag, [`d:${slug}`]: R.DISH_CAP - 1};
      });
      const ok = await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug});
      return ok.body.ok === true || `上限の1つ手前で作れない ${why(ok)}`;
    },
  },
  {
    name: "5 開いていないかまどは stove-closed。島が数えて開いたら使える",
    run: async (E) => {
      await E.me("Bearer a");
      const w0 = E.mark();
      const r = await E.act("Bearer a", {type: "cook.start", stove: "stove-2", slug: BREAD});
      if (r.body.ok || r.body.why !== "stove-closed") return why(r);
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      const goal = R.STOVES.find((s) => s.id === "stove-2").goal.count;
      E.poke(`gameIsland/${R.GAME_ISLAND}/shards/0`, (v) => {
        v.cooks = {[BREAD]: goal};
      });
      const isl = await E.call("GET", "/game/island");
      if (isl.body.open["stove-2"] !== E.clock.t) return `開かない ${why(isl)}`;
      const ok = await E.act("Bearer a", {type: "cook.start", stove: "stove-2", slug: BREAD});
      if (!ok.body.ok) return `開いたのに使えない ${why(ok)}`;
      return ("stove-2" in ok.body.me.stoves) || `答えにかまどが無い ${why(ok)}`;
    },
  },
  {
    name: "6 山札の種は、どの答えにも出ない（G-21）",
    run: async (E) => {
      const bodies = [];
      bodies.push((await E.me("Bearer a")).body);
      bodies.push((await E.act("Bearer a", {type: "errand.start", tier: "s"})).body);
      E.clock.t += 15 * MIN;
      bodies.push((await E.act("Bearer a", {type: "errand.collect"})).body);
      bodies.push((await E.act("Bearer a", {type: "errand.collect"})).body);
      bodies.push((await E.call("GET", "/game/island")).body);
      bodies.push((await E.call("GET", "/game/market")).body);
      bodies.push((await E.me("Bearer a")).body);
      const seed = E.doc(E.pid(UID.a))?.deck?.seed;
      if (typeof seed !== "number") return "種が置き場に無い（見る先が違う）";
      const bad = [];
      const walk = (v, at) => {
        if (v === seed) bad.push(`${at}=種`);
        if (v && typeof v === "object") {
          for (const [k, x] of Object.entries(v)) {
            if (["seed", "deck", "drawn", "adTicket", "ops", "uid", "seller"].includes(k)) {
              bad.push(`${at}.${k}`);
            }
            walk(x, `${at}.${k}`);
          }
        }
      };
      bodies.forEach((b, i) => walk(b, `#${i}`));
      return !bad.length || bad.slice(0, 5).join(" ");
    },
  },
  {
    name: "7 持ち帰りはサーバーが決める（山札を順にめくり、送った値は使わない）",
    run: async (E) => {
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "errand.start", tier: "s", cards: ["honey", "honey"], coins: 9999});
      E.clock.t += 15 * MIN;
      const r1 = await E.act("Bearer a", {type: "errand.collect", got: {coins: 9999}});
      const seed = E.doc(E.pid(UID.a)).deck.seed;
      /* めずらしい品は山札と別の引き（決定の記録 0061）。出た回だけ答えに `rare` が付く */
      const rareOf = (count, owned) => {
        const roll = R.rareRoll(seed, count, "s");
        const it = roll === null ? null : R.rareFor(roll, owned);
        return it ? {rare: it.id} : {};
      };
      const h1 = R.errandHaul(seed, 0, 0, "s");
      const x1 = rareOf(0, {});
      if (!eq(r1.body.got, {cards: h1.cards, coins: h1.coins, ...x1})) return `1回目 ${why(r1)}`;
      await E.act("Bearer a", {type: "errand.start", tier: "s"});
      E.clock.t += 15 * MIN;
      const r2 = await E.act("Bearer a", {type: "errand.collect"});
      const h2 = R.errandHaul(seed, h1.cards.length, 1, "s");
      const x2 = rareOf(1, x1.rare ? {[x1.rare]: 1} : {});
      if (!eq(r2.body.got, {cards: h2.cards, coins: h2.coins, ...x2})) return `2回目（山札の次） ${why(r2)}`;
      if (r2.body.me.coins !== R.STARTER.coins + h1.coins + h2.coins) return `コイン ${why(r2)}`;
      return true;
    },
  },
  {
    name: "8 形の違う要求は 400 bad-request、1日の枠も使わず何も書かない（G-95）",
    run: async (E) => {
      await E.me("Bearer a");
      const q0 = E.quota.get(`game-act_${UID.a}`) ?? 0;
      const w0 = E.mark();
      const op = "op-bad-0001";
      const bodies = [
        {},
        {op: "x", type: "errand.start", tier: "s"},
        {op, type: "nope"},
        {op, type: "errand.start", tier: "xl"},
        {op, type: "wear", wear: {dish: null, x: 0.5, y: 0.5, s: 5}},
        {op, type: "wear", wear: {dish: "no-such-dish", x: 0.5, y: 0.5, s: 0.3}},
        {op, type: "cook.start", stove: "stove-9", slug: BREAD},
        {op, type: "skip", job: "errand", source: "ad"},
        {op, type: "skip", job: "errand", source: "coins"},
      ];
      for (const b of bodies) {
        const r = await E.call("POST", "/game/act", "Bearer a", b);
        if (r.status !== 400 || r.body.why !== "bad-request") return `${JSON.stringify(b)} → ${why(r)}`;
      }
      const m = await E.call("POST", "/game/market", "Bearer a",
        {op, type: "list", key: "m:flour", lot: 2, step: 0});
      if (m.status !== 400) return `市場 ${why(m)}`;
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      const q1 = E.quota.get(`game-act_${UID.a}`) ?? 0;
      return q1 === q0 || `枠を ${q1 - q0} 使った`;
    },
  },
  {
    name: "9 出す前の関所（GAME_OPEN が 1 でなければ、あやとと試しの人だけ）",
    run: async (E) => {
      delete process.env.GAME_OPEN;
      process.env.GAME_TESTERS = ` ${UID.t} , not a uid`;
      try {
        const w0 = E.mark();
        for (const [m, p] of [["GET", "/game/me"], ["POST", "/game/act"], ["POST", "/game/market"]]) {
          const r = await E.call(m, p, "Bearer a", {op: "op-gate-001", type: "errand.start", tier: "s"});
          if (r.status !== 403 || r.body.why !== "closed") return `${m} ${p} ${why(r)}`;
        }
        if (E.wrote(w0)) return `閉じているのに ${E.wrote(w0)} 回書いた`;
        const owner = await E.me("Bearer owner");
        if (owner.status !== 200 || owner.body.coins !== R.STARTER.coins) return `あやと ${why(owner)}`;
        const t = await E.me("Bearer t");
        if (t.status !== 200) return `試しの人 ${why(t)}`;
        const none = await E.me(undefined);
        if (none.status !== 401 || none.body.why !== "signin") return `丸腰 ${why(none)}`;
        const isl = await E.call("GET", "/game/island");
        const mk = await E.call("GET", "/game/market");
        if (isl.status !== 200 || mk.status !== 200) return `誰でも読む2本 ${why(isl)} ${why(mk)}`;
        return true;
      } finally {
        process.env.GAME_OPEN = "1";
        delete process.env.GAME_TESTERS;
      }
    },
  },
  {
    name: "10 島の開きは1分に1回まとめ、一度開いたものは閉じない（G-33・G-93）",
    run: async (E) => {
      const shard = `gameIsland/${R.GAME_ISLAND}/shards/3`;
      E.poke(shard, (v) => {
        v.cooks = {[BREAD]: 5};
      });
      const t1 = E.clock.t;
      const a = await E.call("GET", "/game/island");
      if (!String(a.headers["Cache-Control"]).includes("s-maxage=60")) return `CDN ${JSON.stringify(a.headers)}`;
      if (a.body.cooks[BREAD] !== 5 || a.body.open["stove-2"] !== t1 || a.body.at !== t1) return why(a);
      E.poke(shard, (v) => {
        v.cooks = {[BREAD]: 7};
      });
      E.clock.t += 30_000;
      const b = await E.call("GET", "/game/island");
      if (b.body.cooks[BREAD] !== 5 || b.body.at !== t1) return `1分たたずにまとめ直した ${why(b)}`;
      /* 数え直しで減っても（札が消えた日など）、開いたものは閉じない */
      E.poke(shard, (v) => {
        v.cooks = {[BREAD]: 1};
      });
      E.clock.t += 31_000;
      const c = await E.call("GET", "/game/island");
      if (c.body.at !== E.clock.t || c.body.cooks[BREAD] !== 1) return `まとめ直さない ${why(c)}`;
      if (c.body.open["stove-2"] !== t1 || c.body.open["stove-1"] !== t1) return `閉じた・時刻が動いた ${why(c)}`;
      return true;
    },
  },
  {
    name: "11 案内の時短ははじめのジュエル。tutorial の出どころは形の違う要求。案内の印は受け取ると消える",
    run: async (E) => {
      await E.me("Bearer a");
      const S = R.SKIP.starterJewels;
      await E.act("Bearer a", {type: "errand.start", tier: "s"});
      /* 前の「はじめの1回」は、もう無い。形の違う要求として、枠も使わず何も書かない */
      const q0 = E.quota.get(`game-act_${UID.a}`) ?? 0;
      const w0 = E.mark();
      const t = await E.act("Bearer a", {type: "skip", job: "errand", source: "tutorial"});
      if (t.status !== 400 || t.body.why !== "bad-request") return `tutorial が通った ${why(t)}`;
      if (E.wrote(w0) || (E.quota.get(`game-act_${UID.a}`) ?? 0) !== q0) return "tutorial で書いた・枠を使った";
      const s1 = await E.act("Bearer a", {type: "skip", job: "errand", source: "jewel"});
      if (!s1.body.ok || s1.body.me.errand.endsAt !== E.clock.t) return `ジュエルで戻らない ${why(s1)}`;
      if (s1.body.me.jewels.n !== S - 1 || !s1.body.me.tutorial.errand) return `数・印 ${why(s1)}`;
      const c1 = await E.act("Bearer a", {type: "errand.collect"});
      if (!c1.body.ok || c1.body.me.tutorial.errand !== false) return `受け取っても印が残る ${why(c1)}`;
      if (c1.body.me.tutorial.cook !== true) return `調理の印まで消えた ${why(c1)}`;
      await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      const k1 = await E.act("Bearer a", {type: "skip", job: "stove-1", source: "jewel"});
      if (!k1.body.ok || k1.body.me.jewels.n !== S - 2) return `調理 ${why(k1)}`;
      const k2 = await E.act("Bearer a", {type: "cook.collect", stove: "stove-1"});
      return (k2.body.ok && k2.body.me.tutorial.cook === false) || `焼けても印が残る ${why(k2)}`;
    },
  },
  {
    name: "12 持たせられるのは、一度自分で作った料理だけ（G-27）",
    run: async (E) => {
      await E.me("Bearer a");
      const wear = {dish: BREAD, x: 0.7, y: 0.6, s: 0.3};
      const w0 = E.mark();
      const r1 = await E.act("Bearer a", {type: "wear", wear});
      if (r1.body.ok || r1.body.why !== "bad-request") return `作っていないのに持てた ${why(r1)}`;
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      E.clock.t += 20 * MIN;
      await E.act("Bearer a", {type: "cook.collect", stove: "stove-1"});
      const r2 = await E.act("Bearer a", {type: "wear", wear});
      /* ペットの欄（決定の記録 0061）は、送らなければ null で返る */
      if (!r2.body.ok || !eq(r2.body.me.wear, {...wear, pet: null})) return `作ったのに持てない ${why(r2)}`;
      const r3 = await E.act("Bearer a", {type: "wear", wear: {...wear, dish: null}});
      return (r3.body.ok && r3.body.me.wear.dish === null) || `外せない ${why(r3)}`;
    },
  },
  {
    name: "14 持たせたら本人のキャラクターへ写す道を1回だけ呼ぶ。写せなくても答えは変えない（決定の記録 0057）",
    run: async (E) => {
      await E.me("Bearer a");
      const wear = {dish: BREAD, x: 0.7, y: 0.6, s: 0.3};
      await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      E.clock.t += 20 * MIN;
      await E.act("Bearer a", {type: "cook.collect", stove: "stove-1"});
      if (E.held.calls.length) return `持たせていないのに写した（${E.held.calls.length} 回）`;
      const r1 = await E.act("Bearer a", {type: "wear", wear});
      if (!r1.body.ok || E.held.calls.length !== 1) return `持たせたのに写す道を ${E.held.calls.length} 回 ${why(r1)}`;
      if (E.held.calls[0][0] !== TOKENS["Bearer a"]) return `他人の uid で写した ${E.held.calls[0][0]}`;
      E.held.fail = true;
      const r2 = await E.act("Bearer a", {type: "wear", wear: {...wear, dish: null}});
      return (r2.status === 200 && r2.body.ok && r2.body.me.wear.dish === null) ||
        `写せなかったら遊びの答えまで変わった ${why(r2)}`;
    },
  },
  {
    name: "15 キャラクターの無い人の wear は no-character（書かない・写さない）。持っている人は通る（G-28）",
    run: async (E) => {
      const wear = {dish: BREAD, x: 0.7, y: 0.6, s: 0.3};
      const bake = async (tok) => {
        await E.me(tok);
        await E.act(tok, {type: "cook.start", stove: "stove-1", slug: BREAD});
        E.clock.t += 20 * MIN;
        const c = await E.act(tok, {type: "cook.collect", stove: "stove-1"});
        return c.body.ok;
      };
      /* b はチャンネルを結んでいない。c は結んだチャンネルに2人当たる（決めない。C-4） */
      for (const tok of ["Bearer b", "Bearer c"]) {
        /* 板を出すかの答えも、断るのと同じ引き当て */
        const m = await E.me(tok);
        if (m.body.character !== false) return `${tok} の /me が character=${m.body.character}`;
        if (!(await bake(tok))) return `${tok} が焼けない`;
        for (const w of [wear, {...wear, dish: null}]) {
          const w0 = E.mark();
          const r = await E.act(tok, {type: "wear", wear: w});
          if (r.status !== 200 || r.body.ok || r.body.why !== "no-character") return `${tok} が持てた ${why(r)}`;
          if (E.wrote(w0)) return `${tok} で ${E.wrote(w0)} 回書いた`;
          if (r.body.me?.wear?.dish !== null) return `${tok} の持ち物が変わった ${why(r)}`;
        }
      }
      if (E.held.calls.length) return `キャラクターの無い人で写す道を ${E.held.calls.length} 回呼んだ`;
      /* 料理・おつかいは、キャラクターの有無で変えない */
      const e = await E.act("Bearer b", {type: "errand.start", tier: "s"});
      if (!e.body.ok) return `キャラクターの無い人がおつかいに出せない ${why(e)}`;
      const ma = await E.me("Bearer a");
      if (ma.body.character !== true) return `a の /me が character=${ma.body.character}`;
      if (!(await bake("Bearer a"))) return "a が焼けない";
      const ok = await E.act("Bearer a", {type: "wear", wear});
      return (ok.body.ok && eq(ok.body.me.wear, {...wear, pet: null})) ||
        `キャラクターを持つ人が持てない ${why(ok)}`;
    },
  },
  {
    name: "16 はじめのジュエルは、同時に2通の「はじめて」が来ても1件（くらしも1回だけ作る）",
    run: async (E) => {
      const lot = `${E.pid(UID.a)}/jewels/starter`;
      const w0 = E.mark();
      const retries = E.fdb.stats.retries;
      const [a, b] = await Promise.all([E.me("Bearer a"), E.me("Bearer a")]);
      if (a.status !== 200 || b.status !== 200) return `${why(a)} / ${why(b)}`;
      if (E.fdb.stats.retries === retries) return "同時の2通がぶつからなかった（確かめになっていない）";
      const S = R.SKIP.starterJewels;
      if (a.body.jewels.n !== S || b.body.jewels.n !== S) return `見せる数 ${a.body.jewels.n} / ${b.body.jewels.n}`;
      const lots = [...E.fdb.docs.keys()].filter((p) => p.startsWith(`${E.pid(UID.a)}/jewels/`));
      if (lots.length !== 1 || E.doc(lot)?.n !== S) return `台帳 ${lots.length} 件 ${JSON.stringify(E.doc(lot))}`;
      const lotW = E.wroteTo(w0, lot);
      const lifeW = E.wroteTo(w0, E.pid(UID.a));
      return (lotW === 1 && lifeW === 1) || `はじめのジュエルを ${lotW} 回・くらしを ${lifeW} 回書いた`;
    },
  },
  {
    name: "17 くらしの書類だけを作り直しても、はじめのジュエルは配り直さない",
    run: async (E) => {
      const S = R.SKIP.starterJewels;
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      const k = await E.act("Bearer a", {type: "skip", job: "stove-1", source: "jewel"});
      if (!k.body.ok || k.body.me.jewels.n !== S - 1) return `使えない ${why(k)}`;
      /* 始めた印（made）だけが消えた書類。ジュエルの台帳は下に残る */
      E.poke(E.pid(UID.a), (v) => {
        delete v.made;
      });
      const r = await E.me("Bearer a");
      if (r.status !== 200 || r.body.coins !== R.STARTER.coins) return `作り直せない ${why(r)}`;
      const lot = E.doc(`${E.pid(UID.a)}/jewels/starter`);
      return (r.body.jewels.n === S - 1 && lot?.left === S - 1) ||
        `配り直した ${JSON.stringify(r.body.jewels)} ${JSON.stringify(lot)}`;
    },
  },
  {
    name: "18 建物は置かれてからの数で建つ（届けた料理・おつかいの長さごと。長い冒険は短い条件も埋める）。置かれたときの数と人数は一度書いたら変えない",
    run: async (E) => {
      /* 料理2品と、小・中のおつかい（大は無い）を条件に持つ建物。島にはもう、どのおつかいも 50 ずつある */
      const plot = R.PLOTS.find((p) => p.id === "white-stairs");
      const needs = plot?.needs ?? [];
      const dishes = needs.filter((n) => n.kind === "dish");
      const tier = (t) => needs.find((n) => n.kind === "errand" && n.tier === t);
      if (dishes.length !== 2 || !tier("s") || !tier("m") || tier("l")) {
        return blind("white-stairs の条件が、料理2品・小と中のおつかいでない（確かめの前提が崩れた）");
      }
      const shard = `gameIsland/${R.GAME_ISLAND}/shards/4`;
      const HAD = 50;
      /* 遊んだ人: 直近7日に3人、8日前に1人（数えない） */
      const active = {u1: T0 - DAY, u2: T0 - 2 * DAY, u3: T0 - 6 * DAY, u4: T0 - 8 * DAY};
      const fill = (errands, delivered, more = {}) => (v) => {
        v.cooks = {[dishes[0].slug]: HAD, [dishes[1].slug]: HAD};
        v.errands = errands;
        v.delivered = {[plot.id]: delivered};
        v.active = {...active, ...more};
      };
      /* 置いた時刻（`PLACED_KEY`。5-4）は条件の鍵ではないので、数の突き合わせから外す */
      const same = (x, y) => eq(Object.entries(x ?? {}).filter(([k]) => k !== R.PLACED_KEY).sort(), Object.entries(y).sort());
      const had = {[`d:${dishes[0].slug}`]: 2, [`d:${dishes[1].slug}`]: 0, "e:s": HAD, "e:m": HAD, "e:l": HAD};
      E.poke(shard, fill({s: HAD, m: HAD, l: HAD}, {[dishes[0].slug]: 2}));
      const t1 = E.clock.t;
      const a = await E.call("GET", "/game/island");
      if (!same(a.body.base?.[plot.id], had)) return `置かれたときの数を鍵ごとに控えない ${why(a)}`;
      if (typeof a.body.base?.[plot.id]?.[R.PLACED_KEY] !== "number") return `置いた時刻を控えない ${why(a)}`;
      if (a.body.people?.[plot.id] !== 3) return `置かれたときの人数（直近7日の3人）を控えない ${why(a)}`;
      if (a.body.open[plot.id] !== undefined) return `置いた日に建った ${why(a)}`;
      if (JSON.stringify(a.body).includes("u1")) return `遊んだ人の uid が答えに出た ${why(a)}`;
      /* かまどは、どの料理でも島の累計（同じ数で2口目が開く） */
      if (a.body.open["stove-2"] !== t1) return `かまどが置かれてからの数で数えた ${why(a)}`;
      const g = (n) => R.questGoal(n, 3);
      const full = {[dishes[0].slug]: 2 + g(dishes[0]), [dishes[1].slug]: g(dishes[1])};
      /* 料理は届け終わり、小は足り、中が1回足りない。人が増えても、控えた人数は変わらない */
      E.poke(shard, fill({s: HAD + g(tier("s")), m: HAD + g(tier("m")) - 1, l: HAD}, full,
        {u5: T0, u6: T0, u7: T0}));
      E.clock.t += 61_000;
      const b = await E.call("GET", "/game/island");
      if (b.body.at !== E.clock.t) return `まとめ直さない ${why(b)}`;
      if (b.body.open[plot.id] !== undefined) return `中のおつかいが1回足りないのに建った ${why(b)}`;
      if (!same(b.body.base[plot.id], had) || b.body.people[plot.id] !== 3) {
        return `置かれたときの数・人数が動いた ${why(b)}`;
      }
      /* 大のおつかいを1回: 大の条件は無いので、余りが中へ回って建つ */
      E.poke(shard, fill({s: HAD + g(tier("s")), m: HAD + g(tier("m")) - 1, l: HAD + 1}, full));
      E.clock.t += 61_000;
      const t3 = E.clock.t;
      const c = await E.call("GET", "/game/island");
      if (c.body.open[plot.id] !== t3) return `大のおつかいで中の条件が埋まらない（建たない） ${why(c)}`;
      /* 数え直しで減っても、置かれたときの数は動かない（建ったものが閉じないのは 10 が見る） */
      E.poke(shard, fill({s: 1, m: 1, l: 1}, {}));
      E.clock.t += 61_000;
      const d = await E.call("GET", "/game/island");
      if (!same(d.body.base[plot.id], had)) return `数え直しで控えが動いた ${why(d)}`;
      /* 書類にも同じ控え（口が答えだけで作っていない） */
      const isl = E.doc(`gameIsland/${R.GAME_ISLAND}`);
      return (same(isl?.base?.[plot.id], had) && isl?.people?.[plot.id] === 3) ||
        `書類に控えが無い ${JSON.stringify(isl).slice(0, 300)}`;
    },
  },
  {
    name: "19 おつかいを受け取ると、島でその長さを1回だけ数える（建設クエストの条件）",
    run: async (E) => {
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "errand.start", tier: "s"});
      const count = () => [...E.fdb.docs].filter(([p]) => p.includes("/shards/"))
        .reduce((a, [, d]) => a + (d.v.errands?.s ?? 0), 0);
      /* 出しただけでは数えない（受け取ったものだけ。同じ番号の2度目と、できる前は 2・3 が見る） */
      if (count() !== 0) return `出しただけで、島で ${count()} 回数えた`;
      E.clock.t += 15 * MIN;
      const r1 = await E.act("Bearer a", {type: "errand.collect"});
      if (!r1.body.ok) return `受け取れない ${why(r1)}`;
      if (count() !== 1) return `島で ${count()} 回数えた`;
      const isl = await E.call("GET", "/game/island");
      return isl.body.errands?.s === 1 || `島の開きに、おつかいの回数が出ない ${why(isl)}`;
    },
  },
  {
    name: "13 レシピ屋は1つ前の料理を星まで作るまで locked。値段は recipePrice、足りなければ coins",
    run: async (E) => {
      await E.me("Bearer a");
      /* 建設クエストの条件の料理は関所なしで並ぶ（4-3）ので、条件に無い料理で見る */
      const slug = "olive-margherita";
      if (R.questDishes().has(slug)) return blind("olive-margherita が建設クエストの条件に入った（確かめの前提が崩れた）");
      const gate = R.recipeGate(slug);
      const price = R.recipePrice(slug);
      if (!gate || !(price > R.STARTER.coins)) return blind("olive-margherita に前の料理が無いか、値段が配りものより安い（確かめの前提が崩れた）");
      const at = R.MASTERY_STEPS[R.RECIPE_STARS_TO_UNLOCK - 1];
      /* 1つ前の料理を、星にあと1回足りないところまで作った。コインは足りている */
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 10_000;
        v.cooked = {...(v.cooked ?? {}), [gate]: at - 1};
      });
      const w0 = E.mark();
      const r0 = await E.act("Bearer a", {type: "recipe.buy", slug});
      if (r0.body.ok || r0.body.why !== "locked") return `星が足りないのに買えた ${why(r0)}`;
      if (E.wrote(w0)) return `断ったのに ${E.wrote(w0)} 回書いた`;
      /* 星に届いた。コインは足りない */
      E.poke(E.pid(UID.a), (v) => {
        v.coins = R.STARTER.coins;
        v.cooked = {...(v.cooked ?? {}), [gate]: at};
      });
      const w1 = E.mark();
      const r1 = await E.act("Bearer a", {type: "recipe.buy", slug});
      if (r1.body.ok || r1.body.why !== "coins") return why(r1);
      if (E.wrote(w1)) return `${E.wrote(w1)} 回書いた`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 10_000;
      });
      const r2 = await E.act("Bearer a", {type: "recipe.buy", slug, price: 1});
      if (!r2.body.ok || r2.body.got?.spent !== price) return `買えない・値段が違う ${why(r2)}`;
      if (r2.body.me.coins !== 10_000 - price || !r2.body.me.recipes.includes(slug) ||
        !r2.body.me.seen.includes(slug)) return why(r2);
      const r3 = await E.act("Bearer a", {type: "recipe.buy", slug});
      return r3.body.why === "bad-request" || `2度買えた ${why(r3)}`;
    },
  },
  {
    name: "20 建設クエストに料理を届ける: 手元から消え、その予定地の数が増える。同じ番号の2度目・足りない・残りより多い・置かれる前・建った",
    run: async (E) => {
      await E.me("Bearer a");
      const plot = R.PLOTS.find((p) => p.id === "white-stairs");
      const [d0, d1] = plot.needs.filter((n) => n.kind === "dish");
      const k0 = `d:${d0.slug}`;
      const k1 = `d:${d1.slug}`;
      E.poke(E.pid(UID.a), (v) => {
        v.bag = {...(v.bag ?? {}), [k0]: 10, [k1]: 1};
      });
      const shards = () => [...E.fdb.docs].filter(([p]) => p.includes("/shards/")).map(([, d]) => d.v);
      const sum = (slug) => shards().reduce((a, v) => a + (v.delivered?.[plot.id]?.[slug] ?? 0), 0);
      /* 置かれる前（島のまとめがまだ） */
      const w0 = E.mark();
      const r0 = await E.act("Bearer a", {type: "deliver", plot: plot.id, slug: d0.slug, n: 1});
      if (r0.body.ok || r0.body.why !== "gone" || E.wrote(w0)) return `置かれる前に届けられた ${why(r0)}`;
      /* 予定地は、島で最初に受け取ったまとめから置く（4-4）。だれかが1皿受け取った数え札を置く */
      E.poke(`gameIsland/${R.GAME_ISLAND}/shards/0`, (v) => {
        v.cooks = {...(v.cooks ?? {}), [d0.slug]: 1};
      });
      await E.call("GET", "/game/island");
      /* 置かれたときの人数は 0（だれも受け取っていない）→ 係数は下の端で、要る数は基準のまま */
      const goal = R.questGoal(d0, 0);
      if (!(goal >= 1 && goal < 10)) return blind(`要る数が確かめの前提に合わない（${goal}）`);
      const body = {op: "op-dlv-000001", type: "deliver", plot: plot.id, slug: d0.slug, n: goal + 1};
      const r1 = await E.call("POST", "/game/act", "Bearer a", body);
      if (!r1.body.ok || r1.body.got?.delivered !== goal) return `残りの分だけ届けない ${why(r1)}`;
      if (r1.body.me.bag[k0] !== 10 - goal) return `手元から消えない ${why(r1)}`;
      if (sum(d0.slug) !== goal) return `予定地の数が ${sum(d0.slug)}（${goal} のはず）`;
      if (!shards().some((v) => v.active?.[UID.a] === E.clock.t)) return "届けた人を、遊んだ人として数えない";
      /* 同じ番号の2度目は、前の結果を返して何も書かない */
      const w1 = E.mark();
      const r2 = await E.call("POST", "/game/act", "Bearer a", body);
      if (!r2.body.ok || E.wrote(w1) || sum(d0.slug) !== goal) return `2度目に書いた ${why(r2)}`;
      /* 続けて届けても（島のまとめは古いまま）、届け終わった条件は gone。手元は減らない */
      const w2 = E.mark();
      const r3 = await E.act("Bearer a", {type: "deliver", plot: plot.id, slug: d0.slug, n: 1});
      if (r3.body.ok || r3.body.why !== "gone" || E.wrote(w2)) return `届け終わった条件に届けられた ${why(r3)}`;
      /* 足りない数は断る */
      const r4 = await E.act("Bearer a", {type: "deliver", plot: plot.id, slug: d1.slug, n: 2});
      if (r4.body.ok || r4.body.why !== "no-material") return `持っていない数を届けられた ${why(r4)}`;
      /* 条件に無い料理・形の違う数 */
      const other = R.GAME_RECIPES.find((r) => !plot.needs.some((n) => n.slug === r.slug)).slug;
      const r5 = await E.act("Bearer a", {type: "deliver", plot: plot.id, slug: other, n: 1});
      if (r5.body.ok || r5.body.why !== "bad-request") return `条件に無い料理を届けられた ${why(r5)}`;
      const r6 = await E.act("Bearer a", {type: "deliver", plot: plot.id, slug: d1.slug, n: R.QUEST.maxDeliver + 1});
      if (r6.status !== 400) return `上限より多い数を受け付けた ${why(r6)}`;
      /* 建った予定地には届けられない */
      E.poke(`gameIsland/${R.GAME_ISLAND}`, (v) => {
        v.open = {...(v.open ?? {}), [plot.id]: E.clock.t};
      });
      E.clock.t += 31_000;
      const r7 = await E.act("Bearer a", {type: "deliver", plot: plot.id, slug: d1.slug, n: 1});
      return (!r7.body.ok && r7.body.why === "gone") || `建った予定地に届けられた ${why(r7)}`;
    },
  },
  {
    name: "22 住人の注文に納める: 皿が減りお礼が入る。同じ番号の2度目・納めた注文・皿が足りない・1日の枚数・料理の違う番号・朝の境目",
    run: async (E) => {
      await E.me("Bearer a");
      /* レシピを5つ持たせてから板を読む（板は持っているレシピから選び、料理は重ねない）。読むのは断られた操作の答えから */
      E.poke(E.pid(UID.a), (v) => {
        v.recipes = R.recipeOrder().slice(0, 5);
        v.bag = {};
      });
      const m0r = await E.act("Bearer a", {type: "order", i: 0, slug: R.recipeOrder()[0]});
      const m0 = {body: m0r.body.me ?? {}};
      const board = m0.body.orders;
      /* 料理の札 `board` 枚の後ろに、作物の札 `crops.cards` 枚（6-20） */
      if (!board || board.list.length !== R.ORDERS.board + R.ORDERS.crops.cards ||
        board.left !== R.ORDERS.perDay) return `注文の板が無い ${why(m0)}`;
      const o0 = board.list[0];
      const i1 = board.list.findIndex((o) => o.slug !== o0.slug);
      if (i1 < 0) return `レシピを5つ持っているのに、板の料理が全部重なった ${why(m0)}`;
      const o1 = board.list[i1];
      const coins0 = m0.body.coins;
      /* 板は、その日はじめての操作の時点の手持ちから決まる（6-1）。読んだ板を控えたことにしてから袋を変える */
      E.poke(E.pid(UID.a), (v) => {
        v.orders = {day: board.day, list: board.list.map(({slug, n, coins, crop}) => (crop ? {slug, n, coins, crop} : {slug, n, coins})), done: []};
        v.bag = {[`d:${o0.slug}`]: o0.n, [`d:${o1.slug}`]: 0};
      });
      /* 皿が足りなければ断り、何も書かない（L5: 画面は「お皿が足りない」と出す） */
      const w0 = E.mark();
      const r0 = await E.act("Bearer a", {type: "order", i: i1, slug: o1.slug});
      if (r0.body.ok || r0.body.why !== "no-material" || E.wrote(w0)) return `皿が足りないのに納められた ${why(r0)}`;
      /* 料理の違う番号（朝の境目のあとの古い板）は gone */
      const r0b = await E.act("Bearer a", {type: "order", i: 0, slug: o1.slug});
      if (r0b.body.ok || r0b.body.why !== "gone") return `料理の違う注文に納められた ${why(r0b)}`;
      /* 前の板の日付を載せた注文（朝4時をまたいで押した）は、同じ番に同じ料理でも gone（6-3）。何も書かない */
      if (typeof board.day !== "string") return `板に日付が無い ${why(m0)}`;
      const w0c = E.mark();
      const r0c = await E.act("Bearer a", {type: "order", i: 0, slug: o0.slug, day: "2000-01-01"});
      if (r0c.body.ok || r0c.body.why !== "gone" || E.wrote(w0c)) return `前の板の日付で納められた ${why(r0c)}`;
      const body = {op: "op-ord-000001", type: "order", i: 0, slug: o0.slug, day: board.day};
      const r1 = await E.call("POST", "/game/act", "Bearer a", body);
      if (!r1.body.ok || r1.body.got?.filled !== o0.n || r1.body.got?.coins !== o0.coins) return `納められない ${why(r1)}`;
      if (r1.body.me.coins !== coins0 + o0.coins || (r1.body.me.bag[`d:${o0.slug}`] ?? 0) !== 0) return `お礼か皿の数が合わない ${why(r1)}`;
      if (!r1.body.me.orders.list[0].done || r1.body.me.orders.left !== R.ORDERS.perDay - 1) return `納めた印が付かない ${why(r1)}`;
      /* 同じ番号の2度目は、前の結果を返して何も書かない */
      const w1 = E.mark();
      const r2 = await E.call("POST", "/game/act", "Bearer a", body);
      if (!r2.body.ok || E.wrote(w1)) return `2度目に書いた ${why(r2)}`;
      /* 同じ注文にもう一度は gone（皿を足しても） */
      E.poke(E.pid(UID.a), (v) => {
        v.bag = {...v.bag, [`d:${o0.slug}`]: 5, [`d:${o1.slug}`]: 5};
      });
      const r3 = await E.act("Bearer a", {type: "order", i: 0, slug: o0.slug});
      if (r3.body.ok || r3.body.why !== "gone") return `同じ注文に2度納められた ${why(r3)}`;
      /* 1日の枚数（ORDERS.perDay）を超えない */
      if (R.ORDERS.perDay === 1) {
        const r4 = await E.act("Bearer a", {type: "order", i: i1, slug: o1.slug});
        if (r4.body.ok || r4.body.why !== "limit") return `1日の枚数を超えて納められた ${why(r4)}`;
      }
      /* 形の違う番号は 400 */
      const r5 = await E.act("Bearer a", {type: "order", i: R.ORDERS.board + R.ORDERS.crops.cards, slug: o0.slug});
      if (r5.status !== 400) return `板に無い番号を受け付けた ${why(r5)}`;
      /* 朝4時（日本時間）の境目で、板が入れ替わり、また納められる */
      E.clock.t += DAY;
      /* 読むのは操作の答えから（`me` を読み直すと、はじめての人の配りものの対照が混ざる） */
      const m2 = await E.act("Bearer a", {type: "order", i: 0, slug: o0.slug});
      const b2 = m2.body.me?.orders;
      const fresh = b2 && b2.list.filter((x) => x.done).length === (m2.body.ok ? 1 : 0) &&
        b2.left === R.ORDERS.perDay - (m2.body.ok ? 1 : 0);
      return fresh || `朝の境目で板が入れ替わらない ${why(m2)}`;
    },
  },
  {
    name: "22b 作物の注文（6-20）: 板の最後の札は作物そのもの。手持ちより多く頼み、納めると作物が減りお礼が入る。足りなければ no-material",
    run: async (E) => {
      await E.me("Bearer a");
      /* トマトだけを3つ持つ人: 育てられる作物はトマトだけなので、作物の札はトマトで、3つより多く頼む */
      E.poke(E.pid(UID.a), (v) => {
        v.recipes = R.recipeOrder().slice(0, 5);
        v.bag = {"m:tomato": 3};
      });
      const m0r = await E.act("Bearer a", {type: "order", i: 0, slug: R.recipeOrder()[0]});
      const board = m0r.body.me?.orders;
      const ci = board ? board.list.findIndex((o) => o.crop) : -1;
      if (ci !== R.ORDERS.board) return `作物の札が料理の札の後ろに無い ${why(m0r)}`;
      const c = board.list[ci];
      if (c.slug !== "tomato" || c.n <= 3 || c.coins !== R.cropOrderCoins("tomato", c.n)) return `作物の札の作物・個数・お礼が違う ${JSON.stringify(c)}`;
      /* 足りなければ断り、何も書かない */
      const w0 = E.mark();
      const r0 = await E.act("Bearer a", {type: "order", i: ci, slug: "tomato", day: board.day});
      if (r0.body.ok || r0.body.why !== "no-material" || E.wrote(w0)) return `作物が足りないのに納められた ${why(r0)}`;
      /* 頼まれた数をそろえて納める（読んだ板を控えたことにしてから袋を変える。板はその日はじめての操作の手持ちで決まる） */
      E.poke(E.pid(UID.a), (v) => {
        v.orders = {day: board.day, list: board.list.map(({slug, n, coins, crop}) => (crop ? {slug, n, coins, crop} : {slug, n, coins})), done: []};
        v.bag = {"m:tomato": c.n + 1};
        v.coins = 100;
      });
      /* 読むのは操作の答えから（`me` を読み直すと、はじめての人の配りものの対照が混ざる） */
      const before = 100;
      const r1 = await E.act("Bearer a", {type: "order", i: ci, slug: "tomato", day: board.day});
      if (!r1.body.ok || r1.body.got?.coins !== c.coins) return `作物の注文に納められない ${why(r1)}`;
      if (r1.body.me.coins !== before + c.coins || r1.body.me.bag["m:tomato"] !== 1) return `お礼か作物の数が合わない ${why(r1)}`;
      return r1.body.me.orders.list[ci].done || `納めた印が付かない ${why(r1)}`;
    },
  },
  {
    name: "21 一度レシピ屋に並んだレシピは、あとで1つ前の料理が変わっても閉じない（くらしの控え shelf）",
    run: async (E) => {
      await E.me("Bearer a");
      const slug = "olive-margherita";
      const gate = R.recipeGate(slug);
      const g = R.findRecipe(gate);
      const at = R.MASTERY_STEPS[R.RECIPE_STARS_TO_UNLOCK - 1];
      /* 1つ前の料理を持っていて、あと1回で星に届く。材料は1回ぶん */
      E.poke(E.pid(UID.a), (v) => {
        v.recipes = [...new Set([...(v.recipes ?? []), gate])];
        v.cooked = {...(v.cooked ?? {}), [gate]: at - 1};
        v.coins = 10_000;
        v.bag = {...(v.bag ?? {})};
        for (const [m, n] of Object.entries(g.uses)) v.bag[`m:${m}`] = n;
        for (const [d, n] of Object.entries(g.dishes ?? {})) v.bag[`d:${d}`] = n;
      });
      const s0 = await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: gate});
      if (!s0.body.ok) return `作れない ${why(s0)}`;
      E.clock.t += DAY;
      const c = await E.act("Bearer a", {type: "cook.collect", stove: "stove-1"});
      if (!c.body.ok || !c.body.me.shelf?.includes(slug)) return `星に届いたのに控えない ${why(c)}`;
      /* 毎週の料理が間に入って、1つ前の料理が変わったのと同じ（1つ前の料理の数を戻す） */
      E.poke(E.pid(UID.a), (v) => {
        v.cooked = {...v.cooked, [gate]: 0};
      });
      const b = await E.act("Bearer a", {type: "recipe.buy", slug});
      if (!b.body.ok) return `控えに在るのに閉じた ${why(b)}`;
      return !b.body.me.shelf.includes(slug) || `買ったのに控えに残る ${why(b)}`;
    },
  },
];

/** 確かめの名前を、頭の番号から引く（並びが変わっても対照の狙いがずれない） */
const C = (no) => {
  const c = checks.find((x) => x.name.startsWith(`${no} `));
  if (!c) blind(`確かめ ${no} が無い`);
  return c.name;
};

const breaks = {
  starter: {
    why: "はじめての人かを見ずに配る",
    patches: {"game/store": [
      ["    if (life)\n        return life;", ""],
      ["        if (made)\n            return made;", ""],
    ]},
    /* 16 も赤くなる: 同時の2通のあとのほうが、くらしを作り直す */
    red: [C(1), C(16)],
  },
  dedupe: {
    why: "同じ操作の番号を見ない",
    patches: {"game/reducer": [
      ["const hit = life.ops.find((o) => o.op === act.op);", "const hit = undefined;"],
    ]},
    /* 20・22 も赤くなる: 届ける・納めるの2度目が、もう一度届ける・納める */
    red: [C(2), C(20), C(22)],
  },
  notdone: {
    why: "おつかいの終わる時刻を見ない",
    patches: {"game/reducer": [["if (e.endsAt > now)", "if (false)"]]},
    red: [C(3)],
  },
  recipe: {
    why: "レシピを持っているかを見ない",
    patches: {"game/reducer": [["if (!next.recipes.includes(r.slug))", "if (false)"]]},
    red: [C(4)],
  },
  stove: {
    why: "かまどが開いているかを見ない",
    patches: {"game/reducer": [["if (!opened(island).has(act.stove))", "if (false)"]]},
    red: [C(5)],
  },
  seed: {
    why: "答えに山札を混ぜる",
    patches: {"game/reducer": [["rev: life.rev,", "rev: life.rev, deck: life.deck,"]]},
    red: [C(6)],
  },
  deck: {
    why: "めくった枚数を進めない",
    patches: {"game/reducer": [["d.drawn += haul.cards.length;", "d.drawn += 0;"]]},
    red: [C(7)],
  },
  wear: {
    why: "持たせる大きさの幅を見ない",
    patches: {"game/reducer": [["!within(w.s, rules_gen_1.WEAR_RANGE.s)", "false"]]},
    red: [C(8)],
  },
  gate: {
    why: "出す前の関所を開けっぱなしにする",
    patches: {"game/http": [["return process.env.GAME_OPEN === \"1\";", "return true;"]]},
    red: [C(9)],
  },
  open: {
    why: "まとめるたびに開いた時刻を作り直す",
    patches: {"game/reducer": [["const open = Object.assign({}, prevOpen);", "const open = {};"]]},
    red: [C(10)],
  },
  tutorial: {
    why: "前の出どころ「はじめの1回」（tutorial）を、時短の要求として受け付ける",
    patches: {"game/reducer": [[
      "if (source !== \"jewel\")\n                return null;",
      "if (source !== \"jewel\" && source !== \"tutorial\")\n                return null;",
    ]]},
    red: [C(11)],
  },
  tutorialdone: {
    why: "おつかいを受け取っても、案内の印を下ろさない",
    patches: {"game/reducer": [["next.tutorial.errand = false;", ""]]},
    red: [C(11)],
  },
  cooked: {
    why: "作ったことがあるかを見ずに持たせる",
    patches: {"game/reducer": [[
      /* めずらしい品の条件（決定の記録 0061）が && で続くので、頭だけを外す */
      "if (d !== null && !(((_j = next.cooked[d]) !== null && _j !== void 0 ? _j : 0) >= 1) &&",
      "if (false &&",
    ]]},
    red: [C(12)],
  },
  held: {
    why: "持たせてもキャラクターへ写さない",
    patches: {"game/http": [['=== "wear" && deps.syncHeld', '=== "nope" && deps.syncHeld']]},
    red: [C(14)],
  },
  coins: {
    why: "レシピ屋でコインの残りを見ない",
    patches: {"game/reducer": [["if (next.coins < price)", "if (false)"]]},
    red: [C(13)],
  },
  nochar: {
    why: "キャラクターの無い人にも持たせる（決める側の守りを外す）",
    patches: {"game/reducer": [["if (env.character !== true)", "if (false)"]]},
    red: [C(15)],
  },
  charlookup: {
    why: "キャラクターを引かずに、誰でも持っているとみなす（口の側の守りを外す）",
    patches: {"game/http": [["await deps.hasCharacter(who.channelId)", "true"]]},
    red: [C(15)],
  },
  twin: {
    why: "結んだチャンネルに2人当たっても決める（C-4 を外す）",
    patches: {"wardrobe": [["hit.docs.length !== 1", "hit.docs.length < 1"]]},
    red: [C(15)],
  },
  bornonce: {
    why: "くらしを作る取引の中で、もう作られたかを見ない",
    patches: {"game/store": [["        if (made)\n            return made;", ""]]},
    red: [C(16)],
  },
  starteronce: {
    why: "はじめのジュエルの1件がもう在っても、配り直す",
    patches: {"game/store": [["if (lot.exists || ", "if ("]]},
    red: [C(17)],
  },
  plotcum: {
    why: "建物を島の累計で数える（置かれたときの数を引かない）",
    patches: {"game/rules.gen": [[
      "const since = (key, total) => { var _a; return !s.base ? total : from === undefined ? 0 : Math.max(0, total - ((_a = from[key]) !== null && _a !== void 0 ? _a : total)); };",
      "const since = (key, total) => total;",
    ]]},
    red: [C(18)],
  },
  baseonce: {
    why: "まとめるたびに、置かれたときの数を書き直す",
    patches: {"game/reducer": [["for (const [id, b] of Object.entries(prevBase))\n        base[id] = Object.assign({}, b);", ""]]},
    red: [C(18)],
  },
  locked: {
    why: "レシピ屋で、1つ前の料理の星を見ない",
    patches: {"game/reducer": [["if (!(0, rules_gen_1.recipeUnlocked)(act.slug, next.cooked, next.shelf, building(island))) {\n                return no(\"locked\");\n            }", ""]]},
    red: [C(13)],
  },
  orderlimit: {
    why: "注文に納めるとき、1日の枚数を見ない",
    patches: {"game/reducer": [["if (next.orders.done.length >= rules_gen_1.ORDERS.perDay)\n                return no(\"limit\");", ""]]},
    red: [C(22)],
  },
  orderonce: {
    why: "納めた注文に、もう一度納められる",
    patches: {"game/reducer": [["if (next.orders.done.includes(act.i))\n                return no(\"gone\");", ""]]},
    red: [C(22)],
  },
  errandcount: {
    why: "受け取ったおつかいを、島で数えない",
    patches: {"game/reducer": [["effects.push({ kind: \"errand\", tier: e.tier });", ""]]},
    /* 18 は数え札を直に書くので赤くならない */
    red: [C(19)],
  },
  alloc: {
    why: "長い冒険の余りを、短い条件へ回さない",
    patches: {"game/rules.gen": [["carry = have - use;", "carry = 0;"]]},
    red: [C(18)],
  },
  people: {
    why: "置かれたときの、直近7日に遊んだ人数を数えない",
    patches: {"game/reducer": [["if (t > now - ACTIVE_MS)\n            active += 1;", "if (false)\n            active += 1;"]]},
    red: [C(18)],
  },
  deliverbag: {
    why: "届けた料理を手元から消さない",
    patches: {"game/reducer": [["addToBag(next.bag, key, -n);", ""]]},
    red: [C(20)],
  },
  deliverfresh: {
    why: "届けるときに、予定地に届いた皿数を数え札から読み直さない（1分ごとのまとめの古い数で見る）",
    patches: {"game/store": [["if (act.type === \"deliver\") {", "if (false) {"]]},
    red: [C(20)],
  },
  dishcap: {
    why: "料理ごとに持てる数（DISH_CAP）を見ない（6-1）",
    patches: {"game/reducer": [["if (held + cooking >= rules_gen_1.DISH_CAP)", "if (false)"]]},
    red: [C("4b")],
  },
  cropkey: {
    why: "作物の注文に、作物ではなく同じ名前の料理の皿を納めさせる（6-20）",
    patches: {"game/reducer": [["const key = (0, rules_gen_1.orderKey)(o);", "const key = (0, rules_gen_1.dishKey)(o.slug);"]]},
    red: [C("22b")],
  },
  shelf: {
    why: "一度並んだレシピも、1つ前の料理の星で閉じる",
    patches: {"game/rules.gen": [["if (shelf.includes(slug))\n        return true;", ""]]},
    red: [C(21)],
  },
};

await runAll({
  title: "島のくらしの口（遊び）",
  checks,
  breaks,
  envOf,
  mustPass: 10,
});
