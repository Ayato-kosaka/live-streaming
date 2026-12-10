/**
 * ペット屋・着せ替えの2枠（ペット1＋品1）・おつかいのめずらしい品の口を、偽の Firestore で叩いて確かめる
 * （決定の記録 0061。`docs/island-game.md` の G-ペット）。
 *
 * 1. コインが足りなければ `coins`。何も変わらない
 * 2. 買える。値段は口が `PETS` から引く。2度目は `owned`（二重に買えない）。同じ操作の番号の2度目は、もう1度引かない
 * 3. 着せ替えのペットは、買ったものだけ。買ったペットは連れられる
 * 4. 着せ替えの品は、作った料理か、持っているめずらしい品だけ
 * 5. めずらしい品は、おつかいの引きが当たった回に1つ（持っていない品から）。素材とコインの数は変わらない
 * 6. ペットとめずらしい品は市場に出せない（売る口が無い）
 * 7. 描いたキャラクターの無い人は迎えられない
 * 8. 満腹度は連れて歩いた距離だけ減る。受けるのは前の報告からの時間 × 歩く速さまで。0% で病気になり、
 *    着せ替えから外れ、連れて歩けない（G-125・G-127）
 * 9. ご飯は、連れている子に自分で作ったことのある料理を1皿。`PET.feedAt` を超えていれば full。
 *    あげると満腹度 +`PET.feedGain`、ペットの経験値（G-126）
 * 10. 病院代を払うと治り、満腹度 `PET.healFull` で戻る。足りなければ coins（G-127）
 * 12. 病院代は子ごとに違い、その子の値段の8割（G-127。あやと 2026-12-09）
 * 11. 歩いた距離（`pet.walk`）は1日の枠を `game-walk` で数え、ほかの操作の枠（`game-act`）を使わない
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写しで回し直して、狙った確かめだけが赤くなるかを見る。
 */

import {CHANNELS, UID, blind, build, caller, load, makeDb, runAll} from "./game_harness.mjs";

build();

const T0 = Date.UTC(2026, 11, 9, 3, 0, 0);
const MIN = 60_000;
const CHAR_A = "islandCharacter/selftestpetaaaaaaaaaaaaa";

process.env.GAME_OPEN = "1";
delete process.env.GAME_ADS_MOCK;
delete process.env.GAME_TESTERS;

const R = load("game/rules.gen", {holder: {}});
if (!R.PETS?.length || !R.RARE_ITEMS?.length) blind("rules.gen のペット・めずらしい品が読めない");
const CHEAP = R.PETS[0];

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
  const {call, deps, quota} = caller(http, clock);
  deps.syncHeld = async () => {};
  let n = 0;
  const op = () => `op-${String(++n).padStart(6, "0")}`;
  const act = (tok, body, o = op()) => call("POST", "/game/act", tok, {op: o, ...body});
  const me = (tok) => call("GET", "/game/me", tok);
  const pid = (uid) => `gamePlayers/${R.GAME_ISLAND}_${uid}`;
  const poke = (p, f) => {
    const d = fdb.docs.get(p) ?? {v: {}, ver: 0};
    f(d.v);
    fdb.docs.set(p, {v: d.v, ver: d.ver + 1000});
  };
  poke(CHAR_A, (v) => Object.assign(v, {channelId: CHANNELS["Bearer a"]}));
  return {clock, call, act, me, pid, poke, fdb, quota};
}

const why = (r) => `${r.status} ${JSON.stringify(r.body).slice(0, 220)}`;
const rich = async (E, coins) => {
  await E.me("Bearer a");
  E.poke(E.pid(UID.a), (v) => {
    v.coins = coins;
  });
};

const checks = [
  {
    name: "1 コインが足りなければ coins。何も変わらない",
    run: async (E) => {
      await rich(E, CHEAP.price - 1);
      const r = await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id});
      if (r.body.ok || r.body.why !== "coins") return `買えた ${why(r)}`;
      if (r.body.me.coins !== CHEAP.price - 1 || r.body.me.pets.length) return `変わった ${why(r)}`;
      return true;
    },
  },
  {
    name: "2 買える（値段は口が引く）。2度目は owned。同じ番号の2度目は引かない",
    run: async (E) => {
      await rich(E, CHEAP.price * 3);
      const r = await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id}, "op-same");
      if (!r.body.ok || r.body.got?.pet !== CHEAP.id) return `買えない ${why(r)}`;
      if (r.body.me.coins !== CHEAP.price * 2 || r.body.me.pets.join() !== CHEAP.id) return `数が違う ${why(r)}`;
      const dup = await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id}, "op-same");
      if (!dup.body.ok || dup.body.me.coins !== CHEAP.price * 2) return `同じ番号で2度引いた ${why(dup)}`;
      const again = await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id});
      if (again.body.ok || again.body.why !== "owned") return `2度買えた ${why(again)}`;
      if (again.body.me.coins !== CHEAP.price * 2 || again.body.me.pets.length !== 1) return `2度目で変わった ${why(again)}`;
      return true;
    },
  },
  {
    name: "3 着せ替えのペットは、買ったものだけ",
    run: async (E) => {
      await rich(E, CHEAP.price);
      const wear = {dish: null, x: 0.7, y: 0.6, s: 0.3, pet: CHEAP.id};
      const no = await E.act("Bearer a", {type: "wear", wear});
      if (no.body.ok) return `買っていないペットを連れた ${why(no)}`;
      await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id});
      const ok = await E.act("Bearer a", {type: "wear", wear});
      if (!ok.body.ok || ok.body.me.wear.pet !== CHEAP.id) return `買ったのに連れられない ${why(ok)}`;
      return true;
    },
  },
  {
    name: "4 着せ替えの品は、持っているめずらしい品なら持てる（持っていなければ断る）",
    run: async (E) => {
      await rich(E, 0);
      const rare = R.RARE_ITEMS[0].id;
      const wear = {dish: rare, x: 0.7, y: 0.6, s: 0.3, pet: null};
      const no = await E.act("Bearer a", {type: "wear", wear});
      if (no.body.ok) return `持っていない品を持てた ${why(no)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.rares = {[rare]: 1};
      });
      const ok = await E.act("Bearer a", {type: "wear", wear});
      if (!ok.body.ok || ok.body.me.wear.dish !== rare) return `持っている品を持てない ${why(ok)}`;
      return true;
    },
  },
  {
    name: "5 めずらしい品は、引きが当たった回に1つ。素材とコインの数は変わらない",
    run: async (E) => {
      await E.me("Bearer a");
      /* 大冒険の1回目で当たる種と、当たらない種を探す */
      let hit = -1;
      let miss = -1;
      for (let s = 1; s < 200000 && (hit < 0 || miss < 0); s++) {
        const r = R.rareRoll(s, 0, "l");
        if (r !== null && hit < 0) hit = s;
        if (r === null && miss < 0) miss = s;
      }
      if (hit < 0) return "当たる種が無い";
      const out = [];
      for (const seed of [hit, miss]) {
        E.poke(E.pid(UID.a), (v) => {
          v.deck = {seed, drawn: 0, count: 0};
          v.hens = {};
          v.rares = {};
          /* 大冒険は野鳥冒険のレベル `errandLevel("l")` から（G-111） */
          v.xp = {...v.xp, errand: R.LEVEL_XP[R.errandLevel("l") - 1]};
        });
        await E.act("Bearer a", {type: "errand.start", tier: "l"});
        E.clock.t += 481 * MIN;
        const r = await E.act("Bearer a", {type: "errand.collect"});
        if (!r.body.ok) return `受け取れない ${why(r)}`;
        const haul = R.errandHaul(seed, 0, 0, "l");
        if (r.body.got.cards.length !== haul.cards.length || r.body.got.coins !== haul.coins) return `持ち帰りが変わった ${why(r)}`;
        out.push([r.body.got.rare ?? null, Object.keys(r.body.me.rares).length]);
      }
      if (!out[0][0] || out[0][1] !== 1) return `当たりの回に品が無い ${JSON.stringify(out)}`;
      if (out[1][0] !== null || out[1][1] !== 0) return `外れの回に品が出た ${JSON.stringify(out)}`;
      return true;
    },
  },
  {
    name: "6 ペットとめずらしい品は市場に出せない",
    run: async (E) => {
      await rich(E, CHEAP.price);
      await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id});
      E.poke(E.pid(UID.a), (v) => {
        v.rares = {gear: 1};
      });
      for (const key of [`p:${CHEAP.id}`, "r:gear", "gear", CHEAP.id]) {
        const r = await E.call("POST", "/game/market", "Bearer a", {op: `op-m-${key}`, type: "list", key, lot: R.MARKET.lots[0], step: 0});
        if (r.body.ok) return `出せた ${key} ${why(r)}`;
      }
      return true;
    },
  },
  {
    name: "7 描いたキャラクターの無い人も、ペットを迎えて連れて歩ける（G-28 を改めた。あやと 2026-12-09）",
    run: async (E) => {
      const m = await E.me("Bearer b");
      if (m.body.character !== false) return `b の /me が character=${m.body.character}（確かめになっていない）`;
      E.poke(E.pid(UID.b), (v) => {
        v.coins = CHEAP.price * 4;
      });
      const r = await E.act("Bearer b", {type: "pet.buy", pet: CHEAP.id});
      if (!r.body.ok) return `迎えられない ${why(r)}`;
      if (r.body.me.coins !== CHEAP.price * 3 || !r.body.me.pets.includes(CHEAP.id)) return `払いか子が違う ${why(r)}`;
      const wear = {dish: null, x: 0.7, y: 0.6, s: 0.3, pet: CHEAP.id};
      const w = await E.act("Bearer b", {type: "wear", wear});
      return (w.body.ok && w.body.me.wear.pet === CHEAP.id) || `連れて歩けない ${why(w)}`;
    },
  },
  {
    name: "8 満腹度は歩いた距離だけ減る（時間 × 歩く速さまで）。0% で病気、着せ替えから外れる",
    run: async (E) => {
      await rich(E, CHEAP.price);
      await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id});
      const wear = {dish: null, x: 0.7, y: 0.6, s: 0.3, pet: CHEAP.id};
      await E.act("Bearer a", {type: "wear", wear});
      E.poke(E.pid(UID.a), (v) => {
        v.walkAt = E.clock.t;
      });
      /* 10秒で送れるのは 10 × WALK_SPEED まで（多く送っても切る） */
      E.clock.t += 10_000;
      const r = await E.act("Bearer a", {type: "pet.walk", d: R.WALK_SPEED * 300});
      const want = R.fullAfterWalk(R.PET.full, 10 * R.WALK_SPEED);
      if (!r.body.ok || r.body.me.petState[CHEAP.id].full !== want) return `時間で切っていない ${why(r)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.petState[CHEAP.id].full = 1;
      });
      E.clock.t += 300_000;
      const sick = await E.act("Bearer a", {type: "pet.walk", d: R.WALK_SPEED * 300});
      if (!sick.body.ok || sick.body.got?.sick !== true) return `0% で病気にならない ${why(sick)}`;
      if (sick.body.me.wear.pet !== null || !sick.body.me.petState[CHEAP.id].sick) return `連れたまま ${why(sick)}`;
      const back = await E.act("Bearer a", {type: "wear", wear});
      if (back.body.ok || back.body.why !== "sick") return `病気の子を連れられた ${why(back)}`;
      return true;
    },
  },
  {
    name: "9 ご飯は自分で作った料理を1皿。feedAt を超えていれば full。あげると満腹度とペットの経験値",
    run: async (E) => {
      await rich(E, CHEAP.price);
      await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id});
      await E.act("Bearer a", {type: "wear", wear: {dish: null, x: 0.7, y: 0.6, s: 0.3, pet: CHEAP.id}});
      const slug = R.GAME_RECIPES.find((x) => x.starter).slug;
      E.poke(E.pid(UID.a), (v) => {
        v.bag = {...v.bag, [`d:${slug}`]: 2};
      });
      const never = await E.act("Bearer a", {type: "pet.feed", slug});
      if (never.body.ok) return `作ったことのない料理をあげられた ${why(never)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.cooked = {[slug]: 1};
      });
      const full = await E.act("Bearer a", {type: "pet.feed", slug});
      if (full.body.ok || full.body.why !== "full") return `満腹なのにあげられた ${why(full)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.petState[CHEAP.id].full = 70;
      });
      const ok = await E.act("Bearer a", {type: "pet.feed", slug});
      if (!ok.body.ok || ok.body.me.petState[CHEAP.id].full !== R.fullAfterFeed(70)) return `あげられない ${why(ok)}`;
      if (ok.body.me.bag[`d:${slug}`] !== 1 || ok.body.got?.xp?.pet !== R.petFeedXp(slug)) return `皿か経験値が違う ${why(ok)}`;
      return true;
    },
  },
  {
    name: "10 病院代を払うと治り、満腹度 healFull で戻る。足りなければ coins",
    run: async (E) => {
      await rich(E, CHEAP.price);
      await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id});
      const fee = R.healPrice(CHEAP.id);
      E.poke(E.pid(UID.a), (v) => {
        v.petState[CHEAP.id] = {full: 0, sick: true};
        v.coins = fee - 1;
      });
      const no = await E.act("Bearer a", {type: "pet.heal", pet: CHEAP.id});
      if (no.body.ok || no.body.why !== "coins" || !no.body.me.petState[CHEAP.id].sick) return `払わずに治った ${why(no)}`;
      E.poke(E.pid(UID.a), (v) => {
        v.coins = fee;
      });
      const ok = await E.act("Bearer a", {type: "pet.heal", pet: CHEAP.id});
      const st = ok.body.me?.petState?.[CHEAP.id];
      if (!ok.body.ok || st.sick || st.full !== R.PET.healFull || ok.body.me.coins !== 0) return `治らない ${why(ok)}`;
      return true;
    },
  },
  {
    /* あやと 2026-12-09「動物病院は治す動物ごとに値段を変えて欲しい。8割とか？」。式は口の外（この確かめ）にも書いて、写しにしない */
    name: "12 病院代は子ごとに違い、その子の値段の8割（G-127）",
    run: async (E) => {
      const DEAR = R.PETS[R.PETS.length - 1];
      const fee = Math.round(DEAR.price * 0.8);
      if (fee === Math.round(CHEAP.price * 0.8)) return "値段の違う子が無い（確かめにならない）";
      /* ちょうど8割を持たせて治す。治って残りが 0 なら、払ったのはちょうど8割（足りないときの coins は 10 が見る） */
      await rich(E, fee);
      E.poke(E.pid(UID.a), (v) => {
        v.pets = [DEAR.id];
        v.petState = {[DEAR.id]: {full: 0, sick: true}};
      });
      const ok = await E.act("Bearer a", {type: "pet.heal", pet: DEAR.id});
      if (!ok.body.ok) return `ちょうど8割で治らない ${why(ok)}`;
      return ok.body.me.coins === 0 || `8割と違う額を払った（残り ${ok.body.me.coins}）`;
    },
  },
  {
    name: "11 歩いた距離は game-walk の枠で数え、ほかの操作の枠を使わない",
    run: async (E) => {
      await rich(E, CHEAP.price);
      await E.act("Bearer a", {type: "pet.buy", pet: CHEAP.id});
      await E.act("Bearer a", {type: "wear", wear: {dish: null, x: 0.7, y: 0.6, s: 0.3, pet: CHEAP.id}});
      const act0 = E.quota.get(`game-act_${UID.a}`) ?? 0;
      const walk0 = E.quota.get(`game-walk_${UID.a}`) ?? 0;
      for (let i = 0; i < 3; i++) {
        E.clock.t += 30_000;
        const r = await E.act("Bearer a", {type: "pet.walk", d: 10});
        if (!r.body.ok) return `歩けない ${why(r)}`;
      }
      const act1 = E.quota.get(`game-act_${UID.a}`) ?? 0;
      const walk1 = E.quota.get(`game-walk_${UID.a}`) ?? 0;
      if (act1 !== act0) return `操作の枠を ${act1 - act0} 使った`;
      return walk1 - walk0 === 3 || `歩いた枠が ${walk1 - walk0}`;
    },
  },
];

const breaks = {
  petChar: {
    why: "前の決まりに戻して、迎えるときにキャラクターの無い人を断る",
    patches: {
      "game/http": [["act.type) === \"wear\" ?", "act.type) === \"wear\" || (act && act.type === \"pet.buy\") ?"]],
      "game/reducer": [["if (next.pets.includes(p.id))", "if (!env.character) return no(\"no-character\"); if (next.pets.includes(p.id))"]],
    },
    red: [checks[6].name],
  },
  owned: {
    why: "2度目を断らない",
    patches: {"game/reducer": [["if (next.pets.includes(p.id))", "if (false)"]]},
    red: [checks[1].name],
  },
  coins: {
    why: "コインを見ない",
    patches: {"game/reducer": [["if (next.coins < p.price)", "if (false)"]]},
    red: [checks[0].name],
  },
  petWear: {
    why: "連れるペットが買ったものかを見ない",
    patches: {"game/reducer": [['if (pet !== null && !next.pets.includes(pet))', "if (false)"]]},
    red: [checks[2].name],
  },
  rareWear: {
    why: "持つ品に、持っていないめずらしい品を通す",
    patches: {"game/reducer": [["!((next.rares[d] || 0) >= 1)", "false"]]},
    red: [checks[3].name],
  },
  rareDrop: {
    why: "当たっても品を渡さない",
    patches: {"game/reducer": [["if (rare)\n                next.rares[rare.id]", "if (false)\n                next.rares[rare.id]"]]},
    red: [checks[4].name],
  },
  walkCap: {
    why: "歩いた距離を時間で切らない",
    patches: {"game/reducer": [["const d = Math.min(act.d, sec * rules_gen_1.WALK_SPEED);", "const d = act.d;"]]},
    red: [checks[7].name],
  },
  feedFull: {
    why: "満腹でもご飯をあげる",
    patches: {"game/reducer": [["if (st.full > rules_gen_1.PET.feedAt)", "if (false)"]]},
    red: [checks[8].name],
  },
  walkQuota: {
    why: "歩いた距離を、ほかの操作と同じ枠で数える",
    patches: {"game/http": [['=== "pet.walk" ? "game-walk" : "game-act"', '=== "pet.walk" ? "game-act" : "game-act"']]},
    red: [checks[11].name],
  },
  healFlat: {
    why: "病院代を子ごとに変えない（いちばん安い子の値段で決める）",
    patches: {"game/reducer": [["const price = (0, rules_gen_1.healPrice)(act.pet);", "const price = (0, rules_gen_1.healPrice)(rules_gen_1.PETS[0].id);"]]},
    red: [checks[10].name],
  },
  healCoins: {
    why: "病院代を見ない",
    patches: {"game/reducer": [["const price = (0, rules_gen_1.healPrice)(act.pet);\n            if (next.coins < price)", "const price = (0, rules_gen_1.healPrice)(act.pet);\n            if (false)"]]},
    red: [checks[9].name],
  },
};

await runAll({title: "ペット屋・着せ替えの2枠・めずらしい品（決定の記録 0061）", checks, breaks, envOf, mustPass: checks.length});
