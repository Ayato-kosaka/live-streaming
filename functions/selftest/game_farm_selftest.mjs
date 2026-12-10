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
 * 1. 手持ちの作物を1つ植えると袋から1つ減り、待ち時間（`growMinutes`）のあと `FARM.yield` 個になって返る
 * 2. 待ち時間の前の収穫は `not-done`、何も書かない
 * 3. ふさがっている区画に植えると `busy`、何も書かない（二重に植えない）
 * 4. 種の袋の無い作物は `no-seed`。作物が無い・肥料が無いのに植えると `no-material`、何も書かない（G-112）
 * 5. 開いていない区画は `field-closed`。島クエスト（始まってからの収穫の個数）が届いたら次のまとめで開く（G-117〜G-120）
 * 6. 肥料はコインで買い、コインが足りなければ `coins`、持てる数を超えれば `limit`（何も書かない）
 * 7. 収穫は島で1回だけ、個数で数える（同じ操作の番号の2度目は何も足さない。G-117）
 * 8. 野菜を分ける前の袋（`m:veg`）は、分けたあとの野菜に配り直して読む
 * 9. 肥料を使った区画は、種と何回目で豊作が決まり、豊作なら `FARM.bumper` 個
 * 10. 種の袋は園芸のレベルが届いてから、コインで1度だけ買える（`locked`・`coins`・`owned`。G-112）
 * 11. 売店は素材・作物・料理を `stallSellPrice` で買い取る。1人1日 `STALL.sellPerDay` 個まで（G-123）
 * 11b. 買い取りで受け取るコインは、1人1日 `STALL.sellCoins` まで。超える1個は売れない（G-124）
 * 12. 収穫で園芸の経験値。図鑑に初めて載った作物は +`DISCOVERY_XP`。レベルの時短は植えたときに決まる（G-110・G-115）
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
      if (!job || job.endsAt - job.startedAt !== R.growMinutes(WHEAT, 1) * MIN) return `待ち時間が違う ${why(p)}`;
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
    name: "4 種の袋が無ければ no-seed。作物が無い・肥料が無いのに植えると no-material、何も書かない",
    run: async (E) => {
      await E.me("Bearer a");
      const w0 = E.mark();
      const s = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: "tomato", fert: false});
      if (s.body.ok || s.body.why !== "no-seed") return `種 ${why(s)}`;
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      E.poke(E.pid(UID.a), (v) => {
        v.seeds = [...v.seeds, "tomato"];
      });
      const a = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: "tomato", fert: false});
      if (a.body.ok || a.body.why !== "no-material") return `作物 ${why(a)}`;
      const b = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: true});
      if (b.body.ok || b.body.why !== "no-material") return `肥料 ${why(b)}`;
      return E.wrote(w0) === 0 || `${E.wrote(w0)} 回書いた`;
    },
  },
  {
    name: "5 開いていない区画は field-closed。島クエストが届いたら次のまとめで開く",
    run: async (E) => {
      await E.me("Bearer a");
      const w0 = E.mark();
      const r = await E.act("Bearer a", {type: "farm.plant", field: "field-2", crop: WHEAT, fert: false});
      if (r.body.ok || r.body.why !== "field-closed") return why(r);
      if (E.wrote(w0)) return `${E.wrote(w0)} 回書いた`;
      /* まとめで島クエストが始まり、そのときの数を控える（始まる前の収穫は数えない） */
      E.poke(`gameIsland/${R.GAME_ISLAND}/shards/0`, (v) => {
        v.harvests = {[WHEAT]: 50};
      });
      const start = await E.call("GET", "/game/island");
      if (start.body.base?.["field-2"]?.[`c:${WHEAT}`] !== 50) return `始まりの数を控えない ${why(start)}`;
      if (start.body.open["field-2"] !== undefined) return `始まる前の収穫で開いた ${why(start)}`;
      const f2 = R.FIELDS.find((f) => f.id === "field-2");
      const goal = R.questGoal(f2.needs[0], start.body.people["field-2"]);
      E.poke(`gameIsland/${R.GAME_ISLAND}/shards/0`, (v) => {
        v.harvests = {[WHEAT]: 50 + goal};
      });
      E.clock.t += 60_000;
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
      /* 作物は個数で数える（G-117） */
      return E.harvests() === h1.body.got.cards.length || `島の数え ${E.harvests()}`;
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
  {
    name: "10 種の袋は園芸のレベルが届いてから、コインで1度だけ（locked・coins・owned）",
    run: async (E) => {
      await E.me("Bearer a");
      const crop = R.cropOrder().find((c) => R.cropLevel(c) > 1);
      const price = R.seedPrice(crop);
      E.poke(E.pid(UID.a), (v) => {
        v.coins = price;
      });
      const w0 = E.mark();
      const lock = await E.act("Bearer a", {type: "seed.buy", crop});
      if (lock.body.ok || lock.body.why !== "locked") return `レベルの前に買えた ${why(lock)}`;
      if (E.wrote(w0)) return "断ったのに書いた";
      E.poke(E.pid(UID.a), (v) => {
        v.xp = {...v.xp, farm: R.LEVEL_XP[R.cropLevel(crop) - 1]};
        v.coins = price - 1;
      });
      const poor = await E.act("Bearer a", {type: "seed.buy", crop});
      if (poor.body.ok || poor.body.why !== "coins") return `コインが足りないのに買えた ${why(poor)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = price * 2;
      });
      const ok = await E.act("Bearer a", {type: "seed.buy", crop});
      if (!ok.body.ok || !ok.body.me.seeds.includes(crop) || ok.body.me.coins !== price) return `買えない ${why(ok)}`;
      const again = await E.act("Bearer a", {type: "seed.buy", crop});
      if (again.body.ok || again.body.why !== "owned" || again.body.me.coins !== price) return `2度買えた ${why(again)}`;
      return true;
    },
  },
  {
    name: "11 売店は素材・作物・料理を買い取る。1人1日 STALL.sellPerDay 個まで",
    run: async (E) => {
      await E.me("Bearer a");
      /* 数の上限だけを見る（いちばん安い料理を1皿と作物で、コインの上限 `STALL.sellCoins` には届かない数にする） */
      const dish = `d:${[...R.GAME_RECIPES].sort((x, y) => R.stallSellPrice(`d:${x.slug}`) - R.stallSellPrice(`d:${y.slug}`))[0].slug}`;
      const key = `m:${WHEAT}`;
      const p = R.stallSellPrice(key);
      if (p * (1 + R.STALL.sellPerDay) > R.STALL.sellCoins || p * (R.STALL.sellPerDay - 1) + R.stallSellPrice(dish) > R.STALL.sellCoins) {
        return `前提が崩れた（作物 ${p}・料理 ${R.stallSellPrice(dish)} コインで、数より先にコインの上限 ${R.STALL.sellCoins} に当たる）`;
      }
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 0;
        v.bag = {[key]: R.STALL.sellPerDay + 5, [dish]: 1};
      });
      const first = await E.act("Bearer a", {type: "stall.sell", key, n: 1});
      if (!first.body.ok || first.body.me.coins !== p) return `作物を売れない ${why(first)}`;
      const w0 = E.mark();
      const over = await E.act("Bearer a", {type: "stall.sell", key, n: R.STALL.sellPerDay});
      if (over.body.ok || over.body.why !== "limit") return `上限を超えて売れた ${why(over)}`;
      if (E.wrote(w0)) return "断ったのに書いた";
      const a = await E.act("Bearer a", {type: "stall.sell", key: dish, n: 1});
      if (!a.body.ok || a.body.me.coins !== p + R.stallSellPrice(dish) || a.body.me.bag[dish] !== undefined) return `料理を売れない ${why(a)}`;
      const w1 = E.mark();
      const none = await E.act("Bearer a", {type: "stall.sell", key: dish, n: 1});
      if (none.body.ok || none.body.why !== "no-material") return `無いものを売れた ${why(none)}`;
      if (E.wrote(w1)) return "断ったのに書いた";
      const b = await E.act("Bearer a", {type: "stall.sell", key, n: R.STALL.sellPerDay - 2});
      if (!b.body.ok || b.body.me.stall.sellLeft !== 0) return `残りの数が違う ${why(b)}`;
      return true;
    },
  },
  {
    name: "11b 買い取りで受け取るコインは、1人1日 STALL.sellCoins まで。超える1個は売れない",
    run: async (E) => {
      await E.me("Bearer a");
      const top = [...R.GAME_RECIPES].sort((x, y) => R.stallSellPrice(`d:${y.slug}`) - R.stallSellPrice(`d:${x.slug}`))[0];
      const dish = `d:${top.slug}`;
      const each = R.stallSellPrice(dish);
      const fit = Math.floor(R.STALL.sellCoins / each);
      if (fit < 1 || fit + 1 > R.STALL.sellPerDay) return `前提が崩れた（1皿 ${each}・上限 ${R.STALL.sellCoins}）`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 0;
        v.bag = {[dish]: fit + 1};
      });
      const a = await E.act("Bearer a", {type: "stall.sell", key: dish, n: fit});
      if (!a.body.ok || a.body.me.coins !== each * fit) return `上限までが売れない ${why(a)}`;
      if (a.body.me.stall.sellCoinsLeft !== R.STALL.sellCoins - each * fit) return `残りのコインが違う ${why(a)}`;
      const w0 = E.mark();
      const over = await E.act("Bearer a", {type: "stall.sell", key: dish, n: 1});
      if (over.body.ok || over.body.why !== "limit" || over.body.me.bag[dish] !== 1) return `上限を超えて売れた ${why(over)}`;
      if (E.wrote(w0)) return "断ったのに書いた";
      return true;
    },
  },
  {
    name: "12 収穫で園芸の経験値。初めての作物は図鑑に載って +DISCOVERY_XP。時短は植えたときのレベル",
    run: async (E) => {
      await E.me("Bearer a");
      E.poke(E.pid(UID.a), (v) => {
        v.bag = {...v.bag, [`m:${WHEAT}`]: 4};
      });
      const grow = async () => {
        const p = await E.act("Bearer a", {type: "farm.plant", field: "field-1", crop: WHEAT, fert: false});
        if (!p.body.ok) return [p, null];
        const job = p.body.me.farm["field-1"];
        E.clock.t = job.endsAt;
        return [p, await E.act("Bearer a", {type: "farm.harvest", field: "field-1"})];
      };
      const [, h1] = await grow();
      if (!h1?.body.ok) return `1回目 ${why(h1)}`;
      if (h1.body.got.xp?.farm !== R.farmXp(WHEAT) + R.DISCOVERY_XP || !(h1.body.got.found ?? []).includes(`c:${WHEAT}`)) return `初めての経験値 ${why(h1)}`;
      if (h1.body.me.dex[`c:${WHEAT}`] === undefined) return `図鑑に載らない ${why(h1)}`;
      const [, h2] = await grow();
      if (h2.body.got.xp?.farm !== R.farmXp(WHEAT) || h2.body.got.found) return `2回目の経験値 ${why(h2)}`;
      const top = R.HOBBIES.find((h) => h.id === "farm").max;
      E.poke(E.pid(UID.a), (v) => {
        v.xp = {...v.xp, farm: R.LEVEL_XP[top - 1]};
      });
      const [p3] = await grow();
      const job = p3.body.me.farm["field-1"];
      if (job.endsAt - job.startedAt !== R.growMinutes(WHEAT, top) * MIN) return `時短が効かない ${why(p3)}`;
      return R.growMinutes(WHEAT, top) < R.growMinutes(WHEAT, 1) || "表の時短が0";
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
  seedLock: {
    why: "種の袋を、園芸のレベルの前に売る",
    patches: {"game/reducer": [["if (lv(\"farm\") < (0, rules_gen_1.cropLevel)(act.crop))", "if (false)"]]},
    red: [C(10)],
  },
  noSeed: {
    why: "種の袋が無い作物も植えられる",
    patches: {"game/reducer": [["if (!next.seeds.includes(act.crop))\n                return no(\"no-seed\");", ""]]},
    red: [C(4)],
  },
  sellDay: {
    why: "買い取りの1日の数（STALL.sellPerDay）を見ない",
    patches: {"game/reducer": [["if (sold + act.n > rules_gen_1.STALL.sellPerDay)", "if (false)"]]},
    red: [C(11)],
  },
  sellCoins: {
    why: "買い取りの1日のコイン（STALL.sellCoins）を見ない",
    patches: {"game/reducer": [["if (paid + coins > rules_gen_1.STALL.sellCoins)", "if (false)"]]},
    red: [C("11b")],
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
