/**
 * **音の設定**（消しているか・3本のつまみ）。端末に `gi4:sound` の名で残す。
 *
 * - 消すのは1回（`off`）。つまみの値は消しても残し、戻したら前の大きさで鳴る
 * - 端末に残せないとき（私的な閲覧など）も、開いているあいだは効かせる
 * - 見本の口で遊んだときの設定は、本物と分ける（`local.ts` の `storeKey`）
 */
import { storeKey } from "../../local";

/** 人が動かせる3本と、始めの値（0〜100）。ここに置くのは、はじめの束に音の表まで入れないため */
export type Kind = "music" | "amb" | "voice";
export const VOL0: Readonly<Record<Kind, number>> = { music: 70, amb: 80, voice: 70 };

export type SoundSet = { off: boolean } & Record<Kind, number>;

const KEY = "gi4:sound";
let now: SoundSet | null = null;
const ears = new Set<() => void>();

const pct = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : d);

/** 残っている字を、設定に直す（壊れた字・足りない欄は始めの値） */
export function parseSound(raw: string | null): SoundSet {
  let v: Partial<Record<string, unknown>> = {};
  try {
    const o: unknown = JSON.parse(raw ?? "null");
    if (o && typeof o === "object") v = o as typeof v;
  } catch {
    /* 壊れた字は始めの値に戻す */
  }
  return { off: v.off === true, music: pct(v.music, VOL0.music), amb: pct(v.amb, VOL0.amb), voice: pct(v.voice, VOL0.voice) };
}

/** いまの設定（変わるまで同じ物を返す。`useSyncExternalStore` が読む） */
export function soundNow(): SoundSet {
  if (now) return now;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(storeKey(KEY));
  } catch {
    /* 読めない端末は始めの値 */
  }
  return (now = parseSound(raw));
}

/** 設定を変える。残して、聞いている所へ知らせる */
export function setSound(p: Partial<SoundSet>): void {
  now = { ...soundNow(), ...p };
  try {
    window.localStorage.setItem(storeKey(KEY), JSON.stringify(now));
  } catch {
    /* 残せない端末では、このページのあいだだけ */
  }
  for (const f of [...ears]) f();
}

/** 変わったら呼ぶ。返す関数で外す */
export function onSound(f: () => void): () => void {
  ears.add(f);
  return () => {
    ears.delete(f);
  };
}

/** 画面を先に書き出すときの値（端末の設定はまだ読めない） */
export const SOUND0: SoundSet = parseSound(null);
