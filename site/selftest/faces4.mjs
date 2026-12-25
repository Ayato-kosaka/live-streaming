/**
 * **ブラウザで px を測る確かめに、島の本物の書体を渡す。**（確かめどうしで使う手。これ自体は確かめではない）
 *
 *     import { faces4, READY4 } from "./faces4.mjs";
 *     `<style>${faces4(html)}…body{font:700 16px/1.6 ${FONT4}}</style>`     // 描く字に要る書体だけを、手元のファイルから
 *     `<script>${READY4};onload=async()=>{await ready4([文書…]);…測る…}`     // 読み終えてから測る
 *
 * 前は `sans-serif` のままで、箱に入っている書体で測っていた。作業箱には日本語の書体が在り、GitHub の箱には無い。
 * 無い箱では漢字が細い四角になって字の幅が半分ほどになり、わざと壊した対照が赤にならなかった（2026-12-25 の #1998。
 * 作業箱では4本とも緑）。見張りの答えが箱で変わらないように、画面と同じ「Maru Island」で描く。
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
export const FONT4 = '"Maru Island",sans-serif';

/** [太さの宣言ごとの字, 持つ字の範囲] */
const ALL = [...readFileSync(join(SITE, "app/css/fonts.css"), "utf8").matchAll(/@font-face \{[^}]+\}/g)].map(([face]) => [
  face.replace(/url\("\/([^"]+)"\)/g, (_, p) => `url("${pathToFileURL(join(SITE, "public", p)).href}")`).replace(/font-display: \w+/, "font-display: block"),
  [...face.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/gi)].map(([, a, b]) => [parseInt(a, 16), parseInt(b ?? a, 16)]),
]);
if (ALL.length < 9) throw new Error(`島の書体の宣言が ${ALL.length} しか読めない（site/app/css/fonts.css の形が変わった）`);

/**
 * 字に要る書体の宣言だけ
 * @param text 描く字（HTML のままでよい）
 * @return css
 */
export const faces4 = (text) => {
  const has = [...new Set(text)].map((c) => c.codePointAt(0));
  return ALL.filter(([, ranges]) => ranges.some(([a, b]) => has.some((c) => c >= a && c <= b)))
    .map(([face]) => face)
    .join("\n");
};

/** ページの中の手。`ready4(文書の列, 字)` は、書体を読み終えるまで待つ（字を渡さなければ、いま描いてある字） */
export const READY4 =
  'const ready4=async(ds,t)=>{for(const d of ds){await Promise.all([400,700,900].map(w=>d.fonts.load(w+\' 16px "Maru Island"\',t||d.body.textContent)));await d.fonts.ready;if(![...d.fonts].some(f=>f.status==="loaded"))throw new Error("島の書体を1つも読めない")}}';
