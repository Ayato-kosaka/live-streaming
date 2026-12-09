/**
 * **島のくらし（ゲーム）の畑の口が、決まりどおりに動くか（決定の記録 0060）。**
 *
 *     node functions/selftest/game_farm_selftest.mjs
 *     BREAK=early node functions/selftest/game_farm_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/http.js` → `store.js` → `reducer.js` を、偽の Firestore（`game_harness.mjs`）で叩く。
 *
 * 1. 手持ちの作物を1つ植えると袋から1つ減り、待ち時間（`cropMinutes`）のあと `FARM.yield` 個になって返る
 * 2. 待ち時間の前の収穫は `not-done`、何も書かない
 * 3. ふさがっている区画に植えると `busy`、何も書かない（二重に植えない）
 * 4. 作物が無い・肥料が無いのに植えると `no-material`、何も書かない
 * 5. 開いていない区画は `field-closed`。島じゅうの収穫の回数が条件に届いたら使える
 * 6. 肥料はコインで買い、コインが足りなければ `coins`、持てる数を超えれば `limit`（何も書かない）
 * 7. 収穫は島で1回だけ数える（同じ操作の番号の2度目は何も足さない）
 * 8. 野菜を分ける前の袋（`m:veg`）は、分けたあとの野菜に配り直して読む
 * 9. 肥料を使った区画は、種と何回目で豊作が決まり、豊作なら `FARM.bumper` 個
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写しで回し直して、狙った確かめだけが赤くなるかを見る。
 */

import {UID, blind, build, caller, fixedCrypto, load, makeDb, runAll} from "./game_harness.mjs";

build();

const T0 = Date.UTC(2026, 11, 9, 3, 0, 0);
const MIN = 60_000;
/**
 * 山札の種（口の乱数は `fixedCrypto` で決まった並びにする）。種を毎回引くと、9 の豊作が
 * 20回で 0 回か 20 回になる種（0.08%）に当たった回だけ落ちる。この種は 20回で豊作 5 回
 */
const SEED = 904042528;

process.env.GAME_OPEN = "1";
delete process.env.GAME_ADS_MOCK;
delete process.env.GAME_TESTERS;

const R = load("game/rules.gen", {holder: {}});
if (!R.FIELDS?.length || !R.CROPS?.length) blind("rules.gen に畑が無い");

/**
 * 読み込み直して、まっさらの島を1つ作る。
 * @param {object} patches 細工
 * @return {object} 叩く道具一式
 */
function envOf(patches) {
  const holder = {};
  const fdb = makeDb();
  holder.db = fdb.db;
  const http = load("game/http", {holder, patches, stubs: {crypto: fixedCrypto(SEED)}});
  const clock = {t: T0};
  const {call} = caller(http, clock);
  let n = 0;
  const op = () => `op-${String(++n).padStart(6, "0")}`;
  const act = (tok, body, id = op()) => call("POST", "/game/act", tok, {op: id, ...body});
  const me = (tok) => call("GET", "/game/me", tok);
  const pid = (uid) => `gamePlayers/${R.GAME_ISLAND}_${uid}`;
  const doc = (p) => fdb.docs.get(p)?.v;
  const poke = (p, f) => {
    const d = fdb.docs.get(p) ?? {v: {}, ver: 0};
    f(d.v);
    fdb.docs.set(p, {v: d.v, ver: d.ver + 1000});
  };
  const mark = () => fdb.stats.writes.length;
  const wrote = (from) => fdb.stats.writes.slice(from)
    .filter((p) => /^game(Players|Island|Listings)\//.test(p)).length;
  /* 島じゅうの収穫の回数（数え札の全部を足す） */
  const harvests = () => {
    let total = 0;
    for (const [p, d] of fdb.docs) {
      if (!p.startsWith(`gameIsland/${R.GAME_ISLAND}/shards/`)) continue;
      for (const v of Object.values(d.v.harvests ?? {})) total += Number(v) || 0;
    }
    return total;
  };
  return {fdb, clock, call, op, act, me, pid, doc, poke, mark, wrote, harvests};
}

const why = (r) => `${r.status} ${JSON.stringify(r.body).slice(0, 200)}`;
const WHEAT = "flour";

const checks = [
  {
    name: "1 植えると1つ減り、待ち時間のあと FARM.yield 個になって返る",
    run: async (E) => {
      await E.me("Bearer a");
      const had = E.doc(E.pid(UID.a)).bag[`m:${WHEAT}`];
      const p = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: false});
      if (!p.body.ok) return `植えられない ${why(p)}`;
      if (p.body.me.bag[`m:${WHEAT}`] !== had - 1) return `袋が減らない ${why(p)}`;
      const job = p.body.me.farm["field-1"];
      if (!job || job.endsAt - job.startedAt !== R.cropMinutes(WHEAT) * MIN) return `待ち時間が違う ${why(p)}`;
      E.clock.t += R.cropMinutes(WHEAT) * MIN;
      const h = await E.act("Bearer a", {type: "farm.harvest", field: "field-1"});
      if (!h.body.ok) return `収穫できない ${why(h)}`;
      if (h.body.me.bag[`m:${WHEAT}`] !== had - 1 + R.FARM.yield) return `返る数が違う ${why(h)}`;
      return h.body.me.farm["field-1"] === null || `区画が空かない ${why(h)}`;
    },
  },
  {
    name: "2 待ち時間の前の収穫は not-done、何も書かない",
    run: async (E) => {
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: false});
      E.clock.t += R.cropMinutes(WHEAT) * MIN - 1;
      const w0 = E.mark();
      const h = await E.act("Bearer a", {type: "farm.harvest", field: "field-1"});
      if (h.body.ok || h.body.why !== "not-done") return why(h);
      return E.wrote(w0) === 0 || `${E.wrote(w0)} 回書いた`;
    },
  },
  {
    name: "3 ふさがっている区画に植えると busy、何も書かない",
    run: async (E) => {
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: false});
      const w0 = E.mark();
      const r = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: false});
      if (r.body.ok || r.body.why !== "busy") return why(r);
      return E.wrote(w0) === 0 || `${E.wrote(w0)} 回書いた`;
    },
  },
  {
    name: "4 作物が無い・肥料が無いのに植えると no-material、何も書かない",
    run: async (E) => {
      await E.me("Bearer a");
      const w0 = E.mark();
      const a = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: "tomato", fert: false});
      if (a.body.ok || a.body.why !== "no-material") return `作物 ${why(a)}`;
      const b = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: true});
      if (b.body.ok || b.body.why !== "no-material") return `肥料 ${why(b)}`;
      return E.wrote(w0) === 0 || `${E.wrote(w0)} 回書いた`;
    },
  },
  {
    name: "5 開いていない区画は field-closed。島の収穫の回数が届いたら使える",
    run: async (E) => {
      await E.me("Bearer a");
      const w0 = E.mark();
      const r = await E.act("Bearer a", {type: "farm.plant", field: "field-2", crop: WHEAT, fert: false});
      if (r.body.ok || r.body.why !== "field-closed") return why(r);
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      const goal = R.FIELDS.find((f) => f.id === "field-2").goal.count;
      E.poke(`gameIsland/${R.GAME_ISLAND}/shards/0`, (v) => {
        v.harvests = {[WHEAT]: goal};
      });
      const isl = await E.call("GET", "/game/island");
      if (isl.body.open["field-2"] !== E.clock.t) return `開かない ${why(isl)}`;
      const ok = await E.act("Bearer a", {type: "farm.plant", field: "field-2", crop: WHEAT, fert: false});
      return ok.body.ok || `開いたのに使えない ${why(ok)}`;
    },
  },
  {
    name: "6 肥料はコインで買う。足りなければ coins、持てる数を超えれば limit",
    run: async (E) => {
      await E.me("Bearer a");
      const price = R.fertilizerPrice();
      const coins0 = E.doc(E.pid(UID.a)).coins;
      const b = await E.act("Bearer a", {type: "fert.buy", n: 1});
      if (!b.body.ok || b.body.me.fert !== 1 || b.body.me.coins !== coins0 - price) return `買えない ${why(b)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 0;
      });
      const w0 = E.mark();
      const c = await E.act("Bearer a", {type: "fert.buy", n: 1});
      if (c.body.ok || c.body.why !== "coins") return `コイン ${why(c)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 100_000;
        v.fert = R.FARM.fertilizer.maxHold;
      });
      const w1 = E.mark();
      const l = await E.act("Bearer a", {type: "fert.buy", n: 1});
      if (l.body.ok || l.body.why !== "limit") return `上限 ${why(l)}`;
      return E.wrote(w0) - E.wrote(w1) === 0 && E.wrote(w1) === 0 || "断ったのに書いた";
    },
  },
  {
    name: "6b 売店は素材だけを、めやすの値段で、1人1日 STALL.perDay 個まで売る（6-2）。料理は売らない・足りなければ coins・超えれば limit",
    run: async (E) => {
      await E.me("Bearer a");
      const key = `m:${WHEAT}`;
      const price = R.stallPrice(key);
      if (price !== Math.max(1, Math.round(R.itemValue(key) * R.STALL.priceRate))) return `値段 ${price}`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 100_000;
      });
      const bag0 = E.doc(E.pid(UID.a)).bag[key] ?? 0;
      const b = await E.act("Bearer a", {type: "stall.buy", key, n: 3});
      if (!b.body.ok || b.body.me.coins !== 100_000 - price * 3 || b.body.me.bag[key] !== bag0 + 3) return `買えない ${why(b)}`;
      if (b.body.me.stall?.left !== R.STALL.perDay - 3) return `残り ${why(b)}`;
      /* 料理は売らない（形で断る） */
      const dish = await E.act("Bearer a", {type: "stall.buy", key: `d:${R.GAME_RECIPES[0].slug}`, n: 1});
      if (dish.body.ok || dish.status < 400) return `料理が買えた ${why(dish)}`;
      const w0 = E.mark();
      const over = await E.act("Bearer a", {type: "stall.buy", key, n: R.STALL.perDay - 2});
      if (over.body.ok || over.body.why !== "limit") return `上限 ${why(over)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 0;
      });
      const c = await E.act("Bearer a", {type: "stall.buy", key, n: 1});
      if (c.body.ok || c.body.why !== "coins") return `コイン ${why(c)}`;
      if (E.wrote(w0)) return "断ったのに書いた";
      /* 朝4時を過ぎれば、また買える */
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 100_000;
      });
      E.clock.t += 24 * 60 * MIN;
      const d2 = await E.act("Bearer a", {type: "stall.buy", key, n: R.STALL.perDay});
      return d2.body.ok || `次の日に買えない ${why(d2)}`;
    },
  },
  {
    name: "7 収穫は島で1回だけ数える（同じ番号の2度目は何も足さない）",
    run: async (E) => {
      await E.me("Bearer a");
      await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: false});
      E.clock.t += R.cropMinutes(WHEAT) * MIN;
      const h1 = await E.act("Bearer a", {type: "farm.harvest", field: "field-1"}, "op-harvest-1");
      if (!h1.body.ok) return why(h1);
      const bag1 = E.doc(E.pid(UID.a)).bag[`m:${WHEAT}`];
      const h2 = await E.act("Bearer a", {type: "farm.harvest", field: "field-1"}, "op-harvest-1");
      if (!h2.body.ok) return `2度目が断られた ${why(h2)}`;
      if (E.doc(E.pid(UID.a)).bag[`m:${WHEAT}`] !== bag1) return "2度目で袋が増えた";
      return E.harvests() === 1 || `島の数え ${E.harvests()}`;
    },
  },
  {
    name: "8 野菜を分ける前の袋（m:veg）は、分けたあとの野菜に配り直して読む",
    run: async (E) => {
      await E.me("Bearer a");
      E.poke(E.pid(UID.a), (v) => {
        v.bag = {...v.bag, "m:veg": 5};
      });
      const r = await E.me("Bearer a");
      const bag = r.body.bag;
      if ("m:veg" in bag) return `前の鍵が残る ${why(r)}`;
      const split = ["onion", "carrot", "potato", "paprika", "garlic"].reduce((a, k) => a + (bag[`m:${k}`] ?? 0), 0);
      return split === 5 || `配り直した数 ${split}`;
    },
  },
  {
    name: "9 肥料を使った区画は、種と何回目で豊作が決まる",
    run: async (E) => {
      await E.me("Bearer a");
      E.poke(E.pid(UID.a), (v) => {
        v.fert = 20;
        v.bag = {...v.bag, [`m:${WHEAT}`]: 40};
      });
      const seed = E.doc(E.pid(UID.a)).deck.seed;
      let bumpers = 0;
      for (let i = 0; i < 20; i++) {
        const p = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: true});
        if (!p.body.ok) return `植えられない ${why(p)}`;
        E.clock.t += R.cropMinutes(WHEAT) * MIN;
        const h = await E.act("Bearer a", {type: "farm.harvest", field: "field-1"});
        if (!h.body.ok) return `収穫できない ${why(h)}`;
        const want = R.harvestYield(seed, i, true);
        if (h.body.got.cards.length !== want) return `${i} 回目: ${h.body.got.cards.length} 個（決まりは ${want}）`;
        if (want === R.FARM.bumper) bumpers += 1;
      }
      return bumpers > 0 && bumpers < 20 || `20回で豊作 ${bumpers} 回（くじが動いていない）`;
    },
  },
];

const C = (no) => {
  const c = checks.find((x) => x.name.startsWith(`${no} `));
  if (!c) blind(`確かめ ${no} が無い`);
  return c.name;
};

const breaks = {
  early: {
    why: "収穫の時刻を見ない",
    patches: {"game/reducer": [["if (job.endsAt > now)\n                return no(\"not-done\");", ""]]},
    red: [C(2)],
  },
  busy: {
    why: "ふさがっている区画を見ない",
    patches: {"game/reducer": [["if (next.farm[act.field])\n                return no(\"busy\");", ""]]},
    red: [C(3)],
  },
  closed: {
    why: "区画が開いているかを見ない",
    patches: {"game/reducer": [["if (!opened(island).has(act.field))\n                return no(\"field-closed\");", ""]]},
    red: [C(5)],
  },
  stall: {
    why: "売店の1日の数（STALL.perDay）を見ない（6-2）",
    patches: {"game/reducer": [["if (used + act.n > rules_gen_1.STALL.perDay)", "if (false)"]]},
    red: [C("6b")],
  },
  hold: {
    why: "肥料の持てる数を見ない",
    patches: {"game/reducer": [["if (next.fert + act.n > rules_gen_1.FARM.fertilizer.maxHold)", "if (false)"]]},
    red: [C(6)],
  },
};

await runAll({
  title: "島のくらしの口（畑）",
  checks,
  breaks,
  envOf,
  mustPass: 6,
});
