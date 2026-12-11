"use client";

import { usePathname } from "next/navigation";
import { SOLO_PAGES } from "./solo-pages";

/* 字の多い面（`tools/fonts/subset.py` の `SOLO`）が、自分の書体の1枚だけを読む。
 *
 * 前は全面の `fonts.css` に、面ごとの @font-face（3太さ）と当たり判定を並べていた。
 * **面を足すたびに、関係のないトップまで CSS を払う**——12面で +4.9KB 伸びて、
 * トップの最初の1画面が上限を越えた。いまは面ごとに1枚（`/fonts/solo/<面>.css`）を焼いて、
 * その面の書き出しだけが `<link>` を持つ。**この部品は、字の多い面を持つ段の layout に置く**
 *（`travel/layout.tsx` と `legends/layout.tsx`。段を増やすなら、そこの layout にも置く。`subset.py` が見る）。**面を足しても、ほかの面の CSS は1バイトも増えない。**
 *
 * 一覧（`solo-pages.ts`）も、1枚も、`subset.py` が書く。ここは手で足さない。
 * `precedence` を付けると React が `<head>` に上げて、描く前に読み終わる
 * （書体の宣言が遅れて、最初の1画面だけ端末の字で出る、を作らない）。
 * 当たり判定は 1枚の中の `:root:has(link[rel="canonical"][href$="/<面>"])` なので、
 * 面から面へ移っても、前の面の1枚が次の面に効くことはない。 */
export default function SoloFont() {
  const page = (usePathname() ?? "").replace(/^\/+|\/+$/g, "");
  if (!SOLO_PAGES.has(page)) return null;
  return <link rel="stylesheet" href={`/fonts/solo/${page.replaceAll("/", "_")}.css`} precedence="solo-font" />;
}
