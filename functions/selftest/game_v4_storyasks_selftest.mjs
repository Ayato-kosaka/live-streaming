/**
 * **物語の側（#1810）から島の画面の側への依頼のうち、口の側で確かめるもの**（2026-12-13 の依頼1・依頼3）。
 *
 *     node functions/selftest/game_v4_storyasks_selftest.mjs
 *     BREAK=nofood node functions/selftest/game_v4_storyasks_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 足（確かめ）の名前の頭は SA。画面の側（売店の板が食材と料理を並べて `shop.sell` を送る・決めるボタンを隠す・
 * 目的地の印の順番・ほかの人のペット）は `site/selftest/gamev4_storyasks_selftest.mjs` が見る。
 *
 * - SA-1 第4話の手順「売店で売る」（K-77 の `sellShop`。物語の仕様 表3-1）は、素材（写真・動画）をまだ持たない時期に
 *   来る。そのとき、売店の板が並べる食材と料理（口の `cook.foods`・`cook.dishes`。買い取り値つき）があり、
 *   それを `shop.sell` で1つ売ると、第4話が次の手順（市場へ）に進む（V-B07-1「売店は食材・料理・メディア素材を買い取る」）
 * - SA-3 画面に返すくらしの `card` は、口がキャラクターの書類の道（`Job4.card`）を渡した人だけ true。返すのは有無だけで、
 *   書類の道・名前は1字も返さない（物語の初めて起きたときの1行。VS-26）
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照がある。**
 */

import {dirname, join, resolve} from "node:path";
import {readFileSync} from "node:fs";
import {LIB, build, load, makeDb, runAll} from "./game_harness.mjs";

build();

/* ================================================================ 読み込み */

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

/** 美食家の在庫は大きいので一式で1つだけ読み、ほかの読み込みに差す */
const STOCK = "game/v4/quiz.gen";
const only = (patches, names) =>
  Object.fromEntries(Object.entries(patches).filter(([k]) => names.has(k) && k !== STOCK));

const cache = new Map();
/**
 * 細工を当てた一式を読み込む（同じ細工なら控えを返す）。
 * @param {object} patches 細工
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const qg = load(STOCK, {holder});
  const one = (name) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs: {[STOCK]: qg}});
  const env = {
    K: one("game/v4/k.gen").K,
    day: one("game/v4/day"),
    lv: one("game/v4/level"),
    ck: one("game/v4/cook"),
    pc: one("game/v4/parts/cook"),
    cat: one("game/v4/catalog"),
    sv: one("game/v4/serve"),
    en: one("game/v4/engine"),
    parts: one("game/v4/parts"),
  };
  env.reg = env.en.registry(env.parts.PARTS);
  cache.set(key, env);
  return env;
}

/* ================================================================ 見本 */

/** 2026-12-20 12:00 日本時間 */
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const ISL = "balkans";
const ME = "uidSELFTESTASKSASKSASKSASKS";
const W = {island: ISL, landmarks: 1, tripSlots: 1, open: {}};
/** キャラクターの書類の道（見本。画面に1字も出てはいけない字） */
const CARD = "islandCharacter/SECRETCARDPATHSA3";

let opN = 0;
const newOp = () => `op-asks-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}

/**
 * 操作の文脈。
 * @param {object} over 上書き
 * @return {object} 文脈
 */
const ctx = (over = {}) => ({uid: ME, now: T0, world: W, seed: 7, op: "", place: "trial", ...over});

/**
 * 受け口に1操作を通す（取引の外。書類の写しだけ）。
 * @param {object} env 一式
 * @param {object} raw 書類
 * @param {object} body 本文
 * @return {object} 結果
 */
function act(env, raw, body) {
  const p = env.en.parseAct4({op: newOp(), ...body}, env.reg);
  if (!p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
  return env.en.act4(raw, p.act, p.def, ctx({op: p.act.op}), env.reg);
}

/**
 * **第4話の「売店で売る」の手前の書類**（この見張りが物語の仕様 表3-1 と K-77 から組む）。第1話〜第3話を終え、第4話の
 * 手前の3つ（話す・料理を並べる・思い出）を記録し、K-77 の手前の手順（拾う〜食べる・旅から受け取る）を済ませた人。食材と料理は持つが、
 * 素材（写真・動画）は持たない。
 * @param {object} env 一式
 * @return {{s: object, food: string, dish: string}} 書類と、持たせた食材と料理の鍵
 */
function atSellShop(env) {
  const s = env.en.fresh4(ME, T0);
  s.daily = {day: env.day.day4(T0), at: T0, tasks: []};
  /* クッキングの段（第3話・第4話の段）の頭まで島民経験値を足す（K-77 の段2の手順が数えられる） */
  s.residentXp = env.lv.levelFloor(env.K["K-03"].cook);
  s.hobbies = {...s.hobbies, travel: {at: T0, by: "level"}, cook: {at: T0, by: "level"}};
  const before = ["pick", "shake", "dispatch", "cook", "eat"];
  s.intro = {done: Object.fromEntries(before.map((e) => [e, T0])), seen: Object.fromEntries([...before, "receiveTrip"].map((e) => [e, 1]))};
  s.story = {done: {"c1": T0, "c2": T0, "c3": T0,
    "c4:talk:nextlevel.c4": T0, "c4:tap:dishes": T0, "c4:memory:c4": T0}};
  const food = env.cat.FOODS4.find((f) => (env.pc.sellPrice(`m:${f}`) ?? 0) > 0);
  const recipe = env.ck.starterRecipe();
  need(food && recipe, "売れる食材か、はじめのレシピが無い");
  const dish = `d:${recipe.id}:1`;
  need((env.pc.sellPrice(dish) ?? 0) > 0, `料理 ${dish} に買い取り値が無い`);
  s.bag = {[`m:${food}`]: 2, [dish]: 1};
  s.bagAt = {[`m:${food}`]: T0, [dish]: T0};
  return {s: env.en.me4(s, ctx(), env.reg).s, food: `m:${food}`, dish};
}

const checks = [];
const add = (name, run) => checks.push({name, run});

add("SA-1 第4話の「売店で売る」（K-77 の sellShop）は、素材を持たない人でも、売店の板が並べる食材と料理（口の cook.foods・cook.dishes）を shop.sell で1つ売れば、次の手順（市場へ）に進む（V-B07-1）", (env) => {
  const {s, food, dish} = atSellShop(env);
  const v = env.en.view4(s, ctx(), env.reg);
  need(v.story?.step?.step === "k77:sellShop", `第4話の「売店で売る」の手前にいない（${v.story?.step?.chapter}/${v.story?.step?.step}）`);
  need(v.intro?.step?.ev === "sellShop", `導入クエストのいまの手順が「売店で売る」でない（${v.intro?.step?.ev}）`);
  need((v.shop?.media ?? []).length === 0, "素材を持っている（この見張りの前提が違う）");
  const f = (v.cook?.foods ?? []).find((x) => x.key === food);
  const d = (v.cook?.dishes ?? []).find((x) => x.key === dish);
  need(f && f.value > 0 && f.n === 2, `売店の板に並べる食材が口の答えに無い（${JSON.stringify(v.cook?.foods)}）`);
  need(d && d.value > 0 && d.n === 1, `売店の板に並べる料理が口の答えに無い（${JSON.stringify(v.cook?.dishes)}）`);
  need(v.shop.sold.coins + Math.max(f.value, d.value) <= v.shop.sold.cap, "1日の買い取りの上限で、はじめの1つも売れない");
  for (const [label, key, value] of [["食材", food, f.value], ["料理", dish, d.value]]) {
    const r = act(env, s, {type: "shop.sell", key, n: 1});
    need(r.ok, `${label}を売店で売れない（${r.why}）`);
    need(r.got?.sold?.key === key && r.got.sold.coins === value, `${label}の売れた額が板の値と違う（${JSON.stringify(r.got?.sold)}）`);
    need(r.s.intro?.done?.sellShop !== undefined, `${label}を売っても、導入クエストの「売店で売る」が済まない`);
    const after = env.en.view4(r.s, ctx(), env.reg).story?.step;
    need(after?.chapter === "c4" && after.step === "go:market",
      `${label}を売っても、第4話が次の手順（市場へ）に進まない（${after?.chapter}/${after?.step}）`);
  }
  return true;
});

/**
 * 取引に渡すもの（口を通さず、`serve4` を直に呼ぶ）。
 * @param {object} env 一式
 * @param {object} o `{body, card}`
 * @return {object} 取引に渡すもの
 */
function job(env, {body = null, card} = {}) {
  const p = body ? env.en.parseAct4({op: newOp(), ...body}, env.reg) : null;
  return {uid: ME, who: {operator: false, tester: true, open: false}, now: T0, seed: 3, world: W,
    route: "trial", act: p, ...(card !== undefined ? {card} : {})};
}

add("SA-3 画面に返すくらしの card は、口がキャラクターの書類の道を渡した人だけ true（読み出しも操作の答えも）。返すのは有無だけで、書類の道は1字も返さない（VS-26・#1810）", async (env) => {
  const cases = [["キャラクターを持つ人", CARD, true], ["持たない人（null）", null, false], ["持たない人（渡さない）", undefined, false]];
  for (const [label, card, want] of cases) {
    for (const body of [null, {type: "rest.stop"}]) {
      const f = makeDb();
      const r = await env.sv.serve4(f.db, job(env, {body, card}), env.reg);
      const tag = `${label}・${body ? "操作の答え" : "読み出し"}`;
      need(r.me, `${tag}: 画面に返すくらしが無い（${r.route}）`);
      need(r.me.card === want, `${tag}: card が ${JSON.stringify(r.me.card)}（${want} のはず）`);
      const text = JSON.stringify(r.me);
      need(!text.includes("SECRETCARDPATHSA3") && !text.includes("islandCharacter"), `${tag}: キャラクターの書類の道が画面に出た`);
    }
  }
  return true;
});

const breaks = {
  nofood: {
    why: "口の答えのクッキングの欄に、売れる食材を並べない",
    patches: {"game/v4/parts/cook": [["            foods.push({ key, food: key.slice(2), n, value: v });",
      "            void 0;"]]},
    red: [checks[0].name],
  },
  nosellev: {
    why: "食材と料理を売っても「売店で売る」の行動を出さない",
    patches: {"game/v4/parts/cook": [['["sellShop", "sellMedia"] : ["sellShop"] };', '["sellShop", "sellMedia"] : [] };']]},
    red: [checks[0].name],
  },
  cardall: {
    why: "誰にでも card を true で返す",
    patches: {"game/v4/engine": [["        card: c.card === true,", "        card: true,"]]},
    red: [checks[1].name],
  },
  cardpath: {
    why: "キャラクターの書類の道をそのまま返す",
    patches: {
      "game/v4/engine": [["        card: c.card === true,", "        card: c.card,"]],
      "game/v4/serve": [["ads: adsOn4(route), card: !!job.card };", "ads: adsOn4(route), card: job.card };"]],
    },
    red: [checks[1].name],
  },
  cardoff: {
    why: "口が渡したキャラクターの書類の道を、くらしに写さない",
    patches: {"game/v4/serve": [["ads: adsOn4(route), card: !!job.card };", "ads: adsOn4(route) };"]]},
    red: [checks[1].name],
  },
};

await runAll({title: "物語の側からの依頼（口の側）", checks, breaks, envOf, mustPass: checks.length});
