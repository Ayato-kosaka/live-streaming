/**
 * **前に何かが出ているあいだ、ほかの出し物が待つか・出るかを、重なりうる全部の組で見る。**（VU-100。`components/game/v4/ui/layer4.ts`）
 *
 *     node site/selftest/gamev4_front_selftest.mjs
 *     BREAK=got node site/selftest/gamev4_front_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * 起きたこと（2026-12-23 の点検）: 「いま前に何か出ているか」を場所ごとの式が決めていて、ショート編集所だけがその式から漏れ、受け取りの札が
 * 思い出の1枚の裏に出た。
 *
 *  1. want    層1つずつの答えが、仕様の表（下の `WANT`。`RULE4` を写さず、仕様の字から書いた）と同じ
 *  2. and     人が開くもの・場面のどの2つ・3つを重ねても、1つでも「だめ」と言う層があれば、だめ
 *  3. settle  人が開くもの（板・会話…）を0〜2枚重ねた上に、自動で出るもの（物語の板・思い出・祝い）が同時に出ようとしても、
 *             2つが互いに消し合って点いたり消えたりせず、重なってはいけない2つが並んで出ない
 *  4. later   待たせたものは、上の層を全部閉じて、出たものを1つずつ片づければ、どれも出る（消えない）
 *  5. shop    売店・レシピ屋（思い出を重ねてよいと名乗る板）では思い出が出て、その上に受け取りの札が開いているあいだは待つ
 *  6. over    島の中の遊び（場面・選び口・見せ場）は、自分の島の動きを止めない。その上に板・会話が重なったときだけ止まる
 *  7. line    電波・案内鳥の1行の置き場が、全景・近景 × 板のあるなしの4通りで決まる（全景の板の上でも電波が切れたことが分かる）
 *
 * 0=通った / 1=落ちた / 2=見張れない
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const req = createRequire(join(SITE, "package.json"));
const ts = req("typescript");
const UI = join(SITE, "components", "game", "v4", "ui");
const SRC = Object.fromEntries(["layer4.ts", "line4.tsx"].map((f) => [f, readFileSync(join(UI, f), "utf8")]));

/** 層 → そのあいだに出してよいもの（walk 歩ける・story 物語が進む・band 帯・moment 思い出・tip 案内鳥・notice 知らせ・gain 祝い・purse +N・hud） */
const WANT = {
  full: "notice",
  world: "notice gain hud",
  menu: "notice hud band",
  sheet: "notice",
  opening: "hud",
  talk: "story moment",
  memory: "story moment",
  step: "story moment walk hud",
  chat: "",
  moment: "moment",
  got: "",
  gain: "gain walk hud band",
  arrive: "walk band hud",
  depart: "",
  flying: "walk story purse hud",
  unveil: "walk band hud",
  play: "",
  pick: "notice hud band",
  show: "walk band hud",
  far: "walk notice gain hud band",
};
/** 自動で出るもの → それを出してよいと言う欄 */
const AUTO = { step: "story", talk: "story", moment: "moment", gain: "gain" };
/** 人が押して開く・場面として始まるもの */
const HAND = Object.keys(WANT).filter((k) => !(k in AUTO) && k !== "memory" && k !== "flying");

const LEGS = ["want", "and", "settle", "later", "shop", "over", "line"];
/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["got", "want", "layer4.ts", "  got: NONE,", "  got: { ...NONE, notice: true },"],
  ["last", "and", "layer4.ts", "rules.every((r) => r[k])", "rules.slice(-1).every((r) => r[k])"],
  ["duel", "settle", "layer4.ts", "if (own && rules.some((r) => !r[own])) continue;", ""],
  ["lost", "later", "layer4.ts", "    stack.splice(i, 1);\n", ""],
  ["but", "shop", "layer4.ts", "l.but ? { ...RULE4[l.kind], ...l.but } : RULE4[l.kind]", "RULE4[l.kind]"],
  ["still", "over", "layer4.ts", "!INNER.has(l.kind) && ", ""],
  ["farnet", "line", "line4.tsx", '  if (s.board || s.card) return "board";\n  if (s.far) return null;', '  if (s.far) return null;\n  if (s.board || s.card) return "board";'],
];

const built = new Map();
const js4 = (f, text) => {
  if (!built.has(text)) built.set(text, transpile(ts, text, { fileName: f, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }));
  return built.get(text);
};
function load(src) {
  const fake = { react: { useLayoutEffect() {}, useCallback: (f) => f, useRef: () => ({}), useSyncExternalStore: (_, g) => g() }, "react-dom": {}, "react/jsx-runtime": {} };
  const run = (f, extra = {}) => {
    const mod = { exports: {} };
    new Function("require", "module", "exports", js4(f, src[f]))((id) => fake[id] ?? extra[id] ?? {}, mod, mod.exports);
    return mod.exports;
  };
  const layer = run("layer4.ts");
  return { ...layer, linesAt4: run("line4.tsx", { "./layer4": layer }).linesAt4 };
}

function run(src) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (l, c, w) => void (c || bad[l].push(w));
  const m = load(src);
  const of = (kinds) => m.frontOf4(kinds.map((k) => (typeof k === "string" ? { kind: k } : k)));
  const says = (may) => Object.keys(may).filter((k) => may[k]).sort().join(" ");
  const all = Object.keys(WANT);
  ok("want", Object.keys(m.RULE4).sort().join() === [...all].sort().join(), `層の種類が仕様の表と違う（${Object.keys(m.RULE4).filter((k) => !(k in WANT)).join()}）`);
  for (const k of all) ok("want", says(m.RULE4[k]) === WANT[k].split(" ").filter(Boolean).sort().join(" "), `${k}: ${says(m.RULE4[k]) || "なし"}（${WANT[k] || "なし"} のはず）`);
  const empty = of([]);
  ok("want", empty.bare && Object.values(empty.may).every(Boolean), "何も出ていないのに、待たせる");

  /* and: 人が開くものどうし（自動で出るものは、出てよいときしか載らないので、下の settle で見る） */
  for (const a of HAND) for (const b of HAND) for (const c of [null, ...HAND]) {
    const kinds = [a, b, c].filter(Boolean);
    const got = of(kinds).may;
    for (const key of Object.keys(got)) ok("and", got[key] === kinds.every((k) => m.RULE4[k][key]), `${kinds.join("＋")} の ${key}`);
  }

  /* settle・later: 列を本当に載せ降ろしして、落ち着くまで回す */
  const bases = [[], ...HAND.map((a) => [a]), ...HAND.flatMap((a) => HAND.map((b) => [a, b]))];
  const autos = [["step", "moment", "gain"], ["gain", "moment", "step"], ["moment", "gain", "talk"], ["talk", "gain", "moment"]];
  for (const base of bases) for (const want of autos) {
    const live = load(src);
    let front = null;
    /* useSyncExternalStore を偽物にしてあるので、呼べば今の答えが返る */
    const now = () => (front = live.useStage4());
    const offs = base.map((k) => live.pushLayer4({ kind: k }));
    const on = new Map();
    const tick = (queue) => {
      const may = now().may;
      let moved = false;
      /* 物語の層は、思い出が出ていれば物語の板を引っ込める（`Layer4.tsx`） */
      const show = queue.filter((k) => may[AUTO[k]] && !(["step", "talk"].includes(k) && queue.includes("moment") && may.moment));
      for (const k of [...on.keys()]) if (!show.includes(k)) (on.get(k)(), on.delete(k), (moved = true));
      for (const k of show) if (!on.has(k)) (on.set(k, live.pushLayer4({ kind: k })), (moved = true));
      return moved;
    };
    const rest = (queue) => {
      for (let i = 0; i < 12; i++) if (!tick(queue)) return true;
      return false;
    };
    const name = `${base.join("＋") || "島の上"} に ${want.join("・")}`;
    if (!rest(want)) {
      ok("settle", false, `${name}: 点いたり消えたりをくり返す`);
      continue;
    }
    const up = [...on.keys()];
    ok("settle", up.length <= 1, `${name}: ${up.join("と")} が並んで出る`);
    for (const off of offs.reverse()) off();
    let left = [...want];
    const seen = [];
    let calm = true;
    for (let i = 0; i < 6 && left.length && calm; i++) {
      calm = rest(left);
      if (!calm) break;
      const k = [...on.keys()][0];
      if (!k) break;
      seen.push(k);
      left = left.filter((x) => x !== k);
      rest(left);
    }
    ok("settle", calm, `${name}: 閉じたあと、点いたり消えたりをくり返す`);
    if (!calm) continue;
    ok("later", !left.length, `${name}: 閉じても ${left.join("・")} が出ない`);
    ok("later", now().bare, `${name}: 全部片づけても、何か出ていることになっている`);
  }

  const shop = { kind: "full", but: { moment: true } };
  ok("shop", of([shop]).may.moment && !of(["full"]).may.moment, "思い出を重ねてよい板とそうでない板の見分けが無い");
  ok("shop", !of([shop, "got"]).may.moment, "受け取りの札を読んでいるあいだに、思い出が出る");
  ok("shop", of([{ kind: "world", but: { tip: true } }]).may.tip && !of(["world"]).may.tip, "案内鳥の1行を重ねてよい板の見分けが無い");
  ok("shop", of(["full", "got"]).board?.kind === "full", "札が重なると、下の板を見失う");

  for (const k of ["play", "pick", "show"]) {
    ok("over", !of([k]).over, `${k} が、遊びの動かしている島を止める`);
    for (const b of HAND) ok("over", of([k, b]).over === (!["play", "pick", "show"].includes(b) && !m.RULE4[b].walk), `${k} の上の ${b}`);
  }
  ok("over", of(["play", "talk"]).over && !of(["play", "far"]).over, "場面の上の会話で島が止まらない");
  const at = (...k) => m.linesAt4(of(k));
  ok("line", at() === "isle" && at("full") === "board" && at("menu") === "board", `近景: 島の上 ${at()}・板 ${at("full")}`);
  ok("line", at("far") === null && at("far", "sheet") === "board" && at("far", "full") === "board", `全景: 島の上 ${at("far")}・板 ${at("far", "sheet")}`);
  ok("line", at("talk") === "top" && at("moment") === "top" && at("step") === "isle", `会話 ${at("talk")}・手順の板 ${at("step")}`);
  return bad;
}

const swap = ([name, , f, from, to]) => {
  if (SRC[f].split(from).length !== 2) {
    console.log(`✕ 対照 ${name} の当て先が1つでない`);
    process.exit(2);
  }
  return { ...SRC, [f]: SRC[f].replace(from, () => to) };
};
const only = process.env.BREAK;
const ctl0 = only ? CONTROLS.find((c) => c[0] === only) : null;
if (only && !ctl0) {
  console.log(`✕ 知らない BREAK: ${only}`);
  process.exit(2);
}
let fell = 0;
const first = run(ctl0 ? swap(ctl0) : SRC);
for (const l of LEGS) {
  if (first[l].length) fell++;
  console.log(first[l].length ? `✕  ${l}: ${first[l].length} 件 … ${first[l].slice(0, 6).join(" / ")}` : `ok  ${l}`);
}
if (!only) {
  for (const c of CONTROLS) {
    const got = run(swap(c));
    const red = LEGS.filter((l) => got[l].length);
    const good = red.length === 1 && red[0] === c[1];
    if (!good) fell++;
    console.log(`[対照] BREAK=${c[0]} → ${good ? `○ ${c[1]} だけが落ちる` : `✕ 落ちた足: ${red.map((l) => `${l}（${got[l][0]}）`).join("・") || "なし"}（狙いは ${c[1]}）`}`);
  }
}
process.exit(fell ? 1 : 0);
