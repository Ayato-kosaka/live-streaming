/**
 * **節と曲の譜面。** 音の高さ（MIDI の番号。60 = C4）と拍だけを持つデータ。奏でるのは `music.ts`。
 *
 * まだ島には流さない（`mix.ts` の `PLAY_MUSIC`）。オーナーが聴き比べて決めたら、選んだ1つだけを残して、ほかの行を消す。
 *
 * - 節は6音「G4 B4 D5 E5 D5 A4」（長さの割合 1:1:1:2:1:3）。小は頭の3音、大は6音と終わりの和音、章の終わりは6音をゆっくり
 * - 曲はニ調のドリア（D E F G A B C）だけ、4拍子、16小節。昼は ♩=76、夜は ♩=66。2巡して 25〜45秒休む
 * - 旋律は「句・応え・休み・休み」で並べる。16小節のうち8小節は旋律を置かない
 * - 旋律は全部ここで新しく書いた。知っている曲・民謡から写していない（既存の曲と偶然に似ていないかは、鼻歌検索でまだ調べていない）
 * - 楽器の音は `music.ts` の計算で作る。録音の素材を使っていないので、音源の使用条件は掛からない
 */
export type Inst = "guitar" | "bass" | "clarinet" | "marimba" | "bell" | "accordion" | "shaker";
/** [拍, 高さ, 長さ（拍）, 強さ 0〜1]。打楽器の高さは 0 */
export type Note = readonly [beat: number, midi: number, len: number, vel?: number];
export type Track = { part: "melody" | "chord" | "bass" | "beat"; inst: Inst; pan: number; notes: readonly Note[] };
export type Tune = { id: string; label: string; bpm: number; bars: number; perSec: number; tracks: readonly Track[] };

/** ニ調のドリアの音（C からの半音） */
export const DORIAN: ReadonlySet<number> = new Set([2, 4, 5, 7, 9, 11, 0]);

/** 和音（下の音, 上の3つ） */
const CHORD = {
  Dm9: [38, 57, 60, 64],
  G: [43, 55, 59, 62],
  Am7: [45, 55, 60, 64],
  C: [36, 55, 59, 64],
  Fj: [41, 57, 60, 64],
  Em7: [40, 55, 59, 62],
} as const;
export type ChordId = keyof typeof CHORD;

const at = (bar: number, notes: readonly Note[]): Note[] => notes.map(([b, m, l, v]) => [bar * 4 + b, m, l, v] as const);
/** 句と応えを、4小節ごとの頭の2小節に置く */
const phrases = (list: readonly (readonly Note[])[]): Note[] => list.flatMap((p, i) => at(Math.floor(i / 2) * 4 + (i % 2), p));
/** 和音の並びを、1小節ずつの形にほどく。`shape` は [拍, 和音の何番目（1〜3）, 長さ, 強さ] */
const comp = (bars: readonly ChordId[], shape: readonly Note[]): Note[] =>
  bars.flatMap((c, i) => at(i, shape.map(([b, k, l, v]) => [b, CHORD[c][k], l, v] as const)));
const twice = <T,>(a: readonly T[]): T[] => [...a, ...a];

const LONG: readonly ChordId[] = twice(["Dm9", "Dm9", "G", "G", "Am7", "Am7", "C", "C"] as const);
const TURN: readonly ChordId[] = twice(["Dm9", "Am7", "G", "G", "C", "Em7", "Am7", "Dm9"] as const);
const OPEN: readonly ChordId[] = twice(["Fj", "C", "Dm9", "Dm9", "G", "Am7", "Dm9", "Dm9"] as const);

export const TUNES: readonly Tune[] = [
  {
    id: "day-a",
    label: "昼の案A: ナイロンのギターと低い弦",
    bpm: 76,
    bars: 16,
    perSec: 2.5,
    tracks: [
      {
        part: "melody",
        inst: "guitar",
        pan: 0.3,
        notes: phrases([
          [[0.5, 69, 0.5], [1, 72, 1], [2, 71, 0.5], [2.5, 67, 1.5]],
          [[0, 64, 0.5], [0.5, 67, 1], [1.5, 69, 2.5]],
          [[0.5, 74, 0.5], [1, 71, 0.5], [1.5, 67, 1], [2.5, 69, 1.5]],
          [[0, 65, 1], [1, 64, 0.5], [1.5, 62, 2.5]],
          [[1, 76, 0.5], [1.5, 74, 0.5], [2, 69, 1], [3, 72, 1]],
          [[0, 71, 1.5], [1.5, 69, 0.5], [2, 64, 2]],
          [[0.5, 67, 0.5], [1, 69, 0.5], [1.5, 72, 0.5], [2, 74, 2]],
          [[0, 72, 0.5], [0.5, 69, 1], [1.5, 65, 0.5], [2, 62, 2]],
        ]),
      },
      { part: "chord", inst: "guitar", pan: -0.35, notes: comp(LONG, [[1, 1, 3, 0.55], [2, 2, 2, 0.5], [3, 3, 1, 0.45]]) },
      { part: "bass", inst: "bass", pan: 0, notes: comp(LONG, [[0, 0, 3.6, 0.8]]) },
    ],
  },
  {
    id: "day-b",
    label: "昼の案B: クラリネットが歌い、ギターが支える",
    bpm: 76,
    bars: 16,
    perSec: 2.5,
    tracks: [
      {
        part: "melody",
        inst: "clarinet",
        pan: 0.2,
        notes: phrases([
          [[0, 62, 1.5], [1.5, 65, 0.5], [2, 69, 2]],
          [[0, 67, 1], [1, 64, 1], [2, 60, 2]],
          [[0.5, 64, 0.5], [1, 67, 1.5], [2.5, 71, 1.5]],
          [[0, 69, 1], [1, 67, 0.5], [1.5, 64, 2.5]],
          [[0, 69, 1.5], [1.5, 72, 0.5], [2, 74, 2]],
          [[0, 72, 1], [1, 69, 1], [2, 64, 2]],
          [[0.5, 60, 0.5], [1, 64, 1], [2, 67, 1], [3, 69, 1]],
          [[0, 65, 1.5], [1.5, 64, 0.5], [2, 62, 2]],
        ]),
      },
      { part: "chord", inst: "guitar", pan: -0.35, notes: comp(TURN, [[1, 2, 2.5, 0.5], [2.5, 1, 1.5, 0.42], [3, 3, 1, 0.42]]) },
      { part: "bass", inst: "bass", pan: 0, notes: comp(TURN, [[0, 0, 2.4, 0.8], [2.5, 0, 1.4, 0.55]]) },
    ],
  },
  {
    id: "day-c",
    label: "昼の案C: 木の鍵盤と、軽い刻み",
    bpm: 76,
    bars: 16,
    perSec: 2.5,
    tracks: [
      {
        part: "melody",
        inst: "marimba",
        pan: 0.25,
        notes: phrases([
          [[0, 72, 0.5], [0.5, 76, 0.5], [1.5, 74, 0.5], [2.5, 72, 1.5]],
          [[0.5, 71, 0.5], [1, 67, 0.5], [2, 69, 2]],
          [[0, 74, 0.5], [1, 71, 0.5], [1.5, 74, 0.5], [2.5, 79, 1.5]],
          [[0.5, 76, 0.5], [1, 72, 0.5], [2, 69, 2]],
          [[0, 69, 0.5], [0.5, 72, 0.5], [1.5, 77, 0.5], [2.5, 76, 1.5]],
          [[0.5, 74, 0.5], [1, 71, 0.5], [2, 67, 2]],
          [[0, 71, 0.5], [1, 74, 0.5], [1.5, 71, 0.5], [2.5, 67, 1.5]],
          [[0.5, 69, 0.5], [1, 64, 0.5], [2, 62, 2]],
        ]),
      },
      { part: "chord", inst: "guitar", pan: -0.35, notes: comp(OPEN, [[1.5, 2, 2, 0.5]]) },
      { part: "bass", inst: "bass", pan: 0, notes: comp(OPEN, [[0, 0, 2, 0.8]]) },
      { part: "beat", inst: "shaker", pan: -0.15, notes: comp(OPEN, [[1, 0, 0.2, 0.5], [3, 0, 0.2, 0.7]]).map(([b, , l, v]) => [b, 0, l, v] as const) },
    ],
  },
  {
    id: "night-a",
    label: "夜の案A: ギターひとり",
    bpm: 66,
    bars: 16,
    perSec: 1.2,
    tracks: [
      {
        part: "melody",
        inst: "guitar",
        pan: 0.25,
        notes: phrases([
          [[0.5, 69, 1], [1.5, 67, 0.5], [2.5, 64, 1.5]],
          [[1, 65, 1], [2, 62, 2]],
          [[0.5, 72, 1], [1.5, 71, 0.5], [2.5, 67, 1.5]],
          [[1, 64, 1], [2, 69, 2]],
          [[0.5, 74, 1], [1.5, 72, 0.5], [2.5, 69, 1.5]],
          [[1, 67, 1], [2, 64, 2]],
          [[0.5, 71, 1], [1.5, 69, 0.5], [2.5, 64, 1.5]],
          [[1, 60, 1], [2, 62, 2]],
        ]),
      },
      { part: "chord", inst: "guitar", pan: -0.3, notes: comp(LONG, [[0, 0, 4, 0.7], [3, 2, 1, 0.4]]) },
    ],
  },
  {
    id: "night-b",
    label: "夜の案B: 低いクラリネットと低い弦",
    bpm: 66,
    bars: 16,
    perSec: 1.2,
    tracks: [
      {
        part: "melody",
        inst: "clarinet",
        pan: 0.15,
        notes: phrases([
          [[0, 57, 2], [2, 60, 1], [3, 62, 1]],
          [[0, 64, 2.5], [2.5, 60, 1.5]],
          [[0, 59, 2], [2, 55, 2]],
          [[0, 57, 3.5]],
          [[0, 65, 2], [2, 64, 1], [3, 60, 1]],
          [[0, 62, 2.5], [2.5, 57, 1.5]],
          [[0, 60, 2], [2, 59, 2]],
          [[0, 62, 3.5]],
        ]),
      },
      { part: "chord", inst: "guitar", pan: -0.3, notes: comp(TURN, [[1.5, 2, 2.5, 0.4]]) },
      { part: "bass", inst: "bass", pan: 0, notes: comp(TURN, [[0, 0, 3.8, 0.7]]) },
    ],
  },
  {
    id: "night-c",
    label: "夜の案C: 小さな鈴と、息の長い和音",
    bpm: 66,
    bars: 16,
    perSec: 1.2,
    tracks: [
      {
        part: "melody",
        inst: "bell",
        pan: 0.25,
        notes: phrases([
          [[0.5, 81, 1], [1.5, 76, 1], [3, 79, 1]],
          [[1, 74, 3]],
          [[0.5, 79, 1], [1.5, 74, 1], [3, 71, 1]],
          [[1, 72, 3]],
          [[0.5, 77, 1], [1.5, 76, 1], [3, 72, 1]],
          [[1, 74, 3]],
          [[0.5, 71, 1], [1.5, 74, 1], [3, 76, 1]],
          [[1, 69, 3]],
        ]),
      },
      { part: "chord", inst: "accordion", pan: -0.15, notes: comp(OPEN, [[0, 1, 3.9, 0.5], [0, 3, 3.9, 0.4]]) },
    ],
  },
];

/** 節の6音と、長さの割合 */
export const MOTIF = { notes: [67, 71, 74, 76, 74, 69], len: [1, 1, 1, 2, 1, 3] } as const;
export type JingleSize = "small" | "big" | "end";
/** 節の長さ（ミリ秒）と、割合1つぶんの長さ（ミリ秒） */
export const JINGLE: Readonly<Record<JingleSize, { ms: number; unit: number; count: number }>> = {
  small: { ms: 450, unit: 100, count: 3 },
  big: { ms: 1900, unit: 140, count: 6 },
  end: { ms: 3200, unit: 222, count: 6 },
};
export type JingleSet = { id: string; label: string; lead: Inst; under: Inst; bell: boolean };
export const JINGLES: readonly JingleSet[] = [
  { id: "jingle-a", label: "節の案A: ギター", lead: "guitar", under: "guitar", bell: false },
  { id: "jingle-b", label: "節の案B: 木の鍵盤と鈴", lead: "marimba", under: "marimba", bell: true },
  { id: "jingle-c", label: "節の案C: クラリネットと手風琴", lead: "clarinet", under: "accordion", bell: false },
];

/** 節1つの譜面。拍の代わりに秒で返す（[秒, 高さ, 長さ（秒）, 強さ]） */
export function jingleNotes(size: JingleSize): { melody: Note[]; under: Note[] } {
  const { unit, count, ms } = JINGLE[size];
  let t = 0;
  const melody: Note[] = [];
  for (let i = 0; i < count; i++) {
    const s = (MOTIF.len[i] * unit) / 1000;
    const end = i === count - 1 ? ms / 1000 - t : s * 1.15;
    melody.push([t, MOTIF.notes[i], end, i === 3 || i === count - 1 ? 1 : 0.85]);
    t += s;
  }
  const lastAt = melody[count - 1][0];
  /* 大だけ、頭と終わりに和音。終わりは D と A（3度を入れない。ドリアの外の F# を使わないため） */
  const under: Note[] = size !== "big" ? [] : [
    [0, 55, lastAt, 0.5],
    [0.015, 62, lastAt, 0.4],
    [lastAt, 50, ms / 1000 - lastAt, 0.6],
    [lastAt + 0.02, 57, ms / 1000 - lastAt - 0.02, 0.5],
    [lastAt + 0.04, 62, ms / 1000 - lastAt - 0.04, 0.45],
  ];
  return { melody, under };
}
