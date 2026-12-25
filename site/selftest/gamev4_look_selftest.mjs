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
 *  1. corner  HUD の四隅（オーナー 2026-12-16 #384）。右上はメニューのボタン（持ち物・デイリー依頼のボタンを置かない）と、
 *             そのすぐ下の「見わたす」（`.gi-zoom`。絵は望遠鏡で双眼鏡でない。8d156adf で外したのを戻した。オーナー 2026-12-16
 *             「見渡すはメニューの下」・記録 #386）。左上は帯の下の段に「島をながめる」とその右のスタミナ（丸と縦のまん中を
 *             そろえ、背 48 以上、右上のメニューの列にかからない）。
 *             置き場の数は `hud4.ts` を組み立てて当てる。仕様の表（VU-13）の左上・右上の行に書いてある
 *  2. plots   Ver.4 の島には、建った名所と、いま建てている4軒だけを描く。描き手（`scene.ts`）は `v4` を渡されたら
 *             置かれていない予定地を何も描かず（工事まえの置き物も区画も無い）、その足元を歩ける所に戻す。
 *             島の画面は置く予定地を「建った・口が建設中と返す区画」に絞る
 *  3. gain    島民レベル・習熟度の祝いは、会話・全画面のあいだ待たせる（`ui/notice.tsx` が `ui/layer4.ts` の `gain` を読む）。HUD も
 *             同じ表の `hud` で消す
 *  4. folk    住人は、主人公と島に立つ NPC から空けた所だけを行き先に選び、家も降り立つ点から空ける
 *  5. far     全景（引き。枠の `data-view` が near でない）では HUD（右上のメニューのボタン）を出さず、右上の角は枠の
 *             「ほかの島」（`.gi-atlas`。/island へ）にする（G-129・記録 #362）。前は HUD を全景でも描き、道具の層（z 7）の
 *             メニューのボタンが枠の「ほかの島」（z 4）の上に重なって覆っていた（オーナー 2026-12-18）
 *  6. guest   ログインしていない人がメニューを開くと、頭の下にログインの入口が1つ出る（島のほかのログインと同じ字・流れ・
 *             押す前の一言 `SignInNote`。オーナー 2026-12-18「メニューを開くとログインが表示されてたら嬉しい」）
 *  7. order   決めるボタン（`.u4-btn`）の大きさを替える決まりは、名を2つ重ねて書く（CSS の届く順で見た目が替わらない）
 *
 * どの足にも、守りを1本外すと狙った足だけが赤くなる対照（`BREAK=`）がある（`docs/island-standards.md` §15）。
 * 読むのは字だけ（組み立てない）。型は `npx tsc --noEmit` が見る。
 */

import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const FILES = {
  isle: join(SITE, "components", "game", "v4", "Isle4.tsx"),
  shape: join(SITE, "components", "game", "v4", "shape4.ts"),
  hud: join(SITE, "components", "game", "v4", "hud4.ts"),
  css: join(SITE, "components", "game", "v4", "isle4.css"),
  notice: join(SITE, "components", "game", "v4", "ui", "notice.tsx"),
  scene: join(SITE, "components", "game", "scene.ts"),
  frame: join(SITE, "app", "css", "gameisle.css"),
  live: join(SITE, "components", "game", "GameLive.tsx"),
  menu: join(SITE, "components", "game", "v4", "Menu4.tsx"),
  screens: join(SITE, "components", "game", "v4", "screens", "screens4.css"),
  go: join(SITE, "components", "game", "v4", "ui", "SignInGo4.tsx"),
  wear: join(SITE, "components", "wardrobe", "WearPanel.tsx"),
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
  ["nozoom", "corner", "isle", "      {zoomBtn.node}\n", ""],
  ["zoomleft", "corner", "css", "  left: auto;\n  right: env(safe-area-inset-right);\n  top: calc(var(--h4-zoom-top)", "  left: env(safe-area-inset-left);\n  right: auto;\n  top: calc(var(--h4-zoom-top)"],
  ["zoomlow", "corner", "hud", "zoom: { top: 92, width: 72 },", "zoom: { top: 158, width: 72 },"],
  ["binocular", "corner", "isle", 'const LOOK_ART4 = "/game/ui/menu4/look.webp";', 'const LOOK_ART4 = "/game/ui/binoculars.webp";'],
  ["knob", "corner", "css", 'background: url("/game/ui/menu4/look-128.webp") center / 34px 34px no-repeat,', "background:"],
  ["bagbtn", "corner", "hud", 'export const HUD4_BUTTONS = ["menu"] as const;', 'export const HUD4_BUTTONS = ["menu", "bag", "daily"] as const;'],
  ["stlow", "corner", "hud", "HUD4.look.top + HUD4.look.center - HUD4.stamina.height / 2;", "HUD4.look.top + 200;"],
  ["stwide", "corner", "hud", "stamina: { gap: 6, width: 176, height: 48 },", "stamina: { gap: 6, width: 260, height: 48 },"],
  ["kit", "plots", "scene", "const bare = !here && bareYet;", "const bare = false;"],
  ["foot", "plots", "scene", "if (freeFoot(id, bare)) gridDirty = true;", ""],
  ["three", "plots", "shape", "|| building.includes(p.id)]))", "|| isPlaced(isle, p.id)]))"],
  /* 4軒いっしょに建てているのに、島には1軒しか出さない（直す前の形。決定の記録 0126） */
  ["one", "plots", "shape", 'isPlaced(isle, p.id)).map((p) => p.id);', 'isPlaced(isle, p.id)).slice(0, 1).map((p) => p.id);'],
  ["gain", "gain", "notice", "const quiet = !may.gain;", "const quiet = false;"],
  ["gainwalk", "gain", "notice", '<Modal4 kind="gain" but={{ walk: false }} />', '<Modal4 kind="gain" />'],
  ["nohud", "gain", "isle", "hidden={!may.hud}", "hidden={false}"],
  ["walk", "folk", "scene", "const ok = (free || roomy(nx, ny, me.x, me.y)) && ", "const ok = true && "],
  ["leave", "folk", "scene", "if (f === folkNear && !f.keeper && !talkF && folkStay > 0) {", "if (false) {"],
  ["home", "folk", "scene", "if (roomy(x, y, def.spawn.x, def.spawn.y)) return { x, y };", "return { x, y };"],
  ["farhud", "far", "css", '.gi-frame[data-v4]:not([data-view="near"]) .h4 {', '.gi-frame[data-v4][data-talk] .h4 {'],
  ["noatlas", "far", "live", '<Link className="gi-atlas" href="/island"', '<Link className="gi-map" href="/island"'],
  ["atlasnear", "far", "frame", '.gi-frame[data-view="near"] :is(.gi-doors, .gi-walk, .gi-atlas),', '.gi-frame :is(.gi-doors, .gi-walk, .gi-atlas),'],
  ["noguest", "guest", "isle", "        signedOut={signedOut}\n", ""],
  ["guestload", "guest", "isle", "const signedOut = guestMock || (!mock && auth.user === null);", "const signedOut = guestMock || !auth.user;"],
  ["order", "order", "screens", ".u4-btn.dl5-go {", ".dl5-go {"],
  ["nonote", "guest", "go", "      <SignInNote />\n", ""],
  ["nosheetgo", "guest", "isle", "                <SignInGo4 />\n", ""],
  ["noweargo", "guest", "wear", "      <SignInGo4 />\n", ""],

];
const LEGS = ["corner", "plots", "gain", "folk", "far", "guest", "order"];

const V4 = join(SITE, "components", "game", "v4");
const under = (ext) => readdirSync(V4, { recursive: true }).filter((f) => String(f).endsWith(ext)).map((f) => join(V4, String(f)));
/** 決めるボタン（`.u4-btn`）といっしょに付ける名（画面の部品の全部） */
const WITH_BTN = [...new Set(under(".tsx").flatMap((f) => [...readFileSync(f, "utf8").matchAll(/u4-btn([\w\- ]*)["`]/g)].flatMap((m) => m[1].split(" ").filter((c) => c && c !== "is-sub"))))];
/** ほかの CSS（`screens4.css` は対照で書き換えるので `src` から読む） */
const CSS = under(".css").filter((f) => f !== FILES.screens).map((f) => readFileSync(f, "utf8")).join("\n");

/** 画面の幅（縦持ちのスマホ。VU-1） */
const PHONE_W = 390;
let tmpN = 0;
const TMP = mkdtempSync(join(tmpdir(), "look4-"));
/**
 * 置き場の表（`hud4.ts`。import の無い TS）を組み立てて読む（写しは字を置き換えた別のファイルにして読む）。
 * @param {string} text 字
 * @return {Promise<object>} 表
 */
async function hudOf(text) {
  const f = join(TMP, `hud4-${tmpN++}.ts`);
  writeFileSync(f, text);
  return import(pathToFileURL(f).href);
}

function check(src, hud) {
  const out = {};
  const isle = bare(src.isle);
  const scene = bare(src.scene);

  out.corner = (() => {
    /* 右上はメニューだけ（#384「持ち物・デイリー依頼のボタンは不要」） */
    if (JSON.stringify(hud.HUD4_BUTTONS) !== JSON.stringify(["menu"])) return `右上のボタンが ${JSON.stringify(hud.HUD4_BUTTONS)}（メニューだけのはず）`;
    /* スタミナは島をながめるの右・丸と同じ高さ・押せる大きさ・右上の列にかからない */
    const H = hud.HUD4;
    const stL = hud.staminaLeft4();
    const stT = hud.staminaTop4();
    if (stL < H.look.width) return `スタミナが島をながめるに重なる（左 ${stL} < ${H.look.width}）`;
    if (stT + H.stamina.height / 2 !== H.look.top + H.look.center) return `スタミナが島をながめるの丸と同じ高さでない（まん中 ${stT + H.stamina.height / 2}・丸 ${H.look.top + H.look.center}）`;
    if (H.stamina.height < 48) return `スタミナの背 ${H.stamina.height}（押せる大きさ 48 以上のはず）`;
    if (stL + H.stamina.width > PHONE_W - H.band.right) return `スタミナが右上のメニューの列にかかる（右 ${stL + H.stamina.width} > ${PHONE_W - H.band.right}）`;
    /* 見わたすは右上のメニューのすぐ下（右の列。オーナー 2026-12-16「見渡すはメニューの下」）。望遠鏡の絵 */
    if (H.zoom?.top !== H.buttons.top + H.buttons.step) return `見わたすの置き場（上 ${H.zoom?.top}）がメニューのすぐ下（${H.buttons.top + H.buttons.step}）でない`;
    if (H.zoom.width / 2 !== H.buttons.right + H.buttons.size / 2) return `見わたすの列のまん中（右から ${H.zoom.width / 2}）がメニューの丸のまん中（${H.buttons.right + H.buttons.size / 2}）とそろわない`;
    if (!/\.gi-frame\[data-v4\] \.gi-zoom \{\s*left: auto;\s*right: env\(safe-area-inset-right\);/.test(bare(src.css))) return "isle4.css が見わたすを右の列に置かない";
    if (!isle.includes("{zoomBtn.node}") || !isle.includes('className="gi-zoom"') || !isle.includes("scene.current?.setZoom(next);")) return "島の画面が「見わたす」（.gi-zoom）を描かない";
    if (!src.isle.includes('const LOOK_ART4 = "/game/ui/menu4/look.webp";') || !isle.includes("src={LOOK_ART4}") || isle.includes("LookAroundArt")) return "見わたすの絵が望遠鏡（menu4/look.webp）でない（双眼鏡は鳥見の名残に見えた）";
    if (!existsSync(join(SITE, "public", "game", "ui", "menu4", "look.webp"))) return "望遠鏡の絵（menu4/look.webp）が無い";
    if (!bare(src.css).includes("top: calc(var(--h4-zoom-top) + env(safe-area-inset-top));")) return "isle4.css が見わたすを置き場の表の位置に置かない";
    if (!/\.gi-frame\[data-v4\] \.gi-stick\[data-look\] \.gi-knob \{\s*background: url\("\/game\/ui\/menu4\/look-128\.webp"\)/.test(bare(src.css))) return "見わたしのあいだのジョイスティックのつまみが、望遠鏡の絵でない（いまの版の双眼鏡のまま）";
    const left = src.spec.split("\n").find((l) => l.startsWith("| 左上 |")) ?? "";
    const right = src.spec.split("\n").find((l) => l.startsWith("| 右上 |")) ?? "";
    if (!left.includes("島をながめる") || !left.includes("スタミナ") || left.includes("見わたす")) return "仕様 VU-13 の表の左上の行が、島をながめる・スタミナだけになっていない（見わたすは右上）";
    if (!right.includes("メニューのボタンと、その下に「見わたす」")) return "仕様 VU-13 の表の右上の行に、メニューのボタンとその下の見わたすが無い";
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
    if (!isle.includes("shape4(isleNow, landed ? veils : undefined)") || !src.shape.includes("plotOrder().filter((p) => at(p.id) === \"site\" && isPlaced(isle, p.id)).map((p) => p.id);")) return "島の画面が、いま同時に建てている名所（K-85 の軒数）を、見た日の順に全部出さない";
    if (!isle.includes("placed: shape.placed,") || !src.shape.includes("placed: Object.fromEntries(PLOTS.map((p) => [p.id, at(p.id) !== \"site\" || building.includes(p.id)]))")) return "島の画面が、建ったものと建てている名所のほかの予定地も置く";
    return true;
  })();

  out.gain = (() => {
    const n = bare(src.notice);
    if (!n.includes("const { may, board: front } = useStage4();")) return "知らせの部品が、前に出ている層を読んでいない";
    if (!n.includes("const quiet = !may.gain;") || !n.includes("const gain = quiet ? undefined : gains[0];")) return "待たせているあいだも祝いを出す";
    if (!n.includes('<Modal4 kind="gain" but={{ walk: false }} />')) return "増えたもののカードを読んでいるあいだも、後ろで歩き続ける";
    if (!isle.includes("hidden={!may.hud}")) return "島の画面が、会話・全画面のあいだも HUD を出す";
    return true;
  })();

  out.folk = (() => {
    if (!scene.includes("const FOLK_GAP_ME = AVATAR_H * 2;") || !scene.includes("const FOLK_GAP_KEEPER = AVATAR_H * 1.5;")) return "住人が空ける距離が決まっていない";
    const step = body(scene, "function stepFolk(");
    if (!step) return "stepFolk が見つからない";
    if (!step.includes("const ok = (free || roomy(nx, ny, me.x, me.y)) && (!talkF || footDist(nx, ny, talkF.x, talkF.y) >= TALK_ROOM);")) return "住人が主人公・NPC の近くを行き先に選ぶ";
    if (!step.includes("const free = f.keeper || f === folkNear;")) return "話そうとして近づいた住人まで離れていく";
    if (!step.includes("if (f === folkNear && !f.keeper && !talkF && folkStay > 0) {")) return "話しかけられる近さの住人が、足を止めずに歩いて離れる（押そうとした「話す」が消える）";
    if (!scene.includes("if (roomy(x, y, def.spawn.x, def.spawn.y)) return { x, y };")) return "住人の家を、降り立つ点のすぐ近くに取る";
    if (!scene.includes("keeperAt.push([x, y]);")) return "NPC の立ち位置を住人が空ける相手にしていない";
    return true;
  })();
  out.far = (() => {
    const css = bare(src.css);
    const frame = bare(src.frame);
    /* 全景では HUD を消す（出し入れは枠の段の data-view だけ。gameisle.css 1.7 と同じ） */
    const rule = css.match(/\.gi-frame\[data-v4\]:not\(\[data-view="near"\]\) \.h4 \{([^}]*)\}/);
    if (!rule || !/visibility: hidden;/.test(rule[1]) || !/opacity: 0;/.test(rule[1])) return "全景（data-view が near でない）でも HUD のメニューのボタンを出す（右上の「ほかの島」を覆う）";
    /* HUD のメニューのボタンは右上の角（「ほかの島」と同じ角）にある。だから全景で消す要がある */
    if (!/\.h4-btn \{[^}]*right: calc\(var\(--h4-btn-right\)/.test(bare(readFileSync(join(SITE, "components", "game", "v4", "screens", "screens4.css"), "utf8")))) return "HUD のメニューのボタンが右上の列に無い（この足の前提が変わった）";
    /* 枠の「ほかの島」は右上の角にあり、近景でだけ隠す（全景で隠すルールが無い） */
    if (!/<Link className="gi-atlas" href="\/island"/.test(bare(src.live))) return "枠が「ほかの島」（/island へのリンク）を描かない";
    if (!/\.gi-atlas \{\s*right: env\(safe-area-inset-right\);\s*top: 0;/.test(frame)) return "「ほかの島」が右上の角に無い";
    if (!frame.includes('.gi-frame[data-view="near"] :is(.gi-doors, .gi-walk, .gi-atlas),')) return "「ほかの島」を近景でだけ隠すルールが無い（全景でも隠れる）";
    if (/:not\(\[data-view="near"\]\)[^{]*\.gi-atlas/.test(frame) || css.includes(".gi-atlas")) return "全景で「ほかの島」を隠すルールがある";
    return true;
  })();

  out.guest = (() => {
    const menu = bare(src.menu);
    if (!isle.includes("const signedOut = guestMock || (!mock && auth.user === null);")) return "島の画面が、ログインの読み込み中（undefined）までログインしていない人として扱う（入口が一瞬出る）";
    if (!isle.includes("signedOut={signedOut}")) return "島の画面が、ログインしていない人をメニューに渡さない";
    if (!menu.includes("{signedOut ? <MenuSignIn4 here /> : null}")) return "メニューが、ログインしていない人にログインの入口を出さない";
    const box = menu.slice(menu.indexOf("function MenuSignIn4("));
    if (!box.includes("<SignInGo4 onIn={onIn} />")) return "メニューが、ログインの1押し（SignInGo4）を出さない";
    const ask = isle.slice(isle.indexOf('sheet.kind === "signin" && ('));
    if (!ask.slice(0, 1600).includes("<SignInGo4 />")) return "遊びの場所を押した1枚が、その場でログインできない（決定の記録 0128）";
    if (!bare(src.wear).includes("<SignInGo4 />")) return "着せ替えが、ログインしていない人にログインの1押しを出さない";
    const go = bare(src.go);
    if (!go.includes("<SignInNote />")) return "ログインの1押しが、押す前の一言（SignInNote）を出さない（島のほかのログインと揃わない）";
    if (!go.includes("onClick={() => void signIn()}") || !go.includes('"YouTubeでログイン"')) return "メニューのログインが、島のほかのログインと同じ字・流れでない";
    if (!go.includes("void readySignIn()")) return "メニューのログインが、ログインの一式を先に取っておかない（iPhone がポップアップを塞ぐ）";
    return true;
  })();
  out.order = (() => {
    if (WITH_BTN.length < 3) return "決めるボタンに付ける名が読めない";
    const text = `${CSS}\n${src.screens}`;
    /* 強さが同じ（名1つ）だと、CSS の届く順で勝ち負けが替わる。物語が先に開いた人だけ、デイリーの「行き方」が大きくなり、依頼の字が3行に割れた（2026-12-23） */
    for (const c of WITH_BTN) if (new RegExp(`^\\s*\\.${c}\\s*\\{`, "m").test(text)) return `「.${c}」が決めるボタンの大きさを名1つで上書きしている（\`.u4-btn.${c}\` と書く）`;
    return true;
  })();
  return out;
}

async function run(src) {
  const r = check(src, await hudOf(src.hud));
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
  const bad = await run({ ...SRC, [file]: SRC[file].replace(from, to) });
  for (const [l, why] of bad) console.log(`✕  ${l}: ${why}`);
  process.exit(bad.length ? 1 : 0);
}

const failed = await run(SRC);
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
  const bad = (await run({ ...SRC, [file]: SRC[file].replace(from, to) })).map(([l]) => l);
  const hit = bad.length === 1 && bad[0] === leg;
  if (!hit) ctlBad++;
  console.log(`[対照] BREAK=${name} → ${hit ? `○ ${leg} だけが落ちる` : `✕ 落ちた足: ${bad.join("・") || "なし"}（狙いは ${leg}）`}`);
}
if (failed.length || ctlBad) {
  console.log("落ちた");
  process.exit(1);
}
console.log(`足 ${LEGS.length} 本・対照 ${BREAKS.length} 本。右上はメニューだけ、左上は帯・島をながめるとスタミナ・望遠鏡の見わたす、予定地は建った名所と建てている4軒、祝いは会話・全画面のあと、住人は主人公と NPC から空ける、全景は右上に「ほかの島」でメニューは出さない、ログインしていない人のメニューにログインの入口`);
