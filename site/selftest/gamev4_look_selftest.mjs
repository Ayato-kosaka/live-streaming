/**
 * **島のくらし Ver.4 の見た目の手直し（2026-12-15・Q1）が戻っていないか。**
 * （`docs/island-game-v4-screens.md` VU-13・VU-14・VU-45）
 *
 *     node site/selftest/gamev4_look_selftest.mjs
 *     BREAK=zoom node site/selftest/gamev4_look_selftest.mjs   # 対照を1本だけ
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（読むファイルが無い）。
 *
 * 足（確かめ）:
 *  1. corner  左上は「次にやること」の帯と、その下の「島をながめる」1つだけ。島の画面（`Isle4.tsx`）が「見わたす」
 *             （双眼鏡の `.gi-zoom`）を描かず、置き場の表（`hud4.ts`）に見わたすの行が無い。仕様の表の左上の行に書いてある
 *  2. plots   Ver.4 の島には、建った名所と、いま建てている1つだけを描く。描き手（`scene.ts`）は `v4` を渡されたら
 *             置かれていない予定地を何も描かず（工事まえの置き物も区画も無い）、その足元を歩ける所に戻す。
 *             島の画面は置く予定地を「建った・見た日の順の頭の建設中1つ」に絞る
 *  3. gain    島民レベル・習熟度の祝いは、会話・全画面のあいだ待たせる（`ui/notice.tsx` の `hold`。島の画面が HUD を
 *             消す条件で立てる）
 *  4. folk    住人は、主人公と島に立つ NPC から空けた所だけを行き先に選び、家も降り立つ点から空ける
 *
 * どの足にも、守りを1本外すと狙った足だけが赤くなる対照（`BREAK=`）がある（`docs/island-standards.md` §15）。
 * 読むのは字だけ（組み立てない）。型は `npx tsc --noEmit` が見る。
 */

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const FILES = {
  isle: join(SITE, "components", "game", "v4", "Isle4.tsx"),
  hud: join(SITE, "components", "game", "v4", "hud4.ts"),
  css: join(SITE, "components", "game", "v4", "isle4.css"),
  notice: join(SITE, "components", "game", "v4", "ui", "notice.tsx"),
  scene: join(SITE, "components", "game", "scene.ts"),
  spec: join(SITE, "..", "docs", "island-game-v4-screens.md"),
};
for (const [k, p] of Object.entries(FILES)) {
  if (!existsSync(p)) {
    console.log(`見張れません: ${k}（${p}）が無い`);
    process.exit(2);
  }
}
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(p, "utf8")]));

/** 注記を外した字（`/* *\/` と行の `//`。字の中の `https://` は残す） */
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
/** 関数の頭から次の同じ深さの関数の頭までを切り出す（TS を正規表現で読まない） */
function body(src, head, next = "\n  function ") {
  const at = src.indexOf(head);
  if (at < 0) return "";
  const to = src.indexOf(next, at + head.length);
  return to < 0 ? src.slice(at) : src.slice(at, to);
}

/** 対照: [名前, 赤くなるはずの足, ファイル, 外す字, 入れる字] */
const BREAKS = [
  ["zoom", "corner", "isle", "      {notices.node}\n", '      {notices.node}\n      <button type="button" className="gi-zoom" />\n'],
  ["zoomrow", "corner", "hud", "  look: { top: 64 },\n", "  look: { top: 64 },\n  zoom: { top: 158 },\n"],
  ["kit", "plots", "scene", "const bare = !here && bareYet;", "const bare = false;"],
  ["foot", "plots", "scene", "if (freeFoot(id, bare)) gridDirty = true;", ""],
  ["three", "plots", "isle", "|| p.id === building]))", "|| isPlaced(island ?? { open: {} }, p.id)]))"],
  ["gain", "gain", "notice", "const gain = held ? undefined : gains[0];", "const gain = gains[0];"],
  ["nohold", "gain", "isle", "useEffect(() => holdGain(hudHidden), [hudHidden, holdGain]);", ""],
  ["walk", "folk", "scene", "const ok = free || roomy(nx, ny, me.x, me.y);", "const ok = true;"],
  ["home", "folk", "scene", "if (roomy(x, y, def.spawn.x, def.spawn.y)) return { x, y };", "return { x, y };"],
];
const LEGS = ["corner", "plots", "gain", "folk"];

function check(src) {
  const out = {};
  const isle = bare(src.isle);
  const scene = bare(src.scene);

  out.corner = (() => {
    if (isle.includes("gi-zoom") || isle.includes("useLookAround")) return "島の画面が「見わたす」（.gi-zoom）を描く";
    const hud = bare(src.hud);
    if (hud.includes("zoom:") || hud.includes("--h4-zoom")) return "置き場の表（hud4.ts）に見わたすの行がある";
    if (!hud.includes("look: { top:")) return "置き場の表に「島をながめる」の行が無い";
    if (bare(src.css).includes(".gi-zoom")) return "isle4.css が見わたすを置く";
    const row = src.spec.split("\n").find((l) => l.startsWith("| 左上 |"));
    if (!row || !row.includes("その下に「島をながめる」（島の表紙へ戻る）1つ")) return "仕様 VU-13 の表の左上の行に「島をながめる」が無い";
    return true;
  })();

  out.plots = (() => {
    if (!scene.includes("const bareYet = !!opts.v4;")) return "描き手が Ver.4 の島を見分けない（bareYet）";
    const view = body(scene, "function applyView(");
    if (!view) return "applyView が見つからない";
    if (!view.includes("const bare = !here && bareYet;")) return "置かれていない予定地を、Ver.4 の島でも描く";
    const arm = view.slice(view.indexOf("if (bare) {"), view.indexOf("if (!here) {"));
    if (!arm.includes("pl.kit.visible = false;") || !arm.includes("pl.lot.visible = false;") || !arm.includes("pl.stage = null;")) return "何も描かない予定地に、置き物か区画が残る";
    if (!view.includes("if (freeFoot(id, bare)) gridDirty = true;")) return "何も描かない予定地の足元が歩けないまま（見えない壁）";
    if (!isle.includes("plotOrder().find((p) => !island?.open[p.id] && isPlaced(")) return "島の画面が、いま建てている1つを見た日の順の頭から選ばない";
    if (!isle.includes("placed: Object.fromEntries(PLOTS.map((p) => [p.id, !!island?.open[p.id] || p.id === building]))")) return "島の画面が、建ったものと建てている1つのほかの予定地も置く";
    return true;
  })();

  out.gain = (() => {
    const n = bare(src.notice);
    if (!n.includes("const [held, hold] = useState(false);")) return "知らせの部品に、祝いを待たせる口が無い";
    if (!n.includes("const gain = held ? undefined : gains[0];")) return "待たせているあいだも祝いを出す";
    if (!n.includes("return { push, celebrate, hold, node };")) return "知らせの部品が hold を返さない";
    if (!isle.includes("useEffect(() => holdGain(hudHidden), [hudHidden, holdGain]);")) return "島の画面が、会話・全画面のあいだ祝いを待たせない";
    return true;
  })();

  out.folk = (() => {
    if (!scene.includes("const FOLK_GAP_ME = AVATAR_H * 2;") || !scene.includes("const FOLK_GAP_KEEPER = AVATAR_H * 1.5;")) return "住人が空ける距離が決まっていない";
    const step = body(scene, "function stepFolk(");
    if (!step) return "stepFolk が見つからない";
    if (!step.includes("const ok = free || roomy(nx, ny, me.x, me.y);")) return "住人が主人公・NPC の近くを行き先に選ぶ";
    if (!step.includes("const free = f.keeper || f === folkNear;")) return "話そうとして近づいた住人まで離れていく";
    if (!scene.includes("if (roomy(x, y, def.spawn.x, def.spawn.y)) return { x, y };")) return "住人の家を、降り立つ点のすぐ近くに取る";
    if (!scene.includes("keeperAt.push([x, y]);")) return "NPC の立ち位置を住人が空ける相手にしていない";
    return true;
  })();
  return out;
}

function run(src) {
  const r = check(src);
  return LEGS.filter((l) => r[l] !== true).map((l) => [l, r[l]]);
}

const only = process.env.BREAK;
if (only) {
  const b = BREAKS.find((x) => x[0] === only);
  if (!b) {
    console.log(`知らない対照: ${only}（${BREAKS.map((x) => x[0]).join("・")}）`);
    process.exit(2);
  }
  const [, , file, from, to] = b;
  if (!SRC[file].includes(from)) {
    console.log(`対照 ${only} の外す字が ${file} に無い`);
    process.exit(2);
  }
  const bad = run({ ...SRC, [file]: SRC[file].replace(from, to) });
  for (const [l, why] of bad) console.log(`✕  ${l}: ${why}`);
  process.exit(bad.length ? 1 : 0);
}

const failed = run(SRC);
for (const l of LEGS) {
  const f = failed.find(([x]) => x === l);
  console.log(f ? `✕  ${l}: ${f[1]}` : `ok  ${l}`);
}
let ctlBad = 0;
for (const [name, leg, file, from, to] of BREAKS) {
  if (!SRC[file].includes(from)) {
    console.log(`[対照] BREAK=${name} → ✕ 外す字が ${file} に無い`);
    ctlBad++;
    continue;
  }
  const bad = run({ ...SRC, [file]: SRC[file].replace(from, to) }).map(([l]) => l);
  const hit = bad.length === 1 && bad[0] === leg;
  if (!hit) ctlBad++;
  console.log(`[対照] BREAK=${name} → ${hit ? `○ ${leg} だけが落ちる` : `✕ 落ちた足: ${bad.join("・") || "なし"}（狙いは ${leg}）`}`);
}
if (failed.length || ctlBad) {
  console.log("落ちた");
  process.exit(1);
}
console.log(`足 ${LEGS.length} 本・対照 ${BREAKS.length} 本。左上は帯と島をながめる1つ、予定地は建った名所と建てている1つ、祝いは会話・全画面のあと、住人は主人公と NPC から空ける`);
