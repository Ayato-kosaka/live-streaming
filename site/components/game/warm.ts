/**
 * **歩く画面の先読み。** 表紙を見ているあいだ、手の空いた時間に、描き手が最初に必ず読む絵
 * （`scene.ts` の「町の絵と飾りは、はじめに全部読む」の束）を、低い優先度で取りにいく。
 *
 * 「島を歩く」を押してから最初の絵が出るまで、スマホで 2.6〜3.9 秒、画面が変わらなかった
 * （第5周レビュー bugs 2。押したあとに約 4.2MB、うち絵が 3.3MB）。押す前に絵がブラウザの
 * 置き場に入っていれば、押したあとは描くだけになる。
 *
 * - 呼ぶのは `GameLive` の手の空いた時間（`requestIdleCallback`）だけ。描き手そのものは起こさない
 * - 「データを節約」の端末と、遅い回線（2g）では取りにいかない
 * - ここで落とした絵は表示しない（`new Image()` で置き場を温めるだけ）。束の作りは `scene.ts` と同じ鍵で組むが、
 *   1枚多くても少なくても、歩く画面の見た目は変わらない（読むのは描き手のほう）
 */

import { AYATO_WALK_SRC } from "@/lib/ayatoArt";
import { baseOf } from "./art";
import { startTier } from "./begin";
import { firstArts } from "./firstArt";
import { gameIslandOf } from "./islands";
import { sNear } from "./layout";
import { TIERS } from "./tier";
import { ISLAND4 } from "./v4/district";
import { guessOf, readHint } from "./v4/gate4";
import { GROUND4_PRINT, GROUND4_TILES } from "./v4/ground4.gen";

/**
 * 描き手がはじめに必ず読む絵の道（`firstArt.ts`）。温めるのは、答えが来る前に描く見込みの島（`gate4.ts` の `guessOf`）の絵と地面。
 * 前は端末の覚えが `v4` のときだけ Ver.4 の絵を温め、初めて来た人には、もう誰も歩かない前の版の島の絵を取らせていた
 */
export function firstArtSrcs(island: string): string[] {
  const v4 = typeof window !== "undefined" && guessOf(readHint()) === "v4";
  const def = v4 ? ISLAND4 : gameIslandOf(island);
  if (!def) return [];
  const out = new Set<string>();
  const spec = TIERS[startTier()];
  /* 建物の絵は、描き手が最初に読む写し（`baseOf`。`scene.ts` の `pxMax` と同じ式）を温める。細かい絵は近景で近づいてから読む */
  const near = typeof window === "undefined" ? Infinity : sNear(window.innerWidth, window.innerHeight);
  const res = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio || 1, spec.res);
  for (const a of firstArts(def)) out.add(baseOf(a.src, near * 1.1 * res)?.src ?? a.src);
  out.add(AYATO_WALK_SRC);
  if (v4) {
    /* 島ぜんぶの地面の1枚と、降り立つ点のまわりの板（`scene.ts` の `stepBaked` と同じ道と選び方） */
    const at = (name: string) => out.add(`/game/ground/v4/${name}.webp?v=${GROUND4_PRINT}`);
    at("far-lo");
    const lv = spec.ground === "hi" && near * res > 1.7 ? "hi" : "lo";
    const i = Math.floor(def.spawn.x / 256);
    const j = Math.floor(def.spawn.y / 256);
    for (let dj = -2; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (GROUND4_TILES[j + dj]?.[i + di] === "1") at(`${lv}/${i + di}-${j + dj}`);
  }
  return [...out];
}

/** 回線と端末の都合で、先読みしてよいか */
export function mayWarm(): boolean {
  const c = (navigator as unknown as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  if (c?.saveData) return false;
  if (c?.effectiveType && /(^|-)2g$/.test(c.effectiveType)) return false;
  return true;
}

/**
 * 置き場を温める。返す関数で、まだ始まっていない分を取りやめる。
 * `done` は、取りにいった分が全部（落ちたものも含めて）終わったときに1回だけ呼ぶ（取りやめたときは呼ばない）
 */
export function warmArt(srcs: string[], done?: () => void): () => void {
  let stop = false;
  let i = 0;
  let live = 0;
  let fin = false;
  /* 一度に 4 枚まで（ページのほかの取りにいくものを押しのけない） */
  const next = () => {
    if (stop) return;
    if (i >= srcs.length) {
      if (live === 0 && !fin) {
        fin = true;
        done?.();
      }
      return;
    }
    live++;
    const img = new Image();
    img.decoding = "async";
    (img as HTMLImageElement & { fetchPriority?: string }).fetchPriority = "low";
    img.onload = img.onerror = () => {
      live--;
      next();
    };
    img.src = srcs[i++];
  };
  for (let k = 0; k < 4; k++) next();
  return () => {
    stop = true;
  };
}
