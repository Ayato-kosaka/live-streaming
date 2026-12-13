/**
 * **Ver.4 の島のメニューの赤い点。**（#1713。いまの G-139「新しいものがあれば赤い点」を Ver.4 の状態で読む。
 * 読み方は移行の文書 表8-13、条件は表8-14）
 *
 * 点は2通り。どちらも Ver.4 の口の答え（`api4.ts` の `View4` と、部品の欄）だけから数え、口へは何も送らない。
 *
 * | 種類 | 何を数えるか | いつ消えるか |
 * | --- | --- | --- |
 * | 受け取れる（`readyOf4`） | いま押せば手に入るもの（帰った旅・終えられる1品・仕上がった編集・選べる次の趣味） | 受け取ったとき（タイルを開いても消えない） |
 * | 新しい（`countsOf4`） | タイルごとの数が、前にそのタイルを開いたときより増えた（レベル・図鑑・共同クエスト・持ち物の種類） | タイルを開いたとき |
 *
 * 「新しい」は、いまの版の `../Menu.tsx` の `useMenuFresh` と同じ決まりで覚える: **はじめて数を見たときは点を出さない**
 * （島に来た全員の時計に最初から点が付くと、点の意味が無くなる）・数が減ったら覚えも下げる（使って減ってから
 * また増えたときに点を出す）。覚える置き場は、いまの版と分ける（`SEEN_KEY4`。いまの版の覚えを書き換えない）。
 *
 * デイリーは、依頼を終えたときに報酬が入る（受け取る手順が無い。`functions/src/game/v4/daily.ts` の `dailyHit`）ので、
 * 点の条件にしない。市場の売り上げはメニューにタイルが無い（島の市場で受け取る）ので、点にしない。
 * おなかをすかせたペット・元気の戻った世話は、急かさない（V4 仕様の原則4）ので、点にしない。
 */

import type { Hobby4, View4 } from "./api4";

/** 点を付けるタイル（行き方と遊び方は付けない） */
export type Dot4 = "bag" | "level" | "book" | "wear" | Hobby4 | "studio" | "coop";

export const DOT_TILES4: readonly Dot4[] = ["bag", "level", "book", "wear", "travel", "cook", "gourmet", "photo", "pet", "studio", "coop"];

/** 覚える置き場（いまの版は `menu-seen-2`） */
export const SEEN_KEY4 = "menu4-seen-1";

export type Seen4 = Partial<Record<Dot4, number>>;

/** 点を数えるのに読む部品の欄（口が返す形のうち、ここで読む欄だけ） */
type Parts4 = {
  cook?: {
    foods?: { n: number }[];
    dishes?: { n: number }[];
    row?: { play: { done?: boolean } | null }[];
  };
  edit?: { done?: { n: number }; busy?: { endsAt: number }[] };
  book?: { total?: { got: number } };
  coop?: { rows?: { now: number }[] };
};

const zero = (): Record<Dot4, number> => Object.fromEntries(DOT_TILES4.map((id) => [id, 0])) as Record<Dot4, number>;

/**
 * **受け取れるもの**の数（タイルごと）。`now` は手元の時計（Ver.4 の板と同じ。帰る時刻を過ぎた旅・終わる時刻を
 * 過ぎた編集は、口を読み直す前から受け取れるとみなす）。
 * @param v 口の答え
 * @param now いま
 * @return タイルごとの数
 */
export function readyOf4(v: View4, now: number): Record<Dot4, number> {
  const p = v as View4 & Parts4;
  const out = zero();
  /* 島民レベル: 次の趣味を選べる（`choose`。V-A05-2） */
  out.level = v.choice?.length ? 1 : 0;
  /* 旅歩き: 帰った旅（`trip.take`） */
  out.travel = (v.travel?.trips ?? []).filter((t) => t.ready || t.endsAt <= now).length;
  /* クッキング: 終えられる1品（`cook.end`。逃して失敗した1品も、終えて片づける） */
  out.cook = (p.cook?.row ?? []).filter((r) => !!r.play?.done).length;
  /* ショート編集所: 仕上がった編集（`edit.take`） */
  out.studio = (p.edit?.done?.n ?? 0) + (p.edit?.busy ?? []).filter((b) => b.endsAt <= now).length;
  return out;
}

/**
 * **新しいもの**を見る数（タイルごと。どれも遊ぶうちに減らないか、減っても覚えを下げるだけの数）。
 * @param v 口の答え
 * @return タイルごとの数
 */
export function countsOf4(v: View4): Record<Dot4, number> {
  const p = v as View4 & Parts4;
  const out = zero();
  const hobby = (id: Hobby4) => {
    const h = v.hobbies?.find((x) => x.id === id);
    return h ? h.level + (h.open ? 1 : 0) : 0;
  };
  /* 持ち物: 食材と料理の種類の数（同じものが増えただけでは点を出さない。いまの版と同じ） */
  const foods = p.cook?.foods ?? Object.values(v.gather?.have ?? {}).map((n) => ({ n }));
  out.bag = [...foods, ...(p.cook?.dishes ?? [])].filter((x) => x.n > 0).length;
  /* 島民レベルが上がった */
  out.level = v.resident?.level ?? 0;
  /* 図鑑に載った（V4 では図鑑が趣味のタイルから分かれた。V-X02-1） */
  out.book = p.book?.total?.got ?? 0;
  /* 趣味のレベルが上がった・趣味が開いた */
  for (const id of ["travel", "cook", "gourmet", "photo", "pet"] as const) out[id] = hobby(id);
  /* 共同クエストで島の施設が増えた（いまの「島クエストが終わった」） */
  out.coop = (p.coop?.rows ?? []).reduce((a, r) => a + (Number(r.now) || 0), 0);
  return out;
}

/**
 * 覚えを数に合わせる（はじめて見た数は覚えるだけ・減ったら下げる）。変わらなければ同じものを返す。
 * @param seen 覚え
 * @param now いまの数
 * @return 新しい覚え
 */
export function settleSeen4(seen: Seen4, now: Record<Dot4, number>): Seen4 {
  let next: Seen4 | null = null;
  for (const id of DOT_TILES4) {
    const v = seen[id];
    if (v === undefined || now[id] < v) {
      next ??= { ...seen };
      next[id] = now[id];
    }
  }
  return next ?? seen;
}

/**
 * タイルごとの点（受け取れるものがある・前に開いたときより増えた）。
 * @param seen 覚え（`settleSeen4` を通したもの）
 * @param counts いまの数（`countsOf4`）
 * @param ready 受け取れるもの（`readyOf4`）
 * @return タイルごとの点
 */
export function dotsOf4(seen: Seen4, counts: Record<Dot4, number>, ready: Record<Dot4, number>): Record<Dot4, boolean> {
  const out = {} as Record<Dot4, boolean>;
  for (const id of DOT_TILES4) out[id] = ready[id] > 0 || (seen[id] !== undefined && counts[id] > (seen[id] ?? 0));
  return out;
}

/**
 * 次に「受け取れる」が増える時刻（旅が帰る・編集が終わる。無ければ null）。その時に点を数え直す。
 * @param v 口の答え
 * @param now いま
 * @return 時刻
 */
export function nextReady4(v: View4, now: number): number | null {
  const p = v as View4 & Parts4;
  const at = [...(v.travel?.trips ?? []).map((t) => t.endsAt), ...(p.edit?.busy ?? []).map((b) => b.endsAt)].filter((t) => t > now);
  return at.length ? Math.min(...at) : null;
}
