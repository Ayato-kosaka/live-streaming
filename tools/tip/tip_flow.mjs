/**
 * 島の投げ銭の通し（`tip_e2e.mjs`）の ¥1,000 の回を、**応援してから配信の画面にアラートが出るまで**の1本
 * （`flow.mp4`・H.264）にする。左にスマホの幅（390px）の `/tip`、右に同じ時刻の配信の画面のアラート。
 * 字幕は入れない。左上に小さく「テストの支払い」とだけ入れる。
 *
 *   node tools/tip/tip_flow.mjs /tmp/tip-e2e         # 回すのは Actions（tip_e2e.yml の e2e の job、通しの次の段）。作業箱では回さない
 *   node tools/tip/tip_flow.mjs /tmp/tip-e2e --dry   # ffmpeg を呼ばずに、切る区間とコマの並びだけ出す
 *
 * 読むもの: `<OUT>/pub/result.json` の `flow`（区切りの時刻。epoch ms）と、`<OUT>/flow/{tip,alert}/frames.json`
 * （コマと、届いた時刻。epoch 秒）。書くもの（公開の枝に載る）: `<OUT>/pub/flow.mp4`・確かめのコマ
 * `flow-<番号>-<場面>.png`・`flow.json`（長さ・大きさ・確かめのコマの時刻）。
 *
 * ## 時刻の揃えかた
 *
 * 2本とも、**コマが届いた壁の時計**で並べる。`/tip` の面が来た時刻（`opened`）から `end` までを 1/30 秒ずつ刻み、
 * 刻みごとに「その時刻までに届いたいちばん新しいコマ」を当てる（`tools/sprites/alert-record.mjs` と同じ）。
 * 左右は同じ刻みを使うので、同じ行のコマは同じ時刻になる。
 *
 * Playwright の録画（`tip.webm`・`alert.webm`）からは切らない。あれは速く届いたコマも1枚を 1/25 秒に数えて書くので
 * （playwright-core 1.56 の `videoRecorder.js`: `Math.max(1, Math.round(fps * durationSec))`）、演出の山ほど間延びし、
 * 録画の頭からの秒では2本の時刻がずれる。
 *
 * 右の面の左下の時計（アラートの面に足してある JST。`tip_e2e.mjs` の `alertWatch`）は、そのコマが描かれた本当の時刻。
 * 確かめのコマごとに、その時刻に出ているはずの JST を `flow.json` に並べる（見比べれば、ずれていないかが分かる）。
 *
 * ## 映さないもの
 *
 * 支払いの画面の欄（カード番号・期限・CVC・メール・名義）は、撮る前にブラウザの中で欄の場所を塗ってある（`tip_e2e.mjs` の
 * `stripeVeil`）。ここでは足しも消しもしない。試しの人の名前は架空（「案内鳥のためし」）。
 *
 * 終了コード: 0=書けた / 1=書けたが条件に外れる（20MB を超えた・確かめのコマが撮れない）/ 2=書けなかった
 */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const OUT = process.argv.slice(2).find((a) => !a.startsWith("--")) || process.env.TIP_E2E_OUT || "/tmp/tip-e2e";
const DRY = process.argv.includes("--dry");
const PUB = join(OUT, "pub");
const FLOW = join(OUT, "flow");
const FPS = 30;
/** あやとの決め（1分前後・20MB 以下）。長すぎるのは区切りの時刻がおかしいので、書かずに止める */
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_SEC = 120;
/** 並べかた（px）。大きさは撮った面のまま（`tip_e2e.mjs` の PHONE_VIEW・ALERT_VIEW）。引き伸ばさない */
const PHONE = { w: 390, h: 844 };
const ALERT = { w: 432, h: 768 };
const PAD = 16;
const TOP = 36;
const W = PAD + PHONE.w + PAD + ALERT.w + PAD;
const H = TOP + PHONE.h + PAD;
const LABEL = "テストの支払い";
const BG = "0x1c2127";

const say = (s) => console.log(`[tip-flow] ${s}`);
const die = (code, s) => {
  say(s);
  process.exit(code);
};
const jst = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(11, 22);

/* JPEG の頭（SOF）から縦横を読む（`tools/sprites/alert-record.mjs` と同じ）。screencast が縮めて送ってきたら、引き伸ばして粗くなる */
function jpegSize(path) {
  const buf = readFileSync(path);
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) {
      i++;
      continue;
    }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return `${buf.readUInt16BE(i + 7)}x${buf.readUInt16BE(i + 5)}`;
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return "読めない";
}

/* ---------------------------------------------------------------- 区間 */

let result;
try {
  result = JSON.parse(readFileSync(join(PUB, "result.json"), "utf8"));
} catch {
  die(2, `result.json が読めない（${join(PUB, "result.json")}。通しが始まる前に止まった）`);
}
const flow = result.flow;
const m = flow?.marks ?? {};
if (!flow) die(2, "¥1,000 の回まで進まなかった（result.json に flow が無い）");
if (!m.opened || !m.end) die(2, `¥1,000 の回が終わりまで撮れていない（${m.opened ? "終わり" : "開いた時刻"}が無い。止まった理由は result.json の stopped）`);
const S = m.opened;
const E = m.end;
const span = (E - S) / 1000;
if (!(span > 5) || span > MAX_SEC) die(2, `区間の長さがおかしい（${span.toFixed(1)}秒）`);

function frames(side) {
  try {
    const rows = JSON.parse(readFileSync(join(FLOW, side, "frames.json"), "utf8"));
    return Array.isArray(rows) ? rows.filter((r) => typeof r?.f === "string" && Number.isFinite(r?.t)) : [];
  } catch {
    return [];
  }
}
const sides = { tip: frames("tip"), alert: frames("alert") };
for (const [k, rows] of Object.entries(sides)) {
  const inside = rows.filter((r) => r.t * 1000 >= S && r.t * 1000 <= E).length;
  if (rows.length < 10 || inside < 5) die(2, `${k} のコマが足りない（全部 ${rows.length}枚・区間の中 ${inside}枚）`);
}

/* ---------------------------------------------------------------- 刻みに並べる */

const n = Math.round(span * FPS) + 1;
/** 刻みごとに、その時刻までに届いたいちばん新しいコマへの symlink を置く。区間の頭より前に届いたコマが無い刻みは、最初のコマで埋めて数える */
function lay(side) {
  const rows = sides[side];
  const dir = join(FLOW, `seq-${side}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  let src = 0;
  let early = 0;
  const used = new Set();
  for (let i = 0; i < n; i++) {
    const t = S / 1000 + i / FPS;
    while (src + 1 < rows.length && rows[src + 1].t <= t + 1e-6) src++;
    if (rows[src].t > t + 1e-6) early++;
    used.add(src);
    symlinkSync(join(FLOW, side, rows[src].f), join(dir, `${String(i).padStart(6, "0")}.jpg`));
  }
  const size = jpegSize(join(FLOW, side, rows[Math.floor(rows.length / 2)].f));
  return { dir, used: used.size, early, size };
}
const seq = { tip: lay("tip"), alert: lay("alert") };
say(
  `区間 ${jst(S)}〜${jst(E)} JST（${span.toFixed(1)}秒・${n}コマ）・` +
    `/tip ${seq.tip.used}枚 ${seq.tip.size}・アラート ${seq.alert.used}枚 ${seq.alert.size}` +
    (seq.tip.early || seq.alert.early ? `・頭を最初のコマで埋めた刻み /tip ${seq.tip.early}・アラート ${seq.alert.early}` : "")
);

/* ---------------------------------------------------------------- 書体 */

/** 日本語の書体（Playwright の --with-deps と ffmpeg.sh が入れる IPA ゴシック）。無ければ字が豆腐になるので止める */
function fontFile() {
  const r = spawnSync("fc-match", ["-f", "%{file}", "IPAGothic:lang=ja"], { encoding: "utf8" });
  const f = String(r.stdout ?? "").trim();
  if (f && existsSync(f) && /ipa|gothic|cjk|noto.*jp/i.test(f)) return f;
  return ["/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", "/usr/share/fonts/truetype/fonts-japanese-gothic.ttf"].find((p) => existsSync(p)) ?? null;
}
const font = fontFile();
if (!font) die(2, "日本語の書体が無い（fonts-ipafont-gothic）。左上の「テストの支払い」が書けない");
const labelFile = join(FLOW, "label.txt");
writeFileSync(labelFile, LABEL);

/* ---------------------------------------------------------------- 書き出し */

const out = join(PUB, "flow.mp4");
const graph = [
  `[0:v]scale=${PHONE.w}:${PHONE.h},setsar=1[l]`,
  `[1:v]scale=${ALERT.w}:${ALERT.h},setsar=1[r]`,
  `color=c=${BG}:s=${W}x${H}:r=${FPS}[bg]`,
  `[bg][l]overlay=${PAD}:${TOP}:shortest=1[a]`,
  `[a][r]overlay=${PAD * 2 + PHONE.w}:${TOP + (PHONE.h - ALERT.h) / 2}:shortest=1[b]`,
  `[b]drawtext=fontfile=${font}:textfile=${labelFile}:x=${PAD}:y=9:fontsize=15:fontcolor=white@0.92:box=1:boxcolor=black@0.35:boxborderw=5,format=yuv420p[v]`,
].join(";");
/* スマホでそのまま再生できる形（H.264 main / yuv420p / faststart / 音なし。`alert-record.mjs` と同じ） */
const encArgs = (crf) => [
  "-y", "-loglevel", "error",
  "-framerate", String(FPS), "-i", join(seq.tip.dir, "%06d.jpg"),
  "-framerate", String(FPS), "-i", join(seq.alert.dir, "%06d.jpg"),
  "-filter_complex", graph, "-map", "[v]",
  "-r", String(FPS),
  "-c:v", "libx264", "-profile:v", "main", "-preset", "medium", "-crf", String(crf),
  "-an", "-movflags", "+faststart",
  out,
];

if (DRY) {
  say(`書体 ${font}`);
  say(`ffmpeg ${encArgs(20).join(" ")}`);
  process.exit(0);
}

/* 20MB を超えたら、粗くして書き直す（区間が長い日に備える。ふだんは 1回目で収まる） */
let crf = null;
let bytes = 0;
for (const c of [20, 24, 28, 32]) {
  rmSync(out, { force: true });
  const r = spawnSync("ffmpeg", encArgs(c), { stdio: "inherit" });
  if (r.status !== 0 || !existsSync(out)) die(2, `ffmpeg で書けなかった（crf ${c}）`);
  bytes = statSync(out).size;
  crf = c;
  if (bytes <= MAX_BYTES) break;
  say(`crf ${c} で ${(bytes / 1048576).toFixed(1)}MB。粗くして書き直す`);
}

const probe = spawnSync(
  "ffprobe",
  ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,profile,width,height,pix_fmt:format=duration", "-of", "json", out],
  { encoding: "utf8" }
);
let info = {};
try {
  const j = JSON.parse(probe.stdout);
  info = { ...(j.streams?.[0] ?? {}), duration: Number(j.format?.duration) };
} catch {
  /* ffprobe が読めない。下で条件に外れる */
}

/* ---------------------------------------------------------------- 確かめのコマ */

/** 場面ごとに1コマ。`at` は壁の時計（epoch ms）。右の面の時計は、この時刻の JST を出しているはず */
const scenes = [
  ["1-start", "開いた面", m.form ?? m.opened, 700],
  ["2-check", "最終確認", m.check, 1600],
  ["3-stripe", "支払いの画面（押す直前）", m.submit, -300],
  ["4-alert", "アラートに名前・額・メッセージ", Math.max(m.plate ?? 0, m.msg ?? 0) || null, 500],
  ["5-recorded", "届きました（配送の絵）", m.recorded, 2000],
];
const stills = [];
for (const [key, scene, base, off] of scenes) {
  if (!base) {
    stills.push({ file: null, scene, note: "その場面の時刻が無い" });
    continue;
  }
  const at = Math.min(Math.max(base + off, S), E - 50);
  const sec = (at - S) / 1000;
  const file = `flow-${key}.png`;
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", sec.toFixed(3), "-i", out, "-frames:v", "1", "-update", "1", join(PUB, file)], {
    stdio: "inherit",
  });
  stills.push(r.status === 0 && existsSync(join(PUB, file)) ? { file, scene, sec: Number(sec.toFixed(2)), jst: jst(at) } : { file: null, scene, note: "書けなかった" });
}

/* ---------------------------------------------------------------- 控え */

const mb = (bytes / 1048576).toFixed(1);
const okShape = info.codec_name === "h264" && info.width === W && info.height === H && info.pix_fmt === "yuv420p";
const line = `${Number.isFinite(info.duration) ? info.duration.toFixed(1) : "?"}秒・${mb}MB・${info.width ?? "?"}×${info.height ?? "?"}・${info.codec_name ?? "?"}`;
writeFileSync(
  join(PUB, "flow.json"),
  JSON.stringify(
    {
      file: "flow.mp4",
      line,
      seconds: Number.isFinite(info.duration) ? Number(info.duration.toFixed(2)) : null,
      bytes,
      crf,
      codec: info.codec_name ?? null,
      profile: info.profile ?? null,
      width: info.width ?? null,
      height: info.height ?? null,
      from: new Date(S).toISOString(),
      to: new Date(E).toISOString(),
      fromJst: jst(S),
      currency: flow.currency ?? null,
      frames: { tip: { used: seq.tip.used, size: seq.tip.size, early: seq.tip.early }, alert: { used: seq.alert.used, size: seq.alert.size, early: seq.alert.early } },
      stills,
    },
    null,
    2
  ) + "\n"
);
say(`flow.mp4: ${line}（crf ${crf}）`);
for (const s of stills) say(`  ${s.file ?? "—"}: ${s.scene}${s.jst ? `（${s.sec}秒・右の時計は ${s.jst} のはず）` : `（${s.note}）`}`);

const bad = [];
if (bytes > MAX_BYTES) bad.push(`20MB を超えた（${mb}MB）`);
if (!okShape) bad.push(`形が違う（${info.codec_name ?? "?"} ${info.width ?? "?"}×${info.height ?? "?"} ${info.pix_fmt ?? "?"}）`);
if (stills.some((s) => !s.file)) bad.push("確かめのコマが撮れない場面がある");
if (bad.length) die(1, `条件に外れる: ${bad.join("・")}`);
process.exit(0);
