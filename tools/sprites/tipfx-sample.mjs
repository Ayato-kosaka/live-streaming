/**
 * 応援所（`/tip`）で見せる、島の応援の配信エフェクトの**手本**（10個。短い繰り返しの動画と静止画）を作る（#1481）。
 *
 *   cd tools/sprites
 *   node tipfx-sample.mjs --out /tmp/fx-samples [--json /tmp/fx-samples.json] [--only heart,snow]
 *   # 0 = 作れて、合計が上限の内 / 1 = 作れたが上限を超えた・形が違う / 2 = 作れなかった
 *
 * **作業箱では回さない。** `.github/workflows/alert_tipfx.yml` の `samples` が回し、録画の枝に置く。
 * 置いたものを `site/public/tip/fx/` に写して PR に入れる（手本は本番と同じ描きかたから作るので、
 * 演出を直したら同じ道でもう一度作る）。
 *
 * ## 何をしているか
 *
 * - 描きかたは**本番のアラートと同じもの**（`app/alertbox/tipfx/effects.ts` の `MAKERS`。前の板の見える帯は `run.ts` の
 *   `frontTop`）。esbuild で1本にまとめてブラウザに入れ、2枚の板（後ろ・前）に描く
 * - **手本に出すのは演出だけ**: キャラ絵・貯金箱・名前・額・メッセージは描かない。顔と字の穴も開けない
 *   （穴の中身が無いので、開けると空いた所が四角く抜けて見える）。地は合成の夜の部屋（本人の顔も視聴者さんの名前も使わない）
 * - 箱は正方形（436×436 の CSS px。配信の箱の幅と同じなので、粒の大きさは配信と同じ割合）。キャラ絵の中身と字の箱は、
 *   配信でよくある大きさを置く（描かない。演出が「どこを避けて、どこに湧くか」を決めるためだけ）
 * - 時計は使わない: 1コマずつ `step` を呼ぶ（Actions の遅さでコマが飛ばない。同じ版からは同じ絵）
 * - 1本目で全部のコマの「光っている量」を数え、いちばん賑やかな区間を選ぶ。2本目でその区間を描いて、
 *   終わりと頭を `XFADE` 秒かけて重ね、継ぎ目の無い繰り返しにする。静止画は区間の中でいちばん賑やかなコマ
 * - 動画は iPhone の Safari でそのまま流せる形（H.264 main・yuv420p・faststart・音なし）。同じ箱なら同じコマから同じバイト
 *   （1本で符号化・版の名乗りなし）。箱が変わるとバイトは揺れるので、置いてある手本との比べは `alert_tipfx.yml` が
 *   バイトが違えば絵（PSNR）で行う。1本ずつ `crf` を上げて
 *   `--per-clip` バイトに収める。10個の動画と静止画の合計が `--budget`（既定 2,000,000 バイト）を超えたら 1
 *
 * 出すもの: `<id>.mp4`・`<id>.webp`（`--out` の下）と、表（`--json`。id・区間・crf・バイト）
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromePath } from "./chrome.mjs";
import { must, readArray } from "./tsread.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");

function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] != null ? process.argv[i + 1] : fallback;
}
function die(msg) {
  console.error(msg);
  process.exit(2);
}

const OUT = resolve(arg("out", join(tmpdir(), "tipfx-samples")));
const JSON_OUT = arg("json", "");
const SIZE = Number(arg("size", "360")); // 動画の1辺（px）。応援所では 132 CSS px で出す（2倍の画面で 264px）
const STILL = Number(arg("still", "240")); // 静止画の1辺（px）。並びの絵（40 CSS px）と、動きを減らす設定の画面に使う
const FPS = Number(arg("fps", "24"));
const LOOP = Number(arg("loop", "3")); // 繰り返しの長さ（秒）
const XFADE = Number(arg("xfade", "0.6")); // 継ぎ目を重ねる秒
const DUR = Number(arg("dur", "14")); // アラートが出ている秒（`Make` の dur。長く出る演出もこの中で選ぶ）
const BUDGET = Number(arg("budget", "2000000"));
const PER_CLIP = Number(arg("per-clip", "175000"));
const ESBUILD = arg("esbuild", "esbuild@0.25.0");
const only = String(arg("only", ""))
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

if (!(SIZE % 2 === 0 && SIZE >= 120)) die(`--size は 120 以上の偶数で（${SIZE}）`);

/* 表（id と名前）は site/content/tip.ts の TIP_EFFECTS から読む（ここで書き写さない）。読み口は1本（`tsread.mjs`。読み落としは 2 で止まる） */
const EFFECTS = must(
  readArray(readFileSync(join(root, "site/content/tip.ts"), "utf8"), "TIP_EFFECTS", { keys: ["id", "name", "from"], idKey: "id" }),
  "site/content/tip.ts の TIP_EFFECTS",
).map((e) => ({ id: e.id, name: e.name, from: Number(e.from) }));
const todo = only.length ? EFFECTS.filter((e) => only.includes(e.id)) : EFFECTS;
if (todo.length === 0) die(`--only に当たる演出が無い（${only.join(",")}）`);

/* ------------------------------------------------------------------ 描きかたを1本にまとめる */
const work = mkdtempSync(join(tmpdir(), "tipfx-sample-"));
const entry = join(work, "entry.ts");
writeFileSync(
  entry,
  [
    `import { MAKERS } from ${JSON.stringify(join(root, "app/alertbox/tipfx/effects.ts"))};`,
    `import { frontTop } from ${JSON.stringify(join(root, "app/alertbox/tipfx/run.ts"))};`,
    `import { faceOf } from ${JSON.stringify(join(root, "app/alertbox/season/show/faceHole.ts"))};`,
    `import { seededRandom } from ${JSON.stringify(join(root, "app/alertbox/season/plan.ts"))};`,
    `(globalThis as any).__fx = { MAKERS, frontTop, faceOf, seededRandom };`,
    "",
  ].join("\n"),
);
const bundle = join(work, "fx.js");
const eb = spawnSync(
  "npx",
  ["--yes", ESBUILD, entry, "--bundle", "--format=iife", "--platform=browser", "--target=es2020", `--outfile=${bundle}`, "--log-level=warning"],
  { encoding: "utf8", cwd: here },
);
if (eb.status !== 0) die(`esbuild で描きかたをまとめられない:\n${(eb.stderr || eb.stdout || "").slice(-800)}`);

/* ------------------------------------------------------------------ ブラウザで描く */
const exe = chromePath();
if (!exe) die("ブラウザが見つからない（CHROME か PLAYWRIGHT_BROWSERS_PATH）");
const browser = await chromium.launch({ executablePath: exe, args: ["--no-sandbox"] });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
const errs = [];
page.on("pageerror", (e) => errs.push(String(e?.message ?? e).split("\n")[0]));
await page.setContent("<!doctype html><meta charset=utf-8><body style='margin:0;background:#000'></body>");
await page.addScriptTag({ content: readFileSync(bundle, "utf8") });
const ready = await page.evaluate(() => !!globalThis.__fx?.MAKERS);
if (!ready) die(`描きかたが入らない: ${errs.join(" / ")}`);

/* 1つの演出を描いて、出すコマ（PNG）と静止画（WebP）を data URL で返す。ブラウザの中で回す */
const renderInPage = async ({ id, SIZE, STILL, FPS, LOOP, XFADE, DUR }) => {
  const { MAKERS, frontTop, faceOf, seededRandom } = globalThis.__fx;
  /* 箱（CSS px）。配信の箱の幅（436）の正方形。キャラ絵の中身と字の箱は描かない（演出の置き場を決めるためだけ） */
  const S = 436;
  const C = { x: 88, y: 40, w: 260, h: 370 };
  const T = { x: 78, y: 170, w: 280, h: 110 };
  const y0 = 0;
  const y1 = S;
  const geo = { W: S, H: S, C, F: faceOf(C), T, y0, y1, fy: frontTop(C, T, y0, y1) };
  const b = SIZE / S;
  const mk = (w, h) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  };
  const backCv = mk(SIZE, SIZE);
  const frontCv = mk(SIZE, SIZE);
  const bc = backCv.getContext("2d");
  const fc = frontCv.getContext("2d");
  /* 地: 合成の夜の部屋（暗い紫紺に、左上の暖かい明かりと右下の冷たい明かり）。応援所の画面の地（tip.css の --fx-night）と同じ色から */
  const ground = mk(SIZE, SIZE);
  {
    const g = ground.getContext("2d");
    const lin = g.createLinearGradient(0, 0, 0, SIZE);
    lin.addColorStop(0, "#2d2343");
    lin.addColorStop(1, "#1c1630");
    g.fillStyle = lin;
    g.fillRect(0, 0, SIZE, SIZE);
    const blob = (x, y, r, col) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, col);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = rg;
      g.fillRect(0, 0, SIZE, SIZE);
    };
    blob(SIZE * 0.18, SIZE * 0.14, SIZE * 0.55, "rgba(255,176,112,0.16)");
    blob(SIZE * 0.86, SIZE * 0.9, SIZE * 0.6, "rgba(120,140,255,0.12)");
  }
  const FADE = 1.2;
  const clear = () => {
    for (const c of [bc, fc]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, SIZE, SIZE);
    }
  };
  /** 光っている量（2枚の板の不透明度の和。4画素おき） */
  const lit = () => {
    let n = 0;
    for (const c of [bc, fc]) {
      const d = c.getImageData(0, 0, SIZE, SIZE).data;
      for (let i = 3; i < d.length; i += 16) n += d[i];
    }
    return n;
  };
  const run = (each) => {
    const fx = MAKERS[id](geo, seededRandom(`tipfx-sample:${id}`), DUR);
    const back = { c: bc, b, fade: 1 };
    const front = { c: fc, b, fade: 1 };
    const total = Math.floor(Math.min(fx.life, DUR) * FPS);
    for (let i = 0; i < total; i++) {
      const t = i / FPS;
      clear();
      back.fade = front.fade = 1 - Math.min(1, Math.max(0, (t - (fx.life - FADE)) / FADE));
      fx.step({ t, dt: 1 / FPS, g: geo, back, front });
      if (each(i, total) === false) break;
    }
    return total;
  };
  /* 1本目: コマごとの光の量 */
  const act = [];
  const total = run((i) => void act.push(lit()));
  const N = Math.round(LOOP * FPS);
  const D = Math.round(XFADE * FPS);
  if (total < N + D) return { error: `演出が短すぎる（${total} コマ < ${N + D}）` };
  let best = -1;
  let start = 0;
  let sum = 0;
  for (let i = 0; i < total; i++) {
    sum += act[i];
    if (i >= N + D) sum -= act[i - N - D];
    if (i >= N + D - 1 && sum > best) {
      best = sum;
      start = i - (N + D) + 1;
    }
  }
  /* 2本目: 区間のコマを地に重ねて持つ */
  const kept = [];
  run((i) => {
    if (i < start) return;
    if (i >= start + N + D) return false;
    const f = mk(SIZE, SIZE);
    const g = f.getContext("2d");
    g.drawImage(ground, 0, 0);
    g.drawImage(backCv, 0, 0);
    g.drawImage(frontCv, 0, 0);
    kept.push(f);
  });
  /* 出すコマ: 頭の D コマに、区間の終わりの続き（N〜N+D）を薄めながら重ねる。最後のコマ → 最初のコマが続きになる */
  const out = [];
  const o = mk(SIZE, SIZE);
  const og = o.getContext("2d");
  for (let i = 0; i < N; i++) {
    og.globalAlpha = 1;
    og.drawImage(kept[i], 0, 0);
    if (i < D) {
      og.globalAlpha = 1 - i / D;
      og.drawImage(kept[N + i], 0, 0);
    }
    out.push(o.toDataURL("image/png"));
  }
  /* 静止画: 区間の中で、いちばん賑やかなコマ（重ねていない所から） */
  let si = start + D;
  for (let i = start + D; i < start + N; i++) if (act[i] > act[si]) si = i;
  const s = mk(STILL, STILL);
  const sg = s.getContext("2d");
  sg.imageSmoothingQuality = "high";
  sg.drawImage(kept[si - start], 0, 0, STILL, STILL);
  return { frames: out, still: s.toDataURL("image/webp", 0.82), start, total, stillAt: si, life: total / FPS };
};

mkdirSync(OUT, { recursive: true });
const rows = [];
let bad = 0;
for (const e of todo) {
  const r = await page.evaluate(renderInPage, { id: e.id, SIZE, STILL, FPS, LOOP, XFADE, DUR });
  if (r.error) {
    console.log(`${e.id}: 作れなかった（${r.error}）`);
    rows.push({ id: e.id, name: e.name, error: r.error });
    bad = 2;
    continue;
  }
  const dir = join(work, e.id);
  mkdirSync(dir, { recursive: true });
  r.frames.forEach((u, i) => writeFileSync(join(dir, `f${String(i).padStart(4, "0")}.png`), Buffer.from(u.split(",")[1], "base64")));
  const still = join(OUT, `${e.id}.webp`);
  writeFileSync(still, Buffer.from(r.still.split(",")[1], "base64"));
  const mp4 = join(OUT, `${e.id}.mp4`);
  let crf = 26;
  let bytes = Infinity;
  for (; crf <= 40; crf += 2) {
    const ff = spawnSync(
      "ffmpeg",
      [
        "-y", "-loglevel", "error",
        "-framerate", String(FPS), "-i", join(dir, "f%04d.png"),
        /* 同じ箱なら同じコマから同じバイトにする（1本で符号化し、版の名乗りを書かない。並べて符号化すると、
           同じ箱でもバイトが毎回変わった）。別の箱どうしではそれでも揺れる（2026-12-02 の3回目と4回目の run で 38〜56 dB） */
        "-c:v", "libx264", "-threads", "1", "-profile:v", "main", "-preset", "slow", "-tune", "animation",
        "-crf", String(crf), "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an",
        "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:v", "+bitexact",
        mp4,
      ],
      { encoding: "utf8" },
    );
    if (ff.status !== 0) die(`ffmpeg が落ちた（${e.id}）: ${(ff.stderr || "").slice(-400)}`);
    bytes = statSync(mp4).size;
    if (bytes <= PER_CLIP) break;
  }
  /* 書き出しの形を確かめる（iPhone の Safari で流せる形か） */
  const pr = spawnSync(
    "ffprobe",
    ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,profile,pix_fmt,width,height,nb_frames:format=duration", "-of", "json", mp4],
    { encoding: "utf8" },
  );
  const info = JSON.parse(pr.stdout || "{}");
  const st = info.streams?.[0] ?? {};
  const audio = spawnSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", mp4], { encoding: "utf8" }).stdout.trim();
  const shapeOk = st.codec_name === "h264" && st.profile === "Main" && st.pix_fmt === "yuv420p" && st.width === SIZE && st.height === SIZE && !audio;
  if (!shapeOk) bad = Math.max(bad, 1);
  const row = {
    id: e.id,
    name: e.name,
    from: e.from,
    window: [+(r.start / FPS).toFixed(2), +((r.start + Math.round(LOOP * FPS)) / FPS).toFixed(2)],
    life: +r.life.toFixed(2),
    stillAt: +(r.stillAt / FPS).toFixed(2),
    crf,
    seconds: +Number(info.format?.duration ?? 0).toFixed(2),
    mp4: bytes,
    webp: statSync(still).size,
    shape: shapeOk ? "ok" : `${st.codec_name}/${st.profile}/${st.pix_fmt}/${st.width}x${st.height}${audio ? "/音あり" : ""}`,
  };
  rows.push(row);
  console.log(
    `${e.id}: 区間 ${row.window[0]}〜${row.window[1]}秒（演出 ${row.life}秒）・crf ${crf}・動画 ${bytes.toLocaleString()} B・静止画 ${row.webp.toLocaleString()} B・形 ${row.shape}`,
  );
}
await browser.close();
rmSync(work, { recursive: true, force: true });

const sum = rows.reduce((s, r) => s + (r.mp4 || 0) + (r.webp || 0), 0);
const over = sum > BUDGET;
if (over) bad = Math.max(bad, 1);
console.log(`合計 ${sum.toLocaleString()} B（上限 ${BUDGET.toLocaleString()} B）${over ? " ← 超えた" : ""}`);
if (errs.length) console.log(`ページの例外: ${errs.slice(0, 3).join(" / ")}`);
if (JSON_OUT) {
  mkdirSync(dirname(resolve(JSON_OUT)), { recursive: true });
  writeFileSync(JSON_OUT, JSON.stringify({ size: SIZE, still: STILL, fps: FPS, loop: LOOP, xfade: XFADE, budget: BUDGET, total: sum, rows }, null, 2));
}
process.exit(errs.length ? Math.max(bad, 1) : bad);
