import type { MetadataRoute } from "next";
import { SITE } from "@/content/site";
import { LEGACY } from "@/lib/handoff";

export const dynamic = "force-static";

/**
 * 2本目は**引っ越す前の表紙の1行だけ**（`public/sitemap-old.xml`）。
 *
 * Google は旧い表紙を 2026-09-05 に読んだきりで、11-17 の 301 を知らず、名前の検索に旧い表紙が残っていた。
 * Search Console の「インデックス登録をリクエスト」は、引っ越し中のプロパティでは3日続けて断られた（12-23〜25）。
 * 引っ越しの公式の手順は、旧い URL の sitemap も出すこと。この robots は新旧どちらの家でも同じものが配られるので、
 * ここに書けば、旧い家の robots.txt からも辿れる（Search Console の設定は触らない）
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/" }],
    sitemap: [`${SITE.url}/sitemap.xml`, `${LEGACY}/sitemap-old.xml`],
  };
}
