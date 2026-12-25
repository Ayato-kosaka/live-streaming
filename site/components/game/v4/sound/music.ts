/**
 * **譜面を奏でる。** 楽器の1音を計算で作り（`dsp.ts`）、100ms ごとに 300ms 先まで並べる。
 *
 * - 完成した曲の波形は持たない（90秒の左右で 16MB を超える）。使う高さの1音ずつだけを持つ
 * - 画面が固まって間に合わなかった音は、まとめて鳴らさず捨てる
 * - 段0・1の端末だけで鳴らす。いまは `mix.ts` の `PLAY_MUSIC` が切なので、島では呼ばれない
 */
import type { CueDef } from "./cues";
import type { Part, Spec } from "./dsp";
import { LEVEL } from "./mix";
import type { Inst, Tune } from "./score";

type Harm = NonNullable<Extract<Part, { k: "tone" }>["h"]>;
const hzOf = (m: number): number => 440 * 2 ** ((m - 69) / 12);

/** 弦を `at` の所で弾いたときの倍音。高い倍音ほど早く消える */
const string = (n: number, at: number, soft: number): Harm =>
  Array.from({ length: n }, (_, i) => {
    const k = i + 1;
    return [k, Math.abs(Math.sin(Math.PI * k * at)) / k ** soft, 1 / (1 + 0.32 * (k - 1))] as const;
  });
const GUTS = string(12, 0.21, 1.45);
const LOWS = string(8, 0.3, 1.7);
/** 筒の楽器。奇数の倍音が強い */
const REED: Harm = [[1, 1], [2, 0.05], [3, 0.42], [4, 0.04], [5, 0.2], [7, 0.09], [9, 0.04]];
const BOX: Harm = [[1, 1], [2, 0.62], [3, 0.42], [4, 0.24], [5, 0.17], [6, 0.1], [7, 0.06]];

/** 楽器ごとの、束の中での大きさ（dB） */
const TRIM: Readonly<Record<Inst, number>> = { guitar: 0, bass: 0, clarinet: -3, marimba: -1, bell: -5, accordion: -9, shaker: -13 };

/** 鳴らし続ける楽器か（弾く楽器は、譜面の長さに関わらず自分で消える） */
const HELD: ReadonlySet<Inst> = new Set<Inst>(["clarinet", "accordion"]);

/**
 * 楽器の1音の作り
 * @param inst 楽器
 * @param midi 高さ
 * @param sec 譜面の長さ（秒）
 * @return 作り
 */
export function noteSpec(inst: Inst, midi: number, sec: number): Spec {
  const hz = hzOf(midi);
  /* 高い弦ほど早く消える */
  const tau = 620 * (196 / hz) ** 0.35;
  switch (inst) {
    case "guitar":
      return { ms: 1900, seed: midi, room: 0.35, parts: [{ k: "tone", hz, ms: 1600, a: 2.5, tau, h: GUTS }, { k: "noise", band: [900, 3500], ms: 14, a: 1, tau: 4, g: 0.12 }] };
    case "bass":
      return { ms: 2300, seed: midi, room: 0.12, parts: [{ k: "tone", hz, ms: 2200, a: 6, tau: 900, h: LOWS }] };
    case "marimba":
      return { ms: 1200, seed: midi, room: 0.4, parts: [{ k: "tone", hz, ms: 900, a: 1.5, tau: 230 * (440 / hz) ** 0.4, h: [[1, 1], [3.98, 0.2, 0.28], [9.1, 0.05, 0.12]] }] };
    case "bell":
      return { ms: 2300, seed: midi, room: 0.4, parts: [{ k: "tone", hz, ms: 2100, a: 1.5, tau: 560, h: [[1, 1], [2, 0.12, 0.7], [3.01, 0.16, 0.45], [5.4, 0.05, 0.2]] }] };
    case "clarinet": {
      const ms = sec * 1000;
      return { ms: ms + 320, seed: midi, room: 0.4, parts: [{ k: "tone", hz, ms: ms + 60, a: Math.min(70, ms * 0.3), r: 70, tau: 4000, vib: [4.6, 0.0035], h: REED }, { k: "noise", band: [700, 3000], ms, a: 60, r: 60, g: 0.012 }] };
    }
    case "accordion": {
      const ms = sec * 1000;
      return { ms: ms + 420, seed: midi, room: 0.35, parts: [{ k: "tone", hz: hz * 0.9988, ms: ms + 40, a: Math.min(180, ms * 0.35), r: 160, tau: 3200, h: BOX }, { k: "tone", hz: hz * 1.0012, ms: ms + 40, a: Math.min(180, ms * 0.35), r: 160, tau: 3200, h: BOX }] };
    }
    case "shaker":
      return { ms: 90, seed: 7, parts: [{ k: "noise", band: [3500, 8500], a: 14, tau: 18 }] };
  }
}
/** 1音の大きさ（束の基準に、楽器の差を足したもの） */
export const noteDb = (inst: Inst): number => LEVEL.music + TRIM[inst];
/**
 * 1音を鳴らすための波形。3つの半音で1つの波形を分け合い、鳴らす速さで半音だけ上げ下げする（持つ波形が、およそ半分になる）
 * @param inst 楽器
 * @param midi 高さ
 * @param sec 譜面の長さ（秒）
 * @return 置き場の鍵・作り・鳴らす速さ
 */
export function noteOf(inst: Inst, midi: number, sec: number): { key: string; def: Pick<CueDef, "spec" | "db">; rate: number } {
  const root = Math.round(midi / 3) * 3;
  const held = HELD.has(inst);
  return { key: `${inst}:${root}${held ? `:${sec.toFixed(2)}` : ""}`, def: { spec: noteSpec(inst, root, sec), db: noteDb(inst) }, rate: 2 ** ((midi - root) / 12) };
}

/** 並べる1音。`at` は曲の頭からの秒 */
export type Event4 = { at: number; inst: Inst; midi: number; sec: number; vel: number; pan: number; part: string };

/** 譜面1つを、頭からの秒の並びにする */
export function eventsOf(t: Tune): Event4[] {
  const beat = 60 / t.bpm;
  return t.tracks
    .flatMap((k) => k.notes.map(([b, midi, len, vel = 0.8]) => ({ at: b * beat, inst: k.inst, midi, sec: Math.round(len * beat * 100) / 100, vel, pan: k.pan, part: k.part })))
    .sort((a, b) => a.at - b.at);
}
/** 1巡の長さ（秒） */
export const lapOf = (t: Tune): number => (t.bars * 4 * 60) / t.bpm;

/** 先に並べる長さ（秒）と、見に来る間（ミリ秒） */
export const AHEAD = 0.3;
export const TICK_MS = 100;
/** 巡の数と、休みの長さ（秒） */
export const LAPS = 2;
export const restOf = (r: number): number => 25 + 20 * r;

/**
 * 奏でる人。時計（音の口の秒）を渡して呼ばれるたびに、これから 300ms に入る音を `put` へ渡す
 * @param t 譜面
 * @param from 始める時刻（音の口の秒）
 * @param put 1音を並べる
 * @param rand 乱数（休みの長さ）
 * @return 呼ぶ関数
 */
export function player(t: Tune, from: number, put: (e: Event4, when: number) => void, rand: () => number = Math.random): (now: number) => void {
  const ev = eventsOf(t);
  const lap = lapOf(t);
  let base = from;
  let i = 0;
  let n = 0;
  return (now) => {
    for (;;) {
      if (i >= ev.length) {
        i = 0;
        n = (n + 1) % LAPS;
        base += lap + (n === 0 ? restOf(rand()) : 0);
      }
      const when = base + ev[i].at;
      if (when > now + AHEAD) return;
      /* 間に合わなかった音は捨てる */
      if (when >= now) put(ev[i], when);
      i++;
    }
  };
}
