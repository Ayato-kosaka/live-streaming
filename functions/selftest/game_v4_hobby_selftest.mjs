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
 * - HB-gourmet 美食家の梯子: その章の島の飲食店街に出る料理が、その料理の希少度の K-37 の段に1つずつ・星の上限が K-52 の段に
 * - HB-shelf   美食家の画面で「レシピ屋で買える」と出る料理と、レシピ屋の美食家の棚の品が、どのレベルでも同じ。棚の品に絵が付く
 * - HB-photo   名所写真家の梯子: その章の島の名所が K-39 の段（上限で頭打ち）に1つずつ
 * - HB-pet     ペットの梯子: いっしょに暮らせる子の数が K-48 の段に（レベル1を含む）
 * - HB-shelf-cook   クッキングの画面で「レシピ屋で買える」と出るレシピと、レシピ屋のレシピの棚が、どのレベル（旅歩きも）でも同じ
 * - HB-shelf-travel 旅歩きの画面で「レシピ屋で買える」と出る行き先と、レシピ屋の行き先の棚が、どのレベルでも同じ
 * - HB-where   在りか: 持っているもの・買って物語のとちゅうのもの・まだ並ばないもの（要る旅歩きのレベルつき）を言い分け、
 *              始めていない趣味は「買える」と言わない。名所は、撮った・撮れる・布の下・まだ建っていない、を言い分ける
 * - HB-art     棚に並びうる品（レシピ・行き先・料理）の全部に、レシピ屋の画面が引ける絵が在る（絵の無い品は格子から落ちる）
 * - HB-veil    まだのレベルの料理・撮っていない名所は、名前も絵も返さない（図鑑の影絵と同じ。V-E03-4・V-C06-2）。
 *              いまのレベルの料理は名前と絵と在りか（買った料理は「受け取る前」）を返す
 * - CQ-row     島の発展の行が、趣味の画面の島クエストの札の結び付け（VU-23）・最大の数・帯の整数の分数を返す
 * - BK-n       図鑑の料理に作った皿数が付き、まだのもの（影絵）と、珍品には付かない（珍品の数は手元の数で、売ると減る）
 *
 * ## 対照（守りを1本外すと、狙った足だけが赤くなる）
 *
 * - xp      次までに要る分を、頭を引かずに累計で返す → HB-xp
 * - city    都市を1つ上の段に置く → HB-travel
 * - story   物語で開くレシピもレシピ屋の段に並べる → HB-cook
 * - veil    まだのレベルの料理の名前を返す → HB-veil
 * - shelf   レシピ屋の美食家の棚だけ、1つ上のレベルで並べる → HB-shelf
 * - tripshelf 行き先の棚だけ、1つ上のレベルの都市まで並べる → HB-shelf-travel
 * - cookshelf レシピの棚だけ、1つ上の段のレシピまで並べる → HB-shelf-cook
 * - where   直す前: 持っているかを見ず、レベルが届いた行き先はどれも持っている扱いにする → HB-where・HB-shelf-travel
 * - mark    直す前: 建っていない名所も、レベルが届けば撮れると言う → HB-where
 * - cityart スコピエの絵の鍵を外す → HB-art
 * - pets    暮らせる数の増える段を、1つ上の段で見せる → HB-pet
 * - link    クッキングの札にショート編集所の行を結ぶ → CQ-row
 * - made    作っていない料理にも皿数の欄を付ける → BK-n
 */

import {existsSync, readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {LIB, build, load, runAll, sumOf} from "./game_harness.mjs";
import {must, readArray, readMap} from "../../tools/sprites/tsread.mjs";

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
  Object.fromEntries(Object.entries(patches).filter(([k]) => k !== SITE && names.has(k)));

const HV = "game/v4/hobbyview";
const SHELF = "game/v4/shelf";
const COOP = "game/v4/coop";
const BOOK = "game/v4/bookview";
const ENGINE = "game/v4/engine";
/** 美食家の在庫は大きいので一式で1つだけ読み、ほかの読み込みに差す */
const STOCK = "game/v4/quiz.gen";

/** 画面の側の絵の表（レシピ屋の画面が、絵の引けない品を格子に入れない。`RecipeShop4.tsx`・`pics.ts`・`name4.ts`） */
const SITE = "@site";
const ROOT = resolve(dirname(new URL(import.meta.url).pathname), "..", "..");
/**
 * 画面の側の絵の表を読む（細工 `[元の字, 置き換える字]` を `name4.ts`・`content/game.ts` の字に当てる）。
 * @param {string[][]} patches 細工
 * @return {object} 絵の表
 */
function siteOf(patches) {
  const read = (f) => patches.reduce((t, [a, b]) => t.replace(a, b), readFileSync(join(ROOT, f), "utf8"));
  const art = new Set(Object.keys(JSON.parse(readFileSync(join(ROOT, "site/public/game/art.json"), "utf8"))));
  /* TS は字の読み手の1本（`tools/sprites/tsread.mjs`）で読む（自前の正規表現で読まない。#694） */
  const city = Object.fromEntries(readMap(read("site/components/game/v4/name4.ts"), "CITY_ART4")
    .map(([k, v]) => [String(k).replace(/^"|"$/g, ""), String(v).replace(/^"|"$/g, "")]));
  const dishes = new Set(must(readArray(read("site/content/game.ts"), "GAME_RECIPES", {keys: ["slug"]}), "content/game.ts の GAME_RECIPES")
    .map((r) => r.slug));
  return {
    /* `dishPic4`: 料理の記録の絵か、絵の目録 */
    recipe: (id) => dishes.has(id) || art.has(id),
    /* `cityArt4`: 都市 → 絵の目録の鍵 */
    city: (id) => !!city[id] && art.has(city[id]),
    /* 料理の写真（口の `photo`）が置き場に在る */
    photo: (p) => typeof p === "string" && p.startsWith("/") && existsSync(join(ROOT, "site/public", p)),
  };
}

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
    sh: one(SHELF),
    items: one("game/v4/items"),
    travel: load("game/v4/travel", {holder}),
    site: siteOf(patches[SITE] ?? []),
    co: one(COOP),
    bk: one(BOOK),
    K: load("game/v4/k.gen", {holder}).K,
    content: load("game/v4/content4", {holder}),
    cook: one("game/v4/cook"),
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
      /* 料理は、その料理の希少度の K-37 の段に1つずつ（飲食店街に出るのは料理。V-C04-7） */
      const want = new Array(capOf(env.K)).fill(0);
      for (const d of env.stock.QUIZ_DISHES4) {
        const r = env.gourmet.RARITY4[d.id];
        if (!r || !streets.has(d.city) || !env.gourmet.servable(d.id)) continue;
        want[g[r] - 1] += 1;
      }
      if (!same(counts(L, "dish"), want)) return `段ごとの料理の数 ${counts(L, "dish")}（${want} のはず）`;
      if (want.reduce((a, b) => a + b, 0) === 0) return "料理が1つも無い（在庫が読めていない）";
      if (counts(L, "shop").some((n) => n > 0)) return "店の行が残っている（棚は料理なので、料理で並べる）";
      for (const lv of [1, 4, 6]) if (at(L, lv, "star")[0]?.n !== starAt(env.K, lv)) return `Lv${lv} の動画素材の星の上限が違う`;
      return true;
    },
  },
  {
    name: "HB-shelf",
    run(env) {
      /* 美食家の画面で「レシピ屋で買える」と出る料理と、レシピ屋の美食家の棚の品が、レベルごとに同じ（2026-12-21 の指摘:
         画面の Lv1 に「？？？」が並ぶのに、棚が空だった）。棚の品には絵（料理の写真）が付く */
      const cum = env.K["K-51"].cum;
      for (let lv = 1; lv <= capOf(env.K); lv++) {
        const s = {hobbies: {gourmet: {at: T0, by: "choice"}}, xp: {gourmet: cum[lv - 1] ?? 0}};
        const L = env.hv.hobbyLadder4(s, "gourmet", W);
        const onPage = L.flatMap((x) => x.gains).filter((x) => x.kind === "dish" && x.where === "shelf").map((x) => x.id).sort();
        const shelf = env.sh.dishShelf4(s);
        const onShelf = shelf.map((x) => x.id).sort();
        if (!same(onPage, onShelf)) return `Lv${lv}: 画面の「レシピ屋で買える」${onPage.join("・") || "なし"}／棚 ${onShelf.join("・") || "なし"}`;
        if (shelf.some((x) => !x.photo)) return `Lv${lv}: 絵の無い品が棚にある`;
        if (lv === 1 && !onShelf.length) return "Lv1 の棚が空";
      }
      return true;
    },
  },
  {
    name: "HB-shelf-cook",
    run(env) {
      /* クッキング: 画面で「レシピ屋で買える」と出るレシピと、レシピ屋のレシピの棚。旅歩きのレベルを変えても同じ */
      const cum = env.K["K-51"].cum;
      const first = env.K["K-66"].recipe;
      for (let lv = 1; lv <= capOf(env.K); lv++) {
        const s = {hobbies: {cook: {at: T0, by: "choice"}}, xp: {cook: cum[lv - 1] ?? 0}, recipes: [first], story: {done: {}}};
        for (const trip of [1, 3, capOf(env.K)]) {
          s.xp.travel = cum[trip - 1];
          const page = env.hv.hobbyLadder4(s, "cook", W).flatMap((x) => x.gains)
            .filter((x) => x.kind === "recipe" && x.where === "shelf").map((x) => x.id).sort();
          const shelf = env.cook.shelf(s).map((r) => r.id).sort();
          if (!same(page, shelf)) return `Lv${lv}・旅歩き Lv${trip}: 画面の「レシピ屋で買える」${page.join("・") || "なし"}／棚 ${shelf.join("・") || "なし"}`;
        }
      }
      return true;
    },
  },
  {
    name: "HB-shelf-travel",
    run(env) {
      /* 旅歩き: 画面で「レシピ屋で買える」と出る行き先と、レシピ屋の行き先の棚 */
      const cum = env.K["K-51"].cum;
      for (let lv = 1; lv <= capOf(env.K); lv++) {
        const s = {hobbies: {travel: {at: T0, by: "choice"}}, xp: {travel: cum[lv - 1] ?? 0}, story: {done: {}}};
        const page = env.hv.hobbyLadder4(s, "travel", W).flatMap((x) => x.gains)
          .filter((x) => x.kind === "city" && x.where === "shelf").map((x) => x.id);
        const shelf = env.sh.tripShelf4(s).map((r) => r.id);
        if (!same(page, shelf)) return `Lv${lv}: 画面の「レシピ屋で買える」${page.join("・") || "なし"}／棚 ${shelf.join("・") || "なし"}`;
      }
      return true;
    },
  },
  {
    name: "HB-where",
    run(env) {
      const cum = env.K["K-51"].cum;
      const top = cum[capOf(env.K) - 1];
      const all = (s, h, kind, w = W) => env.hv.hobbyLadder4(s, h, w).flatMap((x) => x.gains).filter((x) => x.kind === kind);
      const open = {travel: {at: T0, by: "level"}, cook: {at: T0, by: "level"}, photo: {at: T0, by: "level"}};
      /* 行き先: 章が渡す頭の都市は持っている・買った街は物語のとちゅう・終えた街は持っている・レベルの先は later */
      const c = env.content.CITIES4.map((x) => x.id);
      const s = {hobbies: open, xp: {travel: cum[1]}, story: {items: [`trip:${c[1]}`], done: {[`trip:${c[2]}`]: T0}}};
      const got = Object.fromEntries(all(s, "travel", "city").map((x) => [x.id, x.where]));
      if (got[c[0]] !== "done" || got[c[1]] !== "story" || got[c[2]] !== "done" || got[c[4]] !== "later") return `行き先の在りかが違う: ${JSON.stringify(got)}`;
      const fresh = all({hobbies: open, xp: {}, story: {done: {}}}, "travel", "city").find((x) => x.id === c[1]);
      if (fresh.where !== "shelf") return `買っていない行き先が「買える」でない（${fresh.where}）`;
      /* レシピ: 持っている・物語のとちゅう・旅歩きが届かない（要るレベルつき）・前の物語を待つ */
      const r = {hobbies: open, xp: {cook: top}, recipes: ["biryani"], story: {items: ["recipe:chicken-cream-stew"], done: {}}};
      const by = Object.fromEntries(all(r, "cook", "recipe").map((x) => [x.id, x]));
      if (by.biryani.where !== "done" || by["chicken-cream-stew"].where !== "story") return "持っているレシピか、買ったレシピの在りかが違う";
      if (by.okonomiyaki.where !== "wait" || by.okonomiyaki.travel !== env.K["K-25"].cities[c.indexOf("timisoara")]) return `材料の街に行けないレシピが、要るレベルを返さない: ${JSON.stringify(by.okonomiyaki)}`;
      if (by["hottarakashi-bread"].where !== "wait" || "travel" in by["hottarakashi-bread"]) return "前の物語を待つレシピの在りかが違う";
      /* 始めていない趣味は「買える」「撮れる」と言わない（決定の記録 0105） */
      const none = {hobbies: {}, xp: {cook: top}, story: {done: {}}};
      if (all(none, "cook", "recipe").some((x) => x.where === "shelf")) return "まだ始めていないクッキングで「買える」と言う";
      /* 名所 */
      const lms = env.photo.landmarks4().filter((m) => env.chapter.islandPlots4(ISL).some((p) => p.id === m.plot.id));
      const w3 = {island: ISL, landmarks: 3, built: lms.slice(0, 3).map((m) => m.plot.id)};
      const p = {hobbies: open, xp: {photo: top}, dex: {[`l:${lms[0].plot.id}`]: T0},
        story: {done: {[`landmark:${lms[0].plot.id}`]: T0, [`landmark:${lms[1].plot.id}`]: T0}}};
      const marks = all(p, "photo", "landmark", w3).map((x) => x.where).sort();
      const want = ["shot", "ready", "veil", ...lms.slice(3).map(() => "build")].sort();
      if (!same(marks, want)) return `名所の様子が違う: ${marks}`;
      if (all({...p, xp: {}, dex: {}}, "photo", "landmark", w3).filter((x) => x.where === "later").length < 1) return "まだのレベルの名所が later でない";
      if (all({...p, hobbies: {}, dex: {}}, "photo", "landmark", w3).some((x) => !["later", "build"].includes(x.where))) return "まだ始めていない名所写真家で「撮れる」と言う";
      /* 建っていない名所は、レベルが足りなくても「島に建つと撮れる」（レベルが上がっただけでは撮れない） */
      if (all({...p, xp: {}, dex: {}}, "photo", "landmark", {...w3, landmarks: 0, built: []}).some((x) => x.where !== "build")) return "建っていない名所を、レベルが上がれば撮れると言う";
      return true;
    },
  },
  {
    name: "HB-art",
    run(env) {
      /* レシピ屋の画面は、絵の引けない品を格子に入れない。棚に並びうる品の全部に絵が在る（美食家の棚が空だった原因。
         2026-12-21） */
      const bad = [];
      for (const r of env.cook.RECIPES4) {
        if (!env.items.chapterGiven4({kind: "recipe", id: r.id}) && !env.site.recipe(r.id)) bad.push(`レシピ ${r.id}`);
      }
      for (const c of env.travel.CITIES4) {
        if (!env.items.chapterGiven4({kind: "trip", id: c.id}) && !env.site.city(c.id)) bad.push(`行き先 ${c.id}`);
      }
      for (const row of env.sh.dishTable4()) if (!env.site.photo(row.d.photo)) bad.push(`料理 ${row.d.id}`);
      return bad.length ? `絵の無い品: ${bad.join("・")}` : true;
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
      const lms = env.photo.landmarks4().filter((m) => env.chapter.islandPlots4(ISL).some((p) => p.id === m.plot.id));
      const shot = lms[0];
      /* 美食家 Lv1: Lv1 の料理は名前と絵（棚に名前が出ている）、Lv2 から先は正体を返さない。買った料理は「受け取る前」 */
      const g1 = env.K["K-37"].unlockLv;
      const lv1 = env.stock.QUIZ_DISHES4.filter((d) => g1[env.gourmet.RARITY4[d.id]] === 1 && env.gourmet.servable(d.id));
      const bought = lv1.find((d) => !env.content.CHAPTER_ITEMS4.dish[d.id]);
      const s = {hobbies: {gourmet: {at: T0, by: "choice"}}, story: {items: [`dish:${bought.id}`]}, dex: {[`l:${shot.plot.id}`]: T0}};
      /* まだ美食家を始めていない人（棚が出ない）には「レシピ屋で買える」を返さない（決定の記録 0105） */
      const L0 = env.hv.hobbyLadder4({...s, hobbies: {}}, "gourmet", W).flatMap((x) => x.gains).filter((x) => x.kind === "dish");
      if (L0.some((x) => x.where === "shelf")) return "まだ美食家を始めていない人に「レシピ屋で買える」を返す";
      if (L0.find((x) => x.id === bought.id)?.where !== "story") return "始める前の人の、買った料理が「受け取る前」になっていない";
      const L = env.hv.hobbyLadder4(s, "gourmet", W);
      const g = L.flatMap((x) => x.gains).filter((x) => x.kind === "dish");
      const one = at(L, 1, "dish");
      if (!one.length || one.some((x) => !x.name || !x.photo || x.where === "later")) return "Lv1 の料理が名前と絵を返していない";
      if (one.find((x) => x.id === bought.id)?.where !== "story") return "買った料理が「受け取る前」になっていない";
      const later = g.filter((x) => x.where === "later");
      if (!later.length || later.some((x) => x.name !== null || x.photo !== null || x.id !== null)) return "まだのレベルの料理が正体を返す";
      const text = JSON.stringify(later);
      const leak = env.stock.QUIZ_DISHES4.filter((d) => g1[env.gourmet.RARITY4[d.id]] > 1 && (text.includes(d.name) || text.includes(d.photo)));
      if (leak.length) return `まだのレベルの料理の正体が答えにある: ${leak.length} 件`;
      /* 街でのぞいて見かけた料理だけは、名前を返す（写真は、食べるまで返さない）。ほかの料理は伏せたまま（V-C04-13） */
      const seen = env.stock.QUIZ_DISHES4.find((d) => g1[env.gourmet.RARITY4[d.id]] > 1);
      const lm = env.hv.hobbyLadder4({...s, met: {[seen.id]: T0}}, "gourmet", W).flatMap((x) => x.gains).filter((x) => x.kind === "dish" && x.where === "later");
      if (lm.filter((x) => x.name !== null).map((x) => `${x.id}:${x.name}:${x.photo}`).join() !== `${seen.id}:${seen.name}:null`) return "見かけた料理だけが、名前を返していない";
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
      /* コンロの最初の段に届かない料理の数（K-60 の1人あたりの量より少し少なく。2026-12-20 に基準を置き直した。決定の記録 0102） */
      const cooked = Math.max(1, Math.ceil(env.K["K-60"].projects.find((p) => p.kind === "stove").base) - 6);
      let b = env.co.step4(env.co.bookOf4(null), sumOf({gather: 1}), T0, ISL);
      b = env.co.step4(b, sumOf({cook: cooked, trip: 3, edit: 5, dine: 4, gather: 1}), T0 + 86_400_000, ISL);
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
      const b = env.bk.bookView4(s, {island: ISL, landmarks: 0});
      const items = [];
      const each = (xs) => xs.forEach((x) => {
        items.push(x);
        if (x.items) each(x.items);
      });
      b.parts.forEach((p) => each(p.items));
      const d = items.find((x) => x.key === `d:${dish}`);
      if (d?.n !== 7) return `作った料理の皿数 ${d?.n}（7 のはず）`;
      const r = items.find((x) => x.key === `r:${city.rares[0]}`);
      if (!r || r.n !== undefined) return `珍品に数 ${r?.n} が付いた（手元の数は図鑑に出さない。売ると減る）`;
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
    why: "まだのレベルの料理の名前を返す",
    patches: {[HV]: [["name: known || met ? row.d.name : null,", "name: row.d.name,"]]},
    red: ["HB-veil"],
  },
  shelf: {
    why: "レシピ屋の美食家の棚だけ、1つ上のレベルで並べる（画面の「レシピ屋で買える」と食い違う）",
    patches: {[SHELF]: [["const lv = (0, gourmet_1.gourmetLevel)(s);", "const lv = (0, gourmet_1.gourmetLevel)(s) + 1;"]]},
    red: ["HB-shelf"],
  },
  tripshelf: {
    why: "行き先の棚だけ、1つ上のレベルの都市まで並べる",
    patches: {[SHELF]: [["(0, travel_1.cityLevel)(i) <= lv &&", "(0, travel_1.cityLevel)(i) <= lv + 1 &&"]]},
    red: ["HB-shelf-travel"],
  },
  cookshelf: {
    why: "レシピの棚だけ、1つ上の段のレシピまで並べる",
    patches: {"game/v4/cook": [["r.tier <= lv &&", "r.tier <= lv + 1 &&"]]},
    red: ["HB-shelf-cook"],
  },
  where: {
    why: "直す前: 持っているかを見ず、レベルが届いた行き先はどれも持っている扱いにする",
    patches: {[SHELF]: [["if ((0, travel_1.cityOwned4)(s, id))\n        return \"done\";", "if ((0, travel_1.cityLevel)(i) <= lv)\n        return \"done\";"]]},
    red: ["HB-where", "HB-shelf-travel"],
  },
  mark: {
    why: "直す前: 建っていない名所も、レベルが届けば撮れると言う",
    patches: {"game/v4/where4": [["if (!at.built.has(id))\n        return \"build\";", ""]]},
    red: ["HB-where"],
  },
  cityart: {
    why: "スコピエの絵の鍵を外す（棚から行き先が消える）",
    patches: {[SITE]: [["  skopje: \"statue-bridge:built\",\n", ""]]},
    red: ["HB-art"],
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
