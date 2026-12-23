/**
 * **続けて押した指が、押した場所に新しく出たボタンまで押さない**（`site/components/game/v4/ui/tap4.ts`。VU-99）の確かめ。
 *
 *     node site/selftest/gamev4_tap_selftest.mjs
 *
 * 本物の画面での2度押しは `tools/sprites/game_dbltap.mjs`（受入の巡回の中）が見る。ここは式と、掛かっている所だけ
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const V4 = join(dirname(fileURLToPath(import.meta.url)), "..", "components", "game", "v4");
const { stale4, FRESH_MS, NEAR_PX, WATCH_MS } = await import(pathToFileURL(join(V4, "ui", "tap4.ts")).href);
let bad = 0;
const ok = (c, w) => {
  console.log(`${c ? "ok" : "✕"}  ${w}`);
  if (!c) bad++;
};
const last = (seen = []) => ({ x: 100, y: 500, t: 1000, had: new Set(["1:台所で料理する"]), seen: new Map(seen) });
ok(!stale4(null, 100, 500, 1200, "2:火にかける"), "はじめの押しは読む");
ok(!stale4(last(), 100, 500, 1150, "1:台所で料理する"), "同じボタンを続けて押すのは読む（数の −・＋）");
ok(stale4(last(), 100, 500, 1150, "2:火にかける"), "まだ画面に出たのを見ていないボタンは読まない");
ok(stale4(last([["2:火にかける", 1900]]), 100, 500, 1900 + FRESH_MS - 1, "2:火にかける"), "遅れて出たボタンは、出てから数える");
ok(!stale4(last([["2:火にかける", 1200]]), 100, 500, 1200 + FRESH_MS, "2:火にかける"), "見えてから間があれば読む");
ok(!stale4(last(), 100, 500 - NEAR_PX - 1, 1150, "2:火にかける"), "離れた所のボタンは読む");
ok(!stale4(last(), 100, 500, 1000 + WATCH_MS, "2:火にかける"), "見終えたあとは読む（押せないままにしない）");
ok(readFileSync(join(V4, "Isle4.tsx"), "utf8").includes("useEffect(guardTaps4, []);"), "島の画面に掛かっている");
process.exit(bad ? 1 : 0);
