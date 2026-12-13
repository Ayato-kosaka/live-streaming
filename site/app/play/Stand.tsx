import type { CSSProperties } from "react";
import { AYATO_H_PX, AYATO_SRC, AYATO_W } from "@/lib/ayatoArt";
import { pic } from "./art";

/**
 * **遊び方の面の絵を立てる部品。**（`page.tsx` と、Ver.4 の章の絵 `components/game/v4/Play4Art.tsx` が使う）
 *
 * 島のくらしの絵の小さい写し（`./art.ts`）を枠の割合で立てる `Stand`、あやとの決まった姿 `Ayato`、
 * 画面の写し `Shot`。いまの版の章と Ver.4 の章が、同じ置き方で絵を出すために1か所に置く。
 */

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/**
 * 枠の中に絵を1枚立てる。`x`・`y` は足元の位置、`w` は絵の幅（どれも枠の割合）。
 * `ar` は枠の横÷縦。足元は絵の `anchor`（島と同じ決め）。
 */
export function Stand({ k, x, y, w, ar, eager, z }: { k: string; x: number; y: number; w: number; ar: number; eager?: boolean; z?: number }) {
  const p = pic(k);
  const hf = w * ar * (p.h / p.w);
  const style: CSSProperties = { left: pct(x - p.ax * w), top: pct(y - p.ay * hf), width: pct(w), zIndex: z };
  return (
    <img className="pl-st" src={p.src} width={p.w} height={p.h} alt="" style={style} decoding="async" loading={eager ? undefined : "lazy"} />
  );
}

/** あやとの決まった姿（遊ぶ人の姿）。`Stand` と同じ置き方で、絵は島と同じ1枚（`lib/ayatoArt.ts`） */
export function Ayato({ x, y, w, ar, eager, z }: { x: number; y: number; w: number; ar: number; eager?: boolean; z?: number }) {
  const hf = w * ar * (AYATO_H_PX / AYATO_W);
  const style: CSSProperties = { left: pct(x - 0.5 * w), top: pct(y - hf), width: pct(w), zIndex: z };
  return (
    <img className="pl-st" src={AYATO_SRC} width={AYATO_W} height={AYATO_H_PX} alt="" style={style} decoding="async" loading={eager ? undefined : "lazy"} />
  );
}

/** 頭の1枚の横÷縦（`play.css` の `.pl-hero-art` の `aspect-ratio` と同じ） */
export const HERO_AR = 16 / 10;
/** 章の中の描いた絵の横÷縦（`.pl-art`） */
export const ART_AR = 16 / 10;

/** 画面の写しの寸法（`public/play/shot/*.webp`。390×844 の画面を 2 倍で撮り、幅 600 に縮めたもの） */
const SHOT = { w: 600, h: 1298 } as const;
export type ShotId = "start" | "walk" | "menu" | "errand" | "farm" | "cook" | "level" | "pet" | "build" | "store" | "wear";

/** 画面の写し1枚（スマホの枠に入れる。押せないので平ら） */
export function Shot({ id, alt }: { id: ShotId; alt: string }) {
  return (
    <figure className="pl-shot">
      <img src={`/play/shot/${id}.webp`} width={SHOT.w} height={SHOT.h} alt={alt} loading="lazy" decoding="async" />
    </figure>
  );
}
