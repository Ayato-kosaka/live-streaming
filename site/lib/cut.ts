/**
 * 字を、切れ目の**うしろ**で分ける（「の」「と」や句読点を前の塊に残す。画面の折り返しに使う）。
 *
 * 正規表現の後読み（`(?<=…)`）で書かない。iOS 16.3 までの Safari は後読みを知らず、**読み込んだだけで**その束ごと落ちる
 * （2026-12-23。iPhone 7・6s などで島が一度も開かなかった）。見張りは `site/selftest/oldsafari_selftest.mjs`
 * @param t 字
 * @param re 切れ目（`g` 付き）
 * @return 分けた字（つなぐと元の字。空の塊は無い）
 */
export function cutAfter(t: string, re: RegExp): string[] {
  const out: string[] = [];
  let at = 0;
  for (const m of t.matchAll(re)) {
    const end = m.index! + m[0].length;
    if (end <= at) continue;
    out.push(t.slice(at, end));
    at = end;
  }
  if (at < t.length) out.push(t.slice(at));
  return out;
}
