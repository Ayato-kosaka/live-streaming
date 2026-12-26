/**
 * **続けて押した指が、押した場所に新しく出たボタンまで押さない**（`site/components/game/v4/ui/tap4.ts`。VU-99）の確かめ。
 *
 *     node site/selftest/gamev4_tap_selftest.mjs
 *
 * 本物の画面での2度押し・続けて押す所は `tools/sprites/game_dbltap.mjs`（受入の巡回の中）が見る。ここは式と、守りを紙の画面で動かした
 * ときの「2度押しは止める・続けて押せば必ず進む」、続けて押す所の印（`data-quick4`）
 */
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const ts = createRequire(join(SITE, "package.json"))("typescript");
/** 画面の部品に書いてある `<button>` の属性（名前 → 書いてある字） */
const buttons = (file) => {
  const src = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const out = [];
  const walk = (n) => {
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.getText() === "button")
      out.push(new Map(n.attributes.properties.filter(ts.isJsxAttribute).map((a) => [a.name.getText(), a.initializer?.getText() ?? ""])));
    ts.forEachChild(n, walk);
  };
  walk(src);
  return out;
};
/** 物を使う決定の印の数（`ui/buy4.tsx` の `Buy4` は、中のボタンが印を持つ） */
const spends = (file) => {
  let n = buttons(file).filter((a) => a.has("data-spend4")).length;
  const walk = (x) => {
    if ((ts.isJsxOpeningElement(x) || ts.isJsxSelfClosingElement(x)) && x.tagName.getText() === "Buy4") n++;
    ts.forEachChild(x, walk);
  };
  walk(ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return n;
};
const { stale4, guardTaps4, FRESH_MS, NEAR_PX, SCRIM, SPEND_CAP_MS, SPEND_MS, WATCH_MS } = await import(pathToFileURL(join(V4, "ui", "tap4.ts")).href);
let bad = 0;
const ok = (c, w) => {
  console.log(`${c ? "ok" : "✕"}  ${w}`);
  if (!c) bad++;
};
const last = (seen = [], held = 1000) => ({ x: 100, y: 500, t: 1000, held, had: new Set(["1:台所で料理する"]), seen: new Map(seen) });
ok(!stale4(null, 100, 500, 1200, "2:火にかける"), "はじめの押しは読む");
ok(!stale4(last(), 100, 500, 1150, "1:台所で料理する"), "同じボタンを続けて押すのは読む（数の −・＋）");
ok(stale4(last(), 100, 500, 1150, "2:火にかける"), "まだ画面に出たのを見ていないボタンは読まない");
ok(stale4(last([["2:火にかける", 1900]]), 100, 500, 1900 + FRESH_MS - 1, "2:火にかける"), "遅れて出たボタンは、出てから数える");
ok(!stale4(last([["2:火にかける", 1200]]), 100, 500, 1200 + FRESH_MS, "2:火にかける"), "見えてから間があれば読む");
ok(!stale4(last(), 100, 500 - NEAR_PX - 1, 1150, "2:火にかける"), "離れた所のボタンは読む");
ok(!stale4(last(), 100, 500, 1000 + WATCH_MS, "2:火にかける"), "見終えたあとは読む（押せないままにしない）");
const FIRE = [["2:火にかける", 1200]];
ok(stale4(last(FIRE), 100, 500, 1200 + FRESH_MS, "2:火にかける", true), "物を使う決定は、見えて 0.4 秒ではまだ読まない");
ok(!stale4(last(FIRE), 100, 500, 1200 + SPEND_MS, "2:火にかける", true), "物を使う決定も、間をあけて押せば読む");
ok(stale4(last(FIRE, 1500), 100, 500, 1500 + SPEND_MS - 1, "2:火にかける", true), "物を使う決定は、続けて押しているあいだ読まない");
ok(!stale4(last(FIRE, 1200 + SPEND_CAP_MS - 50), 100, 500, 1200 + SPEND_CAP_MS, "2:火にかける", true), "続けて押していても、見えて 1.8 秒で必ず読む");
ok(readFileSync(join(V4, "Isle4.tsx"), "utf8").includes("useEffect(guardTaps4, []);"), "島の画面に掛かっている");

/* ---------------------------------------------------------------- 本物の守りを、紙の画面で動かす（続けて押しても必ず進む） */
class Element {
  constructor(label, attrs = {}) {
    Object.assign(this, { label, attrs });
  }
  get textContent() {
    return this.label;
  }
  getAttribute(k) {
    return this.attrs[k] ?? null;
  }
  hasAttribute(k) {
    return k in this.attrs;
  }
  /* `sel` を持つ物（押せる札でない物）は、守りが見る物の一覧に入っているときだけ引ける */
  closest(q) {
    return !this.attrs.sel || q.split(",").some((s) => s.trim() === this.attrs.sel) ? this : null;
  }
}
/**
 * 1つの所を `gap` ミリ秒おきに押す。
 * @param first はじめに見えている物
 * @param on 押しが届いたとき（いま見えている物を受け取り、次に見える物を返す。替わるのは `lag` ミリ秒あと）
 * @return 押しが届いた時刻
 */
function mash(first, on, { gap, ms, lag = 30, hold = 40 }) {
  let now = 1000;
  let at = first;
  const heard = {};
  const jobs = [];
  const later = (t, f) => (jobs.push({ t, f }), jobs.sort((a, b) => a.t - b.t));
  const real = { performance: globalThis.performance };
  Object.assign(globalThis, {
    Element,
    window: { addEventListener: (k, f) => (heard[k] = f), removeEventListener: () => {} },
    document: { elementFromPoint: () => at },
    requestAnimationFrame: (f) => (later(now + 16, f), 1),
    cancelAnimationFrame: () => {},
  });
  Object.defineProperty(globalThis, "performance", { value: { now: () => now }, configurable: true });
  const off = guardTaps4();
  const got = [];
  const fire = (type, target) => {
    let stopped = false;
    heard[type]({ type, target, button: 0, pointerId: 1, detail: 1, clientX: 100, clientY: 500, timeStamp: now, cancelable: true, preventDefault: () => {}, stopImmediatePropagation: () => (stopped = true) });
    return !stopped;
  };
  for (let t = now; t < 1000 + ms; t += gap)
    later(t, () => {
      const el = at;
      fire("pointerdown", el);
      later(now + hold, () => {
        fire("pointerup", at);
        /* 押したまま作り直されたボタンには、click は届かない */
        if (at !== el || !fire("click", el)) return;
        got.push(now - 1000);
        const next = on(el, got.length);
        if (next) later(now + lag, () => (at = next));
      });
    });
  while (jobs.length && jobs[0].t < 1000 + ms) {
    const j = jobs.shift();
    now = j.t;
    j.f();
  }
  off();
  Object.defineProperty(globalThis, "performance", { value: real.performance, configurable: true });
  return got;
}
/* 押すたびに、ボタンごと字が替わる（会話・「つぎへ」・拾う物の名前） */
const NAMES = [..."あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほ"];
for (const gap of [100, 200, 300, 400, 500]) {
  const n = mash(new Element("はじめ"), (_, i) => new Element(NAMES[i % NAMES.length]), { gap, ms: 6000 }).length;
  const want = Math.floor(6000 / (Math.ceil((FRESH_MS + 90) / gap) * gap + gap));
  ok(n >= want, `字の替わるボタンを ${gap} ミリ秒おきに押しても進む（6秒で ${n} 回。${want} 回以上）`);
  const q = mash(new Element("はじめ", { "data-quick4": "" }), (_, i) => new Element(NAMES[i % NAMES.length], { "data-quick4": "" }), { gap, ms: 6000 }).length;
  ok(q >= Math.floor(6000 / gap) - 1, `会話の本文・前後送りは、${gap} ミリ秒おきの押しを全部読む（${q} 回）`);
  const s = mash(new Element("1つ増やす"), () => null, { gap, ms: 3000 }).length;
  ok(s >= Math.floor(3000 / gap) - 1, `替わらないボタンは、${gap} ミリ秒おきの押しを全部読む（${s} 回）`);
}
for (const gap of [90, 150, 250, 350]) {
  const two = (attrs) => mash(new Element("入口", attrs), () => new Element("火にかける"), { gap, ms: gap * 2 }).length;
  ok(two({}) === 1, `入口を ${gap} ミリ秒おきに2度押しても、新しく出た決定ボタンは押さない`);
  ok(two({ "data-quick4": "" }) === 1, `会話の終わりを ${gap} ミリ秒おきに2度押しても、同じ所に出たボタンは押さない`);
}
/* 物を使う決定: 入口を押し続けても（3回・7回）押されない。もっと続けて押す人は、必ず進める */
for (const [gap, times] of [[200, 7], [300, 3], [400, 3], [500, 3]]) {
  const run = (attrs, n) => mash(new Element("入口"), () => new Element("火にかける", attrs), { gap, ms: gap * n }).length;
  ok(run({ "data-spend4": "" }, times) === 1, `入口を ${gap} ミリ秒おきに${times}回押しても、物を使う決定は押さない`);
  ok(run({ "data-spend4": "" }, Math.ceil((SPEND_CAP_MS + 200) / gap) + 2) > 1, `${gap} ミリ秒おきに押し続けると、物を使う決定も読む（止まったままにしない）`);
}
/* 暗い幕: 「メニュー」の2度目で閉じない・幕の2度目が下のボタンに当たらない */
for (const gap of [100, 250, 350]) {
  const scrim = () => new Element("", { sel: ".u4-scrim" });
  ok(mash(new Element("メニュー"), scrim, { gap, ms: gap * 2 }).length === 1, `「メニュー」を ${gap} ミリ秒おきに2度押しても、開いた板が閉じない`);
  ok(mash(scrim(), () => new Element("メニュー"), { gap, ms: gap * 2 }).length === 1, `暗い幕を ${gap} ミリ秒おきに2度押しても、下のボタンを押さない`);
}

/* ---------------------------------------------------------------- 物を使う決定の印（どの操作も、使うか使わないかのどちらかに入る） */
/** 物・コイン・ジュエル・スタミナを使う操作（ボタンに `data-spend4` を付ける） */
const SPEND = ["trip.go", "pet.feed", "pet.adopt", "cook.start", "gourmet.enter", "photo.start", "edit.add", "shop.buy", "shop.sell", "buff.use", "market.buy", "market.list", "recipe.buy", "shelf.trip", "shelf.dish", "boost.jewel", "dish.eat"];
/** 使わない操作（受け取る・遊びの途中・時間で戻る元気だけ・取り消し） */
const FREE = ["trip.take", "pet.care", "cook.step", "cook.show", "cook.end", "gourmet.answer", "gourmet.finish", "gourmet.peek", "gourmet.call", "photo.shoot", "photo.finish", "edit.take", "edit.back", "market.claim", "market.cancel", "boost.ad", "boost.ticket"];
/* 施設の画面（`screens/`）と、島の中の遊び（`world/`。台所・飲食店・塔は、板でなく島の上に在る） */
const screens = ["screens", "world"].flatMap((d) => readdirSync(join(V4, d), { recursive: true }).filter((f) => /\.tsx?$/.test(f) && !/Demo4/.test(f)).map((f) => join(d, String(f))));
const sent = new Set();
let marks = 0;
ok(buttons(join(V4, "ui", "buy4.tsx")).every((a) => a.has("data-spend4")), "買うボタンの部品（Buy4）に、物を使う決定の印がある");
for (const f of screens) {
  const file = join(V4, f);
  const walk = (n) => {
    if (ts.isPropertyAssignment(n) && n.name.getText() === "type")
      (function lit(x) {
        if (ts.isStringLiteral(x) && /^[a-z]+\.[a-z]+$/.test(x.text)) sent.add(x.text);
        ts.forEachChild(x, lit);
      })(n.initializer);
    ts.forEachChild(n, walk);
  };
  walk(ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  if (file.endsWith("x")) marks += spends(file);
}
const lost = [...sent].filter((t) => !SPEND.includes(t) && !FREE.includes(t));
ok(sent.size > 20 && !lost.length, `施設の画面と島の中の遊びが送る操作は、使う・使わないに分けてある（${lost.join("・") || `${sent.size} 種類`}）`);
for (const [file, n] of [
  ["Station4", 1],
  ["PetHouse4", 3],
  /* 作る料理の「火にかける」（店・塔の前の決めるボタンは、下の「決めるボタン」が見る） */
  ["../../world/Pick4", 1],
  ["../../world/gourmet/Layer", 1],
  ["../../world/photo/Photo4", 1],
  ["EditRoom4", 1],
  ["Store4", 4],
  ["MarketPlace4", 3],
  ["RecipeShop4", 1],
  ["Hurry4", 1],
  ["../Bag4", 1],
]) {
  const got = spends(join(V4, "screens", "place", `${file}.tsx`));
  marks -= got;
  ok(got === n, `${file} の物を使う決定（${n}つ）に印がある（${got}）`);
}
ok(marks === 0, "上の表に無い画面に、物を使う決定の印は無い");
{
  /* 島の決めるボタン（店に入る）: 使うスタミナの数を添えるときは、いつも印が付く。道を出すだけの札（食材を採りに行く）には付けない */
  const act = buttons(join(V4, "Isle4.tsx")).filter((a) => a.get("className")?.includes("shownAction.tone"));
  ok(act.length === 1 && act[0].get("data-spend4") === '{shownAction.cost ? "" : undefined}', `島の決めるボタンが、スタミナを使うときに印を持つ（${act[0]?.get("data-spend4")}）`);
  const pick = buttons(join(V4, "world", "Pick4.tsx")).find((a) => a.has("data-spend4"));
  ok(pick?.get("data-spend4") === '{it && to?.(it.id) ? undefined : ""}', "選び口の決めるボタンが、道を出すだけのときに印を外す");
}
{
  const css = [];
  for (const f of readdirSync(V4, { recursive: true }).filter((f) => f.endsWith(".tsx"))) {
    const walk = (n) => {
      /* 押すと閉じる幕だけ（押しても何も起きない幕は数えない） */
      if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.getText() === "div") {
        const at = new Map(n.attributes.properties.filter(ts.isJsxAttribute).map((a) => [a.name.getText(), a.initializer]));
        const name = at.get("className");
        if (at.has("onClick") && name && ts.isStringLiteral(name) && name.text.endsWith("scrim")) css.push(`.${name.text}`);
      }
      ts.forEachChild(n, walk);
    };
    walk(ts.createSourceFile(f, readFileSync(join(V4, f), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  }
  const known = SCRIM.split(",").map((s) => s.trim());
  ok(css.length >= 4 && css.every((c) => known.includes(c)), `板の外の暗い幕は、どれも押せる物に数える（${[...new Set(css)].join(" ")}）`);
}

/* ---------------------------------------------------------------- 続けて押す所の印（守りから外す） */
for (const [file, cls, n] of [
  ["story/Talk.tsx", "st4-talk-text", 1],
  ["screens/place/facility4.tsx", "pl4-step", 2],
  ["screens/Level4.tsx", "lv5-arrow", 2],
  ["story/Album4.tsx", null, 2],
  /* 島の中の遊びの、間に合わせて押す所: 決める・シャッター・皿の枠／塔のシャッター／火を見る・鳴っている台とその泡 */
  ["world/gourmet/Meal.tsx", null, 3],
  ["world/photo/Photo4.tsx", "ph4-go", 1],
  ["world/cook/Layer.tsx", null, 2],
  ["world/Bubble4.tsx", "w4-bub", 1],
]) {
  const got = buttons(join(V4, file)).filter((a) => a.has("data-quick4") && (!cls || a.get("className")?.includes(cls)));
  ok(got.length === n, `${file} の続けて押すボタン（${n}つ）が、守りから外れている`);
}
process.exit(bad ? 1 : 0);
