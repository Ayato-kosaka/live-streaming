/**
 * **表紙の最初の1枚（`site/public/game/poster/<島>-*.webp`）が、いまの絵の目録で焼かれているか。**
 *
 * 2026-12-09、最初の1枚を焼いた1分後にレシピ屋と着せ替えの家の絵が差し替わり、表紙では描き手が届いた瞬間に
 * 家がすり替わった（レビュー第1周）。焼いた道具（`gameposter.mjs`）が `poster/<島>.json` に目録の指紋を控えるので、
 * いまの目録（`site/public/game/art.json`）と食い違えば赤にする。直しかたは
 * `SPORT=<port> node tools/sprites/gameposter.mjs`（書き出しを配ってから）。
 *
 *   node tools/sprites/gameposter_selftest.mjs
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const POSTER = join(ROOT, "site", "public", "game", "poster");
const ART = join(ROOT, "site", "public", "game", "art.json");

/**
 * 目録の指紋（`gameposter.mjs` と同じ式）。行ごとの中くらいの写し（`md`）は外して数える: 最初の1枚は描き手の
 * `poster` の段で描き、その段は小さい写し（`lo`）か元の絵しか読まない（`scene.ts` の `stepSharp` は `poster` で返る）。
 * `md` を足しただけで「古い目録で焼かれている」と言わない（2026-12-11。#375・G-156 で `md` を足した）。スマホがはじめに読む
 * 極小の写し（`xs`）も、`poster` の段は読まない（`scene.ts` の `need0` は `poster` なら `loOf`。2026-12-22・記録 #410）
 */
export const artPrint = (buf) => {
  const art = JSON.parse(String(buf));
  if (art && typeof art === "object") for (const e of Object.values(art)) if (e && typeof e === "object") {
    delete e.md;
    delete e.xs;
  }
  return createHash("sha256").update(JSON.stringify(art)).digest("hex").slice(0, 16);
};

/** 島ごとの食い違い（無ければ空） */
export function stale(posterDir, artBuf) {
  const now = artPrint(artBuf);
  const out = [];
  const islands = new Set(
    readdirSync(posterDir)
      .filter((f) => f.endsWith(".webp"))
      .map((f) => f.replace(/-(phone|wide)\.webp$/, "")),
  );
  for (const island of islands) {
    const f = join(posterDir, `${island}.json`);
    if (!existsSync(f)) {
      out.push(`${island}: 焼いたときの目録の控え（poster/${island}.json）が無い`);
      continue;
    }
    const was = JSON.parse(readFileSync(f, "utf8")).art;
    if (was !== now) out.push(`${island}: 最初の1枚は古い目録で焼かれている（控え ${was} / いま ${now}）`);
  }
  return out;
}

/* 対照: 同じ中身は通り、1字ちがえば落ちる */
{
  const a = Buffer.from('{"x":1}');
  if (artPrint(a) !== artPrint(Buffer.from('{"x":1}'))) throw new Error("対照: 同じ中身の指紋が違う");
  if (artPrint(a) === artPrint(Buffer.from('{"x":2}'))) throw new Error("対照: 違う中身の指紋が同じ");
  /* 中くらいの写しを足しただけなら同じ、小さい写しが変われば違う */
  const lo = '{"k":{"src":"/a.webp","lo":{"src":"/lo/a.webp","w":1}}}';
  if (artPrint(Buffer.from(lo)) !== artPrint(Buffer.from('{"k":{"src":"/a.webp","lo":{"src":"/lo/a.webp","w":1},"md":{"src":"/md/a.webp","w":2},"xs":{"src":"/xs/a.webp","w":1}}}')))
    throw new Error("対照: md・xs を足しただけで指紋が変わる");
  if (artPrint(Buffer.from(lo)) === artPrint(Buffer.from('{"k":{"src":"/a.webp","lo":{"src":"/lo/a.webp","w":2}}}')))
    throw new Error("対照: lo が変わったのに指紋が同じ");
}

const bad = stale(POSTER, readFileSync(ART));
if (bad.length) {
  for (const b of bad) console.error(`::error::${b}。SPORT=<port> node tools/sprites/gameposter.mjs で焼き直す`);
  process.exit(1);
}
console.log("ok 表紙の最初の1枚は、いまの絵の目録で焼かれている");
