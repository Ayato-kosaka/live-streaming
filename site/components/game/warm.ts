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
import { PLACES } from "@/components/island/layout";
import { ART, baseOf, bridgeArt, hasGameArt, spriteArt, townArt, type Art } from "./art";
import { gameIslandOf } from "./islands";
import type { HouseDef } from "./islands/types";
import { newFacilities, sNear } from "./layout";

/** 描き手がはじめに必ず読む絵の道（`scene.ts` の `first` と同じ並び） */
export function firstArtSrcs(island: string): string[] {
  const def = gameIslandOf(island);
  if (!def) return [];
  const out = new Set<string>();
  /* 建物の絵は、描き手が最初に読む写し（`baseOf`。`scene.ts` の `pxMax` と同じ式）を温める。細かい絵は近景で近づいてから読む */
  const pxMax = typeof window === "undefined" ? Infinity : sNear(window.innerWidth, window.innerHeight) * 1.1 * Math.min(window.devicePixelRatio || 1, 2);
  const add = (a: Art | null | undefined) => {
    if (a?.src) out.add(baseOf(a.src, pxMax)?.src ?? a.src);
  };
  const keys = [
    ...def.ground.map((g) => g.art),
    ...def.decor.map((d) => d.art),
    ...def.trees.kinds,
    ...def.trees.smallKinds,
    ...(def.centerpiece ? [def.centerpiece.art] : []),
    "rock-a",
    "rock-b",
    "errand-post",
    "errand-bird",
    "errand-bird-fly",
    "signpost-flags",
    "sit-a",
    "sit-b",
  ];
  for (const k of keys) add(ART[k]);
  const houses: HouseDef[] = [
    ...PLACES.filter((p) => def.town[p.id]).map((p) => def.town[p.id]),
    def.recipe,
    ...(def.wardrobe ? [def.wardrobe] : []),
    ...(def.petShop ? [def.petShop] : []),
    ...(def.store ? [def.store] : []),
    ...newFacilities(def)
      .filter(([, h]) => hasGameArt(h.art))
      .map(([, h]) => h),
  ];
  for (const h of houses) {
    add(townArt(h));
    if (h.prop && !h.prop.sprite.startsWith("@")) add(spriteArt(h.prop.sprite, h.prop.h));
  }
  for (const b of def.bridges) add(bridgeArt(b.id));
  out.add(AYATO_WALK_SRC);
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
