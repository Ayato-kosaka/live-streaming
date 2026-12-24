/**
 * 遊ぶ島の**止まった1枚**（表紙の最初の1画面）を、描き手そのものに描かせて焼く。
 *
 *   node tools/sprites/gameposter.mjs              # 焼く（1分ほど。書き出しも配りも要らない）
 *   node tools/sprites/gameposter.mjs --keep       # 名所の建ち具合を本番に聞かず、前に焼いたときのまま焼く
 *   node tools/sprites/gameposter.mjs --check      # いまの島で焼いたものか（違えば 1）
 *
 * 出るもの:
 * - `site/public/game/poster/<島>-<phone|wide>.webp`
 * - `site/components/game/cover.gen.ts` … 焼いたときの指紋・絵の中身の指紋（絵の道に付ける）・写っている名所
 * - `tools/sprites/gameposter.files.json` … 写っている絵の道（中身が変わったら焼き直しを促す）
 *
 * ## なぜ描き手に描かせるのか
 *
 * 表紙は、描き手（pixi）が届くまでこの1枚を出し、届いたら同じ場所に描かれた島へ入れ替える
 * （`components/game/GameIsland.tsx`）。別の道具で描くと、入れ替わった瞬間に家や木がずれる。
 * 描き手（`components/game/scene.ts`）を「最初の1枚の範囲だけを、決まった倍率で描く」に切り替えて（`poster`。範囲と倍率は
 * 島の定義の `poster`）、その画素をそのまま webp にする。住人・遊ぶ人・札は描かない。
 * 描く島は、表紙が使う定義（`components/game/islands/cover.ts`）をそのまま読む。
 *
 * ## 焼き直すとき（忘れたら `gameposter_selftest.mjs` が赤くなる）
 *
 * - 島の置き場・道・地面（`v4/island4.ts` など）・絵の目録・写っている絵・物の大きさの表を変えたとき
 * - 名所が新しく建ったとき（建つのは本番の中なので、見張りは鳴らない。鳴らすのは巡回 `game_tour.mjs` の表紙の段）
 *
 * 2026-12-09、最初の1枚を焼いた1分後に家の絵が差し替わり、表紙で家がすり替わった。目録の指紋を控えて見張ることにした。
 * 2026-12-19、全員を Ver.4 の島へ替えたが、見張りが目録しか見ていなかったので、1枚だけ前の版の島のまま残り、
 * 読み込みが済むと島がまるごと替わった。いまは、島の定義そのものから指紋を作る。
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { groundPrint, hook, serve, strip } from "./groundbake.mjs";
import { loadPlaywright, repoRoot } from "./repo.mjs";

const ROOT = repoRoot();
const SITE = join(ROOT, "site");
const GAME = join(SITE, "components", "game");
const PUBLIC = join(SITE, "public");
const GEN = join(GAME, "cover.gen.ts");
/** 表紙に出す章 */
export const CHAPTER = "balkans";
export const KINDS = ["phone", "wide"];

/** WebP から色の札（ICC。456バイト）を抜いて、いちばん短い字にする（HTML の中に入れて運ぶので） */
function bare(url) {
  const b = Buffer.from(url.split(",")[1], "base64");
  for (let at = 12; at + 8 <= b.length; at += 8 + ((b.readUInt32LE(at + 4) + 1) & ~1)) {
    if (b.toString("latin1", at, at + 4) !== "VP8 ") continue;
    const body = b.subarray(at, at + 8 + ((b.readUInt32LE(at + 4) + 1) & ~1));
    const head = Buffer.from("RIFF\0\0\0\0WEBP", "latin1");
    head.writeUInt32LE(4 + body.length, 4);
    return `data:image/webp;base64,${Buffer.concat([head, body]).toString("base64")}`;
  }
  return url;
}
/** webp の質。止まった1枚は描き手の絵に入れ替わるまでの数秒しか見ないので、軽さを取る */
const QUALITY = 0.8;
/** 誰でも読める島の開き（読むだけ） */
const ISLE = process.env.ISLE_URL || "https://ayato-arigato.com/island-api/game/island";

const sha = (...parts) => parts.reduce((h, p) => h.update(p), createHash("sha256")).digest("hex").slice(0, 16);

/**
 * 目録の指紋。行ごとの中くらいの写し（`md`）と極小の写し（`xs`）は外して数える: 最初の1枚は小さい写し（`lo`）か元の絵しか
 * 読まない（`scene.ts` の `loOf`・`stepSharp`）。`md`・`xs` を足しただけで「古い」と言わない
 */
export function artPrint(text) {
  const art = JSON.parse(text);
  for (const e of Object.values(art)) if (e && typeof e === "object") {
    delete e.md;
    delete e.xs;
  }
  return sha(JSON.stringify(art));
}

/**
 * 最初の1枚の絵を決めるものの指紋: 島の定義の全部の欄・地面の描き方・絵の目録・写っている絵の中身・物の大きさと形の表。
 * 描き手の本体（`scene.ts` 6千行）は入れない: 歩く・押すの直しのたびに鳴って、鳴っても誰も見なくなる。描き方の食い違いは、
 * 巡回（`game_tour.mjs` の表紙の段）が、止まった1枚と描いた島を重ねた画素の差で見つける
 * @param {object} def 表紙に出す島の定義
 * @param {readonly string[]} files 写っている絵の道（`gameposter.files.json`）
 * @param {(path: string) => Buffer | string} read 道 → 中身（見張りの対照が差し替える）
 * @return {string} 16 桁
 */
export function coverPrint(def, files, read = (p) => readFileSync(join(PUBLIC, p))) {
  return sha(
    JSON.stringify(def),
    groundPrint(def),
    artPrint(String(read("/game/art.json"))),
    ...["art.ts", "v4/town4.ts"].map((f) => strip(readFileSync(join(GAME, f), "utf8"))),
    ...files.flatMap((f) => [f, sha(read(f))]),
    String(QUALITY),
  );
}

/** 焼いた2枚の中身の指紋 */
export const imagePrint = (def, read = (p) => readFileSync(join(PUBLIC, p))) => sha(...KINDS.map((k) => read(def.poster[k].src))).slice(0, 10);

/** 写っている絵の道（画面は読まないので、束に入る `cover.gen.ts` には入れない） */
const FILES = join(ROOT, "tools", "sprites", "gameposter.files.json");

/** @return 表紙に出す島の定義・前に焼いたときの控え・そのとき写った絵の道 */
export async function load() {
  hook();
  const at = (p) => import(pathToFileURL(join(GAME, p)).href);
  const [{ coverIslandOf }, { COVER_ART }] = await Promise.all([at("islands/cover.ts"), at("cover.gen.ts")]);
  return { def: coverIslandOf(CHAPTER), was: COVER_ART, files: existsSync(FILES) ? JSON.parse(readFileSync(FILES, "utf8")) : [] };
}

/** 本番の島の開き（届かなければ null） */
export async function readIsle() {
  try {
    const r = await fetch(ISLE, { signal: AbortSignal.timeout(20000) });
    const b = await r.json();
    return b.island?.open ? b.island : b.open ? b : null;
  } catch {
    return null;
  }
}

/**
 * 焼いたあとに建った（消えた）名所。あれば、最初の1枚と描いた島で、その名所だけが違う
 * @param {object} isle 本番の島の開き
 * @param {{built: readonly string[]}} was 焼いたときの控え
 * @return {Promise<string[]>} 名所の id
 */
export async function builtSince(isle, was) {
  hook();
  const { shape4 } = await import(pathToFileURL(join(GAME, "v4/shape4.ts")).href);
  const { built } = shape4(isle);
  return Object.keys(built).filter((id) => built[id] !== was.built.includes(id));
}

async function main() {
  const { def, was, files: before } = await load();
  if (process.argv.includes("--check")) {
    const now = coverPrint(def, before);
    console.log(now === was.print ? `表紙の1枚は新しい（${now}）` : `表紙の1枚が古い（焼いたとき ${was.print}・いま ${now}）。node tools/sprites/gameposter.mjs で焼き直す`);
    process.exit(now === was.print ? 0 : 1);
  }
  let isle = process.argv.includes("--keep") ? null : await readIsle();
  if (!isle) {
    if (!process.argv.includes("--keep")) console.log("本番の島の開きが読めないので、前に焼いたときの名所の建ち具合で焼く");
    isle = { open: Object.fromEntries([...was.built, ...was.stoves].map((id) => [id, 1])), base: Object.fromEntries(was.placed.map((id) => [id, {}])) };
  }
  const { chromium } = loadPlaywright();
  const exe = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const b = await chromium.launch({
    ...(existsSync(exe) ? { executablePath: exe } : {}),
    args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const used = new Set();
  const type = (p) => (p.endsWith(".webp") ? "image/webp" : p.endsWith(".png") ? "image/png" : p.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream");
  const out = {};
  const blur = {};
  let shape = null;
  for (const kind of KINDS) {
    const page = await b.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
    await page.route("http://bake.local/**", async (r) => {
      const p = decodeURIComponent(new URL(r.request().url()).pathname);
      if (p === "/")
        return r.fulfill({
          contentType: "text/html; charset=utf-8",
          body: `<!doctype html><title>bake</title><script>window.process={env:{}}</script><script type="importmap">{"imports":{"pixi.js":"/node_modules/pixi.js/dist/pixi.mjs"}}</script><div class="gi-frame" id="host" style="width:390px;height:844px"></div>`,
        });
      try {
        if (existsSync(join(PUBLIC, p))) {
          used.add(p);
          return await r.fulfill({ contentType: type(p), body: readFileSync(join(PUBLIC, p)) });
        }
        await r.fulfill({ contentType: "text/javascript; charset=utf-8", body: p.endsWith(".mjs") ? readFileSync(join(SITE, p)) : serve(p) });
      } catch {
        errors.push(`渡せない: ${p}`);
        await r.fulfill({ status: 404, body: "" });
      }
    });
    await page.goto("http://bake.local/");
    const got = await page
      .evaluate(
        async ([chapter, kind_, isle_, q]) => {
          const [{ coverIslandOf }, { createScene }, { shape4, court4, DROP4, GROUND4 }] = await Promise.all([
            import("/components/game/islands/cover.ts"),
            import("/components/game/scene.ts"),
            import("/components/game/v4/shape4.ts"),
          ]);
          const island = coverIslandOf(chapter);
          const host = document.getElementById("host");
          const el = () => host.appendChild(document.createElement("div"));
          const shape_ = shape4(isle_);
          const nop = () => {};
          let done;
          const ready = new Promise((ok) => (done = ok));
          const scene = await createScene({
            def: island,
            host,
            surface: el(),
            keys: el(),
            stick: { base: el(), knob: el() },
            folk: [],
            poster: island.poster[kind_],
            v4: { drop: DROP4, ground: GROUND4 },
            ev: { onFocus: nop, onReady: () => done(), onAction: nop, onArrive: nop, onMode: nop, onFolk: nop, onMove: nop, onFarTap: nop, onRoute: nop },
          });
          scene.setView({ stoves: null, errand: null, built: shape_.built, placed: shape_.placed, wear: null, skew: 0, guide: null, court: court4(isle_) });
          await Promise.race([ready, new Promise((_, no) => setTimeout(() => no(new Error("描き終わらない")), 90000))]);
          const img = new Image();
          img.src = scene.posterPng();
          await img.decode();
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext("2d").drawImage(img, 0, 0);
          /* 絵が届く前に敷く、にじんだ1枚（横 20px。HTML の字の中に入れて運ぶ） */
          const s = document.createElement("canvas");
          s.width = 20;
          s.height = Math.round((20 * c.height) / c.width);
          const g = s.getContext("2d");
          g.imageSmoothingQuality = "high";
          g.drawImage(c, 0, 0, s.width, s.height);
          return { blur: s.toDataURL("image/webp", 0.4), url: c.toDataURL("image/webp", q), w: c.width, h: c.height, built: Object.keys(shape_.built).filter((k) => shape_.built[k]), placed: Object.keys(shape_.placed).filter((k) => shape_.placed[k]) };
        },
        [CHAPTER, kind, isle, QUALITY],
      )
      .catch((e) => (errors.push(String(e).slice(0, 400)), null));
    await page.close();
    if (!got || errors.length) {
      console.error(`::error::${CHAPTER}/${kind}: 焼けませんでした ${errors.join(" / ")}`);
      await b.close();
      process.exit(1);
    }
    out[kind] = Buffer.from(got.url.split(",")[1], "base64");
    blur[kind] = bare(got.blur);
    shape = got;
    console.log(`  ok  ${CHAPTER}-${kind}.webp ${got.w}x${got.h} ${(out[kind].length / 1024).toFixed(1)}KB`);
  }
  await b.close();
  for (const k of KINDS) writeFileSync(join(PUBLIC, def.poster[k].src), out[k]);
  rmSync(join(PUBLIC, "game", "poster", `${CHAPTER}.json`), { force: true });
  const files = [...used].filter((f) => /\.(webp|png|svg)$/.test(f) && !Object.values(def.poster).some((p) => p.src === f)).sort();
  const stoves = Object.keys(isle.open).filter((k) => k.startsWith("stove-")).sort();
  const list = (a) => (a.length ? `[\n${a.map((x) => `    ${JSON.stringify(x)},`).join("\n")}\n  ]` : "[]");
  writeFileSync(
    GEN,
    `/** 自動生成（\`node tools/sprites/gameposter.mjs\`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（\`tools/sprites/gameposter_selftest.mjs\` が、いまのものと比べる） */
  print: "${coverPrint(def, files)}",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "${imagePrint(def)}",
  /** 絵が届く前に敷く、にじんだ1枚（\`GameIsland.tsx\`） */
  blur: {
${KINDS.map((k) => `    ${k}: ${JSON.stringify(blur[k])},`).join("\n")}
  },
  /** 写っている、みんなの島の建ち具合: 建った名所・開いたコンロ・置かれた予定地 */
  built: ${list(shape.built)} as readonly string[],
  stoves: ${list(stoves)} as readonly string[],
  placed: ${list(shape.placed)} as readonly string[],
} as const;
`,
  );
  writeFileSync(FILES, JSON.stringify(files, null, 1) + "\n");
  console.log(`名所 ${shape.built.join("・") || "なし"}・写っている絵 ${files.length} 枚。このあと書き出すと、表紙に入る`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
