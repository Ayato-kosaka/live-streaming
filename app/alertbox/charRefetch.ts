/**
 * キャラクターの絵が読めなかったときに、名簿を**1回だけ**読み直す判定（着せ替え。決定の記録 0040 の決定8）。
 *
 * 着替えると、置き場の原寸の URL（合言葉つき）が変わる/消える。アラートは名簿を10分ごとにしか
 * 読み直さないので、着替えから最大10分、手元の URL が 403/404 になる。そのとき配信に壊れた絵や
 * 空の枠を出さないために、読めなかったその場で名簿を読み直す。
 *
 * **連打しない。** 前の読み直しから60秒は読み直さない（絵が読めない理由は着替えだけではない。
 * 電波が切れた日に、投げ銭のたびに口を叩かない）。**同時に2本走らせない**（本絵と動画の下敷きが
 * 同時にこけても、口へは1本。あとから来たほうは走っている1本の答えを待つ）。
 *
 * 画面（`index.tsx`）からは切り離してある。判定はここの純関数だけで、試験はここを叩く
 * （`__tests__/charRefetch.test.ts`）。
 */
import { matchViewerByNickname } from "./matching.utils";
import type { AlertViewer } from "./types";

/** 絵が読めなかったときの読み直しは、前の読み直しからこれだけ空ける */
export const CHAR_REFETCH_GAP_MS = 60 * 1000;

/** 読み直しの見張り。`lastAt` は絵が読めなかったことで読み直した時刻（10分ごとの読み直しは数えない） */
export type RefetchGate = { lastAt: number | null; inFlight: boolean };

/**
 * 読み直すか。
 * - `inFlight` … いま1本走っている。2本目は出さず、その答えを待つ
 * - `tooSoon` … 前の読み直しから60秒たっていない。読み直さず、いま手元の名簿で見る
 * - `go` … 読み直す
 */
export type RefetchDecision = "go" | "inFlight" | "tooSoon";

export function refetchDecision(gate: RefetchGate, now: number, gapMs: number = CHAR_REFETCH_GAP_MS): RefetchDecision {
  if (gate.inFlight) return "inFlight";
  if (gate.lastAt !== null && now - gate.lastAt < gapMs) return "tooSoon";
  return "go";
}

/**
 * 読み直した名簿で、同じ人の絵の URL が**変わったか。**
 * 変わっていればその URL、変わっていない・名簿に居ない・絵が無いなら null（既定の絵に落とす）。
 * 当て方は通知のときと同じ `matchViewerByNickname`（別の当て方を作らない）。
 */
export function changedIconUrl(
  viewers: AlertViewer[],
  nickname: string | null | undefined,
  failedUrl: string
): string | null {
  const next = matchViewerByNickname(viewers, nickname)?.iconUrl ?? null;
  return next && next !== failedUrl ? next : null;
}

/** 読み直しを頼んだ答え。`ok` は名簿を取れて差し替えたか（`tooSoon` のときは読んでいないので false） */
export type RefetchResult = { decision: RefetchDecision; ok: boolean };

/**
 * 名簿の読み直しを1本に束ねる。
 *
 * `load` は名簿を取って差し替える関数（取れたら true。**こけた回は名簿を捨てない**のは `load` の側の約束）。
 * `run()` は絵が読めなかったときの読み直し（60秒の守りを通る）。
 * `run({ timer: true })` は起動時と10分ごとの読み直し（60秒の守りは通らず、時刻も付けない。2本目にはならない）。
 */
export function createCharRefetch(
  load: () => Promise<boolean>,
  now: () => number = () => Date.now(),
  gapMs: number = CHAR_REFETCH_GAP_MS
) {
  const gate: RefetchGate = { lastAt: null, inFlight: false };
  let flight: Promise<boolean> | null = null;
  return {
    gate,
    async run(opts: { timer?: boolean } = {}): Promise<RefetchResult> {
      const decision = opts.timer ? (gate.inFlight ? "inFlight" : "go") : refetchDecision(gate, now(), gapMs);
      if (decision === "inFlight" && flight) return { decision, ok: await flight };
      if (decision === "tooSoon") return { decision, ok: false };
      gate.inFlight = true;
      if (!opts.timer) gate.lastAt = now();
      const p = (async () => {
        try {
          return await load();
        } catch {
          return false;
        } finally {
          gate.inFlight = false;
          flight = null;
        }
      })();
      flight = p;
      return { decision: "go", ok: await p };
    },
  };
}

/**
 * いま出す絵の URL。読めなかった URL は `fixes` で置き換える（置き換え先がまだ決まっていなければ null＝何も出さない）。
 * 置き換え先もこけたら、その先もたどる（新しい URL → 既定の絵）。
 */
export function shownCharUrl(url: string | null, fallback: string, fixes: ReadonlyMap<string, string | null>): string | null {
  let cur = url || fallback;
  for (let i = 0; i < 4 && fixes.has(cur); i++) {
    const to = fixes.get(cur);
    if (!to) return null;
    cur = to;
  }
  return fixes.has(cur) ? null : cur;
}
