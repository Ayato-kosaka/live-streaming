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
 * 1. はじめての人に `STARTER` と最初のレシピ。2度目は配らない
 * 2. 同じ操作の番号の2度目は、前の結果を返して何も書かない（G-92）
 * 3. できる前に受け取ると `not-done`、何も書かない
 * 4. レシピが無ければ `no-recipe`
 * 5. 開いていないかまどは `stove-closed`。島が数えて開いたら使える（G-31）
 * 6. 山札の種は、どの答えにも出ない（G-21）
 * 7. 持ち帰りはサーバーが決める。山札を順にめくり、送った値は使わない（G-90）
 * 8. 形の違う要求は 400 `bad-request`、1日の枠も使わず何も書かない（G-95）
 * 9. 出す前の関所（`GAME_OPEN`）。あやとと試しの人だけ。誰でも読む2本は開いたまま
 * 10. 島の開きは1分に1回まとめ、一度開いたものは閉じない（G-33・G-93）
 * 11. はじめの1回の時短は、おつかいと調理に1度ずつ（G-50・G-86）
 * 12. 持たせられるのは、一度自分で作った料理だけ（G-27）
 * 13. レシピ屋の値段は `recipePrice`。足りなければ `coins`（G-24）
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、
 * **狙った確かめだけが**赤くなるかを見る。
 */

import {
  TOKENS,
  UID,
  blind,
  build,
  caller,
  load,
  makeDb,
  runAll,
} from "./game_harness.mjs";

build();

/** 時計の起点（日本時間 2026-12-08 12:00） */
const T0 = Date.UTC(2026, 11, 8, 3, 0, 0);
const MIN = 60_000;
const BREAD = "hottarakashi-bread";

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
  const http = load("game/http", {holder, patches});
  const clock = {t: T0};
  const {call, quota, deps} = caller(http, clock);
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
  /* 遊びの入れ物への書き込みの数（1日の枠は偽物の外なので入らない） */
  const mark = () => fdb.stats.writes.length;
  const wrote = (from) => fdb.stats.writes.slice(from)
    .filter((p) => /^game(Players|Island|Listings)\//.test(p)).length;
  return {http, fdb, clock, call, quota, op, act, me, pid, doc, poke, mark, wrote, held};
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
      if (!eq(b.jewels, {n: 0, nextExpiry: null, debt: 0})) return `ジュエル ${why(r)}`;
      const c = await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      if (!c.body.ok) return `焼けない ${why(c)}`;
      const r2 = await E.me("Bearer a");
      if (r2.body.bag["m:flour"] !== 2 || r2.body.coins !== R.STARTER.coins) {
        return `2度目に配り直した ${why(r2)}`;
      }
      return true;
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
      const h1 = R.errandHaul(seed, 0, 0, "s");
      if (!eq(r1.body.got, {cards: h1.cards, coins: h1.coins})) return `1回目 ${why(r1)}`;
      await E.act("Bearer a", {type: "errand.start", tier: "s"});
      E.clock.t += 15 * MIN;
      const r2 = await E.act("Bearer a", {type: "errand.collect"});
      const h2 = R.errandHaul(seed, h1.cards.length, 1, "s");
      if (!eq(r2.body.got, {cards: h2.cards, coins: h2.coins})) return `2回目（山札の次） ${why(r2)}`;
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
    name: "11 はじめの1回の時短は、おつかいと調理に1度ずつ",
    run: async (E) => {
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "errand.start", tier: "l"});
      const s1 = await E.act("Bearer a", {type: "skip", job: "errand", source: "tutorial"});
      if (!s1.body.ok || s1.body.me.errand.endsAt !== E.clock.t || s1.body.me.tutorial.errand) return why(s1);
      const c1 = await E.act("Bearer a", {type: "errand.collect"});
      if (!c1.body.ok) return `受け取れない ${why(c1)}`;
      await E.act("Bearer a", {type: "errand.start", tier: "l"});
      const s2 = await E.act("Bearer a", {type: "skip", job: "errand", source: "tutorial"});
      if (s2.body.ok || s2.body.why !== "bad-request") return `おつかいで2度目 ${why(s2)}`;
      await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      const k1 = await E.act("Bearer a", {type: "skip", job: "stove-1", source: "tutorial"});
      if (!k1.body.ok || k1.body.me.tutorial.cook) return `調理 ${why(k1)}`;
      await E.act("Bearer a", {type: "cook.collect", stove: "stove-1"});
      await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      const k2 = await E.act("Bearer a", {type: "skip", job: "stove-1", source: "tutorial"});
      return (!k2.body.ok && k2.body.why === "bad-request") || `調理で2度目 ${why(k2)}`;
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
      if (!r2.body.ok || !eq(r2.body.me.wear, wear)) return `作ったのに持てない ${why(r2)}`;
      const r3 = await E.act("Bearer a", {type: "wear", wear: {...wear, dish: null}});
      return (r3.body.ok && r3.body.me.wear.dish === null) || `外せない ${why(r3)}`;
    },
  },
  {
    name: "14 持たせたら本人のキャラクターへ写す道を1回だけ呼ぶ。写せなくても答えは変えない（決定の記録 0049）",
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
    name: "13 レシピ屋の値段は recipePrice。足りなければ coins",
    run: async (E) => {
      await E.me("Bearer a");
      const price = R.recipePrice("ajillo");
      if (!(price > R.STARTER.coins)) return blind("ajillo の値段が配りものより安い（確かめの前提が崩れた）");
      const w0 = E.mark();
      const r1 = await E.act("Bearer a", {type: "recipe.buy", slug: "ajillo"});
      if (r1.body.ok || r1.body.why !== "coins") return why(r1);
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 10_000;
      });
      const r2 = await E.act("Bearer a", {type: "recipe.buy", slug: "ajillo", price: 1});
      if (!r2.body.ok || r2.body.got?.spent !== price) return `買えない・値段が違う ${why(r2)}`;
      if (r2.body.me.coins !== 10_000 - price || !r2.body.me.recipes.includes("ajillo") ||
        !r2.body.me.seen.includes("ajillo")) return why(r2);
      const r3 = await E.act("Bearer a", {type: "recipe.buy", slug: "ajillo"});
      return r3.body.why === "bad-request" || `2度買えた ${why(r3)}`;
    },
  },
];

const breaks = {
  starter: {
    why: "はじめての人かを見ずに配る",
    patches: {"game/store": [
      ["    if (life)\n        return life;", ""],
      ["        if (made)\n            return made;", ""],
    ]},
    red: [checks[0].name],
  },
  dedupe: {
    why: "同じ操作の番号を見ない",
    patches: {"game/reducer": [
      ["const hit = life.ops.find((o) => o.op === act.op);", "const hit = undefined;"],
    ]},
    red: [checks[1].name],
  },
  notdone: {
    why: "おつかいの終わる時刻を見ない",
    patches: {"game/reducer": [["if (e.endsAt > now)", "if (false)"]]},
    red: [checks[2].name],
  },
  recipe: {
    why: "レシピを持っているかを見ない",
    patches: {"game/reducer": [["if (!next.recipes.includes(r.slug))", "if (false)"]]},
    red: [checks[3].name],
  },
  stove: {
    why: "かまどが開いているかを見ない",
    patches: {"game/reducer": [["if (!opened(island).has(act.stove))", "if (false)"]]},
    red: [checks[4].name],
  },
  seed: {
    why: "答えに山札を混ぜる",
    patches: {"game/reducer": [["rev: life.rev,", "rev: life.rev, deck: life.deck,"]]},
    red: [checks[5].name],
  },
  deck: {
    why: "めくった枚数を進めない",
    patches: {"game/reducer": [["d.drawn += haul.cards.length;", "d.drawn += 0;"]]},
    red: [checks[6].name],
  },
  wear: {
    why: "持たせる大きさの幅を見ない",
    patches: {"game/reducer": [["!within(w.s, rules_gen_1.WEAR_RANGE.s)", "false"]]},
    red: [checks[7].name],
  },
  gate: {
    why: "出す前の関所を開けっぱなしにする",
    patches: {"game/http": [["return process.env.GAME_OPEN === \"1\";", "return true;"]]},
    red: [checks[8].name],
  },
  open: {
    why: "まとめるたびに開いた時刻を作り直す",
    patches: {"game/reducer": [["const open = Object.assign({}, prevOpen);", "const open = {};"]]},
    red: [checks[9].name],
  },
  tutorial: {
    why: "はじめの1回を使ったかを見ない",
    patches: {"game/reducer": [["if (!next.tutorial[k])", "if (false)"]]},
    red: [checks[10].name],
  },
  cooked: {
    why: "作ったことがあるかを見ずに持たせる",
    patches: {"game/reducer": [[
      "if (d !== null && !(((_e = next.cooked[d]) !== null && _e !== void 0 ? _e : 0) >= 1))",
      "if (false)",
    ]]},
    red: [checks[11].name],
  },
  held: {
    why: "持たせてもキャラクターへ写さない",
    patches: {"game/http": [['=== "wear" && deps.syncHeld', '=== "nope" && deps.syncHeld']]},
    red: [checks[12].name],
  },
  coins: {
    why: "レシピ屋でコインの残りを見ない",
    patches: {"game/reducer": [["if (next.coins < price)", "if (false)"]]},
    red: [checks[13].name],
  },
};

await runAll({
  title: "島のくらしの口（遊び）",
  checks,
  breaks,
  envOf,
  mustPass: 10,
});
