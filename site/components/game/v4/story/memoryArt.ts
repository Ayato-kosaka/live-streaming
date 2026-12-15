/**
 * **思い出の場面の画の出所**（物語の仕様 VS-4・#384 ⑦「思い出の場面の動画の画が出ていない」）。
 *
 * 場面の枠に出す画を、前から順に試す並びで返す（読めなければ次へ。最後は必ず題の絵）:
 *
 * | 順 | 画 | どこから |
 * | --- | --- | --- |
 * | 1 | 島のカードの写真・配信の画面の1枚 | 台本の `Memory.photo`（`/game/story/memory-<場面>.webp`。置いた場面だけ） |
 * | 2 | その配信の YouTube の画 | `https://i.ytimg.com/vi/<動画の id>/hqdefault.jpg`（台本の `Memory.video`） |
 * | 3 | 配信の題の入った絵 | 台本の `Memory.title`・日付・場所（画面が描く。灰色の再生の印だけにしない） |
 *
 * YouTube は、画の無い動画にも小さな印の画（横 120px）を返すことがあるので、読めた画の横が `THUMB_MIN_W` より
 * 小さければ読めなかったと見なす（画面の `onLoad`）。
 *
 * React も `@/` も読まない（見張り `site/selftest/story_memoryart_selftest.mjs` がその場で tsc に通して読むため）。
 */

import type { Memory } from "./script";

/** 画の出所1つ */
export type MemoryArt4 = { kind: "photo"; src: string } | { kind: "thumb"; src: string } | { kind: "title" };

/** YouTube の動画の id の形（11字） */
export const VIDEO_ID4 = /^[A-Za-z0-9_-]{11}$/;

/** YouTube の画の横がこれより小さければ、画の無い動画の印と見なす（印は横 120px。hqdefault は 480px） */
export const THUMB_MIN_W = 200;

/**
 * その配信の YouTube の画（hqdefault・480×360。16:9 の動画は上下に黒い帯が付くので、画面は枠いっぱいに切って敷く）。
 * @param video 動画の id
 * @return 画の URL（id の形でなければ null）
 */
export function memoryThumb(video: string): string | null {
  return VIDEO_ID4.test(video) ? `https://i.ytimg.com/vi/${video}/hqdefault.jpg` : null;
}

/**
 * **場面の画を試す並び。** 写真 → YouTube の画 → 題の絵。最後はいつも題の絵（読めないときに枠が空にならない）。
 * @param m 思い出の場面
 * @return 並び
 */
export function memoryArts(m: Memory): MemoryArt4[] {
  const out: MemoryArt4[] = [];
  if (m.photo) out.push({ kind: "photo", src: m.photo });
  const t = memoryThumb(m.video);
  if (t) out.push({ kind: "thumb", src: t });
  out.push({ kind: "title" });
  return out;
}
