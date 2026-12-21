/**
 * **島のくらし Ver.4 の趣味の画面に返す値（経験値の進み・レベルの梯子・島クエストの行・図鑑の数）が、仕様
 * （`docs/island-game-v4-screens.md` VU-21〜VU-23・VU-27、`docs/island-game-v4.md` V-C10-2・V-F02-1）どおりか。**
 *
 *     node functions/selftest/game_v4_hobby_selftest.mjs
 *     BREAK=city node functions/selftest/game_v4_hobby_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を読む（`game_harness.mjs`）。本番にも資格情報にも触らない。期待する値は、この見張りが
 * K（`k.gen`）・一覧（都市・レシピ・店・名所）・仕様の表から別に組む（返り値を作る関数の答えを写さない）。
 *
 * ## 足
 *
 * - HB-xp      5つの趣味の経験値の進み（累計・レベルの頭からの分・次までに要る分）が K-51 どおり。上限では要る分が 0。
 *              読み出し（`view4`）は5つとも進みと梯子を返す（まだ開いていない趣味の画面も開ける。VU-24）
 * - HB-travel  旅歩きの梯子: 都市と乗り物は K-25 の段に1つずつ・持ち帰る食材の上乗せは K-22 が増える段に、その数で
 * - HB-cook    クッキングの梯子: レシピ屋に並ぶレシピ（物語で開くレシピを除く）が段ごとに1つずつ・星の上限が K-52 の段に
 * - HB-gourmet 美食家の梯子: その章の島の店が、その店の料理の K-37 のいちばん早い段に1回だけ・星の上限が K-52 の段に
 * - HB-photo   名所写真家の梯子: その章の島の名所が K-39 の段（上限で頭打ち）に1つずつ
 * - HB-pet     ペットの梯子: いっしょに暮らせる子の数が K-48 の段に（レベル1を含む）
 * - HB-veil    行ったことのない店・撮っていない名所は、名前も絵も返さない（図鑑の影絵と同じ。V-E03-4・V-C06-2）
 * - CQ-row     島の発展の行が、趣味の画面の島クエストの札の結び付け（VU-23）・最大の数・帯の整数の分数を返す
 * - BK-n       図鑑の料理に作った皿数・珍品に持ち帰った数が付き、まだのもの（影絵）には付かない
 *
 * ## 対照（守りを1本外すと、狙った足だけが赤くなる）
 *
 * - xp      次までに要る分を、頭を引かずに累計で返す → HB-xp
 * - city    都市を1つ上の段に置く → HB-travel
 * - story   物語で開くレシピもレシピ屋の段に並べる → HB-cook
 * - veil    行ったことのない店の名前を返す → HB-veil
 * - pets    暮らせる数の増える段を、1つ上の段で見せる → HB-pet
 * - link    クッキングの札にショート編集所の行を結ぶ → CQ-row
 * - made    作っていない料理にも皿数の欄を付ける → BK-n
 */

import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {LIB, build, load, runAll} from "./game_harness.mjs";

build();

/**
 * `lib/` の1枚が読み込む `lib/` の名前を全部（自分を含む）。細工を、読み込みの道の中の名前にだけ渡すため。
 * @param {string} name `game/v4/engine` など
 * @param {Set<string>} seen 辿った名前
 * @return {Set<string>} 名前
 */
function closure(name, seen = new Set()) {
  if (seen.has(name)) return seen;
  seen.add(name);
  const file = join(LIB, `${name}.js`);
  const src = readFileSync(file, "utf8");
  for (const m of src.matchAll(/require\("(\.[^"]+)"\)/g)) {
    const abs = resolve(dirname(file), m[1]);
    closure(abs.slice(LIB.length + 1), seen);
  }
  return seen;
}
const only = (patches, names) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => names.has(k)));

const HV = "game/v4/hobbyview";
const COOP = "game/v4/coop";
const BOOK = "game/v4/bookview";
const ENGINE = "game/v4/engine";
/** 美食家の在庫は大きいので一式で1つだけ読み、ほかの読み込みに差す */
const STOCK = "game/v4/quiz.gen";

const cache = new Map();
/**
 * 細工を当てた一式を読む。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const stock = load(STOCK, {holder});
  const one = (name) => load(name, {holder, patches: only(patches, closure(name)), stubs: {[STOCK]: stock}});
  const parts = one("game/v4/parts");
  const en = one(ENGINE);
  const env = {
    en,
    reg: en.registry(parts.PARTS),
    hv: one(HV),
    co: one(COOP),
    bk: one(BOOK),
    K: load("game/v4/k.gen", {holder}).K,
    content: load("game/v4/content4", {holder}),
    cook: load("game/v4/cook", {holder}),
    gourmet: one("game/v4/gourmet"),
    photo: load("game/v4/photo", {holder}),
    chapter: load("game/v4/chapter", {holder}),
    stock,
  };
  cache.set(key, env);
  return env;
}

const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const ISL = "balkans";
const W = {island: ISL, landmarks: 1};
const UID = "uidSELFTESTHOBBYHOBBYHOBBYHO";
const ctx = (t) => ({uid: UID, now: t, world: W, seed: 7, op: "", place: "trial", ads: false});
const HOBBIES = ["travel", "cook", "gourmet", "photo", "pet"];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** 梯子の段 lv の、種類 kind の行 */
const at = (ladder, lv, kind) => (ladder.find((s) => s.level === lv)?.gains ?? []).filter((g) => g.kind === kind);
/** 梯子の段ごとの、種類 kind の数 */
const counts = (ladder, kind) => ladder.map((s) => s.gains.filter((g) => g.kind === kind).length);

/** レベルの上限 */
const capOf = (K) => K["K-51"].cap;
/** 累計 xp のレベル（K-51 の表。この見張りが別に読む） */
const lvOf = (K, xp) => {
  const {cum, cap} = K["K-51"];
  let lv = 1;
  for (let i = 1; i < cum.length && i < cap; i++) if (xp >= cum[i]) lv = i + 1;
  return lv;
};
/** 星の上限（K-52） */
const starAt = (K, lv) => {
  let c = 1;
  for (const [a, n] of K["K-52"].capByLevel) if (lv >= a) c = n;
  return Math.min(c, K["K-53"]);
};

const checks = [
  {
    name: "HB-xp",
    run(env) {
      const {cum} = env.K["K-51"];
      const cap = capOf(env.K);
      for (const xp of [0, 1, cum[1] - 1, cum[1], cum[2] + 7, cum[cap - 1] - 1, cum[cap - 1], cum[cap - 1] + 5000]) {
        for (const h of HOBBIES) {
          const got = env.hv.hobbyXp4({xp: {[h]: xp}}, h);
          const lv = lvOf(env.K, xp);
          const top = lv >= cap;
          const want = {xp, into: top ? 0 : xp - cum[lv - 1], need: top ? 0 : cum[lv] - cum[lv - 1], cap};
          if (!same(got, want)) return `${h} の xp ${xp}: ${JSON.stringify(got)}（${JSON.stringify(want)} のはず）`;
        }
      }
      const out = env.en.me4(null, ctx(T0), env.reg);
      if (out.kind !== "done") return `読み出しが ${out.kind}`;
      const s = out.s;
      s.xp = {...s.xp, cook: cum[2] + 3};
      s.hobbies = {travel: {at: T0, by: "level"}, cook: {at: T0, by: "level"}};
      const v = env.en.view4(s, ctx(T0), env.reg);
      for (const h of v.hobbies) {
        if (typeof h.into !== "number" || typeof h.need !== "number" || typeof h.xp !== "number") return `${h.id} に進みが無い`;
        /* まだ開いていない趣味の画面も開けるので、梯子は5つとも返す（VU-24・決定の記録 0105） */
        if (!Array.isArray(h.ladder) || h.ladder.length !== cap) return `${h.id} の梯子が無い（開いている: ${!!s.hobbies[h.id]}）`;
        if (h.open !== !!s.hobbies[h.id]) return `${h.id} の open が書類と合わない`;
      }
      const c = v.hobbies.find((h) => h.id === "cook");
      if (c.level !== 3 || c.into !== 3 || c.need !== cum[3] - cum[2]) return `読み出しのクッキングの進みが違う: ${JSON.stringify(c).slice(0, 80)}`;
      if (c.ladder.length !== cap || c.ladder[0].level !== 1) return "梯子がレベル1から上限までない";
      return true;
    },
  },
  {
    name: "HB-travel",
    run(env) {
      const L = env.hv.hobbyLadder4({}, "travel", W);
      const k = env.K["K-25"];
      for (let lv = 1; lv <= capOf(env.K); lv++) {
        const cities = env.content.CITIES4.filter((_, i) => k.cities[i] === lv).map((c) => c.id);
        if (!same(at(L, lv, "city").map((g) => g.id), cities)) return `Lv${lv} の都市が ${at(L, lv, "city").map((g) => g.id)}（${cities} のはず）`;
        const rides = Object.entries(k.vehicles).filter(([, v]) => v === lv).map(([r]) => r);
        if (!same(at(L, lv, "ride").map((g) => g.id).sort(), rides.sort())) return `Lv${lv} の乗り物が違う`;
        const b = env.K["K-22"].levelBonus;
        const up = lv >= 2 && b[lv - 1] > b[lv - 2];
        const carry = at(L, lv, "skill").filter((g) => g.id === "carry");
        if (up !== (carry.length === 1)) return `Lv${lv} の持ち帰りの上乗せが違う`;
        if (carry.some((g) => "n" in g)) return `Lv${lv} で持ち帰る数を返した（V-C01-5）`;
      }
      const c0 = at(L, 1, "city")[0];
      if (!c0.name || c0.food !== env.content.CITIES4[0].regional[0]) return "都市の名前か絵に使う素材が無い";
      return true;
    },
  },
  {
    name: "HB-cook",
    run(env) {
      const L = env.hv.hobbyLadder4({}, "cook", W);
      const all = L.flatMap((s) => at(L, s.level, "recipe").map((g) => [g.id, s.level]));
      const want = env.cook.RECIPES4.filter((r) => !r.story && r.tier <= capOf(env.K)).map((r) => [r.id, r.tier]);
      const key = (xs) => xs.map(([i, l]) => `${i}@${l}`).sort().join();
      if (key(all) !== key(want)) return `レシピの段が違う（${all.length} 件・${want.length} 件のはず）`;
      for (let lv = 1; lv <= capOf(env.K); lv++) {
        const st = at(L, lv, "star");
        const up = lv === 1 || starAt(env.K, lv) > starAt(env.K, lv - 1);
        if (up !== (st.length === 1) || (up && st[0].n !== starAt(env.K, lv))) return `Lv${lv} の星の上限が違う`;
      }
      return true;
    },
  },
  {
    name: "HB-gourmet",
    run(env) {
      const L = env.hv.hobbyLadder4({}, "gourmet", W);
      const g = env.K["K-37"].unlockLv;
      const streets = new Set(env.gourmet.streetsOf4(ISL).flatMap((s) => s.cities));
      /* 店は、その店の料理のいちばん早い段に1回だけ（同じ店を2度「増える」と見せない） */
      const first = new Map();
      for (const d of env.stock.QUIZ_DISHES4) {
        const r = env.gourmet.RARITY4[d.id];
        if (!r || !streets.has(d.city) || !env.gourmet.servable(d.id)) continue;
        first.set(d.shop, Math.min(first.get(d.shop) ?? Infinity, g[r]));
      }
      const want = new Array(capOf(env.K)).fill(0);
      for (const lv of first.values()) want[lv - 1] += 1;
      if (!same(counts(L, "shop"), want)) return `段ごとの店の数 ${counts(L, "shop")}（${want} のはず）`;
      if (want.reduce((a, b) => a + b, 0) === 0) return "店が1つも無い（在庫が読めていない）";
      for (const lv of [1, 4, 6]) if (at(L, lv, "star")[0]?.n !== starAt(env.K, lv)) return `Lv${lv} の動画素材の星の上限が違う`;
      return true;
    },
  },
  {
    name: "HB-photo",
    run(env) {
      const L = env.hv.hobbyLadder4({}, "photo", W);
      const here = new Set(env.chapter.islandPlots4(ISL).map((p) => p.id));
      const step = Math.max(1, env.K["K-39"].unlockLvStep);
      const want = new Array(capOf(env.K)).fill(0);
      env.photo.landmarks4().forEach((m) => {
        if (here.has(m.plot.id)) want[Math.min(capOf(env.K), 1 + Math.floor(m.order / step)) - 1] += 1;
      });
      if (!same(counts(L, "landmark"), want)) return `段ごとの名所の数 ${counts(L, "landmark")}（${want} のはず）`;
      return true;
    },
  },
  {
    name: "HB-pet",
    run(env) {
      const L = env.hv.hobbyLadder4({}, "pet", W);
      const steps = env.K["K-48"].atLevel;
      for (let lv = 1; lv <= capOf(env.K); lv++) {
        const i = steps.indexOf(lv);
        const p = at(L, lv, "pets");
        if ((i >= 0) !== (p.length === 1) || (i >= 0 && p[0].n !== i + 1)) return `Lv${lv} の暮らせる数が違う（${JSON.stringify(p)}）`;
      }
      return true;
    },
  },
  {
    name: "HB-veil",
    run(env) {
      const dish = env.stock.QUIZ_DISHES4.find((d) => env.gourmet.RARITY4[d.id] === "common");
      const lms = env.photo.landmarks4().filter((m) => env.chapter.islandPlots4(ISL).some((p) => p.id === m.plot.id));
      const shot = lms[0];
      const s = {dex: {[`o:${dish.id}`]: T0, [`l:${shot.plot.id}`]: T0}};
      const g = env.hv.hobbyLadder4(s, "gourmet", W).flatMap((x) => x.gains).filter((x) => x.kind === "shop");
      const open = g.filter((x) => x.name !== null);
      if (open.length !== 1 || open[0].name !== dish.shop || !open[0].photo) return `行った店だけが名前と絵を返していない（${open.length} 件）`;
      if (g.some((x) => x.name === null && x.photo !== null)) return "行っていない店が絵を返す";
      const text = JSON.stringify(g);
      const leak = env.stock.QUIZ_DISHES4.filter((d) => d.shop !== dish.shop && (text.includes(d.shop) || text.includes(d.photo)));
      if (leak.length) return `行っていない店の正体が答えにある: ${leak.length} 件`;
      const p = env.hv.hobbyLadder4(s, "photo", W).flatMap((x) => x.gains).filter((x) => x.kind === "landmark");
      if (p.filter((x) => x.name !== null).map((x) => x.name).join() !== shot.plot.name) return "撮った名所だけが名前を返していない";
      const ptext = JSON.stringify(p);
      if (lms.slice(1).some((m) => ptext.includes(m.plot.id) || ptext.includes(m.plot.name))) return "撮っていない名所の正体が答えにある";
      return true;
    },
  },
  {
    name: "CQ-row",
    run(env) {
      const sum = (c) => ({counts: {cook: 0, trip: 0, dine: 0, shot: 0, gather: 0, edit: 0, ...c}, cooks: {}, active: 1});
      /* コンロの最初の段に届かない料理の数（K-60 の1人あたりの量より少し少なく。2026-12-20 に基準を置き直した。決定の記録 0102） */
      const cooked = Math.max(1, Math.ceil(env.K["K-60"].projects.find((p) => p.kind === "stove").base) - 6);
      let b = env.co.step4(env.co.bookOf4(null), sum({gather: 1}), T0, ISL);
      b = env.co.step4(b, sum({cook: cooked, trip: 3, edit: 5, dine: 4, gather: 1}), T0 + 86_400_000, ISL);
      const v = env.co.coopView4(b, {landmarks: 0, tripSlots: 1, stoves: 3, lanes: 2}, ISL);
      const link = {tripSlot: "travel", stove: "cook", editSlot: "gourmet", landmark: "photo"};
      for (const r of v.rows) {
        if (r.hobby !== link[r.kind]) return `${r.kind} の行が ${r.hobby} の札に結ばれている（${link[r.kind]} のはず）`;
        if (!Number.isInteger(r.have) || !Number.isInteger(r.need)) return `${r.kind} の分数が整数でない`;
        if (r.need > 0 && Math.abs(r.have / r.need - r.ratio) > 1 / r.need + 1e-9) return `${r.kind} の分数と帯が合わない`;
      }
      if (v.rows.some((r) => r.hobby === "pet")) return "ペットに行が結ばれた（V-F02-1）";
      const proj = env.K["K-60"].projects;
      const tier = (kind) => Math.max(...proj.filter((p) => p.kind === kind).map((p) => Number(/(\d+)$/.exec(p.id)[1])));
      const want = {tripSlot: tier("tripSlot"), stove: Math.max(...env.K["K-70"].byTier),
        editSlot: Math.max(env.K["K-43"].initial, ...env.K["K-43"].tiers), landmark: env.chapter.islandPlots4(ISL).length};
      for (const r of v.rows) if (r.max !== want[r.kind]) return `${r.kind} の最大 ${r.max}（${want[r.kind]} のはず）`;
      const stove = v.rows.find((r) => r.kind === "stove");
      const base = proj.find((p) => p.kind === "stove").base;
      if (stove.need !== Math.ceil(base) || stove.have !== cooked) return `コンロの分数 ${stove.have}/${stove.need}（${cooked}/${base} のはず）`;
      const lm = v.rows.find((r) => r.kind === "landmark");
      if (!lm.plot || !lm.plot.name || !env.chapter.islandPlots4(ISL).some((p) => p.id === lm.plot.id)) return "建てている名所が無いか、章の島の名所でない";
      return true;
    },
  },
  {
    name: "BK-n",
    run(env) {
      const dish = env.cook.RECIPES4[3].id;
      const other = env.cook.RECIPES4[4].id;
      const old = env.cook.RECIPES4[5].id;
      const city = env.content.CITIES4[0];
      const s = {dex: {[`d:${dish}`]: T0, [`d:${old}`]: T0 - 1, [`r:${city.rares[0]}`]: T0, [`t:${city.id}`]: T0},
        cooked: {[dish]: 7, [other]: 2}, rares: {[city.rares[0]]: 2}, best: {}, fails: {}, pets: [], wear: {}};
      const b = env.bk.bookView4(s);
      const items = [];
      const each = (xs) => xs.forEach((x) => {
        items.push(x);
        if (x.items) each(x.items);
      });
      b.parts.forEach((p) => each(p.items));
      const d = items.find((x) => x.key === `d:${dish}`);
      if (d?.n !== 7) return `作った料理の皿数 ${d?.n}（7 のはず）`;
      const r = items.find((x) => x.key === `r:${city.rares[0]}`);
      if (r?.n !== 2) return `珍品の数 ${r?.n}（2 のはず）`;
      if (items.some((x) => x.key === null && x.n !== undefined)) return "影絵に数が付いた";
      if (items.find((x) => x.key === `d:${old}`).n !== undefined) return "皿数の記録が無い料理に数が付いた";
      const t = items.find((x) => x.key === `t:${city.id}`);
      if (t.n !== undefined) return "数を持たない都市に数が付いた";
      return true;
    },
  },
];

const breaks = {
  xp: {
    why: "次までに要る分を、頭を引かずに累計で返す",
    patches: {[HV]: [["need: top ? 0 : cum[lv] - floor, cap", "need: top ? 0 : cum[lv], cap"]]},
    red: ["HB-xp"],
  },
  city: {
    why: "都市を1つ上の段に置く",
    patches: {[HV]: [["if ((0, travel_1.cityLevel)(i) === lv) {", "if ((0, travel_1.cityLevel)(i) + 1 === lv) {"]]},
    red: ["HB-travel"],
  },
  story: {
    why: "物語で開くレシピもレシピ屋の段に並べる",
    patches: {[HV]: [[".filter((r) => !r.story && r.tier === lv)", ".filter((r) => r.tier === lv)"]]},
    red: ["HB-cook"],
  },
  veil: {
    why: "行ったことのない店の名前を返す",
    patches: {[HV]: [["name: been ? shop : null,", "name: shop,"]]},
    red: ["HB-veil"],
  },
  pets: {
    why: "暮らせる数の増える段を、1つ上の段で見せる",
    patches: {[HV]: [["if (lv === 1 || (0, pet_1.petCap)(lv) > (0, pet_1.petCap)(lv - 1)) {", "if ((0, pet_1.petCap)(lv - 1) > (0, pet_1.petCap)(lv - 2)) {"]]},
    red: ["HB-pet"],
  },
  link: {
    why: "クッキングの札にショート編集所の行を結ぶ",
    patches: {[COOP]: [["cook: \"stove\",", "cook: \"editSlot\","]]},
    red: ["CQ-row"],
  },
  made: {
    why: "作っていない料理にも皿数の欄を付ける",
    patches: {[BOOK]: [["fill: () => (made > 0 ? { n: made } : {}) });", "fill: () => ({ n: made }) });"]]},
    red: ["BK-n"],
  },
};

await runAll({
  title: "島のくらし Ver.4 の趣味の画面に返す値（経験値の進み・レベルの梯子・島クエストの行・図鑑の数）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
