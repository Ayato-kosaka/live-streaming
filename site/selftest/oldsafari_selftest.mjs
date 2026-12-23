/**
 * **古い iPhone（iOS 15〜16.3 の Safari）が読めない書き方を、画面の束に入れない。**
 *
 *     node site/selftest/oldsafari_selftest.mjs
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 起きたこと（2026-12-23）: 住人の言葉を直す正規表現1つが後読み（`(?<=…)`）を使い、Safari 16.4 より前の端末では、島の束を
 * 読み込んだだけで落ちて、島が一度も開かなかった。字の並びは TypeScript の構文木で読む（コメントや文字列の中の字を数えない）。
 *
 * 見るもの: 正規表現の後読み（Safari 16.4 から）と `v` の印（17 から）。`new RegExp("…")` の中も見る。
 * 画面の束に入る `app`・`components`・`content`・`hooks`・`lib` の全部
 */

import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ts = createRequire(join(SITE, "package.json"))("typescript");
const BEHIND = /\(\?<[=!]/;

/** 1枚の中の、読めない正規表現（行と字） */
function badIn(name, src) {
  if (!BEHIND.test(src) && !/\/[a-z]*v[a-z]*\b/.test(src)) return [];
  const f = ts.createSourceFile(name, src, ts.ScriptTarget.Latest, true, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out = [];
  const add = (n) => out.push({ line: f.getLineAndCharacterOfPosition(n.getStart()).line + 1, text: n.getText().slice(0, 80) });
  (function walk(n) {
    if (n.kind === ts.SyntaxKind.RegularExpressionLiteral) {
      const t = n.getText();
      if (BEHIND.test(t) || t.slice(t.lastIndexOf("/") + 1).includes("v")) add(n);
    } else if ((ts.isNewExpression(n) || ts.isCallExpression(n)) && n.expression.getText() === "RegExp") {
      const [a, b] = n.arguments ?? [];
      if ((a && BEHIND.test(a.getText())) || (b && ts.isStringLiteralLike(b) && b.text.includes("v"))) add(n);
    }
    ts.forEachChild(n, walk);
  })(f);
  return out;
}

/* 対照: 落ちるものが落ち、落ちなくてよいものが通る */
const CASES = [
  ["const a = /(?<=。)/;", 1],
  ["const a = /x(?<!y)/u;", 1],
  ['const a = new RegExp("(?<=の)");', 1],
  ["const a = /[a--b]/v;", 1],
  ["const a = /(?<name>x)/u; // (?<=。)", 0],
  ['const a = "(?<=。)"; const b = 4 / 2 / 1;', 0],
];
for (const [src, n] of CASES)
  if (badIn("a.ts", src).length !== n) {
    console.error(`見張れない: ${src} を ${badIn("a.ts", src).length} 件と読む（${n} のはず）`);
    process.exit(2);
  }

let files = 0;
let bad = 0;
for (const d of ["app", "components", "content", "hooks", "lib"].map((x) => join(SITE, x)).filter(existsSync)) scan(d);
function scan(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) scan(p);
    else if (/\.tsx?$/.test(e.name)) {
      files++;
      for (const b of badIn(p, readFileSync(p, "utf8"))) {
        console.log(`✕  ${relative(SITE, p)}:${b.line}  ${b.text}  ← iOS 16.3 までの Safari は、読み込んだだけで落ちる（分けるなら lib/cut.ts）`);
        bad++;
      }
    }
  }
}
if (files < 200) {
  console.error(`見張れない: ${files} 枚しか読めていない`);
  process.exit(2);
}
console.log(bad ? `${bad} 件 NG` : `ぜんぶ OK（${files} 枚・対照 ${CASES.length}）`);
process.exit(bad ? 1 : 0);
