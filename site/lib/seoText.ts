/**
 * **検索結果に出る題（`<title>`）と一文（`description`）を、面の事実から組む小道具。** #1199 の第2便・#1262
 *
 * 2026-11-18 の本番で、題が15字に届かない面が 89/143（「唐揚げ｜あやと島」の形）、一文が50字に届かない面が
 * 91/143 だった。検索結果では、名前と島の名前だけでは「何の面か」が分からない。
 * 2026-12-08 の本番では、線を `docs/seo.md` 6章の採点（題 25〜45字・一文 80〜160字）に合わせると、
 * 題が25字に届かない面が 48/228、一文が80字に届かない面が 108/228 だった（線が 15字・50字のままで、見張られていなかった）。
 *
 * ## 決めごと
 *
 * - **足すのは、その面に見えている事実だけ**（いつ・どこで・何本・何人）。言い換えの水増しや、
 *   どの面にも同じ決まり文句は足さない（#1196）
 * - 題は `title.template`（`app/layout.tsx`）が後ろに「｜あやと島」（5字）を付ける。付けたあと **25〜32字** の候補を先に選ぶ
 *   （Google の検索結果は全角30字前後で切れる）。無ければ 25〜45字のうちいちばん短いもの。題の頭は主題（名前）のまま
 * - 一文は **80〜160字**。頭に事実（いつ・どこで）、後ろに面の一言。160字を超えるなら頭を落とす（一言だけで 80字に届くなら）。
 *   80字に届かなければ、その面に在る事実の一言（`tails`）を前から順に、届くまで足す
 *
 * 見張りは `python/seo_audit.py` の `title-short` `desc-short`（`--expect prod`）。線の字数はここと同じ（25字・80字）。
 */

const SUFFIX = 5; // 「｜あやと島」
/** 題の線（付けたあと）。`python/seo_audit.py` の `TITLE_SHORT` と同じ */
const TITLE_MIN = 25;
/** 検索結果で切れ始めるあたり。ここまでの候補を先に選ぶ */
const TITLE_FIT = 32;
const TITLE_MAX = 45;
/** 一文の線。`python/seo_audit.py` の `DESC_SHORT` と同じ */
const DESC_MIN = 80;
const DESC_MAX = 160;

const len = (s: string) => [...s].length;

/** "2026-05-03" → "2026年5月" */
export function ym(d: string): string {
  const [y, m] = d.split("-");
  return `${y}年${Number(m)}月`;
}

/** "2026-05-03" → "2026年5月3日" */
export function ymd(d: string): string {
  const [y, m, day] = d.split("-");
  return `${y}年${Number(m)}月${Number(day)}日`;
}

/** 期間。同じ年なら後ろの年を省く（"2025年3月〜6月"）。終わりが無ければ「いま」 */
export function span(from: string, to?: string): string {
  if (!to) return `${ym(from)}〜いま`;
  const [fy] = from.split("-");
  const [ty] = to.split("-");
  if (ym(from) === ym(to)) return ym(from);
  return fy === ty ? `${ym(from)}〜${Number(to.split("-")[1])}月` : `${ym(from)}〜${ym(to)}`;
}

/**
 * 題。候補を長い順に並べる。「｜あやと島」を付けて 25〜32字に収まる最初のもの → 無ければ 25〜45字のうちいちばん短いもの
 * → 無ければ 32字に収まる最初のもの（どれも収まらなければ最後）
 */
export function fitTitle(...cands: string[]): string {
  const total = (c: string) => len(c) + SUFFIX;
  const inRange = (c: string, max: number) => total(c) >= TITLE_MIN && total(c) <= max;
  return (
    cands.find((c) => inRange(c, TITLE_FIT)) ??
    cands.filter((c) => inRange(c, TITLE_MAX)).sort((a, b) => len(a) - len(b))[0] ??
    cands.find((c) => total(c) <= TITLE_FIT) ??
    cands[cands.length - 1]
  );
}

/**
 * 一文。頭（事実）＋本文。160字を超えるなら、本文だけで80字に届くときに限り頭を落とす。
 * それでも80字に届かなければ、`tails`（その面に在る事実の一言）を前から順に、80字に届くまで足す（160字を超える一言は飛ばす）
 */
export function lead(head: string, body: string, ...tails: string[]): string {
  const both = `${head}${body}`;
  if (len(both) > DESC_MAX) return len(body) >= DESC_MIN ? body : both;
  let out = both;
  for (const t of tails) {
    if (len(out) >= DESC_MIN) break;
    if (t && len(out + t) <= DESC_MAX) out += t;
  }
  return out;
}

/**
 * 記事（`/travel/<国>/<街>/<記事>`）の一文。台本の一文（`python/guide_article.py` が 120字までを見る）をそのまま使い、
 * 80字に届かない記事だけ、面に在る事実（答えの要点の見出し・配信の本数）を足す（2026-12-08）
 */
export function articleLead(a: { description: string; answer: { points: { head: string }[] }; streams: { videos: string[] } }): string {
  const heads = a.answer.points.map((p) => p.head);
  return lead(
    a.description,
    "",
    heads.length ? `要点は${heads.join("・")}。` : "",
    a.streams.videos.length ? `配信${a.streams.videos.length}本のアーカイブつき。` : "",
  );
}
