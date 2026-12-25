/**
 * **島のくらし Ver.4 の画面向けの返り値（島民レベルの表・持ち物の1つの欄）が、仕様
 * （`docs/island-game-v4-screens.md` VU-25〜VU-27・VU-31〜VU-33）どおりか。**
 *
 *     node functions/selftest/game_v4_screens_selftest.mjs
 *     BREAK=ahead node functions/selftest/game_v4_screens_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を読む（`game_harness.mjs`）。本番にも資格情報にも触らない。期待する値は、この見張りが
 * K（`k.gen`）と仕様の条から別に組む（返り値を作る関数の答えを写さない）。
 *
 * ## 足
 *
 * - LT-range   表はレベル1から、現在のレベルの5つ先まで（趣味が全部開く段までは必ず）。どのレベルの人でも
 * - LT-hobby   趣味の開く段が K-03 どおり。選ぶ段は、選ぶ前は2つ・選んだら選んだ1つ、残りの段は残りの1つ
 * - LT-num     スタミナの上限の前 → 後（K-11・K-74）・コイン（K-02。レベル1は 0）・次までの島民経験値（K-78）
 * - LT-story   「使えるようになる機能」（VU-65・決定の記録 0099）は、レベル1〜5のどの段でも、物語（第1話〜第7話）が
 *              その機能へ初めて案内する手順の章の段のレベルに並ぶ（段の中は物語の順）。機能の鍵と手順の対応は、この見張りが
 *              別に持つ。6より先の段は空
 * - BG-all     持ち物の全種類（食材・料理・動画素材・写真素材・アプリの品・珍品）が1つの並びに入る。0 個と読めない鍵は入らない
 * - BG-order   並びは手に入れた新しい順（`bagAt`。珍品は図鑑に載った時刻）
 * - BG-star    星の違う同じ料理は別のマス
 * - BG-hold    「手に持つ」の鍵は、手に持つ絵のある品に付く（図鑑に載っていない買った品も。食材には付かない）
 * - BG-view    読み出しの答え（`view4`）が `levels` と `bag.items` を返す
 *
 * ## 対照（守りを1本外すと、狙った足だけが赤くなる）
 *
 * - ahead   5つ先まで返さず、1つ先まで → LT-range
 * - pick    選んだあとも選ぶ段に2つ並べる → LT-hobby
 * - before  スタミナの「前」を、そのレベルの値にする → LT-num
 * - shift   市場を1つ先の段（レベル3）へずらす → LT-story
 * - order   古い順に並べる → BG-order
 * - zero    0 個の鍵も並べる → BG-all
 * - hold    図鑑に載っている品にだけ「手に持つ」を付ける（前の形） → BG-hold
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

const LEVEL = "game/v4/level";
const BAGVIEW = "game/v4/bagview";
const ENGINE = "game/v4/engine";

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
  const one = (name) => load(name, {holder, patches: only(patches, closure(name))});
  const parts = one("game/v4/parts");
  const en = one(ENGINE);
  const env = {
    en,
    reg: en.registry(parts.PARTS),
    lv: one(LEVEL),
    bag: one(BAGVIEW),
    cook: load("game/v4/cook", {holder}),
    photo: load("game/v4/photo", {holder}),
    K: load("game/v4/k.gen", {holder}).K,
    story: load("game/v4/story", {holder}),
  };
  cache.set(key, env);
  return env;
}

const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const MIN = 60_000;
const UID = "uidSELFTESTSCREENSSCREENSSCR";
const W = {island: "balkans", landmarks: 1};
const ctx = (t) => ({uid: UID, now: t, world: W, seed: 7, op: "", place: "trial", ads: false});

/* ---------------------------------------------------------------- 期待（K と条から別に組む） */

/** レベル lv のスタミナの上限（K-11 ＋ min(maxBonus, perLevel × (lv−1))） */
const stam = (K, lv) => K["K-11"] + Math.min(K["K-74"].maxBonus, K["K-74"].perLevel * (Math.max(1, lv) - 1));
/** レベル lv から次までの島民経験値（K-78。表の先は growAfter ずつ） */
const need = (K, lv) => {
  const t = K["K-78"];
  const i = lv - 1;
  return i < t.need.length ? t.need[i] : t.need[t.need.length - 1] + t.growAfter * (i - t.need.length + 1);
};
/** レベル lv の頭の累計 */
const floor = (K, lv) => {
  let a = 0;
  for (let i = 1; i < lv; i++) a += need(K, i);
  return a;
};
/** そのレベルにいる人の書類（経験値だけ。選んだ趣味は `by: "choice"`） */
const docAt = (K, lv, chosen = null) => ({
  residentXp: floor(K, lv) + 1,
  hobbies: chosen ? {[chosen]: {at: T0, by: "choice"}} : {},
});

/* ---------------------------------------------------------------- 持ち物の見本 */

function bagDoc(env) {
  const dish = env.cook.RECIPES4[0].id;
  const lm = env.photo.landmarks4()[0].plot.id;
  const dine = load("game/v4/quiz.gen", {holder: {}}).QUIZ_DISHES4[0].id;
  return {
    dish,
    lm,
    dine,
    doc: {
      residentXp: 0,
      bag: {
        "m:tomato": 4,
        [`d:${dish}:1`]: 2,
        [`d:${dish}:3`]: 1,
        [`v:${dine}:2`]: 1,
        [`f:${lm}:1`]: 3,
        "b:spelieve": 1,
        "m:potato": 0,
        "x:nothing": 5,
        "m:": 2,
      },
      bagAt: {
        "m:tomato": T0 - 5 * MIN,
        [`d:${dish}:1`]: T0 - 1 * MIN,
        [`d:${dish}:3`]: T0 - 9 * MIN,
        [`v:${dine}:2`]: T0 - 3 * MIN,
        [`f:${lm}:1`]: T0 - 7 * MIN,
        "b:spelieve": T0 - 2 * MIN,
      },
      rares: {gear: 1, "dragon-shaver": 0},
      dex: {"r:gear": T0 - 4 * MIN, [`d:${dish}`]: T0 - 9 * MIN},
    },
  };
}

const checks = [
  {
    name: "LT-range",
    run(env) {
      const last = Math.max(...Object.values(env.K["K-03"]));
      for (const lv of [1, 2, 4, 7, 12]) {
        const rows = env.lv.levelRows4(docAt(env.K, lv), (x) => stam(env.K, x));
        if (rows[0]?.level !== 1) return `Lv${lv} の人: 表がレベル1から始まらない`;
        const top = rows[rows.length - 1].level;
        if (top < lv + 5) return `Lv${lv} の人: 表が Lv${top} まで（5つ先の Lv${lv + 5} まで要る）`;
        if (top < last) return `Lv${lv} の人: 趣味が全部開く Lv${last} まで無い`;
        if (rows.some((r, i) => r.level !== i + 1)) return `Lv${lv} の人: レベルが飛んでいる`;
      }
      return true;
    },
  },
  {
    name: "LT-hobby",
    run(env) {
      const u = env.K["K-03"];
      const at = (rows, l) => rows.find((r) => r.level === l);
      const open = env.lv.levelRows4(docAt(env.K, 1), (x) => stam(env.K, x));
      if (JSON.stringify(at(open, u.travel).hobbies) !== '["travel"]') return "旅歩きの段に旅歩きが無い";
      if (JSON.stringify(at(open, u.cook).hobbies) !== '["cook"]') return "クッキングの段にクッキングが無い";
      if (JSON.stringify(at(open, u.pet).hobbies) !== '["pet"]') return "ペットの段にペットが無い";
      const c0 = at(open, u.choice);
      if (c0.pick !== "one" || [...c0.hobbies].sort().join() !== "gourmet,photo") return "選ぶ前の選ぶ段が2つでない";
      const r0 = at(open, u.remaining);
      if (r0.pick !== "other" || r0.hobbies.length !== 2) return "選ぶ前の残りの段が2つでない";
      const chose = env.lv.levelRows4(docAt(env.K, u.choice, "photo"), (x) => stam(env.K, x));
      if (JSON.stringify(at(chose, u.choice).hobbies) !== '["photo"]') return "選んだあとの選ぶ段が、選んだ1つでない";
      if (JSON.stringify(at(chose, u.remaining).hobbies) !== '["gourmet"]') return "選んだあとの残りの段が、残りの1つでない";
      const opens = new Set(Object.values(u));
      const extra = open.filter((r) => !opens.has(r.level) && r.hobbies.length);
      if (extra.length) return `趣味の開かない Lv${extra[0].level} に趣味がある`;
      return true;
    },
  },
  {
    name: "LT-num",
    run(env) {
      const rows = env.lv.levelRows4(docAt(env.K, 9), (x) => stam(env.K, x));
      for (const r of rows) {
        const from = stam(env.K, r.level - 1);
        const to = stam(env.K, r.level);
        if (r.stamina.from !== from || r.stamina.to !== to) return `Lv${r.level} のスタミナ ${r.stamina.from}→${r.stamina.to}（${from}→${to} のはず）`;
        const coins = r.level === 1 ? 0 : env.K["K-02"].base + env.K["K-02"].perLevel * r.level;
        if (r.coins !== coins) return `Lv${r.level} のコイン ${r.coins}（${coins} のはず）`;
        if (r.need !== need(env.K, r.level)) return `Lv${r.level} の次まで ${r.need}（${need(env.K, r.level)} のはず）`;
      }
      return true;
    },
  },
  {
    name: "LT-story",
    run(env) {
      /* 機能 → その機能へ初めて案内する物語の手順（物語の仕様 表3-1。画面の行き先・開く画面の手順の id） */
      const STEP = {
        "gather": "k77:pick", "book": "open:book", "wear": "wear:dish", "store": "k77:sellShop",
        "market": "go:market", "recipe": "talk:fred.c4", "rest": "go:rest", "edit": "go:edit",
        "daily": "open:daily", "buffs": "open:buffs", "pet-wear": "wear:pet",
      };
      const u = env.K["K-03"];
      const stageLv = [u.travel, u.cook, u.choice, u.remaining, u.pet];
      /* 手順 → 初めて出るメインの章の段と、物語の中の順（第5話は2通りとも同じ段） */
      const first = new Map();
      let i = 0;
      for (const ch of env.story.STORY) {
        if (ch.kind !== "main") continue;
        for (const st of ch.steps) if (!first.has(st)) first.set(st, {lv: stageLv[ch.stage - 1], i: i++});
      }
      const want = new Map();
      for (const [f, st] of Object.entries(STEP)) {
        const at = first.get(st);
        if (!at) return `機能 ${f} の手順 ${st} が物語に無い`;
        if (!want.has(at.lv)) want.set(at.lv, []);
        want.get(at.lv).push([at.i, f]);
      }
      for (const chosen of [null, "gourmet", "photo"]) {
        const rows = env.lv.levelRows4(docAt(env.K, 1, chosen), (x) => stam(env.K, x));
        for (const r of rows) {
          const exp = (want.get(r.level) ?? []).sort((a, b) => a[0] - b[0]).map(([, f]) => f);
          if (JSON.stringify(r.features) !== JSON.stringify(exp)) {
            return `Lv${r.level} の機能 [${r.features}]（物語の順なら [${exp}]）`;
          }
        }
      }
      return true;
    },
  },
  {
    name: "BG-all",
    run(env) {
      const {doc, dish, lm, dine} = bagDoc(env);
      const items = env.bag.bagView4(doc).items;
      const keys = new Set(items.map((x) => x.key));
      const want = ["m:tomato", `d:${dish}:1`, `d:${dish}:3`, `v:${dine}:2`, `f:${lm}:1`, "b:spelieve", "r:gear"];
      const miss = want.filter((k) => !keys.has(k));
      if (miss.length) return `入っていない: ${miss.join(",")}`;
      if (items.length !== want.length) return `余計なマス: ${items.map((x) => x.key).filter((k) => !want.includes(k)).join(",")}`;
      const tab = Object.fromEntries(items.map((x) => [x.key, x.tab]));
      if (tab["m:tomato"] !== "food" || tab[`d:${dish}:1`] !== "dish" || tab[`v:${dine}:2`] !== "media" ||
        tab[`f:${lm}:1`] !== "media" || tab["b:spelieve"] !== "tool" || tab["r:gear"] !== "rare") return "札の分け方が違う";
      const tomato = items.find((x) => x.key === "m:tomato");
      if (tomato.n !== 4 || !tomato.name) return "食材の数か名前が無い";
      return true;
    },
  },
  {
    name: "BG-order",
    run(env) {
      const {doc} = bagDoc(env);
      const items = env.bag.bagView4(doc).items;
      const ats = items.map((x) => x.at);
      for (let i = 1; i < ats.length; i++) if (ats[i] > ats[i - 1]) return `新しい順でない: ${items.map((x) => x.key).join(",")}`;
      const rare = items.find((x) => x.key === "r:gear");
      if (rare.at !== doc.dex["r:gear"]) return "珍品の時刻が図鑑に載った時刻でない";
      return true;
    },
  },
  {
    name: "BG-star",
    run(env) {
      const {doc, dish} = bagDoc(env);
      const items = env.bag.bagView4(doc).items.filter((x) => x.tab === "dish" && x.id === dish);
      const stars = items.map((x) => x.star).sort().join();
      return stars === "1,3" ? true : `同じ料理の星ごとのマスが ${stars}（1,3 のはず）`;
    },
  },
  {
    name: "BG-hold",
    run(env) {
      const {doc, dish, lm} = bagDoc(env);
      const items = env.bag.bagView4(doc).items;
      const d = items.find((x) => x.key === `d:${dish}:1`);
      if (d.hold !== `d:${dish}`) return "図鑑に載った料理に「手に持つ」が無い";
      const f = items.find((x) => x.key === `f:${lm}:1`);
      if (doc.dex[`l:${lm}`] !== undefined) return "見本が違う（名所が図鑑に載っている）";
      if (f.hold !== `l:${lm}`) return "買った名所の写真（図鑑に無い）に「手に持つ」が無い";
      const t = items.find((x) => x.key === "m:tomato");
      if (t.hold !== undefined) return "食材に「手に持つ」が付いた";
      return true;
    },
  },
  {
    name: "BG-view",
    run(env) {
      const out = env.en.me4(null, ctx(T0), env.reg);
      if (out.kind !== "done") return `読み出しが ${out.kind}`;
      const v = env.en.view4(out.s, ctx(T0 + MIN), env.reg);
      if (!Array.isArray(v.levels) || v.levels[0]?.level !== 1) return "levels が無いか、レベル1から始まらない";
      if (!v.bag || !Array.isArray(v.bag.items)) return "bag.items が無い";
      return true;
    },
  },
];

const breaks = {
  ahead: {
    why: "5つ先まで返さず、1つ先まで",
    patches: {[LEVEL]: [["lv + exports.LEVEL_AHEAD", "lv + 1"]]},
    red: ["LT-range"],
  },
  pick: {
    why: "選んだあとも選ぶ段に2つ並べる",
    patches: {[LEVEL]: [["hobbies.push(...(c ? [c] : exports.MEDIA))", "hobbies.push(...exports.MEDIA)"]]},
    red: ["LT-hobby"],
  },
  before: {
    why: "スタミナの「前」を、そのレベルの値にする",
    patches: {[LEVEL]: [["staminaMax(Math.max(1, at - 1))", "staminaMax(at)"]]},
    red: ["LT-num"],
  },
  shift: {
    why: "市場を1つ先の段（レベル3）へずらす",
    patches: {[LEVEL]: [['{ id: "market", stage: "cook",', '{ id: "market", stage: "choice",']]},
    red: ["LT-story"],
  },
  order: {
    why: "古い順に並べる",
    patches: {[BAGVIEW]: [["b.at - a.at ||", "a.at - b.at ||"]]},
    red: ["BG-order"],
  },
  zero: {
    why: "0 個の鍵も並べる",
    patches: {[BAGVIEW]: [["if (n <= 0)\n            continue;", ""]]},
    red: ["BG-all"],
  },
  hold: {
    why: "図鑑に載っている品にだけ「手に持つ」を付ける（前の形）",
    patches: {[BAGVIEW]: [["return (0, bookview_1.canWear4)(s, dex) ? { hold: dex } : {};", "return s.dex[dex] !== undefined && (0, bookview_1.canWear4)(s, dex) ? { hold: dex } : {};"]]},
    red: ["BG-hold"],
  },
};

await runAll({
  title: "島のくらし Ver.4 の画面向けの返り値（島民レベルの表・持ち物）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
