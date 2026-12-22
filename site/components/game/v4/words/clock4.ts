/**
 * **言葉の時計**（あいさつの時刻の帯・ゲームの日の連番）。日本時間だけで決める。
 *
 * 端末の時刻では分けない。配信もゲームの日も日本時間で回っているので、旅先や時差のある所から開いた人にも、
 * 島の中の人が同じ時刻のあいさつをする。日の境は 0 時（K-76。`functions/src/game/v4/day.ts` の `day4` と同じ）。
 *
 * **空の色・月・星・暗さの話はしない。** 島の光が時刻で変わらないあいだは、絵と言葉が食い違う。
 */

/** 時刻の帯。朝 5〜・昼 10〜・夕 17〜・配信の前 20〜・配信の時間 22〜・深夜 1〜（5 時まで） */
export type Band4 = "morning" | "day" | "evening" | "pre" | "live" | "late";

/** 帯の始まり（時）。この順に並ぶ。1 時から 5 時までは `late` */
export const BAND_FROM4: readonly (readonly [number, Band4])[] = [
  [1, "late"],
  [5, "morning"],
  [10, "day"],
  [17, "evening"],
  [20, "pre"],
  [22, "live"],
];

/** 日本時間の、日の連番（1970-01-01 から）・時・曜日（0 が日曜） */
export type Clock4 = { day: number; hour: number; dow: number };

const DAY_MS = 86_400_000;
const JST_MS = 9 * 3_600_000;

/**
 * 時刻を、日本時間の日・時・曜日に分ける。
 * @param now いま（ミリ秒）
 * @return 日の連番・時・曜日
 */
export function clock4(now: number): Clock4 {
  const t = now + JST_MS;
  const day = Math.floor(t / DAY_MS);
  return { day, hour: Math.floor((t - day * DAY_MS) / 3_600_000), dow: (((day + 4) % 7) + 7) % 7 };
}

/**
 * 時（日本時間）の属する帯。0 時台は、前の晩の配信の続きなので `live`。
 * @param hour 時（0〜23）
 * @return 帯
 */
export function bandOf4(hour: number): Band4 {
  let b: Band4 = "live";
  for (const [from, band] of BAND_FROM4) if (hour >= from) b = band;
  return b;
}
