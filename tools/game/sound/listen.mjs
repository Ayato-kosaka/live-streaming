/**
 * **聴き比べの音声を書き出す。**（曲の昼3案・夜3案、節3案、島の効果音の見本1本）
 *
 *     nice -n 19 node tools/game/sound/listen.mjs <書き出し先> [--only day-a,jingle-b]
 *
 * 島が持っている譜面（`score.ts`）と楽器（`music.ts`）を、島と同じ計算で鳴らして書く。島に流すかどうかは
 * `mix.ts` の `PLAY_MUSIC` が決める（いまは切）。
 *
 * - 曲は1案 90秒（2巡めの途中で 4秒かけて消す）。節は1案に 小・大・章の終わり を 1.2秒あけて並べる
 * - **聴き比べのために、大きさをそろえて持ち上げてある**（曲は −20 LUFS、節は −17 LUFS。大きいほうが良く聞こえるので、案どうしで差を付けない。島では押す音よりずっと小さく鳴る）
 * - WAV を書き、測ってから mp3（左右・44.1kHz・160kbps）にする。mp3 も開き直して、割れと長さを測る
 *
 * 終了コード 0=全部の案が合っている / 1=譜面と合わない音・割れ・ぷつ音がある
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, statSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { world } from "./load.mjs";
import { checkNotes, song, jingle, effects } from "./play.mjs";
import { db, lufs, peak, readWav, writeWav } from "./wav.mjs";

const SR = 44100;

function main() {
  const args = process.argv.slice(2);
  const dir = resolve(args.find((a) => !a.startsWith("--")) ?? "");
  if (!args.length || args[0].startsWith("--")) {
    console.error("書き出し先を渡す: node tools/game/sound/listen.mjs <書き出し先>");
    process.exit(2);
  }
  const only = args.includes("--only") ? new Set(args[args.indexOf("--only") + 1].split(",")) : null;
  mkdirSync(dir, { recursive: true });
  const load = world();
  const { TUNES, JINGLES } = load("score");
  const { kWeight } = load("dsp");
  const jobs = [
    ...TUNES.map((t) => ({ id: t.id, label: t.label, make: () => song(load, t, 90, SR), lufs: -20, sec: 90 })),
    ...JINGLES.map((j) => ({ id: j.id, label: j.label, make: () => jingle(load, j, SR), lufs: -17 })),
    { id: "effects", label: "島の効果音の見本（下の順に鳴る）", make: () => effects(load, SR), peak: -3 },
  ].filter((j) => !only || only.has(j.id));
  let bad = 0;
  for (const j of jobs) {
    const w = j.make();
    const now = lufs(w.ch, SR, kWeight);
    const top = Math.max(...w.ch.map(peak));
    const k = 10 ** (Math.min(j.lufs === undefined ? 99 : j.lufs - now, (j.peak ?? -1.5) - db(top)) / 20);
    for (const c of w.ch) for (let i = 0; i < c.length; i++) c[i] *= k;
    const wav = join(dir, `${j.id}.wav`);
    writeWav(wav, w.ch, SR);
    const back = readWav(wav);
    const notes = w.notes ? checkNotes(back.ch, back.sr, w.notes) : null;
    const mp3 = join(dir, `${j.id}.mp3`);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", wav, "-c:a", "libmp3lame", "-b:a", "160k", "-metadata", `title=${j.label}`, mp3]);
    const again = join(dir, `.${j.id}.check.wav`);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", mp3, "-c:a", "pcm_s16le", again]);
    const m = readWav(again);
    unlinkSync(again);
    unlinkSync(wav);
    const all = m.ch.map(peak);
    const clip = m.ch.reduce((n, c) => n + c.reduce((s, v) => s + (Math.abs(v) >= 0.999 ? 1 : 0), 0), 0);
    const ends = Math.max(...m.ch.flatMap((c) => [peak(c.slice(0, 40)), peak(c.slice(-40))]));
    const sec = m.ch[0].length / m.sr;
    const why = [
      ...(notes?.bad ?? []),
      ...(clip ? [`割れ ${clip}`] : []),
      ...(ends > 0.004 ? [`始まりか終わりが 0 でない ${ends.toFixed(4)}`] : []),
      ...(j.sec && Math.abs(sec - j.sec) > 0.1 ? [`長さ ${sec.toFixed(2)}秒`] : []),
    ];
    bad += why.length ? 1 : 0;
    console.log(
      [
        why.length ? "✕" : "○",
        `${j.id}.mp3`.padEnd(14),
        `${sec.toFixed(1)}秒`,
        `山 ${db(Math.max(...all)).toFixed(1)}dBFS`,
        `${lufs(m.ch, m.sr, kWeight).toFixed(1)} LUFS`,
        `割れ ${clip}`,
        notes ? `${notes.hit}/${notes.all} 音が譜面の高さ` : "",
        notes?.timed ? `弾く楽器 ${notes.timed} 音の拍のずれ 中央 ${notes.mid.toFixed(0)}ms・最大 ${notes.max.toFixed(0)}ms` : "",
        notes?.held ? `息の楽器 ${notes.held} 音は、拍から半分の強さまで 中央 ${notes.slow.toFixed(0)}ms` : "",
        w.dense ? `1秒に ${w.dense.mean.toFixed(2)} 音（10秒ごとの最大 ${w.dense.max.toFixed(2)}）` : "",
        `${(statSync(mp3).size / 1024).toFixed(0)}KB`,
        j.label,
      ].filter(Boolean).join(" ｜ "),
    );
    for (const x of why.slice(0, 12)) console.log(`   ✕ ${x}`);
    if (j.id === "effects") for (const [t, s] of w.list) console.log(`     ${t.toFixed(1)}秒 ${s}`);
  }
  process.exit(bad ? 1 : 0);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
