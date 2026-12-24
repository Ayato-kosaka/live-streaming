/**
 * 物語の**思い出の場面の写真**（物語の仕様 `docs/island-game-v4-story.md` VS-4「写真1枚」）の確かめ。
 * 台本（`site/components/game/v4/story/script.ts` の `Memory.photo`）・写真のファイル（`site/public/game/story/`）・
 * 画面（`MemoryCard.tsx`・`story4.css`）が、写真の決まり（`MEMORY_PHOTO`）どおりに揃っているかを見る。
 *
 *     node site/selftest/story_photo_selftest.mjs
 *     BREAK=big node site/selftest/story_photo_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は5本）
 *
 *  1. photo  思い出の場面（台本の `memory:` の手順。数は台本から数え、ここに書かない）は、どれも写真を持つか、
 *            写真がまだ無い場面の表に載っている。両方は無い（写真を足したら表から外す）。表に台本に無い場面が無い。
 *            **表が空になれば「全部の場面に写真がある」**。表は、メインの章とほったらかしパンは下の `NO_PHOTO_YET`、
 *            中身の物語（決定の記録 0092）は撮る一覧 `tools/game/story/photos.tsv` の状態「まだ」の行（場面は
 *            `<物語の id>#<その物語の何番目の思い出の場面か>`）。一覧の行の動画と秒は、台本の場面と同じであること
 *  2. path   写真の道は `/game/story/memory-<場面の id>.webp`（`memory:c1` なら `/game/story/memory-c1.webp`）。
 *            中身の物語の場面の id の `:` と `.` は `-` に置き換える（`memory:recipe:ajillo.3` なら `memory-recipe-ajillo-3.webp`）
 *  3. file   写真のファイルが `site/public` の下に在り、WebP で、横が `MEMORY_PHOTO.w`（960px）・縦が 16:9 から 4:3 まで、
 *            `MEMORY_PHOTO.maxBytes`（120KB）以下。決まりの数そのものも 960×540・縦 720 まで・120KB
 *  4. card   画面が写真を出す: 再生のボタンの中に `<img src={m.photo}>` と再生の印が在り、`<img>` に `width`・`height`、
 *            枠（`.st4-mem-frame`）が 16:9 で先に場所を取る（読み込みが遅くても字が跳ねない）
 *  5. repo   写真の置き場（`site/public/game/story/`）に、どの場面も指さないファイルが無い（撮った元の PNG を置かない）
 *
 * 台本は**その場で tsc に通して**読む（`story_script_selftest.mjs` と同じ手。写しを置かない）。画面の部品は字だけを見る。
 * WebP は頭（RIFF と VP8 / VP8L / VP8X の欄）だけを読んで大きさを出す（絵として開けるかは、撮った人が一覧の画像で目で見る）。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 写真がまだ1枚も無いうちも足が空回りしないよう、**全部の場面に写真を持たせた写し**（偽の WebP を一時の置き場に作る）を
 * 組み、それが全部の足を通ることを先に見る。下の `CONTROLS` は、その写しから守りを1つずつ外し、狙った足だけが落ちて
 * ほかの足は通ることを見る。`BREAK=<名前>` を渡すと、その写しだけで回して終了コード 1 を返す。**どの足にも対照がある。**
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
const STORY_DIR = join(SITE, "components", "game", "v4", "story");
const PUBLIC = join(SITE, "public");
/** 写真の公開の道の頭と、置き場 */
const URL_DIR = "/game/story/";
const PHOTO_DIR = join(PUBLIC, "game", "story");

/**
 * **写真がまだ無い場面**（場面の id。`memory:` を除いたもの）。写真を足したら、ここから外す。空になれば全部の場面に写真がある。
 * 2026-12-22 に c3・c5g・c5p・c6・bread3 と中身の物語の 45 場面へ、公開のあやと島カードと配信のコマから入れた（出所は
 * `tools/game/story/memory_photos.tsv`）。残りは、その場面に合う写真がまだ無い（YouTube のその配信の画を出す）
 */
const NO_PHOTO_YET = ["c1", "c2", "c4", "c7", "c8", "c9", "bread1", "bread2"];

/** 中身の物語の思い出の場面の手順の id（`memory:<物語の id>.<番号>`） */
const ITEM_MEMORY = /^memory:((?:recipe|trip|dish|landmark|pet):[a-z0-9][a-z0-9-]*)\.(\d+)$/;
/** 撮る一覧（`tools/game/story/photos.tsv`。`#` の行と見出しを除く）。場面 → { 動画, 秒, 状態 } */
const SHOTS = new Map(
  readFileSync(join(SITE, "..", "tools", "game", "story", "photos.tsv"), "utf8").split("\n")
    .filter((l) => l && !l.startsWith("#") && !l.startsWith("場面\t"))
    .map((l) => l.split("\t"))
    .map((c) => [c[0], { video: c[3], at: Number(c[5]), state: c[8] }]),
);

/**
 * 中身の物語の思い出の場面を、撮る一覧の場面（`<物語の id>#<何番目>`）に当てる。番号は物語ごとに手順の番号の小さい順。
 * @param {object} steps 台本の手順
 * @return {{id: string, shot: string, video: string, at: number}[]} 場面（id は `memory:` を除いたもの）
 */
function itemScenes(steps) {
  const by = new Map();
  for (const [id, s] of Object.entries(steps)) {
    const m = ITEM_MEMORY.exec(id);
    if (!m || s.kind !== "memory") continue;
    by.set(m[1], [...(by.get(m[1]) ?? []), { n: Number(m[2]), id: id.slice("memory:".length), video: s.memory.video, at: s.memory.at }]);
  }
  const out = [];
  for (const [story, list] of by) {
    list.sort((a, b) => a.n - b.n).forEach((x, i) => out.push({ id: x.id, shot: `${story}#${i + 1}`, video: x.video, at: x.at }));
  }
  return out;
}

/**
 * 写真がまだ無い場面の表（メインの章とパンは `NO_PHOTO_YET`、中身の物語は撮る一覧の「まだ」の行）。
 * @param {object} steps 台本の手順
 * @param {Map<string, {video: string, at: number, state: string}>} shots 撮る一覧
 * @return {string[]} 場面の id
 */
const pendingOf = (steps, shots) => [...NO_PHOTO_YET, ...itemScenes(steps).filter((x) => shots.get(x.shot)?.state === "まだ").map((x) => x.id)];

const LEGS = ["photo", "path", "file", "card", "repo"];

/* ======================================================= 台本を読む */

/**
 * 台本をその場で tsc に通して読む（`script.ts` が読むのは `say4.ts` と、その先の `terms4.ts` だけ）。
 * @return {Promise<object>} `script.ts` の export
 */
async function compileScript() {
  const dir = mkdtempSync(join(tmpdir(), "story-photo-"));
  writeFileSync(join(dir, "script.ts"), readFileSync(join(STORY_DIR, "script.ts"), "utf8").replace('from "../say4"', 'from "./say4.js"'));
  /* 台本が読むのは、頼みの文の表（`say4.ts`）と、それが読む用語の表（`terms4.ts`） */
  writeFileSync(join(dir, "say4.ts"), readFileSync(join(STORY_DIR, "..", "say4.ts"), "utf8").replace('from "./terms4"', 'from "./terms4.js"'));
  writeFileSync(join(dir, "terms4.ts"), readFileSync(join(STORY_DIR, "..", "terms4.ts"), "utf8"));
  execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--outDir", dir, join(dir, "say4.ts"), join(dir, "script.ts")],
    { stdio: "inherit" },
  );
  return import(pathToFileURL(join(dir, "script.js")).href);
}

const M = await compileScript();
const CARD = readFileSync(join(STORY_DIR, "MemoryCard.tsx"), "utf8");
const CSS = readFileSync(join(STORY_DIR, "story4.css"), "utf8");

/* ======================================================= WebP の頭を読む */

/**
 * WebP の頭から大きさを読む。WebP でなければ null。
 * @param {Buffer} b ファイルの中身
 * @return {{w: number, h: number} | null} 横と縦
 */
function webpSize(b) {
  if (b.length < 30 || b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return null;
  if (b.readUInt32LE(4) + 8 !== b.length) return null;
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8 ") {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  }
  if (kind === "VP8L") {
    if (b[20] !== 0x2f) return null;
    const bits = b.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (kind === "VP8X") return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  return null;
}

/**
 * 偽の WebP（頭だけ正しい VP8。対照の写しに置く）。
 * @param {number} w 横
 * @param {number} h 縦
 * @param {number} pad 中身の後ろに足す長さ（大きさの見張りの対照）
 * @return {Buffer} ファイルの中身
 */
function fakeWebp(w, h, pad = 0) {
  const body = Buffer.alloc(10 + 64 + pad + ((64 + pad) % 2));
  body.set([0x10, 0x02, 0x00, 0x9d, 0x01, 0x2a], 0);
  body.writeUInt16LE(w, 6);
  body.writeUInt16LE(h, 8);
  const head = Buffer.alloc(20);
  head.write("RIFF", 0, "ascii");
  head.writeUInt32LE(12 + body.length, 4);
  head.write("WEBP", 8, "ascii");
  head.write("VP8 ", 12, "ascii");
  head.writeUInt32LE(body.length, 16);
  return Buffer.concat([head, body]);
}

/* ======================================================= 見る */

/** 字の中の、`start` で始まる {} の塊（CSS の1つの決まり）を返す。無ければ "" */
function cssBlock(css, start) {
  const at = css.indexOf(`${start} {`);
  if (at < 0) return "";
  return css.slice(at, css.indexOf("}", at) + 1);
}

/**
 * 1つの写し（台本の手順・写真の決まり・写真がまだ無い場面・置き場・画面の字）を見る。
 * @param {{steps: object, photo: object, pending: string[], dir: string, card: string, css: string}} w 写し
 * @return {Record<string, string[]>} 足ごとの落ちたところ
 */
function check(w) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, what) => {
    if (!cond) bad[leg].push(what);
  };
  const scenes = Object.entries(w.steps)
    .filter(([, s]) => s.kind === "memory")
    .map(([id, s]) => ({ id: id.slice("memory:".length), photo: s.memory.photo }));

  /* 1. photo */
  {
    ok("photo", scenes.length > 0, "台本に思い出の場面が1つも無い");
    const pending = new Set(w.pending);
    ok("photo", pending.size === w.pending.length, "写真がまだ無い場面の表に、同じ場面が2回ある");
    for (const s of scenes) {
      const has = typeof s.photo === "string" && s.photo.length > 0;
      ok("photo", has || pending.has(s.id), `memory:${s.id} に写真が無い（写真を足すか、まだなら NO_PHOTO_YET に載せる）`);
      ok("photo", !(has && pending.has(s.id)), `memory:${s.id} は写真があるのに NO_PHOTO_YET に載っている（表から外す）`);
    }
    const ids = new Set(scenes.map((s) => s.id));
    for (const id of pending) ok("photo", ids.has(id), `NO_PHOTO_YET の ${id} が台本の思い出の場面に無い`);
    /* 中身の物語の場面は、撮る一覧の行と動画・秒が同じ（一覧の時刻で撮ると、台本と違う場面の写真になる） */
    for (const x of itemScenes(w.steps)) {
      const row = w.shots.get(x.shot);
      ok("photo", !!row, `memory:${x.id} が撮る一覧（photos.tsv）に無い（場面 ${x.shot}）`);
      if (row) ok("photo", row.video === x.video && row.at === x.at, `memory:${x.id} の撮る一覧の行 ${x.shot} が ${row.video}・${row.at} 秒（台本は ${x.video}・${x.at} 秒）`);
    }
  }

  const withPhoto = scenes.filter((s) => typeof s.photo === "string" && s.photo.length > 0);
  const wantUrl = (id) => `${URL_DIR}memory-${id.replace(/[:.]/g, "-")}.webp`;

  /* 2. path */
  for (const s of withPhoto) ok("path", s.photo === wantUrl(s.id), `memory:${s.id} の写真の道 ${s.photo}（${wantUrl(s.id)} のはず）`);

  /* 3. file（道の形が正しいものだけ。道の誤りは path の足が言う） */
  {
    const P = w.photo;
    ok("file", P.w === 960 && P.h === 540 && P.maxH === 720 && P.maxBytes <= 120 * 1024, `写真の決まりの数が 960×540・縦 720 まで・120KB でない（${JSON.stringify(P)}）`);
    for (const s of withPhoto.filter((x) => x.photo.startsWith(URL_DIR) && /^[\w-]+\.webp$/.test(x.photo.slice(URL_DIR.length)))) {
      const file = join(w.dir, s.photo.slice(URL_DIR.length));
      if (!existsSync(file)) {
        ok("file", false, `memory:${s.id} の写真のファイルが無い（site/public${s.photo}）`);
        continue;
      }
      const b = readFileSync(file);
      const size = webpSize(b);
      ok("file", size !== null, `memory:${s.id} の写真が WebP でない`);
      if (size) ok("file", size.w === P.w && size.h >= P.h && size.h <= P.maxH, `memory:${s.id} の写真が ${size.w}×${size.h}（横 ${P.w}・縦 ${P.h}〜${P.maxH}）`);
      ok("file", b.length <= P.maxBytes, `memory:${s.id} の写真が ${Math.ceil(b.length / 1024)}KB（${P.maxBytes / 1024}KB まで）`);
    }
  }

  /* 4. card */
  {
    const c = w.card;
    const at = c.indexOf("onClick={() => setPlay(true)}");
    const button = at < 0 ? "" : c.slice(c.lastIndexOf("<button", at), c.indexOf("</button>", at));
    ok("card", button.includes("src={m.photo}") && /<img\b/.test(button), "再生のボタンの中に、写真（<img src={m.photo}>）が無い");
    ok("card", /<svg\b/.test(button), "再生のボタンの中に、再生の印が無い");
    const img = /<img\b[^>]*>/.exec(button)?.[0] ?? "";
    ok("card", img.includes("width={MEMORY_PHOTO.w}") && img.includes("height={MEMORY_PHOTO.h}"), "写真の <img> に width・height が無い（読み込みのあいだ場所を取らない）");
    ok("card", /aspect-ratio:\s*16\s*\/\s*9/.test(cssBlock(w.css, ".st4-mem-frame")), "枠（.st4-mem-frame）が 16:9 で先に場所を取っていない");
    ok("card", /object-fit:/.test(cssBlock(w.css, ".st4-mem-photo")), "写真（.st4-mem-photo）が枠に収まる決まりを持たない");
  }

  /* 5. repo */
  {
    const used = new Set(withPhoto.map((s) => s.photo.slice(URL_DIR.length)));
    const files = existsSync(w.dir) ? readdirSync(w.dir).filter((f) => statSync(join(w.dir, f)).isFile()) : [];
    for (const f of files) ok("repo", used.has(f), `写真の置き場に、どの場面も指さないファイル ${f} がある（撮った元の PNG は置かない）`);
  }

  return bad;
}

/* ======================================================= 写しを組む */

/** 本物の写し（台本・置き場・画面の字そのまま） */
const real = () => ({ steps: M.STEPS, photo: M.MEMORY_PHOTO, pending: pendingOf(M.STEPS, SHOTS), shots: SHOTS, dir: PHOTO_DIR, card: CARD, css: CSS });

const temps = [];

/**
 * 全部の場面に写真を持たせた写し（偽の WebP を一時の置き場に作る）。`edit` で守りを1つ外す。
 * @param {(w: object) => void} [edit] 写しを書き換える
 * @return {object} 写し
 */
function full(edit) {
  const dir = mkdtempSync(join(tmpdir(), "story-photo-dir-"));
  temps.push(dir);
  const steps = JSON.parse(JSON.stringify(M.STEPS));
  for (const [id, s] of Object.entries(steps)) {
    if (s.kind !== "memory") continue;
    const sid = id.slice("memory:".length).replace(/[:.]/g, "-");
    s.memory.photo = `${URL_DIR}memory-${sid}.webp`;
    writeFileSync(join(dir, `memory-${sid}.webp`), fakeWebp(960, sid.startsWith("bread") ? 720 : 540));
  }
  const w = { steps, photo: { ...M.MEMORY_PHOTO }, pending: [], shots: SHOTS, dir, card: CARD, css: CSS };
  if (edit) edit(w);
  return w;
}

/** 字を1か所だけ置き換える（書き換える字が1か所でなければ落とす） */
function swap(src, from, to, name) {
  const n = src.split(from).length - 1;
  if (n !== 1) throw new Error(`対照 ${name}: 書き換える字が ${n} か所（1か所のはず）`);
  return src.replace(from, to);
}

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, 写しを書き換える] */
const CONTROLS = [
  /* 第2話の写真を消し、まだ無い場面の表にも載せない */
  ["missing", "photo", (w) => { delete w.steps["memory:c2"].memory.photo; rmSync(join(w.dir, "memory-c2.webp")); }],
  /* 写真を足したのに、まだ無い場面の表に残す */
  ["stale", "photo", (w) => { w.pending = ["c3"]; }],
  /* 撮る一覧の行の時刻が、台本の場面とずれる（中身の物語） */
  ["shot-at", "photo", (w) => { w.shots = new Map(w.shots); w.shots.set("trip:sofia#1", { ...w.shots.get("trip:sofia#1"), at: 2000 }); }],
  /* 第2話が第1話の写真を指す（第2話のファイルは置かない） */
  ["name", "path", (w) => { w.steps["memory:c2"].memory.photo = `${URL_DIR}memory-c1.webp`; rmSync(join(w.dir, "memory-c2.webp")); }],
  /* 120KB を超える写真 */
  ["big", "file", (w) => { writeFileSync(join(w.dir, "memory-c4.webp"), fakeWebp(960, 540, 120 * 1024)); }],
  /* 横 1280 の写真（縮めずに置いた） */
  ["wide", "file", (w) => { writeFileSync(join(w.dir, "memory-c5g.webp"), fakeWebp(1280, 720)); }],
  /* 名前だけ .webp の PNG */
  ["png-as-webp", "file", (w) => { writeFileSync(join(w.dir, "memory-c6.webp"), Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)])); }],
  /* 写真の <img> から height を外す */
  ["no-height", "card", (w) => { w.card = swap(w.card, " height={MEMORY_PHOTO.h}", "", "no-height"); }],
  /* 枠の 16:9 を外す */
  ["no-ratio", "card", (w) => { w.css = swap(w.css, "  aspect-ratio: 16 / 9;\n  overflow: hidden;", "  overflow: hidden;", "no-ratio"); }],
  /* 撮った元の PNG を置き場に残す */
  ["raw-png", "repo", (w) => { writeFileSync(join(w.dir, "memory-c7.png"), Buffer.alloc(64)); }],
];

/* ======================================================= 回す */

function show(bad) {
  for (const leg of LEGS) {
    if (!bad[leg].length) console.log(`ok  ${leg}`);
    else for (const x of bad[leg]) console.log(`✕  ${leg}: ${x}`);
  }
}

const cleanup = () => {
  for (const d of temps) rmSync(d, { recursive: true, force: true });
};

const BREAK = process.env.BREAK || "";
if (BREAK) {
  const ctl = CONTROLS.find((c) => c[0] === BREAK);
  if (!ctl) {
    console.log(`BREAK=${BREAK} は無い（${CONTROLS.map((c) => c[0]).join(" / ")}）`);
    process.exit(2);
  }
  const bad = check(full(ctl[2]));
  cleanup();
  show(bad);
  const failed = LEGS.filter((l) => bad[l].length);
  console.log(`BREAK=${BREAK}: 落ちた足 ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`);
  process.exit(failed.length ? 1 : 0);
}

let fails = 0;
const clean = check(real());
show(clean);
if (LEGS.some((l) => clean[l].length)) fails++;

const all = check(full());
const allFailed = LEGS.filter((l) => all[l].length);
console.log(`[全部の場面に写真を持たせた写し] ${allFailed.length ? `✕ 落ちた足: ${allFailed.join("・")}` : "○ 全部の足を通る"}`);
if (allFailed.length) {
  show(all);
  fails++;
}

const covered = new Set(CONTROLS.map((c) => c[1]));
for (const leg of LEGS) {
  if (!covered.has(leg)) {
    console.log(`✕ 足 ${leg} に対照が無い`);
    fails++;
  }
}
for (const ctl of CONTROLS) {
  const bad = check(full(ctl[2]));
  const failed = LEGS.filter((l) => bad[l].length);
  const only = failed.length === 1 && failed[0] === ctl[1];
  console.log(`[対照] BREAK=${ctl[0]} → ${only ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  if (!only) fails++;
}
cleanup();

const scenes = Object.values(M.STEPS).filter((s) => s.kind === "memory");
const shot = scenes.filter((s) => s.memory.photo).length;
console.log(`思い出の場面 ${scenes.length}・写真あり ${shot}・まだ ${pendingOf(M.STEPS, SHOTS).length}。足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本`);
if (fails) {
  console.log("落ちた");
  process.exit(1);
}
console.log("思い出の場面の写真が、台本・置き場・画面で揃っている");
