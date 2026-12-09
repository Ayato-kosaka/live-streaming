/**
 * `site/components/game/backStack.ts`（端末の「戻る」の段）の確かめ。
 *
 *     node site/selftest/backstack_selftest.mjs
 *
 * 0＝通った / 1＝見つかった
 *
 * ## なぜ要るか（2026-12-09）
 *
 * 近景で板を開いていないときに戻るを押すと、全景に戻らずにページの外へ出ていた（リリース2の版で6回中6回。
 * 直接開いたときは about:blank へ）。近景に入っても履歴が1段も増えなかったため。
 * 段を「近景」と「重ね（メニュー・板）」の2つに分け、戻るでいちばん上の段だけを閉じるようにした。
 *
 * ## 何を見ているか
 *
 *  1. 全景では段を積まない（戻るはふつうにページを離れる）
 *  2. 近景に入ると1段積み、戻るで全景へ。もう一度の戻るでページを離れる
 *  3. 近景で板 → 戻るで板だけ閉じる → 戻るで全景 → 戻るでページを離れる
 *  4. メニューのタイルから板へ移る（同じ拍で手放して持つ）と、積み直さず戻しもしない
 *  5. 「×」で板を閉じる・「島をながめる」で全景へ戻ると、積んだ段を自分で戻す
 *  6. 自分で戻している途中に近景の段を持っても、戻りきってから積む（段がずれない）
 *  7. 履歴の状態にあった字（Next.js の木）を消さない
 *  8. 戻るで閉じたあとに手放しても、何も起きない
 *
 * `backStack.ts` は**その場で tsc に通して**動かす（`walkers_selftest.mjs` と同じ手）。履歴は小さな身代わり。
 */

import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");

const dir = mkdtempSync(join(tmpdir(), "backstack-"));
writeFileSync(join(dir, "backStack.ts"), readFileSync(join(SITE, "components", "game", "backStack.ts"), "utf8"));
execFileSync(TSC, ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, join(dir, "backStack.ts")], {stdio: "inherit"});

/* 履歴の身代わり。go は1拍おいて popstate を出す（ブラウザと同じく非同期） */
const BASE = {__NA: true, tree: "t"};
let entries;
let idx;
let left;
const listeners = [];
function reset() {
  entries = [{state: {...BASE}}];
  idx = 0;
  left = false;
}
reset();
globalThis.window = {
  history: {
    get state() {
      return entries[idx].state;
    },
    pushState(s) {
      entries.splice(idx + 1);
      entries.push({state: s});
      idx++;
    },
    go(n) {
      setTimeout(() => {
        const t = idx + n;
        if (t < 0) {
          left = true;
          return;
        }
        idx = Math.min(t, entries.length - 1);
        for (const f of listeners) f();
      }, 1);
    },
    back() {
      this.go(-1);
    },
  },
  addEventListener(type, f) {
    if (type === "popstate") listeners.push(f);
  },
};

const B = await import(pathToFileURL(join(dir, "backStack.js")).href);

let fails = 0;
const ok = (name, cond, note = "") => {
  console.log(`${cond ? "OK " : "NG "} ${name}${note ? `  ${note}` : ""}`);
  if (!cond) fails++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const settle = () => sleep(15);
/** 端末の戻る */
const back = async () => {
  window.history.back();
  await settle();
};
const where = () => `履歴 ${idx + 1}/${entries.length}・段 [${B.backLayers().join(",")}]${left ? "・ページの外" : ""}`;

/** 島の部品の身代わり（React の effect と同じく、閉じたら手放す） */
function part(name) {
  const p = {open: false, pops: 0, release: null};
  p.hold = () => {
    p.open = true;
    p.release = B.holdBack(() => {
      p.pops++;
      p.open = false;
      /* 閉じた描画の effect の片づけ（戻るで閉じたあとの手放し） */
      p.release();
    }, name);
  };
  p.drop = () => {
    p.open = false;
    p.release?.();
  };
  return p;
}

/* 1 */
ok("1 全景では段を積まない", entries.length === 1 && B.backLayers().length === 0, where());
await back();
ok("1 全景で戻るとページを離れる", left, where());

/* 2 */
reset();
{
  const near = part("near");
  near.hold();
  await settle();
  ok("2 近景に入ると1段積む", idx === 1 && B.backLayers().join() === "near", where());
  await back();
  ok("2 戻るで全景へ（ページの外へ出ない）", !left && !near.open && near.pops === 1 && idx === 0, where());
  await back();
  ok("2 全景でもう一度戻るとページを離れる", left, where());
}

/* 3 */
reset();
{
  const near = part("near");
  const sheet = part("overlay");
  near.hold();
  await settle();
  sheet.hold();
  await settle();
  ok("3 近景で板を開くと2段", idx === 2 && B.backLayers().join() === "near,overlay", where());
  await back();
  ok("3 戻るで板だけ閉じる", !sheet.open && near.open && sheet.pops === 1 && near.pops === 0 && idx === 1, where());
  await back();
  ok("3 もう一度の戻るで全景へ", !near.open && near.pops === 1 && idx === 0 && !left, where());
  await back();
  ok("3 全景で戻るとページを離れる", left, where());
}

/* 4 */
reset();
{
  const near = part("near");
  const menu = part("overlay");
  const sheet = part("overlay");
  near.hold();
  await settle();
  menu.hold();
  await settle();
  /* 同じ描画でメニューが閉じて板が開く */
  menu.drop();
  sheet.hold();
  await settle();
  ok("4 メニューから板へ移っても積み直さない", idx === 2 && entries.length === 3 && B.backLayers().join() === "near,overlay", where());
  await back();
  ok("4 戻るで板だけ閉じる", !sheet.open && near.open && idx === 1, where());
  await back();
  ok("4 もう一度の戻るで全景へ", !near.open && idx === 0 && !left, where());
}

/* 5 */
reset();
{
  const near = part("near");
  const sheet = part("overlay");
  near.hold();
  await settle();
  sheet.hold();
  await settle();
  sheet.drop();
  await settle();
  ok("5 ×で板を閉じると、板の段を自分で戻す", idx === 1 && B.backLayers().join() === "near" && near.open && near.pops === 0, where());
  near.drop();
  await settle();
  ok("5 「島をながめる」で全景へ戻ると、近景の段を自分で戻す", idx === 0 && B.backLayers().length === 0 && !left, where());
  await back();
  ok("5 そのあとの戻るはページを離れる", left, where());
}

/* 6 */
reset();
{
  const menu = part("overlay");
  const near = part("near");
  menu.hold();
  await settle();
  /* 全景のメニューから近景へ: メニューを手放し、段を戻している途中で近景の段を持つ */
  menu.drop();
  await sleep(0);
  await sleep(0);
  near.hold();
  await settle();
  ok("6 戻る途中に持った段は、戻りきってから積む", idx === 1 && entries[idx].state.gameOverlay === 1 && B.backLayers().join() === "near", where());
  await back();
  ok("6 戻るで全景へ（ページの外へ出ない）", !near.open && near.pops === 1 && idx === 0 && !left, where());
}

/* 7 */
reset();
{
  const near = part("near");
  const sheet = part("overlay");
  near.hold();
  sheet.hold();
  await settle();
  ok("7 履歴の状態の字を消さない", entries.slice(1).every((e) => e.state.__NA === true && e.state.tree === "t"), JSON.stringify(entries.map((e) => e.state)));
  await back();
  await back();
}

/* 8 */
reset();
{
  const near = part("near");
  near.hold();
  await settle();
  await back();
  const before = idx;
  near.release();
  await settle();
  ok("8 戻るで閉じたあとの手放しは何もしない", idx === before && !left && B.backLayers().length === 0, where());
}

console.log(fails ? `\n${fails} 件 見つかった` : "\nぜんぶ通った");
process.exit(fails ? 1 : 0);
