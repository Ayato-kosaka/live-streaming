import { placeById } from "@/components/island/layout";
import { APPS, PAST_APPS } from "@/content/apps";
import { GAME_PUBLIC } from "@/content/game";
import { guidebookOf } from "@/content/guidebook";
import { LEGENDS } from "@/content/legends";
import { bookOf } from "@/content/legends/index";
import { PROJECTS } from "@/content/projects";
import { RECIPES } from "@/content/recipes";
import { PLAY_DESCRIPTION, PLAY_NAME } from "@/content/play";
import { LINKS, SITE } from "@/content/site";
import { TIP_LEAD, TIP_PLACE } from "@/content/tip";
import { STREAM_TYPES } from "@/content/streamTypes";
import { TRAVEL, TRAVEL_PLACES, publicArticles, publicCities } from "@/content/travel";
import { entryOf } from "@/content/travel/entry";
import { abs } from "@/lib/jsonld";

/**
 * **`/llms.txt`——AI の読み手に「島が何で、どの面に何があるか」を1枚で渡す。**（#1262）
 *
 * AI の回答のための読み手（GPTBot・ClaudeBot・PerplexityBot ほか）は JS を動かさず、1面ずつ取りに来る。
 * 島には 140面あまりあり、どれが街の案内で、どれが旅の記録かは、面を開くまで分からない。
 * llms.txt（https://llmstxt.org/）の形で、島の説明と面の一覧を Markdown 1枚にする。
 *
 * ## 決めごと
 *
 * - **手で並べない。** 面の名簿（sitemap と同じ `content/*`）から毎回作る。面が増えれば、ここも増える
 *   （手で書いた一覧は、書いた日から古くなる。`docs/island-standards.md` 8章）
 * - 一行の説明は、面に見えている一文（`summary` `note` `lead` `description`）。ここで言い換えない
 * - 公開前の面（`draft`）は載せない（sitemap と同じ `publicCities` `publicArticles`。下書きの企画は `PROJECTS` に入らない）
 * - 国の面は sitemap と同じ名簿（`TRAVEL_PLACES`）から。前は `COUNTRIES`（歩き終わった国）だけを読んでいて、いま歩いている国
 *   （`GUIDE_ONLY`）の面が sitemap に在るのに載っていなかった。入口の面（記事だけの街。ADR 0045）も、記事の行とは別に1行ずつ載せる
 *   （2026-12-08。前は「記事の行から辿れる」として載せず、sitemap に在る8面が抜けていた）
 * - 数（何本・何カ国）は書かない。読んだ日によって変わる数は、面のほうが持つ
 */
export const dynamic = "force-static";

const line = (name: string, path: string, note?: string) =>
  `- [${name}](${abs(path)})${note ? `: ${note.replace(/\s+/g, " ").trim()}` : ""}`;

export function GET() {
  const youtube = LINKS.find((l) => l.id === "youtube")?.href;
  /* 街の案内（ガイドブック）は、ガイドを書いた街だけ。入口の面（`entry`）の街は、面に並んでいる記事の題を一行の説明に（ADR 0045） */
  const guides = publicCities().filter((c) => !c.entry).map((c) => {
    const g = guidebookOf(c.country, c.slug);
    return line(g?.title ?? c.name, c.href, g?.description);
  });
  const entries = publicCities().filter((c) => c.entry).map((c) => {
    const e = entryOf(c.country, c.slug);
    return line(`${e.city.name}（${e.countryName}）の旅の記事`, c.href, e.articles.map((a) => a.title).join("・"));
  });
  const articles = publicArticles().map((a) => {
    const city = publicCities(a.country).find((c) => c.slug === a.city);
    return line(`${city?.name ?? a.city}の${a.crumb}`, a.href);
  });
  const out = [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}`,
    "",
    "あやと（配信者）が旅先から毎晩 YouTube で生配信している、その配信の記録を、視聴者さんと一緒に島の形にまとめたサイトです。" +
      "文は配信の記録から「あやと島案内鳥」がまとめています。行った街の案内には、実際に払った額・歩いた道・配信の場面へのリンクと、" +
      "調べた事実の出どころを付けています。",
    "",
    `- ${placeById("about").label}: ${abs("/about")}`,
    ...(youtube ? [`- 配信（YouTube のチャンネル）: ${youtube}`] : []),
    `- 島ぜんぶの一覧: ${abs("/all")}`,
    "",
    "## 街の案内（ガイドブック）",
    "",
    "その街で見たいもの・食べたいもの・買いたいもの、基本情報（行き方・お金・治安）、地区ごとの地図。",
    "",
    ...guides,
    ...entries,
    ...articles,
    "",
    "## 歩いた国（旅の記録）",
    "",
    line("歩いた国の地図", TRAVEL, "2024年9月に日本を出てから歩いた国と、その線"),
    /* 歩き終わった国（`country` を持つ）は面の一言。いま歩いている国の一言は国の表に無い（面が滞在の表から組む）ので付けない */
    ...TRAVEL_PLACES.map((p) => line(p.name, p.href, p.country?.summary)),
    "",
    "## 配信で作った料理",
    "",
    line("クッキング・スタンプ帳", "/kitchen", "旅先の借りたキッチンで、企画会議→買い出し→調理の3日がかりで作ってきた料理"),
    ...RECIPES.map((r) => line(r.name, `/kitchen/${r.slug}`, r.note)),
    /* 配信の料理を島で作る遊び（ADR 0055）。**出す日（`GAME_PUBLIC`）までは載せない**——sitemap・`/all` と同じスイッチ */
    ...(GAME_PUBLIC ? [line(PLAY_NAME, "/play", PLAY_DESCRIPTION)] : []),
    "",
    "## 伝説の企画",
    "",
    ...LEGENDS.map((l) => line(l.title, `/legends/${l.slug}`, l.lead)),
    /* 面の印の付いた企画（始まる前から面を持つ。M-8）。**下書きの企画は `PROJECTS` に入らないので載らない**（M-33） */
    ...PROJECTS.filter((p) => p.book).map((p) => line(p.title, `/legends/${p.slug}`, bookOf(p.slug).book.meta.description)),
    "",
    "## 配信の型",
    "",
    ...STREAM_TYPES.map((t) => line(t.name, `/streams/${t.slug}`, t.lead)),
    "",
    "## 月ごとのふりかえり",
    "",
    /* 月の面は1行だけ。`content/months.ts`（額つきの順位を持つ）を読んでよいのは月の面だけなので
       （`docs/island-money.md` 2.1・`python/months_safe_selftest.py`）、ここでは月ごとに並べない */
    line("月ごとのふりかえり", "/months", "ひと月ずつの配信の記録。出席ランキング、投げ銭ありがとう"),
    "",
    "## 作っているアプリ",
    "",
    ...[...APPS, ...PAST_APPS].map((a) => line(a.name, `/apps/${a.slug}`, a.tagline)),
    "",
    "## Optional",
    "",
    line("島をなおしたところ", "/updates", "サイトの更新の記録"),
    line(TIP_PLACE, "/tip", `投げ銭のページ。${TIP_LEAD.join("")}`),
    line("プライバシーポリシー", "/privacy"),
    "",
  ];
  return new Response(out.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
