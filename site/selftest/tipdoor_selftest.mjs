/**
 * **応援所（`/tip`）の入口が、島の中につながっているか。**
 *
 *   node site/selftest/tipdoor_selftest.mjs
 *
 * 終了コード 0=つながっている / 1=入口が外れている / 2=読めない。
 *
 * 2026-12-24 までは「どこからもつながない・検索に出さない」が決まりだった（決定の記録 0035）。Google の審査が通って
 * つないだので、見る向きを裏返した。置き場は `docs/island-api.md` 13章「公開のしかた」。
 *
 * - `/all` と足もとに道が残っていれば、`tools/sprites/orphanpage.mjs`（入口が1本も無い面）では
 *   「表紙の1本だけ外れた」に気づけない。ここは置き場ごとに見る
 * - **Doneru の入口が残っていることも、同じ場所で見る**（並べる決まり。片方に置き換えない）
 * - 最後に、入口を1つずつ外した写しを通して、その行だけが落ちることを見る（対照）
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fields, readMap } from "../../tools/sprites/tsread.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");

const HOME = "app/page.tsx";
const FRIENDS = "app/friends/page.tsx";
const NORDIC = "app/island/[chapter]/nordic.tsx";
const FOOT = "components/ui/PageShell.tsx";
const PAGE = "app/tip/page.tsx";
const PAGES = "lib/pages.ts";
const DIR = "content/directory.ts";
const LLMS = "app/llms.txt/route.ts";
const SITE_TS = "content/site.ts";

/** 注を落とす（注の中の `/tip` を、入口と数えない） */
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const TIP_HREF = 'href={hrefOf("/tip")}';
const door = (s) => s.includes(TIP_HREF);
/** 足もとの部品の中身だけ（看板やパンくずの字を拾わない） */
const footOf = (s) => s.slice(s.indexOf("export function IslandFooter"), s.indexOf("export default function PageShell"));

/** [名前, ファイル, 見かた, 外しかた（対照）] */
const cut = (from, to = "") => (s) => s.replaceAll(from, to);
const RULES = [
  ["表紙から入れる", HOME, door, cut(TIP_HREF, 'href="/cards"')],
  ["表紙では Doneru の並び（LINKS）のすぐ下に在る", HOME,
    /* 並びを描いたあと、はじめに出てくる島の中への札が応援所 */
    (s) => {
      const list = s.indexOf("LINKS.map(");
      const next = s.indexOf("<Link ", list);
      return list > 0 && next > 0 && door(s.slice(next, s.indexOf(">", next) + 1));
    },
    cut("LINKS.map(", "NONE.map(")],
  ["足もと（全部の面）から入れる", FOOT, (s) => door(footOf(s)), cut(TIP_HREF, 'href="/"')],
  ["/friends から入れる", FRIENDS, door, cut(TIP_HREF, 'href="/me"')],
  ["/friends に Doneru も残っている", FRIENDS, (s) => s.includes("href={doneru.href}"), cut("href={doneru.href}")],
  ["北欧の旅の「応援する」から入れる", NORDIC, door, cut(TIP_HREF, 'href="/me"')],
  ["北欧の旅に Doneru も残っている", NORDIC, (s) => s.includes("href={doneru.href}"), cut("href={doneru.href}")],
  ["外へ出るリンクの表に Doneru が残っている", SITE_TS, (s) => s.includes('id: "doneru"'), cut('id: "doneru"', 'id: "x"')],
  ["索引（sitemap と /all）に出す面になっている", PAGES,
    (s) => fields(readMap(s, "MEMBERS").find(([k]) => k === "/tip")?.[1] ?? "").listed === "true",
    cut('"/tip": { listed: true', '"/tip": { listed: false')],
  ["/all の1行が在る", DIR, (s) => s.includes('"/tip": { note:'), cut('"/tip": { note:', '"/x": { note:')],
  ["llms.txt に載っている", LLMS, (s) => s.includes('line(TIP_PLACE, "/tip"'), cut('line(TIP_PLACE, "/tip"', "line(TIP_PLACE, SITE.url")],
  ["応援所の面が、検索を断っていない", PAGE, (s) => s.includes('path: "/tip"') && !s.includes("robots:"),
    cut('path: "/tip"', 'robots: { index: false }, path: "/tip"')],
];

const src = {};
try {
  for (const [, f] of RULES) src[f] ??= bare(readFileSync(join(SITE, f), "utf8"));
} catch (e) {
  console.error(`✕ 読めない: ${e.message}`);
  process.exit(2);
}

let bad = 0;
const say = (ok, name) => {
  console.log(`  ${ok ? "○" : "✕"} ${name}`);
  if (!ok) {
    bad++;
    console.log(`::error::${name}`);
  }
};

console.log(`[1] 入口 ${RULES.length} 件`);
for (const [name, f, see] of RULES) say(see(src[f]), name);

console.log("[2] 対照（1つ外した写しでは、その行が落ちる）");
for (const [name, f, see, off] of RULES) {
  const broken = off(src[f]);
  say(broken !== src[f] && !see(broken), `外すと落ちる: ${name}`);
}

console.log(bad ? `\n✕ ${bad} 件` : "\n○ 応援所の入口は、全部つながっている");
process.exit(bad ? 1 : 0);
