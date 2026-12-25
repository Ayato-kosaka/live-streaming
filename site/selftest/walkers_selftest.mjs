/**
 * `site/components/game/walkers.ts`（近景でほかの人が歩いて見える。G-102〜G-104・決定の記録 0064）の確かめ。
 *
 *     node site/selftest/walkers_selftest.mjs
 *
 * ## 何を見ているか
 *
 *  1. 描くのは近い順に上限まで。手に持つ料理は、料理があるときだけ渡す
 *  2. 壊れた印（絵が無い・位置が数でない・時刻が無い）は捨てる。向きは知らない字なら正面
 *  3. 2人（見本の行き来）が近景にいると、互いに見え、自分は見えない
 *  4. 止まっているあいだは書かない（「まだ居る」の間まで）。動けば書く
 *  5. 全景へ戻ると「居なくなった」印を書き、相手の画面から消え、自分は誰も描かない
 *  6. 書くのはキャラクターを持つ人だけ（`mark` が null の人は書かない）
 *  7. 「居なくなった」は、前の書き込みから1秒の内ならルールの外まで待って送る。すぐ戻ってきたら送らない
 *  8. 歩いている印が途切れた人は消す（ひとりの間も `WALK.pollIdleMs` のうちに見える）
 * 10. 人が多いとき、すぐ隣に来た人を必ず描く（遠くへ離れた「いま出している人」に枠を取られない。同じくらいの近さなら替えない）
 *  9. 電波が切れて読めないあいだは、歩いていた人を立ち止まらせ（足踏みさせ続けない）、居なくなる長さを過ぎたら消す
 *
 * `walkers.ts` は**その場で tsc に通して**動かす（`held_selftest.mjs` と同じ手）。`@/` の道は小さな身代わりに差し替える。
 */

import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");

const dir = mkdtempSync(join(tmpdir(), "walkers-"));
let src = readFileSync(join(SITE, "components", "game", "walkers.ts"), "utf8");
src = src
  .replace(/from "@\/lib\/firebase"/, 'from "./firebase.js"')
  .replace(/from "@\/lib\/hereKey"/, 'from "./hereKey.js"')
  .replace(/import \{ turnOf, type Held \} from "@\/lib\/held"/, 'import { turnOf } from "./held.js"')
  .replace(/from "@\/content\/residents"/, 'from "./residents.js"')
  .replace(/^import type .*$/gm, "");
src = `type Held = { dish: string; x: number; y: number; s: number; r?: number; f?: boolean };
type Wear = { dish: string | null; x: number; y: number; s: number; r?: number; f?: boolean };
type Pose = { x: number; y: number; dir: "side" | "front" | "back"; left: boolean; walking: boolean; mode: "far" | "near" };
type WalkerIn = { key: string; icon: string; x: number; y: number; left: boolean; walking: boolean; held: Held | null };
${src}`;
writeFileSync(join(dir, "walkers.ts"), src);
writeFileSync(join(dir, "firebase.ts"), 'export const FIREBASE = { projectId: "p", apiKey: "k" };\n');
writeFileSync(join(dir, "hereKey.ts"), "export async function hereKey(uid: string): Promise<string | null> { return `k-${uid}`; }\n");
writeFileSync(join(dir, "held.ts"), "export const turnOf = (t: { r?: number; f?: boolean }) => ({ ...(t.r ? { r: t.r } : {}), ...(t.f ? { f: true } : {}) });\n");
/* 見本の歩く人の絵を選ぶ名簿の身代わり（`mockBotIcons`。ここでは見本の人を歩かせない） */
writeFileSync(join(dir, "residents.ts"), 'export const RESIDENTS: { icon?: string; days: number; score: number }[] = [{ icon: "r1", days: 1, score: 0.5 }];\n');
execFileSync(TSC, ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, join(dir, "walkers.ts"), join(dir, "firebase.ts"), join(dir, "hereKey.ts"), join(dir, "residents.ts")], {stdio: "inherit"});

/* ブラウザの身代わり（localStorage・タイマー・見える状態） */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};
globalThis.window = {
  setInterval: (f, ms) => setInterval(f, ms),
  clearInterval: (id) => clearInterval(id),
  addEventListener() {},
  removeEventListener() {},
};
globalThis.document = {visibilityState: "visible", addEventListener() {}, removeEventListener() {}};

const W = await import(pathToFileURL(join(dir, "walkers.js")).href);

let fails = 0;
const ok = (name, cond, note = "") => {
  console.log(`${cond ? "OK " : "NG "} ${name}${note ? `  ${note}` : ""}`);
  if (!cond) fails++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 1 */
const rows = Array.from({length: 30}, (_, i) => ({
  key: `k${i}`, icon: `i${i}`, x: i * 10, y: 0, dir: "front", left: false, walking: false, gone: false, at: 1,
  wear: i === 0 ? {dish: "banitsa", x: 0.7, y: 0.6, s: 0.3} : i === 1 ? {dish: null, x: 0.7, y: 0.6, s: 0.3} : null,
}));
const near = W.pickNear(rows, {x: 95, y: 0});
ok("1 近い順に上限まで", near.length === W.WALK.showMax && ["i9", "i10"].includes(near[0].icon), near.slice(0, 3).map((w) => w.icon).join(","));
const all = W.pickNear(rows, {x: 0, y: 0}, 40);
ok("1 料理があるときだけ手に持つ", all[0].held?.dish === "banitsa" && all[1].held === null && all[2].held === null);

/* 2 */
const base = {icon: "a", x: 1, y: 2, dir: "side", left: true, walking: true, gone: false, dish: null, wx: NaN, wy: NaN, ws: NaN, at: 5};
ok("2 絵の無い印は捨てる", W.rowOf("k", {...base, icon: undefined}) === null);
ok("2 位置が数でない印は捨てる", W.rowOf("k", {...base, x: NaN}) === null);
ok("2 時刻の無い印は捨てる", W.rowOf("k", {...base, at: NaN}) === null);
ok("2 知らない向きは正面", W.rowOf("k", {...base, dir: "up"})?.dir === "front");
{
  const worn = {...base, dish: "x", wx: 0.5, wy: 0.5, ws: 0.3};
  const r = W.rowOf("k", {...worn, wr: -30, wf: true})?.wear;
  ok("2b 品の傾きと左右の反転（#1979）を読む", r?.r === -30 && r?.f === true, JSON.stringify(r));
  const n = W.rowOf("k", {...worn, wr: NaN})?.wear;
  ok("2b 向きの無い印は、欄ごと無い（前からの印と同じ形）", !!n && !("r" in n) && !("f" in n), JSON.stringify(n));
  const b = W.rowOf("k", {...worn, wr: 999})?.wear;
  ok("2b 幅の外の傾きは、傾けない（人も品も残す）", !!b && !("r" in b), JSON.stringify(b));
  const near = W.pickNear([W.rowOf("k", {...worn, wr: -30, wf: true})], {x: 0, y: 0})[0]?.held;
  ok("2b 描き手まで向きが届く", near?.r === -30 && near?.f === true, JSON.stringify(near));
}
ok("2 料理の数が欠けたら持たない", W.rowOf("k", {...base, dish: "x", wx: 0.5, wy: 0.5, ws: NaN})?.wear === null);

/* 3〜6: 2人を回す */
const mk = (key, icon, x, y, withMark = true) => {
  const st = {pose: {x, y, dir: "front", left: false, walking: false, mode: "near"}, shown: [], puts: 0};
  const link = W.mockWalk(key);
  const put = link.put;
  link.put = async (m) => {
    st.puts++;
    return put(m);
  };
  st.stop = W.startWalk({
    link,
    pose: () => st.pose,
    mark: () => (withMark ? {icon, wear: null} : null),
    show: (l) => (st.shown = l),
    now: () => Date.now(),
    host: {},
  });
  return st;
};
const A = mk("a", "iconA", 100, 100);
const B = mk("b", "iconB", 140, 100);
const C = mk("c", "iconC", 120, 120, false);
await sleep(700);
const wait = async (cond, ms = 18000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (cond()) return true;
    await sleep(100);
  }
  return false;
};
ok("3 B に A が見える", await wait(() => B.shown.some((w) => w.icon === "iconA")));
ok("3 A に B が見える", await wait(() => A.shown.some((w) => w.icon === "iconB")));
ok("3 自分は見えない", !A.shown.some((w) => w.icon === "iconA") && !B.shown.some((w) => w.icon === "iconB"));
ok("6 キャラクターの無い人は書かない（誰にも見えない）", C.puts === 0 && !A.shown.some((w) => w.icon === "iconC"));
ok("6 キャラクターの無い人も、ほかの人は見える", await wait(() => C.shown.length === 2));

const before = A.puts;
await sleep(2000);
ok("4 止まっているあいだは書かない", A.puts === before, `${before}→${A.puts}`);
A.pose = {...A.pose, x: 300, walking: true};
await wait(() => A.puts > before, 3000);
ok("4 動けば書く", A.puts === before + 1);
ok("4 動いた位置が相手に届く", await wait(() => B.shown.find((w) => w.icon === "iconA")?.x === 300, 4000));

A.pose = {...A.pose, mode: "far"};
ok("5 全景へ戻ると相手の画面から消える", await wait(() => !B.shown.some((w) => w.icon === "iconA"), 4000));
ok("5 全景では誰も描かない", await wait(() => A.shown.length === 0, 2000));
for (const s of [A, B, C]) s.stop();

/* 7: 「居なくなった」は、ルールの1秒しばりの外まで待って送る（本物の行き来。送り先は身代わり） */
const calls = [];
globalThis.fetch = async (url, init) => {
  calls.push({t: Date.now(), body: JSON.parse(init.body)});
  return {ok: true, json: async () => []};
};
const R = W.restWalk("main", "u1", async () => "tok");
const goneOf = (c) => c?.body?.writes?.[0]?.update?.fields?.gone?.booleanValue;
const mark = {icon: "a", x: 1, y: 2, dir: "front", left: false, walking: true, wear: null};
await R.put(mark);
R.gone();
await sleep(150);
ok("7 前の書き込みから1秒の内の「居なくなった」は、すぐには送らない", calls.length === 1);
await sleep(1300);
ok("7 1秒の外まで待って送る", calls.length === 2 && goneOf(calls[1]) === true && calls[1].t - calls[0].t >= 1150, `${calls[1] ? calls[1].t - calls[0].t : "-"}ms`);
await R.put(mark);
R.gone();
await R.put(mark);
await sleep(1500);
ok("7 すぐ戻ってきたら、待たせていた「居なくなった」は送らない", calls.length === 4 && calls.slice(2).every((c) => goneOf(c) === false));

/* 8: 歩いている印が途切れた人（ページを閉じて「居なくなった」が断られた人）は、その場で足踏みさせずに消す */
const D = mk("d", "iconD", 100, 100);
const box = JSON.parse(localStorage.getItem("island-game:walk:mock") ?? "{}");
box.z = {key: "z", icon: "iconZ", x: 110, y: 100, dir: "front", left: false, walking: true, gone: false, wear: null, at: Date.now()};
localStorage.setItem("island-game:walk:mock", JSON.stringify(box));
ok("8 歩いている人が見える（ひとりの間でも5秒のうち）", await wait(() => D.shown.some((w) => w.icon === "iconZ"), 7000));
ok("8 歩いている印が途切れたら消す", await wait(() => !D.shown.some((w) => w.icon === "iconZ"), W.WALK.walkStaleMs + 4000));
D.stop();

/* 9: 読みが失敗し続ける（電波が切れた）。時計を進めて、立ち止まる・消えるを見る */
{
  let skew = 0;
  let off = false;
  let shown = [];
  const at0 = Date.now();
  const link = {
    self: async () => null,
    put: async () => true,
    gone() {},
    read: async () => (off ? null : [{key: "p", icon: "iconP", x: 0, y: 0, dir: "front", left: false, walking: true, gone: false, wear: null, at: at0}, {key: "q", icon: "iconQ", x: 9, y: 0, dir: "front", left: false, walking: false, gone: false, wear: null, at: at0}]),
  };
  const stop = W.startWalk({link, pose: () => ({x: 0, y: 0, dir: "front", left: false, walking: false, mode: "near"}), mark: () => null, show: (l) => (shown = l), now: () => Date.now() + skew, host: {}});
  await wait(() => shown.length === 2, 7000);
  off = true;
  skew = W.WALK.walkStaleMs + 1000;
  ok("9 読めないあいだ、歩いていた人は立ち止まる（足踏みし続けない・まだ消えない）", await wait(() => shown.length === 2 && shown.every((w) => !w.walking), 12000), JSON.stringify(shown.map((w) => w.walking)));
  skew = W.WALK.staleMs + 1000;
  ok("9 読めないまま長くたったら消える", await wait(() => shown.length === 0, 12000), String(shown.length));
  stop();
}

/* 10 */
{
  const at = {x: 0, y: 0};
  const on = new Set(["a", "b"]);
  const pick = (l, max) => W.nearWalkers(l, max, at, (k) => on.has(k)).map((w) => w.key).sort().join("");
  ok("10 すぐ隣に来た人を描く（遠くの、いま出している人より先）", pick([{key: "a", x: 900, y: 0}, {key: "b", x: 100, y: 0}, {key: "c", x: 40, y: 0}], 2) === "bc");
  ok("10 同じくらいの近さなら、いま出している人のまま", pick([{key: "a", x: 110, y: 0}, {key: "b", x: 50, y: 0}, {key: "c", x: 100, y: 0}], 2) === "ab");
  ok("10 上限まで居なければ、そのまま", pick([{key: "z", x: 9, y: 0}], 2) === "z");
}

console.log(fails ? `\n${fails} 件 NG` : "\nぜんぶ OK");
process.exit(fails ? 1 : 0);
