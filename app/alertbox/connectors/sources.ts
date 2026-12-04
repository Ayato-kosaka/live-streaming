import type { NotificationData } from "../types";

/**
 * 投げ銭の出どころ（OBS の URL の `?source=`）。どねる・YouTube（スパチャ）・島（島で受けた投げ銭。決定の記録 0017）。
 *
 * **既定は3つとも。** OBS・PRISM に貼ってある URL は `source` を付けていないので、貼り替えずに島の投げ銭も受ける。
 * `source=doneru,youtube` のように書いた URL は、書いたものだけ（島の投げ銭は受けない）。
 * 知らない名前は捨て、1つも残らなければ既定に戻す（前と同じ）
 */
export const ALERT_SOURCES = ["doneru", "youtube", "island"] as const;
export type AlertSource = (typeof ALERT_SOURCES)[number];

/**
 * 島の投げ銭の通知の `id` の頭（`IslandTipConnector.ts` の `toIslandNotification` が付ける。`island-<seq>`）。
 *
 * 通知は出どころの欄を持たない（島の投げ銭は Doneru の donation と同じ形で出す。決定の記録 0017）。
 * **出どころを見分けるのは、この頭だけ**（額の後ろの字を呼び名にする。決定の記録 0033）。
 * Doneru の通知は Doneru が送ってきた形のままで、`id` を持たないこともある
 */
export const ISLAND_ID_PREFIX = "island-";

/**
 * 島で受けた投げ銭の通知か（`id` の頭で見る）。
 * もう一度出すは、口（`GET /alertbox/{合言葉}/replay`）が `kind: "island"` で返した1件だけが島（`island-replay-<印>`。`replay.ts`）。
 * スパチャと Doneru のもう一度出すは `replay-<印>` で、島にならない（#1516）
 */
export const isIslandTip = (n: NotificationData): boolean =>
  n.type === "donation" && typeof n.id === "string" && n.id.startsWith(ISLAND_ID_PREFIX);

export function parseSourceParam(sourceParam?: string | string[]): AlertSource[] {
  const source = Array.isArray(sourceParam) ? sourceParam[0] : sourceParam;
  const sources = String(source ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is AlertSource => (ALERT_SOURCES as readonly string[]).includes(s));
  return sources.length > 0 ? [...new Set(sources)] : [...ALERT_SOURCES];
}
