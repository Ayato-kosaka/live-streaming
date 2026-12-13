/**
 * **島のくらし（ゲーム）の口が、遊びの決まりどおりに動くか（#1633）。**
 *
 *     node functions/selftest/game_play_selftest.mjs
 *     BREAK=dedupe node functions/selftest/game_play_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 決まりは `docs/island-game.md`（G-20〜G-27・G-30〜G-33・G-90〜G-96。第2版は G-108〜G-127）。
 * 本物の `lib/game/http.js` → `store.js` → `reducer.js` を、偽の Firestore
 * （`game_harness.mjs`。取引はぶつかるとやり直す）で叩く。時計は口に渡す。
 *
 * 1. はじめての人に `STARTER` と最初のレシピと、はじめのジュエル（`SKIP.starterJewels`）。2度目は配らない
 * 2. 同じ操作の番号の2度目は、前の結果を返して何も書かない（G-92）
 * 3. できる前に受け取ると `not-done`、何も書かない
 * 4. レシピが無ければ `no-recipe`
 * 4b. 調理の時間はクッキングのレベルの時短で縮み、経験値は基準の時間で入る。初めての料理は図鑑に載って +`DISCOVERY_XP`
 *     （G-110・G-115）
 * 5. 開いていないかまどは `stove-closed`。島クエストが届いたら次のまとめで開く（G-120）
 * 6. 山札の種は、どの答えにも出ない（G-21）
 * 7. 持ち帰りはサーバーが決める。山札を順にめくり、送った値は使わない（G-90）
 * 8. 形の違う要求は 400 `bad-request`、1日の枠も使わず何も書かない（G-95）
 * 9. 出す前の関所（`GAME_OPEN`）。あやとと試しの人だけ。誰でも読む2本は開いたまま
 * 10. 島の開きは1分に1回まとめ、一度開いたものは閉じない（G-33・G-93）。施設の島クエストは始まったまとめの数から数える
 * 11. 案内の時短は、はじめのジュエルで行う。前の出どころ `tutorial` は形の違う要求（400）。
 *     案内の印（`Me.tutorial`）は、その用事を一度受け取ると消える（G-50・G-86。0051 決定5）
 * 12. 持たせられるのは、一度自分で作った料理だけ（G-27）
 * 13. レシピ屋は、クッキングのレベルが届くまで `locked`。値段は `recipePrice`。足りなければ `coins`（G-113）
 * 14. 持たせたら、本人のキャラクターへ写す道を1回だけ呼ぶ（決定の記録 0057）
 * 15. 描いたキャラクターの無い人も `wear` は通る（あやとの決まった姿に持つ）。写す道は呼ばない（写す先が無い）。
 *     持っている人は通って、写す道を呼ぶ。引き当ては本物の `wardrobe.ts`（G-28 を改めた。決定の記録 0070）
 * 16. はじめのジュエルは、同時に2通の「はじめて」が来ても1件だけ（くらしも1回だけ作る）
 * 17. くらしの書類だけを作り直しても、はじめのジュエルは配り直さない
 * 18. 名所は島で最初の受け取りのまとめに置かれ、置かれてからの数（料理の皿数・おつかいの長さごとの回数・作物の個数）で建つ。
 *     置いたまとめで、中身の鍵ごとの「置かれたときの数」（`base`）と直近7日に遊んだ人数（`people`）を控え、
 *     要る数は人数の係数を掛けたもの。置いた日には建たない。控えは一度書いたら変えない（G-117〜G-121）
 * 19. おつかいを受け取ると、島でその長さを1回だけ数える（出しただけでは数えない。共同クエストの中身）
 * 20. おつかい鶏の数だけ同時に出せる。鶏を省くと空いている鶏へ出し、終わった鶏から受け取る。鶏ごとに時短できる（G-120）
 * 21. 行ける冒険の長さは野鳥冒険のレベルで決まる（`locked`）。受け取ると経験値。上がったレベルは `got.up` で1回（G-108・G-111）
 * 22. 第1版の書類（おつかいの1本・注文・棚）は、1羽目の鶏の用事に読み替え、書き戻さない（決定の記録 0068）
 * 23. 島の開きは、切り替えの目印（`gameConfig/switch`）が Ver.4 のときだけ `v4: true` を足す。無い・`v3` では
 *     1字も変えない（ログインしていない人の画面が、どちらの島を描くかに読む。#1713）
 * 24. **止めているあいだ**（目印が `stop`・`check`・壊れた目印）は、いまの版の口が全部 503 `maintenance`。
 *     遊ぶ口（me・act・市場・運営のジュエル）は1日の枠を使わず、遊びの書類に1字も書かない。誰でも読む2本も保守中で、
 *     CDN に置かない。目印を `v3` に戻すと、同じ人が止めた前の続きから遊べる（緊急停止 2026-12-13。VM-8）
 * 25. 目印が `v4` のとき、いまの版の遊ぶ口は 503 `maintenance`（Ver.4 の書類にいまの版の形で書かない）。
 *     誰でも読む2本は開いたまま（V3 への落ち込みで、Ver.4 の書類を書き換えない）
 * 26. 入口で目印を読んだあと、取引の前に目印が `stop` に替わっても、その取引は1字も書かずに 503（取引の中で読み直す）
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
  return {http, fdb, clock, call, quota, deps, op, act, me, pid, doc, poke, mark, wrote, wroteTo, held};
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
      if (!eq(b.hens, {"hen-1": null}) || b.errand !== null) return `おつかい鶏 ${why(r)}`;
      if (!eq(b.seeds, R.starterSeeds()) || !eq(b.xp, {errand: 0, farm: 0, cook: 0, pet: 0})) return `種・経験値 ${why(r)}`;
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
    name: "4b 調理はクッキングのレベルの時短で縮み、経験値は基準の時間で入る。初めての料理は図鑑に載る",
    run: async (E) => {
      await E.me("Bearer a");
      const first = await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      const j1 = first.body.me.stoves["stove-1"];
      if (j1.endsAt - j1.startedAt !== R.cookMinutes(BREAD, 1) * MIN) return `レベル1の時間 ${why(first)}`;
      E.clock.t = j1.endsAt;
      const c1 = await E.act("Bearer a", {type: "cook.collect", stove: "stove-1"});
      if (c1.body.got?.xp?.cook !== R.cookXp(BREAD) + R.DISCOVERY_XP || !eq(c1.body.got.found, [`d:${BREAD}`])) {
        return `初めての料理の経験値・図鑑 ${why(c1)}`;
      }
      const top = R.HOBBIES.find((h) => h.id === "cook").max;
      E.poke(E.pid(UID.a), (v) => {
        v.xp = {...v.xp, cook: R.LEVEL_XP[top - 1]};
        v.bag = {...v.bag, "m:flour": 4};
      });
      const fast = await E.act("Bearer a", {type: "cook.start", stove: "stove-1", slug: BREAD});
      const j2 = fast.body.me.stoves["stove-1"];
      if (j2.endsAt - j2.startedAt !== R.cookMinutes(BREAD, top) * MIN) return `時短が効かない ${why(fast)}`;
      if (!(R.cookMinutes(BREAD, top) < R.cookMinutes(BREAD, 1))) return "表の時短が0";
      E.clock.t = j2.endsAt;
      const c2 = await E.act("Bearer a", {type: "cook.collect", stove: "stove-1"});
      return (c2.body.got?.xp?.cook === R.cookXp(BREAD) && !c2.body.got.found) ||
        `時短しても経験値は基準の時間で入る ${why(c2)}`;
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
      /* まとめで島クエストが始まり、そのときの皿数を控える。届いたら次のまとめで開く */
      const begin = await E.call("GET", "/game/island");
      const need = R.findFacility("stove-2").needs[0];
      const goal = R.questGoal(need, begin.body.people["stove-2"]);
      E.poke(`gameIsland/${R.GAME_ISLAND}/shards/0`, (v) => {
        v.cooks = {[BREAD]: goal};
      });
      E.clock.t += 60_000;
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
      /* 経験値と図鑑（G-110）は 21 が見る。ここは持ち帰りの3つだけ */
      const haulOf = (g) => ({cards: g?.cards, coins: g?.coins, ...(g?.rare ? {rare: g.rare} : {})});
      const h1 = R.errandHaul(seed, 0, 0, "s");
      const x1 = rareOf(0, {});
      if (!eq(haulOf(r1.body.got), {cards: h1.cards, coins: h1.coins, ...x1})) return `1回目 ${why(r1)}`;
      await E.act("Bearer a", {type: "errand.start", tier: "s"});
      E.clock.t += 15 * MIN;
      const r2 = await E.act("Bearer a", {type: "errand.collect"});
      const h2 = R.errandHaul(seed, h1.cards.length, 1, "s");
      const x2 = rareOf(1, x1.rare ? {[x1.rare]: 1} : {});
      if (!eq(haulOf(r2.body.got), {cards: h2.cards, coins: h2.coins, ...x2})) return `2回目（山札の次） ${why(r2)}`;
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
        {op, type: "errand.start", tier: "s", hen: "hen-9"},
        {op, type: "pet.walk", d: 1e9},
        {op, type: "seed.buy", crop: "no-such-crop"},
        {op, type: "stall.sell", key: "r:gear", n: 1},
        /* 第1版で外した操作（届ける・注文。決定の記録 0068）は、形の違う要求 */
        {op, type: "deliver", plot: "sofia-cathedral", slug: BREAD, n: 1},
        {op, type: "order", i: 0, slug: BREAD},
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
      if (a.body.cooks[BREAD] !== 5 || a.body.at !== t1) return why(a);
      /* 始まったまとめの皿数を控える。始まる前の皿では開かない */
      if (a.body.base?.["stove-2"]?.["d:*"] !== 5 || a.body.open["stove-2"] !== undefined) return `始まりの控え ${why(a)}`;
      const goal = R.questGoal(R.findFacility("stove-2").needs[0], a.body.people["stove-2"]);
      E.poke(shard, (v) => {
        v.cooks = {[BREAD]: 5 + goal};
      });
      E.clock.t += 30_000;
      const b = await E.call("GET", "/game/island");
      if (b.body.cooks[BREAD] !== 5 || b.body.at !== t1) return `1分たたずにまとめ直した ${why(b)}`;
      E.clock.t += 31_000;
      const t2 = E.clock.t;
      const c = await E.call("GET", "/game/island");
      if (c.body.at !== t2 || c.body.open["stove-2"] !== t2) return `届いたのに開かない ${why(c)}`;
      /* 開いたら次の施設の島クエストがすぐ始まる */
      if (c.body.base?.["stove-3"] === undefined) return `次の施設が始まらない ${why(c)}`;
      /* 数え直しで減っても（札が消えた日など）、開いたものは閉じない */
      E.poke(shard, (v) => {
        v.cooks = {[BREAD]: 1};
      });
      E.clock.t += 61_000;
      const d = await E.call("GET", "/game/island");
      if (d.body.at !== E.clock.t || d.body.cooks[BREAD] !== 1) return `まとめ直さない ${why(d)}`;
      if (d.body.open["stove-2"] !== t2 || d.body.base["stove-2"]["d:*"] !== 5) return `閉じた・時刻か控えが動いた ${why(d)}`;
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
    name: "15 キャラクターの無い人も wear は通る（写さない）。持っている人は通って写す（G-28 を改めた）",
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
          const r = await E.act(tok, {type: "wear", wear: w});
          if (r.status !== 200 || !r.body.ok) return `${tok} が持てない ${why(r)}`;
          if (r.body.me?.wear?.dish !== w.dish) return `${tok} の持ち物が ${r.body.me?.wear?.dish}（${w.dish} のはず）`;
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
      /* 持っている人に写す道を呼ぶことは、14 が見る */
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
    name: "18 名所は最初の受け取りのまとめに置かれ、置かれてからの数で建つ。置かれたときの数と人数は一度書いたら変えない",
    run: async (E) => {
      /* 料理・小のおつかい・作物を1つずつ中身に持つ、最初に置かれる名所 */
      const plot = R.plotOrder()[0];
      const needs = plot?.needs ?? [];
      const dish = needs.find((n) => n.kind === "dish" && n.slug);
      const errand = needs.find((n) => n.kind === "errand" && n.tier === "s");
      const crop = needs.find((n) => n.kind === "crop" && n.crop);
      if (needs.length !== 3 || !dish || !errand || !crop) {
        return blind(`${plot?.id} の中身が、料理・小のおつかい・作物の3つでない（確かめの前提が崩れた）`);
      }
      const shard = `gameIsland/${R.GAME_ISLAND}/shards/4`;
      const HAD = 50;
      /* 遊んだ人: 直近7日に3人、8日前に1人（数えない） */
      const active = {u1: T0 - DAY, u2: T0 - 2 * DAY, u3: T0 - 6 * DAY, u4: T0 - 8 * DAY};
      const fill = (n, more = {}) => (v) => {
        v.cooks = {[dish.slug]: n[0]};
        v.errands = {s: n[1], l: HAD};
        v.harvests = {[crop.crop]: n[2]};
        v.active = {...active, ...more};
      };
      /* 置いた時刻（`PLACED_KEY`）は中身の鍵ではないので、数の突き合わせから外す */
      const same = (x, y) => eq(Object.entries(x ?? {}).filter(([k]) => k !== R.PLACED_KEY).sort(), Object.entries(y).sort());
      const had = {[R.needKey(dish)]: HAD, [R.needKey(errand)]: HAD, [R.needKey(crop)]: HAD};
      E.poke(shard, fill([HAD, HAD, HAD]));
      const t1 = E.clock.t;
      const a = await E.call("GET", "/game/island");
      if (a.body.first !== t1) return `最初の受け取りのまとめを控えない ${why(a)}`;
      if (!same(a.body.base?.[plot.id], had)) return `置かれたときの数を鍵ごとに控えない ${why(a)}`;
      if (a.body.base[plot.id][R.PLACED_KEY] !== t1) return `置いた時刻を控えない ${why(a)}`;
      if (a.body.people?.[plot.id] !== 3) return `置かれたときの人数（直近7日の3人）を控えない ${why(a)}`;
      if (a.body.open[plot.id] !== undefined) return `置いた日に建った ${why(a)}`;
      if (JSON.stringify(a.body).includes("u1")) return `遊んだ人の uid が答えに出た ${why(a)}`;
      const g = (n) => R.questGoal(n, 3);
      /* 料理と作物は届き、小のおつかいが1回足りない（大のおつかいは小の中身を埋めない）。人が増えても、控えた人数は変わらない */
      E.poke(shard, fill([HAD + g(dish), HAD + g(errand) - 1, HAD + g(crop)], {u5: T0, u6: T0, u7: T0}));
      E.poke(shard, (v) => {
        v.errands.l = HAD + 10;
      });
      E.clock.t += 61_000;
      const b = await E.call("GET", "/game/island");
      if (b.body.at !== E.clock.t) return `まとめ直さない ${why(b)}`;
      if (b.body.open[plot.id] !== undefined) return `小のおつかいが1回足りないのに建った ${why(b)}`;
      if (!same(b.body.base[plot.id], had) || b.body.people[plot.id] !== 3) {
        return `置かれたときの数・人数が動いた ${why(b)}`;
      }
      E.poke(shard, fill([HAD + g(dish), HAD + g(errand), HAD + g(crop)]));
      E.clock.t += 61_000;
      const t3 = E.clock.t;
      const c = await E.call("GET", "/game/island");
      if (c.body.open[plot.id] !== t3) return `中身が届いたのに建たない ${why(c)}`;
      /* 数え直しで減っても、置かれたときの数は動かない（建ったものが閉じないのは 10 が見る） */
      E.poke(shard, fill([1, 1, 1]));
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
    name: "13 レシピ屋はクッキングのレベルが届くまで locked。値段は recipePrice、足りなければ coins",
    run: async (E) => {
      await E.me("Bearer a");
      const slug = R.recipeOrder().find((x) => R.recipeLevel(x) === 2 && !R.findRecipe(x).starter);
      if (!slug) return blind("クッキングのレベル2で並ぶレシピが無い（確かめの前提が崩れた）");
      const price = R.recipePrice(slug);
      E.poke(E.pid(UID.a), (v) => {
        v.coins = 10_000;
        v.xp = {...v.xp, cook: R.LEVEL_XP[1] - 1};
      });
      const w0 = E.mark();
      const r0 = await E.act("Bearer a", {type: "recipe.buy", slug});
      if (r0.body.ok || r0.body.why !== "locked") return `レベルが足りないのに買えた ${why(r0)}`;
      if (E.wrote(w0)) return `断ったのに ${E.wrote(w0)} 回書いた`;
      /* レベルに届いた。コインは足りない */
      E.poke(E.pid(UID.a), (v) => {
        v.coins = price - 1;
        v.xp = {...v.xp, cook: R.LEVEL_XP[1]};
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
    name: "20 おつかい鶏の数だけ同時に出せる。省くと空いている鶏へ、終わった鶏から受け取る。鶏ごとに時短できる",
    run: async (E) => {
      /* 2羽目の鶏が開いた島（まとめの控えを直に置く） */
      E.poke(`gameIsland/${R.GAME_ISLAND}`, (v) => {
        v.open = {"hen-2": T0 - DAY};
        v.rolledAt = T0;
      });
      await E.me("Bearer a");
      const a = await E.act("Bearer a", {type: "errand.start", tier: "s"});
      const b = await E.act("Bearer a", {type: "errand.start", tier: "s"});
      if (!a.body.ok || !b.body.ok || !b.body.me.hens["hen-1"] || !b.body.me.hens["hen-2"]) return `2羽で出せない ${why(b)}`;
      const w0 = E.mark();
      const c = await E.act("Bearer a", {type: "errand.start", tier: "s"});
      if (c.body.ok || c.body.why !== "busy") return `3本目が出た ${why(c)}`;
      const d = await E.act("Bearer a", {type: "errand.start", tier: "s", hen: "hen-1"});
      if (d.body.ok || d.body.why !== "busy") return `出かけている鶏に重ねた ${why(d)}`;
      const closed = await E.act("Bearer a", {type: "errand.start", tier: "s", hen: "hen-3"});
      if (closed.body.ok) return `開いていない鶏で出せた ${why(closed)}`;
      if (E.wrote(w0)) return `断ったのに ${E.wrote(w0)} 回書いた`;
      /* 2羽目だけをジュエルで終わらせる。省いた受け取りは、終わった鶏から */
      const k = await E.act("Bearer a", {type: "skip", job: "hen-2", source: "jewel"});
      if (!k.body.ok || k.body.me.hens["hen-2"].endsAt !== E.clock.t || k.body.me.hens["hen-1"].endsAt === E.clock.t) {
        return `鶏ごとに時短できない ${why(k)}`;
      }
      const g1 = await E.act("Bearer a", {type: "errand.collect"});
      if (!g1.body.ok || g1.body.me.hens["hen-2"] !== null || !g1.body.me.hens["hen-1"]) return `終わった鶏から受け取らない ${why(g1)}`;
      const g2 = await E.act("Bearer a", {type: "errand.collect"});
      if (g2.body.ok || g2.body.why !== "not-done") return `まだの鶏を受け取れた ${why(g2)}`;
      E.clock.t += 15 * MIN;
      const g3 = await E.act("Bearer a", {type: "errand.collect", hen: "hen-1"});
      return (g3.body.ok && eq(g3.body.me.hens, {"hen-1": null, "hen-2": null})) || `鶏を選んで受け取れない ${why(g3)}`;
    },
  },
  {
    name: "21 冒険の長さは野鳥冒険のレベルで決まる（locked）。受け取ると経験値。上がったレベルは got.up で1回",
    run: async (E) => {
      await E.me("Bearer a");
      const w0 = E.mark();
      const m0 = await E.act("Bearer a", {type: "errand.start", tier: "m"});
      if (m0.body.ok || m0.body.why !== "locked") return `レベル1で中冒険に出た ${why(m0)}`;
      if (E.wrote(w0)) return `断ったのに ${E.wrote(w0)} 回書いた`;
      /* レベル2まであと1 */
      E.poke(E.pid(UID.a), (v) => {
        v.xp = {...v.xp, errand: R.LEVEL_XP[1] - 1};
      });
      await E.act("Bearer a", {type: "errand.start", tier: "s"});
      E.clock.t += 15 * MIN;
      const c = await E.act("Bearer a", {type: "errand.collect"});
      const found = (c.body.got?.found ?? []).length;
      const gained = R.errandXp("s") + found * R.DISCOVERY_XP;
      if (c.body.got?.xp?.errand !== gained) return `経験値 ${why(c)}`;
      /* 初めて持ち帰った素材の図鑑の分で、2つ上がることもある */
      const level = R.hobbyLevel("errand", R.LEVEL_XP[1] - 1 + gained);
      if (level < 2 || !eq(c.body.got.up, [{hobby: "errand", level}])) return `レベルが上がったと返さない ${why(c)}`;
      const m1 = await E.act("Bearer a", {type: "errand.start", tier: "m"});
      if (!m1.body.ok || m1.body.got?.up) return `中冒険に出られない・上がったと2度返す ${why(m1)}`;
      const j = m1.body.me.hens["hen-1"];
      return j.endsAt - j.startedAt === R.errandMinutes("m", level) * MIN || `中冒険の時間 ${why(m1)}`;
    },
  },
  {
    name: "22 第1版の書類（おつかいの1本・注文・棚）は、1羽目の鶏の用事に読み替え、書き戻さない",
    run: async (E) => {
      await E.me("Bearer a");
      E.poke(E.pid(UID.a), (v) => {
        delete v.hens;
        v.errand = {tier: "s", startedAt: T0, endsAt: T0 + 15 * MIN};
        v.orders = {day: "2026-12-08", done: []};
        v.shelf = [BREAD];
      });
      const r = await E.me("Bearer a");
      if (!eq(r.body.hens, {"hen-1": {tier: "s", startedAt: T0, endsAt: T0 + 15 * MIN}})) return `鶏の用事に読み替えない ${why(r)}`;
      E.clock.t += 15 * MIN;
      const c = await E.act("Bearer a", {type: "errand.collect"});
      if (!c.body.ok) return `受け取れない ${why(c)}`;
      const doc = E.doc(E.pid(UID.a));
      return (!("errand" in doc) && !("orders" in doc) && !("shelf" in doc) && eq(doc.hens, {})) ||
        `第1版の欄が残る ${JSON.stringify(doc).slice(0, 200)}`;
    },
  },
  {
    name: "23 島の開きは、切り替えの目印が Ver.4 のときだけ v4: true を足す。無い・v3 では1字も変えない",
    run: async (E) => {
      const SW = "gameConfig/switch";
      const plain = await E.call("GET", "/game/island");
      if (plain.status !== 200 || "v4" in plain.body) return `目印が無いのに足した ${why(plain)}`;
      /* 切り替えの前の段（`v3`）は、いまの島のまま（止める段は 24） */
      /* 誰でも読む2本は目印を30秒控える（`GATE_CACHE_MS`）ので、替えるたびに控えの外まで時計を進める。
         まとめ直しの時刻（`at`）は1分ごとに進むので、比べるのは中身 */
      const pass = () => {
        E.clock.t += 31_000;
      };
      const body = (b) => {
        const {at: _at, ...rest} = b;
        return rest;
      };
      for (const mode of ["v3"]) {
        E.poke(SW, (v) => {
          v.mode = mode;
        });
        pass();
        const r = await E.call("GET", "/game/island");
        if ("v4" in r.body) return `${mode} で足した ${why(r)}`;
        if (!eq(body(r.body), body(plain.body))) return `${mode} で島の開きが変わった ${why(r)}`;
      }
      E.poke(SW, (v) => {
        v.mode = "v4";
      });
      pass();
      const on = await E.call("GET", "/game/island");
      if (on.body.v4 !== true) return `Ver.4 で足さない ${why(on)}`;
      /* 足すのは目印だけ。島の開きの中身は同じ */
      const {v4: _v4, ...rest} = on.body;
      if (!eq(body(rest), body(plain.body))) return `Ver.4 で島の開きが変わった ${why(on)}`;
      if (!String(on.headers["Cache-Control"]).includes("s-maxage=60")) return `CDN ${JSON.stringify(on.headers)}`;
      /* 目印を戻すと、戻る（配らずに切り替えを戻せる） */
      E.poke(SW, (v) => {
        v.mode = "v3";
      });
      pass();
      const back = await E.call("GET", "/game/island");
      return !("v4" in back.body) || `戻しても足したまま ${why(back)}`;
    },
  },
  {
    name: "24 止めているあいだ（stop・check・壊れた目印）は、いまの版の口が全部 503 maintenance で、枠を使わず何も書かない。v3 に戻すと続きから遊べる",
    run: async (E) => {
      const SW = "gameConfig/switch";
      /* 止める前に遊んでいる人（おつかいを出している最中） */
      await E.me("Bearer a");
      const s0 = await E.act("Bearer a", {type: "errand.start", tier: "s"});
      if (!s0.body.ok) return `止める前に遊べない ${why(s0)}`;
      const before = JSON.stringify(E.doc(E.pid(UID.a)));
      const sumQ = () => [...E.quota.values()].reduce((a, b) => a + b, 0);
      for (const mode of ["stop", "check", "v5"]) {
        E.poke(SW, (v) => {
          v.mode = mode;
        });
        /* 誰でも読む2本の控え（30秒）の外へ */
        E.clock.t += 31_000;
        const q0 = sumQ();
        const w0 = E.mark();
        const tries = [
          ["me", await E.me("Bearer a")],
          ["me（はじめての人）", await E.me("Bearer b")],
          ["act", await E.act("Bearer a", {type: "errand.collect"})],
          ["act（形の違う）", await E.call("POST", "/game/act", "Bearer a", {nope: 1})],
          ["市場", await E.call("POST", "/game/market", "Bearer a", {op: E.op(), type: "claim"})],
          ["運営のジュエル", await E.call("POST", "/game/jewels", "Bearer owner",
            {op: E.op(), uid: UID.a, n: 5, source: "operator"})],
          ["名乗らない me", await E.call("GET", "/game/me")],
          ["島の開き", await E.call("GET", "/game/island")],
          ["売り台", await E.call("GET", "/game/market")],
        ];
        for (const [what, r] of tries) {
          if (r.status !== 503 || r.body.ok !== false || r.body.why !== "maintenance") return `${mode} の${what}が通った ${why(r)}`;
          if (r.body.me) return `${mode} の${what}がくらしを返した`;
        }
        const pub = tries.filter(([w]) => w === "島の開き" || w === "売り台").map(([, r]) => r);
        for (const r of pub) {
          if (!String(r.headers["Cache-Control"]).includes("no-store")) return `${mode} の保守中を CDN に置く ${JSON.stringify(r.headers)}`;
        }
        if (E.wrote(w0)) return `${mode} で遊びの書類に書いた ${E.fdb.stats.writes.slice(w0).join(",")}`;
        if (sumQ() !== q0) return `${mode} で1日の枠を使った`;
        if (JSON.stringify(E.doc(E.pid(UID.a))) !== before) return `${mode} で持ち物が変わった`;
        if (E.doc(E.pid(UID.b))) return `${mode} ではじめての人のくらしを作った`;
      }
      /* 止めているあいだに時間がたっても、戻すと続きから（用事は戻ったときのまま受け取れる） */
      E.clock.t += 3 * DAY;
      E.poke(SW, (v) => {
        v.mode = "v3";
      });
      const back = await E.act("Bearer a", {type: "errand.collect"});
      if (!back.body.ok) return `戻しても続きから遊べない ${why(back)}`;
      const isl = await E.call("GET", "/game/island");
      return isl.status === 200 || `戻しても島の開きが保守中 ${why(isl)}`;
    },
  },
  {
    name: "25 目印が v4 のとき、いまの版の遊ぶ口は 503 maintenance で何も書かない。誰でも読む2本は開いたまま",
    run: async (E) => {
      await E.me("Bearer a");
      const before = JSON.stringify(E.doc(E.pid(UID.a)));
      E.poke("gameConfig/switch", (v) => {
        v.mode = "v4";
      });
      const w0 = E.mark();
      const sumQ = () => [...E.quota.values()].reduce((a, b) => a + b, 0);
      const q0 = sumQ();
      for (const r of [
        await E.me("Bearer a"),
        await E.act("Bearer a", {type: "errand.start", tier: "s"}),
        await E.call("POST", "/game/market", "Bearer a", {op: E.op(), type: "claim"}),
        await E.call("POST", "/game/jewels", "Bearer owner", {op: E.op(), uid: UID.a, n: 5, source: "operator"}),
      ]) {
        if (r.status !== 503 || r.body.why !== "maintenance") return `v4 でいまの版の口が通った ${why(r)}`;
      }
      if (E.wrote(w0) || sumQ() !== q0) return "v4 でいまの版の口が書いた・枠を使った";
      if (JSON.stringify(E.doc(E.pid(UID.a))) !== before) return "v4 で持ち物が変わった";
      const isl = await E.call("GET", "/game/island");
      const board = await E.call("GET", "/game/market");
      if (isl.status !== 200 || isl.body.v4 !== true) return `v4 の島の開き ${why(isl)}`;
      return board.status === 200 || `v4 の売り台 ${why(board)}`;
    },
  },
  {
    name: "26 入口で目印を読んだあと、取引の前に stop に替わっても、その取引は1字も書かずに 503",
    run: async (E) => {
      await E.me("Bearer a");
      const before = JSON.stringify(E.doc(E.pid(UID.a)));
      /* 1日の枠を数えたところ（入口の目印のあと・取引の前）で、目印を止める */
      const take = E.deps.takeQuota;
      E.deps.takeQuota = async (...a) => {
        E.poke("gameConfig/switch", (v) => {
          v.mode = "stop";
        });
        return take(...a);
      };
      const w0 = E.mark();
      const r = await E.act("Bearer a", {type: "errand.start", tier: "s"});
      if (r.status !== 503 || r.body.why !== "maintenance") return `取引が通った ${why(r)}`;
      const m = await E.call("POST", "/game/market", "Bearer a", {op: E.op(), type: "claim"});
      if (m.status !== 503 || m.body.why !== "maintenance") return `市場の取引が通った ${why(m)}`;
      if (E.wrote(w0)) return `書いた ${E.fdb.stats.writes.slice(w0).join(",")}`;
      return JSON.stringify(E.doc(E.pid(UID.a))) === before || "持ち物が変わった";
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
    /* 16 も赤くなる: 同時の2通のあとのほうが、くらしを作り直す。22 も: 読むたびに作り直すので、第1版の用事を読み替える前に消える */
    red: [C(1), C(16), C(22)],
  },
  dedupe: {
    why: "同じ操作の番号を見ない",
    patches: {"game/reducer": [
      ["const hit = life.ops.find((o) => o.op === act.op);", "const hit = undefined;"],
    ]},
    red: [C(2)],
  },
  notdone: {
    why: "おつかいの終わる時刻を見ない",
    patches: {"game/reducer": [["if (e.endsAt > now)", "if (false)"]]},
    /* 20 も赤くなる: まだの鶏を受け取れてしまう */
    red: [C(3), C(20)],
  },
  recipe: {
    why: "レシピを持っているかを見ない",
    patches: {"game/reducer": [["if (!next.recipes.includes(r.slug))", "if (false)"]]},
    red: [C(4)],
  },
  cookspeed: {
    why: "調理の時間に、クッキングのレベルの時短を当てない",
    patches: {"game/reducer": [["(0, rules_gen_1.cookMinutes)(r.slug, lv(\"cook\"))", "(0, rules_gen_1.cookMinutes)(r.slug, 1)"]]},
    red: [C("4b")],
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
    patches: {"game/rules.gen": [["const open = Object.assign({}, prev.open);", "const open = {};"]]},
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
      "if (d !== null && !((next.cooked[d] || 0) >= 1) &&",
      "if (false &&",
    ]]},
    red: [C(12)],
  },
  held: {
    why: "持たせてもキャラクターへ写さない",
    patches: {"game/http": [[
      "const worn = (act === null || act === void 0 ? void 0 : act.type) === \"wear\" ||",
      "const worn = (act === null || act === void 0 ? void 0 : act.type) === \"nope\" ||",
    ]]},
    red: [C(14)],
  },
  coins: {
    why: "レシピ屋でコインの残りを見ない",
    patches: {"game/reducer": [["if (next.coins < price)", "if (false)"]]},
    red: [C(13)],
  },
  locked: {
    why: "レシピ屋で、クッキングのレベルを見ない",
    patches: {"game/reducer": [["if (lv(\"cook\") < (0, rules_gen_1.recipeLevel)(act.slug))", "if (false)"]]},
    red: [C(13)],
  },
  nochar: {
    why: "キャラクターの無い人の持ち物も、写す道へ回す（写す側の守りを外す）",
    patches: {"game/http": [[" && character !== false)", ")"]]},
    red: [C(15)],
  },
  nocharwear: {
    why: "前の決まりに戻して、キャラクターの無い人の wear を断る",
    patches: {"game/reducer": [["const d = act.wear.dish;", "if (env.character !== true) return no(\"no-character\"); const d = act.wear.dish;"]]},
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
    why: "共同クエストを島の累計で数える（始まったときの数を引かない）",
    patches: {"game/rules.gen": [[
      "return { now: from === undefined ? 0 : Math.max(0, total - ((_a = from[k]) !== null && _a !== void 0 ? _a : total)), goal: questGoal(n, people) };",
      "return { now: total, goal: questGoal(n, people) };",
    ]]},
    /* 10 も赤くなる: 始まる前の皿で施設が開く */
    red: [C(10), C(18)],
  },
  baseonce: {
    why: "まとめるたびに、置かれたときの数を書き直す",
    patches: {"game/reducer": [["for (const [id, b] of Object.entries(prevBase))\n        base[id] = Object.assign({}, b);", ""]]},
    /* 5・10 も赤くなる: 施設の始まりの数も書き直すので、届いても開かない */
    red: [C(5), C(10), C(18)],
  },
  errandcount: {
    why: "受け取ったおつかいを、島で数えない",
    patches: {"game/reducer": [["effects.push({ kind: \"errand\", tier: e.tier });", ""]]},
    /* 18 は数え札を直に書くので赤くならない */
    red: [C(19)],
  },
  people: {
    why: "置かれたときの、直近7日に遊んだ人数を数えない",
    patches: {"game/reducer": [["if (t > now - ACTIVE_MS)\n            active += 1;", "if (false)\n            active += 1;"]]},
    red: [C(18)],
  },
  henbusy: {
    why: "出かけている鶏に、次のおつかいを重ねる",
    patches: {"game/reducer": [["if (next.hens[hen])\n                return no(\"busy\");", ""]]},
    red: [C(20)],
  },
  errandlock: {
    why: "冒険の長さに、野鳥冒険のレベルを見ない",
    patches: {"game/reducer": [["if (level < (0, rules_gen_1.errandLevel)(t.id))", "if (false)"]]},
    red: [C(21)],
  },
  levelup: {
    why: "上がったレベルを返さない",
    patches: {"game/reducer": [["if (up.length)\n        got.up = up;", ""]]},
    red: [C(21)],
  },
  oldfields: {
    why: "第1版の欄を書き戻す",
    patches: {"game/store": [["for (const k of OLD_FIELDS)\n        delete rest[k];", ""]]},
    red: [C(22)],
  },
  v4any: {
    why: "切り替えの目印の段を見ずに、読めたら Ver.4 とみなす",
    patches: {"game/store": [[
      "    if (sw.mode === \"v3\")\n        return \"v3\";\n    if (sw.mode === \"v4\")\n        return \"v4\";\n    return \"paused\";",
      "    return \"v4\";",
    ]]},
    red: [C(23), C(24)],
  },
  v4never: {
    why: "目印が Ver.4 でも、島の開きに足さない",
    patches: {"game/http": [["res.json(gate === \"v4\" ? Object.assign({}, isl, { v4: true }) : isl);", "res.json(isl);"]]},
    red: [C(23), C(25)],
  },
  readsOpen: {
    why: "止めているあいだも、誰でも読む2本（島の開き・売り台）を開いたままにする",
    patches: {"game/http": [["if (gate === \"paused\") {", "if (false) {"]]},
    red: [C(24)],
  },
  playOpen: {
    why: "いまの版の遊ぶ口の入口で、目印を見ない（取引の中の読み直しだけ残す）",
    patches: {"game/http": [["if ((await (0, store_1.gate3)()) !== \"v3\") {", "if (false) {"]]},
    red: [C(24), C(25)],
  },
  txOnce: {
    why: "取引の中で目印を読み直さない（入口で読んだだけ）",
    patches: {"game/store": [
      ["        await mustPlay3(tx);\n        const snap = await tx.get(ref);", "        const snap = await tx.get(ref);"],
      ["        await mustPlay3(tx);\n        const lRef", "        const lRef"],
    ]},
    red: [C(26)],
  },
};

await runAll({
  title: "島のくらしの口（遊び）",
  checks,
  breaks,
  envOf,
  mustPass: 10,
});
