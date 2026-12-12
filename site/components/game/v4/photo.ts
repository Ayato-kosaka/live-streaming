/**
 * **名所写真家の撮影の決まり（V-C06-1〜V-C06-13）。** 画面もサーバーも知らない純粋な関数だけを置く。
 *
 * 1回の機会で撮る対象を1つ引き、3回とも同じ対象を撮る（V-C06-3）。手ぶれするカメラの枠が対象の上を行き来し、
 * シャッターを押した瞬間の「枠の真ん中と対象の真ん中の離れ」で、その回の成否と星が決まる（K-40）。
 * 3回のうちいちばん良い星を採り、習熟度の上限（K-52）で頭打ちにする。3回とも失敗なら写真は無く、正体も明かさない（V-C06-4）。
 *
 * 判定するのはシャッターを押した回だけ。離れても撮った回は保ち、時計は進めない（V-X08-4）。
 */

import { starCap, type PhotoK } from "./k";
import { rng, type RunBase } from "./run";

/** 部品の入力: 撮る対象の候補（名所） */
export type Subject = {
  id: string;
  name: string;
  /** 撮っているあいだに見せる形（名所の絵。影にして見せる） */
  shape: string;
  /** 撮れたときの写真（あやと島カードの写真があればそれ。無ければ名所の絵） */
  photo: string;
  /** `photo` があやと島カードの写真か */
  card: boolean;
  /** どこで・いつ見たか（明かしたときに出す） */
  place: string;
  date: string;
  v: string;
};

/** 枠の大きさ（見える範囲の幅・高さを 1 としたときの割合） */
export const FRAME = { w: 0.42, h: 0.46 } as const;

/** 揺れの成分（ゆっくり大きく動く3つと、細かい手ぶれ1つ） */
type Wave = { fx: number; fy: number; px: number; py: number; a: number };

export type Shot = {
  /** 枠の真ん中と対象の真ん中の離れ（枠の半分を 1） */
  d: number;
  /** その回の星（失敗は null。上限で頭打ちにした値） */
  star: number | null;
  /** 押した時刻（遊んでいる時間の ms） */
  t: number;
};

export type PhotoResult = { star: number | null; best: number | null; revealed: boolean };

export type PhotoRun = RunBase & {
  game: "photo";
  k: PhotoK;
  subject: Subject;
  /** 対象の真ん中（見える範囲の 0〜1） */
  target: { x: number; y: number };
  waves: Wave[];
  shots: Shot[];
  /** ここまで遊んだ時間（ms） */
  elapsed: number;
  result: PhotoResult | null;
};

/** カメラの速さ（K-40: Lv1 の速さを、習熟度が1つ上がるごとに slowPerLevel ずつ遅くする。半分より遅くはしない） */
export function camSpeed(k: PhotoK, lv: number): number {
  return k.speed * Math.max(0.5, 1 - k.slowPerLevel * (Math.max(1, lv) - 1));
}

/** 対象を1つ引く（候補から同じ重みで。出やすさ K-39 は試算で決めるので、試作では同じにする） */
export function pickSubject<T>(seed: number, subjects: readonly T[]): T {
  const r = rng(seed ^ 0x5bd1e995);
  return subjects[Math.floor(r() * subjects.length) % subjects.length];
}

export function newPhoto(seed: number, subjects: readonly Subject[], lv: number, k: PhotoK, wall: number): PhotoRun {
  const r = rng(seed);
  const target = { x: 0.38 + r() * 0.24, y: 0.42 + r() * 0.16 };
  const base: [number, number, number][] = [
    [0.33, 0.27, 0.52],
    [0.57, 0.71, 0.3],
    [0.91, 1.13, 0.12],
    [2.9, 3.4, 0.06],
  ];
  const waves = base.map(([fx, fy, a]) => ({ fx: fx * (0.9 + r() * 0.2), fy: fy * (0.9 + r() * 0.2), px: r() * Math.PI * 2, py: r() * Math.PI * 2, a }));
  return {
    v: 1,
    game: "photo",
    id: `photo-${wall.toString(36)}-${seed.toString(36)}`,
    seed,
    lv,
    startedAt: wall,
    doneAt: null,
    k,
    subject: pickSubject(seed, subjects),
    target,
    waves,
    shots: [],
    elapsed: 0,
    result: null,
  };
}

/** 枠の真ん中（見える範囲の 0〜1）。遊んでいる時間 t（ms）で決まる */
export function camAt(run: Pick<PhotoRun, "k" | "lv" | "target" | "waves">, t: number): { x: number; y: number } {
  const s = (t / 1000) * camSpeed(run.k, run.lv);
  let x = 0;
  let y = 0;
  for (const w of run.waves) {
    x += w.a * Math.sin(2 * Math.PI * w.fx * s + w.px);
    y += w.a * Math.sin(2 * Math.PI * w.fy * s + w.py);
  }
  /* 揺れの幅は、枠が対象から外れきる大きさ（枠の幅の約0.8倍まで振れる） */
  return { x: run.target.x + x * FRAME.w * 0.8, y: run.target.y + y * FRAME.h * 0.8 };
}

/** 枠の真ん中と対象の真ん中の離れ（枠の半分を 1 とした楕円の距離） */
export function fitDist(cam: { x: number; y: number }, target: { x: number; y: number }): number {
  return Math.hypot((cam.x - target.x) / (FRAME.w / 2), (cam.y - target.y) / (FRAME.h / 2));
}

/** 1回の星（K-40）。離れが hitR を超えたら失敗。習熟度の上限（K-52）で頭打ち */
export function shotStar(d: number, k: PhotoK, lv: number): number | null {
  if (d > k.hitR) return null;
  let star = 1;
  for (const r of k.starR) if (d <= r) star++;
  return Math.min(star, starCap(lv));
}

/** 3回のうち、いちばん良い出来（V-C06-4）。成功が1回も無ければ写真は無く、正体も明かさない */
export function photoResult(shots: readonly Shot[]): PhotoResult {
  let best: number | null = null;
  let star: number | null = null;
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i].star;
    if (s !== null && (star === null || s > star)) {
      star = s;
      best = i;
    }
  }
  return { star, best, revealed: star !== null };
}

/** シャッターを押した（t は遊んでいる時間の ms）。3回撮ったら終わる */
export function photoShoot(run: PhotoRun, t: number, wall: number): PhotoRun {
  if (run.result || run.shots.length >= run.k.shots) return run;
  const d = fitDist(camAt(run, t), run.target);
  const shots = [...run.shots, { d, star: shotStar(d, run.k, run.lv), t }];
  const next: PhotoRun = { ...run, shots, elapsed: Math.max(run.elapsed, t) };
  return shots.length >= run.k.shots ? { ...next, result: photoResult(shots), doneAt: wall } : next;
}
