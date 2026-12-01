/**
 * **応援所の困りごと（`site/content/tip-help.ts`）を、人が読める一覧にして出す。**
 *
 *     node tools/tip/tip_help_md.mjs          # 全部の件（カテゴリごと）
 *     node tools/tip/tip_help_md.mjs --count  # カテゴリごとの件数の表だけ
 *
 * 一覧を文書に写して置かない（`docs/spec/tip-help.md` TH-1。写すと、直した日にどちらかが古くなる）。
 * 読みたいときに、この道具で表から出す。見張り（`site/selftest/tiphelp_selftest.mjs`）も、表を読むのはここの `loadTipHelp`。
 *
 * 要るのは `site/node_modules/typescript`（`cd site && npm ci`）。
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SITE = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..", "site");
export const HELP_TS = join(SITE, "content", "tip-help.ts");

/**
 * `content/tip-help.ts` を、その場で JS にして読む。`@/content/tip` だけ同じやりかたで読み、
 * 型だけの読みこみ（`import type`）は JS にすると消える。`replace` を渡すと、読む前に字を差し替える（見張りの対照）。
 */
export function loadTipHelp(replace = (_file, src) => src) {
  const siteRequire = createRequire(join(SITE, "package.json"));
  const ts = siteRequire("typescript");
  const cache = new Map();
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const src = replace(file, readFileSync(file, "utf8"));
    const js = ts.transpileModule(src, {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const mod = { exports: {} };
    cache.set(file, mod);
    const req = (id) => {
      if (id.startsWith("@/")) return load(join(SITE, `${id.slice(2)}.ts`));
      throw new Error(`${file} が ${id} を読む（tip-help.ts は呼び名のほかを読まない）`);
    };
    new Function("require", "exports", "module", js)(req, mod.exports, mod);
    return mod.exports;
  };
  return load(HELP_TS);
}

const ASK = { public: "みんなに聞く（公開）", private: "運営にだけ聞く（非公開）" };
const DEVICE = { all: "", iphone: "iPhone", android: "Android", pc: "パソコン" };

/** 1件を Markdown に */
function itemMd(h) {
  const out = [`### ${h.q}`, "", `\`${h.id}\` ／ 聞く先: ${ASK[h.ask]} ／ 先に出す段: ${h.at.map((s) => `\`${s}\``).join(" → ")}`];
  if (h.views?.length) out.push(`／ 戻ってきた紙: ${h.views.map((v) => `\`${v}\``).join("・")}`);
  if (h.fixes?.length) out.push(`／ 結べなかった理由: ${h.fixes.map((v) => `\`${v}\``).join("・")}`);
  out.push("", h.say, "", `- よくある原因: ${h.cause.join("／")}`);
  for (const [k, label] of Object.entries(DEVICE)) {
    const steps = h.steps[k];
    if (!steps) continue;
    out.push(`- 手順${label ? `（${label}）` : ""}:`);
    steps.forEach((s, i) => out.push(`  ${i + 1}. ${s}`));
  }
  for (const l of h.links ?? []) out.push(`- 公式: [${l.label}](${l.href})（${l.seen} に見た）`);
  if (h.pages?.length) out.push(`- 島の面: ${h.pages.map((p) => `\`${p}\``).join("・")}`);
  if (h.gone) out.push(`- 消す・直す日: ${h.gone}`);
  return out.join("\n");
}

/** カテゴリごとの件数の表 */
export function countMd(mod) {
  const rows = mod.TIP_HELP_CATS.map((c) => {
    const items = mod.TIP_HELP.filter((h) => h.cat === c.key);
    const pri = items.filter((h) => h.ask === "private").length;
    return `| ${c.title} | ${items.length} | ${items.length - pri} | ${pri} |`;
  });
  const pri = mod.TIP_HELP.filter((h) => h.ask === "private").length;
  return [
    "| カテゴリ | 件 | 公開で聞く | 非公開で聞く |",
    "| --- | --- | --- | --- |",
    ...rows,
    `| 計 | ${mod.TIP_HELP.length} | ${mod.TIP_HELP.length - pri} | ${pri} |`,
  ].join("\n");
}

export function toMd(mod) {
  const parts = ["# 応援所の困りごと（`site/content/tip-help.ts` から出した一覧）", "", countMd(mod)];
  for (const c of mod.TIP_HELP_CATS) {
    parts.push("", `## ${c.title}`);
    for (const h of mod.TIP_HELP.filter((x) => x.cat === c.key)) parts.push("", itemMd(h));
  }
  return parts.join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const mod = loadTipHelp();
  console.log(process.argv.includes("--count") ? countMd(mod) : toMd(mod));
}
