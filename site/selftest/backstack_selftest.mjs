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
 *  9. 歩く画面の扉 → ページ → 端末の戻る で、扉の段に帰り、扉の id が読める（表紙に戻されない）。
 *     戻った先で近景の段を持ち直しても積み増さず、もう一度の戻るで全景、その次でページを離れる。
 *     扉を通らずに開いた近景や全景では、扉の id を返さない
 * 12. 扉から出たあと、ページの「島にもどる」（同じ道を新しく開く）でも、扉の id が読める（`doorHome`。1回だけ）。道を打って
 *     開いた・読み直した・ほかの面・古い控えでは返さない（表紙から）
 * 11. 紹介の面の「あやと島へ」（`/?walk=1`）を直に開いて `?walk=1` を外しても（`replaceUrl`）、Next.js の印（`__NA`）が
 *     履歴に残る。Next.js がまだ履歴の口を包んでいない1回目の描画でも、包んだあとでも。そのあと板を「×」で閉じても、
 *     端末の戻るで全景へ戻っても、ページを読み直さない（2026-12-14。印が落ちて、× で表紙へ戻されていた）。
 *     **対照**: 印を戻す行を抜いた写しでは、包む前の描画で読み直す（落ちなければ確かめが効いていない）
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

/* 対照の写し（11）: `replaceUrl` の、消えた印を戻す行を抜く */
const KEEP_NA = "if (was.__NA !== undefined && now.__NA === undefined) window.history.replaceState({ ...now, __NA: was.__NA }, \"\");";
const src0 = readFileSync(join(SITE, "components", "game", "backStack.ts"), "utf8");
const dirBroken = mkdtempSync(join(tmpdir(), "backstack-broken-"));
writeFileSync(join(dirBroken, "backStack.ts"), src0.replace(KEEP_NA, ""));
execFileSync(TSC, ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dirBroken, join(dirBroken, "backStack.ts")], {stdio: "inherit"});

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
    pushState(s, _u, url) {
      entries.splice(idx + 1);
      entries.push({state: s});
      idx++;
      if (url) moveTo(url);
    },
    replaceState(s, _u, url) {
      entries[idx] = {...entries[idx], state: s};
      if (url) moveTo(url);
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
  location: {pathname: "/", search: ""},
  sessionStorage: (() => {
    const m = new Map();
    return {getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k)};
  })(),
};

/** 道を書き換えたとき、場所も替える（`replaceUrl` の確かめ。11） */
function moveTo(url) {
  const u = new URL(url, "http://x");
  window.location.pathname = u.pathname;
  window.location.search = u.search;
}

const B = await import(pathToFileURL(join(dir, "backStack.js")).href);
const BROKEN = await import(pathToFileURL(join(dirBroken, "backStack.js")).href);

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
const part = (name) => partOf(B, name);
function partOf(M, name) {
  const p = {open: false, pops: 0, release: null};
  p.hold = () => {
    p.open = true;
    p.release = M.holdBack(() => {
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

/* 9 */
reset();
{
  ok("9 全景では扉の id を返さない", B.doorBack() === null, where());
  let near = part("near");
  near.hold();
  await settle();
  ok("9 扉を通らずに開いた近景では扉の id を返さない", B.doorBack() === null, where());
  /* 扉を押す: 扉の id を書いてから、ページへ移る（Next.js の push。島の部品は外れて、段を手放す） */
  B.markDoor("town:residents");
  window.location.pathname = "/residents";
  window.history.pushState({...BASE, tree: "page"}, "");
  near.drop();
  await settle();
  ok("9 ページへ移っても、自分で戻さない（ページに居続ける）", idx === 2 && !left && B.backLayers().length === 0, where());
  /* 端末の戻る: 扉の段へ帰る。島の枠が作り直され、扉の id を読む */
  await back();
  window.location.pathname = "/";
  ok("9 戻るで扉の段（近景）に帰る（表紙＝全景の段ではない）", idx === 1 && entries[idx].state.gameOverlay === 1 && !left, where());
  ok("9 扉の id が読める", B.doorBack() === "town:residents", String(B.doorBack()));
  ok("9 履歴の状態の字（Next.js の木）を消していない", entries[1].state.__NA === true && entries[1].state.tree === "t", JSON.stringify(entries[1].state));
  /* 歩く画面を起こし直す: 近景の段を持ち直す。もう履歴は近景の段に居るので、積み増さない */
  near = part("near");
  near.hold();
  await settle();
  ok("9 起こし直しても積み増さない", idx === 1 && entries.length === 3 && B.backLayers().join() === "near", where());
  await back();
  ok("9 もう一度の戻るで全景へ（ページの外へ出ない）", !near.open && near.pops === 1 && idx === 0 && !left, where());
  ok("9 全景に戻ったら扉の id を返さない", B.doorBack() === null, where());
  await back();
  ok("9 全景で戻るとページを離れる", left, where());
}

/* 10 */
reset();
{
  const near = part("near");
  near.hold();
  await settle();
  B.markDoor("town:dishes");
  /* 履歴の状態が失われた端末（ページを読み直したなど）でも、同じ道・同じ深さなら sessionStorage の控えで戻す。控えは1回だけ */
  entries[idx] = {state: {...BASE, gameOverlay: 1}};
  ok("10 履歴の状態が失われても、控えで扉の id が読める", B.doorBack() === "town:dishes", where());
  ok("10 控えは1回だけ使う", B.doorBack() === null, where());
  near.drop();
  await settle();
}

/* 12 */
reset();
{
  const near = part("near");
  const leave = async (page) => {
    near.hold();
    await settle();
    B.markDoor("town:goods");
    window.location.pathname = page;
    window.history.pushState({...BASE, tree: "page"}, "");
    near.drop();
    await settle();
  };
  await leave("/goods");
  window.location.pathname = "/";
  window.history.pushState({...BASE, tree: "home"}, "");
  ok("12 端末の戻るではないので、履歴の段からは読めない", B.doorBack() === null, where());
  ok("12 「島にもどる」でも、扉の id が読める", B.doorHome() === "town:goods", where());
  ok("12 1回だけ", B.doorHome() === null, where());
  reset();
  await leave("/goods");
  ok("12 ほかの面では返さない", B.doorHome() === null, where());
  reset();
  /* ページを読み直して開いた（この1枚からは扉を通っていない）。サイトの中のリンクからなら返し、打って開いたのなら返さない */
  for (const [name, referrer, type, want] of [["サイトの中のリンク", "http://x/goods", "navigate", "town:goods"], ["道を打った", "", "navigate", null], ["読み直した", "http://x/goods", "reload", null], ["よそのサイト", "http://y/", "navigate", null]]) {
    window.sessionStorage.setItem("gameDoor", JSON.stringify({path: "/", depth: 1, spot: "town:goods", t: Date.now()}));
    window.location.pathname = "/";
    window.location.origin = "http://x";
    window.document = {referrer};
    window.performance = {getEntriesByType: () => [{type}]};
    ok(`12 ${name} → ${want}`, B.doorHome() === want, where());
  }
  window.sessionStorage.setItem("gameDoor", JSON.stringify({path: "/", depth: 1, spot: "town:goods", t: Date.now() - 3 * 3600_000}));
  window.document = {referrer: "http://x/goods"};
  ok("12 2時間より前の控えは使わない", B.doorHome() === null, where());
  reset();
}

/* 11 */
/**
 * `/?walk=1` を直に開いて歩く画面へ降り、板を開いて「×」で閉じ、端末の戻るで全景へ戻る。
 * Next.js の身代わり: 戻るで着いた段に印（`__NA`）が無ければ、ページを読み直す（`app-router.js` の popstate）。
 * `wrapped` は Next.js が履歴の口を包んだあと（印の無い状態を渡されると、印と木を写して、自分の道も書き換える）
 */
async function walkIn(M, wrapped) {
  reset();
  window.location.pathname = "/";
  window.location.search = "?walk=1&v4mock=1";
  let reload = 0;
  let nextUrl = null;
  const next = () => {
    if (!entries[idx].state?.__NA) reload++;
  };
  listeners.push(next);
  const raw = {push: window.history.pushState, replace: window.history.replaceState};
  if (wrapped) {
    const copy = (d) => {
      const cur = entries[idx].state ?? {};
      return {...d, ...(cur.__NA ? {__NA: cur.__NA} : {}), ...(cur.tree ? {tree: cur.tree} : {})};
    };
    window.history.pushState = function (d, u, url) {
      if (d?.__NA) return raw.push.call(this, d, u, url);
      if (url) nextUrl = url;
      return raw.push.call(this, copy(d), u, url);
    };
    window.history.replaceState = function (d, u, url) {
      if (d?.__NA) return raw.replace.call(this, d, u, url);
      if (url) nextUrl = url;
      return raw.replace.call(this, copy(d), u, url);
    };
  }
  try {
    M.replaceUrl("/?v4mock=1");
    const url = window.location.search;
    const near = partOf(M, "near");
    const sheet = partOf(M, "overlay");
    near.hold();
    await settle();
    sheet.hold();
    await settle();
    sheet.drop();
    await settle();
    const afterX = reload;
    const nearAfterX = near.open && idx === 1;
    await back();
    return {afterX, reload, url, nearAfterX, nextUrl, back: !near.open && idx === 0 && !left, tree: entries.every((e) => e.state?.tree === "t")};
  } finally {
    listeners.splice(listeners.indexOf(next), 1);
    window.history.pushState = raw.push;
    window.history.replaceState = raw.replace;
    window.location.search = "";
  }
}
{
  const a = await walkIn(B, false);
  ok("11 直に開いた1回目の描画: ?walk=1 を外す", a.url === "?v4mock=1", a.url);
  ok("11 直に開いた1回目の描画: 板を × で閉じても読み直さず、近景に居る", a.afterX === 0 && a.nearAfterX, JSON.stringify(a));
  ok("11 直に開いた1回目の描画: 戻るで全景へ。読み直さない・木を消さない", a.reload === 0 && a.back && a.tree, JSON.stringify(a));
  const w = await walkIn(B, true);
  ok("11 包んだあと: Next.js に印の無い状態で渡し、Next.js の道も書き換えさせる", w.nextUrl === "/?v4mock=1" && w.url === "?v4mock=1", JSON.stringify(w));
  ok("11 包んだあと: × でも戻るでも読み直さない", w.reload === 0 && w.nearAfterX && w.back, JSON.stringify(w));
  /* 対照（最後に回す。写しの段の持ち手は、ほかの確かめに混ぜない） */
  const c = await walkIn(BROKEN, false);
  const caught = c.afterX > 0 || c.reload > 0;
  ok("11 [対照] 印を戻す行を抜いた写しでは、× で読み直す（表紙へ戻される）", caught, JSON.stringify(c));
}

console.log(fails ? `\n${fails} 件 見つかった` : "\nぜんぶ通った");
process.exit(fails ? 1 : 0);
