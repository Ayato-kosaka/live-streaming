/**
 * **入口の面（ガイドを書かず、記事だけの街）に、公開の記事が1本も無いまま、印を外していないか。**
 * `docs/adr/0045-city-entry-page.md`・`docs/spec/model.md` M-33
 *
 *     node site/selftest/cityentry_selftest.mjs
 *
 * 終了コード 0=通った / 1=印の無い入口の面に公開の記事が0本（か、面が `CityEntry` を呼んでいない） / 2=名簿が読めない。
 *
 * ## なぜ要るか
 *
 * 入口の面は、記事を載せるためだけの薄い面。**記事が0本なら、中身の無い面が検索に出る**（印を外したのに
 * 記事の印が付いたまま、または記事を消したとき）。印を外す条件は「公開の記事が1本以上」（M-33）。
 * 名簿（`content/cities.ts` の `CITIES` の `entry`）と記事の名簿（`content/travel.ts` の `ARTICLES` の `draft`）を
 * 字で読んで突き合わせる。
 *
 * ## 何を見ているか
 *
 *  1. 本物の名簿: 入口の面ごとに、印が無ければ公開の記事（`draft` の無い記事）が1本以上。面（`app/travel/<国>/<街>/page.tsx`）が在り、`CityEntry` を呼んでいる
 *  2. **対照**（守りを外した写し。1 の見張りが「何も見ていない緑」でないこと。`docs/island-standards.md` §15）:
 *     名簿の写しに、記事の無い入口の面を、印なしで足す → 落ちる／同じ街に印を付ける → 通る／
 *     下書きの記事だけを足す → 落ちる／公開の記事を足す → 通る
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { must, readArray } from "../../tools/sprites/tsread.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(SITE, f), "utf8");

const cities = (src) => must(readArray(src, "CITIES", { keys: ["country", "slug", "draft", "entry"] }), "content/cities.ts の CITIES");
const articles = (src) => must(readArray(src, "ARTICLES", { keys: ["country", "city", "slug", "draft"] }), "content/travel.ts の ARTICLES");

/** 入口の面の問題を並べる。`pageOk` は面の在り処を見る口（対照では常に通す） */
export function problems(cityRows, articleRows, pageOk = () => "") {
  const out = [];
  for (const c of cityRows.filter((r) => r.entry === "true")) {
    const id = `${c.country}/${c.slug}`;
    const pub = articleRows.filter((a) => a.country === c.country && a.city === c.slug && a.draft !== "true");
    if (c.draft !== "true" && pub.length === 0) out.push(`${id}: 印が無いのに公開の記事が0本（記事が出るまで draft: true を付ける）`);
    const bad = pageOk(c);
    if (bad) out.push(`${id}: ${bad}`);
  }
  return out;
}

const pageOk = (c) => {
  const f = join("app", "travel", c.country, c.slug, "page.tsx");
  if (!existsSync(join(SITE, f))) return `面（site/${f}）が無い`;
  return /\bCityEntry\b/.test(read(f)) ? "" : `面（site/${f}）が CityEntry を呼んでいない`;
};

let BAD = 0;
const check = (name, good, why = "") => {
  if (good) return console.log(`  ok   ${name}`);
  BAD++;
  console.log(`  NG   ${name}${why ? ` — ${why}` : ""}`);
  console.log(`::error::${name}${why ? ` — ${why}` : ""}`);
};

const citySrc = read("content/cities.ts");
const artSrc = read("content/travel.ts");
const C = cities(citySrc);
const A = articles(artSrc);
const entries = C.filter((r) => r.entry === "true");
console.log(`# 街 ${C.length}・うち入口の面 ${entries.length}・記事 ${A.length}`);

// 1. 本物の名簿
const real = problems(C, A, pageOk);
check("印の無い入口の面に、公開の記事が1本以上在り、面が CityEntry を呼んでいる", real.length === 0, real.join(" / "));

// 2. 対照。本物の名簿の写しに、足してみる
const fake = { country: "zz", slug: "town", entry: "true" };
const art = (draft) => ({ country: "zz", city: "town", slug: "a", ...(draft ? { draft: "true" } : {}) });
check("対照: 記事の無い入口の面を、印なしで足すと落ちる", problems([...C, fake], A).length === 1);
check("対照: 同じ街に印を付けると通る", problems([...C, { ...fake, draft: "true" }], A).length === 0);
check("対照: 下書きの記事だけでは、印なしだと落ちる", problems([...C, fake], [...A, art(true)]).length === 1);
check("対照: 公開の記事が1本在れば、印なしで通る", problems([...C, fake], [...A, art(false)]).length === 0);
check("対照: 入口の面でない街は数えない（ガイドの街に記事が無くても落ちない）", problems([...C, { country: "zz", slug: "g" }], A).length === 0);

// 3. 本物の読みかた（字から `entry` が読めること）。名簿の字に行を足して読み直す
const injected = cities(citySrc.replace("export const CITIES: CityRow[] = [", 'export const CITIES: CityRow[] = [\n  { country: "zz", slug: "town", name: "テスト", entry: true },'));
check("対照: 名簿の字に足した entry の行が読める", injected.some((r) => r.slug === "town" && r.entry === "true"));
check("対照: 字から読んだ印なしの入口の面は、記事が無ければ落ちる", problems(injected, A).length === 1);

if (BAD) process.exit(1);
console.log(`\nok: 入口の面 ${entries.length} 件（対照 7 件）`);
