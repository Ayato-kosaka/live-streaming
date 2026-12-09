/**
 * 島のゲーム機能の作り直し（0053）の**契約の確かめ**。4つの包み（A〜D）が別々の枝で作業しても、
 * 包みのあいだの口がつながったままか・いまの島が壊れていないかを、表1枚で見る。
 *
 *   SPORT=3202 node tools/sprites/gamecheck-contract.mjs          # 書き出しを配ってから
 *   node tools/sprites/gamecheck-contract.mjs --boot               # FAR_BOOT だけ（配らなくてよい）
 *
 * 書き出し（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1` で配ってから回す。
 * 開発サーバーは使わない。長いログは出さない（落ちた行だけ1行ずつ）。
 *
 * ## 見るもの
 *
 * 1. **FAR_BOOT が閉じているか**（interaction.md 7.7）。`farLayout.ts` の `farLayout` の本体を取り出し、
 *    `new Function` で外の名前の無い所で起こしても、圧縮（terser。名前を替える）したあとも、同じ答えを返すか
 * 2. **いまの島が動くか・契約の口が答えるか**（モックサーバー `?gamemock=1`）。描き手が起きる・
 *    `__gameScene.where()` が段と倍率を返す・歩ける・`__gameScene.mode()` で枠の `data-view` が合う・
 *    入口のリンクが9つ・`.gm-watch` と `.gm-slot` が在る・ページの例外が0
 *
 * 通れば終了コード 0。落ちた行があれば 1。
 */

import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { repoRoot } from "./route.mjs";

const ROOT = repoRoot();
const req = createRequire(join(ROOT, "site", "package.json"));
const ts = req("typescript");
const terser = req("next/dist/compiled/terser");
const SPORT = process.env.SPORT || "3202";
const BASE = `http://127.0.0.1:${SPORT}`;
const bootOnly = process.argv.includes("--boot");
let bad = 0;

/* ------------------------------------------------------------ 1. FAR_BOOT */

/** `farLayout.ts` から `farLayout` の関数だけを JS の字にして取り出す（import も型も持たない） */
function farLayoutText() {
  const file = join(ROOT, "site", "components", "game", "farLayout.ts");
  const src = readFileSync(file, "utf8");
  const sf = ts.createSourceFile(file, src, ts.ScriptTarget.ES2022, true);
  const fn = sf.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === "farLayout");
  if (!fn) throw new Error("farLayout.ts に farLayout が無い");
  const one = src.slice(fn.getStart(sf), fn.end).replace(/^export\s+/, "");
  return ts.transpileModule(one, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText;
}

/** layout.ts の定数と同じ形の k（数そのものは答えの比べ合いにしか使わない） */
const K = {
  PHONE_MAX: 640,
  FAR_MIN: 0.4,
  FAR_MARGIN: 1.08,
  FAR_WEST_LEAN: 70,
  FAR_EDGE: 16,
  SIGN_PX_FAR: { phone: 14, wide: 15, floor: 13 },
  PLATE_H: { phone: 26, wide: 28 },
  FAR_PLATE: { minW: 48, pad: 16, tapH: 48, gap: 4, hudGap: 2, edge: 8, artGap: 2, lift: 4, maxLead: 108, leadLine: 24, placePx: 13, placeH: 24 },
  FAR_NUDGE: { step: 2, max: 398 },
};
const INP = {
  k: K,
  box: [245, 127, 2535, 1630],
  lean: 70,
  houses: [
    { id: "map", label: "歩いた国", x: 1317, y: 814, h: 165, art: [1239, 649, 1395, 814], anchor: "roof" },
    { id: "board", label: "やってほしいこと", x: 1693, y: 1234, h: 95, art: [1641, 1139, 1745, 1234], anchor: "below" },
  ],
  others: [{ id: "kitchen", kind: "play", label: "かまどの広場", art: [418, 990, 862, 1230] }],
};
const FRAMES = [
  [390, 726],
  [375, 520],
  [1280, 688],
  [1920, 840],
];

async function checkBoot() {
  const text = farLayoutText();
  /* 外の名前の無い所で起こす（`FAR_BOOT` が `<script>` の中でするのと同じ） */
  const plain = new Function(`return (${text.replace(/;\s*$/, "")})`)();
  const min = await terser.minify(`globalThis.__f = ${text.replace(/;\s*$/, "")};`, { compress: { passes: 2 }, mangle: { toplevel: true } });
  const minText = min.code.replace(/^globalThis\.__f\s*=\s*/, "").replace(/;\s*$/, "");
  const squeezed = new Function(`return (${minText})`)();
  const rows = [];
  for (const [W, H] of FRAMES) {
    let a;
    let b;
    let err = "";
    try {
      a = JSON.stringify(plain(INP, W, H));
      b = JSON.stringify(squeezed(INP, W, H));
    } catch (e) {
      err = String(e).slice(0, 80);
    }
    const ok = !err && a === b;
    if (!ok) bad++;
    rows.push({ 確かめ: "FAR_BOOT", 枠: `${W}x${H}`, 結果: ok ? "通る" : "落ちる", 字数: text.length, 圧縮後: minText.length, メモ: err });
  }
  return rows;
}

/* ------------------------------------------------------------ 2. いまの島と契約の口 */

async function checkLive() {
  const browser = await chromium.launch({
    executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
    args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const rows = [];
  for (const [path, W, H] of [
    ["/", 390, 844],
    ["/", 1280, 800],
    ["/island/balkans.html", 390, 844],
  ]) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    const errs = [];
    page.on("pageerror", (e) => errs.push(String(e).slice(0, 100)));
    await page.goto(`${BASE}${path}?gamemock=1`, { waitUntil: "load" });
    await page.click(".gi-surface", { position: { x: W / 2, y: 200 } }).catch(() => {});
    const live = await page
      .waitForFunction(() => !!document.querySelector(".gi-frame[data-live]") && !!window.__gameScene?.where(), null, { timeout: 30000 })
      .then(
        () => true,
        () => false,
      );
    const r = live
      ? await page.evaluate(async () => {
          const g = window.__gameScene;
          const frame = document.querySelector(".gi-frame");
          const w0 = g.where();
          g.walkTo("market", false);
          await new Promise((res) => setTimeout(res, 1500));
          const w1 = g.where();
          g.mode("near");
          await new Promise((res) => setTimeout(res, 100));
          const near = frame.getAttribute("data-view");
          g.mode("far");
          await new Promise((res) => setTimeout(res, 100));
          return {
            mode0: w0.mode,
            s: Math.round(w0.s * 1000) / 1000,
            moved: Math.round(Math.hypot(w1.x - w0.x, w1.y - w0.y)),
            sync: `${near}/${frame.getAttribute("data-view")}`,
            menu: !!document.querySelector(".gm .gm-watch[aria-expanded]") && !!document.querySelector(".gm .gm-slot"),
            doors: document.querySelectorAll(".gi-door").length,
            far: g.far() === null ? "null" : "あり",
          };
        })
      : {};
    const ok = live && r.mode0 === "far" && r.s > 0 && r.moved > 50 && r.sync === "near/far" && r.menu && r.doors === 9 && errs.length === 0;
    if (!ok) bad++;
    rows.push({
      確かめ: "いまの島",
      枠: `${path} ${W}x${H}`,
      結果: ok ? "通る" : "落ちる",
      起きた: live,
      段: r.mode0 ?? "-",
      倍率: r.s ?? "-",
      歩いた: r.moved ?? "-",
      段の合わせ: r.sync ?? "-",
      時計: r.menu ?? "-",
      入口: r.doors ?? "-",
      引きの解: r.far ?? "-",
      例外: errs.length,
      メモ: errs[0] ?? "",
    });
    await page.close();
  }
  await browser.close();
  return rows;
}

const rows = await checkBoot();
console.table(rows);
if (!bootOnly) console.table(await checkLive());
process.exit(bad ? 1 : 0);
