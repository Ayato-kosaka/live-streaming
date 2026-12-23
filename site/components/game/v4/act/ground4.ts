/**
 * **足の下は何か**（足音を選ぶ。VU-76）。島の形だけで決まる純粋な関数で、1歩に1回だけ呼ぶ。
 *
 * 橋と桟橋 → 道（あとに書いた道が上に敷かれる）→ 広場 → どれでもなければ雪。大通りは、まん中が車道、両端が歩道。
 */
import type { Ground } from "./bus";
import { onCarriage, polyDist, type Geo } from "../../layout";

/** 道・広場の `surface` → 足音の地面（載っていない字は雪） */
export const GROUND_OF: Readonly<Record<string, Ground>> = {
  asphalt: "pave",
  sidewalk: "pave",
  "cobble-rough": "cobble",
  "cobble-ochre": "cobble",
  "cobble-grey": "cobble",
  steps: "stairs",
  gravel: "gravel",
  boardwalk: "board",
  "packed-snow": "snow",
};
/** 石で組んだ橋（ほかの橋は木。`art.ts` の絵） */
const STONE_BRIDGE: ReadonlySet<string> = new Set(["statue-bridge"]);

/** 島の形のうち、ここが読む所 */
export type Land4 = Pick<Geo, "def" | "bridges" | "onBridge" | "onPier">;

/**
 * 足の下の地面
 * @param l 島の形
 * @param x 足元
 * @param y 足元
 * @return 地面
 */
export function groundAt(l: Land4, x: number, y: number): Ground {
  if (l.onPier(x, y)) return "board";
  if (l.onBridge(x, y)) {
    const b = l.bridges.find(({ ends: [a, z], walkW }) => polyDist(x, y, [a, z]) <= walkW / 2);
    return b && STONE_BRIDGE.has(b.id) ? "cobble" : "board";
  }
  if (onCarriage(l.def, x, y)) return "asphalt";
  for (let i = l.def.paths.length - 1; i >= 0; i--) {
    const p = l.def.paths[i];
    if (polyDist(x, y, p.pts) <= p.w / 2) return GROUND_OF[p.surface ?? ""] ?? "snow";
  }
  for (let i = l.def.areas.length - 1; i >= 0; i--) {
    const a = l.def.areas[i];
    if (((x - a.x) / a.rx) ** 2 + ((y - a.y) / a.ry) ** 2 <= 1) return GROUND_OF[a.surface ?? ""] ?? "snow";
  }
  return "snow";
}
