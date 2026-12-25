/**
 * **待つ手順の残り時間**（VS-20。発酵8時間・二度目2時間）。締め切りの時刻はサーバーが返す
 * （`StoryStep4.until`。サーバーの時計）。画面は残りを字にするだけで、待ち時間の値を持たない。
 *
 * React も `@/` も読まない（見張りがその場で tsc に通して読むため）。
 */

/** 端末の時計が口の時計より遅れて見える分（ミリ秒。`clock4.ts` の合わせの誤差）。切り上げる前に引く */
const SKEW_MS = 3000;

/**
 * 残り時間を「あと7時間12分」の形に。分は切り上げる（「あと0分」を出さない）。時計のわずかなずれで、3分の旅に出た直後に
 * 「あと4分」と言わない。
 * 締め切りが無い・過ぎたときは null（もう見に行ってよい）。
 * @param until 締め切りの時刻（ミリ秒）
 * @param now いま（ミリ秒）
 * @return 字か null
 */
export function waitLeft(until: number | null, now: number): string | null {
  if (until === null) return null;
  const ms = until - now;
  if (ms <= 0) return null;
  const min = Math.max(1, Math.ceil((ms - SKEW_MS) / 60_000));
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h === 0) return `あと${m}分`;
  return m === 0 ? `あと${h}時間` : `あと${h}時間${m}分`;
}

/**
 * 次に残り時間の字が変わるまでのミリ秒（分の切れ目。過ぎていれば null）。
 * @param until 締め切りの時刻
 * @param now いま
 * @return ミリ秒か null
 */
export function nextTick(until: number | null, now: number): number | null {
  if (until === null || until <= now) return null;
  const ms = until - now;
  return (ms % 60_000) || 60_000;
}

/**
 * 締め切りの時刻を「14:05」の形に（日本時間）。待つ手順の板が「14:05 ごろ」と出す。
 * 検証用の画面（`GatherBench`）の同じ関数を、遊ぶ人の画面から読まないためにここに置く（VU-12）。
 * @param at 時刻（ミリ秒）
 * @return 字
 */
export function clock(at: number): string {
  return new Date(at).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" });
}

/* ================================================================ 画面に出す3つの言い方（残り・ごろ・まで） */

/**
 * 残り「あと7時間12分」。1分を切った・過ぎたら「まもなく」（秒は出さない。乗り場だけが「あと 9:41」と言っていた）。
 * @param at 終わる時刻（ミリ秒）
 * @param now いま（ミリ秒）
 * @return 字
 */
export const leftAt = (at: number, now: number): string => (at - now < 60_000 ? "まもなく" : (waitLeft(at, now) ?? "まもなく"));

/** 日本時間の月日（日をまたぐ時刻に、日を付けるため） */
const dayAt = (at: number): string => new Date(at).toLocaleDateString("ja-JP", { month: "numeric", day: "numeric", timeZone: "Asia/Tokyo" });

/**
 * 見込みの時刻「14:05ごろ」（できあがる・押せるようになる時刻）。
 * @param at 時刻（ミリ秒）
 * @return 字
 */
export const clockAt = (at: number): string => `${clock(at)}ごろ`;

/**
 * 締め切り「14:05まで」。日をまたぐときは「12/25 14:05まで」。
 * @param at 時刻（ミリ秒）
 * @param now いま（ミリ秒）
 * @return 字
 */
export const untilAt = (at: number, now: number): string => `${dayAt(at) === dayAt(now) ? "" : `${dayAt(at)} `}${clock(at)}まで`;
