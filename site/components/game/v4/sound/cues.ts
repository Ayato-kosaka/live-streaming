/**
 * **鳴らす音の表。** 音を足す・直すときは、ここの行だけを触る（決定の記録 0118）。
 *
 * | 欄 | 中身 |
 * | --- | --- |
 * | `bus` | 通る束（`mix.ts`） |
 * | `db` | 大きさ（押す音を 0 とした dB） |
 * | `rank` | 1回の操作で1つだけ鳴らすときの強さ（大きいほうが勝つ。0 は争わない） |
 * | `vary` | 乱れの種を変えた波形の数（続けて同じ1つを鳴らさない） |
 * | `jit` | 鳴らす速さの幅 |
 * | `spec` | 波形の作り（`dsp.ts`） |
 *
 * 音の高さは、押す音も手に入れる音も、ニ調のドリア（D E F G A B C）の音だけを使う。あとから曲が入っても濁らない。
 * 落ちる音と声は滑る音・話し声なので、この決まりの外。
 */
import { LEVEL, type Bus } from "./mix";
import type { Part, Spec } from "./dsp";

export type CueDef = { bus: Bus; db: number; rank?: number; vary?: number; jit?: readonly [number, number]; /** 8kHz より上の中身を持たない音。半分の細かさで持つ（聞こえ方は変わらない） */ low?: true; spec: Spec };

/** 使う音の高さ（Hz。A4 = 440） */
export const NOTE = { D5: 587.33, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, D6: 1174.66, F6: 1396.91, G6: 1567.98, A6: 1760 } as const;

const FOOT = { bus: "near", db: LEVEL.step, vary: 4, jit: [0.94, 1.06] } as const;
const UI = { bus: "ui", db: LEVEL.ui, rank: 1 } as const;
const HAND = { bus: "near", db: LEVEL.pick, rank: 2 } as const;
const SAY = { bus: "voice", db: LEVEL.voice, jit: [0.98, 1.03] } as const;

/** 木の板を叩いたときの倍音 */
const WOOD: NonNullable<Extract<Part, { k: "tone" }>["h"]> = [[1, 1], [2.7, 0.22, 0.45]];
/** 木の鍵盤の倍音 */
const MALLET: typeof WOOD = [[1, 1], [3.95, 0.16, 0.35]];
/** 低い断りの音の倍音。高さは低いまま、スマホのスピーカーに残る所（600Hz〜1kHz）を持たせる */
const LOW: typeof WOOD = [[1, 1], [2, 0.7], [3, 0.6], [4, 0.5], [5, 0.3]];
/** 木の扉が閉まる鳴りの倍音 */
const THUD: typeof WOOD = [[1, 1], [2.1, 0.7], [4.3, 0.9, 0.7], [6.2, 0.6, 0.6]];
/** 声の倍音 */
const THROAT: typeof WOOD = [[1, 1], [2, 0.65], [3, 0.6], [4, 0.5], [5, 0.32], [6, 0.16]];

/** コンロの合図: 1台目から順に高くなる、5度の2音（`docs/island-game-v4-screens.md` 17章） */
const stove = (hz: number): CueDef => ({
  bus: "near",
  db: 0,
  spec: {
    ms: 280,
    parts: [
      { k: "tone", hz, ms: 170, a: 8, tau: 60, h: [[1, 1], [2, 0.18, 0.6], [3, 0.08, 0.4]] },
      { k: "tone", hz: hz * 1.5, at: 90, a: 8, tau: 70, h: [[1, 1], [2, 0.18, 0.6], [3, 0.06, 0.4]] },
    ],
  },
});
/** 案内役の声: 1行に1回だけの、短い一声 */
const say = (from: number, to: number): CueDef => ({
  ...SAY,
  spec: { ms: 90, parts: [{ k: "tone", hz: [[0, from], [0.35, from], [0.75, to], [1, to]], a: 12, tau: 90, h: THROAT }] },
});

const CUES_ = {
  /* ---- 足音（地面ごと）。1歩の合図で1つ */
  "step.snow": {
    ...FOOT,
    spec: {
      ms: 130,
      parts: [
        { k: "grains", n: 16, band: [1600, 3500], len: [5, 9], a: 8, tau: 60 },
        { k: "noise", band: [1300, 4200], a: 8, tau: 26, g: 0.35 },
        { k: "tone", hz: 90, ms: 40, a: 4, tau: 14, g: 0.07 },
      ],
    },
  },
  "step.cobble": {
    ...FOOT,
    spec: {
      ms: 70,
      parts: [
        { k: "tone", hz: 1700, loose: 0.03, a: 0.6, tau: 11 },
        { k: "tone", hz: 3100, loose: 0.03, a: 0.6, tau: 7, g: 0.6 },
        { k: "noise", band: [1200, 6000], ms: 6, a: 0.5, tau: 2, g: 0.5 },
        { k: "tone", hz: 180, loose: 0.03, ms: 25, a: 2, tau: 9, g: 0.35 },
      ],
    },
  },
  "step.pave": {
    ...FOOT,
    spec: {
      ms: 60,
      parts: [
        { k: "tone", hz: 900, loose: 0.03, a: 0.8, tau: 10 },
        { k: "tone", hz: 2200, loose: 0.03, a: 0.8, tau: 5, g: 0.45 },
        { k: "noise", band: [600, 3000], ms: 14, a: 1, tau: 5, g: 0.4 },
      ],
    },
  },
  "step.board": {
    ...FOOT,
    spec: {
      ms: 110,
      parts: [
        { k: "tone", hz: 160, loose: 0.03, a: 1.5, tau: 30 },
        { k: "tone", hz: 320, loose: 0.03, a: 1.2, tau: 24, g: 0.75 },
        /* 板の鳴りの上のほう。スマホのスピーカーで残るのはここだけなので、水のそばの桟橋でも水に負けない量にする */
        { k: "tone", hz: 640, loose: 0.03, ms: 80, a: 1, tau: 20, g: 1 },
        { k: "tone", hz: 1100, loose: 0.03, ms: 50, a: 0.6, tau: 11, g: 1.05 },
      ],
    },
  },
  /* 砂利は雪の粒を半分に。粒を1つずつ離して聞かせる */
  "step.gravel": {
    ...FOOT,
    spec: { ms: 130, parts: [{ k: "grains", n: 8, band: [1600, 5200], len: [4, 8], a: 2, tau: 80 }] },
  },

  /* ---- 揺する・掘る・拾う・手に入れる */
  shake: {
    ...HAND,
    vary: 2,
    jit: [0.97, 1.04],
    spec: {
      ms: 260,
      parts: [
        { k: "noise", band: [1500, 6000], a: 20, tau: 110, am: [14, 0.75] },
        { k: "tone", hz: [420, 360], at: 20, ms: 90, a: 10, tau: 40, g: 0.1, h: [[1, 1], [2, 0.7], [3, 0.5]] },
      ],
    },
  },
  dig: {
    ...HAND,
    vary: 2,
    jit: [0.95, 1.05],
    spec: {
      ms: 110,
      parts: [
        { k: "grains", n: 12, band: [350, 2200], len: [6, 14], a: 5, tau: 50 },
        { k: "tone", hz: [150, 95], ms: 70, a: 2, tau: 22, g: 0.4 },
      ],
    },
  },
  pick: { ...HAND, vary: 2, jit: [0.97, 1.04], spec: { ms: 60, parts: [{ k: "noise", band: [2000, 5000], a: 10, tau: 18 }] } },
  /* 本当は鳴らない音。落ちていくあいだの時間を、耳で追えるようにする */
  fall: { bus: "near", db: -9, spec: { ms: 280, parts: [{ k: "tone", hz: [1250, 520], a: 12, h: [[1, 1], [2, 0.08]] }] } },
  land: {
    bus: "near",
    db: LEVEL.pick,
    vary: 2,
    jit: [0.95, 1.05],
    spec: {
      ms: 90,
      parts: [
        { k: "tone", hz: [240, 200], a: 2, tau: 18, h: [[1, 1], [2, 0.5], [3, 0.45], [4, 0.25]] },
        { k: "grains", n: 7, band: [900, 3200], len: [5, 9], a: 1, tau: 30, g: 1.1 },
      ],
    },
  },
  get: {
    low: true,
    ...HAND,
    rank: 3,
    spec: {
      ms: 160,
      parts: [
        { k: "tone", hz: NOTE.D5, ms: 100, a: 2, tau: 34, h: MALLET },
        { k: "tone", hz: NOTE.A5, at: 70, a: 2, tau: 34, h: MALLET },
      ],
    },
  },
  first: {
    low: true,
    ...HAND,
    rank: 4,
    spec: {
      ms: 320,
      parts: [NOTE.D5, NOTE.F5, NOTE.A5, NOTE.D6].map((hz, i) => ({ k: "tone" as const, hz, at: i * 60, ms: i < 3 ? 120 : 140, a: 2, tau: i < 3 ? 36 : 60, h: MALLET })),
    },
  },
  /* 断り。責める音にしない（低く、短く、小さく） */
  deny: {
    bus: "near",
    db: -10,
    rank: 5,
    spec: {
      ms: 90,
      parts: [
        { k: "tone", hz: 200, ms: 48, a: 3, tau: 18, h: LOW },
        { k: "tone", hz: 160, at: 42, a: 3, tau: 18, h: LOW },
      ],
    },
  },

  /* ---- 押す音（4つの型。断るは deny と同じ波形を、押す音の束で） */
  "ui.press": { ...UI, spec: { ms: 35, parts: [{ k: "tone", hz: 1400, a: 0.8, tau: 9, h: WOOD }] } },
  "ui.decide": {
    ...UI,
    spec: {
      ms: 70,
      parts: [
        { k: "tone", hz: 1400, ms: 25, a: 0.8, tau: 6, g: 0.7, h: WOOD },
        { k: "tone", hz: NOTE.G5, a: 2, tau: 26, h: MALLET },
      ],
    },
  },
  "ui.close": {
    ...UI,
    db: -3,
    spec: {
      ms: 60,
      parts: [
        { k: "tone", hz: 1400, ms: 20, a: 0.8, tau: 5, g: 0.35, h: WOOD },
        { k: "tone", hz: NOTE.D5, a: 2, tau: 22, h: MALLET },
      ],
    },
  },

  /* ---- 料理 */
  "cook.start": {
    ...HAND,
    db: -4,
    spec: {
      ms: 600,
      parts: [
        { k: "tone", hz: 2600, ms: 14, a: 0.5, tau: 3, g: 0.8 },
        { k: "noise", band: [140, 900], at: 60, ms: 120, a: 14, tau: 34, g: 1.4 },
        { k: "noise", band: [2200, 7000], at: 170, a: 60, tau: 160, am: [23, 0.4], g: 0.5 },
        { k: "grains", n: 14, band: [2500, 6500], len: [3, 6], at: 180, a: 20, tau: 220, g: 0.6 },
      ],
    },
  },
  /* 合図の前に始まり、だんだん大きくなる「じゅわ」。終わる所がちょうど合図（`chime4.ts` の `soon4`） */
  "cook.soon": {
    bus: "near",
    db: -14,
    spec: { ms: 1200, parts: [{ k: "noise", band: [2400, 7000], a: 1100, am: [19, 0.35] }, { k: "grains", n: 40, band: [2600, 6500], len: [3, 6], a: 1000, g: 0.7 }] },
  },
  "cook.now1": stove(NOTE.A5),
  "cook.now2": stove(NOTE.C6),
  "cook.now3": stove(NOTE.D6),
  "cook.now4": stove(NOTE.F6),
  "cook.now5": stove(NOTE.G6),
  "cook.now6": stove(NOTE.A6),
  "cook.hit": {
    low: true,
    ...HAND,
    db: -2,
    rank: 3,
    spec: {
      ms: 180,
      parts: [
        { k: "noise", band: [3000, 7000], ms: 60, a: 6, tau: 18, g: 0.4 },
        { k: "tone", hz: NOTE.D5, at: 14, ms: 100, a: 2, tau: 34, h: MALLET },
        { k: "tone", hz: NOTE.A5, at: 74, a: 2, tau: 38, h: MALLET },
      ],
    },
  },
  "cook.done": {
    ...HAND,
    db: -2,
    rank: 4,
    spec: {
      ms: 620,
      parts: [
        { k: "tone", hz: [900, 620], ms: 90, a: 1, tau: 20, h: [[1, 1], [2.3, 0.5, 0.6]] },
        { k: "tone", hz: 1650, at: 110, ms: 70, a: 0.8, tau: 14, g: 0.7, h: [[1, 1], [2.6, 0.4, 0.5]] },
        { k: "tone", hz: NOTE.D5, at: 200, ms: 200, a: 2, tau: 60, h: MALLET },
        { k: "tone", hz: NOTE.A5, at: 290, ms: 220, a: 2, tau: 70, h: MALLET },
        { k: "tone", hz: NOTE.D6, at: 380, a: 2, tau: 80, h: MALLET },
      ],
    },
  },

  /* ---- 島の中の遊び（決定の記録 0134）。気配は小さく、何度鳴っても耳につかない大きさに */
  /* 匂い: 湯気がふわっと来て、鍋の音が遠くで1つ */
  scent: {
    bus: "near",
    db: -17,
    jit: [0.97, 1.03],
    spec: { ms: 700, parts: [{ k: "noise", band: [900, 3200], a: 260, tau: 170, am: [5, 0.35] }, { k: "tone", hz: NOTE.A5, at: 240, a: 20, tau: 120, g: 0.35, h: [[1, 1], [2, 0.1]] }] },
  },
  /* 店の扉の上の鈴 */
  bell: {
    bus: "near",
    db: -8,
    spec: {
      ms: 760,
      parts: [
        { k: "tone", hz: NOTE.A6, ms: 460, a: 1.5, tau: 120, g: 0.8, h: [[1, 1], [2.76, 0.3, 0.5]] },
        { k: "tone", hz: NOTE.D6 * 2, at: 130, a: 1.5, tau: 160, g: 0.7, h: [[1, 1], [2.76, 0.2, 0.5]] },
      ],
    },
  },
  sit: { low: true, ...HAND, db: -9, spec: { ms: 190, parts: [{ k: "tone", hz: 300, a: 3, tau: 26, h: THUD }, { k: "tone", hz: [620, 540], at: 80, ms: 90, a: 14, tau: 30, g: 0.35, h: [[1, 1], [2, 0.5], [3, 0.3]] }] } },
  /* 皿が机に置かれる */
  plate: { low: true, ...HAND, db: -7, spec: { ms: 260, parts: [{ k: "tone", hz: 1650, a: 0.8, tau: 26, h: [[1, 1], [2.6, 0.4, 0.5]] }, { k: "tone", hz: 1980, at: 60, a: 0.8, tau: 34, g: 0.45, h: [[1, 1], [2.6, 0.3, 0.5]] }] } },
  bite: { low: true, ...HAND, db: -8, vary: 2, jit: [0.95, 1.05], spec: { ms: 170, parts: [{ k: "grains", n: 12, band: [900, 3600], len: [5, 10], a: 4, tau: 60 }, { k: "tone", hz: [520, 460], a: 4, tau: 24, g: 0.3 }] } },
  right: { low: true, ...HAND, rank: 3, spec: { ms: 300, parts: [NOTE.F5, NOTE.A5, NOTE.D6].map((hz, i) => ({ k: "tone" as const, hz, at: i * 70, ms: i < 2 ? 130 : 160, a: 2, tau: 46, h: MALLET })) } },
  /* ちがった: 首をかしげる2音。断り（deny）より高く、丸い */
  wrong: { low: true, ...HAND, db: -8, rank: 3, spec: { ms: 240, parts: [{ k: "tone", hz: NOTE.F5, ms: 120, a: 4, tau: 40, h: MALLET }, { k: "tone", hz: NOTE.D5, at: 110, a: 4, tau: 44, h: MALLET }] } },
  /* 灯りがともる */
  lamp: { low: true, bus: "near", db: -8, spec: { ms: 420, parts: [{ k: "tone", hz: 2400, ms: 20, a: 0.6, tau: 4, g: 0.6 }, { k: "tone", hz: NOTE.D6, at: 40, a: 30, tau: 110, h: [[1, 1], [2, 0.15]] }, { k: "tone", hz: NOTE.A6, at: 110, a: 30, tau: 100, g: 0.4 }] } },
  /* 軒の灯りが1つ落ちる: 灯りがともる音の、下がる向き */
  "lamp.out": { low: true, bus: "near", db: -13, spec: { ms: 130, parts: [{ k: "tone", hz: [1174.66, 880], a: 10, tau: 60, h: [[1, 1], [2, 0.12]] }] } },
  crumble: { low: true, bus: "near", db: -9, spec: { ms: 360, parts: [{ k: "grains", n: 22, band: [700, 3400], len: [6, 14], a: 10, tau: 130 }] } },
  /* のぞきこむ: 上がりぎみの、ほそい一声 */
  peek: { low: true, bus: "near", db: -13, spec: { ms: 150, parts: [{ k: "tone", hz: [880, 1174.66], a: 14, tau: 70, h: [[1, 1], [2, 0.12]] }] } },
  sizzle: { low: true, bus: "near", db: -10, jit: [0.94, 1.06], spec: { ms: 480, parts: [{ k: "noise", band: [2200, 7000], a: 20, tau: 150, am: [21, 0.4] }, { k: "grains", n: 16, band: [2500, 6500], len: [3, 6], a: 10, tau: 160, g: 0.6 }] } },
  /* 焦げそう: 木のふたが、かたかた2つ（段が進むほど高い） */
  warn: { low: true, ...HAND, db: -5, spec: { ms: 200, parts: [{ k: "tone", hz: NOTE.A5, ms: 70, a: 1, tau: 20, h: WOOD }, { k: "tone", hz: NOTE.A5, at: 110, a: 1, tau: 24, h: WOOD }] } },
  burnt: { low: true, bus: "near", db: -9, spec: { ms: 480, parts: [{ k: "noise", band: [500, 2400], a: 12, tau: 130 }, { k: "tone", hz: [NOTE.F5, NOTE.D5], at: 90, a: 14, tau: 110, g: 0.3, h: [[1, 1], [2, 0.3]] }] } },
  /* 片づいた・見せ場の終わり */
  clear: { low: true, ...HAND, db: -5, rank: 3, spec: { ms: 420, parts: [NOTE.G5, NOTE.C6, NOTE.D6].map((hz, i) => ({ k: "tone" as const, hz, at: i * 90, ms: i < 2 ? 160 : 240, a: 2, tau: 60, h: MALLET })) } },
  /* 海の霧から、影が1つ浮かぶ */
  shade: { low: true, bus: "near", db: -12, jit: [0.96, 1.04], spec: { ms: 320, parts: [{ k: "bubbles", n: 5, band: [620, 1500], g: 1 }, { k: "tone", hz: [587.33, 783.99], a: 40, tau: 100, g: 0.4 }] } },
  aim: { bus: "near", db: -10, spec: { ms: 60, parts: [{ k: "tone", hz: 1980, a: 0.8, tau: 12, h: WOOD }] } },
  /* 狙いを放す */
  cast: { low: true, bus: "near", db: -9, spec: { ms: 260, parts: [{ k: "noise", band: [900, 4200], a: 70, tau: 60 }] } },
  /* シャッター: 幕が2回 */
  snap: { ...HAND, db: -4, rank: 3, spec: { ms: 130, parts: [{ k: "grains", n: 5, band: [1500, 5200], len: [4, 8], ms: 30, a: 1, tau: 10 }, { k: "tone", hz: 1250, a: 0.6, tau: 9, g: 0.6, h: WOOD }, { k: "tone", hz: 900, at: 72, a: 0.6, tau: 12, g: 0.7, h: WOOD }] } },
  star: { low: true, ...HAND, db: -4, rank: 4, spec: { ms: 260, parts: [{ k: "tone", hz: NOTE.D6, a: 1.5, tau: 70, h: MALLET }, { k: "tone", hz: NOTE.D6 * 2, at: 20, a: 1.5, tau: 60, g: 0.35 }] } },

  /* ---- お金。硬貨1枚。飛ぶ枚数だけ、少しずつ高くして並べる（`route.ts` の `coins4`） */
  coin: {
    bus: "near",
    db: -5,
    rank: 2,
    spec: {
      ms: 110,
      parts: [
        { k: "tone", hz: 2400, a: 0.6, tau: 14, g: 0.5 },
        { k: "tone", hz: 4200, a: 0.6, tau: 26 },
        { k: "tone", hz: 6800, a: 0.6, tau: 16, g: 0.3 },
      ],
    },
  },

  /* ---- 扉とバス */
  "door.wood": {
    low: true,
    ...HAND,
    db: -6,
    spec: {
      ms: 380,
      parts: [
        { k: "tone", hz: 1900, ms: 30, a: 0.6, tau: 5, g: 0.5 },
        { k: "tone", hz: [210, 260], at: 40, ms: 160, a: 40, tau: 90, g: 0.25, h: [[1, 1], [2, 0.8], [3, 0.7], [5, 0.35]] },
        { k: "tone", hz: 140, at: 215, a: 2, tau: 32, h: THUD },
      ],
    },
  },
  /* 鈴つきの木の扉 */
  "door.bell": {
    ...HAND,
    db: -6,
    spec: {
      ms: 900,
      parts: [
        { k: "tone", hz: 1900, ms: 30, a: 0.6, tau: 5, g: 0.4 },
        { k: "tone", hz: 140, at: 60, ms: 160, a: 2, tau: 32, g: 0.7, h: THUD },
        { k: "tone", hz: NOTE.A6, at: 110, ms: 500, a: 1.5, tau: 150, g: 0.6, h: [[1, 1], [2.76, 0.3, 0.5]] },
        { k: "tone", hz: NOTE.D6 * 2, at: 250, a: 1.5, tau: 170, g: 0.45, h: [[1, 1], [2.76, 0.2, 0.5]] },
      ],
    },
  },
  "door.shutter": {
    ...HAND,
    db: -8,
    spec: { ms: 700, parts: [{ k: "grains", n: 15, even: true, band: [700, 3200], len: [16, 26], a: 60 }, { k: "tone", hz: 170, at: 620, ms: 80, a: 2, tau: 18, g: 0.7, h: [[1, 1], [2.4, 0.5]] }] },
  },
  /* バスの扉の「ぷしゅ」 */
  "bus.door": {
    ...HAND,
    db: -6,
    spec: { ms: 620, parts: [{ k: "noise", band: [1800, 7500], a: 12, tau: 120 }, { k: "noise", band: [300, 1500], at: 330, ms: 160, a: 8, tau: 34, g: 0.6 }] },
  },
  /* 発車。低いうなりが上がっていく。小さいスピーカーでも分かるよう、倍音を多くする */
  "bus.go": {
    bus: "near",
    db: -8,
    spec: {
      ms: 1700,
      parts: [
        { k: "tone", hz: [[0, 62], [0.35, 74], [1, 118]], a: 220, tau: 1100, h: [[1, 0.8], [2, 1], [3, 0.8], [4, 0.7], [6, 0.7], [8, 0.7], [10, 0.5], [13, 0.3]] },
        { k: "noise", band: [300, 1500], a: 260, tau: 800, am: [11, 0.4], g: 1 },
      ],
    },
  },

  /* ---- 案内役の声（視聴者さんの住人は鳴らさない） */
  "say.bird": { ...SAY, spec: { ms: 110, parts: [{ k: "tone", hz: [[0, 1400], [0.45, 1900], [1, 1600]], a: 10, tau: 110, h: [[1, 1], [2, 0.15]] }] } },
  "say.nextlevel": say(330, 392),
  "say.takashi": say(220, 196),
  "say.chef": say(175, 208),
  "say.fred": say(294, 349),

  /* ---- まわりの音のうち、点で鳴る小鳥 */
  bird: {
    low: true,
    bus: "amb",
    db: -20,
    jit: [0.92, 1.08],
    spec: {
      ms: 420,
      parts: [
        { k: "tone", hz: [3400, 4200], ms: 70, a: 10, tau: 60 },
        { k: "tone", hz: [4300, 3500], at: 110, ms: 80, a: 10, tau: 60 },
        { k: "tone", hz: [[0, 3500], [0.5, 4500], [1, 3800]], at: 230, ms: 150, a: 14, tau: 80, g: 0.8 },
      ],
    },
  },
} satisfies Record<string, CueDef>;

export type CueId = keyof typeof CUES_;
export const CUES: Readonly<Record<CueId, CueDef>> = CUES_;

/** 回り続ける音（まわりの音）。同時に3つまで。`db` は、いちばん近くに立ったときの大きさ */
const LOOPS_ = {
  wind: {
    bus: "amb",
    db: LEVEL.amb,
    /* 8秒で2回だけ強まる風（揺れの周りが8秒でちょうど閉じるので、輪にしても段が付かない） */
    spec: { ms: 8000, loop: true, seed: 11, parts: [{ k: "noise", band: [200, 700], am: [0.25, 0.6] }, { k: "noise", band: [600, 1400], am: [0.125, 0.95], g: 0.35 }] },
  },
  /* 川と海。流れの雑音と、泡の粒 */
  water: {
    bus: "amb",
    db: -18,
    spec: { ms: 7000, loop: true, seed: 23, parts: [{ k: "noise", band: [350, 1800], am: [2 / 7, 0.35] }, { k: "bubbles", n: 26, band: [420, 1500], g: 0.5 }] },
  },
  market: {
    bus: "amb",
    db: -20,
    spec: { ms: 9000, loop: true, seed: 37, parts: [{ k: "crowd", n: 10, g: 1 }, { k: "grains", n: 5, band: [900, 2600], len: [18, 30], g: 0.05 }] },
  },
  /* 宿の庭のかまど。場所は島の装いの表から渡される（`amb.ts` の `fires`）。渡されるまで鳴らない */
  hearth: {
    bus: "amb",
    db: -20,
    spec: { ms: 5000, loop: true, seed: 41, parts: [{ k: "noise", band: [120, 700], am: [0.6, 0.4] }, { k: "grains", n: 34, band: [1200, 4200], len: [3, 8], g: 0.5 }] },
  },
} satisfies Record<string, CueDef>;
export type LoopId = keyof typeof LOOPS_;
export const LOOPS: Readonly<Record<LoopId, CueDef>> = LOOPS_;

/** 標本化。短い音は高い所まで要るので 44.1kHz、輪・楽器・半秒を超える音と、高い所の無い音（`low`）は 22.05kHz（記憶を半分にする。11kHz までは出る） */
export const RATE = { cue: 44100, long: 22050 } as const;
export const rateOf = (d: Pick<CueDef, "spec" | "low">): number => (d.low || d.spec.ms > 500 ? RATE.long : RATE.cue);
