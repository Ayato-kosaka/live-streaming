/**
 * **台所を開き直しても、押すコンロが画面の中に在るか。**（VU-60）本物の `Kitchen4` を、本物の css と偽の口で動かす。
 *
 *     node site/selftest/gamev4_kitchen_fit_selftest.mjs
 *     BREAK=open node site/selftest/gamev4_kitchen_fit_selftest.mjs   # 対照を1本だけ → 1
 *
 * 起きたこと（2026-12-23・記録 #440）: レシピが10種ある人が、火にかけたまま島へ戻って開き直すと、画面が下の依頼の品まで送られ、
 * 合図の出るコンロが画面の外で光って、押せないまま焦げた。
 *
 *  1. idle  何も火にかけていなければ、依頼の品まで送る（印が見える。VU-31-1）
 *  2. open  火にかけたまま開き直しても送らず、合図が出たときコンロの中心が画面の中に在って、押せる
 *  3. call  下の並びを見ているあいだに合図が出たら、コンロまで戻す
 *  4. fire  下の並びの品を選んで火にかけたら、コンロまで戻す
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
/** [名前, 落ちるはずの足（守りの字が無いと、あとから届いた絵で送り直すので、火にかけたあとも動く）, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["idle", "idle", `${V}/ui/sight4.ts`, 'if (how === "open" && box.querySelector("[data-hold4]")) return;', 'if (how === "open") return;'],
  ["open", "open・fire", `${V}/screens/place/Kitchen4.tsx`, 'hold={c.row.some((x) => x.play) || st.faces.some((f) => f.kind !== "empty" && f.kind !== "locked")}', "hold={false}"],
  ["call", "call", `${V}/screens/place/StoveRow4.tsx`, 'faces.find((f) => now[f.no] === "live" && was.current[f.no] !== "live") ??', ""],
  ["fire", "fire", `${V}/screens/place/StoveRow4.tsx`, '?? faces.find((f) => f.kind === "cook" && was.current[f.no] === "empty")', ""],
];

const STAGE = `
import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import Kitchen4 from "@/${V}/screens/place/Kitchen4";
import { dishPic4 } from "@/${V}/pics";
import { GAME_RECIPES } from "@/content/game";

const ids = GAME_RECIPES.map((r: any) => r.slug ?? r.id).filter((id: string) => dishPic4(id)).slice(0, 10);
const w = window as any;
/* 絵は file:// では届かない。同じ大きさの四角で代える（少し遅れて入るので、絵が来て背が伸びる所も見る） */
const PIC = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#c96"/></svg>');
addEventListener("error", (e: any) => e.target?.tagName === "IMG" && !e.target.src.startsWith("data:") && (e.target.src = PIC), true);
w.ids = ids;
/* 偽の口: 合図は 1.5 秒後に1回。出したまま待つ（\`calm\`） */
const play = (stove: number, recipe: string) => ({ stove, id: "p" + stove, startedAt: 0, recipe, n: 1, durMs: 60000, lv: 1, cap: 5, grace: 8000, steps: [], next: { i: 0, at: 1500 }, shown: false, clock: 0, failed: false, done: false, calm: true });
w.row = [];
const act = async (b: any) => {
  if (b.type === "cook.start") {
    const at = w.row.find((x: any) => x.stove === b.stove);
    const p = play(b.stove, b.recipe ?? at.play.recipe);
    at.play = p;
    return { ok: true, got: { cook: { play: p } } };
  }
  return { ok: true };
};
const view = (askAt: number) => ({
  me: {}, day: "", hobbies: [{ id: "cook", open: true, level: 5 }], story: { step: null, open: [], done: ["c7"] }, stamina: { v: 100, max: 100 },
  daily: { tasks: [{ id: "a", type: "cook", on: "d:" + ids[askAt], n: 0, need: 1, done: false }] },
  bag: { items: [{ key: "m:tomato", id: "tomato", tab: "food", n: 99 }] }, gather: { have: { tomato: 99 }, points: [] },
  cook: { stoves: 3, recipes: ids.map((id, i) => ({ id, level: 1, uses: { tomato: 1 }, can: 9, got: i })), shelf: [], row: w.row },
}) as any;
function App() {
  const [s, set] = useState<any>(null);
  w.open = (askAt: number, cooking: boolean) => {
    w.row = [1, 2, 3].map((stove) => ({ stove, play: cooking && stove === 1 ? play(1, ids[0]) : null }));
    flushSync(() => set({ v: view(askAt), k: Math.random() }));
  };
  w.shut = () => flushSync(() => set(null));
  return s ? <Kitchen4 key={s.k} view={s.v} busy={false} send={act as any} api={{ me: act as any, act: act as any }} notice={(n: any) => (w.said = n)} onBack={() => {}} {...({} as any)} /> : null;
}
createRoot(document.getElementById("root")!).render(<App />);
`;
const { read, run } = stage4({ entry: "selftest/__kitchen__.tsx", source: STAGE, stop });

/* ブラウザの中で走る（字のまま渡す） */
async function drive(LEGS) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  let n = 0;
  const ok = (l, c, why) => void (n++, c || bad[l].push(why));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const stove = () => document.querySelector('[data-stove="1"]');
  const body = () => document.querySelector(".u4-full > .u4-body");
  /** そのものの中心が画面の中に在って、押すとそれに当たるか */
  const at = (el) => {
    const r = el?.getBoundingClientRect();
    if (!r?.width) return "無い";
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) return `画面の外（中心 y ${Math.round(y)}・画面 ${innerHeight}）`;
    return el.contains(document.elementFromPoint(x, y)) ? null : "ほかのものの下";
  };
  await sleep(300);
  /* 並びは教わった新しい順なので、いちばん先に教わった品がいちばん下 */
  for (const askAt of [0, 5, 9]) {
    window.open(askAt, false);
    await sleep(700);
    const mark = document.querySelector('.u4-cell[aria-pressed="true"]');
    ok("idle", !at(mark), `依頼の品（${askAt}）が、開いたときに${at(mark)}`);
    window.shut();
    window.open(askAt, true);
    await sleep(300);
    ok("open", body().scrollTop === 0, `依頼の品（${askAt}）: 調理中に開き直すと、下へ ${Math.round(body().scrollTop)}px 送られる`);
    await sleep(2200);
    ok("open", stove().innerHTML.includes("is-live") || stove().querySelector(".is-live, [data-live]"), "合図が出ない");
    ok("open", !at(stove()), `依頼の品（${askAt}）: 合図の出たコンロが${at(stove())}`);
    window.shut();
  }
  /* 合図の前に、下まで送って見ていた */
  window.open(9, true);
  await sleep(300);
  body().scrollTop = 99999;
  await sleep(2400);
  ok("call", !at(stove()), `下を見ているあいだに合図が出たコンロが${at(stove())}`);
  window.shut();
  /* 下の並びの品を選んで、火にかける */
  window.open(0, false);
  await sleep(700);
  const go = [...document.querySelectorAll(".pl4-foot button")].find((b) => !b.disabled);
  body().scrollTop = 99999;
  await sleep(100);
  go?.click();
  await sleep(500);
  ok("fire", go && !at(stove()), `火にかけたコンロが${go ? at(stove()) : "（決めるボタンが無い）"}`);
  return { bad, n };
}

await judge4({ title: "台所を開き直しても、押すコンロが画面の中に在る", LEGS, CONTROLS, VIEWS, drive, read, run, stop });
