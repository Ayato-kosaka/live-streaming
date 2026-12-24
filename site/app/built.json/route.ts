/**
 * **いま配っている版の印。** 開きっぱなしの画面が「自分はもう古いか」を確かめるために読む（`lib/fresh.ts`。決定の記録 0113）。
 *
 * 中身は書き出した時刻だけ。画面の束に焼いてある `NEXT_PUBLIC_BUILT_AT` と同じ字で、違えば配り直されている。
 * 人が開く面ではない（一覧にも sitemap にも載せない）。
 */
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(JSON.stringify({ built: process.env.NEXT_PUBLIC_BUILT_AT ?? "" }), {
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });
}
