/**
 * **選び口を開いていても、離れていても、火の合図が画面の中に在って押せるか。**（VU-60・VU-104）本物のコンロの層
 * （`world/cook/Layer.tsx`）を、本物の css と偽の口・偽の島で動かす。
 *
 *     node site/selftest/gamev4_kitchen_fit_selftest.mjs
 *     BREAK=open node site/selftest/gamev4_kitchen_fit_selftest.mjs   # 対照を1本だけ → 1
 *
 * 起きたこと（2026-12-23・記録 #441）: レシピが10種ある人が、火にかけたまま台所を開き直すと、画面が下の依頼の品まで送られ、
 * 合図の出るコンロが画面の外で光って、押せないまま焦げた。台所の画面は無くなり（決定の記録 0135）、同じことは、選び口が合図に
 * 被さる・台が画面の外に在る、の2つで起きる。
 *
 *  1. idle  選び口を開くと、依頼の品が選ばれて並びの見える所に在り、材料の数と決めるボタンが画面の中で押せる
 *  2. open  選び口を開いているあいだに合図が出たら、選び口が引っ込み、「火を見る」が押せる。押すと、選びかけに戻る
 *  3. call  台が画面の外に在っても、合図が出たら「火を見る」と、ふちの泡が画面の中で押せる
 *  4. fire  選んで火にかけたら、選び口が引っ込み、その台の合図が画面の中で押せる
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）
 */

import { judge4, stage4 } from "./stage4.mjs";

const V = "components/game/v4";
function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}
const VIEWS = [
  [390, 664],
  [360, 640],
  [844, 390],
  [1280, 800],
];
const LEGS = ["idle", "open", "call", "fire"];
const LAYER = `${V}/world/cook/Layer.tsx`;
/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["idle", "idle", `${V}/world/Pick4.tsx`, 'scrollIntoView({ block: "nearest", inline: "center", behavior: seen.current ? "smooth" : "instant" })', "getBoundingClientRect()"],
  ["asked", "idle・fire", `${V}/world/cook/pick.ts`, '    askedFirst4(v, "cook", items, (x) => `d:${x.id}`) ||\n', ""],
  ["open", "open", LAYER, "{pick !== null && list?.items.length && !cue ? (", "{pick !== null && list?.items.length ? ("],
  ["call", "open・call・fire", LAYER, "<See heat={hot!.heat} onPress={see} />", "{null}"],
  ["edge", "call", LAYER, 'edge={hot ? live1 : f.kind !== "empty" || f.no === idle}', "edge={false}"],
  ["fire", "fire", LAYER, "  const start = (no: number, d: Dish4) => {\n    setPick(null);\n", "  const start = (no: number, d: Dish4) => {\n"],
];

const STAGE = `
import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import CookLayer from "@/${V}/world/cook/Layer";
import { deskNow } from "@/${V}/world/cook/desk";
import { standAt } from "@/${V}/world/cook/spots";
import { dishPic4 } from "@/${V}/pics";
import { GAME_RECIPES } from "@/content/game";
import "@/${V}/world/world4.css";

const ids = GAME_RECIPES.map((r: any) => r.slug ?? r.id).filter((id: string) => dishPic4(id)).slice(0, 10);
const w = window as any;
/* 絵は file:// では届かない。同じ大きさの四角で代える */
const PIC = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#c96"/></svg>');
addEventListener("error", (e: any) => e.target?.tagName === "IMG" && !e.target.src.startsWith("data:") && (e.target.src = PIC), true);
w.ids = ids;

/* 偽の島: 主人公が画面のまん中。倍率は近景と同じくらい */
const K = 1.5;
const ticks = new Set<any>();
let t0 = performance.now();
setInterval(() => {
  const t = performance.now();
  for (const f of [...ticks]) f(Math.min(0.05, (t - t0) / 1000), t, false, false);
  t0 = t;
}, 16);
const me = { x: 0, y: 0, dir: "side", left: false, walking: false };
w.stand = (no: number, dx = 0) => Object.assign(me, { x: standAt(no).x + dx, y: standAt(no).y });
const size = () => ({ w: innerWidth, h: innerHeight });
const toScreen = (p: any) => ({ x: (p.x - me.x) * K + innerWidth / 2, y: (p.y - me.y) * K + innerHeight / 2 });
const safe = () => ({ x0: 26, y0: 96, x1: innerWidth - 26, y1: innerHeight - 120 });
const edge = (p: any) => {
  const s = toScreen(p), f = safe();
  const far = Math.hypot(p.x - me.x, p.y - me.y);
  if (s.x >= 0 && s.x <= innerWidth && s.y >= 0 && s.y <= innerHeight) return { out: false, ...s, angle: 0, far };
  return { out: true, x: Math.max(f.x0, Math.min(f.x1, s.x)), y: Math.max(f.y0, Math.min(f.y1, s.y)), angle: Math.atan2(s.y - innerHeight / 2, s.x - innerWidth / 2), far };
};
const later = (ms: number) => new Promise<any>((ok) => setTimeout(() => ok(true), ms));
const body = (_k: any, o: any = {}) => {
  let end: any;
  const done = new Promise<void>((ok) => ((end = ok), Number.isFinite(o.ms) ? setTimeout(ok, o.ms) : null));
  if (o.onLand) setTimeout(o.onLand, 200);
  return { done, stop: () => end(), drop() {}, to() {} };
};
const off = () => () => {};
const obj = (window as any).__fake;
const stage: any = {
  layer: () => obj(), put: off, sprite: () => obj(), tex: async () => null,
  tick: (f: any) => (ticks.add(f), () => ticks.delete(f)), lite: () => false, calm: () => false,
  toScreen, toWorld: (p: any) => p, inView: (p: any) => !edge(p).out, edge, safe, scale: () => K, size,
  me: () => me, face() {}, goTo: async (p: any) => (await later(60), Object.assign(me, { x: p.x, y: p.y }), true), body,
  reach: (p: any) => Math.hypot(p.x - me.x, p.y - me.y) / 220,
  shot: off, lean() {}, aloft() {}, lock() {}, hud() {}, onGone: off, pointer: off,
};

/* 偽の口: 合図は火にかけて 1.5 秒後に1回。押すまで消えない（\`calm\`） */
const play = (stove: number, recipe: string) => ({ stove, id: "p" + stove, startedAt: 0, recipe, n: 1, durMs: 60000, lv: 1, cap: 5, grace: 8000, steps: [], next: { i: 0, at: 1500 }, shown: false, clock: 0, failed: false, done: false, calm: true });
w.row = [];
w.sent = [];
const act = async (b: any) => {
  w.sent.push(b);
  const at = w.row.find((x: any) => x.stove === b.stove);
  if (b.type === "cook.start") return { ok: true, got: { cook: { play: (at.play = play(b.stove, b.recipe ?? at.play.recipe)) } } };
  if (b.type === "cook.step") return { ok: true, got: { cook: { step: { judge: "hit" }, already: false, play: (at.play = { ...at.play, clock: b.t, next: null }) } } };
  return { ok: true, got: {} };
};
const view = (askAt: number) => ({
  me: {}, day: "", hobbies: [{ id: "cook", open: true, level: 5 }], story: { step: null, open: [], done: ["c7"] }, stamina: { v: 100, max: 100 }, coop: { plots: [] },
  daily: { tasks: [{ id: "a", type: "cook", on: "d:" + ids[askAt], n: 0, need: 1, done: false }] },
  bag: { items: [{ key: "m:tomato", id: "tomato", tab: "food", n: 99 }] }, gather: { have: { tomato: 99 }, points: [] },
  cook: { stoves: 3, recipes: ids.map((id, i) => ({ id, level: 1, uses: { tomato: 1 }, can: 9, got: i })), shelf: [], row: w.row },
}) as any;
function App() {
  const [s, set] = useState<any>(null);
  w.open = (askAt: number, cooking: boolean) => {
    w.sent.length = 0;
    w.row = [1, 2, 3].map((stove) => ({ stove, play: cooking && stove === 1 ? play(1, ids[0]) : null }));
    flushSync(() => set({ v: view(askAt), k: Math.random() }));
  };
  w.shut = () => flushSync(() => set(null));
  return (
    <div className="gi-frame" data-view="near" style={{ position: "fixed", inset: 0, background: "#7fb069" }}>
      <div className="gi-play p4" data-ready="1">
        <div className="wd4">{s ? <CookLayer key={s.k} stage={stage} view={s.v} call={act as any} send={act as any} mock={false} away={false} open={() => {}} route={() => {}} eat={() => {}} /> : null}</div>
      </div>
    </div>
  );
}
w.press = (no: number) => deskNow()?.press(no);
createRoot(document.getElementById("root")!).render(<App />);
`;
/** 描き手の部品のふり（何を呼んでも、何を足しても、黙って受ける） */
const FAKE = `
const fake = () => { const box = new Map(); return new Proxy(function () {}, {
  get: (_t, k) => k === Symbol.toPrimitive ? () => 0 : k === "then" ? undefined : box.has(k) ? box.get(k) : (k === "prototype" ? _t.prototype : (box.set(k, fake()), box.get(k))),
  set: (_t, k, v) => (box.set(k, v), true), apply: () => fake(), construct: () => fake() }); };
window.__fake = fake;
module.exports = fake();
`;
const { read, run } = stage4({ entry: "selftest/__kitchen__.tsx", source: STAGE, stop, stub: { "pixi.js": FAKE, "next/dynamic": "exports.__esModule = true; exports.default = () => () => null;" } });

/* ブラウザの中で走る（字のまま渡す） */
async function drive(LEGS) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  let n = 0;
  const ok = (l, c, why) => void (n++, c || bad[l].push(why));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (q) => document.querySelector(q);
  /** そのものの中心が画面の中に在って、押すとそれに当たるか（当たれば null） */
  const at = (el, press = true) => {
    const r = el?.getBoundingClientRect();
    if (!r?.width || getComputedStyle(el).visibility === "hidden") return "無い";
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return `画面の外（中心 ${Math.round(x)}・${Math.round(y)}／画面 ${innerWidth}×${innerHeight}）`;
    return !press || el.contains(document.elementFromPoint(x, y)) ? null : "ほかのものの下";
  };
  const see = () => $(".ck-see");
  const bub = () => $(".w4-bubble[data-front] .w4-bub");
  await sleep(300);
  /* 並びは教わった新しい順なので、いちばん先に教わった品がいちばん端 */
  for (const askAt of [0, 5, 9]) {
    window.stand(1);
    window.open(askAt, false);
    await sleep(200);
    window.press(1);
    await sleep(900);
    const mark = $('.w4-pick-it[aria-selected="true"]');
    ok("idle", mark?.dataset.pick === window.ids[askAt], `依頼の品（${askAt}）でなく ${mark?.dataset.pick} が選ばれて開く`);
    ok("idle", !at(mark), `依頼の品（${askAt}）が、開いたときに${at(mark)}`);
    ok("idle", !at($(".w4-pick .w4-go")), `決めるボタンが${at($(".w4-pick .w4-go"))}`);
    ok("idle", !at($(".ck-need li"), false), `材料の数が${at($(".ck-need li"), false)}`);
    window.shut();
    await sleep(50);
  }
  /* 1台目が煮えているあいだに、2台目の選び口を開いて考えている */
  window.stand(2);
  window.open(9, true);
  await sleep(200);
  window.press(2);
  await sleep(600);
  ok("open", !!$(".w4-pick"), "合図の前に、選び口が開かない");
  await sleep(2200);
  ok("open", !$(".w4-pick"), "合図が出ても、選び口が被さったまま");
  ok("open", !at(see()), `選び口を開いていて合図が出たとき、「火を見る」が${at(see())}`);
  see()?.click();
  await sleep(1800);
  ok("open", window.sent.some((b) => b.type === "cook.step" && b.stove === 1 && b.t !== null), "「火を見る」を押しても、火を見た操作が届かない");
  ok("open", !!$(".w4-pick"), "火を見たあと、選びかけの選び口に戻らない");
  window.shut();
  /* 台が画面の外に在る所（着ける近さ）で、合図が出た */
  window.stand(1, innerWidth < 1000 ? 420 : 760);
  window.open(9, true);
  await sleep(2600);
  ok("call", !at(see()), `離れているあいだに合図が出たとき、「火を見る」が${at(see())}`);
  ok("call", !at(bub()), `離れているあいだに合図の出た台の泡が${at(bub())}`);
  window.shut();
  /* 選んで、火にかける */
  window.stand(1);
  window.open(5, false);
  await sleep(200);
  window.press(1);
  await sleep(900);
  $(".w4-pick .w4-go")?.click();
  await sleep(700);
  ok("fire", !$(".w4-pick"), "火にかけても、選び口が残る");
  ok("fire", window.sent.some((b) => b.type === "cook.start" && b.stove === 1 && b.recipe === window.ids[5]), `依頼の品を火にかけた操作が届かない（${JSON.stringify(window.sent)}）`);
  await sleep(2400);
  ok("fire", !at(see()), `火にかけた台の合図で、「火を見る」が${at(see())}`);
  ok("fire", !at(bub()), `火にかけた台の合図の泡が${at(bub())}`);
  return { bad, n };
}

await judge4({ title: "火の合図が、選び口を開いていても離れていても、画面の中で押せる", LEGS, CONTROLS, VIEWS, drive, read, run, stop });
