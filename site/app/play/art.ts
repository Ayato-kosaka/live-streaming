import ART from "@/public/game/art.json";
import TABLE from "@/content/playArt.json";

/**
 * 遊び方の面の絵。**島のくらしの絵（`public/game/art.json`）の小さい写し**を、鍵で引く。
 *
 * 写しは `tools/game/playthumbs.py` が `public/play/` に焼く。縮める長辺は `content/playArt.json` の1つの表で、
 * 寸法の式（`fit`）はあちらの `box` と同じ。足元（`anchor`）は割合なので、元の絵の値がそのまま効く。
 * 表に無い鍵を呼ぶと書き出しで止まる（焼いていない写しを指して 404 にしない）。
 */

type Row = { src: string; w: number; h: number; anchor: [number, number] };

/** 写し1枚。`ax`・`ay` は足元（絵の枠に対する割合） */
export type Pic = { src: string; w: number; h: number; ax: number; ay: number };

const ROWS = ART as unknown as Record<string, Row>;
const LONG = TABLE.long as Record<string, number>;

/** 長辺を `long` に落としたときの寸法。**伸ばさない。** 丸めは `.5` を上へ（`playthumbs.py` の `half_up`） */
function fit(w: number, h: number, long: number): [number, number] {
  const m = Math.max(w, h);
  if (m <= long) return [w, h];
  const r = long / m;
  return [Math.max(1, Math.floor(w * r + 0.5)), Math.max(1, Math.floor(h * r + 0.5))];
}

/** その絵の写しが在るか（建物の候補は全部 `PLOTS` に在るが、絵は描けたものから入る。0054 決定16） */
export function hasPic(key: string): boolean {
  return !!ROWS[key] && !!LONG[key];
}

export function pic(key: string): Pic {
  const row = ROWS[key];
  const long = LONG[key];
  if (!row || !long) throw new Error(`app/play/art.ts: ${key} の写しが無い（public/game/art.json と content/playArt.json の両方に要る）`);
  const [w, h] = fit(row.w, row.h, long);
  return { src: `/play/${key.replace(/:/g, "-")}.webp`, w, h, ax: row.anchor[0], ay: row.anchor[1] };
}
