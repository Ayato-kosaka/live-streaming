/**
 * **試算の道具が、リポジトリの `.ts` をそのまま読むための下ごしらえ**（読み込むだけで効く。先に読む）。
 *
 * `@/…` と拡張子の無い import を `.ts` に向ける（`site/selftest/walk_grid_selftest.mjs` と同じ）。`walk.mjs`（島の道）と
 * `list.mjs`（中身の一覧）が使う。
 */

import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const SITE = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "site");

register(
  "data:text/javascript," +
    encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { return json(await next(spec + ext, ctx), ctx); } catch {} }
    throw e;
  }
}`),
);
