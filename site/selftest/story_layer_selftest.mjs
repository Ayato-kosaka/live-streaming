/**
 * 島の上の物語の層（`site/components/game/v4/story/Layer4.tsx` と、判断の部品 `story/aim.ts`。物語の仕様
 * `docs/island-game-v4-story.md` VS-2・VS-3・VS-4・VS-5・表7-1。#1810 の物語の PR 4）の確かめ。
 *
 *     node site/selftest/story_layer_selftest.mjs
 *     BREAK=band-recipe node site/selftest/story_layer_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は14本）
 *
 *  1. band      上の帯の1行（VS-3）: メインの章の手順を先に出し、メインが段の趣味を待っているか終わっているときだけ
 *               レシピの物語の手順を出す。字は台本の字だけ（`act`・`guideAct`・「〇〇と話す」・「思い出を見る」）で、
 *               導入クエストの進み（12/40）を添える。待ちの章は始まる島民レベルの1行。物語の欄が無ければ出さない
 *  2. aim       台本の全手順に目的地の決まりがある。導入クエストの行動ごとの場所は決めた表のとおりで、場所の ID は
 *               地区の配置の表（`placeOf`）で引ける。押す手順は台所・コンロと言うものだけ台所。null は決めた種類だけ
 *  3. talk      会話の手順の全員に、島の立ち位置がある（描き手と同じ `keeperStand(ISLAND4, "npc-…")`。案内鳥は
 *               `npc-guide`、子猫は料理通りの奥の店）
 *  4. go        歩く手順の全部の行き先が引け、`go:rest` は全地区でその地区の休む場所を指す。着いたら着いたと読み、
 *               離れていれば読まない
 *  5. no-open   画面を開く手順（`open:`）と導入クエスト（`k77:`・`choose`）を、層から送らない。層の送り口は1つで、
 *               その頭で断っている。開く手順は板の名前（`Board4`）に1つずつ当たる
 *  6. slot      島の画面の差し込み口（`slot4.ts` の最後の1行）が、この層を差している
 *  7. chapters  層が持つ章の手順の並びの写し（`CHAPTER_STEPS`）が、サーバーの章の骨組み（`STORY`）と過不足・並びまで一致する
 *  8. claim     借りる決めるボタンの順: 近づいた NPC と話す・着いた所で押すは遊び場の前でも借りる。どこでもできる操作のうち
 *               品をそろえる・待つ・画面を開く・身に付けるは遊び場の前では借りない。物語の先生は終えた会話の最後の1行で、
 *               会っていなければ借りない。フレッドとネクストレベルニキは借りない
 *  9. effects   決めるボタン（`claim`）・印（`route`）・決めるボタンを隠す（`hideAction`）を、effect の
 *               中だけで呼ぶ（描くたびに呼ばない）
 * 10. lead      歩く手順の一言は、着いたときに出さない。送ったあとに板へ出すのは次の手順の一言だけ（着いて送った手順そのものの
 *               一言は出さない）。層の板から進めた続きでなく今の手順になった歩く手順は、まだ着いていなければ帯の知らせで
 *               「（NPC の名前）「（一言）」」と出す。一言の無い手順・歩く手順でないもの・描き手が動き出す前は出さない
 * 11. hide      物語の板を開いているあいだ、決めるボタンを隠す（表8-15）: 開く effect で `hideAction(true)`、その片付けで
 *               `hideAction(false)`。板を開いているあいだは決めるボタンを借りない（板の「つぎへ」「とじる」を決めるボタンに
 *               貸さない）。板を開いたら板の金のボタンにフォーカスを移し、板のキーは Esc と Enter・Space を受ける
 * 12. isle      島のボタンは物語の手順でふさがない（VU-43 の注。オーナー 2026-12-20「チュートリアル中であっても、そのゲームの
 *               操作は何でもできるようにしてほしい」）: 台本の全手順 × 施設（レシピ屋・乗り場・売店・宿の台所・市場）・採集ポイント・
 *               島の外へ出るボタンの前で、決めるボタン（`isleOrder`）がその遊び場か、その場でしかできない物語の手順だけになる。
 *               料理の回数・拾う／揺する・1回で済む導入の行動・板でする・着せ替え・画面を開くの各種類が台本に在って確かめている。
 *               前の絞り（`isleActFits`・`onlyPlace`・`spotFits`）が戻らず、島の画面（`Isle4.tsx`）の遊び場・住人の決めるボタンと
 *               物語の層に渡す「遊び場の前」が物語の手順を見ない。物語と別に「近くの食材」を帯・印に出す形が層に戻っていない
 *
 * 13. asks     物語の手順が求める島の操作（`storyAsks`。第1話の拾う・揺する・料理を作る手順の採集と台所・1回で済む導入クエストの
 *               行動の場所の施設）は、近くの住人の「話す」より先に決めるボタンに出す。求めていない場面（話す・思い出・歩く手順・
 *               帯の無い人）は住人の「話す」が先。描き手が住人のほうを向いて遊び場の向きが消えても、求める遊び場を引く
 *               （通しのプレイ 2026-12-16: 第3話の帯「オリーブを揺する」で「揺する」を押せないことがあった）
 * 14. partner  物語の相手と話す手順（借りるボタンの `here`）は、相手が物語の先生（島の「話す」を出さない人）でも、住人の「話す」・
 *               島の操作より先に出す。相手のそばに着いて足あとを消したあと、`ARRIVE` から少し出ても（離れたと見るまで）話せる
 *               （続きからの通しのプレイ 2026-12-16: 帯「タカシおじさんと話す」だけが出て、足あとも決めるボタンも無かった）
 *
 * 判断の TS（`aim.ts` と、それが読む台本・地区の配置・島の主の表）は**本体をそのまま** Node の型の取り除きで読む
 * （`story_npc_selftest.mjs`・`story_reach_selftest.mjs` と同じ手。`@/…` と拡張子の無い import を読み込みの口 `register()` で
 * site/ の .ts に向ける）。前は写しを tsc に通していたが、地区の配置が `layout.ts` を読むようになって写しの組から外れ、組み立てで
 * 落ちていた。対照の写しは、読み込みの口が URL の印（`?ctl=名前`）の付いた組だけ字を置き換えて読む。サーバーの章の骨組みは
 * 置き場の形のまま tsc に通して読む（`story_script_selftest.mjs` と同じ手）。画面の部品と差し込み口は、字がそのまま在るかだけを見る。
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、守りを1つずつ外した写しを組み、狙った足だけが落ちて、ほかの足は通ることを見る。**どの足にも対照がある。**
 * `BREAK=<名前>` を渡すと、その写しだけで回して終了コード 1 を返す（手で赤を見るため）。
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const TSC = join(SITE, "node_modules", ".bin", "tsc");
/** 口の時刻表（`timetable.ts`）が Node の `crypto` を使うので、その型も読む */
const NODE_TYPES = join(SITE, "node_modules", "@types");
const GAME = join(SITE, "components", "game");

/** 型の取り除きで読む TS（`components/game/` からの道。対照が字を置き換えるのはこの中だけ） */
const TS = [
  "keepers.ts",
  "islands/balkans.ts",
  "islands/types.ts",
  "v4/district.ts",
  "v4/island4.ts",
  "v4/story/script.ts",
  "v4/story/left.ts",
  "v4/story/aim.ts",
];
/** 字だけを見るもの（鍵 → 道） */
const TEXT = {
  "Layer4.tsx": join(GAME, "v4", "story", "Layer4.tsx"),
  "slot4.ts": join(GAME, "v4", "slot4.ts"),
  "Isle4.tsx": join(GAME, "v4", "Isle4.tsx"),
};
const SRC = Object.fromEntries([
  ...TS.map((f) => [f, readFileSync(join(GAME, f), "utf8")]),
  ...Object.entries(TEXT).map(([k, p]) => [k, readFileSync(p, "utf8")]),
]);
/** サーバーの章の骨組みの入口 */
const SERVER_ENTRY = join(ROOT, "functions", "src", "game", "v4", "story.ts");

/** 守りを1つずつ外す写し。[名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  /* メインの章が進められるのに、レシピの物語を先に帯へ出す */
  ["band-recipe", "band", "v4/story/aim.ts",
    "if (story.chapter !== null && story.ready) return story.step;",
    "if (story.chapter !== null && story.ready && story.open.every((x) => x.chapter === story.chapter)) return story.step;"],
  /* 帯に、導入クエストの進みを添えない */
  ["band-wait", "band", "v4/story/aim.ts", "return !!story && bandStep(story) === null && !story.ready", "return !!story && !story.ready"],
  ["band-n", "band", "v4/story/aim.ts", "n: p && p.need > 1 ?", "n: p && p.need > 99 ?"],
  /* 食べる行動の印を、美食家の店に出す */
  ["aim-eat", "aim", "v4/story/aim.ts", 'eat: null,', 'eat: "kitchen",'],
  /* コンロで焼く手順に、台所の印を出さない */
  ["aim-tap", "aim", "v4/story/aim.ts", 'return /台所|コンロ/.test(s.act) ? placeAim("kitchen") : null;', 'return /台所/.test(s.act) ? placeAim("kitchen") : null;'],
  /* 案内鳥を、島の表に無い主の id で引く */
  ["talk-bird", "talk", "v4/story/aim.ts", 'return who === "bird" ? "npc-guide" : `npc-${who}`;', "return `npc-${who}`;"],
  /* 休む場所を、いる地区によらず1つ目にする */
  ["go-rest", "go", "v4/story/aim.ts",
    'if (id === "rest") return pointAim(RESTS4.find((r) => r.district === here.district)?.at);',
    'if (id === "rest") return pointAim(RESTS4[0]?.at);'],
  /* 画面を開く手順を、層からも送る */
  ["send-open", "no-open", "v4/story/aim.ts", 'return k !== null && k !== "guide" && k !== "open";', 'return k !== null && k !== "guide";'],
  /* 層の送り口の頭の断りを外す */
  ["send-guard", "no-open", "Layer4.tsx",
    "if (!layerSends(st.step) || sending.current) return null;",
    "if (sending.current) return null;"],
  /* 差し込み口を空に戻す */
  ["slot-null", "slot", "slot4.ts",
    'export { default as StoryLayer4 } from "./story/Layer4";',
    "export const StoryLayer4: ComponentType<StoryHost4> | null = null;"],
  /* 章の手順の写しから1つ落とす */
  ["chapters-drop", "chapters", "v4/story/aim.ts", '"wait:ferment", "tap:lid", "memory:bread2"', '"wait:ferment", "memory:bread2"'],
  /* 物語の先生の一言を、遊び場の前でも借りる（乗り場の「旅に出る」をふさぐ） */
  ["claim-focus", "claim", "v4/story/aim.ts", "  if (here.focus === null && !(band && bandOwnsHere(band, here, story.done))) {", "  if (!(band && bandOwnsHere(band, here, story.done))) {"],
  /* 帯の手順の行動の場所でも、物語の先生の一言を借りる（乗り場の「旅に出る」の横に「タカシおじさんと話す」） */
  ["claim-owns", "claim", "v4/story/aim.ts", "  if (here.focus === null && !(band && bandOwnsHere(band, here, story.done))) {", "  if (here.focus === null) {"],
  /* 帯に出ていない中身の物語（チュートリアルのあいだに買ったレシピ）の手順を借りない（買ったレシピが開かない。2026-12-20） */
  ["claim-side", "claim", "v4/story/aim.ts", "    const side = sideStepOf(story, band, here, now);\n", "    const side = null as StepNow | null;\n"],
  /* 品をそろえる・待つ手順を、遊び場の前でも借りる（市場の「市場をのぞく」をふさぐ） */
  ["claim-weak", "claim", "v4/story/aim.ts", "(k !== null && WEAK.has(k) && here.focus === null)", "(k !== null && WEAK.has(k))"],
  /* 描くたびに、決めるボタンを戻す */
  ["effects-render", "effects", "Layer4.tsx",
    "const story: StoryNow | null = view?.story ?? null;\n",
    "const story: StoryNow | null = view?.story ?? null;\n  hostRef.current.hideAction(false);\n"],
  /* 着いた歩く手順の一言も、帯の知らせに出す（着いたあとに「まずは宿の台所へ行こう」） */
  ["lead-arrived", "lead", "v4/story/aim.ts", "return a && stepKey(a) === stepKey(st) ? null : st;", "return st;"],
  /* 送ったあとに、着いて送った歩く手順そのものの一言も板に出す */
  ["lead-after", "lead", "Layer4.tsx", "const lead = unseenLead(next);", "const lead = unseenLead(st) ?? unseenLead(next);"],
  /* 板を閉じても、決めるボタンを隠したままにする */
  ["hide-cleanup", "hide", "Layer4.tsx", "    return () => hostRef.current.hideAction(false);\n", "    return () => {};\n"],
  /* 板を開いているあいだも、決めるボタンを借りる（板の「つぎへ」と決めるボタンが重なる） */
  ["hide-claim", "hide", "Layer4.tsx", "const want0 = !shown && storyLed && near", "const want0 = storyLed && near"],
  /* 板を開いても、板のボタンにフォーカスを移さない（キーボードで送れない） */
  ["hide-focus", "hide", "Layer4.tsx", "(primaryOf(box) ?? box).focus({ preventScroll: true });", ""],
  /* 思い出・3択など、どこでもできる物語の手順が、遊び場の前でも施設のボタンを取る（レシピ屋の前で「思い出を見る」。2026-12-20） */
  ["isle-order", "isle", "v4/story/aim.ts", "?? c.folk ?? c.spot ?? c.anywhere ?? null;", "?? c.folk ?? c.anywhere ?? c.spot ?? null;"],
  /* 物語の求める操作が別の遊び場でも先に出す（料理の回数のあいだ、レシピ屋の前で「トマトを拾う」が先に出て店に入れない。2026-12-20） */
  ["isle-asked", "isle", "v4/story/aim.ts", "const asked = c.spot !== null && !c.askedIsSpot ? null : c.asked;", "const asked = c.asked;"],
  /* 料理の回数の手順のあいだ、台所と乗り場のほかの施設・島の外へ出るボタンを出さない（前の isleActFits。レシピ屋に入れない。2026-12-20） */
  ["isle-cook", "isle", "Isle4.tsx", "    const run = () => doSpot(id);\n", '    const run = () => doSpot(id);\n    if (/^k77:(cook|cook2|n:cook:\\d+)$/.test(bandStep(story)?.step ?? "") && id !== "kitchen" && id !== "busstop" && !id.startsWith("g:")) return null;\n'],
  /* 施設を手順の場所1つに絞る（前の onlyPlace・spotFits。旅の受け取りの手順で乗り場だけ） */
  ["isle-only", "isle", "Isle4.tsx", "      spot: focus ? spotAction(focus) : null,\n", "      spot: focus && (!story || focus === askedId) ? spotAction(focus) : null,\n"],
  /* 物語の層に「遊び場の前」を見せない（前の focus の絞り） */
  ["isle-focus", "isle", "Isle4.tsx", "    focus,\n    /* 島の中の遊びの場面", "    focus: story ? null : focus,\n    /* 島の中の遊びの場面"],
  /* 物語の手順のあいだ、住人の「話す」を出さない（チュートリアル中に住人と話せない。#384） */
  ["isle-folk", "isle", "v4/story/aim.ts", "c.here ?? c.shop ?? asked ?? soon ?? c.folk ?? c.spot", "c.here ?? c.shop ?? asked ?? soon ?? c.spot"],
  /* 物語の先生（ひとことを持たない主）にも島の「話す」を出す（押しても会話が出ず、乗り場で「旅に出る」をふさいでいた） */
  ["isle-words", "isle", "Isle4.tsx", " && hasWords(near.icon) ? near : null", " ? near : null"],
  /* 開いている店の前で、近くの住人の「話す」・採集が「入る」より先に出る（匂いをたどって着いたのに、店に入れない。VU-103） */
  /* その場で済む手順（受け取る）が、住人の「話す」に負ける（帯は「ここを押すと、受け取れます」、金のボタンは「話す」だった） */
  ["isle-soon", "isle", "v4/story/aim.ts", "const soon = c.spot === null ? c.soon : null;", "const soon = null;"],
  /* その場で済む手順が、遊び場のボタンをふさぐ */
  ["isle-soon-spot", "isle", "v4/story/aim.ts", "const soon = c.spot === null ? c.soon : null;", "const soon = c.soon;"],
  ["isle-shop", "isle", "v4/story/aim.ts", "c.here ?? c.shop ?? asked ?? soon ?? c.folk ??", "c.here ?? asked ?? soon ?? c.folk ?? c.shop ??"],
  /* 住人が話せる近さから出た瞬間に「話す」を消す */
  ["isle-hold", "isle", "Isle4.tsx", "else folkLeave.current = window.setTimeout(() => setFolkNear(null), FOLK_HOLD_MS);", "else setFolkNear(null);"],
  /* どこでもできる物語の手順（思い出を見る…）が、住人のそばでも「話す」より先に決めるボタンを取る（#384） */
  ["isle-here", "isle", "v4/story/aim.ts", "c.folk ?? c.spot ?? c.anywhere ?? null;", "c.anywhere ?? c.folk ?? c.spot ?? null;"],
  /* 物語の板のどれでも歩かせない（待つ手順の板を開いたままだと歩けない。#384） */
  ["isle-walk", "isle", "Layer4.tsx", '  step: "step",', '  step: "talk",'],
  /* 料理を作る手順で、採集ポイントを物語の求める操作に数えない（第3話「オリーブを揺する」が、揺する所のそばの住人の「話す」に負ける） */
  ["asks-cook", "asks", "v4/story/aim.ts", '  if (COOKING.test(st.step)) return act.kind === "gather" || act.id === "kitchen";\n', ""],
  /* 第1話の「拾う」で、揺する所も物語の求める操作に数える（決めるボタンの先が帯と違う） */
  ["asks-kind", "asks", "v4/story/aim.ts", 'return act.kind === "gather" && act.point === st.step.slice("k77:".length);', 'return act.kind === "gather";'],
  /* 物語の手順が求める島の操作より、近くの住人の「話す」を先に出す */
  ["asks-order", "asks", "v4/story/aim.ts", "c.here ?? c.shop ?? asked ?? soon ?? c.folk ??", "c.here ?? c.shop ?? soon ?? c.folk ?? asked ??"],
  /* 描き手が住人のほうを向いているあいだ（遊び場の向きが無い）は、求める遊び場を引かない */
  ["asks-focus", "asks", "Isle4.tsx", '      take(sp.id, q(sp.x, sp.y, sp.id === "kitchen" ? REACH_KITCHEN : SPOT_REACH));\n', ""],
  /* 物語の相手と話す手順の借りるボタンを、住人の「話す」・求める島の操作より後に出す（相手が先生でも消える） */
  ["partner-first", "partner", "v4/story/aim.ts", "c.here ?? c.shop ?? asked ?? soon ??", "c.shop ?? asked ?? soon ?? c.folk ?? c.here ??"],
  /* 相手のそばに着いた（足あとを消した）あと、`ARRIVE` の外へ少し出ると「（名前）と話す」も足あとも出ない */
  ["partner-arrived", "partner", "Layer4.tsx", "wantOf(storyLed, hereTalk)", "wantOf(storyLed, here)"],
  /* コンロの前では、すぐそばの相手とも話せない（帯は「シェフおじと話す」、ボタンは料理） */
  ["partner-cook", "partner", "v4/story/aim.ts", "dist !== null && dist < BESIDE", "dist !== null && dist < 0"],
  /* 受け取るだけの手順で、中身の無い板をはさむ */
  ["partner-reward", "partner", "Layer4.tsx", "if (plainReward(w.st)) return void step(w.st);", ""],
];

const LEGS = ["band", "aim", "talk", "go", "no-open", "slot", "chapters", "claim", "effects", "lead", "hide", "isle", "asks", "partner"];

/* ======================================================= 組み立て */

/** 写しの字（`ctl` が狙うファイルだけ置き換える） */
function variant(ctl, f) {
  let src = SRC[f];
  if (ctl && ctl[2] === f) {
    const n = src.split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    src = src.replace(ctl[3], ctl[4]);
  }
  return src;
}

/*
 * 読み込みの口: `@/…` と拡張子の無い import を site/ の .ts に向け、`?ctl=名前` の付いた組は、その対照が狙う TS の字を
 * 置き換えて読む（印は import した側から子へ引き継ぐので、対照ごとに別の組になる）
 */
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d.patch; }
const json = (r, ctx) => (r.url.split("?")[0].endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  const p = ctx.parentURL ?? "";
  const tag = p.includes("?ctl=") ? p.slice(p.indexOf("?ctl=")) : "";
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  if (tag && r.url.startsWith(SITE) && !r.url.includes("?")) r = { ...r, url: r.url + tag };
  return json(r, ctx);
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0 || !url.endsWith(".ts", i)) return next(url, ctx);
  const file = fileURLToPath(url.slice(0, i));
  let src = readFileSync(file, "utf8");
  for (const [f, a, b] of PATCH[url.slice(i + 5)] ?? []) if (file.endsWith(f)) src = src.replace(a, b);
  return { format: "module-typescript", source: src, shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(CONTROLS.filter((c) => TS.includes(c[2])).map((c) => [c[0], [["/components/game/" + c[2], c[3], c[4]]]])) } },
);

/** 読んだ組の控え（対照ごとに1回） */
const built = new Map();

/** 判断の TS の組を読む（`ctl` は外す守り。null と TS を狙わない対照は本体の組） */
async function build(ctl) {
  const tsCtl = ctl && TS.includes(ctl[2]) ? ctl : null;
  if (tsCtl) variant(tsCtl, tsCtl[2]);
  const key = tsCtl ? tsCtl[0] : "clean";
  if (built.has(key)) return built.get(key);
  const js = (f) => import(pathToFileURL(join(GAME, f)).href + (tsCtl ? `?ctl=${key}` : ""));
  const m = { ...(await js("v4/story/script.ts")), ...(await js("v4/story/aim.ts")), ...(await js("v4/story/lead4.ts")), ...(await js("v4/district.ts")), ...(await js("keepers.ts")) };
  built.set(key, m);
  return m;
}

/**
 * 入口のファイルから、相対の読み込みを辿った一式を、置き場の形のまま tsc に通して読む（`story_script_selftest.mjs` と同じ）。
 * @param {string} tag 置き場の名前
 * @param {string} entry 入口のファイル
 * @return {Promise<object>} 入口の export
 */
async function compileTree(tag, entry) {
  const base = dirname(entry);
  const dir = mkdtempSync(join(tmpdir(), `slayer-${tag}-`));
  const seen = new Map();
  const walk = (file) => {
    if (seen.has(file)) return;
    const src = readFileSync(file, "utf8");
    seen.set(file, src);
    for (const m of src.matchAll(/from "(\.{1,2}\/[\w./-]+)"/g)) {
      const next = resolve(dirname(file), `${m[1]}.ts`);
      if (!existsSync(next)) throw new Error(`読み込む先が無い: ${m[1]}（${relative(ROOT, file)}）`);
      walk(next);
    }
  };
  walk(entry);
  const top = [...seen.keys()].reduce((a, f) => {
    let d = a;
    while (!f.startsWith(d + sep)) d = dirname(d);
    return d;
  }, base);
  const out = [];
  for (const [file, src] of seen) {
    const to = join(dir, relative(top, file));
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, src.replace(/from "(\.{1,2}\/[\w./-]+)"/g, 'from "$1.js"'));
    out.push(to);
  }
  execFileSync(
    TSC,
    ["--target", "es2022", "--module", "es2022", "--moduleResolution", "bundler", "--lib", "es2022,dom", "--skipLibCheck", "--types", "node", "--typeRoots", NODE_TYPES, ...out],
    { stdio: "inherit" },
  );
  return import(pathToFileURL(join(dir, relative(top, entry)).replace(/\.ts$/, ".js")).href);
}

/* サーバーの章の骨組みは一度だけ読む（対照は画面の側だけを壊す） */
const SERVER = await compileTree("server", SERVER_ENTRY);

/* ======================================================= 見る */

const same = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === 2 && b.length === 2 && a[0] === b[0] && a[1] === b[1];
const fmt = (p) => (p ? `[${p[0]}, ${p[1]}]` : "null");
/** 島の画面の「着いた」（`Isle4.tsx` の `nearTo` と同じ物差し） */
const REACH = 64;
const nearOf = (pos) => (at) => !!pos && Math.hypot(pos[0] - at[0], (pos[1] - at[1]) * 1.4) < REACH;
/** いまのようす（足元・遊び場・地区・採集ポイント） */
const hereOf = (m, pos, { focus = null, points = [] } = {}) => ({
  near: nearOf(pos),
  focus,
  pos,
  district: pos ? m.districtAt(pos) : null,
  points,
});
/** 1つの章だけが始まっている物語の欄 */
const storyAt = (chapter, step, { main = true, done = [], extra = [], progress, until = null } = {}) => {
  const st = { chapter, step, until, ...(progress ? { progress } : {}) };
  return {
    chapter: main ? chapter : null,
    ready: true,
    level: null,
    step: main ? st : null,
    open: [st, ...extra],
    done,
  };
};
/** 手順を持つ章（初めの1つ） */
const chapterOf = (m, step) => Object.keys(m.CHAPTER_STEPS).find((c) => m.CHAPTER_STEPS[c].includes(step));
const isMain = (c) => !String(c ?? "").includes(":");
const EMOJI = /\p{Extended_Pictographic}/u;
/** 画面に出さない字（仕組みの話。`story_script_selftest.mjs` と同じ） */
const BAN = /サーバー|記録|送信|データ|仕様|手順|エラー/;

/** 決めた表（導入クエストの行動 → 場所の ID か決まり。null は印なし） */
const EXPECT_GUIDE = {
  "k77:pick": "gather:pick",
  "k77:shake": "gather:shake",
  "k77:dispatch": "busstop",
  "k77:cook": "kitchen",
  "k77:eat": null,
  "k77:receiveTrip": "busstop",
  "k77:sellShop": "store",
  "k77:buyRecipe": "recipe",
  "k77:n:cook:40": "kitchen",
  "k77:media1": "media:chosen",
  "k77:enqueue": "edit",
  "k77:receiveEdit": "edit",
  "k77:trip2city": "busstop",
  "k77:media2": "media:remaining",
  "k77:sellMedia": "store",
  "k77:cook2": "kitchen",
  "k77:dispatch2": "busstop",
  "k77:adoptPet": "petshop",
  "k77:petCare": "petshop",
  choose: null,
};
/**
 * 押す手順の行き先（台本の `act` が台所・コンロと言うものだけ）。中身の物語の押す手順（決定の記録 0092）も1つずつ決める:
 * 台本 `scenario.js` の字のまま「台所」「コンロ」と言う手順だけ台所で、食べる・刻む・混ぜるなどはどこでも押せる
 * （第3話の `tap:knead`〈生地をこねる〉と同じ。台所の手順のすぐあとに来るので、遊ぶ人はもう台所にいる）
 */
const EXPECT_TAP = {
  "tap:dishes": "kitchen", "tap:lid": "kitchen", "tap:bake": "kitchen", "tap:knead": null,
  "tap:recipe:choco-cheesecake.7": null, "tap:recipe:choco-cheesecake.8": "kitchen",
  "tap:recipe:chicken-cream-stew.7": null, "tap:recipe:chicken-cream-stew.8": "kitchen",
  "tap:recipe:cheese-olive-focaccia.5": "kitchen", "tap:recipe:cheese-olive-focaccia.7": null, "tap:recipe:cheese-olive-focaccia.8": "kitchen",
  "tap:recipe:olive-margherita.4": "kitchen", "tap:recipe:olive-margherita.5": "kitchen", "tap:recipe:olive-margherita.9": null,
  "tap:recipe:ajillo.5": "kitchen", "tap:recipe:ajillo.7": "kitchen", "tap:recipe:ajillo.9": null,
  "tap:recipe:tavce-gravce.8": "kitchen", "tap:recipe:tavce-gravce.9": null,
  "tap:recipe:biryani.7": null, "tap:recipe:biryani.9": "kitchen",
  "tap:recipe:chicken-couscous.7": "kitchen", "tap:recipe:chicken-couscous.9": null, "tap:recipe:chicken-couscous.11": null,
  "tap:recipe:chicken-sukiyaki.9": "kitchen",
  "tap:recipe:chicken-curry.8": "kitchen",
  "tap:recipe:okonomiyaki.5": "kitchen", "tap:recipe:okonomiyaki.8": null, "tap:recipe:okonomiyaki.10": "kitchen",
  "tap:recipe:acqua-pazza.8": null, "tap:recipe:acqua-pazza.10": "kitchen",
};
/** 行き先を持たない種類 */
const NO_AIM = new Set(["memory", "wait", "open", "wear", "own", "reward"]);

/**
 * 字の中の `useEffect(` の呼び出しの範囲（括弧を数える。字の中の括弧は数えない）。
 * @param {string} src 字
 * @return {[number, number][]} 範囲
 */
function effectRanges(src) {
  const out = [];
  for (const m of src.matchAll(/\buseEffect\(/g)) {
    let depth = 0;
    let q = null;
    for (let i = m.index + "useEffect".length; i < src.length; i++) {
      const c = src[i];
      if (q) {
        if (c === "\\") i++;
        else if (c === q) q = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") q = c;
      else if (c === "(") depth++;
      else if (c === ")" && --depth === 0) {
        out.push([m.index, i]);
        break;
      }
    }
  }
  return out;
}
const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");

function check(m, text) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, what) => {
    if (!cond) bad[leg].push(what);
  };
  const ids = Object.keys(m.STEPS);

  /* 1. band */
  {
    const both = { chapter: "c4", ready: true, level: null, step: { chapter: "c4", step: "talk:nextlevel.c4", until: null },
      open: [{ chapter: "c4", step: "talk:nextlevel.c4", until: null }, { chapter: "recipe:hottarakashi-bread", step: "talk:fred.bread", until: null }], done: ["c1", "c2", "c3"] };
    ok("band", m.bandOf(both)?.text === m.talkAct("nextlevel"), `メインとレシピの物語が両方進められるのに、帯が「${m.bandOf(both)?.text}」（メインの手順のはず）`);
    const waiting = { chapter: "c6", ready: false, level: 12, step: null, open: [{ chapter: "recipe:hottarakashi-bread", step: "memory:bread1", until: null }], done: ["c1", "c2", "c3", "c4", "c5g"] };
    ok("band", m.bandOf(waiting)?.text === m.ISLE_WORDS.memory, `メインが段の趣味を待っているのに、帯がレシピの物語の手順でない（${m.bandOf(waiting)?.text}）`);
    const over = { chapter: null, ready: false, level: null, step: null, open: [{ chapter: "recipe:hottarakashi-bread", step: "tap:knead", until: null }], done: [] };
    ok("band", m.bandOf(over)?.text === "生地をこねる", `メインが終わっているのに、帯がレシピの物語の手順でない（${m.bandOf(over)?.text}）`);
    const alone = { chapter: "c6", ready: false, level: 12, step: null, open: [], done: [] };
    ok("band", m.bandOf(alone)?.text === m.waitChapterLine("c6", 12) && /12/.test(m.bandOf(alone)?.text ?? ""), `待ちの章の1行が違う（${m.bandOf(alone)?.text}）`);
    /* 島民レベルを待つあいだだけ、補足（きょうの依頼の1件を名前で・あといくつ）を出し、押すとデイリー依頼を開く（VU-43） */
    const choosing = { chapter: "c4", ready: false, level: 3, chooseAt: 3, step: null, open: [], done: ["c1", "c2", "c3"] };
    ok("band", m.levelWait(alone) && m.levelWait(choosing) && !m.levelWait(both) && !m.levelWait(waiting) && !m.levelWait(over) && !m.levelWait(null), "島民レベルを待っているかの見分けが違う");
    ok("band", m.waitHint(380, "暗殺者のパスタを作る") === "暗殺者のパスタを作る・あと380" && m.waitHint(3300, "ほうれん草のパイをティラナの通りで食べる").length <= 22 && m.waitHint(3300, "ほうれん草のパイをティラナの通りで食べる").startsWith("ほうれん草のパイ") && m.waitHint(380) === "あと380" && !/でたまる/.test(m.waitHint(380, "暗殺者のパスタを作る")) && !/undefined|null/.test(m.waitHint(null) + m.waitHint(undefined) + m.waitHint(null, "暗殺者のパスタを作る")), `待つあいだの補足が違う（${m.waitHint(380)}）`);
    ok("band", m.bandOf({ chapter: null, ready: false, level: null, step: null, open: [], done: [] }) === null, "全部読み終えて何も無いのに帯を出す");
    ok("band", m.bandOf(null) === null && m.bandOf(undefined) === null, "物語の欄が無いのに帯を出す");
    const cook = storyAt("c4", "k77:n:cook:40", { progress: { n: 12, need: 40 } });
    ok("band", m.bandOf(cook)?.n === "12/40", `導入クエストの進みが添わない（${m.bandOf(cook)?.n}）`);
    ok("band", m.bandOf(storyAt("c1", "k77:pick", { progress: { n: 0, need: 1 } }))?.n === null, "1回の行動に進みを添えている");
    /* 全手順の帯の字は、台本の字だけ */
    for (const id of ids) {
      const ch = chapterOf(m, id);
      const st = storyAt(ch, id, { main: isMain(ch) });
      const got = m.bandOf(st)?.text ?? null;
      const s = m.STEPS[id];
      const want = s.kind === "guide" ? m.guideAct(s) : s.kind === "talk" || s.kind === "quiz" ? m.talkAct(s.who) : s.kind === "memory" ? m.ISLE_WORDS.memory : s.act;
      ok("band", got === want, `${id} の帯「${got}」が台本の字「${want}」でない`);
      ok("band", !!got && !EMOJI.test(got) && !BAN.test(got), `${id} の帯の字「${got}」に絵文字か仕組みの話がある`);
    }
  }

  /* 2. aim */
  {
    const keys = Object.keys(m.GUIDE_AT);
    const guides = ids.filter((id) => m.STEPS[id].kind === "guide").map((id) => (id.startsWith("k77:") ? id.slice(4) : id));
    ok("aim", guides.every((g) => keys.includes(g)) && keys.every((k) => guides.includes(k)), `導入クエストの行動と場所の表が合わない（表 ${keys.join("・")}）`);
    const inn = m.placeOf("hostel").at;
    /* 第1話の「拾う」は、第3話のパスタに使うトマトのうち近いもの（決定の記録 0115）。揺するは食材を問わない */
    const nearest = (kind, from = inn) => m.GATHER4[kind].filter((_, i) => kind !== "pick" || m.GATHER_FOODS4.pick[i] === "tomato").reduce((a, p) => (Math.hypot(p[0] - from[0], (p[1] - from[1]) * 1.4) < Math.hypot(a[0] - from[0], (a[1] - from[1]) * 1.4) ? p : a));
    const points = [...m.GATHER4.pick.map((_, i) => ({ kind: "pick", spot: i })), ...m.GATHER4.shake.map((_, i) => ({ kind: "shake", spot: i }))];
    const here = { district: "newtown", points };
    for (const [id, want] of Object.entries(EXPECT_GUIDE)) {
      const ev = id.startsWith("k77:") ? id.slice(4) : id;
      ok("aim", m.GUIDE_AT[ev] === want, `${id} の場所が ${m.GUIDE_AT[ev]}（決めた表は ${want}）`);
      const ch = chapterOf(m, id);
      const st = { chapter: ch, step: id, until: null };
      const a = m.aimOf(st, here, []);
      if (want === null) ok("aim", a === null, `${id} に印を出している（印なしのはず）`);
      else if (want.startsWith("gather:")) {
        const kind = want.slice(7);
        ok("aim", !!a && same(a.at, nearest(kind)), `${id} の印 ${fmt(a?.at)} が、宿にいちばん近い${kind}の点（拾うはトマト） ${fmt(nearest(kind))} でない`);
        /* 立っている所が分かれば、そこからいちばん近いもの（宿から測ると、目の前の実を通り過ぎる） */
        for (const p of ["tower", "petshop", "recipe"]) ok("aim", same(m.aimOf(st, { ...here, pos: m.placeOf(p).at }, [])?.at, nearest(kind, m.placeOf(p).at)), `${id}: ${p} にいる人を、いちばん近い${kind}の点へ導かない`);
        ok("aim", m.aimOf(st, { district: "newtown", points: [] }, []) === null, `${id}: 出ている点が無いのに印を出す`);
      } else if (want === "media:chosen") {
        ok("aim", m.aimOf({ ...st, chapter: "c5g" }, here, [])?.route === "diner" && m.aimOf({ ...st, chapter: "c5p" }, here, [])?.route === "tower", `${id} が選んだ趣味の場所（美食家は料理通り・名所写真家は展望台）でない`);
      } else if (want === "media:remaining") {
        ok("aim", m.aimOf(st, here, ["c5g"])?.route === "tower" && m.aimOf(st, here, ["c5p"])?.route === "diner" && m.aimOf(st, here, []) === null, `${id} が選ばなかった趣味の場所でない`);
      } else {
        const p = m.placeOf(want);
        ok("aim", !!p && a?.route === want && same(a.at, p.at), `${id} の印 ${a?.route}・${fmt(a?.at)} が placeOf("${want}") でない`);
      }
    }
    for (const id of ids) {
      const s = m.STEPS[id];
      const st = { chapter: chapterOf(m, id), step: id, until: null };
      if (s.kind === "tap") {
        const want = EXPECT_TAP[id];
        ok("aim", want !== undefined, `${id}: 押す手順の行き先を決めていない`);
        const a = m.aimOf(st, here, []);
        ok("aim", want ? a?.route === want : a === null, `${id} の行き先 ${a?.route ?? null}（決めたのは ${want}）`);
      } else if (s.kind === "quiz") {
        /* 帯は「（名前）と話す」。話す手順と同じ、相手の前 */
        ok("aim", same(m.aimOf(st, here, [])?.at, m.standOf(s.who)), `${id} の印 ${fmt(m.aimOf(st, here, [])?.at)} が、話す人の立ち位置でない`);
      } else if (NO_AIM.has(s.kind)) {
        ok("aim", m.aimOf(st, here, []) === null, `${id}（${s.kind}）に印を出している`);
      } else {
        ok("aim", ["guide", "talk", "go"].includes(s.kind), `${id} の種類 ${s.kind} の行き先の決まりが無い`);
      }
    }
  }

  /* 3. talk */
  {
    const whos = new Set(ids.filter((id) => m.STEPS[id].kind === "talk").map((id) => m.STEPS[id].who));
    for (const who of whos) {
      const want = who === "kitten" ? m.placeOf("diner")?.back ?? null : m.keeperStand(m.ISLAND4, who === "bird" ? "npc-guide" : `npc-${who}`);
      const got = m.standOf(who);
      ok("talk", !!want && same(got, want), `${who} の立ち位置 ${fmt(got)} が島の表 ${fmt(want)} でない`);
    }
    for (const id of ids.filter((x) => m.STEPS[x].kind === "talk")) {
      const a = m.aimOf({ chapter: chapterOf(m, id), step: id, until: null }, { district: null, points: [] }, []);
      ok("talk", !!a && same(a.at, m.standOf(m.STEPS[id].who)), `${id} の印 ${fmt(a?.at)} が話す人の立ち位置でない`);
    }
  }

  /* 4. go */
  {
    const gos = ids.filter((id) => m.STEPS[id].kind === "go");
    for (const d of m.DISTRICTS4) {
      for (const id of gos) {
        const st = { chapter: chapterOf(m, id), step: id, until: null };
        const a = m.aimOf(st, { district: d.id, points: [] }, []);
        const goal = id.slice(3);
        const want = goal === "rest" ? m.RESTS4.find((r) => r.district === d.id)?.at : goal === "diner-back" ? m.placeOf("diner")?.back : m.placeOf(goal)?.at;
        ok("go", !!want && !!a && same(a.at, want), `${id}（${d.name}にいる）の行き先 ${fmt(a?.at)} が ${fmt(want)} でない`);
        if (!a) continue;
        /* 行き先に立てば着いた、離れていれば着いていない */
        const story = storyAt(st.chapter, id, { main: isMain(st.chapter) });
        const at = goal === "rest" ? m.RESTS4.find((r) => r.district === d.id).at : a.at;
        const there = hereOf(m, at);
        if (m.LOOK_IN.has(id)) {
          /* 中を見て済む所（市場）は、着いただけでは進めない。決めるボタンは、その施設の「入る」を先に出す（決定の記録 0115） */
          ok("go", m.arrivedGo(story, there) === null, `${id}（${d.name}）: 中を見る前に、着いただけで済ませる`);
          ok("go", m.enteredGo(story, goal)?.step === id, `${id}（${d.name}）: 中を開いても済まない`);
          continue;
        }
        ok("go", m.arrivedGo(story, there)?.step === id, `${id}（${d.name}）: 行き先 ${fmt(at)} に立っても着いたと読まない`);
        const away = hereOf(m, [at[0] + 400, at[1] + 400]);
        ok("go", m.arrivedGo(story, away) === null, `${id}（${d.name}）: 離れているのに着いたと読む`);
      }
    }
    ok("go", m.RESTS4.length === m.DISTRICTS4.length && m.DISTRICTS4.every((d) => m.RESTS4.some((r) => r.district === d.id)), "休む場所の無い地区がある");
  }

  /* 5. no-open */
  {
    for (const id of ids) {
      const k = m.STEPS[id].kind;
      const want = k !== "guide" && k !== "open";
      ok("no-open", m.layerSends(id) === want, `${id}（${k}）を層から${m.layerSends(id) ? "送る" : "送らない"}（${want ? "送る" : "送らない"}はず）`);
    }
    ok("no-open", !m.layerSends("open:nothing") && !m.layerSends(""), "台本に無い手順を送る");
    /* 図鑑はクッキングの画面の図鑑の札、デイリー依頼は自分の画面（担当 A の取り込み 2026-12-14） */
    const WANT_BOARD = { "open:book": "hobby:cook:book", "open:level": "level", "open:daily": "daily", "open:buffs": "store" };
    for (const id of ids.filter((x) => m.STEPS[x].kind === "open")) {
      ok("no-open", m.boardOfStep4(id) === WANT_BOARD[id], `${id} の開く板が ${m.boardOfStep4(id)}（${WANT_BOARD[id]} のはず）`);
    }
    const layer = stripComments(text["Layer4.tsx"]);
    ok("no-open", layer.split('type: "story.step"').length - 1 === 1, "層の送り口が1つでない");
    ok("no-open", layer.split("if (!layerSends(st.step) || sending.current) return null;").length - 1 === 1, "層の送り口の頭で、送らない手順を断っていない");
  }

  /* 6. slot */
  {
    const lines = text["slot4.ts"].split("\n").filter((l) => l.trim() !== "");
    const decl = lines.filter((l) => /^export\b.*\bStoryLayer4\b/.test(l));
    ok("slot", decl.length === 1 && decl[0] === 'export { default as StoryLayer4 } from "./story/Layer4";', `差し込み口が層を差していない（${decl.join(" / ") || "無い"}）`);
    ok("slot", lines[lines.length - 1] === 'export { default as StoryLayer4 } from "./story/Layer4";', "差し込み口が最後の1行でない");
    /* 会話の相手へカメラを寄せる口（`face`）を足した形（`StoryHost4 & {...}`）も、StoryHost4 を受ける形として認める */
    const hostT = /export default function Layer4\(host: (StoryHost4|StoryHostFace4)\)/.exec(text["Layer4.tsx"])?.[1];
    ok("slot", hostT === "StoryHost4" || (hostT === "StoryHostFace4" && /export type StoryHostFace4 = StoryHost4 & \{/.test(text["Layer4.tsx"])), "層が StoryHost4 を受ける default export でない");
  }

  /* 7. chapters */
  {
    const server = Object.fromEntries(SERVER.STORY.map((c) => [c.id, [...c.steps]]));
    const mine = m.CHAPTER_STEPS;
    const chs = new Set([...Object.keys(server), ...Object.keys(mine)]);
    for (const c of chs) {
      ok("chapters", JSON.stringify(server[c] ?? null) === JSON.stringify(mine[c] ?? null), `${c} の手順の並びがサーバーと違う`);
    }
    ok("chapters", JSON.stringify(Object.keys(server)) === JSON.stringify(Object.keys(mine)), "章の並びがサーバーと違う");
  }

  /* 8. claim */
  {
    const want = (story, pos, opt) => m.wantOf(story, hereOf(m, pos, opt));
    const kitchen = m.placeOf("kitchen").at;
    const takashi = m.standOf("takashi");
    const chef = m.standOf("chef");
    const fred = m.standOf("fred");
    const nextlevel = m.standOf("nextlevel");
    const far = [100, 100];
    /* 近づいた NPC と話す（乗り場の前でも） */
    const c2 = storyAt("c2", "talk:takashi.c2", { done: ["c1"] });
    const t = want(c2, takashi, { focus: "busstop" });
    ok("claim", t?.kind === "talk" && t.who === "takashi" && m.wantLabel(t) === "タカシおじさんと話す", `近づいたタカシおじさんと話せない（${JSON.stringify(t)}）`);
    ok("claim", want(c2, far) === null, "離れた NPC と話すを借りる");
    /* 思い出の場面は遊び場の前でも */
    const mem = want(storyAt("c2", "memory:c2", { done: ["c1"] }), takashi, { focus: "busstop" });
    ok("claim", mem?.kind === "step" && m.wantLabel(mem) === m.ISLE_WORDS.memory, `思い出の場面を借りない（${JSON.stringify(mem)}）`);
    /* 品をそろえる・待つは、遊び場の前では借りない */
    const own = storyAt("recipe:hottarakashi-bread", "own:flour:2", { main: false, done: ["c1", "c2", "c3"] });
    ok("claim", want(own, far, { focus: "market" }) === null, "品をそろえる手順が、市場の前で決めるボタンをふさぐ");
    ok("claim", want(own, far)?.kind === "step", "品をそろえる手順を、遊び場の外で借りない");
    const wait = storyAt("recipe:hottarakashi-bread", "wait:ferment", { main: false, until: 9e15 });
    ok("claim", want(wait, far, { focus: "kitchen" }) === null && want(wait, far)?.kind === "step", "待つ手順の借り方が違う");
    /* 画面を開く・身に付けるも、遊び場の前では借りない */
    const book = storyAt("c3", "open:book");
    ok("claim", want(book, far, { focus: "kitchen" }) === null && want(book, far)?.kind === "step", "画面を開く手順の借り方が違う");
    const wear = storyAt("c3", "wear:dish");
    ok("claim", want(wear, far)?.kind === "step" && m.wantLabel(want(wear, far)) === m.ISLE_WORDS.wear, "身に付ける手順が「着せ替えを開く」でない");
    /* 押すは、行き先があれば着いたときだけ（台所の前でも）。行き先の無いものはどこでも */
    const dishes = storyAt("c4", "tap:dishes", { done: ["c1", "c2", "c3"] });
    ok("claim", want(dishes, far) === null, "台所でお皿を洗う手順を、台所の外で借りる");
    ok("claim", want(dishes, kitchen, { focus: "kitchen" })?.kind === "step", "台所でお皿を洗う手順を、台所で借りない");
    const knead = storyAt("recipe:hottarakashi-bread", "tap:knead", { main: false });
    ok("claim", want(knead, far, { focus: "kitchen" })?.kind === "step", "生地をこねる手順を、どこでも借りない");
    /*
     * チュートリアルのあいだに買ったレシピの物語（帯はメインの章の「料理を40回作る」）: 帯に出ていない物語の、どこでもできる手順
     * （思い出・品をそろえる・受け取る・待ち終えた待つ）を、遊び場の外で借りる。借りないと買ったレシピが開かない（オーナー 2026-12-20）
     */
    const S = "recipe:chicken-cream-stew";
    const tut = (id, until = null) => storyAt("c4", "k77:n:cook:40", { done: ["c1", "c2", "c3"], extra: [{ chapter: S, step: id, until }] });
    /* 前提: 帯はメインの章（帯の決まりは 1. band が見る。帯が崩れた写しでは、ここは見ない） */
    const bandOk = m.bandStep(tut(`reward:${S}`))?.chapter === "c4";
    if (bandOk) for (const id of [`memory:${S}.2`, `own:${S}`, `tap:${S}.7`, `reward:${S}`]) {
      const w = want(tut(id), far);
      ok("claim", w?.kind === "step" && w.st.step === id, `チュートリアルのあいだ、買ったレシピの物語の「${id}」を借りない（${JSON.stringify(w)}）`);
      ok("claim", want(tut(id), kitchen, { focus: "kitchen" }) === null, `買ったレシピの物語の「${id}」が、台所の前で「料理を作る」をふさぐ`);
    }
    if (bandOk) ok("claim", want(tut(`wait:${S}.99`, 9e15), far) === null, "買ったレシピの物語の待つ手順を、待っているあいだも借りる");
    if (bandOk) ok("claim", m.sideStepOf?.(tut(`wait:${S}.99`, 1000), m.bandStep(tut(`wait:${S}.99`, 1000)), hereOf(m, far), 2000)?.step === `wait:${S}.99`, "待ち終えた待つ手順を借りない");
    /* 帯（メインの章）の手順は、帯の外の物語より先 */
    const mainMem = storyAt("c2", "memory:c2", { done: ["c1"], extra: [{ chapter: S, step: `reward:${S}`, until: null }] });
    if (m.bandStep(mainMem)?.chapter === "c2") ok("claim", want(mainMem, far)?.st?.step === "memory:c2", "帯の手順より、帯の外の物語の手順を先に借りる");
    /* 導入クエストの手順は借りない */
    ok("claim", want(storyAt("c3", "k77:cook"), far) === null, "導入クエストの手順で決めるボタンを借りる");
    /* 物語の先生: 終えた会話の最後の1行。会っていなければ借りない。遊び場の前では借りない */
    const c3cook = storyAt("c3", "k77:cook", { done: ["c1", "c2"] });
    const c4sell = storyAt("c4", "k77:sellShop", { done: ["c1", "c2", "c3"] });
    const r = want(c4sell, chef);
    const lastC3 = m.STEPS["talk:chef.c3end"].lines.at(-1);
    ok("claim", r?.kind === "recall" && r.who === "chef" && r.line === lastC3, `シェフおじの終えた会話の最後の1行を出さない（${JSON.stringify(r)}）`);
    /* 帯の手順の行動の場所のまわりでは、物語の先生の一言を借りない（次にやることはいつも1つ。VU-43） */
    ok("claim", want(c3cook, chef) === null, "宿の台所で料理する手順なのに、台所のシェフおじの一言を借りる");
    const c2go = storyAt("c2", "k77:dispatch", { done: ["c1"] });
    ok("claim", want(c2go, takashi) === null, "乗り場で旅に出る手順なのに、タカシおじさんの一言を借りる");
    ok("claim", want(c4sell, chef, { focus: "kitchen" }) === null, "物語の先生の一言が、遊び場の前で決めるボタンをふさぐ");
    ok("claim", want(storyAt("c2", "k77:dispatch", { done: ["c1"] }), chef) === null, "まだ会っていないシェフおじの一言を借りる");
    const breadQuiz = { chapter: null, ready: false, level: null, step: null, open: [{ chapter: "recipe:hottarakashi-bread", step: "quiz:water", until: null, choices: ["a", "b", "c"] }], done: ["c1", "c2", "c3", "c4", "c5g", "c6", "c7"] };
    const rb = m.recallOf("chef", breadQuiz);
    ok("claim", rb === m.STEPS["talk:chef.bread"].lines.at(-1), `いちばん新しい場面（パン）の最後の1行でない（${rb?.text}）`);
    const rt = want(c3cook, takashi);
    ok("claim", rt?.kind === "recall" && rt.line === m.STEPS["talk:takashi.c2end"].lines.at(-1), `タカシおじさんの終えた会話の最後の1行でない（${JSON.stringify(rt)}）`);
    const c5 = storyAt("c5g", "k77:enqueue", { done: ["c1", "c2", "c3", "c4"] });
    ok("claim", want(c5, fred) === null && want(c5, nextlevel) === null, "フレッド・ネクストレベルニキの一言を借りる（島の立ち話に任せるはず）");
    ok("claim", m.recallOf("fred", c5) === null && m.recallOf("nextlevel", c5) === null && m.recallOf("kitten", c5) === null, "物語の先生でない人の一言を出す");
    /* 身に付けるの見当（品の枠は料理・外食の鍵、ペットの枠は迎えた子） */
    ok("claim", m.wearFilled("wear:dish", { item: "d:assassins-pasta" }) && m.wearFilled("wear:dish", { item: "o:x" }) && !m.wearFilled("wear:dish", { item: "r:x" }) && !m.wearFilled("wear:dish", { item: null }) && !m.wearFilled("wear:dish", null), "品の枠の見当が違う");
    ok("claim", m.wearFilled("wear:pet", { pet: "cat" }) && !m.wearFilled("wear:pet", { pet: null }) && !m.wearFilled("wear:pet", undefined), "ペットの枠の見当が違う");
  }

  /* 9. effects */
  {
    const src = stripComments(text["Layer4.tsx"]);
    /* 帯を押したときだけ走る手続き（`bandRun`）も、描くあいだには走らない */
    const press = src.indexOf("  bandRun.current = () => {\n");
    ok("effects", press > 0, "帯を押したときの手続きが読めない");
    const ranges = [...effectRanges(src), [press, src.indexOf("\n  };\n", press)]];
    const calls = [...src.matchAll(/\.(claim|route|hideAction)\(/g)];
    const outside = calls.filter((c) => !ranges.some(([a, b]) => c.index > a && c.index < b));
    ok("effects", outside.length === 0, `effect の外で呼んでいる: ${outside.map((c) => c[1]).join("・")}`);
    for (const name of ["claim", "route", "hideAction"]) ok("effects", calls.some((c) => c[1] === name), `${name} を呼んでいない`);
    ok("effects", !/\{[^}]*\b(claim|route|hideAction)\b[^}]*\}\s*=\s*host\b/.test(src), "host から claim・route・hideAction を取り出している（呼ぶ所が見えない）");
  }

  /* 10. lead */
  {
    /* 第1〜4話に着くだけの手順は無い（決定の記録 0115）ので、一言を持つ歩く手順は第7話の「ペットの家へ行く」で見る */
    const house = m.placeOf("petshop").at;
    const story = storyAt("c7", "go:petshop");
    const away = hereOf(m, [house[0] + 600, house[1] + 400]);
    ok("lead", m.leadToSay(story, away)?.step === "go:petshop", "着いていない歩く手順の一言を、帯の知らせに出さない");
    ok("lead", m.leadToSay(story, hereOf(m, house)) === null, "着いた歩く手順の一言を、帯の知らせに出す（着いたあとに「まずは行こう」）");
    ok("lead", m.leadToSay(story, hereOf(m, null)) === null, "描き手が動き出す前（足元が無い）に出す");
    ok("lead", m.leadToSay(storyAt("recipe:okonomiyaki", "go:busstop", { main: false }), away) === null, "一言の無い歩く手順（乗り場へ行く）を出す");
    ok("lead", m.leadToSay(storyAt("c1", "talk:bird.c1"), away) === null, "歩く手順でないのに出す");
    /* メインが段の趣味を待っているときは、帯に出るレシピの物語の歩く手順（章ごとの一言） */
    const bread = m.leadToSay(storyAt("recipe:hottarakashi-bread", "go:market", { main: false }), away);
    ok("lead", bread?.step === "go:market" && m.goLeadOf(bread)?.who === "fred", "帯に出るレシピの物語の歩く手順の一言（フレッド）を出さない");
    const said = m.leadSay(m.goLeadOf({ chapter: "c7", step: "go:petshop", until: null }));
    ok("lead", said === "案内鳥「ペットの家に行ってみよう。あの子に、また会えるかもしれないよ」", `帯の知らせの字が「（名前）「（一言）」」でない（${said}）`);
    ok("lead", !BAN.test(said), `帯の知らせの字に仕組みの話がある（${said}）`);
    const src = stripComments(text["Layer4.tsx"]);
    const body = src.slice(src.indexOf("const after = "), src.indexOf("const hereNow = "));
    ok("lead", body.length > 0 && body.includes("unseenLead(next)") && !body.includes("unseenLead(st)"), "送ったあとに、着いて送った手順そのものの一言を出す");
    ok("lead", src.includes("leadToSay(story, here)") && /say\(leadSay\(/.test(src), "読み直したときの歩く手順の一言を、帯の知らせに出していない");
  }

  /* 11. hide */
  {
    const src = stripComments(text["Layer4.tsx"]);
    const bodies = effectRanges(src).map(([a, b]) => src.slice(a, b));
    const hide = bodies.filter((b) => b.includes(".hideAction(true)"));
    ok("hide", hide.length === 1, `決めるボタンを隠す effect が ${hide.length} 個（1個のはず）`);
    ok("hide", hide.every((b) => /\.hideAction\(true\)[\s\S]*return \(\) => \{?[\s\S]*\.hideAction\(false\)/.test(b)),
      "決めるボタンを隠す effect の片付けで、隠したのを戻していない（閉じても決めるボタンが出ない）");
    ok("hide", hide.every((b) => /\}, \[holding\]\)$/.test(b + ")")), "決めるボタンを隠す effect が、板を開いているかの鍵だけで回っていない");
    const at = src.indexOf("const want0 = ");
    const claim = at < 0 ? "" : src.slice(at, src.indexOf("useEffect(", at));
    ok("hide", /^const want0 = !shown && /.test(claim), "板を開いているあいだも、決めるボタンを借りる");
    ok("hide", claim.length > 0 && !/ISLE_WORDS\.(next|close)|talkNext|shown\./.test(claim), "板の「つぎへ」「とじる」を決めるボタンに貸している");
    ok("hide", bodies.some((b) => /primaryOf\(box\)[^;]*\.focus\(/.test(b)), "板を開いても、板のボタンにフォーカスを移さない");
    const keys = bodies.find((b) => b.includes('addEventListener("keydown"')) ?? "";
    ok("hide", keys.includes('"Escape"') && keys.includes('"Enter"') && keys.includes("primaryOf(boxRef.current)"), "板のキー（Esc・Enter・Space）を受けていない");
    ok("hide", /ref=\{boxRef\}[^>]*role="dialog"[^>]*tabIndex=\{-1\}/.test(src), "板にフォーカスを移せない（ref・tabIndex が無い）");
  }

  /* 12. isle: 島のボタンは物語の手順でふさがない（VU-43 の注。オーナー 2026-12-20「チュートリアル中であっても、そのゲームの操作は何でもできるようにしてほしい」） */
  {
    /*
     * 台本の全手順 × 島の施設（レシピ屋・乗り場・売店・宿の台所・市場）・採集ポイント（拾う・揺する）・島の外へ出るボタンで、
     * 遊び場の前に立ったときの決めるボタンを `isleOrder` で組む（住人はいない形）。出るのは、その遊び場か、その場でしかできない
     * 物語の手順（物語の相手と話す・行き先で押す。`claim` の `here`）だけ。どこでもできる物語の手順・物語の手順の種類で
     * 遊び場が消えたら落とす
     */
    const FAR = [100, 100];
    const SPOTS = [
      ...["recipe", "busstop", "store", "kitchen", "market"].map((id) => ({ id, act: { kind: "spot", id }, pos: m.placeOf(id)?.at ?? FAR })),
      { id: "g:pick", act: { kind: "gather", point: "pick" }, pos: m.GATHER4.pick[0] },
      { id: "g:shake", act: { kind: "gather", point: "shake" }, pos: m.GATHER4.shake[0] },
      { id: "town:request", act: { kind: "spot", id: "town:request" }, pos: FAR },
    ];
    ok("isle", SPOTS.every((sp) => Array.isArray(sp.pos)), "遊び場の位置が引けない");
    const cat = (step) =>
      /^k77:(cook|cook2|n:cook:\d+)$/.test(step) ? "料理の回数・料理を作る"
        : step === "k77:pick" || step === "k77:shake" ? "拾う・揺する"
          : step === "k77:eat" ? "板でする"
            : step.startsWith("wear:") ? "着せ替え"
              : step.startsWith("open:") ? "画面を開く"
                : step.startsWith("k77:") ? "1回で済む導入の行動"
                  : "ほか（話す・歩く・思い出…）";
    const seen = new Map();
    const bad = [];
    let cells = 0;
    for (const [ch, steps] of Object.entries(m.CHAPTER_STEPS)) {
      for (const step of steps) {
        const story = storyAt(ch, step, { main: isMain(ch), progress: /^k77:n:/.test(step) ? { n: 1, need: 10 } : undefined });
        const c = cat(step);
        seen.set(c, (seen.get(c) ?? 0) + 1);
        for (const sp of SPOTS) {
          cells++;
          const w = m.wantOf(story, hereOf(m, sp.pos, { focus: sp.id }));
          const here = w && (w.kind === "talk" || (w.kind === "step" && m.kindOf(w.st.step) === "tap" && m.aimOf(w.st, hereOf(m, sp.pos), story.done) !== null));
          const asked = m.storyAsks(story, sp.act, { district: m.districtAt(sp.pos), points: [] }, (p) => p) ? sp.id : null;
          const got = m.isleOrder({ here: here ? "here" : null, asked, askedIsSpot: asked !== null, folk: null, spot: sp.id, anywhere: w && !here ? "anywhere" : null });
          if (got !== sp.id && got !== "here") bad.push(`${step}@${sp.id}→${got}`);
          /* 物語の求める操作が、届く近さの別の遊び場（レシピ屋の戸口から届く拾う所）でも、向いている遊び場を先に出す */
          const other = m.isleOrder({ here: here ? "here" : null, asked: "other", askedIsSpot: false, folk: null, spot: sp.id, anywhere: w && !here ? "anywhere" : null });
          if (other !== sp.id && other !== "here") bad.push(`${step}@${sp.id}+近くの求める操作→${other}`);
        }
      }
    }
    ok("isle", cells > 500 && bad.length === 0, `物語の手順のあいだ、遊び場の決めるボタンが消える（${bad.length}/${cells}: ${bad.slice(0, 6).join(" / ")}）`);
    for (const c of ["料理の回数・料理を作る", "拾う・揺する", "1回で済む導入の行動", "板でする", "着せ替え", "画面を開く"]) {
      ok("isle", (seen.get(c) ?? 0) > 0, `手順の種類「${c}」が台本に無く、確かめていない`);
    }
    /* 住人の「話す」は、どの手順のあいだも出す（#384）。遊び場より先（手順が無いときと同じ並び） */
    ok("isle", m.isleOrder({ here: null, asked: null, askedIsSpot: false, folk: "folk", spot: "recipe", anywhere: "anywhere" }) === "folk", "住人の「話す」が遊び場より後になっている");
    ok("isle", m.isleOrder({ here: null, shop: "shop", asked: "asked", askedIsSpot: false, folk: "folk", spot: null, anywhere: "anywhere" }) === "shop", "開いている店の前で、「入る」より先にほかの操作が出る");
    ok("isle", m.isleOrder({ here: null, asked: null, askedIsSpot: false, folk: null, spot: null, anywhere: "anywhere" }) === "anywhere", "遊び場の外で、どこでもできる物語の手順を出さない");
    /* その場で1度で済む手順（思い出・受け取る）だけは、遊び場の外なら住人の「話す」より先。遊び場の前では遊び場が先 */
    ok("isle", m.isleOrder({ here: null, asked: null, askedIsSpot: false, soon: "soon", folk: "folk", spot: null, anywhere: "soon" }) === "soon" && m.isleOrder({ here: null, asked: null, askedIsSpot: false, soon: "soon", folk: "folk", spot: "recipe", anywhere: "soon" }) === "folk",
      "その場で済む手順と、住人の「話す」・遊び場の順が違う");
    ok("isle", Object.values(m.CHAPTER_STEPS).flat().every((step) => !m.settles4({ step }) || ["memory", "reward"].includes(m.kindOf(step))), "続く手順（品をそろえる・待つ・着せ替え）まで、住人の「話す」より先に出る");
    /* 前の絞り（isleActFits・onlyPlace・spotFits）が戻っていない */
    const nowSrc = stripComments(readFileSync(join(GAME, "v4/story/now.ts"), "utf8"));
    ok("isle", !("isleActFits" in m) && !/export function (onlyPlace|spotFits)\b/.test(nowSrc), "物語の手順で島のボタンを絞る判断（isleActFits・onlyPlace・spotFits）が戻っている");
    const isle = stripComments(text["Isle4.tsx"]);
    const spotFn = isle.slice(isle.indexOf("const spotAction = "), isle.indexOf("const askedId"));
    ok("isle", spotFn.length > 0 && !/\b(story|only|bandStep|COOKING)\b/.test(spotFn), "島の画面の遊び場の決めるボタンが、物語の手順を見て消える");
    const act = isle.slice(isle.indexOf("const action: Action | null = useMemo("), isle.indexOf("const shownAction ="));
    ok("isle", act.includes("return isleOrder<Action>({") && act.includes('folk: folkNear && mode === "near" && !(focus && keeperOf(folkNear.icon)?.yields) ? {') && act.includes("spot: focus ? spotAction(focus) : null,") && act.includes("askedIsSpot: !!askedId && (askedId === focus || (askedId.startsWith(\"plot:\") && !!focus?.startsWith(\"plot:\"))),") && !/\bstory\b/.test(act),
      "島の画面の決めるボタンが `isleOrder` を通らない・住人の「話す」か遊び場を物語の手順で消す");
    ok("isle", /\n\s*focus,\n\s*board: sheet/.test(isle), "物語の層に渡す「遊び場の前」を、物語の手順で消している");
    const layer = stripComments(text["Layer4.tsx"]);
    ok("isle", !/warm|ISLE_WORDS\.warm|WARM_LINE/.test(layer), "物語と別に「近くの食材」を帯・印に出す形が、層に戻っている");
    /* 歩かせないのは会話の板と思い出の場面だけ（押す・3択・待つ・品をそろえる・レシピの板のあいだは歩ける。#384） */
    ok("isle", layer.includes('\n  step: "step",\n  follow: "step",\n') && layer.includes("useLayer4(shown ? LAYER_OF[shown.kind] : null);"),
      "物語の会話・思い出の場面のほかの板（待つ・3択…）のあいだも歩かせない");
    /* 島の「話す」は、ひとことを持つ人だけ（物語の先生は物語の層の「（名前）と話す」から話す。受入の巡回 npc-folk 2026-12-16） */
    ok(
      "isle",
      isle.includes('folkSeen(near && up.current.mode === "near" && hasWords(near.icon) ? near : null)') && isle.includes("return !k || k.lines.some(sayable);"),
      "ひとことを持たない物語の先生にも、島の「話す」を出す（押しても会話が出ない）",
    );
    /* 住人が話せる近さから出ても「話す」を少し残す（押そうとした指の下で消えていた） */
    ok(
      "isle",
      isle.includes("else folkLeave.current = window.setTimeout(() => setFolkNear(null), FOLK_HOLD_MS);") && /const FOLK_HOLD_MS = [1-9]\d{2,};/.test(isle),
      "住人が話せる近さから出た瞬間に「話す」を消す（押そうとした指の下で消える）",
    );
  }

  /* 13. asks: 物語の手順が求める島の操作（揺する・拾う・行動の場所の施設）は、近くの住人の「話す」より先（第3話「オリーブを揺する」） */
  {
    const A = (story, act) => m.storyAsks(story, act, { district: null, points: [] }, (p) => p);
    const folk = { kind: "folk" };
    const pick = { kind: "gather", point: "pick" };
    const shake = { kind: "gather", point: "shake" };
    const kitchen = { kind: "spot", id: "kitchen" };
    const store = { kind: "spot", id: "store" };
    const busstop = { kind: "spot", id: "busstop" };
    const pasta = storyAt("c3", "k77:cook");
    ok("asks", A(pasta, shake) && A(pasta, pick) && A(pasta, kitchen), "第3話「コンロで料理を作る」で、採集ポイント・宿の台所を物語の求める操作に数えない（そばの住人の「話す」に負ける）");
    ok("asks", A(storyAt("c4", "k77:n:cook:40", { progress: { n: 3, need: 40 } }), shake), "料理40回のあいだ、採集ポイントを物語の求める操作に数えない");
    /* 売店などほかの施設を出さないのは `isleActFits` の役目（12. isle）。ここは住人を数えないことだけ見る */
    ok("asks", !A(pasta, folk), "第3話のパスタのあいだ、住人を物語の求める操作に数える");
    ok("asks", A(storyAt("c1", "k77:shake"), shake) && !A(storyAt("c1", "k77:shake"), pick) && A(storyAt("c1", "k77:pick"), pick), "第1話の「拾う」「揺する」で、その種類の採集ポイントだけを求める操作にしていない");
    const dispatch = storyAt("c2", "k77:dispatch");
    ok("asks", A(dispatch, busstop) && !A(dispatch, kitchen) && !A(dispatch, shake), "「乗り場から、はじめての旅に出る」で、乗り場だけを求める操作にしていない（そばの住人の「話す」が「旅に出る」をふさぐ）");
    ok("asks", A(storyAt("c4", "k77:buyRecipe"), { kind: "spot", id: "recipe" }) && !A(storyAt("c4", "k77:buyRecipe"), store), "「レシピを買う」で、レシピ屋だけを求める操作にしていない");
    /* 物語の手順が求めていない場面では、住人の「話す」を先に出す（チュートリアル中も住人と話せる。#384） */
    ok("asks", !A(storyAt("c2", "talk:takashi.c2"), busstop) && !A(storyAt("c1", "memory:c1"), shake) && !A(null, shake) && !A(storyAt("c6", "go:diner-back"), kitchen),
      "話す・思い出・歩く手順・帯の無い人でも、島の操作を物語の求める操作に数える（住人の「話す」が出ない）");
    const isle = stripComments(text["Isle4.tsx"]);
    const act = isle.slice(isle.indexOf("const action: Action | null = useMemo("), isle.indexOf("const shownAction ="));
    ok("asks", m.isleOrder({ here: null, asked: "asked", askedIsSpot: false, folk: "folk", spot: null, anywhere: null }) === "asked" && m.isleOrder({ here: null, asked: "spot", askedIsSpot: true, folk: "folk", spot: "spot", anywhere: null }) === "spot" && act.includes("asked: askedId ? spotAction(askedId) : null,"),
      "物語の手順が求める島の操作より先に、近くの住人の「話す」を出す");
    const asked = isle.slice(isle.indexOf("const askedId: string | null = "), isle.indexOf("const action: Action | null = useMemo("));
    ok("asks", asked.includes("storyAsks(story, act, here4,") && asked.includes("if (focus) take(focus, 0);") && /for \(const sp of \[\.\.\.geo\.spots, \.\.\.spots\]\)[\s\S]*take\(sp\.id, q\(/.test(asked),
      "求める遊び場を、描き手の向き（住人のほうを向くと遊び場の向きが消える）だけから引いている");
  }

  /* 14. partner: 物語の相手と話す手順は、相手が物語の先生（島の「話す」を出さない人）でも、近くの住人より先に出す（続きからの通し 2026-12-16） */
  {
    const isle = stripComments(text["Isle4.tsx"]);
    const layer = stripComments(text["Layer4.tsx"]);
    const act = isle.slice(isle.indexOf("const action: Action | null = useMemo("), isle.indexOf("const shownAction ="));
    ok("partner", m.isleOrder({ here: "here", asked: "asked", askedIsSpot: false, folk: "folk", spot: null, anywhere: "here" }) === "here" && act.includes("here: claimed?.here ? claim : null,"),
      "物語の相手と話す（借りたボタンの here）を、住人の「話す」・島の操作より先に出していない");
    ok("partner", layer.includes('const here = w.kind === "talk" || (w.kind === "step" && kindOf(w.st.step) === "tap");') && layer.includes("here: actHere"),
      "物語の相手と話す・行き先で押すを、その場でしかできない手順（here）として借りていない");
    /* 着いた（足あとを消した）あいだは、`ARRIVE` から少し出ても相手と話せる（足あとも「話す」も無い所を作らない） */
    const atAim = layer.indexOf("const atAim = ");
    const want0 = layer.indexOf("const want0 = ");
    ok("partner", atAim >= 0 && want0 > atAim && layer.includes("wantOf(storyLed, hereTalk)") && /const hereTalk: Here = \(atAim \|\| \(led\.at\.kind === "npc" && besideCook\(here\.focus, dist\)\)\) && aimAt \? \{ \.\.\.here, near: \(at\) => here\.near\(at\) \|\|/.test(layer),
      "話す相手のそばに着いて足あとを消したあと、少し離れると「（名前）と話す」も足あとも出ない");
    /* コンロの前で、帯の相手がすぐそばなら、その相手と話すのを先に出す。離れているとき・ほかの遊び場の前では、いまの遊びのまま */
    ok("partner", m.besideCook("cook:1", 90) && m.besideCook("kitchen", 90) && !m.besideCook("cook:1", 200) && !m.besideCook("cook:1", null) && !m.besideCook("busstop", 10) && !m.besideCook(null, 10),
      "コンロの前で、すぐそばの帯の相手と話せない（または、離れた相手・ほかの遊び場でも料理より先に出す）");
    /* 受け取るだけで言うことの無い手順は、板をはさまず、押したその場で受け取る（続きで出たときも） */
    ok("partner", layer.includes("if (plainReward(w.st)) return void step(w.st);") && layer.includes("if (next && plainReward(next)) {") && /return s\?\.kind === "reward" && !s\.lead;/.test(layer),
      "受け取るだけの手順で、中身の無い板に同じ字のボタンをもう1つ出す");
    /* 物語の先生は島の「話す」を出さない（押しても会話が出ない）が、物語の層の「（名前）と話す」は先生にも出る（`wantOf` は先生を外さない） */
    const takashi = m.standOf("takashi");
    const w = m.wantOf(storyAt("c2", "talk:takashi.c2"), { near: (at) => at[0] === takashi[0] && at[1] === takashi[1], focus: "busstop", pos: takashi, district: null, points: [] });
    ok("partner", w?.kind === "talk" && w.who === "takashi", "物語の先生（タカシおじさん）と話す手順で、乗り場の前でも「タカシおじさんと話す」を借りない");
  }

  return bad;
}

function show(bad) {
  for (const leg of LEGS) {
    if (!bad[leg].length) console.log(`ok  ${leg}`);
    else for (const w of bad[leg]) console.log(`✕  ${leg}: ${w}`);
  }
}

/** 写しの字だけのもの */
const textOf = (ctl) => Object.fromEntries(Object.keys(TEXT).map((k) => [k, variant(ctl && ctl[2] === k ? ctl : null, k)]));

const BREAK = process.env.BREAK || "";
if (BREAK) {
  const ctl = CONTROLS.find((c) => c[0] === BREAK);
  if (!ctl) {
    console.log(`BREAK=${BREAK} は無い（${CONTROLS.map((c) => c[0]).join(" / ")}）`);
    process.exit(2);
  }
  const bad = check(await build(ctl), textOf(ctl));
  show(bad);
  const failed = LEGS.filter((l) => bad[l].length);
  console.log(`BREAK=${BREAK}: 落ちた足 ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`);
  process.exit(failed.length ? 1 : 0);
}

let fails = 0;
const clean = check(await build(null), textOf(null));
show(clean);
if (LEGS.some((l) => clean[l].length)) fails++;

for (const ctl of CONTROLS) {
  const bad = check(await build(ctl), textOf(ctl));
  const failed = LEGS.filter((l) => bad[l].length);
  const only = failed.length === 1 && failed[0] === ctl[1];
  console.log(`[対照] BREAK=${ctl[0]} → ${only ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${failed.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  if (!only) fails++;
}
const covered = LEGS.filter((l) => CONTROLS.some((c) => c[1] === l));
if (covered.length !== LEGS.length) {
  console.log(`対照の無い足: ${LEGS.filter((l) => !covered.includes(l)).join("・")}`);
  fails++;
}

if (fails) {
  console.log("落ちた");
  process.exit(1);
}
console.log(`足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本。島の上の物語の層は、帯・印・借りるボタンを仕様どおりに決め、画面を開く手順を層から送らず、板を開いているあいだは決めるボタンを隠す`);
