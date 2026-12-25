/**
 * **中庭のコンロの、立つ点と物の置き場。**（VU-104）数はどれも島の単位（主人公の背が 60）
 *
 * 主人公は台の**内側の横**に立つ（正面に立つと、鍋と皿が体に隠れる）。並びは `district.ts` の `STOVES4`（番号の順に開く）
 */

import { COURTYARD } from "../../island4";
import { CHEF_AT4, STOVES4 } from "../../district";
import type { P4 } from "../stage";

/** コンロの番号（1から）→ 台の足元 */
export const stoveAt = (no: number): P4 => {
  const [x, y] = STOVES4[Math.max(0, Math.min(STOVES4.length, no) - 1)];
  return { x, y };
};
/** 台の横の、立つ点（中庭のまん中の側） */
export const standAt = (no: number): P4 => {
  const s = stoveAt(no);
  return { x: s.x + (s.x < COURTYARD.x ? 1 : -1) * 48, y: s.y + 9 };
};
/** 鍋・皿を置く棚（窯の口の前。足元からの高さ） */
export const SHELF = 21;
export const shelfAt = (no: number): P4 => {
  const s = stoveAt(no);
  return { x: s.x, y: s.y - SHELF };
};
/** 泡の高さ（煙突に掛かる所。もっと上げると、奥の台の鍋に前の台の泡が乗り、どちらの台の泡か分からなくなる） */
export const BUBBLE_UP = 86;
/** 材料を渡してくれる宿の人（シェフおじ）の手元 */
export const GIVER: P4 = { x: CHEF_AT4[0], y: CHEF_AT4[1] - 34 };
/** 中庭が見えているとみる広さ（主人公から台まで） */
export const COURT_FAR = 330;
/** 焦げずに待っている品・できた皿の泡を、画面のふちにも出す近さ */
export const EDGE_FAR = 560;
/** 台の数だけの点の番号（`cook:1`〜） */
export const spotId = (no: number): string => `cook:${no}`;
export const spotNo = (id: string): number | null => (id.startsWith("cook:") ? Number(id.slice(5)) || null : null);
