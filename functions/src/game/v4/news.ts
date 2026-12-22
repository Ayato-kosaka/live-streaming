/**
 * **その日の島だより**（決定の記録 0121 の「まだ繋いでいないもの」）。前に来てから今日までに
 * 島で起きたことを、最大3行にする。純粋な関数だけで、書類も時計も読み書きしない。
 *
 * - 優先: 建った名所・開いた施設 → 市場で売れた → 帰った旅 → 新しく増えた中身 →
 *   昨日の配信の一言 → 1年前の今日 → どれも無い日は案内鳥の雑談を1つ
 * - **人の名前・利用者の番号を返さない。** 行に入るのは、品・街・施設の id と数、
 *   運営が焼いた一言だけ。島の書類の `people`（数）にも触らない
 * - 初めて来た人（前に来た時刻が無い人）には、島の昔の出来事を「新しい」と言わない
 *
 * 前に来た時刻は `seen4` の欄（`{day, at, prevAt}`）が持つ。**欄はまだ足していない。**
 * デイリーを作る取引の直後に `visit4` を1回呼んで書く（`engine.ts`）。
 */

import {landmark4} from "./catalog";
import {day4} from "./day";
import type {Island4, Life4} from "./shape";

/** 島だよりの行の種類（優先の順） */
export const NEWS_KINDS4 =
  ["built", "sold", "trip", "fresh", "stream", "today", "chat"] as const;
export type NewsKind4 = typeof NEWS_KINDS4[number];

/** 1通に入れる行の上限 */
export const NEWS_MAX4 = 3;
/** 案内鳥の雑談の数（本文は site の `v4/words/chat.data.ts`。数は自己テストが突き合わせる） */
export const NEWS_CHATS4 = 30;

/** 1行。`id` は品・街・施設の id（雑談は番号の字）、`n` は数、`coins` は受け取れる額 */
export type NewsRow4 = {
  kind: NewsKind4;
  id: string;
  n: number;
  /** 建ったのが名所か（施設なら false。`built` の行だけ） */
  landmark?: boolean;
  coins?: number;
  /** 運営が焼いた一言と、その配信（`stream`・`today` の行だけ） */
  text?: string;
  src?: {v: string; t?: string; date: string};
};

/** 運営が焼いた一言（毎晩の焼き込み。まだ無い） */
export type NewsLine4 = {text: string; v: string; t?: string; date: string};

/** 島と人の書類の外にある材料。どれも無くてよい */
export type NewsMore4 = {
  /** 自分の出品のうち、売れて、まだ受け取っていないもの（`market.ts` の `MyListing4`） */
  sold?: readonly {key: string; sold: number; proceeds: number}[];
  /** 新しく増えた中身（`at` は入った時刻） */
  fresh?: readonly {id: string; at: number}[];
  stream?: NewsLine4 | null;
  today?: NewsLine4 | null;
};

/** 来た日の控え（`seen4` の欄） */
export type Seen4 = {day: string; at: number; prevAt: number | null};

/**
 * 来たことを書く。同じ日の2回目からは何も変わらない（読み直し・別の端末でも1日1回）。
 *
 * `prevAt` は、前に来た日の**最初**の時刻。その日に遊んでいる最中に建った名所は、
 * 本人が見ていても、次の日の島だよりにもう1度出る。最後に居た時刻を持つには
 * 開くたびに書き込みが要るので、直すかは紙の画面を作る段（決定の記録 0122）で決める。
 * @param {Seen4 | null | undefined} seen 前の控え
 * @param {number} now いま
 * @return {{seen: Seen4, first: boolean}} 新しい控えと、その日の初回か
 */
export function visit4(seen: Seen4 | null | undefined, now: number):
  {seen: Seen4; first: boolean} {
  const day = day4(now);
  if (seen && seen.day === day) return {seen, first: false};
  return {seen: {day, at: now, prevAt: seen ? seen.at : null}, first: true};
}

const line = (kind: "stream" | "today", x: NewsLine4): NewsRow4 => ({
  kind, id: x.v, n: 1, text: x.text,
  src: {v: x.v, date: x.date, ...(x.t ? {t: x.t} : {})},
});

/**
 * 島だよりの行。
 * @param {object} s 人ごとの書類（旅の欄だけを読む）
 * @param {object | null} book 島の書類（開いた時刻の欄だけを読む）
 * @param {number | null} prevAt 前に来た時刻（初めてなら null）
 * @param {number} now いま
 * @param {NewsMore4} more 書類の外の材料
 * @return {NewsRow4[]} 1〜3行
 */
export function news4(
  s: Pick<Life4, "trips">, book: Pick<Island4, "open"> | null,
  prevAt: number | null, now: number, more: NewsMore4 = {},
): NewsRow4[] {
  const rows: NewsRow4[] = [];
  const since = (at: number) =>
    prevAt !== null && at > prevAt && at <= now;

  const open = Object.entries(book?.open ?? {})
    .filter(([, at]) => since(at)).sort((a, b) => b[1] - a[1]);
  for (const mark of [true, false]) {
    const hit = open.filter(([id]) => !!landmark4(id) === mark);
    if (hit.length) {
      rows.push({kind: "built", id: hit[0][0], n: hit.length,
        landmark: mark});
    }
  }

  const sold = (more.sold ?? []).filter((x) => x.sold > 0 && x.proceeds > 0)
    .sort((a, b) => b.proceeds - a.proceeds);
  if (sold.length) {
    rows.push({kind: "sold", id: sold[0].key,
      n: sold.reduce((a, x) => a + x.sold, 0),
      coins: sold.reduce((a, x) => a + x.proceeds, 0)});
  }

  const home = Object.values(s.trips ?? {}).filter((t) => since(t.endsAt))
    .sort((a, b) => b.endsAt - a.endsAt);
  if (home.length) {
    rows.push({kind: "trip", id: home[0].city ?? "", n: home.length});
  }

  const fresh = (more.fresh ?? []).filter((x) => since(x.at))
    .sort((a, b) => b.at - a.at);
  if (fresh.length) {
    rows.push({kind: "fresh", id: fresh[0].id, n: fresh.length});
  }
  if (more.stream) rows.push(line("stream", more.stream));
  if (more.today) rows.push(line("today", more.today));

  if (!rows.length) {
    const no = Math.floor(Date.parse(`${day4(now)}T00:00:00Z`) / 86_400_000);
    rows.push({kind: "chat", id: String(no % NEWS_CHATS4), n: 1});
  }
  return rows.slice(0, NEWS_MAX4);
}
