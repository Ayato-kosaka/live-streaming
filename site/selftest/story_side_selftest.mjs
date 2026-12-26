/**
 * **寄り道しても、帯の指す手順がその場でできるか**（島のくらし Ver.4。VU-43・VU-66・VS-3-1）。
 *
 *     node site/selftest/story_side_selftest.mjs
 *     BREAK=<対照の名前> node site/selftest/story_side_selftest.mjs
 *
 * 決まった進め方の通しのプレイ（`tools/sprites/game_textplay.mjs`）は、素材を売らずに編集所へ行き、作った料理を
 * 売らずに食べる。前からの利用者や、先に別のことをした人が、途中で止まっても、そこには映らない。
 *
 * ここは画面を使わず、口の本体（`functions/src/game/v4/`）と、画面が帯・印・決めるボタンに使う判断の本体
 * （`site/components/game/v4/story/`）を直につないで、**帯の言うとおりにだけ動く人**を歩かせる。帯の言うことが口に
 * 断られ続けたら「詰まり」。
 *
 *  1. 第1話の頭から第9話の終わりまで（第8話・第9話の前は、デイリーで島民レベルを上げて待つ）（選ぶ趣味2通り × 始まりの形）を通し、手順ごとの控えを取る
 *  2. どの手順の控えからも、寄り道のあと（`HAZARDS`。料理・素材・持ち物を売り切った、コインが無い、元気が無い、
 *     コンロと旅の枠が埋まっている、レシピや行き先を先に買った、ほかの物語を追っている など）で、その手順を終えられるか
 *  3. 最後の話を終えたあと2日ぶんのデイリーの依頼が、その場でできるか
 *
 * 待てば明けるもの（コンロ・旅・編集・元気・デイリーの日替わり）は時計を進める。書類は口の操作か `HAZARDS` でだけ変わる。
 */

import { register } from "node:module";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const S = "site/components/game/v4/story/";

/** 守りを1つずつ外す写し。名前 → [ファイル, 元の字, 置き換える字, 落ちるはずの寄り道（どれか1つでよい）] */
const BREAKS = {
  /* 前から飼っている人に、もう1匹迎えさせる（上限で断られて第7話が止まる） */
  "adopt-again": ["functions/src/game/v4/level.ts", 'ev === "adoptPet" && ', "false && ", ["pet1", "pet4"]],
  /* 物が無くてできない手順を、そのまま指す */
  "no-lead": [`${S}now.ts`, "const next = lackOf(st, v, now, seen);", "const next = null as ReturnType<typeof lackOf>;", ["sold-dish", "sold-media", "broke"]],
};
const BREAK = process.env.BREAK ?? "";
if (BREAK && !Object.hasOwn(BREAKS, BREAK)) {
  console.error(`対照が無い: ${BREAK}（${Object.keys(BREAKS).join(" / ")}）`);
  process.exit(2);
}
if (BREAK) {
  const [f, a] = BREAKS[BREAK];
  const n = readFileSync(join(ROOT, f), "utf8").split(a).length - 1;
  if (n !== 1) {
    console.error(`対照 ${BREAK}: 書き換える字が ${n} か所（1か所のはず）`);
    process.exit(2);
  }
}

register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(join(ROOT, "site") + "/").href)};
let P = null;
export function initialize(d) { P = d.patch; }
const STUB = {
  "firebase-functions": "export const logger={info(){},warn(){},error(){},debug(){},log(){}};",
  "firebase-admin": "export const apps=[];export function initializeApp(){};export function firestore(){throw new Error('使わない')};",
};
const json = (r, ctx) => (r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  if (STUB[spec]) return { url: "data:text/javascript," + encodeURIComponent(STUB[spec]), shortCircuit: true };
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { return json(await next(spec + ext, ctx), ctx); } catch {} }
    throw e;
  }
}
export async function load(url, ctx, next) {
  if (!/\\.tsx?$/.test(url) || !url.startsWith("file:")) return next(url, ctx);
  if (!P || !url.endsWith(P[0])) return next(url, { ...ctx, format: "module-typescript" });
  return { format: "module-typescript", source: readFileSync(fileURLToPath(url), "utf8").replace(P[1], P[2]), shortCircuit: true };
}`),
  { data: { patch: BREAK ? BREAKS[BREAK].slice(0, 3) : null } },
);

const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
const [E, PARTS, ST, PH, CH, SF, LV, PET, AIM, NOW, FOL] = await Promise.all([
  imp("functions/src/game/v4/engine.ts"), imp("functions/src/game/v4/parts.ts"), imp("functions/src/game/v4/story.ts"),
  imp("functions/src/game/v4/photo.ts"), imp("functions/src/game/v4/chapter.ts"), imp("functions/src/game/v4/shelf.ts"),
  imp("functions/src/game/v4/level.ts"), imp("functions/src/game/v4/pet.ts"),
  imp(`${S}aim.ts`), imp(`${S}now.ts`), imp(`${S}follow.ts`),
]);
const REG = PARTS.REG4;
const T0 = Date.UTC(2027, 0, 5, 1, 0, 0);
const MIN = 60_000;
const DAY = 86_400_000;
/** 見本の、店の時刻表の種（functions/selftest/game_harness.mjs の `EATS` と同じ。無いと、店が1軒も現れない） */
const EATS = "5e1f7e575e1f7e575e1f7e575e1f7e57";
const LM = PH.landmarks4().slice(0, 1).map((x) => x.plot.id);

/* ======================================================= 1人の人（口の操作だけで書類が変わる） */

/** 操作の番号・乱数の種（同じ台本なら同じ答え） */
let seq = 0;

class Player {
  constructor(doc, now, built, choice) {
    this.doc = doc;
    this.now = now;
    this.built = built;
    this.choice = choice;
    this.follow = null;
    this.waited = 0;
    this.why = "";
  }
  copy() {
    const p = new Player(structuredClone(this.doc), this.now, this.built, this.choice);
    p.follow = this.follow;
    return p;
  }
  ctx(op = "") {
    seq += 1;
    return {
      uid: "side", now: this.now, seed: (seq * 2654435761) >>> 0, op, place: "live",
      world: { island: CH.CHAPTER4, landmarks: this.built.length, built: this.built, open: {}, eats: EATS },
    };
  }
  /** 読み直す（画面が持つ欄。追う物語と、物が無いときの手順の差し替えは島の画面と同じ関数で足す） */
  view() {
    const c = this.ctx();
    const r = E.me4(this.doc, c, REG);
    this.doc = r.s;
    const v = E.view4(this.doc, c, REG);
    const story = FOL.withFollow(v.story, this.follow);
    return { ...v, story: NOW.withLack ? NOW.withLack(story, v) : story };
  }
  act(body) {
    const op = `side-${String(seq + 1).padStart(12, "0")}`;
    const p = E.parseAct4({ ...body, op }, REG);
    if (!p) return this.no(`bad-request:${body.type}`);
    const r = E.act4(this.doc, p.act, p.def, this.ctx(op), REG);
    this.doc = r.s;
    if (!r.ok) return this.no(`${body.type}:${r.why}`);
    this.why = "";
    return r.got ?? {};
  }
  no(why) {
    this.why = why;
    return null;
  }
  wait(ms) {
    this.now += ms;
    this.waited += ms;
    return true;
  }
}

/* ======================================================= 島の操作（画面の1つの決めるボタンにあたる） */

/** 出ている採集ポイントを1つ採る。無ければ戻るまで待つ */
function gather(p, v, want = () => true) {
  const pts = NOW.reachable(v.gather).filter(want);
  if (!pts.length) return p.wait(10 * MIN);
  return p.act({ type: "gather", point: pts[0].id });
}

/** 料理を1品作りきる（合図は合図の時刻に押す。`dish` は、依頼が名指しした料理） */
function cookOne(p, v, dish) {
  const row = v.cook.row ?? [];
  const mine = row.find((r) => r.play);
  const no = mine ? mine.stove : 1;
  const opt = { gatherable: (f) => Object.hasOwn(v.gather.have ?? {}, f), have: (f) => v.gather.have?.[f] ?? 0 };
  const recipe = mine ? undefined : dish ?? NOW.firstDish(v.story, NOW.newestFirst(v.cook.recipes), opt);
  const got = p.act({ type: "cook.start", stove: no, ...(recipe ? { recipe } : {}) });
  if (!got) return null;
  let k = got.cook.play;
  for (let g = 0; g < 60 && !k.done && k.next; g++) {
    p.now += Math.max(0, k.next.at - k.clock);
    if (!p.act({ type: "cook.show", stove: no, i: k.next.i })) return null;
    p.now += 100;
    const r = p.act({ type: "cook.step", stove: no, i: k.next.i, t: k.next.at });
    if (!r) return null;
    k = r.cook.play;
  }
  if (!k.done) p.now += Math.max(0, k.durMs - k.clock);
  return p.act({ type: "cook.end", stove: no });
}

/** 店で1食（`where` は、依頼が名指しした通り。`any`・無しは、どの通りでも） */
function dine(p, v, where) {
  const g = v.gourmet;
  if (!g?.play) {
    for (const s of (g?.streets ?? []).filter((x) => !where || where === "any" || x.id === where)) {
      const seat = s.seats.find((x) => x.free && x.dish);
      if (!seat) continue;
      if (!p.act({ type: "gourmet.enter", street: s.id, seat: seat.seat })) {
        return p.why.endsWith("stamina") ? p.wait(30 * MIN) : null;
      }
      break;
    }
  }
  for (let i = 0; i < 40; i++) {
    const pl = p.view().gourmet?.play;
    /* 入れる店が開いていない: 店は時刻表で偶然現れるので、少し歩いて、また見る（開く時刻は画面に出ない。V-C04-2）。
       持っているレシピの店が1つも無い人は、待っても入れないので、詰まりに数える */
    if (!pl) {
      const own = (g?.dishes ?? []).length > 0;
      return own ? p.wait(MIN) : p.no("gourmet:no-recipe");
    }
    if (!pl.next) break;
    if (!p.act({ type: "gourmet.answer", i: pl.next.i, picked: [0] })) return null;
  }
  return p.act({ type: "gourmet.finish" });
}

/** 展望台で1回 */
function shoot(p, v) {
  if (!v.photo?.play && !p.act({ type: "photo.start" })) return /stamina|no-chance/.test(p.why) ? p.wait(30 * MIN) : null;
  for (let i = 0; i < 6; i++) {
    const pl = p.view().photo?.play;
    if (!pl) return p.no("photo:no-play");
    if (pl.shots.length >= pl.total) break;
    const last = pl.shots.length ? pl.shots[pl.shots.length - 1].t : 0;
    const t = Math.round(PH.passAt(pl.cam, last + 4000 + (last ? 1000 * pl.cam.period / pl.cam.speed : 0)));
    p.now += Math.max(0, t - last) + 500;
    if (!p.act({ type: "photo.shoot", i: pl.shots.length, t })) return null;
  }
  return p.act({ type: "photo.finish" });
}

/** 旅に出る（枠が空くまで待ち、帰っていれば受け取る） */
function sendTrip(p, v, city) {
  const t = v.travel;
  if (t.trips.length >= t.slots) return takeTrip(p, v);
  const open = t.cities.filter((c) => c.open);
  return p.act({ type: "trip.go", city: city ?? open[open.length - 1].id, ride: t.rides.find((r) => r.open).id });
}
function takeTrip(p, v) {
  const t = v.travel.trips.find((x) => x.ready);
  if (t) return p.act({ type: "trip.take", slot: t.slot });
  if (!v.travel.trips.length) return p.no("trip.take:none");
  return p.wait(30 * MIN);
}

/** 売る（売店の画面が選んで開く1行。持っている数を全部） */
function sell(p, v, only) {
  const rows = [
    ...v.cook.foods.map((x) => ({ ...x, kind: "food" })), ...v.cook.dishes.map((x) => ({ ...x, kind: "dish" })),
    ...v.shop.media.map((x) => ({ ...x, kind: "media" })),
  ].filter((x) => x.n > 0 && x.value > 0);
  const start = NOW.storeStart(v.story, rows);
  const r = rows.find((x) => x.key === start.pick) ?? (only ? null : rows[0]);
  if (!r) return p.no("shop.sell:nothing");
  return p.act({ type: "shop.sell", key: r.key, n: r.n });
}

const cheapest = (rows) => [...rows].sort((a, b) => a.price - b.price)[0];

/** なでる（待っている子なら待つ）。依頼が名指しした子と世話なら、それだけをする */
function care(p, v, ask) {
  if (ask?.on) {
    const pet = ask.on.slice(2);
    if (ask.care !== "feed") return p.act({ type: "pet.care", pet, kind: ask.care }) ?? p.wait(30 * MIN);
    const d = v.bag.items.find((x) => x.tab === "dish");
    return d ? p.act({ type: "pet.feed", pet, key: d.key }) ?? p.wait(30 * MIN) : cookOne(p, v);
  }
  for (const x of v.pet?.pets ?? []) {
    const c = x.cares.find((k) => k.kind === "pet") ?? x.cares[0];
    if (p.act({ type: "pet.care", pet: x.id, kind: c.kind })) return {};
  }
  return (v.pet?.pets ?? []).length ? p.wait(30 * MIN) : p.no("pet.care:no-pet");
}

/* ======================================================= 帯の言うとおりに1つする */

/** 物語の層と同じ順で、帯が指す手順を引く（布・行き先・迎えた子の物語の続きを含む） */
function band(v) {
  const s = v.story;
  if (NOW.landmarkWait(s, v.photo)) return { wait: "landmark" };
  const veil = NOW.veilLead(s, v.photo);
  if (veil?.kind === "veil") return { unveil: veil.id };
  const trip = veil ? null : NOW.tripLead(s, v.travel);
  if (trip?.kind === "shop") return { shop: "trip" };
  const st = (veil ?? trip)?.st ?? NOW.petLead(s, v.pet) ?? AIM.bandStep(s);
  return st ? { st } : null;
}

/** 帯が「（名前）と話す」なら、その相手のそばで、決めるボタンもその会話になるか（物語の層と同じ2つの判断を通す） */
const mute = new Map();
/** 着いたとみる近さ（描き手の `scene.ts`。画面の部品を読まずに字から取る） */
const ARRIVE = Number(/export const ARRIVE = (\d+)/.exec(readFileSync(join(ROOT, "site/components/game/scene.ts"), "utf8"))?.[1]);
if (!ARRIVE) {
  console.error("scene.ts から着いたとみる近さを読めない");
  process.exit(2);
}
function talkable(v, st) {
  if (AIM.kindOf(st.step) !== "talk" || !NOW.ledStory) return;
  const led = NOW.ledStory(v.story, st === AIM.bandStep(v.story) ? null : st);
  const at = AIM.aimOf(st, { district: null, points: [] })?.at;
  const here = { near: (x) => !!at && Math.hypot(x[0] - at[0], (x[1] - at[1]) * 1.4) < ARRIVE, focus: null, pos: at, district: null, points: [] };
  const w = AIM.wantOf(led, here);
  if (w?.kind !== "talk" || w.st.step !== st.step || NOW.wantOff(led, here, w)) mute.set(`${st.chapter}:${st.step}`, `決めるボタンが ${w ? AIM.wantLabel(w) : "出ない"}`);
}

/** 帯の1つ。できたら真、口が断ったら null（`p.why` に理由） */
function obey(p, v) {
  const b = band(v);
  if (!b) return daily(p, v);
  if (b.wait) return p.no(`wait:${b.wait}`);
  if (b.unveil) return p.act({ type: "landmark.unveil", landmark: b.unveil });
  if (b.shop) return p.act({ type: "shelf.trip", city: cheapest(v.shelf.travel)?.id ?? "" });
  talkable(v, b.st);
  const { step, chapter, until, needs, choices } = b.st;
  if (AIM.COOKING.test(step)) {
    const short = NOW.shortNow(v, v.cook);
    const lead = NOW.gatherLead(short, NOW.reachable(v.gather));
    if (lead) return lead.points.length ? p.act({ type: "gather", point: lead.points[0].id }) : p.wait(10 * MIN);
    return cookOne(p, v);
  }
  const k = AIM.kindOf(step);
  if (k === "open" || k === "go" || k === "talk" || k === "memory" || k === "reward" || k === "tap") return p.act({ type: "story.step", step });
  if (k === "wait") {
    if (until > p.now) p.now = until;
    return p.act({ type: "story.step", step });
  }
  if (k === "quiz") {
    for (const pick of choices) if (p.act({ type: "story.step", step, pick })) return {};
    return null;
  }
  if (k === "own") {
    /* そろえる食材は、その場所の操作そのものは別の自己テストが見るので、ここでは手に入ったことにする */
    p.give(Object.fromEntries(needs.map((x) => [`m:${x.food}`, x.n])));
    return p.act({ type: "story.step", step });
  }
  if (k === "wear") {
    const h = step === "wear:pet" ? { item: null, pet: v.pet.pets[0]?.id ?? null } : { pet: null, item: Object.keys(p.doc.dex ?? {}).find((x) => /^d:/.test(x)) ?? null };
    return p.act({ type: "wear.set", ...h }) && p.act({ type: "story.step", step });
  }
  switch (step) {
    case "choose":
      return p.act({ type: "choose", hobby: p.choice });
    case "k77:pick":
      return gather(p, v, (x) => x.kind === "pick");
    case "k77:shake":
      return gather(p, v, (x) => x.kind === "shake");
    case "k77:dispatch":
    case "k77:dispatch2":
    case "play:dispatch":
      return sendTrip(p, v);
    case "k77:trip2city":
      return sendTrip(p, v, v.travel.cities.find((c) => c.open && !p.doc.decks?.[c.id])?.id);
    case "k77:receiveTrip":
      return takeTrip(p, v);
    case "k77:eat": {
      if (NOW.eatFull(v.story, v.stamina)) return gather(p, v, (x) => x.kind === "shake");
      const d = v.bag.items.find((x) => x.tab === "dish");
      return d ? p.act({ type: "dish.eat", key: d.key }) : p.no("dish.eat:none");
    }
    case "k77:sellShop":
    case "k77:sellMedia":
    case "k77:lack:sell":
      return sell(p, v, step === "k77:sellMedia");
    case "k77:lack:wait":
      /* 旅の帰り・料理のでき上がりを待つあいだ、島で拾う（待つだけにしない。VC4）。拾えたら、少し進めてもう一度見る */
      if (!NOW.reachable(v.gather).length) return p.wait(MIN);
      return gather(p, v, () => true) && p.wait(MIN);
    case "k77:lack:dish":
      return cookOne(p, v);
    case "k77:lack:pick":
      return gather(p, v);
    case "k77:lack:dine":
      return dine(p, v);
    case "k77:lack:trip":
      return takeTrip(p, v);
    case "k77:lack:rest":
      /* 休む場所で休んで、スタミナを戻す */
      return p.act({ type: "rest.start" }) && p.wait(30 * MIN);
    case "k77:buyRecipe":
      return p.act({ type: "recipe.buy", recipe: NOW.recipeStart(v.story, v.shelf.cook, v.coins) ?? "" });
    case "k77:media1":
      return chapter === "c5p" ? shoot(p, v) : dine(p, v);
    case "k77:media2":
      return v.story.done.includes("c5g") ? shoot(p, v) : dine(p, v);
    case "play:photo":
      return shoot(p, v);
    case "k77:enqueue": {
      const m = v.edit.media.find((x) => x.n > 0);
      if (!m) return p.no("edit.add:no-media");
      return p.act({ type: "edit.add", items: { [m.key]: 1 } }) ?? (/full/.test(p.why) ? p.wait(30 * MIN) : null);
    }
    case "k77:receiveEdit":
      if (v.edit.done.n) return p.act({ type: "edit.take" });
      return v.edit.busy.length || v.edit.queue.length ? p.wait(30 * MIN) : p.no("edit.take:none");
    case "k77:adoptPet": {
      const x = v.pet.shop.find((y) => !y.adopted);
      return x ? p.act({ type: "pet.adopt", pet: x.id }) : p.no("pet.adopt:none");
    }
    case "k77:petCare":
      return care(p, v);
    default:
      return p.no(`知らない手順 ${step}`);
  }
}

/** 今日のデイリーの依頼を1つ、名指しどおりに進める（対象は口の `on`）。残りが無ければ次の日へ */
function daily(p, v) {
  const t = v.daily.tasks.find((x) => !x.done && !p.skip?.has(x.id));
  if (!t) return p.wait(DAY - ((p.now + 9 * 3600_000) % DAY) + MIN);
  const free = { ...v, story: null };
  const id = t.on.slice(2);
  switch (t.type) {
    case "gather":
      return gather(p, v, (x) => x.food === id);
    case "trip":
      return v.travel.trips.length ? takeTrip(p, v) : sendTrip(p, v, id);
    case "cook": {
      const r = v.cook.recipes.find((x) => x.id === id);
      if (r.can > 0 || v.cook.row.some((x) => x.play)) return cookOne(p, free, id);
      p.give(Object.fromEntries(Object.entries(r.uses).map(([f, n]) => [`m:${f}`, n * 3])));
      return {};
    }
    case "dine":
      return dine(p, v, id);
    case "photo":
      return shoot(p, v);
    case "edit": {
      const m = v.edit.media.find((x) => x.n > 0 && x.key.split(":")[1] === id);
      if (v.edit.done.n) return p.act({ type: "edit.take" });
      if (v.edit.busy.length || v.edit.queue.length) return p.wait(30 * MIN);
      return m ? p.act({ type: "edit.add", items: { [m.key]: 1 } }) : p.no(`edit.add:${t.on}`);
    }
    default:
      return care(p, v, t);
  }
}
Player.prototype.give = function give(items) {
  this.doc.bag = { ...(this.doc.bag ?? {}) };
  for (const [k, n] of Object.entries(items)) this.doc.bag[k] = Math.max(bagN(this.doc, k), n);
};
const bagN = (d, k) => Number(d.bag?.[k]) || 0;

/* ======================================================= 歩かせる */

const keyOf = (v) => (v.story.step ? `${v.story.step.chapter}:${v.story.step.step}` : v.story.chapter ? `待ち:${v.story.chapter}` : "終わり");

/**
 * 目当ての形になるまで、帯の言うとおりに動く。
 * @return {string | null} 詰まりの中身（着けば null）
 */
function run(p, until, { max = 4000, days = 40, seen } = {}) {
  const from = p.now;
  let dead = 0;
  for (let i = 0; i < max; i++) {
    const v = p.view();
    const key = keyOf(v);
    seen?.(key, p);
    if (until(key, v)) return null;
    if (obey(p, v)) dead = 0;
    else if (++dead >= 3) return `${key} で ${p.why}（帯: ${text(v)}）`;
    if (p.now - from > days * DAY) return `${key} で ${days} 日たっても進まない（帯: ${text(v)}）`;
  }
  return `${keyOf(p.view())} で ${max} 回動いても進まない（帯: ${text(p.view())}）`;
}
const text = (v) => AIM.bandOf(v.story)?.text ?? "なし";

/* ======================================================= 寄り道（手順の頭で起きること） */

const drop = (p, re) => {
  p.doc.bag = Object.fromEntries(Object.entries(p.doc.bag ?? {}).filter(([k]) => !re.test(k)));
};
/** 名前 → [何をした人か, 書類への当て方（その手順では起きようがなければ false）] */
const HAZARDS = {
  "sold-dish": ["作った料理を全部売った・ペットにあげた", (p) => drop(p, /^d:/)],
  "sold-media": ["動画と写真の素材を全部売った", (p) => drop(p, /^[vf]:/)],
  "sold-all": ["持ち物を全部売った", (p) => drop(p, /./)],
  broke: ["コインを使い切って、持ち物も無い", (p) => {
    drop(p, /./);
    p.doc.coins = 0;
  }],
  "broke-goods": ["コインを使い切った（持ち物はある）", (p) => {
    p.doc.coins = 0;
    p.give({ "m:flour": 30, "m:tomato": 30 });
  }],
  tired: ["元気が無い", (p) => {
    p.doc.stamina = { ...p.doc.stamina, v: 0, at: p.now };
  }],
  "stoves-full": ["コンロが全部、料理の途中", (p) => {
    const v = p.view();
    if (!v.hobbies.find((h) => h.id === "cook")?.open || v.cook.row.some((r) => r.play)) return false;
    const r = v.cook.recipes[0];
    p.give(Object.fromEntries(Object.entries(r.uses).map(([f, n]) => [`m:${f}`, n])));
    return !!p.act({ type: "cook.start", stove: 1, recipe: r.id });
  }],
  "trip-out": ["旅の枠が埋まっている", (p) => {
    const v = p.view();
    if (!v.hobbies.find((h) => h.id === "travel")?.open || v.travel.trips.length) return false;
    return !!p.act({ type: "trip.go", city: v.travel.cities.find((c) => c.open).id, ride: "walk" });
  }],
  "bought-recipe": ["買えるレシピを1つ、先に買った", (p) => {
    const v = p.view();
    const r = cheapest(v.shelf.cook);
    if (!r) return false;
    p.doc.coins = Math.max(p.doc.coins, r.price);
    return !!p.act({ type: "recipe.buy", recipe: r.id });
  }],
  "bought-trip": ["買える行き先を1つ、先に買った", (p) => {
    const v = p.view();
    const r = cheapest(v.shelf.travel);
    if (!r) return false;
    p.doc.coins = Math.max(p.doc.coins, r.price);
    return !!p.act({ type: "shelf.trip", city: r.id });
  }],
  "follow-main": ["一覧で、いまの話を選び直した", (p) => {
    p.follow = p.view().story.chapter;
    return !!p.follow;
  }],
  "follow-other": ["買ったレシピの物語を追っている", (p) => {
    if (HAZARDS["bought-recipe"][1](p) === false) return false;
    p.follow = p.view().story.open.find((x) => x.chapter.startsWith("recipe:"))?.chapter ?? null;
    return !!p.follow;
  }],
  pet1: ["前からペットを1匹飼っている", (p) => {
    if (p.doc.pets?.length) return false;
    HOME(p, 1);
  }],
  pet4: ["前からペットを全部飼っている", (p) => {
    if (p.doc.pets?.length) return false;
    HOME(p, 9);
  }],
};
/** 迎えられる子の一覧（口のペットの家の並び） */
const PETS = E.view4(E.fresh4("side", T0, CH.CHAPTER4), { uid: "side", now: T0, seed: 1, op: "", place: "live", world: { island: CH.CHAPTER4, landmarks: 0, built: [], open: {} } }, REG).pet.shop.map((x) => x.id);
/** 前の版から連れてきたペット（一般公開の戻しのあとも残る。VM-39） */
function HOME(p, n) {
  const ids = PETS.slice(0, n);
  const o = structuredClone(p.doc);
  o.pets = ids;

  p.doc = o;
}

/* ======================================================= 確かめ */

const NEW = () => E.fresh4("side", T0, CH.CHAPTER4);
/** 始まりの形: 新しい人・前からの利用者（一般公開の戻しのあと。コイン・持ち物・習熟度・図鑑・ペットは残る） */
const STARTS = {
  new: ["新しい人", NEW],
  old: ["前からの利用者（ペット2匹）", () => {
    const p = { doc: NEW() };
    HOME(p, 2);
    return { ...p.doc, coins: 3000, bag: { "m:flour": 12, "m:tomato": 8, "d:raisin-walnut-bread:2": 3 }, dex: { "d:raisin-walnut-bread": T0 }, xp: { ...p.doc.xp, cook: 900, travel: 900 } };
  }],
  "old-empty": ["前からの利用者（ペット1匹・使い切ったあと）", () => {
    const p = { doc: NEW() };
    HOME(p, 1);
    return { ...p.doc, coins: 0, bag: {} };
  }],
};
const bad = [];
const tally = { walk: 0, side: 0, skip: 0, after: 0 };
const fail = (group, name, why) => bad.push({ group, name, why });

for (const [sid, [sname, make]] of Object.entries(STARTS)) {
  for (const choice of ["gourmet", "photo"]) {
    const label = `${sname}・${choice === "gourmet" ? "美食家" : "名所写真家"}`;
    const p = new Player(make(), T0, LM, choice);
    const at = new Map();
    tally.walk += 1;
    const why = run(p, (k) => k === "終わり", { seen: (k, q) => { if (!at.has(k)) at.set(k, q.copy()); } });
    if (why) fail(sid === "new" ? "walk" : sid === "old" ? "pet4" : "pet1", label, why);
    /* 寄り道の総当たりは、新しい人の控えから（前からの利用者は、始まりの形だけが違う） */
    if (sid !== "new") continue;
    for (const [key, snap] of at) {
      if (key === "終わり") continue;
      for (const [h, [hname, apply]] of Object.entries(HAZARDS)) {
        const q = snap.copy();
        if (apply(q) === false) {
          tally.skip += 1;
          continue;
        }
        tally.side += 1;
        /* 追う物語を替えた人は、その物語を終えたら、いまの話に戻る（帯は始まっていない物語を追わない） */
        const w = run(q, (k) => k !== key, { max: 2500 });
        if (w) fail(h, `${label}・${key}・${hname}`, w);
      }
    }
    /* 最後の話のあと2日ぶんのデイリー */
    if (at.has("終わり")) {
      const q = at.get("終わり").copy();
      const end = q.now + 2 * DAY;
      tally.after += 1;
      const w = run(q, () => q.now >= end, { max: 3000 });
      if (w) fail("after", label, w);
    }
  }
}

for (const [k, w] of mute) fail("button", k, w);
console.log(`通し ${tally.walk} 本・寄り道 ${tally.side} 通り（起きようのない組み合わせ ${tally.skip} を除く）・最後の話のあと ${tally.after} 本`);
const by = {};
for (const b of bad) (by[b.group] ??= []).push(b);
for (const [g, xs] of Object.entries(by)) {
  console.log(`x ${g}: ${xs.length} 通り`);
  for (const x of xs.slice(0, process.env.ALL ? 999 : 6)) console.log(`    ${x.name}: ${x.why}`);
}
if (BREAK) {
  const want = BREAKS[BREAK][3];
  const hit = want.every((g) => by[g]);
  console.log(hit ? `ok 対照 ${BREAK} で ${want.join("・")} が落ちた` : `x 対照 ${BREAK} で ${want.join("・")} が落ちない`);
  process.exit(hit ? 1 : 2);
}
console.log(bad.length ? `x 詰まり ${bad.length} 通り` : "ok 詰まり 0");
process.exit(bad.length ? 1 : 0);
