/**
 * 島のくらし Ver.4 の**中身の物語**（決定の記録 0092・物語の仕様 VS-3・VS-19 表4-0・VS-20・VS-21・
 * `docs/island-game-v4.md` V-C02-2・V-C03-7・V-C04-7・V-C09-1・V-F01-1）の見張り。
 *
 * 趣味の中身は、どれも物語で増える: レシピ屋の3つの棚（クッキング・旅歩き・美食家）で買うと、ペットは
 * 迎えると、名所は布を外すと、その中身の物語が始まり、終えると中身が増える。報酬は中身だけ。
 *
 * - IT-1 物語の登録（物語ごとの手順・章が渡す中身・型の手順）
 * - IT-2 レシピ屋の3つの棚（幅は習熟度・値段は K-33）
 * - IT-3 行き先を買う → 物語 → 旅に出られる（報酬は中身だけ）
 * - IT-4 料理を買う → 物語 → 飲食店街に出る
 * - IT-5 名所の布を外す → 物語 → 撮れる
 * - IT-6 待つ手順の長さ（K-81）
 * - IT-7 上の帯の順（メインの章 → 始めた順。VS-3）
 * - IT-8 切り替えの前から持っていた中身は、物語を見ずに持ったまま（V-C09-5 の形）
 * - IT-9 名所写真家を始める前でも、布を外して物語を終えられる。撮るのは始めてから（決定の記録 0146）
 *
 * 対照（`BREAK=<名前>`）: 守りを1本ずつ外すと、狙った確かめだけが赤くなる。
 * 終わりの値: 0 = 全部通った / 1 = 落ちた / 2 = 見張りが壊れている。
 */

import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {LIB, blind, build, load, runAll} from "./game_harness.mjs";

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

const cache = new Map();
/**
 * 細工を当てた一式を読み込む（細工ごとに1回）。
 * @param {object} patches `{名前: [[外す字, 入れる字]]}`
 * @return {object} 一式
 */
function envOf(patches) {
  const key = JSON.stringify(patches);
  if (cache.has(key)) return cache.get(key);
  const holder = {};
  const qg = load("game/v4/quiz.gen", {holder});
  const one = (name) => {
    const names = closure(name);
    return load(name, {holder,
      patches: Object.fromEntries(Object.entries(patches).filter(([k]) => names.has(k))),
      stubs: {"game/v4/quiz.gen": qg}});
  };
  const env = {
    K: one("game/v4/k.gen").K,
    c4: one("game/v4/content4"),
    it: one("game/v4/items"),
    steps: one("game/v4/itemsteps").ITEM_STEPS4,
    ck: one("game/v4/cook"),
    sy: one("game/v4/story"),
    sh: one("game/v4/shelf"),
    gm: one("game/v4/gourmet"),
    ph: one("game/v4/photo"),
    tr: one("game/v4/travel"),
    mg: one("game/v4/migrate"),
    day: one("game/v4/day"),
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
const H = 3_600_000;
const ISL = "balkans";
const ME = "uidSELFTESTITEMSITEMSITEMS";
const W4 = {island: ISL, landmarks: 4};
const HOBBIES = ["travel", "cook", "gourmet", "photo", "pet"];

let opN = 0;
const newOp = () => `op-items-${++opN}`;

/**
 * 確かめ。
 * @param {boolean} ok 通るか
 * @param {string} why 落ちたときの字
 */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 文脈。
 * @param {object} over 上書き
 * @return {object} 文脈
 */
function ctx(over = {}) {
  return {uid: ME, now: T0, world: W4, seed: 7, op: "", place: "trial", ...over};
}

/**
 * 操作を1つ通す。
 * @param {object} env 一式
 * @param {object} raw 書類
 * @param {object} body 本文
 * @param {object} c 文脈
 * @return {object} 結果
 */
function act(env, raw, body, c = ctx()) {
  const b = {op: newOp(), ...body};
  const p = env.en.parseAct4(b, env.reg);
  if (!p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
  return env.en.act4(raw, p.act, p.def, {...c, op: p.act.op}, env.reg);
}
const me = (env, s, c = ctx()) => env.en.me4(s, c, env.reg).s;
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg);

/**
 * 趣味を全部開き、習熟度をそろえた書類（はじめの配りもののほかは何も持たない）。
 * @param {object} env 一式
 * @param {object} o `{lv, coins, c}`
 * @return {object} 書類
 */
function doc(env, {lv = 1, coins = 100_000, c = ctx()} = {}) {
  const s = env.en.fresh4(c.uid, c.now, ISL);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  s.intro = {done: Object.fromEntries(env.K["K-77"].map((x) => [x.ev, c.now])), seen: {}};
  for (const h of HOBBIES) {
    s.hobbies = {...s.hobbies, [h]: {at: c.now, by: "level"}};
    s.xp = {...s.xp, [h]: env.K["K-51"].cum[lv - 1]};
  }
  s.coins = coins;
  return me(env, s, c);
}

/**
 * 始めた物語を、本物の操作（`story.step`）で最後まで進める（材料をそろえる手順は材料を袋に入れ、
 * 待つ手順は待ち終えた時刻で送る）。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {string} story 物語の id
 * @param {object} c 文脈
 * @return {object} `{s, c}`（終えた書類と、最後の文脈）
 */
function finishStory(env, s, story, c = ctx()) {
  let cur = s;
  let cc = c;
  for (const step of env.it.itemSteps4(story)) {
    if (env.sy.kindOf(step) === "own") {
      const r = env.ck.recipe4(story.slice("recipe:".length));
      need(r, `料理の表に無い: ${story}`);
      cur = structuredClone(cur);
      for (const [f, n] of Object.entries(r.uses)) cur.bag[`m:${f}`] = (Number(cur.bag[`m:${f}`]) || 0) + n;
    }
    if (env.sy.kindOf(step) === "wait") {
      const ch = env.sy.openChapters(cur).find((x) => x.id === story);
      cc = ctx({...cc, now: env.sy.waitUntil(cur, ch)});
    }
    const r = act(env, cur, {type: "story.step", step}, cc);
    need(r.ok, `${story}: ${step} を進められない（${r.why}）`);
    cur = r.s;
  }
  return {s: cur, c: cc};
}

/** 報酬の外の欄（コイン・島民経験値・趣味の経験値） */
const purse = (s) => ({coins: s.coins, residentXp: s.residentXp, xp: s.xp});

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});
/** 物語が歩いて行く島の施設（画面の `aim.ts` の GO_SPOT。骨組みの章には歩くだけの手順を置かない。決定の記録 0115） */
const PLACES = new Set(["kitchen", "market", "busstop", "store", "diner"].map((x) => `go:${x}`));

add("IT-1 物語の登録: 物語ごとの手順は、どれも物語の id を持つ手順か島の施設へ歩く手順で、同じ手順が2つ無く、最後は受け取る手順。章が渡す中身（ティラナ・暗殺者のパスタ・はじめの配りもののレシピ・スフラキ）は手順を持たず、思い出の場面を章の中（ティラナは旅から帰る第4話、パスタは第3話、スフラキは美食家の章の始まり〈第5話（美食家）と第6話〉）に置く。台本に無い中身も種類ごとの型で物語を持つ（VS-4・VS-19・VS-21・決定の記録 0092）", (env) => {
  const {it, sy} = env;
  const table = env.steps;
  need(Object.keys(table).length >= 50, `物語の表が少ない: ${Object.keys(table).length}`);
  for (const [S, steps] of Object.entries(table)) {
    need(it.parseStory4(S), `物語の id の形が違う: ${S}`);
    need(new Set(steps).size === steps.length, `${S}: 同じ手順が2つある`);
    need(steps[steps.length - 1] === `reward:${S}`, `${S}: 最後が受け取る手順でない`);
    for (const st of steps) {
      need(sy.kindOf(st) && sy.isStepId(st), `${S}: 送れない手順 ${st}`);
      if (st.startsWith("go:")) need(PLACES.has(st), `${S}: 島に無い場所へ歩く ${st}`);
      else need(it.storyOfStep4(st) === S, `${S}: 手順 ${st} が物語の id を持たない`);
    }
  }
  /* 章が渡す中身 */
  const given = [["trip", "tirana", "c4"], ["recipe", "assassins-pasta", "c3"], ["recipe", env.K["K-66"].recipe, null],
    /* スフラキは美食家の章の始まりで渡す（美食家を選んだ人は第5話、名所写真家を選んだ人は第6話。決定の記録 0094） */
    ["dish", "sufllaqe", "c5g"], ["dish", "sufllaqe", "c6"]];
  for (const [kind, id, ch] of given) {
    const S = `${kind}:${id}`;
    need(it.chapterGiven4({kind, id}) && !it.itemSteps4(S).length, `${S}: 章が渡す中身なのに手順を持つ`);
    need(!it.shelfReady4(env.en.fresh4(ME, T0, ISL), S), `${S}: 章が渡す中身が棚に並ぶ`);
    if (ch) {
      const scenes = sy.chapterOf(ch).steps.filter((st) => st.startsWith(`memory:${S}.`));
      need(scenes.length >= 1, `${S}: 渡す章 ${ch} に思い出の場面が無い`);
    }
  }
  /* 台本に無い中身（型の手順） */
  for (const S of ["recipe:biryani-x", "trip:nowhere", "dish:x-dish", "landmark:x-plot", "pet:x-pet"]) {
    const st = it.itemSteps4(S);
    need(st.length >= 2 && st[st.length - 1] === `reward:${S}` &&
      st.every((x) => x.startsWith("go:") || it.storyOfStep4(x) === S), `${S}: 型の手順が無い・形が違う（${st}）`);
  }
  need(!it.parseStory4("bread") && !it.parseStory4("recipe:") && !it.parseStory4("recipe:A") &&
    !it.parseStory4("fish:x"), "形の違う物語の id を読んだ");
  return true;
});

add("IT-2 レシピ屋の棚は3つ（クッキング・旅歩き・美食家）。旅歩きの棚は都市の並び（K-25 の cities の段）が習熟度以下の行き先で、第2話が渡すティラナは並ばない。美食家の棚は K-37 の段が習熟度以下の料理。値段は K-33。習熟度が上がると幅が広がり、閉じた趣味の棚は空（V-C02-2・V-C03-7・V-C04-7・決定の記録 0092）", (env) => {
  const K = env.K;
  const cities = env.c4.CITIES4;
  let prevT = -1;
  let prevD = -1;
  for (let lv = 1; lv <= 6; lv++) {
    const s = doc(env, {lv});
    const v = env.sh.shelfView4(s);
    need(Array.isArray(v.cook) && Array.isArray(v.travel) && Array.isArray(v.gourmet), "棚が3つでない");
    const want = cities.map((c, i) => [c.id, i]).filter(([id, i]) => id !== "tirana" && K["K-25"].cities[i] <= lv);
    need(same(v.travel.map((x) => x.id), want.map(([id]) => id)), `Lv${lv}: 旅歩きの棚が違う（${v.travel.map((x) => x.id)}）`);
    need(v.travel.every((x) => x.price === K["K-33"].trip[cities.findIndex((c) => c.id === x.id)] && x.price > 0),
      `Lv${lv}: 行き先の値段が K-33 でない`);
    need(v.gourmet.every((x) => x.level <= lv && x.price === K["K-33"].dish[x.rarity]), `Lv${lv}: 料理の段か値段が違う`);
    need(v.travel.length >= prevT && v.gourmet.length >= prevD, `Lv${lv}: 習熟度が上がって棚が狭くなった`);
    prevT = v.travel.length;
    prevD = v.gourmet.length;
  }
  need(prevT > 0 && prevD > 0, "見本の前提（棚に並ぶ中身）が崩れた");
  const closed = doc(env, {lv: 6});
  closed.hobbies = {cook: closed.hobbies.cook};
  const v = env.sh.shelfView4(closed);
  need(!v.travel.length && !v.gourmet.length, "閉じた趣味の棚に並んだ");
  return true;
});

add("IT-3 行き先を買うとコインが K-33 だけ減り、その街の物語が始まる。物語を終えるまで旅に出られず、終えると出られる。物語の報酬は中身だけ（コイン・島民経験値・趣味の経験値が動かない）。持っている・物語のあいだは owned、足りないと coins、段より上は not-yet で断り、何も書かない（V-C02-2・VS-19）", (env) => {
  const s = doc(env, {lv: 1, coins: 1000});
  const row = env.sh.shelfView4(s).travel[0];
  need(row, "見本の前提（旅歩きの棚の1つ目）が崩れた");
  const go = (cur, c = ctx()) => act(env, cur, {type: "trip.go", city: row.id, ride: "walk"}, c);
  const before = go(s);
  need(!before.ok && before.why === "not-owned", `買う前に旅に出られた（${before.why}）`);
  const b = act(env, s, {type: "shelf.trip", city: row.id});
  need(b.ok && b.s.coins === 1000 - row.price && (b.s.story.items ?? []).includes(`trip:${row.id}`),
    `買えない・コインが K-33 だけ減らない・物語が始まらない（${b.why}）`);
  need(!go(b.s).ok, "物語のあいだに旅に出られた");
  const again = act(env, b.s, {type: "shelf.trip", city: row.id});
  need(!again.ok && again.why === "owned" && !again.write, `物語のあいだに2度買えた（${again.why}）`);
  const {s: fin, c} = finishStory(env, b.s, `trip:${row.id}`);
  need(same(purse(fin), purse(b.s)), `物語の報酬に中身のほかが入った: ${JSON.stringify(purse(fin))}`);
  need(go(fin, c).ok, "物語を終えても旅に出られない");
  const owned = act(env, fin, {type: "shelf.trip", city: row.id}, c);
  need(!owned.ok && owned.why === "owned", "持っている行き先を買えた");
  const poor = act(env, doc(env, {coins: row.price - 1}), {type: "shelf.trip", city: row.id});
  need(!poor.ok && poor.why === "coins" && !poor.write, "コインが足りないのに買えた");
  const far = env.c4.CITIES4.find((x, i) => env.K["K-25"].cities[i] > 1);
  const ny = act(env, doc(env, {lv: 1}), {type: "shelf.trip", city: far.id});
  need(!ny.ok && ny.why === "not-yet" && !ny.write, `段より上の行き先を買えた（${ny.why}）`);
  const tir = act(env, doc(env), {type: "shelf.trip", city: "tirana"});
  need(!tir.ok && tir.why === "owned", `第2話が渡すティラナを買えた（${tir.why}）`);
  return true;
});

add("IT-4 料理を買うと物語が始まり、物語を終えるまで飲食店街の出会える料理に入らない。終えると入る（V-C04-7・VS-19）", (env) => {
  const s = doc(env, {lv: 10});
  const row = env.sh.shelfView4(s).gourmet[0];
  need(row, "見本の前提（美食家の棚の1つ目）が崩れた");
  need(!env.gm.ownedDishes4(s).has(row.id), "買う前から持っている");
  const b = act(env, s, {type: "shelf.dish", dish: row.id});
  need(b.ok && (b.s.story.items ?? []).includes(`dish:${row.id}`) && !env.gm.ownedDishes4(b.s).has(row.id),
    `買えない・物語の前に持った（${b.why}）`);
  const {s: fin} = finishStory(env, b.s, `dish:${row.id}`);
  need(env.gm.ownedDishes4(fin).has(row.id) && same(purse(fin), purse(b.s)), "物語を終えても持たない・中身のほかが入った");
  need(!env.sh.shelfView4(fin).gourmet.some((x) => x.id === row.id), "持っている料理が棚に並ぶ");
  return true;
});

add("IT-5 名所は共同クエストで建つと布をかぶって立ち、本人が布を外すと物語が始まり、終えると撮れる。建っていない名所は外せず、外すのは1度だけ。撮れる名所は布の一覧に出さない（V-F01-1・VS-19）", (env) => {
  const s = doc(env, {lv: 10});
  const v0 = env.ph.veilsOf4(s, W4);
  need(v0.length === 4 && v0.every((x) => x.state === "veil"), `建った名所が布をかぶらない: ${JSON.stringify(v0)}`);
  need(!env.ph.unveiledOf4(s, W4).size, "布をかぶった名所を撮れる");
  const id = v0[0].id;
  const b = act(env, s, {type: "landmark.unveil", landmark: id});
  need(b.ok && env.ph.veilsOf4(b.s, W4)[0].state === "story" && !env.ph.unveiledOf4(b.s, W4).has(id),
    `布を外せない・物語の前に撮れる（${b.why}）`);
  const twice = act(env, b.s, {type: "landmark.unveil", landmark: id});
  /* 買い物の断り（もう持っている）と同じ理由で返さない（「それは、もう持っています。」と出ていた） */
  need(!twice.ok && twice.why === "already" && !twice.write, `布を2度外せた（${twice.why}）`);
  const {s: fin} = finishStory(env, b.s, `landmark:${id}`);
  need(env.ph.unveiledOf4(fin, W4).has(id) && !env.ph.veilsOf4(fin, W4).some((x) => x.id === id),
    "物語を終えても撮れない・布の一覧に残る");
  const far = env.ph.landmarks4()[10].plot.id;
  const nb = act(env, s, {type: "landmark.unveil", landmark: far});
  need(!nb.ok && nb.why === "not-built" && !nb.write, `建っていない名所の布を外せた（${nb.why}）`);
  return true;
});

add("IT-6 待つ手順の長さは、ほったらかしパンが VS-20 の8時間・2時間、ほかの物語は数値の表 K-81 の分。K-81 の鍵は物語の表の待つ手順と1つずつ合い、待ち終えるまで次へ進めない（表4-0 の注）", (env) => {
  const waits = Object.values(env.steps).flat().filter((st) => st.startsWith("wait:")).map((st) => st.slice(5));
  const min = env.K["K-81"].min;
  need(same([...waits].sort(), Object.keys(min).sort()), `K-81 と待つ手順が合わない（${waits} / ${Object.keys(min)}）`);
  for (const w of waits) need(env.sy.waitMsOf(w) === min[w] * 60_000 && min[w] > 0, `${w}: 長さが K-81 でない`);
  need(env.sy.waitMsOf("ferment") === 8 * H && env.sy.waitMsOf("rest") === 2 * H, "パンの待ち時間が VS-20 でない");
  /* 待ち終える前は not-yet */
  const S = Object.entries(env.steps).find(([, st]) => st.some((x) => x.startsWith("wait:")))[0];
  const s = doc(env, {lv: 10});
  const steps = env.it.itemSteps4(S);
  const at = steps.findIndex((x) => x.startsWith("wait:"));
  const done = {...s.story.done};
  for (const st of steps.slice(0, at)) done[`${S}:${st}`] = T0;
  s.story = {...s.story, items: [S], done};
  const ms = min[steps[at].slice(5)] * 60_000;
  const early = act(env, s, {type: "story.step", step: steps[at]}, ctx({now: T0 + ms - 1}));
  need(!early.ok && early.why === "not-yet", `待ち終える前に進めた（${early.why}）`);
  const ok = act(env, s, {type: "story.step", step: steps[at]}, ctx({now: T0 + ms}));
  need(ok.ok, `待ち終えても進めない（${ok.why}）`);
  return true;
});

add("IT-7 上の帯（VS-3）: 進められる物語が2つ以上あるとき、メインの章が先、そのあとは中身の物語を始めた順。メインの章が段の趣味で止まっているときは、始めた順の頭が先", (env) => {
  const s = doc(env, {lv: 6});
  const shelf = env.sh.shelfView4(s);
  const t1 = shelf.travel[1].id;
  const t0 = shelf.travel[0].id;
  const lm = env.ph.veilsOf4(s, W4)[0].id;
  let cur = act(env, s, {type: "shelf.trip", city: t1}).s;
  cur = act(env, cur, {type: "landmark.unveil", landmark: lm}).s;
  cur = act(env, cur, {type: "shelf.trip", city: t0}).s;
  const order = env.sy.openChapters(cur).map((ch) => ch.id);
  need(same(order, ["c1", `trip:${t1}`, `landmark:${lm}`, `trip:${t0}`]), `帯の順が違う: ${order}`);
  need(same(view(env, cur).story.open.map((x) => x.chapter), order), "画面に返す順がサーバーの順と違う");
  /* メインの章が段の趣味で止まっている（第3話はクッキング） */
  const stop = structuredClone(cur);
  for (const c of ["c1", "c2"]) stop.story.done[c] = T0;
  delete stop.hobbies.cook;
  const o2 = env.sy.openChapters(stop).map((ch) => ch.id);
  need(same(o2, [`trip:${t1}`, `landmark:${lm}`, `trip:${t0}`]), `メインが止まっているときの順が違う: ${o2}`);
  return true;
});

add("IT-8 切り替えの前から持っていた中身は、物語を見ずに持ったまま（V-C09-5 の形）: 移行は、移した旅歩きの習熟度で開いていた行き先を、物語を終えた記録で持たせる（ティラナは第2話が渡すので書かない）。レシピとペットは欄のまま", (env) => {
  const K = env.K;
  for (let lv = 1; lv <= 6; lv++) {
    const kept = env.mg.keptTrips4(K["K-51"].cum[lv - 1], T0);
    const want = env.c4.CITIES4.filter((c, i) => c.id !== "tirana" && K["K-25"].cities[i] <= lv).map((c) => `trip:${c.id}`);
    need(same(Object.keys(kept).sort(), want.sort()) && Object.values(kept).every((x) => x === T0),
      `Lv${lv}: 持ったままの行き先が違う（${Object.keys(kept)}）`);
  }
  const v3 = {island: ISL, uid: ME, made: T0 - 100 * H, coins: 120, bag: {}, bagAt: {},
    recipes: ["hottarakashi-bread"], seen: [], cooked: {}, xp: {errand: 0, cook: 0, farm: 0, pet: 0},
    dex: {}, ops: [], rev: 4, updatedAt: T0 - H};
  const mg = env.mg.migratePlayer(structuredClone(v3), {now: T0});
  need(mg.kind === "write", "移行の見本が写らない");
  const moved = me(env, mg.doc);
  need(moved.recipes.includes("hottarakashi-bread") && !env.sy.openChapters(moved).some((ch) => ch.kind === "item"),
    "持ち越したレシピを物語に戻した");
  const kept = Object.keys(moved.story.done).filter((k) => k.startsWith("trip:")).map((k) => k.slice(5));
  need(kept.length >= 1, "見本の前提（Lv1 で開いていた行き先）が崩れた");
  for (const city of kept) need(env.tr.cityOwned4(moved, city), `${city}: 持ち越した行き先に出られない`);
  return true;
});

add("IT-9 名所写真家を始めていない人も、建った名所の布を外して物語を最後まで読める。ほかの欄（コイン・島民経験値・趣味の経験値・図鑑・袋・習熟度・開いた趣味）は動かず、撮るのは locked のまま。始めると、外した布と終えた物語が引き継がれて、そのまま撮れる。最後の手順は、終えてもまだ撮れない訳を返す（V-F01-1・決定の記録 0146）", (env) => {
  const all = doc(env, {lv: 1});
  const {photo: _photo, ...hobbies} = all.hobbies;
  const s = me(env, {...all, hobbies});
  const keep = (x) => ({...purse(x), dex: x.dex, best: x.best, bag: x.bag, hobbies: x.hobbies, recipes: x.recipes, photo: x.photo, daily: x.daily});
  const shoot = (x) => act(env, x, {type: "photo.start"}).why;
  need(shoot(s) === "locked", `見本の前提が崩れた（${shoot(s)}）`);
  const was = keep(s);
  const marks = env.ph.landmarks4();
  let cur = s;
  for (const id of env.ph.veilsOf4(s, W4).map((x) => x.id)) {
    const b = act(env, cur, {type: "landmark.unveil", landmark: id});
    need(b.ok, `${id}: 始める前の人が、布を外せない（${b.why}）`);
    const open = view(env, b.s).story.open.find((x) => x.chapter === `landmark:${id}`);
    need(open?.later === "start", `${id}: まだ撮れない訳を返さない（${open?.later}）`);
    ({s: cur} = finishStory(env, b.s, `landmark:${id}`));
    need(same(keep(cur), was), `${id}: 始める前なのに、ほかの欄が動いた: ${Object.keys(was).filter((k) => !same(keep(cur)[k], was[k]))}`);
  }
  need(!env.ph.veilsOf4(cur, W4).length && shoot(cur) === "locked", `布が残る・始める前に撮れる（${shoot(cur)}）`);
  /* 始める（趣味が開くと書かれる欄と同じ形） */
  const on = structuredClone(cur);
  on.hobbies.photo = {at: T0, by: "level"};
  const lv1 = marks.slice(0, W4.landmarks).filter((m) => env.ph.unlockLv(m.order) <= 1);
  need(view(env, on).photo.pool === lv1.length && !view(env, on).photo.veils.length, "始めたあと、外した布と物語が引き継がれない");
  need(act(env, on, {type: "photo.start"}).ok, `始めても、すぐ撮れない（${shoot(on)}）`);
  /* 始めたあとの人: 撮れる名所は訳を返さず、習熟度が届かない名所は level */
  for (const m of marks.slice(0, W4.landmarks)) {
    const want = env.ph.unlockLv(m.order) <= 1 ? null : "level";
    need(env.ph.shotLater4(on, m.plot.id) === want, `${m.plot.id}: まだ撮れない訳が違う`);
  }
  return true;
});

/* ================================================================ 対照 */

const B = (name, from, to) => ({[name]: [[from, to]]});

const breaks = {
  "it-shelf-lv": {why: "旅歩きの棚で、習熟度を見ない（どの行き先も並ぶ）",
    patches: B("game/v4/shelf", "(0, travel_1.cityLevel)(i) <= lv", "true"),
    red: ["IT-2", "IT-3"]},
  "it-trip-owned": {why: "行き先は物語を終えなくても旅に出られる",
    patches: B("game/v4/travel",
      "return !!content4_1.CHAPTER_ITEMS4.trip[id] || (0, items_1.itemDone4)(s, (0, items_1.storyId4)(\"trip\", id));",
      "return true;"),
    red: ["IT-2", "IT-3", "IT-7"]},
  "it-dish-given": {why: "章が渡す料理（スフラキ）を、章が渡す中身と見ない（棚の物語の手順を持つ）",
    patches: B("game/v4/items", "return !!content4_1.CHAPTER_ITEMS4.dish[it.id];", "return false;"),
    red: ["IT-1"]},
  "it-dish-owned": {why: "料理は物語を終えなくても持っている",
    patches: B("game/v4/gourmet", ".filter((id) => (0, items_1.itemDone4)(s, (0, items_1.storyId4)(\"dish\", id))));",
      ".filter((id) => !!id));"),
    red: ["IT-4"]},
  "it-unveil-built": {why: "建っていない名所の布も外せる",
    patches: B("game/v4/shelf", "return { why: \"not-built\" };", "{}"),
    red: ["IT-5"]},
  "it-unveil-photo": {why: "布を外す操作が、名所写真家を始めているかを見る（直す前）",
    patches: B("game/v4/parts/shelf", "type: \"landmark.unveil\",", "type: \"landmark.unveil\", hobby: \"photo\","),
    red: ["IT-9"]},
  "it-later": {why: "名所の物語の手順が、まだ撮れない訳を返さない",
    patches: B("game/v4/story", "if (later)\n", "if (false)\n"),
    red: ["IT-9"]},
  "it-wait": {why: "待つ手順の長さを K-81 から読まない（パンのほかは待たない）",
    patches: B("game/v4/story", "return typeof min === \"number\" ? min * 60000 : null;", "return null;"),
    red: ["IT-6"]},
  "it-order": {why: "中身の物語を、始めた順の逆に並べる",
    patches: B("game/v4/story", "for (const ch of itemChapters(s)) {\n        if (!chapterDone(s, ch))",
      "for (const ch of itemChapters(s).reverse()) {\n        if (!chapterDone(s, ch))"),
    red: ["IT-7"]},
  "it-keep": {why: "移行で、開いていた行き先を持たせない",
    patches: B("game/v4/migrate", "out[(0, items_1.storyId4)(\"trip\", c.id)] = now;", ""),
    red: ["IT-8"]},
  "it-reward": {why: "中身の物語の受け取る手順で、コインを10付ける",
    patches: B("game/v4/story", "if (it.kind === \"recipe\") {",
      "s.coins = (Number(s.coins) || 0) + 10;\n        if (it.kind === \"recipe\") {"),
    red: ["IT-3", "IT-4", "IT-9"]},
};

if (!checks.length) blind("確かめが無い");
/* 狙いは確かめの番号で書き、名前に直す */
for (const b of Object.values(breaks)) {
  b.red = b.red.map((id) => {
    const c = checks.find((x) => x.name.startsWith(`${id} `));
    if (!c) blind(`狙いの確かめが無い: ${id}`);
    return c.name;
  });
}

await runAll({
  title: "島のくらし Ver.4 の中身の物語（決定の記録 0092）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
