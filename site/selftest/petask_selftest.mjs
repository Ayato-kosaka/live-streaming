/**
 * ペット屋の「迎える」の確かめ（`site/components/game/petAsk.ts` と `PetShopSheet.tsx`）。
 *
 *     node site/selftest/petask_selftest.mjs
 *
 * 0＝通った / 1＝見つかった
 *
 * ## なぜ要るか（2026-12-09・レビュー r6 requests 高）
 *
 * 「迎える」を1回押すと、確かめなしにその場で買えていた。確かめでは2回の押しで 2,500 と 10,000 の2匹が続けて
 * 買われた。迎えた子は手放せない（売る口が無い）ので、いちばん高い子（5万コイン）の押し間違いは戻せない。
 *
 * ## 何を見ているか
 *
 *  1. 「迎える」の1回目の押しでは、口へ何も送らない（確かめの板を開くだけ）
 *  2. 「はい」で初めて `pet.buy` を1通だけ組む。中身は板に載せた子
 *  3. 「はい」の連打（答えを待つあいだの2度目）では、2通目を組まない
 *  4. 確かめの板が開いているあいだ・送っているあいだは、どの「迎える」も押せない（別の子に差し替わらない）
 *  5. 「やめておく」で板が閉じ、何も送らない。送っている途中は閉じない
 *  6. 答えが来たら板が閉じ、次の子をまた選べる
 *  7. 画面（`PetShopSheet.tsx`）は `pet.buy` の字を持たず、「迎える」の押しは `pressAdopt` だけを呼ぶ。
 *     口へ送るのは「はい」（`confirmAdopt` の返した中身）だけ
 *
 * `petAsk.ts` は**その場で tsc に通して**動かす（`backstack_selftest.mjs` と同じ手）。
 *
 * ## わざと壊すと赤くなる
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み立てて、狙った確かめだけが落ちることを見る
 * （落ちなければ、その確かめは何も守っていない）。「1回の押しで買う」画面の写しも、7 で赤になることを見る。
 */

import {execFileSync} from "node:child_process";
import {mkdtempSync, readFileSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, join} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";
import { emitFiles } from "./tsout.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const ASK_TS = join(SITE, "components", "game", "petAsk.ts");
const SHEET_TSX = join(SITE, "components", "game", "PetShopSheet.tsx");

/**
 * `petAsk.ts` を組み立てて読み込む。
 * @param {[string, string] | null} patch 外す守り（字の置き換え）。null なら本物
 */
async function build(patch = null) {
  const dir = mkdtempSync(join(tmpdir(), "petask-"));
  let src = readFileSync(ASK_TS, "utf8");
  if (patch) {
    if (!src.includes(patch[0])) throw new Error(`外す字が無い: ${patch[0]}`);
    src = src.replace(patch[0], patch[1]);
  }
  writeFileSync(join(dir, "petAsk.ts"), src);
  /* 型の文句で止まるのは素の回だけ。対照は同じ写しを1か所壊しただけなので、書き出しだけをする（`tsout.mjs`） */
  if (patch) emitFiles([join(dir, "petAsk.ts")]);
  else execFileSync(TSC, ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--strict", "--skipLibCheck", "--outDir", dir, join(dir, "petAsk.ts")], {stdio: "inherit"});
  writeFileSync(join(dir, "package.json"), '{"type":"module"}');
  return import(pathToFileURL(join(dir, "petAsk.js")).href);
}

/**
 * 押す人の身代わり。画面と同じ順に関数を呼び、口へ送った中身を数える。
 * @param {any} A 組み立てた `petAsk`
 */
function shopper(A) {
  let s = A.PET_IDLE;
  const sent = [];
  return {
    get s() {
      return s;
    },
    sent,
    /** 「迎える」。押せない間は押さない（画面のボタンは disabled） */
    adopt(pet) {
      if (A.adoptLocked(s)) return false;
      s = A.pressAdopt(s, pet);
      return true;
    },
    /** 「迎える」を、止まっているのに押せてしまった場合（身代わりが守りを素通りする） */
    adoptForce(pet) {
      s = A.pressAdopt(s, pet);
    },
    yes() {
      const {next, body} = A.confirmAdopt(s);
      s = next;
      if (body) sent.push(body);
    },
    no() {
      s = A.cancelAdopt(s);
    },
    answered() {
      s = A.settleAdopt();
    },
  };
}

/**
 * 画面の字を読む確かめ（7）。
 * @param {string} tsx `PetShopSheet.tsx` の字
 * @return {string[]} 落ちた確かめ
 */
function sheetChecks(tsx) {
  const out = [];
  if (tsx.includes('"pet.buy"') || tsx.includes("'pet.buy'")) out.push("7a 画面は pet.buy の字を持たない");
  /* 「迎える」の字を包むボタンの onClick を切り出す */
  const at = tsx.indexOf("<span>迎える</span>");
  const open = at < 0 ? -1 : tsx.lastIndexOf("<Go", at);
  const tag = open < 0 ? "" : tsx.slice(open, at);
  if (!tag.includes("pressAdopt") || tag.includes(".act(")) out.push("7b 「迎える」の押しは pressAdopt だけを呼ぶ");
  const acts = tsx.match(/\.act\(/g) ?? [];
  if (acts.length !== 1 || !/confirmAdopt\([^)]*\)[\s\S]{0,200}if \(!body\) return;[\s\S]{0,200}\.act\(body\)/.test(tsx)) {
    out.push("7c 口へ送るのは「はい」の confirmAdopt の中身だけ");
  }
  return out;
}

/**
 * 確かめを全部回して、落ちた名前を返す。
 * @param {any} A 組み立てた `petAsk`
 * @param {string} tsx 画面の字
 * @param {boolean} loud 1行ずつ出すか
 */
function run(A, tsx, loud) {
  const fails = [];
  const check = (name, ok, detail = "") => {
    if (!ok) fails.push(name);
    if (loud) console.log(`  ${ok ? "ok" : "NG"}   ${name}${detail ? ` — ${detail}` : ""}`);
  };

  /* 1 */
  {
    const u = shopper(A);
    u.adopt("cat-a");
    check("1a 1回目の押しでは何も送らない", u.sent.length === 0, `送った ${u.sent.length}`);
    check("1b 押すと確かめの板が開く", u.s.asking === "cat-a");
  }
  /* 2 */
  {
    const u = shopper(A);
    u.adopt("cat-b");
    u.yes();
    check("2a 「はい」で1通だけ送る", u.sent.length === 1, `送った ${u.sent.length}`);
    check("2b 送るのは pet.buy・板に載せた子", u.sent[0]?.type === "pet.buy" && u.sent[0]?.pet === "cat-b", JSON.stringify(u.sent[0] ?? null));
  }
  /* 3 */
  {
    const u = shopper(A);
    u.adopt("cat-c");
    u.yes();
    u.yes();
    u.yes();
    check("3 「はい」の連打で2通目を送らない", u.sent.length === 1, `送った ${u.sent.length}`);
  }
  /* 4 */
  {
    const u = shopper(A);
    u.adopt("cat-a");
    check("4a 確かめのあいだは「迎える」が止まる", A.adoptLocked(u.s) === true);
    u.adoptForce("cat-d");
    check("4b 確かめのあいだに別の子へ差し替わらない", u.s.asking === "cat-a", `いま ${u.s.asking}`);
    u.yes();
    check("4c 送っているあいだも「迎える」が止まる", A.adoptLocked(u.s) === true);
    check("4d 何も開いていなければ「迎える」は押せる", A.adoptLocked(A.PET_IDLE) === false);
  }
  /* 5 */
  {
    const u = shopper(A);
    u.adopt("cat-a");
    u.no();
    check("5a 「やめておく」で板が閉じる", u.s.asking === null && !A.adoptLocked(u.s));
    u.yes();
    check("5b 閉じたあとの「はい」は何も送らない", u.sent.length === 0, `送った ${u.sent.length}`);
    const v = shopper(A);
    v.adopt("cat-a");
    v.yes();
    v.no();
    check("5c 送っている途中は閉じない", v.s.sending === true && v.s.asking === "cat-a");
  }
  /* 6 */
  {
    const u = shopper(A);
    u.adopt("cat-a");
    u.yes();
    u.answered();
    check("6a 答えが来たら板が閉じる", u.s.asking === null && !A.adoptLocked(u.s));
    u.adopt("cat-b");
    check("6b 次の子をまた選べる（押しただけでは送らない）", u.s.asking === "cat-b" && u.sent.length === 1);
  }
  /* 7 */
  for (const f of sheetChecks(tsx)) check(f, false);
  if (loud && !sheetChecks(tsx).length) console.log("  ok   7 画面は「迎える」で pressAdopt だけ・口へは「はい」の中身だけ");
  return fails;
}

const SHEET = readFileSync(SHEET_TSX, "utf8");
let bad = 0;

console.log("# ペット屋の「迎える」の確かめ（本物）");
bad += run(await build(), SHEET, true).length;

/* 守りを1つずつ外した写し。[何を外す, [元の字, 置き換え] | null, 画面の写し | null, 落ちるはずの確かめ] */
const ONE_TAP_SHEET = SHEET.replace(
  /onClick=\{\(\) => put\(pressAdopt\(askRef\.current, pet\.id\)\)\}/,
  'onClick={async () => { const r = await p.act({ type: "pet.buy", pet: pet.id }); if (r.ok) p.say("家族になったよ"); }}',
);
const CONTROLS = [
  ["1回の押しで買う画面（確かめ前の形）", null, ONE_TAP_SHEET, "7a 画面は pet.buy の字を持たない"],
  ["連打の止め", ["if (s.asking === null || s.sending) return { next: s, body: null };", "if (s.asking === null) return { next: s, body: null };"], null, "3 「はい」の連打で2通目を送らない"],
  ["確かめのあいだの止め", ["export const adoptLocked = (s: PetAsk): boolean => s.asking !== null || s.sending;", "export const adoptLocked = (s: PetAsk): boolean => s.sending;"], null, "4a 確かめのあいだは「迎える」が止まる"],
  ["差し替えの止め", ["  if (adoptLocked(s)) return s;\n  return { asking: pet, sending: false };", "  return { asking: pet, sending: false };"], null, "4b 確かめのあいだに別の子へ差し替わらない"],
  ["送っている途中は閉じない", ["return s.sending ? s : PET_IDLE;", "return PET_IDLE;"], null, "5c 送っている途中は閉じない"],
];

console.log("\n# 対照（守りを1つ外すと、その確かめが落ちるか）");
if (ONE_TAP_SHEET === SHEET) {
  console.log("  NG   画面の写しを作れない（「迎える」の onClick の形が変わった。対照の置き換えを直す）");
  bad += 1;
}
for (const [what, patch, sheet, want] of CONTROLS) {
  let got;
  try {
    got = run(await build(patch), sheet ?? SHEET, false);
  } catch (e) {
    console.log(`  NG   ${what} — ${String(e)}`);
    bad += 1;
    continue;
  }
  const good = got.includes(want);
  if (!good) bad += 1;
  console.log(`  ${good ? "ok" : "NG"}   外す: ${what} → 落ちた: ${got.join(" / ") || "なし"}`);
}

console.log(bad ? `\nNG: 落ちた ${bad}` : "\nok: 落ちた 0");
process.exit(bad ? 1 : 0);
