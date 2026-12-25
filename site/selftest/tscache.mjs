/**
 * **TS を JS に直した字を、1回の見張りのあいだ使い回す。**（見張りどうしで使う手。これ自体は見張りではない）
 *
 *     import { transpile } from "./tscache.mjs";
 *     const js = transpile(ts, text, { fileName, compilerOptions });   // `ts.transpileModule(...).outputText` と同じ字
 *
 * 画面の見張りは1本ずつ別の道具として起き、同じ部品（ゲームの画面は100枚あまり）を毎回はじめから直していた。
 * `gamev4_named` は時間の半分がこれで、CI の `selftest` は 2026-12-25 に仕事の上限（30分）へ届いて取り消された。
 *
 * - 置き場は回し役（`python/selftest_runner.py`）が回ごとに空で作り、終わりに捨てる（`SELFTEST_TS_CACHE`）。
 *   無ければ（1本だけ手で回すとき）同じ道具の中でだけ使い回す
 * - **鍵は、直す字・決まり・拡張子・TypeScript の版のぜんぶ。** 対照が1字でも壊した写しは、別の鍵になって必ず直し直す
 * - 書きかけを隣が読まないように、別の名前で書いてから付け替える
 */
import { createHash } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const HERE = new Map();
const BOX = process.env.SELFTEST_TS_CACHE;

export function transpile(ts, text, opts) {
  const key = createHash("sha256")
    .update(JSON.stringify([ts.version, opts.fileName ?? null, opts.compilerOptions]))
    .update("\0")
    .update(text)
    .digest("hex");
  let js = HERE.get(key);
  if (js !== undefined) return js;
  const at = BOX ? join(BOX, `${key}.js`) : null;
  if (at) {
    try {
      js = readFileSync(at, "utf8");
    } catch {
      /* まだ無い */
    }
  }
  if (js === undefined) {
    js = ts.transpileModule(text, opts).outputText;
    if (at) {
      const tmp = `${at}.${process.pid}`;
      writeFileSync(tmp, js);
      renameSync(tmp, at);
    }
  }
  HERE.set(key, js);
  return js;
}
