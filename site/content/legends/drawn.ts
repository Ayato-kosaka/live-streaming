import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type { Pic } from "@/content/guidebook/types";

import type { LegendBook } from "./types";

/**
 * **企画の面の描いた絵**（`public/legends/<企画>/`。絵担当が置く）。書き出すときに1回だけ読む。
 *
 * 置き場（運営が決めた受け渡しの型）: `cover.webp`・`map.webp`・`dishes/<品の id>.webp`・`words/<言葉の id>.webp`・`manifest.json`。
 * **基本用語の絵**は、100品と同じもの（`BookWord.dish`）は品の絵を借り、無いものだけ `words/` に描く（#1404 2026-11-29）。
 * `manifest.json` が在れば、街のガイドの置き場と同じ形（`content/guidebook/manifest.ts` の頭）で読む:
 *
 * ```json
 * { "cover": { "src": "cover.webp", "w": 1600, "h": 900, "alt": "…" },
 *   "map": { "src": "map.webp", "w": 1200, "h": 1400, "alt": "…" },
 *   "dishes": { "vada-pav": { "src": "dishes/vada-pav.webp", "src_small": "…", "w": 800, "h": 800, "alt": "…" } } }
 * ```
 *
 * 無い欄は、決まった名前のファイル（`dishes/<id>.webp`）が在れば使う。**ファイルが無ければ使わない**（壊れた絵の枠を出さない）。
 */
/** 地図の上の街の点（割合 0〜1。地図に札と点線を焼いた道具が書いた位置。回りかたの番号をここに重ねる） */
export type MapSpot = { x: number; y: number };
export type BookDrawn = {
  cover?: Pic;
  /** 貼られたときの顔（`og:image`。1200×630）。字の無い絵（題は og:title が持つ） */
  og?: { src: string; w: number; h: number; alt?: string };
  map?: Pic;
  mapSpots: Record<string, MapSpot>;
  dishes: Record<string, Pic>;
  words: Record<string, Pic>;
};

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

export function readBookDrawn(b: LegendBook): BookDrawn {
  const base = `/legends/${b.slug}`;
  const pub = join(process.cwd(), "public");
  const file = join(pub, base, "manifest.json");
  let raw: Raw = {};
  if (existsSync(file)) {
    try {
      const j = JSON.parse(readFileSync(file, "utf8"));
      if (isObj(j)) raw = j;
    } catch (e) {
      /* **黙って絵なしに落とさない。** 置き場が壊れているのは、描く担当が直すこと */
      throw new Error(`content/legends/drawn.ts: ${base}/manifest.json が読めない（${String(e)}）`);
    }
  }
  const url = (v: unknown) => {
    const s = str(v);
    if (!s || /^https?:/.test(s)) return undefined;
    const p = s.startsWith("/") ? s : `${base}/${s}`;
    return existsSync(join(pub, p)) ? p : undefined;
  };
  const pic = (v: unknown, fallback: string, alt: string): Pic | undefined => {
    const o = isObj(v) ? v : {};
    const src = url(o.src) ?? url(fallback);
    if (!src) return undefined;
    return { src, small: url(o.src_small), w: num(o.w), h: num(o.h), alt: str(o.alt) ?? alt, kind: "illust" };
  };
  const dishes: Record<string, Pic> = {};
  const rawDishes = isObj(raw.dishes) ? raw.dishes : {};
  for (const d of b.dishes) {
    const p = pic(rawDishes[d.id], `dishes/${d.id}.webp`, d.name);
    if (p) dishes[d.id] = p;
  }
  const words: Record<string, Pic> = {};
  const rawWords = isObj(raw.words) ? raw.words : {};
  for (const w of b.words) {
    const p = w.dish ? dishes[w.dish] && { ...dishes[w.dish], alt: w.name } : pic(rawWords[w.id], `words/${w.id}.webp`, w.name);
    if (p) words[w.id] = p;
  }
  const mapSpots: Record<string, MapSpot> = {};
  const rawMap = isObj(raw.map) ? raw.map : {};
  for (const c of Array.isArray(rawMap.cities) ? rawMap.cities : []) {
    if (!isObj(c)) continue;
    const city = str(c.city);
    const x = num(c.x);
    const y = num(c.y);
    if (city && x !== undefined && y !== undefined && x >= 0 && x <= 1 && y >= 0 && y <= 1) mapSpots[city] = { x, y };
  }
  const ogPic = pic(isObj(raw.cover) ? raw.cover.og : undefined, "cover-1200x630.jpg", b.meta.h1);
  return {
    cover: pic(raw.cover, "cover.webp", b.meta.h1),
    og: ogPic?.w && ogPic.h ? { src: ogPic.src, w: ogPic.w, h: ogPic.h, alt: ogPic.alt } : undefined,
    map: pic(raw.map, "map.webp", b.sections.regions),
    mapSpots,
    dishes,
    words,
  };
}

/**
 * **絵の無い品を、下書きのあいだだけ許す。**
 *
 * 絵の無い札は、地域の色の地に名前の頭の1字（`components/guidebook/parts.tsx` の `Picture`）で置く。
 * 街のガイドの決まりは「空のマスを置かない」（`docs/guide-design.md` 4-1）で、字1つの札は穴に近い。
 * 下書きの面は検索にも島のどこにも出ない（M-33）ので、絵担当が描き終えるまでの組み立ての間だけ置く。
 * **印を外す日に1品でも絵が無ければ、書き出しを止める**（ここ）。表紙と地図は、無ければ枠ごと出さない
 */
export function mustBeDrawn(b: LegendBook, d: BookDrawn, draft: boolean) {
  if (draft) return;
  const lost = b.dishes.filter((x) => !d.dishes[x.id]).map((x) => x.id);
  if (lost.length) {
    throw new Error(
      `content/legends/drawn.ts: ${b.slug} は下書きの印を外したのに、絵の無い品が${lost.length}品ある（${lost.slice(0, 5).join(", ")}…）。` +
        `public/legends/${b.slug}/dishes/ に描いてから外す`,
    );
  }
  const lostWords = b.words.filter((x) => !d.words[x.id]).map((x) => x.id);
  if (lostWords.length) {
    throw new Error(
      `content/legends/drawn.ts: ${b.slug} の基本用語に絵の無い言葉が${lostWords.length}つある（${lostWords.slice(0, 5).join(", ")}）。` +
        `public/legends/${b.slug}/words/ に描く（.claude/skills/chatgpt-image/legend_art.py の word:<id>）か、同じ品を dish に書く`,
    );
  }
}
