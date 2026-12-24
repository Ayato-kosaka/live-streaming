/**
 * **施設が使えるか・品がどこで手に入るかを、口がどの欄でも同じに言うか。**（RU-4。2026-12-23 の総点検 B2・B3・B4・O4）
 *
 *     node functions/selftest/game_v4_places_selftest.mjs
 *     BREAK=fixedhow node functions/selftest/game_v4_places_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 図鑑の手に入れ方（`book`）と、習熟度の「増えるもの」（`hobbies[].ladder`）と、レシピ屋の棚（`shelf`）を、
 * 始めた趣味の全部の組（32通り）× 習熟度 × 建った名所の数で突き合わせる。1か所だけ別の読みに戻すと赤くなる。
 */

import {blind, build, load, runAll} from "./game_harness.mjs";

build();
const cache = new Map();
/** 細工を当てた一式（部品と口は同じ1枚から辿る） */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const parts = load("game/v4/parts", {holder, patches: Object.fromEntries(Object.entries(patches).filter(([k]) => k !== "game/v4/places4"))});
  const env = {
    parts,
    en: load("game/v4/engine", {holder}),
    K: load("game/v4/k.gen", {holder}).K,
    photo: load("game/v4/photo", {holder}),
    items: load("game/v4/items", {holder}),
    pl: load("game/v4/places4", {holder, patches: Object.fromEntries(Object.entries(patches).filter(([k]) => k === "game/v4/places4"))}),
  };
  env.reg = parts.REG4;
  cache.set(key, env);
  return env;
}

const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const UID = "uidSELFTESTPLACESPLACESPLACE";
const HOBBIES = ["travel", "cook", "gourmet", "photo", "pet"];
const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
const clone = (v) => JSON.parse(JSON.stringify(v));

/** 始めた趣味・習熟度・建った名所の数を決めた人の、口の答え */
function look(env, open, lv, marks, more = () => {}) {
  const s = env.en.blank4(UID, T0);
  s.hobbies = Object.fromEntries(open.map((h) => [h, {at: T0, by: "level"}]));
  s.residentXp = 1e5;
  s.xp = Object.fromEntries(open.map((h) => [h, env.K["K-51"].cum[lv - 1]]));
  more(s);
  const c = {uid: UID, now: T0, world: {island: "balkans", landmarks: marks}, seed: 7, op: "", place: "live", ads: false};
  const out = env.en.me4(clone(s), c, env.reg);
  if (out.kind !== "done") blind(`読み出しが通らない: ${out.kind}`);
  return {v: env.en.view4(out.s, c, env.reg), s: out.s};
}
const dark = (v, part) => v.book.parts.find((p) => p.id === part).items.filter((x) => x.at === null && !x.own);
const count = (xs) => xs.reduce((o, k) => (o[k] = (o[k] ?? 0) + 1, o), {});
const gains = (v, h, kind) => v.hobbies.find((x) => x.id === h).ladder.flatMap((r) => r.gains).filter((g) => g.kind === kind);
/** 2つの数えの、見る鍵だけの差（同じなら空） */
const diff = (a, b, keys) => keys.filter((k) => (a[k] ?? 0) !== (b[k] ?? 0)).map((k) => `${k} 図鑑 ${a[k] ?? 0}・習熟度 ${b[k] ?? 0}`).join("／");
const sets = Array.from({length: 32}, (_, n) => HOBBIES.filter((_, i) => n >> i & 1));
const LEVELS = [1, 4, 10];
/** 名所の物語を、はじめから n 個まで終えた人 */
const told = (env, n) => (s) => {
  const ids = env.photo.landmarks4().slice(0, n).map((m) => env.items.storyId4("landmark", m.plot.id));
  s.story = {...s.story, done: {...(s.story?.done ?? {}), ...Object.fromEntries(ids.map((x) => [x, T0]))}};
};

/** 施設でする操作（どれか1つでも、趣味の関所を通れば、その施設は使える）。編集所は、入れる素材を作る操作 */
const DO = {
  busstop: ["trip.go"], kitchen: ["cook.start"], diner: ["gourmet.enter"], tower: ["photo.start"], petshop: ["pet.adopt"],
  recipe: ["recipe.buy", "shelf.trip", "shelf.dish"], edit: ["gourmet.finish", "photo.finish"],
  store: ["shop.buy", "shop.sell"], market: ["market.buy"], gather: ["gather"], hostel: ["rest.start"],
};

const checks = [
  {name: "PL-open", run(env) {
    need(env.pl.PLACE_IDS4.every((p) => DO[p]), `操作を書いていない施設がある: ${env.pl.PLACE_IDS4.filter((p) => !DO[p])}`);
    for (const open of sets) {
      const s = {hobbies: Object.fromEntries(open.map((h) => [h, {at: T0}]))};
      for (const id of env.pl.PLACE_IDS4) {
        const can = DO[id].some((op) => {
          const h = env.reg.ops[op]?.hobby ?? (env.reg.ops[op] ? null : blind(`操作 ${op} が無い`));
          return !h || open.includes(h);
        });
        const o = env.pl.placeOpen4(s, id);
        need(o.open === can, `${id}: 口は「${o.open ? "使える" : "使えない"}」、操作は「${can ? "通る" : "断る"}」（始めた趣味 ${open.join("・") || "なし"}）`);
        need(o.open || (o.level >= 1 && !open.includes(o.hobby)), `${id}: 始め方が言えない（${JSON.stringify(o)}）`);
      }
    }
    return true;
  }},
  {name: "PL-marks", run(env) {
    const to = {ready: "shot", veil: "veil", later: "grow"};
    let seen = {};
    for (const photo of [false, true]) for (const lv of LEVELS) for (const marks of [0, 3, 40]) for (const n of [0, 2, 9]) {
      const {v} = look(env, photo ? ["photo"] : ["cook"], lv, marks, told(env, n));
      const book = count(dark(v, "sight").map((x) => x.how));
      const step = count(gains(v, "photo", "landmark").map((g) => to[g.where] ?? g.where));
      const d = diff(book, step, ["shot", "veil", "grow"]);
      need(!d, `名所（${photo ? `Lv${lv}` : "始めていない"}・建った数 ${marks}・物語 ${n}）: ${d}`);
      need((book.build ?? 0) >= (step.build ?? 0), "建っていない名所を、撮れると言う");
      seen = {...seen, ...book};
    }
    need(["shot", "veil", "grow", "build"].every((k) => seen[k]), `4つの様子の全部を通っていない（${Object.keys(seen)}）`);
    return true;
  }},
  {name: "PL-buy", run(env) {
    for (const open of sets) for (const lv of LEVELS) {
      const {v} = look(env, open, lv, 3);
      const who = `${open.join("・") || "なし"} Lv${lv}`;
      for (const [part, h, kind, shelf] of [["cook", "cook", "recipe", v.shelf.cook], ["dine", "gourmet", "dish", v.shelf.gourmet]]) {
        const book = count(dark(v, part).map((x) => x.how));
        const step = count(gains(v, h, kind).map((g) => (g.where === "shelf" ? "shop" : g.where)));
        need((book.shop ?? 0) === shelf.length && (step.shop ?? 0) === shelf.length, `${kind}（${who}）: 「レシピ屋で買える」図鑑 ${book.shop ?? 0}・習熟度 ${step.shop ?? 0}・棚 ${shelf.length}`);
        need(open.includes(h) || (book.later ?? 0) > 0, `${kind}（${who}）: 始めていないのに「レベルが上がると」が無い`);
      }
    }
    return true;
  }},
  {name: "PL-trip", run(env) {
    const to = {done: "rare", shelf: "goal", story: "bought", chapter: "story", wait: "wait", later: "far"};
    const seen = {};
    for (const travel of [false, true]) for (const lv of LEVELS) for (const buy of [false, true]) {
      const {v} = look(env, travel ? ["travel"] : ["cook"], lv, 3, (x) => {
        const id = env.items.storyId4("trip", "skopje");
        if (buy) x.story = {...x.story, items: [...(x.story?.items ?? []), id]};
      });
      const cities = gains(v, "travel", "city");
      need(cities.length > 1, "習熟度に行き先が並んでいない");
      /* 図鑑の街は鍵が無い（影絵）ので、数を突き合わせる。並びの最後は珍品 */
      const book = count(dark(v, "trip").map((x) => x.items.at(-1).how));
      /* 食材は、街の様子と同じか「旅で見つける」（もう行けるほかの街で採れる） */
      for (const x of dark(v, "trip")) for (const i of x.items) need([x.items.at(-1).how, "trip", "rare"].includes(i.how), `同じ街の品で、手に入れ方が割れる（${i.how}・${x.items.at(-1).how}）`);
      const step = count(cities.map((g) => to[g.where]));
      const d = diff(book, step, Object.values(to));
      need(!d, `行き先（${travel ? `Lv${lv}` : "始めていない"}${buy ? "・1つ買った" : ""}）: ${d}`);
      Object.assign(seen, step);
    }
    need(["rare", "goal", "far"].every((k) => seen[k]), `行ける・買える・まだ の全部を通っていない（${Object.keys(seen)}）`);
    return true;
  }},
];

const breaks = {
  editgourmet: {why: "編集所を、美食家だけの施設にする（直す前の画面の読み）", red: ["PL-open"],
    patches: {"game/v4/places4": [["edit: [\"gourmet\", \"photo\"]", "edit: [\"gourmet\"]"]]}},
  openkitchen: {why: "台所を、いつでも使えると言う", red: ["PL-open"],
    patches: {"game/v4/places4": [["kitchen: [\"cook\"]", "kitchen: []"]]}},
  fixedhow: {why: "図鑑の名所を、いつでも「展望の塔で撮る」にする（直す前）", red: ["PL-marks"],
    patches: {"game/v4/bookview": [["HOW_OF_MARK4[(0, where4_1.markWhere4)(s, m, marks)]", "\"shot\""]]}},
  fixedtrip: {why: "図鑑の旅の品を、行けない街でも「旅でまれに見つかる」にする（直す前）", red: ["PL-trip"],
    patches: {"game/v4/bookview": [["how !== null && how !== void 0 ? how : \"rare\"", "\"rare\""]]}},
  lv1: {why: "始めていない趣味を、レベル1と読む（直す前の図鑑の美食家）", red: ["PL-marks", "PL-buy", "PL-trip"],
    patches: {"game/v4/bookview": [["(0, where4_1.heldLevel4)(s, \"gourmet\")", "1"], ["(0, where4_1.heldLevel4)(s, \"travel\")", "1"], ["const marks = (0, where4_1.marks4)(s, world);", "const marks = { ...(0, where4_1.marks4)(s, world), own: Math.max(1, (0, where4_1.marks4)(s, world).own) };"]]}},
};

await runAll({title: "Ver.4 の口: 施設が使えるか・品の在りか", checks, breaks, envOf, mustPass: 4});
