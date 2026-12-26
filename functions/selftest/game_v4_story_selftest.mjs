/**
 * **島のくらし Ver.4 の物語（島民レベルの物語 第1話〜第9話・レシピの物語 ほったらかしパン）が、
 * 仕様（`docs/island-game-v4-story.md` VS-5・VS-6・VS-12〜VS-20・`island-game-v4.md` V-G01-3。
 * 決定の記録 0083）どおりか。**
 *
 *     node functions/selftest/game_v4_story_selftest.mjs
 *     BREAK=st-order node functions/selftest/game_v4_story_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（偽物が壊れている）。
 *
 * 本物の `lib/game/v4/*.js` を、偽の Firestore（`game_harness.mjs`）で回す。本番にも資格情報にも触らない。
 * 期待する値（章の骨組み・待ち時間・正解）は、この見張りが仕様の表3-1・表4-1 と依頼の取り決めから
 * 別に組む（`story.ts` の表を写さない）。K-77 の手順は K の写し（`k.gen.ts`）と突き合わせる。
 *
 * 足（確かめ）の名前の頭は ST。
 *
 * ## 対照
 *
 * 守りを1本ずつ外した写し（書き出した JS の字を置き換える）で回し直して、狙った確かめだけが
 * 赤くなるかを見る（`docs/island-standards.md` §15）。**どの足にも対照が1本ある。**
 */

import {readFileSync} from "node:fs";
import {dirname, join, resolve} from "node:path";
import {
  copy,
  LIB,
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
const merge = (a, b) => {
  const out = {...a};
  for (const [k, v] of Object.entries(b)) out[k] = [...(out[k] ?? []), ...v];
  return out;
};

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
  const one = (name, stubs = {}) =>
    load(name, {holder, patches: only(patches, closure(name)), stubs: {[STOCK]: qg, ...stubs}});
  const env = {
    patches,
    holder,
    K: one("game/v4/k.gen").K,
    rules: one("game/rules.gen"),
    qg,
    day: one("game/v4/day"),
    lv: one("game/v4/level"),
    sy: one("game/v4/story"),
    go: one("game/v4/gourmet"),
    ck: one("game/v4/cook"),
    en: one("game/v4/engine"),
    mg: one("game/v4/migrate"),
    parts: one("game/v4/parts"),
    it: one("game/v4/items"),
    ph: one("game/v4/photo"),
    h4: one("game/v4/http4", {crypto: fixedCrypto(7)}),
    /** 細工を足した一式（骨組みに手順を足した表で読む、など） */
    with: (extra) => envOf(merge(patches, extra)),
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
const ME = "uidSELFTESTSTORYSTORYSTORYS";
const W1 = {island: ISL, landmarks: 1};
const W0 = {island: ISL, landmarks: 0};
const P = (uid) => `gamePlayers/${ISL}_${uid}`;
const TR = (uid) => `gameTrial/${ISL}_${uid}`;

/** ほったらかしパンの物語の id（決定の記録 0092。前の版の章の id は `bread`） */
const BR = "recipe:hottarakashi-bread";
/**
 * **章の骨組み**（依頼の取り決めと、物語の仕様 表3-1・表4-1 から、この見張りが別に組む）。
 * `[先の章, 段の趣味, 段, 手順]`
 */
const WANT = {
  c1: [[], null, 1, ["talk:bird.c1", "memory:c1", "k77:pick", "k77:shake", "talk:nextlevel.c1end"]],
  c2: [["c1"], null, 1, ["talk:takashi.c2", "k77:dispatch", "memory:c2", "talk:takashi.c2end"]],
  c3: [["c2"], "cook", 2, ["talk:chef.c3", "reward:recipe:assassins-pasta",
    "memory:recipe:assassins-pasta.5", "k77:cook", "memory:c3", "talk:nextlevel.c3", "k77:eat", "open:book",
    "wear:dish", "memory:recipe:assassins-pasta.8", "talk:chef.c3end"]],
  c4: [["c3"], null, 2, ["talk:nextlevel.c4", "tap:dishes", "memory:c4", "k77:sellShop", "k77:receiveTrip",
    "memory:trip:tirana.2", "go:market", "talk:fred.c4", "memory:recipe:raisin-walnut-bread.1", "k77:buyRecipe", "k77:n:cook:40",
    "memory:recipe:raisin-walnut-bread.3", "open:level", "talk:nextlevel.c4end",
    "memory:recipe:raisin-walnut-bread.6", "choose"]],
  c5g: [["c4"], "chosen:gourmet", 3, ["talk:nextlevel.c5g", "reward:dish:sufllaqe",
    "memory:dish:sufllaqe.2", "go:diner", "k77:media1",
    "memory:c5g", "go:rest", "go:edit", "k77:enqueue", "k77:receiveEdit", "talk:takashi.c5",
    "k77:trip2city", "open:daily", "talk:nextlevel.c5end"]],
  c5p: [["c4"], "chosen:photo", 3, ["talk:bird.c5p", "go:tower", "k77:media1", "memory:c5p",
    "go:rest", "go:edit", "k77:enqueue", "k77:receiveEdit", "talk:takashi.c5", "k77:trip2city",
    "open:daily", "talk:bird.c5end"]],
  c6: [["c5g", "c5p"], "remaining", 4, ["talk:nextlevel.c6", "reward:dish:sufllaqe",
    "memory:dish:sufllaqe.2", "k77:media2", "k77:sellMedia",
    "open:buffs", "k77:cook2", "talk:takashi.c6", "k77:dispatch2", "memory:c6",
    "talk:takashi.c6end"]],
  c7: [["c6"], "pet", 5, ["talk:bird.c7", "go:store", "go:diner-back", "talk:kitten.c7",
    "memory:c7", "go:petshop", "k77:adoptPet", "k77:petCare", "wear:pet", "talk:bird.c7end"]],
  /* 第8話から先（VS-27）: 島民レベルで開く。趣味の行動は `play:`、最後は会話 */
  c8: [["c7"], "level", 5, ["talk:bird.c8", "go:tower", "play:photo", "talk:nextlevel.c8",
    "memory:c8", "talk:bird.c8end"]],
  c9: [["c8"], "level", 5, ["talk:takashi.c9", "play:dispatch", "talk:nextlevel.c9",
    "memory:c9", "talk:takashi.c9end"]],
  [BR]: [[], null, null, ["talk:fred.bread", "memory:bread1", "go:market", "own:flour:2",
    "go:kitchen", "talk:chef.bread", "quiz:water", "tap:knead", "wait:ferment", "tap:lid",
    "memory:bread2", "wait:rest", "tap:bake", "memory:bread3",
    "reward:recipe:hottarakashi-bread"]],
};
/** メインの章（第5話は2通り） */
const MAIN = ["c1", "c2", "c3", "c4", "c5g", "c5p", "c6", "c7", "c8", "c9"];
/** 第8話から先の、開く島民レベルと報酬（表3-1-2。見張りが別に持つ） */
const GATE = {c8: {level: 6, xp: 100, coins: 200}, c9: {level: 7, xp: 100, coins: 200}};
/** 待ち時間（VS-20: 発酵8時間・二度目2時間） */
const WAIT = {ferment: 8 * H, rest: 2 * H};
/** 水の量の3択（表4-1。500ml のペットボトルでコップ1杯と3分の1） */
const WATER = {choices: ["250ml", "375ml", "500ml"], answer: "375ml"};
const BREAD = "hottarakashi-bread";
const PASTA = "assassins-pasta";
/**
 * **仕組みを教える手順**（2026-12-13 の指摘で足した8つ。章 → 手順。第5話は2通りとも同じ2つ）。
 * どれも行動を出さず、島民経験値・コイン・袋・スタミナを動かさない（VS-12・VS-19）
 */
const TEACH = {
  c3: ["open:book", "wear:dish"],
  c4: ["go:market", "open:level"],
  c5g: ["go:rest", "open:daily"],
  c5p: ["go:rest", "open:daily"],
  c6: ["open:buffs"],
  c7: ["wear:pet"],
};
/** 趣味を遊んだと数える行動（数値の試算の `plays` と同じ。見張りが別に持つ） */
const PLAY = {travel: "dispatch", cook: "cook", gourmet: "dine", photo: "photo", pet: "petCare"};

let opN = 0;
const newOp = () => `op-story-${++opN}`;

/** 落とす */
function need(ok, why) {
  if (!ok) throw new Error(why);
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 操作の文脈。
 * @param {object} over 上書き
 * @return {object} 文脈
 */
function ctx(over = {}) {
  return {uid: ME, now: T0, world: W1, seed: 7, op: "", place: "trial", ...over};
}

/**
 * 受け口に1操作を通す（取引の外。書類の写しだけ）。
 * @param {object} env 一式
 * @param {object | null} raw 書類
 * @param {object} body 本文（`op` は付ける）
 * @param {object} c 文脈
 * @return {object} 結果
 */
function act(env, raw, body, c = ctx()) {
  const b = {op: newOp(), ...body};
  const p = env.en.parseAct4(b, env.reg);
  if (!p) throw new Error(`形が違う: ${JSON.stringify(body)}`);
  return env.en.act4(raw, p.act, p.def, {...c, op: p.act.op}, env.reg);
}

/**
 * 受け口に続けて通し、書類を進める（断られたら落とす）。
 * @param {object} env 一式
 * @param {object} s 書類
 * @param {object[]} bodies 本文
 * @param {object} c 文脈
 * @return {object} 書類
 */
function drive(env, s, bodies, c = ctx()) {
  let cur = s;
  for (const b of bodies) {
    const r = act(env, cur, b, c);
    if (r.kind !== "done" || !r.ok) {
      throw new Error(`断られた: ${JSON.stringify(b)} → ${r.why ?? r.kind}`);
    }
    cur = r.s;
  }
  return cur;
}

/** 読み出しの取引（頭の片付けだけ）の後の書類 */
const me = (env, s, c = ctx()) => env.en.me4(s, c, env.reg).s;
/** 画面に返す `story` 欄 */
const view = (env, s, c = ctx()) => env.en.view4(s, c, env.reg).story;
const ev = (e) => ({type: "trial.event", ev: e});
const step = (id, extra = {}) => ({type: "story.step", step: id, ...extra});

/**
 * 試しの書類（デイリーは空にして、物語と導入クエストの動きだけを見る）。
 * @param {object} env 一式
 * @param {object} c 文脈
 * @return {object} 書類
 */
function quiet(env, c = ctx()) {
  const s = env.en.fresh4(c.uid, c.now);
  s.daily = {day: env.day.day4(c.now), at: c.now, tasks: []};
  return s;
}

/** 物語の操作で動いてよいもの（`story`・操作の控え・書いた回数と時刻・レシピ）を除いた写し */
function rest(d) {
  const x = copy(d);
  for (const k of ["story", "ops", "rev", "updatedAt", "recipes"]) delete x[k];
  return x;
}

/**
 * **物語を本人の操作で進める。** 記録する手順は `story.step`、K-77 の手順は遊んだ行動
 * （`trial.event`。遊びの部品が出すのと同じ名前）、`choose` は選ぶ段の操作。選ぶ段（第4話の終わり）と第6話・第7話の
 * 段の趣味は、デイリーの島民経験値の代わりに、その段の頭まで島民経験値を足して開く（決定の記録 0102）。
 * @param {object} env 一式
 * @param {object} o `{s, pick, bread, stop, world, uid, check}`。`stop` は `"<章>/<手順>"`
 *   （その手順の前で止める）か、章の id（その章の前で止める）。ほったらかしパンは、第3話を終えたら買った形で
 *   物語を始める（決定の記録 0092。`bread: false` でも始め、手順だけ進めない。`buy: false` なら買わない）
 * @return {{s: object, now: number}} 書類と時計
 */
function play(env, o = {}) {
  const pick = o.pick ?? "gourmet";
  const other = pick === "gourmet" ? "photo" : "gourmet";
  const world = o.world ?? W1;
  const uid = o.uid ?? ME;
  let now = T0;
  const c = () => ctx({now, world, uid});
  let s = o.s ?? quiet(env, c());
  const fill = (key) => {
    const head = env.lv.levelFloor(typeof key === "number" ? key : env.K["K-03"][key]);
    if (s.residentXp < head) {
      s = copy(s);
      env.lv.gainResident(s, head - s.residentXp);
      env.lv.syncUnlocks(s, world, now);
    }
  };
  const send = (id, extra = {}) => {
    const pre = me(env, s, c());
    const r = act(env, pre, step(id, extra), c());
    if (!r.ok) throw new Error(`物語の手順が断られた: ${id} → ${r.why}`);
    o.check?.(pre, r, id);
    s = r.s;
  };
  const doStep = (ch, id) => {
    const kind = env.sy.kindOf(id);
    if (kind === "k77") {
      const e = id.slice(4);
      const m = /^n:([a-z]+):(\d+)$/.exec(e);
      const row = k77Row(env.K, e);
      const want = m ? Number(row.ev.split(":")[2]) : 1;
      const done = Math.min(want, env.lv.stepProgress(s, row).n);
      const left = want - done;
      const name = m ? PLAY[m[1]] : e === "media1" ? PLAY[pick] : e === "media2" ? PLAY[other] : e;
      s = drive(env, s, Array.from({length: left}, () => ev(name)), c());
    } else if (kind === "play") {
      s = drive(env, s, [ev(id.slice(5))], c());
    } else if (kind === "choose") {
      /* 導入クエストだけでは選ぶ段に届かない（決定の記録 0102）。デイリーの島民経験値の代わりに、段の頭まで足す */
      fill("choice");
      if (!s.hobbies[pick]) s = drive(env, s, [{type: "choose", hobby: pick}], c());
    } else if (kind === "quiz") {
      send(id, {pick: WATER.answer});
    } else if (kind === "wait") {
      now = env.sy.waitUntil(s, ch);
      send(id);
    } else if (kind === "own") {
      s = copy(s);
      s.bag = {...s.bag, "m:flour": Math.max(2, Number(s.bag["m:flour"]) || 0)};
      send(id);
    } else if (kind === "wear") {
      /* 着せ替えは本物の操作（wear.set）で付ける。図鑑とペットは、遊びの部品が書く分を置く
         （trial.event は図鑑もペットも書かない） */
      s = copy(s);
      if (id === "wear:dish") {
        s.dex = {[`d:${PASTA}`]: now, ...s.dex};
        s = drive(env, s, [{type: "wear.set", item: `d:${PASTA}`, pet: s.wear?.pet ?? null}], c());
      } else {
        const pet = env.rules.PETS[0].id;
        if (!(s.pets ?? []).includes(pet)) s.pets = [...(s.pets ?? []), pet];
        s = drive(env, s, [{type: "wear.set", item: s.wear?.item ?? null, pet}], c());
      }
      send(id);
    } else {
      send(id);
    }
  };
  const order = ["c1", "c2", "c3", BR, "c4", pick === "gourmet" ? "c5g" : "c5p", "c6", "c7", "c8", "c9"]
    .filter((id) => id !== BR || o.bread !== false);
  for (const id of order) {
    if (o.stop === id) break;
    if (id === "c6") fill("remaining");
    if (id === "c7") fill("pet");
    if (GATE[id]) fill(GATE[id].level);
    const ch = env.sy.chapterOf(id);
    for (const st of ch.steps) {
      if (o.stop === `${id}/${st}`) return {s, now};
      /* ほかの章が渡した料理の手順（第5話で受け取った人の、第6話のスフラキ）は済んでいる。決定の記録 0094 */
      if (/^(?:reward|memory):dish:/.test(st) && env.sy.stepDone(s, ch, st)) continue;
      doStep(ch, st);
    }
    if (id === "c3" && o.buy !== false) {
      /* 第3話を終えたら、レシピ屋でパンを買った形にする（買う操作そのものは ST-4 が見る） */
      s = copy(s);
      s.story = {...s.story, items: [...new Set([...(s.story.items ?? []), BR])]};
    }
  }
  return {s, now};
}

/* ---------------------------------------------------------------- 口 */

/**
 * 偽の置き場を作る（書類を置き、書いた記録を空にする）。
 * @param {object} docs 道 → 中身
 * @return {object} 偽の置き場
 */
function seedDb(docs = {}) {
  const f = makeDb();
  for (const [p, d] of Object.entries(docs)) {
    f.docs.set(p, {v: copy(d), ver: 0});
  }
  return f;
}
const dump = (f) => Object.fromEntries([...f.docs].map(([p, d]) => [p, d.v]));

/**
 * Ver.4 の口を叩く道具（関所は あやと・テスター `UID.t`。切り替えの前）。
 * @param {object} env 一式
 * @param {object} f 偽の置き場
 * @param {number} t 時計の始め
 * @return {object} `{call, quota, clock}`
 */
function v4Caller(env, f, t = T0) {
  env.holder.db = f.db;
  const clock = {t};
  const gate = {open: false, testers: new Set([UID.t])};
  const http = {handleGame: (q, res, deps) => env.h4.handleV4(q, res, deps, gate)};
  const c = caller(http, clock);
  return {...c, clock};
}

/** いまの形（第3版）の遊ぶ人の書類 */
function v3Doc(uid) {
  return {island: ISL, uid, made: T0 - 100 * H, coins: 120,
    bag: {"m:flour": 2}, bagAt: {"m:flour": T0 - 50 * H}, recipes: [BREAD], seen: [],
    cooked: {}, xp: {errand: 0, cook: 0, farm: 0, pet: 0}, dex: {}, ops: [], rev: 4,
    updatedAt: T0 - H};
}

/* ================================================================ 確かめ */

const checks = [];
const add = (name, run) => checks.push({name, run});

/**
 * 骨組みの K-77 の手順（`k77:<ev>` の ev）に当たる K-77 の行。回数の条件（`n:<趣味>:<回数>`）は、id の回数ではなく
 * 同じ趣味の回数の条件の行を引く（`story.ts` の k77Progress と同じ読み。id は画面との取り決めの名前で、回数は K-77 が持つ）
 * @param {object} K K の写し
 * @param {string} e 手順の ev
 * @return {object | undefined} K-77 の行
 */
function k77Row(K, e) {
  const m = /^n:([a-z]+):\d+$/.exec(e);
  return K["K-77"].find((r) => r.ev === e) ?? (m ? K["K-77"].find((r) => r.ev.startsWith(`n:${m[1]}:`)) : undefined);
}

add("ST-1 章の骨組みは取り決めのとおり（章・先の章・段の趣味・段・手順の id と並び）。手順の種類は id の頭で決まり、待ちは8時間・2時間、水の量の正解は 375ml、報酬のレシピは料理の表に在る", (env) => {
  const S = env.sy;
  need(same(S.STORY.map((ch) => ch.id), Object.keys(WANT)), `章の並びが違う: ${S.STORY.map((ch) => ch.id)}`);
  for (const ch of S.STORY) {
    const [after, needH, stage, steps] = WANT[ch.id];
    need(same(ch.steps, steps), `${ch.id} の手順が違う: ${ch.steps.join(" → ")}`);
    need(same(ch.after, after) && ch.need === needH, `${ch.id} の開く条件が違う`);
    if (stage !== null) need(ch.stage === stage, `${ch.id} の段が ${ch.stage}（${stage}）`);
    need(ch.kind === (MAIN.includes(ch.id) ? "main" : "item"), `${ch.id} の種類が違う`);
    need(new Set(ch.steps).size === ch.steps.length, `${ch.id} に同じ手順が2つある`);
    for (const [i, st] of ch.steps.entries()) {
      const head = st === "choose" ? "choose" : st.split(":")[0];
      need(S.kindOf(st) === head, `${st} の種類が ${S.kindOf(st)}`);
      need(S.STEP_IDS.has(st) === !["k77", "choose", "play"].includes(head), `${st} を画面から送れる・送れないが違う`);
      /* 待つ手順の直前は、記録する手順（記録した時刻から待つ） */
      if (head === "wait") need(i > 0 && S.STEP_IDS.has(ch.steps[i - 1]), `${st} の直前に時刻が無い`);
    }
  }
  need(same({...S.STORY_WAIT_MS}, WAIT), `待ち時間が違う: ${JSON.stringify(S.STORY_WAIT_MS)}`);
  need(same(S.STORY_QUIZ.water, WATER), `水の量の問いが違う: ${JSON.stringify(S.STORY_QUIZ.water)}`);
  for (const slug of [PASTA, BREAD]) need(env.ck.recipe4(slug), `${slug} が料理の表に無い`);
  need(!S.kindOf("nope:x") && !S.kindOf("talk:") && !S.kindOf("k77"), "知らない形の手順を読んだ");
  /* パンと同時に進む章（第4話〜第7話）と、同じ手順の id を持たない（どちらの手順か決まる）。
     着く手順（go:）だけは同じ場所なので、両方を同じ書き込みで済ませる（ST-21） */
  const bread = new Set(WANT[BR][3]);
  for (const id of ["c4", "c5g", "c5p", "c6", "c7", "c8", "c9"]) {
    const dup = WANT[id][3].filter((st) => bread.has(st) && !st.startsWith("go:"));
    need(!dup.length, `${id} とパンが同じ手順を持つ: ${dup}`);
  }
  /* 仕組みを教える手順は、取り決めの章の、取り決めの位置に在る */
  for (const [id, list] of Object.entries(TEACH)) {
    for (const st of list) need(S.chapterOf(id).steps.includes(st), `${id} に ${st} が無い`);
  }
  /* 第8話から先は、開く島民レベルと報酬の行を持ち、最後の手順が会話（報酬は章を終えた書き込みで付く。VS-27） */
  need(same(env.K["K-82"], GATE), `K-82 が違う: ${JSON.stringify(env.K["K-82"])}`);
  for (const ch of S.STORY.filter((x) => x.need === "level")) {
    need(GATE[ch.id] && ch.steps[ch.steps.length - 1].startsWith("talk:"), `${ch.id} の行が無い・最後が会話でない`);
  }
  need(S.kindOf("open:book") === "open" && S.kindOf("wear:dish") === "wear", "open:・wear: の種類が読めない");
  return true;
});

add("ST-2 K-77 の19行（ev）は、第1話〜第7話にちょうど1回ずつ入る（第5話の2通りは同じ組。回数の条件の手順は、id の趣味で K-77 の行を引く）。章の K-77 の手順の段は章の段と同じで、パンには入らない（VS-12）", (env) => {
  const S = env.sy;
  const k77 = (id) => S.chapterOf(id).steps.filter((st) => st.startsWith("k77:")).map((st) => k77Row(env.K, st.slice(4))?.ev ?? st.slice(4));
  const rows = env.K["K-77"].map((r) => r.ev);
  need(rows.length === 19, `K-77 が ${rows.length} 行`);
  const got = ["c1", "c2", "c3", "c4", "c5g", "c6", "c7"].flatMap(k77);
  need(same([...got].sort(), [...rows].sort()), `K-77 の行と章の手順が合わない: ${got.join(",")}`);
  need(same(k77("c5g"), k77("c5p")), "第5話の2通りで K-77 の手順が違う");
  need(!k77(BR).length, "パンに K-77 の手順がある");
  for (const id of MAIN) {
    const ch = S.chapterOf(id);
    for (const e of k77(id)) {
      const row = k77Row(env.K, e);
      need(row.stage === ch.stage, `${id} の ${e} が段 ${row.stage}（章は ${ch.stage}）`);
    }
  }
  return true;
});

add("ST-3 物語の操作は行動を出さず、島民経験値・コイン・袋・スタミナ・導入クエスト・デイリーを動かさない（報酬の手順はレシピと、第3話のパスタに添える食材だけ。ST-12。第8話から先の話を終えた書き込みは K-82 の報酬だけ）。第1話〜第9話とパンを通すと、K-77 の19手順が全部終わる（VS-12・VS-19）", (env) => {
  let n = 0;
  const check = (pre, r, id) => {
    n++;
    const gate = r.got.story.sealed.map((x) => GATE[x]).find(Boolean);
    const drop = (d) => id !== `reward:recipe:${PASTA}` ? d : {...d, bag: null, bagAt: null};
    const [a, b] = [drop(rest(pre)), drop(rest(r.s))];
    if (gate) {
      /* 話を終えた報酬だけが動く */
      const lv = [];
      for (let l = env.lv.residentLevel(a.residentXp) + 1; l <= env.lv.residentLevel(a.residentXp + gate.xp); l++) lv.push(l);
      need(b.residentXp === a.residentXp + gate.xp &&
        b.coins === a.coins + gate.coins + lv.reduce((x, l) => x + env.lv.levelCoins(l), 0), `${id}: 話を終えた報酬が違う`);
      need(same(r.got.progress?.chapter, {id: r.got.story.chapter, xp: gate.xp, coins: gate.coins}), `${id}: 報酬を返さない`);
      for (const x of [a, b]) for (const k of ["residentXp", "coins", "stamina"]) delete x[k];
    } else {
      need(r.got.progress === undefined, `${id}: 物語の操作で進みが出た: ${JSON.stringify(r.got.progress)}`);
    }
    need(same(a, b), `${id}: 物語の操作で、物語とレシピの外が動いた`);
    const added = r.s.recipes.filter((x) => !pre.recipes.includes(x));
    const slug = env.sy.rewardOf(id);
    need(r.s.recipes.length === pre.recipes.length + added.length && pre.recipes.every((x) => r.s.recipes.includes(x)),
      `${id}: レシピが減った`);
    need(slug ? added.every((x) => x === slug) : !added.length, `${id}: 報酬の手順でないのにレシピが開いた・違うレシピが開いた`);
    need(!slug || r.s.recipes.includes(slug), `${id}: 報酬の手順でレシピが開かない`);
    const keys = Object.keys(r.s.story.done).filter((k) => !(k in pre.story.done));
    // 章を終えた記録の鍵は章の id（中身の物語の id は `recipe:<slug>` の形で「:」を含む。決定の記録 0092）
    const isCh = (k) => env.sy.STORY.some((ch) => ch.id === k);
    // 章が渡す料理の手順は、料理を持っている記録（`dish:<料理>`。物語の id で「:」を含む）も書く（決定の記録 0094。ST-22 が見る）
    // 材料を添えるレシピの手順は、添えた記録（`gift:<物語の id>`）も書く（決定の記録 0115。ST-26 が見る）
    const steps = keys.filter((k) => !isCh(k) && !(id.startsWith("reward:") && k === `gift:${id.slice("reward:".length)}`) && !(id.startsWith("reward:dish:") && k === id.slice("reward:".length)));
    const sealed = keys.filter(isCh);
    need(steps.length === 1, `${id}: 手順の記録が1つでない（${steps}）`);
    need(same(sealed, r.got.story.sealed) && sealed.every((ch) => r.s.story.done[ch] === r.s.updatedAt),
      `${id}: 章の記録が返したものと違う（${sealed} / ${r.got.story.sealed}）`);
  };
  for (const pick of ["gourmet", "photo"]) {
    const {s} = play(env, {pick, check});
    const done = new Set(Object.keys(s.intro.done));
    const left = env.K["K-77"].filter((r) => !done.has(r.ev)).map((r) => r.ev);
    need(!left.length, `${pick}: 終わっていない K-77 の手順: ${left}`);
    const v = view(env, s);
    const five = pick === "gourmet" ? "c5g" : "c5p";
    need(v.chapter === null && v.step === null && !v.open.length, `${pick}: 最後の話のあとも章が残る`);
    need(same(v.done, ["c1", "c2", "c3", "c4", five, "c6", "c7", "c8", "c9", BR]), `${pick}: 終えた章が違う: ${v.done}`);
    const unsealed = v.done.filter((ch) => typeof s.story.done[ch] !== "number");
    need(!unsealed.length, `${pick}: 章を終えた記録が無い: ${unsealed}`);
  }
  need(n > 60, `物語の操作を ${n} 回しか通していない`);
  return true;
});

add("ST-4 章は第1話から順に1つずつ。第3話はクッキング・第5話は選んだ趣味・第6話は残りの趣味・第7話はペットが開くまで始まらず、そのあいだは開く島民レベルを出す。パンは第3話のあと、メインと並行に進む（VS-13・VS-20）", (env) => {
  const K3 = env.K["K-03"];
  const S = env.sy;
  /* 始めた日: 第1話だけ */
  let s = me(env, quiet(env));
  let v = view(env, s);
  need(v.chapter === "c1" && v.ready && v.step.step === "talk:bird.c1" && same(v.open.map((x) => x.chapter), ["c1"]),
    `始めた日が第1話でない: ${JSON.stringify(v)}`);
  for (const id of ["talk:takashi.c2", "talk:fred.bread", "talk:chef.c3"]) {
    const r = act(env, s, step(id));
    need(!r.ok && r.why === "not-now", `始まっていない章の ${id} を通した（${r.why}）`);
  }
  /* 第3話: クッキングが開いていなければ始まらない（導入クエストで開くので、閉じた書類は関数で見る） */
  s = play(env, {stop: "c3", bread: false}).s;
  v = view(env, s);
  need(v.chapter === "c3" && v.ready && v.step.step === "talk:chef.c3", `第2話のあとが第3話でない: ${JSON.stringify(v)}`);
  const shut = copy(s);
  delete shut.hobbies.cook;
  const vs = S.storyView(shut);
  need(vs.chapter === "c3" && !vs.ready && vs.step === null && vs.level === K3.cook && !vs.open.length,
    `クッキングが閉じていても第3話が始まる・開くレベルが違う: ${JSON.stringify(vs)}`);
  need(S.takeStep(shut, "talk:chef.c3", undefined, ISL, T0).why === "not-now", "クッキングが閉じていても第3話を進めた");
  /* パンは第3話のあと。第4話と交互に進められる */
  const mid = play(env, {stop: "c3/talk:chef.c3end", bread: false}).s;
  const early = act(env, mid, step("talk:fred.bread"));
  need(!early.ok && early.why === "not-now", "第3話の途中でパンを始めた");
  const midRich = copy(mid);
  midRich.coins = 100000;
  const earlyBuy = act(env, me(env, midRich), {type: "recipe.buy", recipe: BREAD});
  need(!earlyBuy.ok && earlyBuy.why === "not-yet", `第3話の途中でパンを買えた（${earlyBuy.why}）`);
  /* パンは第3話のあと、レシピ屋で買うと始まる（VS-20・決定の記録 0092）。買うまでは帯に出ない */
  const unbought = play(env, {stop: "c4", bread: false, buy: false}).s;
  v = view(env, unbought);
  need(same(v.open.map((x) => x.chapter), ["c4"]), `買う前にパンが始まった: ${v.open.map((x) => x.chapter)}`);
  const rich = copy(unbought);
  rich.coins = 100000;
  const bought = act(env, me(env, rich), {type: "recipe.buy", recipe: BREAD});
  need(bought.ok && same(view(env, bought.s).open.map((x) => x.chapter), ["c4", BR]),
    `買ってもパンが始まらない（${bought.why}）`);
  s = play(env, {stop: "c4", bread: false}).s;
  v = view(env, s);
  need(same(v.open.map((x) => x.chapter), ["c4", BR]), `第3話のあと、第4話とパンが並ばない: ${v.open.map((x) => x.chapter)}`);
  s = drive(env, s, [step("talk:nextlevel.c4"), step("talk:fred.bread"), step("tap:dishes"), step("memory:bread1")]);
  need(view(env, s).step.step === "memory:c4", "第4話とパンを交互に進められない");
  /* 第5話は選んだ趣味のほう */
  for (const [pick, mine, theirs] of [["gourmet", "talk:nextlevel.c5g", "talk:bird.c5p"],
    ["photo", "talk:bird.c5p", "talk:nextlevel.c5g"]]) {
    s = play(env, {pick, stop: pick === "gourmet" ? "c5g" : "c5p", bread: false}).s;
    v = view(env, s);
    need(v.chapter === (pick === "gourmet" ? "c5g" : "c5p") && v.ready && v.step.step === mine,
      `${pick} を選んだ人の第5話が違う: ${JSON.stringify(v)}`);
    const r = act(env, s, step(theirs));
    need(!r.ok && r.why === "not-now", `${pick} を選んだ人に、もう一方の第5話を進めさせた`);
  }
  /* 第6話は残りの趣味（デイリーの島民経験値で開く）、第7話はペットが開くまで待つ */
  for (const [stop, key, first] of [["c6", "remaining", "talk:nextlevel.c6"], ["c7", "pet", "talk:bird.c7"]]) {
    s = play(env, {stop, bread: false}).s;
    if (stop === "c7") {
      /* play は第7話の前で止まるので、第6話までの段の頭（残りの趣味）だけ足した書類になっている */
      need(!s.hobbies.pet, "ペットが先に開いている（見本が壊れている）");
    }
    v = view(env, s);
    need(v.chapter === stop && !v.ready && v.step === null && v.level === K3[key] &&
      same(v.open.map((x) => x.chapter), [BR]),
      `${stop}: 段の趣味が開く前に始まる・開くレベルが違う: ${JSON.stringify(v)}`);
    const r = act(env, s, step(first));
    need(!r.ok && r.why === "not-now", `${stop}: 段の趣味が開く前に進めた`);
    s = copy(s);
    env.lv.gainResident(s, env.lv.levelFloor(K3[key]) - s.residentXp);
    s = me(env, s);
    v = view(env, s);
    need(v.ready && v.step.step === first, `${stop}: 段の趣味が開いても始まらない`);
    need(act(env, s, step(first)).ok, `${stop}: 段の趣味が開いても進めない`);
  }
  return true;
});

add("ST-5 話の途中で離れても、次に開いたときは続きの手順から始まる。待つ手順のあいだも、ほかの趣味とメインの章を遊べる（VS-6）", async (env) => {
  const f = seedDb();
  const a = v4Caller(env, f);
  const post = (call, body) => call("POST", "/game/v4/act", "Bearer t", {op: newOp(), ...body});
  for (const id of ["talk:bird.c1", "memory:c1"]) {
    const r = await post(a.call, step(id));
    need(r.status === 200 && r.body.ok, `${id} が通らない（${r.status} ${r.body.why}）`);
  }
  /* 次に開いたとき（別の呼び出し・あとの時刻） */
  const b = v4Caller(env, f, T0 + 30 * H);
  const m = await b.call("GET", "/game/v4/me", "Bearer t");
  need(m.status === 200 && m.body.me.story.chapter === "c1" && m.body.me.story.step.step === "k77:pick",
    `続きの手順から始まらない: ${JSON.stringify(m.body.me?.story)}`);
  /* 開き直したあとも、書類に手を入れずに拾う・揺するへ進む */
  const again = await post(b.call, step("talk:bird.c1"));
  need(again.status === 200 && !again.body.ok && again.body.why === "not-now", "済んだ手順をもう一度進めた");
  const next = act(env, drive(env, play(env, {stop: "c1/k77:pick"}).s, [ev("pick"), ev("shake")]), step("talk:nextlevel.c1end"));
  need(next.ok && next.got.story.finished, "続きの手順を進められない");
  /* 発酵を待つあいだに、料理とメインの章を進める */
  let s = play(env, {stop: `${BR}/wait:ferment`}).s;
  const until = view(env, s).open.find((x) => x.chapter === BR).until;
  s = drive(env, s, [ev("cook"), step("talk:nextlevel.c4"), step("tap:dishes")], ctx({now: T0 + H}));
  const v = view(env, s, ctx({now: T0 + H}));
  need(v.step.step === "memory:c4", "待つあいだにメインの章を進められない");
  const br = v.open.find((x) => x.chapter === BR);
  need(br && br.step === "wait:ferment" && br.until === until, "待つあいだにほかを遊ぶと、待ちが動いた");
  return true;
});

add("ST-6 K-77 の手順は、その行動をしたか（intro.seen）で済む。経験値の入る順（intro.done）が遅れていても、物語は止まらない", (env) => {
  const sell = play(env, {stop: "c4/k77:sellShop", bread: false}).s;
  need(view(env, sell).step.step === "k77:sellShop" && !sell.intro.seen.sellShop, "売る前に、売る手順が済んでいる");
  const {s} = play(env, {stop: "c4/go:market", bread: false});
  need(s.intro.seen.receiveTrip === 1 && s.intro.done.receiveTrip === undefined,
    "見本が狙いの形でない（旅から受け取ったのに、経験値の入る順では済んでいない、になっていない）");
  const v = view(env, s);
  need(v.step.step === "go:market", `経験値の入る順を待って、物語が止まった: ${v.step?.step}`);
  need(view(env, drive(env, s, [step("go:market")])).step.step === "talk:fred.c4", "市場を見たあとの手順へ進まない");
  /* 回数の条件は進みを返す（料理を作る回数の「n/10」）。骨組みの id（画面との取り決め。`k77:n:cook:40`）は変えず、
     回数は K-77 の行から読む（2026-12-16 に 40 → 25、2026-12-20 に 25 → 10 に決め直した。決定の記録 0102） */
  const c4 = play(env, {stop: "c4/k77:n:cook:40", bread: false}).s;
  const p = view(env, c4).step;
  const want = Number(k77Row(env.K, "n:cook:40").ev.split(":")[2]);
  need(want === 10, `見本の前提: K-77 の料理の回数が ${want}`);
  need(p.step === "k77:n:cook:40" && p.progress.need === want && p.progress.n === Math.min(want, c4.intro.seen.cook),
    `回数の条件の進みが違う（回数は K-77 から読む）: ${JSON.stringify(p)}`);
  /* 料理の回数を終えても、選ぶ段の島民レベルに届くまでは「選ぶ」を出さず、章の待ちと同じに見せる（決定の記録 0102） */
  const w4 = play(env, {stop: "c4/choose", bread: false}).s;
  const w = view(env, w4);
  const at = env.K["K-03"].choice;
  need(env.lv.residentLevel(w4.residentXp) < at, "見本の前提: 料理の回数を終えた時点で選ぶ段に届いている");
  need(w.chooseAt === at && w.ready === false && w.step === null && w.level === at &&
    !w.open.some((x) => x.chapter === "c4"), `選ぶ手順が島民レベルを待つ形でない: ${JSON.stringify({...w, done: undefined})}`);
  const f4 = copy(w4);
  env.lv.gainResident(f4, env.lv.levelFloor(at) - f4.residentXp);
  const g = view(env, f4);
  need(g.chooseAt === null && g.ready === true && g.step?.step === "choose", `選ぶ段に届いても「選ぶ」を出さない: ${JSON.stringify(g.step)}`);
  return true;
});

add("ST-7 待つ手順は、直前の手順を記録した時刻＋待ち時間をサーバーの時計が過ぎてから進む。早ければ断り、画面の送る時刻は読まない（VS-20）", async (env) => {
  const {s} = play(env, {uid: UID.t, stop: `${BR}/wait:ferment`});
  const knead = s.story.done[`${BR}:tap:knead`];
  need(knead === T0, "見本の時計が違う");
  const f = seedDb({[TR(UID.t)]: s});
  const {call, clock} = v4Caller(env, f);
  const post = (body) => call("POST", "/game/v4/act", "Bearer t", {op: newOp(), ...body});
  const m = await call("GET", "/game/v4/me", "Bearer t");
  const until = m.body.me.story.open.find((x) => x.chapter === BR).until;
  need(until === knead + WAIT.ferment, `発酵の締め切りが ${until}（${knead + WAIT.ferment}）`);
  clock.t = until - 1;
  const early = await post({...step("wait:ferment"), now: until + 100 * H, at: until + 100 * H, t: until});
  need(early.status === 200 && !early.body.ok && early.body.why === "not-yet", `早いのに発酵を終えた（${early.body.why}）`);
  clock.t = until;
  for (const id of ["wait:ferment", "tap:lid", "memory:bread2"]) {
    const r = await post(step(id));
    need(r.body.ok, `${id} が通らない（${r.body.why}）`);
  }
  const m2 = await call("GET", "/game/v4/me", "Bearer t");
  const until2 = m2.body.me.story.open.find((x) => x.chapter === BR).until;
  need(until2 === until + WAIT.rest, `二度目の締め切りが ${until2}（${until + WAIT.rest}）`);
  clock.t = until2 - 1;
  const early2 = await post(step("wait:rest"));
  need(!early2.body.ok && early2.body.why === "not-yet", "早いのに二度目の待ちを終えた");
  clock.t = until2;
  const ok2 = await post(step("wait:rest"));
  need(ok2.body.ok && ok2.body.me.story.open.find((x) => x.chapter === BR).step === "tap:bake",
    "二度目の待ちのあとが焼く手順でない");
  return true;
});

add("ST-8 水の量の3択は、正解（375ml）のときだけ進む。不正解は何も書かずに断り、選択肢にない字・数は形で断る。画面には選択肢だけを返し、正解を返さない（VS-5）", (env) => {
  const {s} = play(env, {stop: `${BR}/quiz:water`});
  const br = view(env, s).open.find((x) => x.chapter === BR);
  need(br.step === "quiz:water" && same(br.choices, WATER.choices) && !("answer" in br),
    `問いの手順の返し方が違う: ${JSON.stringify(br)}`);
  for (const pick of ["250ml", "500ml"]) {
    const r = act(env, s, step("quiz:water", {pick}));
    need(!r.ok && r.why === "wrong" && !r.write && same(r.s.story, s.story), `不正解 ${pick} で進んだ・書いた（${r.why}）`);
  }
  for (const pick of [undefined, "375 ml", ""]) {
    const r = act(env, s, step("quiz:water", pick === undefined ? {} : {pick}));
    need(!r.ok && r.why === "bad-request" && !r.write, `選択肢にない ${pick} を断らない（${r.why}）`);
  }
  need(!env.en.parseAct4({op: newOp(), ...step("quiz:water", {pick: 1})}, env.reg), "数の pick を形で断らない");
  const ok = act(env, s, step("quiz:water", {pick: WATER.answer}));
  need(ok.ok && view(env, ok.s).open.find((x) => x.chapter === BR).step === "tap:knead", "正解で進まない");
  return true;
});

add("ST-9 いまの手順でない id は断る（先の手順・済んだ手順・始まっていない章）。骨組みに無い id・送らない手順（k77・choose）は形で断り、1日の枠も使わず何も書かない", async (env) => {
  const s = me(env, quiet(env));
  for (const id of ["memory:c1", "talk:nextlevel.c1end", "talk:takashi.c2"]) {
    const r = act(env, s, step(id));
    need(!r.ok && r.why === "not-now" && !r.write, `いまの手順でない ${id} を通した（${r.why}）`);
  }
  const s1 = drive(env, s, [step("talk:bird.c1")]);
  const r = act(env, s1, step("talk:bird.c1"));
  need(!r.ok && r.why === "not-now", "済んだ手順をもう一度通した");
  for (const body of [step("talk:nobody"), step("k77:pick"), step("choose"), {type: "story.step", step: 5},
    {type: "story.step"}, step("talk:bird.c1", {pick: "x".repeat(17)})]) {
    need(!env.en.parseAct4({op: newOp(), ...body}, env.reg), `形の違う ${JSON.stringify(body)} を受けた`);
  }
  const f = seedDb();
  const {call, quota} = v4Caller(env, f);
  const bad = await call("POST", "/game/v4/act", "Bearer t", {op: newOp(), ...step("k77:pick")});
  need(bad.status === 400 && bad.body.why === "bad-request" && !f.stats.writes.length && quota.size === 0,
    `送らない手順を口が受けた・書いた・枠を使った（${bad.status}）`);
  return true;
});

add("ST-10 story が空の人（いまの遊ぶ人も）は、開いている趣味に関わらず第1話から始まり、開いていた趣味の章も順に遊べる（VS-17・V-G01-4）", (env) => {
  const mg = env.mg.migratePlayer(copy(v3Doc(ME)), {now: T0});
  need(mg.kind === "write", `移行の見本が写らない: ${JSON.stringify(mg)}`);
  const moved = mg.doc;
  // 章の記録は空。切り替えの前から開いていた行き先だけは、物語を終えた記録で持ったまま（V-C09-5 の形。決定の記録 0092）
  need(Object.keys(moved.story.done).every((k) => k.startsWith("trip:")) && !moved.story.items &&
    moved.hobbies.cook?.by === "switch", "移行の見本が狙いの形でない");
  const gone = quiet(env);
  delete gone.story;
  gone.hobbies = {travel: {at: T0, by: "switch"}, cook: {at: T0, by: "switch"}, pet: {at: T0, by: "switch"}};
  for (const [name, raw] of [["移行した人", moved], ["story の欄が無い人", gone]]) {
    const s = me(env, raw);
    const v = view(env, s);
    need(v.chapter === "c1" && v.ready && v.step.step === "talk:bird.c1" && same(v.open.map((x) => x.chapter), ["c1"]) &&
      !v.done.length, `${name}: 第1話から始まらない: ${JSON.stringify(v)}`);
    for (const id of ["talk:chef.c3", "talk:bird.c7", "talk:fred.bread"]) {
      const r = act(env, s, step(id));
      need(!r.ok && r.why === "not-now", `${name}: 開いていた趣味の章 ${id} を先に進めた`);
    }
    const ok = act(env, s, step("talk:bird.c1"));
    need(ok.ok && ok.s.story.done["c1:talk:bird.c1"] === T0, `${name}: 第1話を進められない`);
  }
  /* 開いていた趣味の章（第3話）は、第2話を終えればすぐ始まり、開く知らせは出ない */
  const {s} = play(env, {s: me(env, moved), stop: "c3", bread: false});
  const v = view(env, s);
  need(v.chapter === "c3" && v.ready && s.hobbies.cook.by === "switch", "開いていた趣味の章が始まらない");
  return true;
});

add("ST-11 切り替えまでは、物語の操作も試しの書類（gameTrial）にだけ書き、いまの遊ぶ人の書類に1つも書かない（VM-38）", async (env) => {
  const before = {[P(UID.owner)]: v3Doc(UID.owner)};
  const f = seedDb(before);
  const {call} = v4Caller(env, f);
  for (const who of ["Bearer t", "Bearer owner"]) {
    for (const id of ["talk:bird.c1", "memory:c1"]) {
      const r = await call("POST", "/game/v4/act", who, {op: newOp(), ...step(id)});
      need(r.status === 200 && r.body.ok && r.body.me.place === "trial", `${who} の ${id} が試しで通らない（${r.body.why}）`);
    }
  }
  const bad = f.stats.writes.filter((p) => !p.startsWith("gameTrial/"));
  need(!bad.length, `試しの書類の外に書いた: ${[...new Set(bad)]}`);
  need(same(dump(f)[P(UID.owner)], before[P(UID.owner)]) && dump(f)[P(UID.t)] === undefined, "いまの書類が変わった・増えた");
  for (const uid of [UID.t, UID.owner]) {
    need(dump(f)[TR(uid)]?.story?.done?.["c1:memory:c1"] === T0, "試しの書類に物語の記録が無い");
  }
  return true;
});

add("ST-12 報酬の手順は、物語で開くレシピを1つ開く（パン・暗殺者のパスタ）。コイン・島民経験値は動かず、持っていれば重ねず「持っていた」を返す。袋に足すのは、第3話のパスタに添えるオリーブとスパイスの1皿ぶんだけ（VS-15・VS-19・V-C03-7・VU-47・決定の記録 0115）", (env) => {
  for (const [stop, slug, chapter] of [["c3/reward:recipe:assassins-pasta", PASTA, "c3"],
    [`${BR}/reward:recipe:hottarakashi-bread`, BREAD, BR]]) {
    const at = play(env, {stop}).s;
    /* はじめの配りもののレシピがパンでない形（VS-16）でも開くことを見る */
    const s = me(env, {...copy(at), recipes: at.recipes.filter((x) => x !== slug)});
    const id = stop.split("/")[1];
    const r = act(env, s, step(id));
    need(r.ok && r.got.story.recipe === slug && r.got.progress === undefined, `${slug} の報酬が通らない（${r.why}）`);
    need(same(r.s.recipes, [...s.recipes, slug]), `${slug} のほかのレシピが動いた: ${r.s.recipes}`);
    const {bag: bag1, bagAt: at1, ...rest1} = rest(r.s);
    const {bag: bag0, bagAt: at0, ...rest0} = rest(s);
    need(same(rest1, rest0), `${slug}: レシピと袋のほかが動いた`);
    need(r.s.residentXp === s.residentXp && r.s.coins === s.coins, `${slug}: 経験値・コインが動いた`);
    /* 添える食材: 遠くにしか実らないオリーブとスパイスを、その料理の1皿ぶん。料理の表の材料に在る食材だけ */
    const gift = slug === PASTA ? {olive: 1, spice: 1} : {};
    const uses = env.ck.recipe4(slug).uses;
    for (const [f, n] of Object.entries(gift)) need(uses[f] === n, `添える ${f} が ${slug} の1皿ぶんでない`);
    const wantBag = {...bag0};
    for (const [f, n] of Object.entries(gift)) wantBag[`m:${f}`] = (wantBag[`m:${f}`] ?? 0) + n;
    need(Object.keys({...bag1, ...wantBag}).every((k) => bag1[k] === wantBag[k]), `${slug}: 袋の動きが違う ${JSON.stringify(bag1)}`);
    need(same(r.got.story.foods ?? {}, gift) && Object.keys(gift).every((f) => at1[`m:${f}`] === T0), `${slug}: 添えた食材の答えが違う`);
    if (!Object.keys(gift).length) need(same(bag1, bag0) && same(at1, at0), `${slug}: 袋を書いた`);
    const again = act(env, r.s, step(id));
    need(!again.ok && same(again.s.bag, r.s.bag), `${slug}: 2度受け取れた`);
    if (chapter === BR) {
      need(r.got.story.finished && view(env, r.s).done.includes(BR) &&
        !view(env, r.s).open.some((x) => x.chapter === BR), "パンを終えた扱いにならない");
    }
    /* 持っていれば重ねない */
    const owned = me(env, {...copy(at), recipes: [...at.recipes.filter((x) => x !== slug), slug]});
    const o = act(env, owned, step(id));
    need(o.ok && o.s.recipes.filter((x) => x === slug).length === 1, `${slug} を重ねて持たせた`);
    /* 持っていた人には「開いた」と言わず「持っていた」を返す（VU-47。移行者のほったらかしパン）。持っていない人には返さない */
    need(o.got.story.had === slug && o.got.story.recipe === undefined,
      `${slug} を持っていた人に「持っていた」を返さない（had ${o.got.story.had}・recipe ${o.got.story.recipe}）`);
    need(r.got.story.had === undefined, `${slug} を持っていない人に「持っていた」を返した`);
  }
  return true;
});

add("ST-13 そろえる手順（小麦2つ）は、袋の個数を読むだけ。足りなければ断り、袋を書かない", (env) => {
  const at = play(env, {stop: `${BR}/own:flour:2`}).s;
  for (const [n, ok] of [[0, false], [1, false], [2, true], [5, true]]) {
    const s = copy(at);
    s.bag = {...s.bag};
    s.bagAt = {...s.bagAt};
    if (n) s.bag["m:flour"] = n;
    else delete s.bag["m:flour"];
    const r = act(env, me(env, s), step("own:flour:2"));
    need(r.ok === ok && (ok || r.why === "no-item"), `小麦 ${n} 個で ${r.ok ? "通った" : r.why}`);
    need(same(r.s.bag, s.bag) && same(r.s.bagAt, s.bagAt), `小麦 ${n} 個: 袋を書いた`);
  }
  return true;
});

add("ST-14 記録は章ごと: 第4話で市場をのぞいていても、パンではもう一度市場へ行く", (env) => {
  const c4 = play(env, {stop: "c4/talk:fred.c4", bread: false}).s;
  need(c4.story.done["c4:go:market"] === T0, "第4話で市場をのぞいた記録が無い");
  const s = drive(env, c4, [step("talk:fred.bread"), step("memory:bread1")]);
  const br = view(env, s).open.find((x) => x.chapter === BR);
  need(br.step === "go:market", `パンの市場が、第4話の記録で済んだ: ${br.step}`);
  const r = act(env, s, step("own:flour:2"));
  need(!r.ok && r.why === "not-now", "市場へ行く前に、小麦をそろえた");
  const s2 = drive(env, s, [step("go:market")]);
  need(s2.story.done[`${BR}:go:market`] === T0, "パンの市場の記録が無い");
  return true;
});

add("ST-15 名所が0の島で名所写真家を選んだ人は、第5話の撮る手順（k77:media1）で、名所が建って撮れるまで待つ（VS-14）", (env) => {
  const {s} = play(env, {pick: "photo", world: W0, stop: "c5p/k77:media1", bread: false});
  const c0 = ctx({world: W0});
  const v = view(env, s, c0);
  need(v.chapter === "c5p" && v.step.step === "k77:media1" && v.step.progress.n === 0, `見本が撮る手順で止まっていない: ${JSON.stringify(v.step)}`);
  const shot = act(env, s, {type: "photo.start"}, c0);
  need(!shot.ok && shot.why === "no-landmark", `名所0の島で撮影を始めた（${shot.why}）`);
  const r = act(env, shot.s, step("memory:c5p"), c0);
  need(!r.ok && r.why === "not-now", "撮る前に、第5話の思い出へ進めた");
  need(view(env, shot.s, c0).step.step === "k77:media1", "撮れないのに、撮る手順が済んだ");
  /* 名所が建って撮れたら進む */
  const after = drive(env, shot.s, [ev("photo")]);
  need(view(env, after).step.step === "memory:c5p", "撮れたあとも、撮る手順で止まる");
  return true;
});

add("ST-16 章を終えた記録（story.done[章]）は、章の最後の手順と同じ書き込みで書き、最後が K-77・choose の章は次の物語の操作でまとめて書く。骨組みの章に手順を足した表で読んでも、記録のある章は終えたまま（V-G01-3）", (env) => {
  const at = play(env, {stop: "c5g", bread: false}).s;
  for (const ch of ["c1", "c2", "c3"]) need(at.story.done[ch] === T0, `${ch} を終えた記録が無い`);
  need(at.story.done.c4 === undefined && at.hobbies.gourmet?.by === "choice",
    "見本が狙いの形でない（第4話を選ぶ段で終えて、まだ物語の操作が来ていない、になっていない）");
  const t1 = T0 + H;
  const r = act(env, at, step("talk:nextlevel.c5g"), ctx({now: t1}));
  need(r.ok && same(r.got.story.sealed, ["c4"]) && r.s.story.done.c4 === t1,
    `選ぶ段で終えた第4話の記録を、次の物語の操作で書かない: ${JSON.stringify(r.got?.story)}`);
  /* 骨組みに手順を足した表（第1話の途中と、第4話の終わりに1つずつ） */
  const more = env.with({"game/v4/story": [
    ["\"k77:pick\", \"k77:shake\",", "\"k77:pick\", \"k77:shake\", \"talk:bird.c1more\","],
    ["            \"choose\"\n", "            \"choose\", \"talk:nextlevel.c4more\"\n"]]});
  const s = r.s;
  const c = ctx({now: t1});
  const v = view(more, s, c);
  /* 第5話（美食家）は、ニキと話したらスフラキを受け取る（決定の記録 0094） */
  need(v.chapter === "c5g" && v.ready && v.step.step === "reward:dish:sufllaqe" && same(v.done, ["c1", "c2", "c3", "c4"]),
    `手順を足した表で読むと、終えた章が戻る: ${JSON.stringify(v)}`);
  for (const id of ["talk:bird.c1more", "talk:nextlevel.c4more"]) {
    const x = act(more, s, step(id), c);
    need(!x.ok && x.why === "not-now", `終えた章に足した手順 ${id} を、いまの手順にした`);
  }
  need(act(more, s, step("reward:dish:sufllaqe"), c).ok, "手順を足した表で、続きの章を進められない");
  /* 見本の確かめ: 章の記録が無ければ、終わりに足した手順で第4話に戻る（足した表が効いている）。途中に足した手順は、
     後ろの手順を済ませた人には出ない（追い越した手順へ戻さない。ST-24） */
  const bare = copy(s);
  for (const ch of ["c1", "c2", "c3", "c4"]) delete bare.story.done[ch];
  const vb = view(more, bare, c);
  need(vb.chapter === "c4" && vb.step?.step === "talk:nextlevel.c4more", `足した表が効いていない: ${JSON.stringify(vb)}`);
  return true;
});

add("ST-17 画面を開く手順（open:）は、いまの手順なら記録するだけで済む（図鑑・島民レベル・デイリー・アプリの棚）。物語とその記録の外は動かず、いまの手順でなければ断る", (env) => {
  const at = [["c3/open:book", "gourmet"], ["c4/open:level", "gourmet"], ["c5g/open:daily", "gourmet"],
    ["c5p/open:daily", "photo"], ["c6/open:buffs", "gourmet"]];
  for (const [stop, pick] of at) {
    const [chapter, id] = stop.split("/");
    const s = play(env, {pick, stop, bread: false}).s;
    const v = view(env, s);
    need(v.chapter === chapter && v.step.step === id, `${stop}: 見本が開く手順で止まっていない: ${v.step?.step}`);
    const r = act(env, s, step(id));
    need(r.ok && r.got.story.chapter === chapter && r.got.progress === undefined, `${stop}: 開く手順が通らない（${r.why}）`);
    need(same(rest(r.s), rest(s)) && same(r.s.recipes, s.recipes), `${stop}: 開く手順で、物語の外が動いた`);
    const keys = Object.keys(r.s.story.done).filter((k) => !(k in s.story.done));
    need(same(keys, [`${chapter}:${id}`]), `${stop}: 記録が ${keys}`);
    need(view(env, r.s).step.step !== id, `${stop}: 開いたあとも同じ手順`);
  }
  /* いまの手順でなければ断る（先の open:・済んだ open:） */
  const s = play(env, {stop: "c3/open:book", bread: false}).s;
  for (const id of ["open:level", "open:buffs"]) {
    const r = act(env, s, step(id));
    need(!r.ok && r.why === "not-now" && !r.write, `いまの手順でない ${id} を通した（${r.why}）`);
  }
  need(!env.en.parseAct4({op: newOp(), ...step("open:nope")}, env.reg), "骨組みに無い open: を形で受けた");
  return true;
});

add("ST-18 料理を手に持つ手順（wear:dish）は、着せ替えの品の枠に、図鑑に載せた料理（作った料理・外食の料理）が付いていれば済む。何も付いていない・名所の写真や珍品・図鑑に無い品なら not-worn で断り、何も書かない", (env) => {
  const at = play(env, {stop: "c3/wear:dish", bread: false}).s;
  need(view(env, at).step.step === "wear:dish", "見本が料理を手に持つ手順で止まっていない");
  const dine = `o:${env.qg.QUIZ_DISHES4[0].id}`;
  const base = () => {
    const s = copy(at);
    s.dex = {...s.dex, [`d:${PASTA}`]: T0, [dine]: T0, "l:x-sight": T0, "r:x-rare": T0};
    return s;
  };
  /* 付いていない・料理でない・図鑑に無い（書類を直に置く。物語は読むだけ） */
  for (const [what, item, dex] of [["何も付いていない", null, true], ["名所の写真", "l:x-sight", true],
    ["珍品", "r:x-rare", true], ["図鑑にも手元にも無い料理", `d:${PASTA}`, false]]) {
    const s = base();
    if (!dex) delete s.dex[item];
    s.wear = {...s.wear, item};
    const r = act(env, me(env, s), step("wear:dish"));
    need(!r.ok && r.why === "not-worn" && !r.write && same(r.s.story, s.story), `${what}で済んだ・書いた（${r.why}）`);
  }
  /* 買って手元に在るだけの料理でも済む（持ち物に在るあいだは手に持てる。V-A02-2・決定の記録 0141） */
  const had = base();
  delete had.dex[`d:${PASTA}`];
  had.bag = {...had.bag, [`d:${PASTA}:3`]: 1};
  const hb = act(env, drive(env, me(env, had), [{type: "wear.set", item: `d:${PASTA}`, pet: null}]), step("wear:dish"));
  need(hb.ok && hb.s.dex[`d:${PASTA}`] === undefined, `手元に在る料理を持っても済まない・図鑑に載った（${hb.why}）`);
  /* 付け替えるだけでは物語は進まない（手順は画面が送る） */
  const set = drive(env, me(env, base()), [{type: "wear.set", item: `d:${PASTA}`, pet: null}]);
  need(view(env, set).step.step === "wear:dish", "付け替えだけで手順が済んだ");
  /* 作った料理・外食の料理を、本物の付け替えで付けると済む */
  for (const item of [`d:${PASTA}`, dine]) {
    const s = drive(env, me(env, base()), [{type: "wear.set", item, pet: null}]);
    const r = act(env, s, step("wear:dish"));
    need(r.ok && same(rest(r.s), rest(s)), `${item} を付けても済まない・物語の外が動いた（${r.why}）`);
    need(r.s.wear.item === item && view(env, r.s).step.step === "memory:recipe:assassins-pasta.8", `${item}: 済んだあとの手順が違う`);
  }
  return true;
});

add("ST-19 子を連れて歩く手順（wear:pet）は、着せ替えのペットの枠に、迎えた子が付いていれば済む。付いていない・迎えていない子なら not-worn で断り、何も書かない", (env) => {
  const at = play(env, {stop: "c7/wear:pet", bread: false}).s;
  need(view(env, at).step.step === "wear:pet", "見本が子を連れて歩く手順で止まっていない");
  const [a, b] = env.rules.PETS.map((x) => x.id);
  for (const [what, pet] of [["付いていない", null], ["迎えていない子", b]]) {
    const s = copy(at);
    s.pets = [a];
    s.wear = {...s.wear, pet};
    const r = act(env, me(env, s), step("wear:pet"));
    need(!r.ok && r.why === "not-worn" && !r.write && same(r.s.story, s.story), `${what}で済んだ・書いた（${r.why}）`);
  }
  const s0 = copy(at);
  s0.pets = [a];
  const s = drive(env, me(env, s0), [{type: "wear.set", item: s0.wear?.item ?? null, pet: a}]);
  const r = act(env, s, step("wear:pet"));
  need(r.ok && same(rest(r.s), rest(s)) && r.s.wear.pet === a, `迎えた子を付けても済まない・物語の外が動いた（${r.why}）`);
  need(view(env, r.s).step.step === "talk:bird.c7end", "済んだあとの手順が締めの会話でない");
  return true;
});

add("ST-20 仕組みを教える8つの手順は、どれも行動を出さず、島民経験値・コイン・袋・スタミナ・導入クエスト・デイリー・着せ替えを動かさない（VS-12・VS-19。第5話は2通りとも通す）", (env) => {
  const want = new Set(Object.entries(TEACH).flatMap(([ch, l]) => l.map((st) => `${ch}/${st}`)));
  const seen = new Set();
  for (const pick of ["gourmet", "photo"]) {
    play(env, {pick, check: (pre, r, id) => {
      const ch = r.got.story.chapter;
      if (!want.has(`${ch}/${id}`)) return;
      seen.add(`${ch}/${id}`);
      need(r.got.progress === undefined && !r.got.did, `${id}: 行動が出た`);
      for (const k of ["residentXp", "coins", "bag", "bagAt", "stamina", "intro", "daily", "xp", "hobbies", "wear", "dex", "pets"]) {
        need(same(pre[k], r.s[k]), `${id}: ${k} が動いた`);
      }
    }});
  }
  const left = [...want].filter((x) => !seen.has(x));
  need(!left.length, `通していない手順: ${left}`);
  return true;
});

add("ST-21 第4話とパンが同時に市場へ着く手順（go:market）にいるときは、1度着けば両方とも済む。先にパンで市場へ着いていても、第4話ではもう一度市場へ歩く（記録は章ごと）", (env) => {
  let s = play(env, {stop: "c4/go:market", bread: false}).s;
  s = drive(env, s, [step("talk:fred.bread"), step("memory:bread1")]);
  let v = view(env, s);
  need(same(v.open.map((x) => [x.chapter, x.step]), [["c4", "go:market"], [BR, "go:market"]]),
    `見本が両方とも市場の前でない: ${JSON.stringify(v.open)}`);
  const r = act(env, s, step("go:market"));
  need(r.ok && r.s.story.done["c4:go:market"] === T0 && r.s.story.done[`${BR}:go:market`] === T0,
    `1度着いても、片方しか済まない: ${JSON.stringify(r.s.story.done)}`);
  v = view(env, r.s);
  need(same(v.open.map((x) => [x.chapter, x.step]), [["c4", "talk:fred.c4"], [BR, "own:flour:2"]]),
    `着いたあとの手順が違う: ${JSON.stringify(v.open)}`);
  /* パンを先に終えた人（パンの市場の記録がある）でも、第4話の市場は済んでいない */
  const after = play(env, {stop: "c4/go:market"}).s;
  need(after.story.done[`${BR}:go:market`] === T0 && view(env, after).step.step === "go:market",
    "パンで市場へ着いた記録で、第4話の市場が済んだ");
  return true;
});

add("ST-22 美食家を開いた時点で持っている料理が0でも、美食家の章の始まり（美食家を選んだ人は第5話、名所写真家を選んだ人は第6話）でニキがスフラキを渡し、最初の食事の手順で飲食店街の席に料理が出て、店に入れる。渡す前の席は全部「準備中」。スフラキはレシピ屋に並ばず、第5話で受け取った人には第6話で同じ手順を出さない（VS-14-1・V-C04-7・V-D06-5・決定の記録 0094）", (env) => {
  const SUF = "dish:sufllaqe";
  const seats = (s, now) => env.go.gourmetView(s, ISL, ME, now).streets
    .flatMap((st) => st.seats.filter((x) => x.free && x.dish).map((x) => ({street: st.id, seat: x.seat, dish: x.dish.id})));
  for (const [pick, ch, meal] of [["gourmet", "c5g", "k77:media1"], ["photo", "c6", "k77:media2"]]) {
    /* 渡す前: 美食家は開いていて、持っている料理は0。席は全部「準備中」 */
    const before = play(env, {pick, stop: `${ch}/reward:dish:sufllaqe`, bread: false});
    need(before.s.hobbies.gourmet, `${pick}: 渡す手順の前に美食家が開いていない`);
    need(env.go.ownedDishes4(before.s).size === 0, `${pick}: 渡す前から料理を持っている`);
    need(seats(before.s, before.now).length === 0, `${pick}: 渡す前に席に料理が出た`);
    const v0 = view(env, before.s, ctx({now: before.now}));
    need(v0.step?.chapter === ch && v0.step?.step === "reward:dish:sufllaqe", `${pick}: ${ch} のいまの手順が渡す手順でない: ${JSON.stringify(v0.step)}`);
    /* 最初の食事の手順の前: スフラキを持ち、席に出て、店に入れる */
    const at = play(env, {pick, stop: `${ch}/${meal}`, bread: false});
    need(env.go.ownedDishes4(at.s).has("sufllaqe"), `${pick}: ${ch} で渡したのにスフラキを持っていない`);
    const free = seats(at.s, at.now);
    need(free.length > 0 && free.every((x) => x.dish === "sufllaqe"), `${pick}: 最初の食事の手順で席に料理が出ない（${JSON.stringify(free)}）`);
    need(!env.go.ownedDishes4(at.s).has("qofte") && free.length > 0, `${pick}: スフラキのほかの料理まで持っている`);
    const r = act(env, at.s, {type: "gourmet.enter", ...free[0]}, ctx({now: at.now}));
    need(r.kind === "done" && r.ok, `${pick}: 席に入れない（${r.why ?? r.kind}）`);
    need(at.s.story.done[SUF] !== undefined && at.s.story.done[`${ch}:reward:${SUF}`] !== undefined, `${pick}: 渡した記録が無い`);
  }
  /* 第5話で受け取った人は、第6話の頭でニキと話したら、次は残りの趣味を1回やる手順（同じ場面を2度見せない） */
  const g = play(env, {pick: "gourmet", stop: "c6/k77:media2", bread: false});
  const v6 = view(env, g.s, ctx({now: g.now}));
  need(v6.step?.chapter === "c6" && v6.step?.step === "k77:media2", `第5話で受け取った人の第6話に、スフラキの手順が出た: ${JSON.stringify(v6.step)}`);
  need(g.s.story.done["c6:reward:dish:sufllaqe"] === undefined, "第6話でスフラキを2度渡した");
  return true;
});

add("ST-23 第6話の残りの趣味（k77:media2）を、美食家を選んだ人が名所写真家でする。名所が0の島では展望台で撮影を始めず（no-landmark）、店で食べても手順は済まず、次へ進まない（V-C06-2・U-11 の C。名所0で待つのを書いているのは第5話の VS-14 だけ）。名所が建った島でも、撮れるのは本人が布を外して物語を終えた名所だけで、外す前は始めない。外して物語を終えると始められ、撮ると次の手順へ進む（V-F01-1・決定の記録 0092）", (env) => {
  const at = (world) => play(env, {pick: "gourmet", world, stop: "c6/k77:media2", bread: false});
  /* 名所が0の島（新しい章の島のはじめ。BAL の「はじめ」の段の注） */
  const z = at(W0);
  const c0 = ctx({world: W0, now: z.now});
  const v0 = view(env, z.s, c0);
  need(v0.step?.chapter === "c6" && v0.step?.step === "k77:media2" && v0.step.progress?.n === 0,
    `見本が第6話の残りの趣味の手順で止まっていない: ${JSON.stringify(v0.step)}`);
  const shot0 = act(env, z.s, {type: "photo.start"}, c0);
  need(!shot0.ok && shot0.why === "no-landmark", `名所0の島で撮影を始めた（${shot0.why}）`);
  const ate = drive(env, z.s, [ev(PLAY.gourmet)], c0);
  need(view(env, ate, c0).step?.step === "k77:media2", "店で食べたら、残りの趣味（名所写真家）の手順が済んだ");
  /* 名所が1つ建った島（第1章の島の切り替えの時点。本番の島の開きに名所は1つ） */
  const one = at(W1);
  const c1 = ctx({now: one.now});
  const lm = env.ph.builtOf(W1)[0].plot.id;
  const veiled = act(env, one.s, {type: "photo.start"}, c1);
  need(!veiled.ok && veiled.why === "no-landmark", `布を外す前の名所で撮影を始めた（${veiled.why}）`);
  const u = act(env, one.s, {type: "landmark.unveil", landmark: lm}, c1);
  need(u.ok, `第6話の撮る手順のあいだに布を外せない（${u.why}）`);
  let cur = u.s;
  for (const st of env.it.itemSteps4(`landmark:${lm}`)) {
    const r = act(env, cur, step(st), c1);
    need(r.ok, `landmark:${lm}: ${st} を進められない（${r.why}）`);
    cur = r.s;
  }
  const shot1 = act(env, cur, {type: "photo.start"}, c1);
  need(shot1.ok, `布を外して物語を終えたのに撮影を始められない（${shot1.why}）`);
  const after = drive(env, cur, [ev(PLAY.photo)], c1);
  need(view(env, after, c1).step?.step === "k77:sellMedia", `撮ったあとも、残りの趣味の手順で止まる: ${JSON.stringify(view(env, after, c1).step)}`);
  return true;
});

add("ST-24 第8話は、第7話を終えて島民レベル6に届くまで始まらず、開くレベルとあといくつかを返す。趣味の手順（play:photo）は、来たあとに撮った1回だけで進み、画面からは送れない。終えると島民経験値100・コイン200が1度だけ入る（VS-27・K-82）", (env) => {
  const head = env.lv.levelFloor(GATE.c8.level);
  /* 第7話を終えたばかりの人（前の版で第7話まで終えていた人も同じ書類）: 記録はそのままで、第8話を待つ */
  let s = play(env, {stop: "c8", bread: false}).s;
  /* 前から何度も撮っている */
  s = drive(env, s, [ev("photo"), ev("photo")]);
  let v = view(env, s);
  need(env.lv.residentLevel(s.residentXp) === 5, "見本の前提: 第7話を終えた時点でレベル5でない");
  need(v.chapter === "c8" && !v.ready && v.step === null && v.level === 6 && v.left === head - s.residentXp && v.chooseAt === null,
    `第8話の待ちが違う: ${JSON.stringify({...v, done: undefined})}`);
  need(["c1", "c2", "c3", "c4", "c5g", "c6", "c7"].every((x) => v.done.includes(x)), `終えた章が消えた: ${v.done}`);
  const early = act(env, s, step("talk:bird.c8"));
  need(!early.ok && early.why === "not-now", "島民レベルが届く前に第8話を進めた");
  const near = copy(s);
  env.lv.gainResident(near, head - 1 - near.residentXp);
  need(!view(env, near).ready && view(env, near).left === 1, "あと1で始まった・あといくつが違う");
  env.lv.gainResident(near, 1);
  v = view(env, near);
  need(v.ready && v.level === null && v.left === null && v.step.step === "talk:bird.c8", `レベル6で始まらない: ${JSON.stringify(v.step)}`);
  /* 手順に来る前に撮った分は数えない */
  s = drive(env, near, [step("talk:bird.c8"), ev("photo"), step("go:tower")]);
  need(view(env, s).step.step === "play:photo", "来る前に撮った分で、撮る手順が済んだ");
  need(env.en.parseAct4({op: newOp(), ...step("play:photo")}, env.reg) === null, "撮る手順を画面から送れる");
  s = drive(env, s, [ev("dine")]);
  need(view(env, s).step.step === "play:photo", "ほかの趣味の行動で、撮る手順が済んだ");
  s = drive(env, s, [ev("photo")]);
  need(view(env, s).step.step === "talk:nextlevel.c8", "撮っても、撮る手順が済まない");
  s = drive(env, s, [step("talk:nextlevel.c8"), step("memory:c8")]);
  const r = act(env, s, step("talk:bird.c8end"));
  need(r.ok && r.s.residentXp === s.residentXp + GATE.c8.xp && r.s.coins === s.coins + GATE.c8.coins &&
    same(r.got.progress.chapter, {id: "c8", xp: GATE.c8.xp, coins: GATE.c8.coins}), `話を終えた報酬が違う: ${JSON.stringify(r.got)}`);
  /* 2度は入らない（撮り直しても、同じ手順をもう一度送っても、ほかの物語を進めても） */
  const twice = act(env, r.s, step("talk:bird.c8end"));
  need(!twice.ok && twice.s.residentXp === r.s.residentXp, "報酬が2度入った");
  const more = drive(env, r.s, [ev("photo"), step("talk:fred.bread")]);
  need(more.residentXp === r.s.residentXp && more.coins === r.s.coins, "終えたあとの操作で報酬が入った");
  v = view(env, more);
  need(v.chapter === "c9" && !v.ready && v.step === null && v.level === GATE.c9.level, `第8話を終えたあとに、第9話を待っていない: ${JSON.stringify(v.chapter)}`);
    return true;
  });

add("ST-27 第9話は、第8話を終えて島民レベル7に届くまで始まらず、第8話まで終えていた人の記録がそのまま続きになる。旅の手順（play:dispatch）は、来たあとの出発だけで進み、画面からは送れない。終えると島民経験値100・コイン200が1度だけ入る（VS-27・K-82）", (env) => {
  const head = env.lv.levelFloor(GATE.c9.level);
  /* 第9話が無かったころに第8話まで終えた人（待つ章は出ていなかった）。書類の形は変わっていない */
  let s = play(env, {stop: "c9", bread: false}).s;
  s = drive(env, s, [ev("dispatch"), ev("dispatch")]);
  let v = view(env, s);
  need(s.residentXp < head, "見本の前提: 第8話を終えた時点でレベル7に届いている");
  need(v.chapter === "c9" && !v.ready && v.step === null && v.level === 7 && v.left === head - s.residentXp,
    `第9話の待ちが違う: ${JSON.stringify({...v, done: undefined})}`);
  need(v.done.includes("c8"), `終えた第8話が消えた: ${v.done}`);
  const early = act(env, s, step("talk:takashi.c9"));
  need(!early.ok && early.why === "not-now", "島民レベルが届く前に第9話を進めた");
  env.lv.gainResident(s, head - s.residentXp);
  v = view(env, s);
  need(v.ready && v.step.step === "talk:takashi.c9", `レベル7で始まらない: ${JSON.stringify(v.step)}`);
  /* 手順に来る前に出発した分は数えない。ほかの趣味の行動でも進まない */
  s = drive(env, s, [ev("dispatch"), step("talk:takashi.c9")]);
  need(view(env, s).step.step === "play:dispatch", "来る前の出発で、旅の手順が済んだ");
  need(env.en.parseAct4({op: newOp(), ...step("play:dispatch")}, env.reg) === null, "旅の手順を画面から送れる");
  s = drive(env, s, [ev("photo")]);
  need(view(env, s).step.step === "play:dispatch", "ほかの趣味の行動で、旅の手順が済んだ");
  s = drive(env, s, [ev("dispatch")]);
  need(view(env, s).step.step === "talk:nextlevel.c9", "出発しても、旅の手順が済まない");
  s = drive(env, s, [step("talk:nextlevel.c9"), step("memory:c9")]);
  const r = act(env, s, step("talk:takashi.c9end"));
  need(r.ok && r.s.residentXp === s.residentXp + GATE.c9.xp && r.s.coins === s.coins + GATE.c9.coins &&
    same(r.got.progress.chapter, {id: "c9", xp: GATE.c9.xp, coins: GATE.c9.coins}), `話を終えた報酬が違う: ${JSON.stringify(r.got)}`);
  const twice = act(env, r.s, step("talk:takashi.c9end"));
  need(!twice.ok && twice.s.residentXp === r.s.residentXp && twice.s.coins === r.s.coins, "報酬が2度入った");
  const more = drive(env, r.s, [ev("dispatch")]);
  need(more.residentXp === r.s.residentXp && more.coins === r.s.coins, "終えたあとの出発で報酬が入った");
  need(view(env, more).chapter === null, "第9話を終えても章が残る");
  return true;
});

add("ST-left 買った中身の物語は、終えるまでに残っている手順の数（いまの手順を含む）を返す。最後の手順で1。メインの章には付けない", (env) => {
  const steps = env.it.itemSteps4(BR);
  for (const at of ["own:flour:2", steps[steps.length - 1]]) {
    const p = play(env, {stop: `${BR}/${at}`});
    const v = view(env, p.s, ctx({now: p.now}));
    const row = v.open.find((x) => x.chapter === BR);
    need(row?.step === at && row.left === steps.length - steps.indexOf(at),
      `${at}: 残りが ${row?.left}（${steps.length - steps.indexOf(at)} のはず。いまの手順 ${row?.step}）`);
    need(v.open.filter((x) => !x.chapter.includes(":")).every((x) => x.left === undefined), "メインの章に残りの数が付く");
  }
  return true;
});

/**
 * 並べ替える前の骨組み（2026-12-22 まで。決定の記録 0115）。`k77:`・`choose` は行動から読むので、並びだけを使う
 */
const BEFORE = {
  c1: ["talk:bird.c1", "memory:c1", "go:hostel", "talk:nextlevel.c1", "k77:pick", "k77:shake", "talk:nextlevel.c1end"],
  c2: ["go:busstop", "talk:takashi.c2", "memory:trip:tirana.2", "k77:dispatch", "memory:c2", "talk:takashi.c2end"],
  c3: ["go:kitchen", "talk:chef.c3", "reward:recipe:assassins-pasta", "memory:recipe:assassins-pasta.5", "k77:cook",
    "memory:recipe:assassins-pasta.8", "talk:nextlevel.c3", "memory:c3", "k77:eat", "open:book", "wear:dish",
    "k77:receiveTrip", "memory:recipe:raisin-walnut-bread.1", "memory:recipe:raisin-walnut-bread.3",
    "memory:recipe:raisin-walnut-bread.6", "talk:chef.c3end"],
  c4: ["talk:nextlevel.c4", "tap:dishes", "memory:c4", "k77:sellShop", "go:market", "go:recipe", "talk:fred.c4",
    "k77:buyRecipe", "k77:n:cook:40", "open:level", "talk:nextlevel.c4end", "choose"],
};

add("ST-25 並べ替える前の骨組みで第1話〜第4話のどこまで進んでいた人も、済ませた手順をもう一度求められず、手前の手順に戻らず、いまの骨組みの手順から最後（趣味を選ぶ）まで進める（決定の記録 0115）", (env) => {
  const S = env.sy;
  const OLD_CH = Object.keys(BEFORE);
  const all = OLD_CH.flatMap((ch) => BEFORE[ch].map((st) => [ch, st]));
  for (let at = 0; at < all.length; at++) {
    const s = me(env, quiet(env));
    s.story = {done: {}};
    s.intro = {...s.intro, seen: {}, done: {}};
    const past = new Set();
    for (let i = 0; i < at; i++) {
      const [ch, st] = all[i];
      past.add(`${ch}:${st}`);
      if (st.startsWith("k77:")) {
        const m = /^k77:n:([a-z]+):/.exec(st);
        s.intro.seen[m ? PLAY[m[1]] : st.slice(4)] = m ? 10 : 1;
      } else if (st !== "choose") s.story.done[`${ch}:${st}`] = T0 - H;
      if (st === BEFORE[ch][BEFORE[ch].length - 1] && st !== "choose") s.story.done[ch] = T0 - H;
      if (st === "k77:dispatch") s.hobbies = {...s.hobbies, cook: {at: T0 - H, by: "level"}};
    }
    const [ch0, st0] = all[at];
    const where = `前の ${ch0}/${st0} にいた人`;
    const v = S.mainNow(s);
    need(v && OLD_CH.indexOf(v.id) >= OLD_CH.indexOf(ch0), `${where}: 前の章 ${v?.id} に戻った`);
    let cur = v;
    let now = S.stepNow(s, cur);
    /* 前に在った手順（いまの骨組みにも残る）なら、前にいた所より手前にならない */
    const seenSteps = [];
    for (let n = 0; n < 60 && cur && OLD_CH.includes(cur.id); n++) {
      need(!past.has(`${cur.id}:${now}`) && !(past.has(`c3:${now}`) && now.startsWith("memory:")), `${where}: 済ませた ${cur.id}/${now} をもう一度求めた`);
      seenSteps.push(now);
      if (now === "choose") break;
      if (now.startsWith("k77:")) {
        const m = /^k77:n:([a-z]+):/.exec(now);
        s.intro.seen[m ? PLAY[m[1]] : now.slice(4)] = m ? 10 : 1;
        if (now === "k77:dispatch") s.hobbies = {...s.hobbies, cook: {at: T0, by: "level"}};
      } else {
        if (now === "wear:dish") {
          s.dex = {...s.dex, [`d:${PASTA}`]: T0};
          s.wear = {...s.wear, item: `d:${PASTA}`};
        }
        const r = S.takeStep(s, now, undefined, ISL, T0);
        need(!("why" in r), `${where}: ${cur.id}/${now} で止まった（${r.why}）`);
      }
      cur = S.mainNow(s);
      now = cur ? S.stepNow(s, cur) : null;
    }
    need(seenSteps[seenSteps.length - 1] === "choose", `${where}: 趣味を選ぶまで進めない（${seenSteps.join(" → ")}）`);
  }
  return true;
});

add("ST-26 材料を添える前にレシピだけ受け取っていて、まだ1品も作っていない人には、オリーブとスパイスを1皿ぶん、1度だけあとから渡す。作ったことのある人・まだ受け取っていない人・もう添えてもらった人には渡さない（決定の記録 0115）", (env) => {
  const has = (s) => [s.bag["m:olive"] ?? 0, s.bag["m:spice"] ?? 0];
  const at = play(env, {stop: "c3/k77:cook"}).s;
  const strip = (s, over = {}) => {
    const o = {...copy(s), ...over};
    o.bag = {...o.bag};
    delete o.bag["m:olive"];
    delete o.bag["m:spice"];
    return o;
  };
  need(same(has(me(env, strip(at))), [0, 0]), "添えてもらった人に、もう一度渡した");
  const old = strip(at);
  delete old.story.done["gift:recipe:assassins-pasta"];
  const a = me(env, copy(old));
  need(same(has(a), [1, 1]) && a.residentXp === old.residentXp && a.coins === old.coins, `レシピだけの人に渡さない（${has(a)}）`);
  need(same(has(me(env, strip(a))), [0, 0]), "2度渡した");
  const cooked = copy(old);
  cooked.intro = {...cooked.intro, seen: {...cooked.intro.seen, cook: 1}, done: {...cooked.intro.done, cook: T0}};
  need(same(has(me(env, cooked)), [0, 0]), "もう作った人に渡した");
  const before = strip(play(env, {stop: "c3/reward:recipe:assassins-pasta"}).s);
  need(same(has(me(env, before)), [0, 0]), "レシピを受け取る前の人に渡した");
  return true;
});

/* ================================================================ 対照 */

const B = (rel, from, to) => ({[rel]: [[from, to]]});
const breaks = {
  "st-left": {why: "残りの手順の数に、いまの手順を入れない（最後の手順で「あと0」になる）",
    patches: B("game/v4/story", "out.left = ch.steps.length - ch.steps.indexOf(st);", "out.left = ch.steps.length - ch.steps.indexOf(st) - 1;"),
    red: ["ST-left"]},
  "st-id": {why: "画面と共通の手順の id を変える",
    patches: B("game/v4/story", "\"talk:nextlevel.c1end\"", "\"talk:nextlevel.c1fin\""),
    /* 画面の送るいまの id を、口が形で断るようになる */
    red: ["ST-1", "ST-5", "ST-9"]},
  "st-k77set": {why: "K-77 の手順を1つ取り違える（第6話の2つ目のレシピで作るを、初めて作るにする）",
    patches: B("game/v4/story", "\"k77:cook2\"", "\"k77:cook\""),
    /* 2つ目のレシピで作るを物語で通らなくなり、通しても K-77 が1つ残る */
    red: ["ST-1", "ST-2", "ST-3"]},
  "st-ferment": {why: "発酵の待ちを8時間でなく1時間にする",
    patches: B("game/v4/story", "ferment: 8 * HOUR", "ferment: 1 * HOUR"),
    red: ["ST-1", "ST-7"]},
  "st-xp": {why: "物語の手順を記録するたびに島民経験値を足す（入口を増やす）",
    patches: B("game/v4/story", "    mark(s, ch, step, now);\n",
      "    mark(s, ch, step, now);\n    (0, level_1.gainResident)(s, 10);\n"),
    /* 仕組みを教える手順（開く・着せ替え）も、物語の外が動いたと見る。物語で島民経験値が増えると、料理の回数を終えた
       時点で選ぶ段に届き、選ぶ手順が島民レベルを待たなくなる（ST-6。決定の記録 0102） */
    red: ["ST-3", "ST-6", "ST-12", "ST-17", "ST-18", "ST-19", "ST-20", "ST-24", "ST-27"]},
  "st-coins": {why: "物語の手順を記録するたびにコインを付ける",
    patches: B("game/v4/story", "    mark(s, ch, step, now);\n", "    mark(s, ch, step, now);\n    s.coins += 5;\n"),
    red: ["ST-3", "ST-12", "ST-17", "ST-18", "ST-19", "ST-20", "ST-24", "ST-27"]},
  "st-events": {why: "物語の操作が行動を出す",
    patches: B("game/v4/parts/story", "return { ok: true, got: { story: r }, sealed: r.sealed };",
      "return { ok: true, got: { story: r }, sealed: r.sealed, did: [{ ev: \"sellShop\", on: \"m:flour\" }] };"),
    /* レシピを持っていれば「レシピを買う」が済むので（keptRecipe）、行動を出すと、開いたレシピで導入クエストも進む */
    red: ["ST-3", "ST-6", "ST-12"]},
  "st-dish-give": {why: "美食家の章でスフラキを渡す手順が、料理を持っている記録を書かない（前の形: 物語を終えた料理だけが席に出て、持っている料理が0のまま）",
    patches: B("game/v4/story", "else if (it.kind === \"dish\" && (0, items_1.chapterGiven4)(it)) {", "else if (false) {"),
    red: ["ST-22"]},
  "st-dish-twice": {why: "ほかの章がもう渡した料理の手順を飛ばさない（第5話で受け取った人に、第6話でもう一度スフラキの手順を出す）",
    patches: B("game/v4/story", "    if (givenElsewhere(s, ch, step))\n        return true;\n", ""),
    red: ["ST-22"]},
  "st-need": {why: "段の趣味を見ずに、前の章を終えたら始める",
    patches: B("game/v4/story", "return before && needMet(s, ch);", "return before;"),
    red: ["ST-4", "ST-24", "ST-27"]},
  "st-play": {why: "趣味の手順（play:）を、来る前にした行動でも済ませる",
    patches: B("game/v4/story", "const hit = openChapters(s).filter((ch) => stepNow(s, ch) === step);",
      "const hit = openChapters(s).filter((ch) => ch.steps.includes(step) && !stepDone(s, ch, step));"),
    red: ["ST-24", "ST-27"]},
  "st-gift": {why: "話を終えた報酬を付けない",
    patches: B("game/v4/parts/story", "sealed: r.sealed", "sealed: []"),
    red: ["ST-3", "ST-24", "ST-27"]},
  "st-after": {why: "並ぶのを待つ物語の条件（ほったらかしパンは第3話のあと）を見ず、いつでもレシピ屋で買える",
    patches: B("game/v4/items", "return !after || itemTime4(s, after, after) !== null;", "return true;"),
    red: ["ST-4"]},
  "st-order": {why: "いまの手順でなくても、始まっている章の済んでいない手順なら進める",
    patches: B("game/v4/story", ".find((x) => stepNow(s, x) === step);",
      ".find((x) => x.steps.includes(step) && !stepDone(s, x, step));"),
    /* 名所0の島で、撮る前に思い出へ進めるようにもなる。パンで市場へ着くと、まだ先の第4話の市場まで
       済んでしまい（記録が2つ）、第4話で市場へ歩く手順が断られる */
    red: ["ST-3", "ST-5", "ST-9", "ST-14", "ST-15", "ST-20", "ST-21"]},
  "st-resume": {why: "画面に、章の続きでなく章の頭の手順を返す",
    patches: B("game/v4/story", "const out = { chapter: ch.id, step: st, until: waitUntil(s, ch) };",
      "const out = { chapter: ch.id, step: ch.steps[0], until: waitUntil(s, ch) };"),
    red: ["ST-4", "ST-5", "ST-6", "ST-7", "ST-8", "ST-14", "ST-15", "ST-16", "ST-17", "ST-18", "ST-19",
      "ST-21", "ST-22", "ST-23", "ST-24", "ST-27", "ST-left"]},
  "st-seen": {why: "K-77 の手順を、経験値の入る順（intro.done）で済ませる",
    patches: B("game/v4/story", "return row ? (0, level_1.stepProgress)(s, row) : null;",
      "return row ? { n: s.intro.done[ev] === undefined ? 0 : 1, need: 1 } : null;"),
    red: ["ST-3", "ST-4", "ST-6", "ST-14", "ST-15", "ST-16", "ST-17", "ST-19", "ST-20", "ST-21", "ST-22", "ST-23",
      "ST-24", "ST-27", "ST-25"]},
  "st-wait": {why: "待ちの締め切りを見ない",
    patches: B("game/v4/story", "if (at === null || now < at)", "if (at === null)"),
    red: ["ST-7"]},
  "st-quiz": {why: "3択の正解を見ない",
    patches: B("game/v4/story", "if (pick !== q.answer)", "if (false)"),
    red: ["ST-8"]},
  "st-answer": {why: "画面に3択の正解も返す",
    patches: B("game/v4/story", "out.choices = [...q.choices];", "out.choices = [...q.choices]; out.answer = q.answer;"),
    red: ["ST-8"]},
  "st-foods": {why: "レシピを渡す手順に、遠くの材料を添えない（取りに行く往復が戻る）",
    patches: B("game/v4/story", "foods = giveFoods(s, argOf(step), island, now);", "foods = undefined;"),
    red: ["ST-12", "ST-26"]},
  "st-foodlate": {why: "材料を添える前にレシピだけ受け取った人に、あとから渡さない（島の端まで取りに行かせる）",
    patches: B("game/v4/parts/story", "settle: (s, now, world) =>", "settle_: (s, now, world) =>"),
    red: ["ST-26"]},
  "st-foodmany": {why: "添えた記録を見ず、読むたびに材料を渡す",
    patches: B("game/v4/story", "if (timeOf(s, `gift:${id}`) !== null)", "if (false)"),
    red: ["ST-26"]},
  "st-moved": {why: "章を移した手順の、前の章の記録を読まない（第3話で見たパンの場面を、第4話でもう一度見せる）",
    patches: B("game/v4/story", "if (moved !== undefined && timeOf(s, moved) !== null)", "if (false)"),
    red: ["ST-25"]},
  "st-passed": {why: "追い越した手順へ戻す",
    patches: B("game/v4/story", " || passed(s, ch, step);", ";"),
    red: ["ST-16", "ST-25"]},
  "st-reward": {why: "報酬の手順でレシピを開かない",
    patches: B("game/v4/story", "if ((0, cook_1.giveRecipe)(s, it.id))", "if (false)"),
    red: ["ST-3", "ST-12"]},
  "st-had": {why: "もう持っていたレシピも「開いた」と返す（移行者のほったらかしパンに、同じものを2度渡したと言う。VU-47）",
    patches: B("game/v4/story", "if ((0, cook_1.giveRecipe)(s, it.id))\n                recipe = it.id;\n            else\n                had = it.id;",
      "if ((0, cook_1.giveRecipe)(s, it.id))\n                recipe = it.id;\n            else\n                recipe = it.id;"),
    red: ["ST-12"]},
  "st-own": {why: "袋の個数を見ない",
    patches: B("game/v4/story", "(0, bag_1.itemCount4)(s, island, o.key) < o.n", "false"),
    red: ["ST-13"]},
  "st-key": {why: "記録の鍵を手順の id だけにする（章を分けない）",
    patches: B("game/v4/story", "return `${ch.id}:${step}`;", "return step;"),
    /* パンの市場が第4話の記録で済み、パンを通す見本が途中で断られる（第4話の市場も、パンの記録で済む） */
    red: ["ST-3", "ST-4", "ST-5", "ST-7", "ST-10", "ST-11", "ST-14", "ST-17", "ST-19", "ST-20", "ST-21", "ST-22",
      "ST-23", "ST-24", "ST-27", "ST-25"]},
  "st-seal": {why: "章を終えた記録を書かない（手順から見て終えたかだけで読む形に戻す）",
    patches: B("game/v4/story", "const sealed = sealChapters(s, now);", "const sealed = [];"),
    // パンが並ぶのは第3話を終えた記録を見てから（決定の記録 0092）なので、ST-4 も赤くなる
    red: ["ST-3", "ST-4", "ST-16", "ST-23", "ST-24", "ST-27"]},
  "st-sealread": {why: "章を終えた記録を読まず、いまの手順が無いかだけで終えたかを決める",
    patches: B("game/v4/story", "return sealedAt(s, ch) !== null || stepNow(s, ch) === null;",
      "return stepNow(s, ch) === null;"),
    red: ["ST-16"]},
  /* 欄の欠けた書類は、取引の頭（`engine.ts` の `fill4`）でもそろえる（2026-12-11 の再発防止）。
     story の欄の守りは2段になったので、両方を外して赤くなるかを見る（そろえる側だけの対照は
     `game_v4_blank_selftest.mjs` の fill） */
  "st-empty": {why: "story の欄が無い書類を読めない（取引の頭でもそろえない）",
    patches: {
      ...B("game/v4/story", "const t = (_b = (_a = s.story) === null || _a === void 0 ? void 0 : _a.done) === null || _b === void 0 ? void 0 : _b[key];",
        "const t = s.story.done[key];"),
      ...B("game/v4/engine", "fill4(s, c.uid, c.now);", ""),
    },
    red: ["ST-10"]},
  "st-opencoins": {why: "画面を開く手順（open:）でコインを付ける",
    patches: B("game/v4/story", "    else if (k === \"wear\") {",
      "    else if (k === \"open\") {\n        s.coins += 5;\n    }\n    else if (k === \"wear\") {"),
    red: ["ST-3", "ST-17", "ST-20"]},
  "st-worn": {why: "着せ替えの枠を見ずに、着せ替えの手順を済ませる",
    patches: B("game/v4/story", "if (!worn(s))", "if (false)"),
    red: ["ST-18", "ST-19"]},
  "st-dish": {why: "品の枠に付いていれば、料理でなくても済ませる（名所の写真・珍品）",
    patches: B("game/v4/story", "return part !== undefined && DISH_PARTS.includes(part);", "return part !== undefined;"),
    red: ["ST-18"]},
  "st-dishdex": {why: "品の枠の料理が、図鑑にも手元にも無くても済む（手元から無くなった品を外すところと、合わせて外す）",
    patches: {...B("game/v4/story", "typeof k !== \"string\" || !(0, book_1.mayHold4)(s, k)", "typeof k !== \"string\""),
      ...B("game/v4/engine", "    (0, book_1.dropHeld4)(s);\n", "")},
    red: ["ST-18"]},
  "st-dishhand": {why: "買って手元に在る料理では、手に持つ手順が済まない（前の形）",
    patches: B("game/v4/book", " || inHand4(s, dexKey) > 0;", ";"),
    red: ["ST-18"]},
  "st-pet": {why: "ペットの枠に何か付いていれば、迎えていない子でも済ませる",
    patches: B("game/v4/story", "return typeof p === \"string\" && Array.isArray(s.pets) && s.pets.includes(p);",
      "return typeof p === \"string\";"),
    red: ["ST-19"]},
  "st-goboth": {why: "着く手順を、同じ場所を待つほかの章（パンの市場）に記録しない",
    patches: B("game/v4/story", "    for (const x of also)\n        mark(s, x, step, now);\n", ""),
    red: ["ST-21"]},
  "st-k77count": {why: "回数の条件の手順を、id の字のとおりの K-77 の行でしか引かない（回数を K-77 から読まない）",
    patches: B("game/v4/story", "(m ? rows.find((r) => r.ev.startsWith(`n:${m[1]}:`)) : undefined)", "undefined"),
    /* 第4話の料理の回数の手順（id は k77:n:cook:40・K-77 は n:cook:10）が済まなくなり、第4話より先を通す確かめが全部止まる */
    red: ["ST-3", "ST-4", "ST-6", "ST-15", "ST-16", "ST-17", "ST-19", "ST-20", "ST-22", "ST-23", "ST-24", "ST-27", "ST-25"]},
  "sw-place": {why: "試しの書類でなく、いまの書類に書く",
    patches: B("game/v4/serve", "route === \"trial\" ? shape_1.NAMES.trial : shape_1.NAMES.players",
      "shape_1.NAMES.players"),
    /* 試しの書類に置いた見本を読めなくなる */
    red: ["ST-7", "ST-11"]},
  "ph-veil": {why: "布を外していない名所も撮る対象に引く",
    patches: B("game/v4/photo", "const pool = landmarkPool4(world, lv, unveiledOf4(s, world));",
      "const pool = landmarkPool4(world, lv);"),
    red: ["ST-23"]},
  "ph-landmark": {why: "名所が0の島でも撮影を始める",
    patches: {"game/v4/photo": [
      ["if (!((_a = s.play) === null || _a === void 0 ? void 0 : _a.photo) && !builtOf(world).length)\n        return { why: \"no-landmark\" };", ""],
      ["if (!pool.length)\n            return { why: \"no-landmark\" };", ""]]},
    red: ["ST-15", "ST-23"]},
};

/* 対照の「赤くなる確かめ」は足の頭の名前（`ST-1` など）で書き、ここで確かめの名前に直す */
const legName = (leg) => {
  const c = checks.find((x) => x.name.startsWith(`${leg} `));
  if (!c) blind(`対照の狙いの足が無い: ${leg}`);
  return c.name;
};
for (const b of Object.values(breaks)) b.red = b.red.map(legName);
/* どの足にも対照が1本ある */
for (const c of checks) {
  if (!Object.values(breaks).some((b) => b.red.includes(c.name))) blind(`対照の無い足: ${c.name}`);
}

await runAll({
  title: "島のくらし Ver.4 の物語（第1話〜第9話・ほったらかしパン）",
  checks,
  breaks,
  envOf,
  mustPass: checks.length,
});
