/**
 * 島のゲーム機能の作り直し（0053）の**包み C（画面の HTML 層: 全景の札・HUD・最初の1枚）の受け入れ**を、表1枚で確かめる
 * （interaction.md 7.3）。
 *
 *   node tools/sprites/gamecheck-C.mjs --pure                              # 配らなくてよいものだけ（1〜2）
 *   SPORT=4251 DIST=site/.next-3251 node tools/sprites/gamecheck-C.mjs      # ビルドを配ってから（1〜8）
 *
 * ビルド（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1 --directory site/.next-<ポート>`
 * で配ってから回す。開発サーバーは使わない。長いログは出さない（行ごとに1行の表）。
 *
 * ## 見るもの（行の名前は表の「確かめ」）
 *
 * 1. **解の表**: `farLayout` を 10 枠で回し、`layout.json` の camera.far.frames と s・(cx, cy) が ±0.5 単位、
 *    札が ±1px、`forced` が 0 本か。入力は `layout.json` の数（島の定義が新しい並びになるまで、検査に直に使う。7.3 の依存）
 * 2. **FAR_BOOT**: `farLayout` を外の名前の無い所（`new Function`）で起こしても、圧縮（terser）しても、
 *    ビルドした `/index.html` の `<script>`（本番の圧縮のあと）を外の名前の無い箱（`vm`）で走らせても、同じ答えか
 * 3. **入口のリンク**: ビルドした `/index.html` に `<a class="gi-door" href>` が9つ、字つきで在るか（curl ではなくファイルを読む）
 * 4. **JS を切った最初の画**（390×844・1280×800）: 札9つが見え、ページ自身の解（`farLayout(farIn(島の定義))`）と ±2px、
 *    札どうし 4px・HUD と 2px・ふち 8px。あわせて `layout.json` の signRects との差も出す（島の定義が新しい並びになれば 0 に寄る）
 * 5. **HUD の箱**: 10 枠で、1.6 の表と DOM の実測が ±2px か
 * 6. **G-80**: 全景の島の上を指で縦に払うと scrollY が 100 以上動くか。近景（モックサーバーで降りる）は全画面でページが止まり、
 *    ジョイスティックの外を払っても scrollY が動かないか（決定の記録 0059）
 * 7. **近景**: ロゴが opacity 0 で h1 が残るか。Tab の順が 1.8 のとおりか（全景・近景）
 * 8. **最初の 3 秒の layout-shift**（390×844・1280×800）の合計が 0 か
 *
 * 最初の1枚の重さ（`firstload.mjs`）と、焼いた1枚 → canvas の入れ替えのずれ（描き手の全景のカメラが入ってから）はここでは見ない。
 * 通れば終了コード 0。落ちた行があれば 1。
 */

import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { chromium } from "playwright-core";
import { repoRoot } from "./route.mjs";

const ROOT = repoRoot();
const req = createRequire(join(ROOT, "site", "package.json"));
const ts = req("typescript");
const terser = req("next/dist/compiled/terser");
const SPORT = process.env.SPORT || "4251";
const BASE = `http://127.0.0.1:${SPORT}`;
const DIST = join(ROOT, process.env.DIST || "site/.next-3251");
const pureOnly = process.argv.includes("--pure");
const rows = [];
let bad = 0;
const row = (確かめ, 枠, ok, 値, メモ = "") => {
  if (ok === false) bad++;
  rows.push({ 確かめ, 枠, 結果: ok === null ? "見ない" : ok ? "通る" : "落ちる", 値, メモ });
};
const r1 = (v) => Math.round(v * 10) / 10;

/* ------------------------------------------------------------ 関数と定数を、元の字から取り出す */

const FAR_FILE = join(ROOT, "site", "components", "game", "farLayout.ts");
const LAYOUT_FILE = join(ROOT, "site", "components", "game", "layout.ts");
const toJs = (text) =>
  ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText.replace(/;\s*$/, "").trim();
/** `farLayout.ts` から関数1つを、import も型も持たない JS の字にして取り出す */
function fnText(name) {
  const src = readFileSync(FAR_FILE, "utf8");
  const sf = ts.createSourceFile(FAR_FILE, src, ts.ScriptTarget.ES2022, true);
  const fn = sf.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === name);
  if (!fn) throw new Error(`farLayout.ts に ${name} が無い`);
  return toJs(src.slice(fn.getStart(sf), fn.end).replace(/^export\s+/, ""));
}
/** `layout.ts` の定数（数と、数だけの入れ物）を読む。`farIn()` が `FarIn.k` に詰めるのと同じもの */
function farK() {
  const src = readFileSync(LAYOUT_FILE, "utf8");
  const sf = ts.createSourceFile(LAYOUT_FILE, src, ts.ScriptTarget.ES2022, true);
  const want = ["PHONE_MAX", "FAR_MIN", "FAR_MARGIN", "FAR_WEST_LEAN", "FAR_EDGE", "SIGN_PX_FAR", "PLATE_H", "FAR_PLATE", "FAR_NUDGE"];
  const k = {};
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue;
    for (const d of st.declarationList.declarations) {
      const n = d.name.getText(sf);
      if (want.includes(n) && d.initializer) k[n] = new Function(`return (${toJs(`(${d.initializer.getText(sf)})`)})`)();
    }
  }
  for (const n of want) if (k[n] === undefined) throw new Error(`layout.ts に ${n} が無い`);
  return k;
}
const plain = (name) => new Function(`return (${fnText(name)})`)();
const F = plain("farLayout");
const K = farK();
const table = (W, H) => F({ k: K, box: [0, 0, 1, 1], lean: 0, houses: [], others: [] }, W, H).hud;

/* ------------------------------------------------------------ layout.json の数（2026-12-08 の版。検査に直に使う） */

const L = {"box":[245,127,2535,1630],"houses":[["about","あやとのこと",1320,1182,135,140,"roof"],["streams","配信",1147,823,175,80,"roof"],["legends","伝説の企画",1730,1109,148,124,"roof"],["map","歩いた国",1317,814,165,156,"roof"],["apps","アプリ",1723,867,120,132,"roof"],["kitchen","作った料理",1550,816,150,146,"roof"],["friends","住んでる人",1130,1066,158,100,"below"],["goods","あやとグッズ",1530,1234,105,118,"roof"],["board","やってほしいこと",1693,1234,95,104,"below"]],"kitchen":[640,1110],"stalls":[[750,818],[810,818],[870,818]],"stallW":50,"recipe":[560,830,116,132],"errand":[330,1100,122,[330,1290]],"plots":[["stone-bridge",1010,910,140,55],["hill-fortress",690,660,220,160],["white-stairs",1240,560,160,110],["mineral-baths",1690,555,190,150],["light-bookstore",1945,885,140,165],["ferris-wheel",1965,1450,150,205],["column-theatre",1140,1420,220,200]],"reserved":[["R01",745,1322,96,150],["R02",1000,720,110,60],["R03",600,1372,110,190],["R04",415,1250,100,140],["R05",420,830,110,150],["R06",915,466,110,140],["R07",1440,548,120,120],["R08",2180,655,140,160],["R09",1990,560,140,140],["R10",2140,900,130,170],["R11",1330,1410,120,150],["R12",2130,1400,130,140],["R13",2420,985,100,190],["R14",1545,1400,110,120],["R15",2260,1200,110,150]],"bridges":[["north-footbridge",1055,538,[[1013,538],[1097,538]],40],["town-bridge",971,1200,[[896,1200],[1046,1200]],62]],"tree":[1430,928,92,200]};
/** camera.far.frames: [W, H, s, cx, cy, よけ px, 札の矩形（R-20 の順: about streams legends map apps kitchen friends goods board）] */
const FRAMES = [[390,726,0.4,1386.5,881.0,[0,0],[[118.4,399.4,218.4,425.4],[75.2,239.8,123.2,265.8],[289.4,365.0,375.4,391.0],[131.2,240.2,203.2,266.2],[300.6,279.4,358.6,305.4],[217.4,247.0,303.4,273.0],[49.4,441.0,135.4,467.0],[202.4,432.2,302.4,458.2],[253.6,508.2,381.6,534.2]]],[390,571,0.4,1386.5,951.0,[0,0],[[118.4,293.9,218.4,319.9],[75.2,134.3,123.2,160.3],[289.4,259.5,375.4,285.5],[131.2,134.7,203.2,160.7],[300.6,173.9,358.6,199.9],[217.4,141.5,303.4,167.5],[49.4,335.5,135.4,361.5],[202.4,326.7,302.4,352.7],[253.6,402.7,381.6,428.7]]],[360,620,0.4,1424.0,951.0,[0,0],[[88.4,318.4,188.4,344.4],[45.2,158.8,93.2,184.8],[259.4,284.0,345.4,310.0],[101.2,159.2,173.2,185.2],[270.6,198.4,328.6,224.4],[187.4,166.0,273.4,192.0],[19.4,360.0,105.4,386.0],[172.4,351.2,272.4,377.2],[223.6,427.2,351.6,453.2]]],[375,520,0.4,1405.2,993.5,[0,-2],[[103.4,251.4,203.4,277.4],[60.2,91.8,108.2,117.8],[274.4,217.0,360.4,243.0],[116.2,92.2,188.2,118.2],[285.6,131.4,343.6,157.4],[202.4,99.0,288.4,125.0],[34.4,293.0,120.4,319.0],[187.4,284.2,287.4,310.2],[238.6,360.2,366.6,386.2]]],[1280,688,0.4239,1084.4,878.8,[44,0],[[686.9,383.3,792.9,411.3],[642.5,214.2,690.5,242.2],[868.2,346.8,959.2,374.8],[700.6,214.6,776.6,242.6],[880.2,256.1,941.2,284.1],[791.9,221.8,882.9,249.8],[613.8,427.4,704.8,455.4],[775.9,418.1,881.9,446.1],[830.0,498.6,966.0,526.6]]],[1024,560,0.4,1295.0,943.5,[0,0],[[469.0,289.4,575.0,317.4],[428.8,129.8,476.8,157.8],[640.5,255.0,731.5,283.0],[482.8,130.2,558.8,158.2],[652.7,169.4,713.7,197.4],[568.5,137.0,659.5,165.0],[400.5,333.0,491.5,361.0],[553.0,322.2,659.0,350.2],[603.2,400.2,739.2,428.2]]],[1440,774,0.4769,1251.1,870.4,[0,4],[[699.9,439.2,805.9,467.2],[646.4,248.9,694.4,276.9],[902.9,398.2,993.9,426.2],[713.4,249.4,789.4,277.4],[914.5,296.2,975.5,324.2],[817.0,257.5,908.0,285.5],[616.7,484.3,707.7,512.3],[800.0,478.3,906.0,506.3],[862.7,564.4,998.7,592.4]]],[1920,840,0.5175,1389.8,878.8,[0,0],[[870.9,475.0,976.9,503.0],[810.4,268.6,858.4,296.6],[1090.6,430.5,1181.6,458.5],[884.3,269.1,960.3,297.1],[1101.9,319.8,1162.9,347.8],[997.4,277.9,1088.4,305.9],[780.1,520.9,871.1,548.9],[979.6,517.5,1085.6,545.5],[1048.9,607.8,1184.9,635.8]]],[820,820,0.4,1269.5,608.8,[0,108],[[377.2,553.3,483.2,581.3],[337.0,393.7,385.0,421.7],[548.7,518.9,639.7,546.9],[391.0,394.1,467.0,422.1],[560.9,433.3,621.9,461.3],[476.7,400.9,567.7,428.9],[308.7,596.9,399.7,624.9],[461.2,586.1,567.2,614.1],[511.4,664.1,647.4,692.1]]],[1180,705,0.4344,1144.4,809.7,[30,30],[[613.3,423.6,719.3,451.6],[567.1,250.3,615.1,278.3],[798.9,386.2,889.9,414.2],[627.0,250.7,703.0,278.7],[810.8,293.3,871.8,321.3],[720.7,258.1,811.7,286.1],[538.2,467.8,629.2,495.8],[704.5,459.2,810.5,487.2],[760.3,540.8,896.3,568.8]]]];
/** 枠ごとの画面の大きさ（島の枠の縦は 86svh／82svh／86svh の clamp。interaction.md 7.6 の 10 枠） */
const VIEW = { "390x726": [390, 844], "390x571": [390, 664], "360x620": [360, 721], "375x520": [375, 600], "1280x688": [1280, 800], "1024x560": [1024, 651], "1440x774": [1440, 900], "1920x840": [1920, 1080], "820x820": [820, 1180], "1180x705": [1180, 820] };

/**
 * 島の外形の箱。layout.json の解の表は、砂浜の16方位の半径から 1440 点を取った**丸める前の箱**で解いてある
 * （layout_check.py の BB）。島の定義（`IslandDef.far.box`）は丸めた [245, 127, 2535, 1630] を持つので、
 * 表と比べるときは丸める前の箱を使い、丸めた箱でのずれは別の行に出す
 */
const BB_EXACT = [244.5175, 127.38, 2535.0, 1630.24];

/** `farIn()` と同じ形の入力を、layout.json の数から組む（遊びの場所の仮の箱も `farLayout.ts` と同じ） */
function layoutIn(box = L.box) {
  const houses = L.houses.map(([id, label, x, y, h, fw, anchor]) => ({ id, label, x, y, h, art: [x - fw / 2, y - h, x + fw / 2, y], anchor }));
  const [kx, ky] = L.kitchen;
  const sx = L.stalls.map((q) => q[0]);
  const sy = L.stalls.map((q) => q[1]);
  const [rx, ry, rw, rh] = L.recipe;
  const [ex, ey, eh, pierTo] = L.errand;
  const others = [
    { id: "kitchen", kind: "play", label: "かまどの広場", art: [kx - 160, ky - 200, kx + 120, ky - 130] },
    { id: "market", kind: "play", label: "市場", art: [Math.min(...sx) - L.stallW / 2, Math.min(...sy) - 70, Math.max(...sx) + L.stallW / 2, Math.max(...sy)] },
    { id: "recipe", kind: "play", label: "レシピ屋", art: [rx - rw / 2, ry - rh, rx + rw / 2, ry] },
    { id: "errand", kind: "play", label: "小鳥のおつかい", art: [ex - 60, ey - eh, ex + 60, Math.max(ey, pierTo[1])] },
    ...L.plots.map(([id, x, y, w, h]) => ({ id: `plot:${id}`, kind: "plot", art: [x - w / 2, y - h, x + w / 2, y] })),
    ...L.reserved.map(([id, x, y, w, h]) => ({ id: `reserved:${id}`, kind: "plot", art: [x - w / 2, y - h, x + w / 2, y] })),
    ...L.bridges.map(([id, x, y, ends, artW]) => ({ id: `bridge:${id}`, kind: "bridge", art: [ends[0][0], y - artW / 2 - 14, ends[1][0], y + artW / 2] })),
    { id: "square", kind: "tree", art: [L.tree[0] - L.tree[2] / 2, L.tree[1] - L.tree[3], L.tree[0] + L.tree[2] / 2, L.tree[1]] },
  ];
  return { k: K, box, lean: 70, houses, others };
}
const gap = (a, b) => Math.max(b[0] - a[2], a[0] - b[2], b[1] - a[3], a[1] - b[3]);

/* ------------------------------------------------------------ 1. 解の表 */

function checkTable() {
  const inp = layoutIn(BB_EXACT);
  let worst = 0;
  for (const [W, H, , cx, cy] of FRAMES) {
    const o = F(layoutIn(), W, H);
    worst = Math.max(worst, Math.abs(o.cx - cx), Math.abs(o.cy - cy));
  }
  row("解の表（定義の丸めた箱）", "10枠", null, `表との差 いちばん大きくて ${worst.toFixed(2)} 単位`, "box [245,127,2535,1630]。表は丸める前の箱で解いてある");
  for (const [W, H, s, cx, cy, , rects] of FRAMES) {
    const o = F(inp, W, H);
    const doors = o.plates.filter((p) => p.kind === "door");
    const dc = Math.max(Math.abs(o.cx - cx), Math.abs(o.cy - cy));
    const ds = Math.abs(o.s - s);
    let dr = 0;
    doors.forEach((p, i) => p.rect.forEach((v, j) => (dr = Math.max(dr, Math.abs(v - rects[i][j])))));
    const forced = doors.filter((p) => p.forced).length;
    const ok = doors.length === 9 && dc <= 0.5 && ds < 0.0005 && dr <= 1 && forced === 0;
    row("解の表", `${W}x${H}`, ok, `s ${o.s.toFixed(4)} (${o.cx.toFixed(1)}, ${o.cy.toFixed(1)}) 差 ${dc.toFixed(2)}単位 / 札 差 ${dr.toFixed(2)}px / forced ${forced}`);
  }
}

/* ------------------------------------------------------------ 2. FAR_BOOT */

async function checkBoot() {
  const text = fnText("farLayout");
  const min = await terser.minify(`globalThis.__f = ${text};`, { compress: { passes: 2 }, mangle: { toplevel: true } });
  const squeezed = new Function(`return (${min.code.replace(/^globalThis\.__f\s*=\s*/, "").replace(/;\s*$/, "")})`)();
  const inp = layoutIn();
  let same = 0;
  let err = "";
  for (const [W, H] of FRAMES) {
    try {
      if (JSON.stringify(F(inp, W, H)) === JSON.stringify(squeezed(inp, W, H))) same++;
    } catch (e) {
      err = String(e).slice(0, 80);
    }
  }
  row("FAR_BOOT（字と圧縮）", "10枠", same === FRAMES.length, `${same}/${FRAMES.length} 同じ答え・字 ${text.length} → 圧縮 ${min.code.length}`, err);
}

/** ビルドした `/index.html` の `<script>` を、外の名前の無い箱で走らせて、残した関数が同じ答えを返すか */
function checkBuiltBoot() {
  const file = join(DIST, "index.html");
  if (!existsSync(file)) return row("FAR_BOOT（本番の字）", "/index.html", false, "ビルドが無い", file);
  const html = readFileSync(file, "utf8");
  /* 本物の `<script>` だけ（RSC の受け渡し `self.__next_f.push` の中の同じ字は数えない） */
  const m = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => x[1]).filter((t) => t.includes("__giFar") && !t.startsWith("self.__next_f"));
  if (m.length !== 1) return row("FAR_BOOT（本番の字）", "/index.html", false, `<script> ${m.length} 本`);
  const gz = req("zlib").gzipSync(m[0], { level: 6 }).length;
  const style = { textContent: "" };
  const box = { width: 390, height: 726 };
  const sandbox = {
    window: {},
    document: {
      querySelector: (q) => (q === ".gi-frame" ? { getBoundingClientRect: () => box, querySelector: () => null } : null),
      getElementById: (id) => (id === "gi-far" ? style : null),
    },
  };
  let err = "";
  let same = 0;
  try {
    vm.runInNewContext(m[0], sandbox, { timeout: 2000 });
    const g = sandbox.window.__giFar;
    for (const [W, H] of FRAMES) if (JSON.stringify(g.F(g.I, W, H)) === JSON.stringify(F(g.I, W, H))) same++;
  } catch (e) {
    err = String(e).slice(0, 80);
  }
  const wrote = style.textContent.includes('[data-door="map"]');
  row(
    "FAR_BOOT（本番の字）",
    "/index.html",
    same === FRAMES.length && wrote && !err,
    `${same}/${FRAMES.length} 同じ答え・#gi-far を書いた ${wrote}・<script> ${m[0].length}B（gzip ${gz}B）`,
    err,
  );
}

/* ------------------------------------------------------------ 3. 入口のリンク（ビルドしたファイル） */

function checkLinks() {
  const file = join(DIST, "index.html");
  if (!existsSync(file)) return row("入口のリンク", "/index.html", false, "ビルドが無い");
  const html = readFileSync(file, "utf8");
  const a = [...html.matchAll(/<a class="gi-door" data-door="([a-z]+)"[^>]*? href="([^"]+)"[^>]*><span class="gi-plate"[^>]*>([^<]+)</g)];
  const want = L.houses.map((h) => h[0]);
  const ok = a.length === 9 && a.every((x, i) => x[1] === want[i] && x[2].startsWith("/") && x[3].length > 0);
  row("入口のリンク", "/index.html", ok, `${a.length} 本: ${a.map((x) => `${x[2]} ${x[3]}`).join("・")}`);
}

/* ------------------------------------------------------------ 4〜8. ブラウザ */

const LAUNCH = {
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
};
const settle = (ms) => new Promise((res) => setTimeout(res, ms));

/** ページの中で: 枠の左上からの、要素の箱（offset の連なり。入りの動きの transform を見ない） */
const MEASURE = () => {
  const fr = document.querySelector(".gi-frame");
  const off = (e) => {
    let x = 0;
    let y = 0;
    for (let n = e; n; n = n.offsetParent) {
      x += n.offsetLeft;
      y += n.offsetTop;
    }
    return [x, y];
  };
  const [fx, fy] = off(fr);
  const box = (e) => {
    if (!e || !e.getClientRects().length) return null;
    const [x, y] = off(e);
    return [x - fx, y - fy, x - fx + e.offsetWidth, y - fy + e.offsetHeight];
  };
  const ui = fr.parentElement.querySelector(":scope > .hero-ui");
  return {
    W: fr.clientWidth,
    H: fr.clientHeight,
    hud: {
      logo: box(ui && ui.querySelector(".hero-logo")),
      say: box(ui && ui.querySelector(".hero-say")),
      today: box(fr.querySelector(".gi-today")),
      menu: box(fr.querySelector(".gm-watch")),
      islandMap: box(fr.querySelector(".gi-atlas")),
      tonight: box(fr.parentElement.querySelector(":scope > .hero-tn")),
      walk: box(fr.querySelector(".gi-walk")),
    },
    plates: [...fr.querySelectorAll(".gi-door")].map((a) => {
      const p = a.querySelector(".gi-plate");
      const r = p.getBoundingClientRect();
      const f = fr.getBoundingClientRect();
      const cs = getComputedStyle(p);
      return { id: a.dataset.door, rect: [r.left - f.left, r.top - f.top, r.right - f.left, r.bottom - f.top], shown: cs.visibility === "visible" && cs.opacity !== "0" && r.width > 0 };
    }),
  };
};

async function checkNoJs(browser, I) {
  for (const [W, Hv, fw, fh] of [
    [390, 844, 390, 726],
    [1280, 800, 1280, 688],
  ]) {
    const ctx = await browser.newContext({ viewport: { width: W, height: Hv }, javaScriptEnabled: false });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    await settle(900);
    const m = await page.evaluate(MEASURE);
    await ctx.close();
    const own = F(I, m.W, m.H).plates.filter((p) => p.kind === "door");
    const json = FRAMES.find((f) => f[0] === fw && f[1] === fh)[6];
    const order = L.houses.map((h) => h[0]);
    let dOwn = 0;
    let dJson = 0;
    for (const p of m.plates) {
      const o = own.find((q) => q.id === p.id);
      p.rect.forEach((v, j) => (dOwn = Math.max(dOwn, Math.abs(v - o.rect[j]))));
      json[order.indexOf(p.id)].forEach((v, j) => (dJson = Math.max(dJson, Math.abs(v - p.rect[j]))));
    }
    const R = m.plates.map((p) => p.rect);
    let gPlate = Infinity;
    for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) gPlate = Math.min(gPlate, gap(R[i], R[j]));
    const huds = Object.values(m.hud).filter(Boolean);
    const gHud = Math.min(...R.map((r) => Math.min(...huds.map((h) => gap(r, h)))));
    const edge = Math.min(...R.map((r) => Math.min(r[0], r[1], m.W - r[2], m.H - r[3])));
    const shown = m.plates.filter((p) => p.shown).length;
    const ok = shown === 9 && dOwn <= 2 && gPlate >= 4 - 0.05 && gHud >= 2 - 0.05 && edge >= 8 - 0.05;
    row(
      "JS なしの最初の画",
      `${W}x${Hv}（枠 ${m.W}x${m.H}）`,
      ok,
      `見える札 ${shown}/9・ページの解と ${dOwn.toFixed(1)}px・札どうし ${gPlate.toFixed(1)}・HUD ${gHud.toFixed(1)}・ふち ${edge.toFixed(1)}`,
      `layout.json の signRects と ${dJson.toFixed(1)}px（島の定義の並びが layout.json と同じになれば ±2）`,
    );
    row("JS なし × layout.json", `${W}x${Hv}`, dJson <= 2, `signRects と ${dJson.toFixed(1)}px`, "島の定義（包み A）が新しい並びになってから通る");
  }
}

async function checkHud(browser) {
  /* 枠の縦は `gameisle.css` の `--gi-h` が決める（決定の記録 0146 で変わった）。画面の大きさだけをここに持つ */
  for (const [vw, vh] of [...Object.values(VIEW), [320, 568], [360, 640]]) {
    const page = await browser.newPage({ viewport: { width: vw, height: vh } });
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    await settle(700);
    const m = await page.evaluate(MEASURE);
    await page.close();
    const t = table(m.W, m.H);
    let d = 0;
    const miss = [];
    /* 表紙の「島を歩く」は今夜の板の下に座るので、札の解には入らない（`GameIsland` の `drop`）。章の島の箱は表に残る */
    for (const k of ["logo", "say", "tonight", "today", "menu", "islandMap"]) {
      const a = t[k];
      const b = m.hud[k];
      if (!a && !b) continue;
      if (!a || !b) {
        miss.push(`${k}:${a ? "DOMに無い" : "表に無い"}`);
        continue;
      }
      for (let j = 0; j < 4; j++) d = Math.max(d, Math.abs(a[j] - b[j]));
    }
    const ok = d <= 2 && !miss.length;
    row("HUD の箱", `${vw}x${vh}（枠 ${m.W}x${m.H}）`, ok, `表と DOM の差 ${d.toFixed(1)}px`, miss.join(" "));
  }
}

/** 指で縦に払う。CDP の synthesizeScrollGesture はこの箱の Chromium では払っても動かないので、
 *  指を置く → 16ms ごとに12回動かす → 離す、を touch の出来事で送る。払う前後の scrollY */
async function swipe(page, x0, y0) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await settle(200);
  /* 指を置く所は、札にも HUD にも当たらず、島の面（.gi-surface）が受ける点。x0,y0 から近い順に探す */
  const pt = await page.evaluate(
    ([x0, y0]) => {
      const c = [];
      for (let dy = 0; dy <= 240; dy += 20) for (let dx = 0; dx <= 160; dx += 20) for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) c.push([x0 + sx * dx, y0 + sy * dy]);
      for (const [x, y] of c) {
        const e = document.elementFromPoint(x, y);
        if (e && e.matches(".gi-surface")) return [x, y];
      }
      return [x0, y0];
    },
    [x0, y0],
  );
  const [x, y] = pt;
  const cdp = await page.context().newCDPSession(page);
  const dy = -320;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 12; i++) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + (dy * i) / 12 }] });
    await settle(16);
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  /* 慣性が止まるまで待つ（描き手が重いと遅れる） */
  let last = -1;
  for (let i = 0; i < 20; i++) {
    await settle(200);
    const y2 = await page.evaluate(() => window.scrollY);
    if (y2 === last && y2 > 0) break;
    last = y2;
  }
  await cdp.detach();
  return { y: await page.evaluate(() => window.scrollY), at: `${x},${y}` };
}

async function checkTouchAndNear(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e).slice(0, 100)));
  await page.goto(`${BASE}/?gamemock=1`, { waitUntil: "load" });
  await settle(800);
  /* 全景: 札と HUD の無い所（島の上のまん中より少し下の左） */
  const farY = await swipe(page, 60, 420);
  row("G-80 全景で縦に払う", "390x844", farY.y >= 100, `scrollY ${farY.y}（指を置いた点 ${farY.at}）`);

  /* 全景の Tab の順 */
  await page.evaluate(() => window.scrollTo(0, 0));
  const farTabs = await tabOrder(page, null);
  /* 9つの入口 → （案内中の場所の札。2.3 の輪が付いているときだけ）→ 島を歩く → メニュー → 地図 → （今日の島）。
     そのあとの PlayLayer の古い道具は包み D の持ち物なので、ここでは数えない */
  const wantDoors = ["door:about", "door:streams", "door:legends", "door:map", "door:apps", "door:kitchen", "door:friends", "door:goods", "door:board"];
  let k = wantDoors.length;
  const doorsOk = wantDoors.every((v, i) => farTabs[i] === v);
  while (farTabs[k]?.startsWith("place:")) k++;
  const tailOk = ["walk", "atlas"].every((v, i) => farTabs[k + i] === v);
  const after = farTabs[k + 2];
  const farOk = doorsOk && tailOk && (after === undefined || after === "today" || !after.includes(":"));
  row("Tab の順（全景）", "390x844", farOk, farTabs.join(" → "));

  /* 近景へ（島を歩く。モックサーバーで描き手を起こす） */
  await page.click(".gi-walk");
  const near = await page
    .waitForFunction(() => document.querySelector(".gi-frame")?.getAttribute("data-view") === "near", null, { timeout: 30000 })
    .then(
      () => true,
      () => false,
    );
  /* 消える動き（0.15s）と焦点の移動は、swiftshader の描き手が起きた直後は数秒遅れる。固定の待ちではなく、状態を待つ */
  if (near)
    await page
      .waitForFunction(
        () => {
          const logo = document.querySelector(".hero-ui h1.hero-logo");
          const lk = document.querySelector(".gi-look");
          return (
            !!logo &&
            getComputedStyle(logo).opacity === "0" &&
            !!lk &&
            getComputedStyle(lk).visibility === "visible" &&
            !!document.activeElement?.matches(".gi-surface")
          );
        },
        null,
        { timeout: 30000 },
      )
      .catch(() => {});
  const look = await page.evaluate(() => {
    const logo = document.querySelector(".hero-ui h1.hero-logo");
    return {
      opacity: logo ? getComputedStyle(logo).opacity : "無い",
      h1: !!logo,
      focus: document.activeElement?.className ?? "",
    };
  });
  row("近景のロゴ", "390x844", near && look.opacity === "0" && look.h1, `近景 ${near}・ロゴの opacity ${look.opacity}・h1 ${look.h1}`);
  const nearTabs = near ? await tabOrder(page, ".gi-look") : [];
  const wantNear = ["look", "surface", "menu"];
  const nearOk = near && wantNear.every((v, i) => nearTabs[i] === v) && look.focus.includes("gi-surface");
  row("Tab の順（近景）", "390x844", nearOk, `${nearTabs.join(" → ")}（降りたあとの焦点: ${look.focus || "なし"}）`);

  const nearY = near ? await swipe(page, 200, 300) : { y: -1, at: "-" };
  row("G-80 近景は全画面でページが動かない", "390x844", near && nearY.y >= 0 && nearY.y <= 2, `scrollY ${nearY.y}（指を置いた点 ${nearY.at}。ジョイスティックの外）`, errs[0] ?? "");

  /* 島をながめるで全景へ戻ると、焦点は「島を歩く」へ移り、見えない読み上げの一言が替わる（1.8）。
     包み D が入るまでは古い財布が左上で重なるので、指ではなく要素の click で押す */
  if (near) {
    await page.evaluate(() => window.scrollTo(0, 0));
    const said = await page.evaluate(() => document.querySelector(".gi-frame [role=status]")?.textContent ?? "");
    const cover = await page.evaluate(() => {
      const r = document.querySelector(".gi-look").getBoundingClientRect();
      const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return e?.closest(".gi-look") ? "" : `（まん中を覆うもの: ${e?.className || e?.tagName}）`;
    });
    await page.evaluate(() => document.querySelector(".gi-look").click());
    const back = await page
      .waitForFunction(() => document.querySelector(".gi-frame")?.getAttribute("data-view") === "far" && !!document.activeElement?.matches(".gi-walk"), null, { timeout: 30000 })
      .then(
        () => true,
        () => false,
      );
    const st = await page.evaluate(() => {
      const sf = document.querySelector(".gi-surface");
      return { said: document.querySelector(".gi-frame [role=status]")?.textContent ?? "", tab: sf.tabIndex, hidden: sf.getAttribute("aria-hidden"), role: sf.getAttribute("role") };
    });
    const ok = back && said === "島におりました" && st.said === "島をながめています" && st.tab === -1 && st.hidden === "true" && !st.role;
    row("近景 → 全景の焦点と読み上げ", "390x844", ok, `焦点が島を歩くへ ${back}・一言「${said}」→「${st.said}」・面 tabIndex ${st.tab} aria-hidden ${st.hidden} role ${st.role ?? "なし"}`, cover);
  }
  await ctx.close();
}

/** Tab を押して、枠の中で焦点が通った順。start を渡せばそこに焦点を置いてから */
async function tabOrder(page, start) {
  if (start) await page.focus(start);
  else await page.evaluate(() => document.activeElement?.blur());
  const seen = [];
  let entered = false;
  for (let i = 0; i < 60; i++) {
    const d = await page.evaluate(() => {
      const e = document.activeElement;
      const fr = document.querySelector(".gi-frame");
      if (!e || !fr || !fr.contains(e)) return null;
      if (e.matches(".gi-door")) return `door:${e.dataset.door}`;
      if (e.matches(".gi-place")) return `place:${e.dataset.place}`;
      if (e.matches(".gi-walk")) return "walk";
      if (e.matches(".gi-look")) return "look";
      if (e.matches(".gi-surface")) return "surface";
      if (e.matches(".gm-watch")) return "menu";
      if (e.matches(".gi-atlas")) return "atlas";
      if (e.closest(".gi-today")) return "today";
      return e.className || e.tagName;
    });
    if (d) {
      entered = true;
      if (seen[seen.length - 1] !== d) seen.push(d);
    } else if (entered) break;
    await page.keyboard.press("Tab");
  }
  return seen;
}

async function checkCls(browser) {
  for (const [W, H] of [
    [390, 844],
    [1280, 800],
  ]) {
    const page = await browser.newPage({ viewport: { width: W, height: H } });
    await page.addInitScript(() => {
      window.__cls = [];
      new PerformanceObserver((l) => {
        for (const e of l.getEntries()) if (!e.hadRecentInput && e.startTime < 3000) window.__cls.push({ v: e.value, t: Math.round(e.startTime), n: e.sources?.map((s) => s.node?.className || s.node?.nodeName).join(",") });
      }).observe({ type: "layout-shift", buffered: true });
    });
    await page.goto(`${BASE}/`, { waitUntil: "load" });
    await settle(3200);
    const c = await page.evaluate(() => window.__cls);
    await page.close();
    const sum = c.reduce((a, e) => a + e.v, 0);
    row("最初の3秒の layout-shift", `${W}x${H}`, sum === 0, `合計 ${sum.toFixed(4)}（${c.length} 件）`, c.slice(0, 2).map((e) => `${e.t}ms ${e.n}`).join(" / "));
  }
}

/** ページ自身の入力（`<script>` が残した `__giFar.I`）を読む */
async function pageInput(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  const I = await page.evaluate(() => window.__giFar && window.__giFar.I);
  await page.close();
  return I;
}

/* ------------------------------------------------------------ */

checkTable();
await checkBoot();
if (!pureOnly) {
  checkBuiltBoot();
  checkLinks();
  const browser = await chromium.launch(LAUNCH);
  const I = await pageInput(browser);
  if (!I) row("ページの入力", "/", false, "window.__giFar が無い（<script> が走っていない）");
  else await checkNoJs(browser, I);
  await checkHud(browser);
  await checkTouchAndNear(browser);
  await checkCls(browser);
  await browser.close();
}
console.table(rows);
process.exit(bad ? 1 : 0);
