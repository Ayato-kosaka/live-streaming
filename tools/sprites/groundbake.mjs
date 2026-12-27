/**
 * **島の地面を、先に焼いた絵の板にする**（決定の記録 0108。`docs/island-game.md` G-158）。
 *
 *   node tools/sprites/groundbake.mjs            # Ver.4 の島を焼く（`site/public/game/ground/v4/`）
 *   node tools/sprites/groundbake.mjs --check    # 焼いたときの指紋が、いまの描き方と同じか（違えば 1）
 *
 * ## なぜ焼くか
 *
 * 地面は毎回同じ絵なのに、歩く人の端末が、降りるたび・歩くたびに描いていた（`components/game/ground.ts` を画面の細かさで）。
 * 低い端末の条件では、板1枚に 0.5〜2 秒、画面が止まる（歩くと引っかかる。2026-12-22 実測）。描くための下書きの
 * キャンバスも要り、iPhone のキャンバスの置き場の上限に近づく。iPhone の Safari は `ctx.filter`（ぼかし）を持たないので、
 * 雪と道の境目がぼけずに描かれていた。焼いておけば、どの端末も同じ絵を、読むだけで済む。
 *
 * ## 焼くもの
 *
 * - `hi/<i>-<j>.webp` … 256 単位ごとの板（1単位 3px。768×768）
 * - `lo/<i>-<j>.webp` … 同じ板の軽い写し（1単位 1.5px。384×384。軽い段の端末が読む）
 * - `far.webp`・`far-md.webp`・`far-lo.webp` … 島ぜんぶ（1単位 0.5px・0.4px・0.25px。引きと、板が届くまでの下。描き手は引きの
 *   倍率で足りるいちばん小さいものを読む。画素比 2 のスマホとタブレットの引きは 1単位 0.4px まで）
 * - `../../../../components/game/v4/ground4.gen.ts` … 在る板の一覧（海だけの板は焼かない）と指紋
 *
 * ## 焼き直すとき
 *
 * 地面の描き方（`ground.ts`）か、島の定義のうち地面が読む欄（道・面・丘・川・区画・家の置き場）を変えたら焼き直す。
 * 忘れたら `site/selftest/game_ground_selftest.mjs` が赤くなる。描き手（`ground.ts`）はそのまま使う（写しを作らない）。
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { register, stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadPlaywright, repoRoot } from "./repo.mjs";

const ROOT = repoRoot();
const SITE = join(ROOT, "site");
const GAME = join(SITE, "components", "game");
const OUT = join(SITE, "public", "game", "ground", "v4");
const GEN = join(GAME, "v4", "ground4.gen.ts");

/** 板の一辺（単位）。`scene.ts` の `FINE` と同じ */
export const TILE = 256;
/** 板の細かさ（1単位あたりの px） */
export const HI = 3;
export const LO = 1.5;
/** 島ぜんぶの1枚の細かさ */
const FAR = 0.5;
const FAR_MD = 0.4;
const FAR_LO = 0.25;
/** webp の質 */
const Q = 0.8;

export const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1").replace(/\s+/g, " ");

/** 地面が読まない欄（物を置くだけの欄。変えても地面の絵は変わらない） */
const NOT_GROUND = new Set(["key", "name", "decor", "trees", "far", "poster", "posts", "gatherSpots", "homes", "spawn", "reservedRule", "keepers", "blocks", "townRules"]);

/**
 * 地面の絵を決めるものの指紋: 描き方の字（注釈は外す）と、島の定義のうち地面が読む欄。
 * @param {object} def 島の定義
 * @return {string} 16 桁
 */
export function groundPrint(def) {
  const src = strip(readFileSync(join(GAME, "ground.ts"), "utf8"));
  const lay = strip(readFileSync(join(GAME, "layout.ts"), "utf8"));
  const cut = (name) => {
    const at = lay.indexOf(name);
    return at < 0 ? "" : lay.slice(at, at + 900);
  };
  const body = Object.fromEntries(Object.entries(def).filter(([k]) => !NOT_GROUND.has(k)));
  return createHash("sha256")
    .update(src)
    .update(cut("export function subdivideRiver"))
    .update(cut("function shoreRadius"))
    .update(JSON.stringify(body))
    .update(`${TILE}:${HI}:${LO}:${Q}`)
    .digest("hex")
    .slice(0, 16);
}

/** site/ の .ts を、このプロセスでそのまま読めるようにする（`walk_grid_selftest.mjs` と同じ手） */
export function hook() {
  process.removeAllListeners("warning");
  register(
    "data:text/javascript," +
      encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { return json(await next(spec + ext, ctx), ctx); } catch {} }
    throw e;
  }
}`),
  );
}

/** ブラウザへ、site/ の .ts を1枚ずつ渡す（型を外し、`@/` と拡張子の無い import を道に直す） */
export function serve(path) {
  const file = join(SITE, path);
  if (path.endsWith(".json")) return `export default ${readFileSync(file, "utf8")};`;
  const src = stripTypeScriptTypes(readFileSync(file, "utf8"), { mode: "transform" });
  const dir = path.slice(0, path.lastIndexOf("/"));
  return src.replace(/(from\s*|import\s*)"([^"]+)"/g, (all, head, spec) => {
    let p = spec.startsWith("@/") ? `/${spec.slice(2)}` : spec.startsWith(".") ? new URL(spec, `http://x${dir}/`).pathname : null;
    if (p === null) return all;
    if (!/\.(ts|tsx|json|mjs)$/.test(p)) p = [".ts", ".tsx", "/index.ts"].map((e) => p + e).find((q) => existsSync(join(SITE, q))) ?? p;
    return `${head}"${p}"`;
  });
}

async function main() {
  hook();
  const { ISLAND4 } = await import(pathToFileURL(join(GAME, "v4", "district.ts")).href);
  const print = groundPrint(ISLAND4);
  if (process.argv.includes("--check")) {
    const was = existsSync(GEN) ? /GROUND4_PRINT = "([0-9a-f]+)"/.exec(readFileSync(GEN, "utf8"))?.[1] : null;
    console.log(was === print ? `地面の板は新しい（${print}）` : `地面の板が古い（焼いたとき ${was}・いま ${print}）。node tools/sprites/groundbake.mjs で焼き直す`);
    process.exit(was === print ? 0 : 1);
  }
  const { chromium } = loadPlaywright();
  const exe = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const b = await chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ["--no-sandbox"] });
  const page = await b.newPage();
  page.on("pageerror", (e) => console.error("ページの誤り:", String(e).slice(0, 300)));
  await page.route("http://bake.local/**", async (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname);
    if (p === "/") return r.fulfill({ contentType: "text/html", body: "<!doctype html><title>bake</title>" });
    try {
      await r.fulfill({ contentType: "text/javascript; charset=utf-8", body: serve(p) });
    } catch (e) {
      console.error("渡せない:", p, String(e).slice(0, 200));
      await r.fulfill({ status: 404, body: "" });
    }
  });
  await page.goto("http://bake.local/");
  const size = await page.evaluate(
    async ([TILE_, HI_, LO_, FAR_, FAR_MD_, FAR_LO_, Q_]) => {
      const [{ ISLAND4: def }, { makeGeo }, { paintGround }] = await Promise.all([import("/components/game/v4/district.ts"), import("/components/game/layout.ts"), import("/components/game/ground.ts")]);
      const geo = makeGeo(def);
      const url = async (cv, q = Q_) => {
        const bl = await new Promise((ok) => cv.toBlob(ok, "image/webp", q));
        const bytes = new Uint8Array(await bl.arrayBuffer());
        let s = "";
        for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        return btoa(s);
      };
      /** 2回に分けて縮める（1回で縮めると石の目地がちらつく） */
      const half = (cv, k) => {
        const o = document.createElement("canvas");
        o.width = Math.round(cv.width * k);
        o.height = Math.round(cv.height * k);
        const c = o.getContext("2d");
        c.imageSmoothingQuality = "high";
        c.drawImage(cv, 0, 0, o.width, o.height);
        return o;
      };
      window.__tile = async (i, j) => {
        const w = Math.min(TILE_, def.world.w - i * TILE_);
        const h = Math.min(TILE_, def.world.h - j * TILE_);
        const cv = paintGround(geo, { x: i * TILE_, y: j * TILE_, w, h, res: HI_ });
        const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
        const px = new Uint32Array(d.buffer);
        if (px.every((v) => v === px[0])) return null;
        return { hi: await url(cv), lo: await url(half(cv, LO_ / HI_)) };
      };
      window.__far = async () => {
        /* 島ぜんぶは、細かく描いてから縮める（0.5px/単位でじかに描くより、道の石と縁がつぶれない） */
        const full = document.createElement("canvas");
        full.width = Math.ceil(def.world.w * FAR_);
        full.height = Math.ceil(def.world.h * FAR_);
        const c = full.getContext("2d");
        c.imageSmoothingQuality = "high";
        const S = 1024;
        for (let y = 0; y < def.world.h; y += S)
          for (let x = 0; x < def.world.w; x += S) {
            const w = Math.min(S, def.world.w - x);
            const h = Math.min(S, def.world.h - y);
            c.drawImage(paintGround(geo, { x, y, w, h, res: 1 }), x * FAR_, y * FAR_, w * FAR_, h * FAR_);
          }
        return { hi: await url(full, 0.85), md: await url(half(full, FAR_MD_ / FAR_), 0.85), lo: await url(half(full, FAR_LO_ / FAR_), 0.85) };
      };
      return { w: def.world.w, h: def.world.h };
    },
    [TILE, HI, LO, FAR, FAR_MD, FAR_LO, Q],
  );
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(join(OUT, "hi"), { recursive: true });
  mkdirSync(join(OUT, "lo"), { recursive: true });
  const rows = [];
  let made = 0;
  let bytes = [0, 0];
  const nx = Math.ceil(size.w / TILE);
  const ny = Math.ceil(size.h / TILE);
  for (let j = 0; j < ny; j++) {
    let row = "";
    for (let i = 0; i < nx; i++) {
      const t = await page.evaluate(([a, c]) => window.__tile(a, c), [i, j]);
      row += t ? "1" : "0";
      if (!t) continue;
      for (const [n, k] of ["hi", "lo"].entries()) {
        const f = join(OUT, k, `${i}-${j}.webp`);
        writeFileSync(f, Buffer.from(t[k], "base64"));
        bytes[n] += statSync(f).size;
      }
      made++;
    }
    rows.push(row);
    console.log(`${j + 1}/${ny} ${row}`);
  }
  const far = await page.evaluate(() => window.__far());
  writeFileSync(join(OUT, "far.webp"), Buffer.from(far.hi, "base64"));
  writeFileSync(join(OUT, "far-md.webp"), Buffer.from(far.md, "base64"));
  writeFileSync(join(OUT, "far-lo.webp"), Buffer.from(far.lo, "base64"));
  await b.close();
  writeFileSync(
    GEN,
    `/** 自動生成（\`node tools/sprites/groundbake.mjs\`）。手で直さない。Ver.4 の島の地面の、焼いた板の一覧（決定の記録 0108） */
/** 焼いたときの描き方と島の定義の指紋（\`site/selftest/game_ground_selftest.mjs\` が、いまのものと比べる） */
export const GROUND4_PRINT = "${print}";
/** 行 j・列 i の板が在るか（0 は海だけの板。焼かない） */
export const GROUND4_TILES: readonly string[] = [
${rows.map((r) => `  "${r}",`).join("\n")}
];
`,
  );
  console.log(`焼いた: 板 ${made} 枚 × 2（細かい ${(bytes[0] / 1e6).toFixed(1)}MB・軽い ${(bytes[1] / 1e6).toFixed(1)}MB）・島ぜんぶ ${(statSync(join(OUT, "far.webp")).size / 1e3).toFixed(0)}KB / ${(statSync(join(OUT, "far-md.webp")).size / 1e3).toFixed(0)}KB / ${(statSync(join(OUT, "far-lo.webp")).size / 1e3).toFixed(0)}KB`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
