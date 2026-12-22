/**
 * **音つきの動画を作る。** 撮影の道具（Playwright）の動画には音が入らない。島が残した「鳴らした記録」（`window.__snd`）から
 * 同じ音をもう1回鳴らし、動画に重ねる。画と音のずれの表も出す。
 *
 *     nice -n 19 node tools/game/sound/mixdown.mjs --log <記録.json> --out <先.mp4 か .wav> [--video <動画.webm>] [--flash]
 *
 * 記録の JSON（撮る道具が、最後に画面から取り出して書く）:
 *
 *     { "zero": 動画の1コマ目の performance.now(), "end": 終わりの performance.now(),
 *       "snd": window.__snd, "act": window.__act }
 *
 * - `zero` が分からないときは、撮り始めに画面を1コマ真っ白にして、その時刻を `flash` に書き、`--flash` を付ける。
 *   動画の中の白いコマを探して合わせる
 * - 音は島と同じ波形（`bank.ts`）・同じ束の大きさ・同じ出口の押さえ（`mix.ts` の `LIMIT`）で重ねる。端末のスピーカーの癖は入らない
 * - ずれの表は、着地の合図（`__act` の `step`）と足音、押した合図（`press`）と押す音を、時刻の近いものから1対1で組にして比べる。
 *   150ms の中に相手の音が無い合図は「鳴らなかった」、合図の無い足音は「余り」として数える。消している・裏・動画のあいだの合図と、
 *   採集のボタン（`verb` つきの `press`。わざと鳴らさない）は数えない
 * - 端末が音を出すまでの遅れ（出口の遅れ）は、記録に入らないので含まない
 *
 * 終了コード 0=書いた・合図の全部に音があり、ずれも線の中 / 1=鳴らなかった合図か、合図の無い足音がある・ずれが線を超えた
 * （足音の中央 20ms・押す音の中央 30ms）・割れた / 2=記録が読めない
 */
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { world } from "./load.mjs";
import { lay, tape } from "./play.mjs";
import { db, lufs, peak, writeWav } from "./wav.mjs";

const SR = 44100;
/** 合格の線（ミリ秒。`docs/island-game-v4-screens.md` 17章） */
export const LINE = { step: 20, press: 30 };
/** 合図と音を組にする幅（ミリ秒）。歩く1歩は約 300ms なので、隣の1歩の音を取らない半分まで */
const PAIR_MS = 150;

/** 折れ線の値（記録の「何秒かけてどこへ」を、時刻ごとの大きさにする） */
function curve(points, first) {
  let v = first;
  const seg = [];
  for (const p of points) {
    const from = seg.length ? value(seg, p.at) : v;
    seg.push({ at: p.at, ms: p.ms, from, to: p.v });
    v = p.v;
  }
  return (t) => (seg.length ? value(seg, t) : first);
  function value(s, t) {
    let i = s.length - 1;
    while (i >= 0 && s[i].at > t) i--;
    if (i < 0) return first;
    const k = s[i].ms ? Math.min(1, (t - s[i].at) / (s[i].ms / 1000)) : 1;
    return s[i].from + (s[i].to - s[i].from) * k;
  }
}

/**
 * 出口の押さえ（`DynamicsCompressor` の仕様の式。先読み 6ms）
 * @param {Float32Array[]} ch 左右（その場で直す）
 * @param {number} sr 標本化
 * @param {{LIMIT: object, LIMIT_TRIM: number}} mix `mix.ts`
 */
export function limit(ch, sr, { LIMIT }) {
  const look = Math.round(0.006 * sr);
  const up = 1 - Math.exp(-1 / (LIMIT.attack * sr));
  const down = 1 - Math.exp(-1 / (LIMIT.release * sr));
  let g = 1;
  const n = ch[0].length;
  const want = new Float32Array(n + look).fill(1);
  for (let i = 0; i < n; i++) {
    const x = db(Math.max(...ch.map((c) => Math.abs(c[i]))));
    want[i] = x > LIMIT.threshold ? 10 ** ((LIMIT.threshold - x) * (1 - 1 / LIMIT.ratio) / 20) : 1;
  }
  for (let i = 0; i < n; i++) {
    const to = want[i + look];
    g += (to - g) * (to < g ? up : down);
    for (const c of ch) c[i] *= g;
  }
}

/**
 * 記録から音を作る
 * @param {(n: string) => any} load `load.mjs` の `world()`
 * @param {{zero: number, end?: number, snd: object[]}} log 記録
 * @return {{ch: Float32Array[], raw: number, skipped: string[]}} 音・押さえる前の山（dBFS）・鳴らせなかった id
 */
export function mixdown(load, log) {
  const { CUES, LOOPS } = load("cues");
  const { cueWave, loopWave } = load("bank");
  const mix = load("mix");
  const sec = (t) => (t - log.zero) / 1000;
  const last = log.end ?? Math.max(...log.snd.map((h) => h.t)) + 2000;
  const len = Math.max(0.5, sec(last));
  const skipped = [];
  const bus = Object.fromEntries(mix.BUSES.map((b) => [b, tape(len, SR)]));
  const cuts = log.snd.filter((h) => h.ev === "cut");
  const waves = new Map();
  const wave = (k, f) => waves.get(k) ?? waves.set(k, f()).get(k);
  for (const h of log.snd.filter((x) => x.ev === "cue")) {
    const [id, v] = h.id.split("#");
    if (!CUES[id]) {
      skipped.push(h.id);
      continue;
    }
    const cut = cuts.find((c) => c.id === id && c.t <= h.t + CUES[id].spec.ms && c.t >= h.t - mix.ONE_MS);
    lay(bus[h.bus], SR, wave(h.id, () => cueWave(id, Number(v))), { at: sec(h.t), gain: h.gain, pan: h.pan, rate: h.rate, until: cut ? sec(cut.t) : Infinity });
  }
  /* 輪: 大きさは 0.25 秒の遅れで追いかける（島と同じ） */
  for (const id of Object.keys(LOOPS)) {
    const say = log.snd.filter((h) => h.ev === "loop" && h.id === id);
    if (!say.length) continue;
    const w = wave(id, () => loopWave(id));
    const from = Math.max(0, Math.round(sec(say[0].t) * SR));
    let g = 0;
    let pan = say[0].pan;
    let k = 0;
    const c = 1 - Math.exp(-1 / (0.25 * SR));
    for (let i = from; i < bus.amb[0].length; i++) {
      while (k < say.length - 1 && sec(say[k + 1].t) * SR <= i) k++;
      g += (say[k].gain - g) * c;
      pan += (say[k].pan - pan) * c;
      const p = (((i - from) * w.sr) / SR) % w.x.length;
      const j = Math.floor(p);
      const v = (w.x[j] + (w.x[(j + 1) % w.x.length] - w.x[j]) * (p - j)) * g;
      const x = ((pan + 1) / 2) * (Math.PI / 2);
      bus.amb[0][i] += v * Math.cos(x);
      bus.amb[1][i] += v * Math.sin(x);
    }
  }
  const pts = (f) => log.snd.filter(f).map((h) => ({ at: sec(h.t), ms: h.ms ?? 0, v: h.v }));
  const out = tape(len, SR);
  const master = curve(pts((h) => h.ev === "master"), 1);
  for (const b of mix.BUSES) {
    const vol = curve(pts((h) => h.ev === "vol" && h.id === b), 1);
    let m = 1;
    for (let i = 0; i < out[0].length; i++) {
      if ((i & 63) === 0) m = vol(i / SR) * master(i / SR);
      out[0][i] += bus[b][0][i] * m;
      out[1][i] += bus[b][1][i] * m;
    }
  }
  const raw = db(Math.max(...out.map(peak)));
  limit(out, SR, mix);
  return { ch: out, raw, skipped };
}

/**
 * 合図と音のずれ（ミリ秒）。近いものから1対1で組にする
 * @param {{snd: object[], act?: object[]}} log 記録
 * @return {{step: object, press: object}} `all` 合図の数・`got` 組になった数・`miss` 鳴らなかった合図・`extra` 合図の無い音・`mid` `max` ずれ
 */
export function drift(log) {
  const master = log.snd.filter((h) => h.ev === "master");
  const mute = (t) => master.filter((h) => h.t <= t).at(-1)?.v === 0;
  const row = (act, is) => {
    const a = (log.act ?? []).filter((e) => e.id === act && typeof e.at === "number" && !e.verb && (act !== "step" || !e.who || e.who === "me") && !mute(e.at));
    const s = log.snd.filter((h) => h.ev === "cue" && is(h.id)).map((h) => h.t);
    const pairs = a.flatMap((e, i) => s.map((t, k) => [Math.abs(t - e.at), i, k])).filter(([d]) => d <= PAIR_MS).sort((x, y) => x[0] - y[0]);
    const usedA = new Set();
    const usedS = new Set();
    const d = [];
    for (const [v, i, k] of pairs) {
      if (usedA.has(i) || usedS.has(k)) continue;
      usedA.add(i);
      usedS.add(k);
      d.push(v);
    }
    return { all: a.length, got: d.length, miss: a.length - d.length, extra: s.length - d.length, mid: d.length ? d[Math.floor(d.length / 2)] : null, max: d.at(-1) ?? null };
  };
  return {
    step: row("step", (id) => id.startsWith("step.")),
    /* 同じ瞬間に強い音（硬貨・断り・料理・扉）が来た押す音は、そちらに譲る */
    press: row("press", (id) => /^(ui|cook|door)\.|^(bus\.door|coin|deny|get|first)/.test(id)),
  };
}

/**
 * 合格しない理由（無ければ空）
 * @param {ReturnType<typeof drift>} d ずれの表
 * @param {number} clip 割れの数
 * @return {string[]} 理由
 */
export function judge(d, clip = 0) {
  const why = [];
  if (clip) why.push(`割れ ${clip}`);
  if (d.step.miss) why.push(`鳴らなかった足音 ${d.step.miss}（着地の合図 ${d.step.all}）`);
  if (d.step.extra) why.push(`着地の合図の無い足音 ${d.step.extra}`);
  if (d.press.miss) why.push(`鳴らなかった押す音 ${d.press.miss}（押した合図 ${d.press.all}）`);
  if ((d.step.mid ?? 0) > LINE.step) why.push(`足音のずれの中央 ${d.step.mid.toFixed(1)}ms`);
  if ((d.press.mid ?? 0) > LINE.press) why.push(`押す音のずれの中央 ${d.press.mid.toFixed(1)}ms`);
  return why;
}

/** 動画の中の、最初の白いコマの秒 */
function flashAt(video) {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-i", video, "-t", "20", "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 1e8 });
  let t = null;
  for (const l of r.stdout.split("\n")) {
    const a = /pts_time:([\d.]+)/.exec(l);
    if (a) t = Number(a[1]);
    const y = /YAVG=([\d.]+)/.exec(l);
    if (y && Number(y[1]) > 228) return t;
  }
  return null;
}

function main() {
  const arg = (k) => {
    const i = process.argv.indexOf(`--${k}`);
    return i < 0 ? null : process.argv[i + 1];
  };
  const out = arg("out");
  let log = null;
  try {
    log = JSON.parse(readFileSync(arg("log"), "utf8"));
  } catch (e) {
    console.error(`記録が読めない: ${e.message}`);
  }
  if (!out || !Array.isArray(log?.snd) || !log.snd.length) {
    console.error("使い方: mixdown.mjs --log <記録.json> --out <先> [--video <動画>] [--flash]（記録の snd が空のときも、ここで止まる）");
    process.exit(2);
  }
  const video = arg("video");
  if (process.argv.includes("--flash")) {
    const t = video ? flashAt(video) : null;
    if (t === null || typeof log.flash !== "number") {
      console.error("動画に白いコマが無いか、記録に flash の時刻が無い");
      process.exit(2);
    }
    log.zero = log.flash - t * 1000;
  }
  const load = world();
  const { ch, raw, skipped } = mixdown(load, log);
  const clip = ch.reduce((n, c) => n + c.reduce((s, v) => s + (Math.abs(v) >= 0.999 ? 1 : 0), 0), 0);
  const wav = out.endsWith(".wav") ? out : `${out}.wav`;
  writeWav(wav, ch, SR);
  if (video) {
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", video, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", out]);
    unlinkSync(wav);
  }
  const d = drift(log);
  const say = (r) => (r.got ? `中央 ${r.mid.toFixed(1)}ms・最大 ${r.max.toFixed(1)}ms（${r.got}/${r.all}）` : r.all ? `1つも鳴っていない（0/${r.all}）` : "合図が無い（確かめていない）");
  console.log(`書いた: ${out}`);
  console.log(`山 ${db(Math.max(...ch.map(peak))).toFixed(1)}dBFS（押さえる前 ${raw.toFixed(1)}）・${lufs(ch, SR, load("dsp").kWeight).toFixed(1)} LUFS・割れ ${clip}`);
  console.log(`着地と足音のずれ: ${say(d.step)}（線は中央 ${LINE.step}ms）`);
  console.log(`押した合図と音のずれ: ${say(d.press)}（線は中央 ${LINE.press}ms）`);
  if (skipped.length) console.log(`鳴らせなかった記録: ${[...new Set(skipped)].join("・")}`);
  const why = judge(d, clip);
  if (why.length) console.log(`✕ ${why.join("\n✕ ")}`);
  process.exit(why.length ? 1 : 0);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
