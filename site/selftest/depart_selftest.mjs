/**
 * **旅に発つ短い場面と、旅の荷物**（`site/components/game/v4/depart/`・`screens/place/Station4.tsx`。決定の記録 0122・VU-93）の確かめ。
 *
 *     node site/selftest/depart_selftest.mjs
 *
 * ## 何を見ているか（足は7本）
 *
 *  1. time    場面は 1〜3 秒。動きの長さが `scene.ts` と `depart.css` でそろい、場面が終わる前に街に着いている
 *  2. motion  動き（@keyframes）が `transform` と `opacity` だけで出来ている
 *  3. art     乗り物・街・道の絵が置き場に在り、徒歩のほかの乗り物は全部、窓と車輪の寸法を持つ
 *  4. once    自分が二重に出ない・二度見せない: 答えを映すのは場面を見終えてから。島へは直接溶かし、白い画を挟まない。荷物の板を閉じるまで物語を進めない。
 *             物語が進んだ受け取りでは、荷物の中の写真を出さない
 *  5. words   画面に出る字（口の返す文も）が、「旅に出ている」「旅から帰る」を待つ意味で使っていない（配信の思い出の文は
 *             その日の出来事なので見ない）
 *  6. photo   どの街にも、荷物に入れる写真がある。物語より先に、まだ見ていない思い出を出さない
 *  7. seat    本人の顔は窓の枠の内だけに見え（屋根と車体の上にはみ出さない）、止まっている絵のタイヤの下の雪は切る
 *
 * 足ごとに、わざと壊した写しを通して落ちることも見る（下の `CONTROLS`）
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire, register } from "node:module";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
const V4 = join(SITE, "components", "game", "v4");
const ts = createRequire(join(SITE, "package.json"))("typescript");

/* 本体の TS を Node の型の取り除きでそのまま読む（`story_moments_selftest.mjs` と同じ手） */
register(
  "data:text/javascript," +
    encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  return r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r;
}`),
);
const load = (...p) => import(pathToFileURL(join(...p)).href);
const scene = await load(V4, "depart", "scene.ts");
const { artOf, LEGS } = await load(V4, "arrive", "legs.ts");
const { rideArt4 } = await load(V4, "screens", "place", "look4.ts");
const { placeArt4 } = await load(V4, "screens", "table4.ts");
const pack = await load(V4, "story", "momentPack.ts");
const { movedOf } = await load(V4, "story", "moments.ts");
const { K } = await load(ROOT, "functions", "src", "game", "v4", "k.gen.ts").then((m) => ({ K: m.K4 ?? m.K ?? m.default }));

const read = (...p) => readFileSync(join(V4, ...p), "utf8");
const SRC = {
  css: read("depart", "depart.css"),
  use: read("depart", "useDepart.tsx"),
  view: read("depart", "Depart4.tsx"),
  station: read("screens", "place", "Station4.tsx"),
  isle: read("Isle4.tsx"),
  extra: "",
};
const SCENE = { GO_MS: scene.GO_MS, STILL_MS: scene.STILL_MS, OUT_MS: scene.OUT_MS };

/* ======================================================= 読む道具 */

const plain = (css) => css.split("/*").map((p, i) => (i ? p.slice(p.indexOf("*/") + 2) : p)).join("");
/** @keyframes の名前 → 中身 */
function frames(css0) {
  const css = plain(css0);
  const out = new Map();
  for (let i = css.indexOf("@keyframes"); i >= 0; i = css.indexOf("@keyframes", i + 1)) {
    const a = css.indexOf("{", i);
    let j = a + 1;
    for (let d = 1; d; j++) d += css[j] === "{" ? 1 : css[j] === "}" ? -1 : 0;
    out.set(css.slice(i + 10, a).trim(), css.slice(a + 1, j - 1));
  }
  return out;
}
/** `.x` の決まりの `animation:` の値（最初の1つ） */
const animOf = (css, sel) => {
  for (const rule of plain(css).split("}")) {
    const [s, body = ""] = rule.split("{").slice(-2);
    if (s.trim() !== sel) continue;
    const a = body.split(";").map((d) => d.trim()).find((d) => d.startsWith("animation:"));
    if (a) return a.slice(10).trim();
  }
  return "";
};
const ms = (css, v) => {
  const m = v.startsWith("var(") ? plain(css).split(`${v.slice(4, -1)}:`)[1]?.split(";")[0].trim() : v;
  return Math.round(parseFloat(m) * 1000);
};

/** 画面に出る字（文字列・ひな形・JSX の字。コメントは入らない） */
function wordsOf(name, text) {
  const out = [];
  const f = ts.createSourceFile(name, text, ts.ScriptTarget.ES2022, true, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const walk = (n) => {
    if (ts.isStringLiteralLike(n) || ts.isJsxText(n) || n.kind === ts.SyntaxKind.TemplateHead || n.kind === ts.SyntaxKind.TemplateMiddle || n.kind === ts.SyntaxKind.TemplateTail) out.push(n.text);
    ts.forEachChild(n, walk);
  };
  walk(f);
  return out;
}
const tree = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? tree(join(dir, d.name)) : /\.tsx?$/.test(d.name) ? [join(dir, d.name)] : []));
/** 配信のその日の出来事を書く字（待つ表示ではない） */
const DIARY = new Set(["moments.data.ts", "script.ts"]);
const BANNED = [/旅に出てい/, /旅の途中/, /旅の帰/, /旅から(帰|かえ)/, /帰(って|った|ってき)[^。「」]{0,3}旅/, /旅が(帰|かえ)/, /旅に出(す|し|せ)/, /旅を(出|受け取)/, /から帰ってき(た|ました)/, /いますぐ帰/];
const WORDS = [...tree(V4), ...tree(join(SITE, "app", "play")), ...tree(join(ROOT, "functions", "src", "game", "v4"))].map((p) => ({
  name: relative(ROOT, p),
  /* 台本は台詞と手順の字だけを見る（思い出の場面はその日の出来事） */
  diary: DIARY.has(p.split("/").pop()),
  text: readFileSync(p, "utf8"),
}));

/* ======================================================= 足 */

const LEGS_OF = {
  time(s) {
    const bad = [];
    if (s.scene.GO_MS < 1000 || s.scene.GO_MS + s.scene.OUT_MS > 3000) bad.push(`場面が 1〜3 秒でない（${s.scene.GO_MS} + ${s.scene.OUT_MS}）`);
    if (s.scene.STILL_MS < 1000 || s.scene.STILL_MS > s.scene.GO_MS) bad.push("静かな1枚が短すぎるか長すぎる");
    const run = ms(s.css, "var(--run)") + ms(s.css, "var(--wait)");
    if (run > s.scene.GO_MS - 200) bad.push(`街に着く前に終わる（${run}）`);
    for (const [sel, name, want] of [['.dp[data-out="2"]', "dp-gone", s.scene.OUT_MS]]) {
      const a = animOf(s.css, sel).split(" ");
      if (a[0] !== name || ms(s.css, a[1] ?? "") !== want) bad.push(`${sel} の長さが scene.ts と違う`);
    }
    /* 場面の下で島に戻し、島へ直接溶かす。白い幕を敷くと、遅い端末で真っ白な画面が1秒近く続く */
    if (/dp-white/.test(plain(s.css) + s.view)) bad.push("場面と島のあいだに、白い幕を挟む");
    if (/\.dp\[data-out(="1")?\] \{[^}]*(animation|opacity)/.test(plain(s.css))) bad.push("島の支度を待たずに、場面が薄れる");
    return bad;
  },
  motion(s) {
    const bad = [];
    for (const [name, body] of frames(s.css)) for (const d of body.split(/[;{}]/)) {
      const k = d.split(":")[0].trim();
      if (d.includes(":") && !["transform", "opacity"].includes(k)) bad.push(`${name} が ${k} を動かす`);
    }
    if (plain(s.css).includes("transition:")) bad.push("transition がある");
    return bad;
  },
  art(s) {
    const bad = [];
    const has = (src) => src && existsSync(join(SITE, "public", src));
    for (const ride of Object.keys(s.rides)) {
      if (ride === "walk") continue;
      if (!scene.CARS[ride]) bad.push(`${ride} の寸法が無い`);
      if (!has(rideArt4(ride))) bad.push(`${ride} の絵が無い`);
    }
    for (const l of LEGS) if (!has(artOf(l.id))) bad.push(`${l.id} の絵が無い`);
    if (!has(placeArt4("busstop"))) bad.push("乗り場の絵が無い");
    for (const p of plain(s.css).split('url("').slice(1)) if (!has(p.split('"')[0])) bad.push(`${p.split('"')[0]} が無い`);
    return bad;
  },
  once(s) {
    const bad = [];
    const need = (ok, w) => ok || bad.push(w);
    need(s.station.includes("(a) => trip.answer(a.ok)"), "答えを映す前に、場面の終わりを待っていない");
    need(s.station.includes("trip.land(full || closeAfter(") && s.use.includes("r.closing && document.querySelector(BOARD)"), "乗り場の板が閉じたのを見ずに、場面を薄くする");
    need(s.isle.indexOf("if (before) await before(r);") > 0 && s.isle.indexOf("if (before) await before(r);") < s.isle.indexOf("order.act(n)"), "島の画面が、答えを映す前に待っていない");
    need(s.isle.includes("{depart.node}"), "場面を島の画面が描いていない");
    need(s.station.includes("opened.current = done"), "荷物の板を閉じるまで待っていない");
    need(s.station.includes("useEffect(() => () => opened.current?.(), [])"), "乗り場が閉じたときに、待ちを解いていない");
    need(s.station.includes("photo: !movedOf("), "思い出が続く受け取りで、写真を2枚見せる");
    need(s.use.includes("liteLevel() >= 1 || reduced()"), "動きを減らす設定で、静かな1枚にしていない");
    need(/if \(offline4\(\)\) return notice\([\s\S]*?const trip = depart\(/.test(s.station), "電波が切れていると分かっているのに、旅に発つ場面を始める");
    need(s.use.includes("new Image().src = self ? charImg(self, 256) : AYATO_SRC;"), "主人公の絵を先に読まない（電波が切れてから発つと、道に主人公が居ない）");
    need(Number(/dp-step ([\d.]+)s ease-in-out ([\d.]+)s (\d+) both/.exec(s.css)?.slice(1).reduce((a, x, i) => (i === 0 ? { d: +x } : i === 1 ? { ...a, w: +x } : a.d * +x + a.w), null)) <= 1.7, "街に着いたあとも、足だけが動く");
    need(s.view.includes("<InnerBack4 onClose={onSkip} />") && s.view.includes("onClick={onSkip}"), "押す・戻るで飛ばせない");
    return bad;
  },
  words(s) {
    const bad = [];
    for (const f of [...WORDS, ...(s.extra ? [{ name: "写し.ts", text: s.extra }] : [])]) {
      if (f.name.endsWith("moments.data.ts")) continue;
      for (const w of wordsOf(f.name, f.text)) {
        if (f.diary && w.length > 60) continue;
        for (const re of BANNED) if (re.test(w)) bad.push(`${f.name}「${w.trim().slice(0, 40)}」`);
      }
    }
    return bad;
  },
  seat(s) {
    const bad = [];
    const rule = plain(s.css).split(".dp-seat {")[1]?.split("}")[0] ?? "";
    if (!/overflow:\s*hidden/.test(rule) || /clip-path/.test(rule)) bad.push("窓の枠で切っていない");
    for (const [ride, c] of Object.entries(scene.CARS)) {
      /* 窓は車体の内。切る線は、タイヤのまん中より下（タイヤの上半分と車体を切らない） */
      const top = c.seat.sill - (c.seat.w * c.seat.up) / c.tall;
      if (!(top > 8 && c.seat.sill < 70)) bad.push(`${ride} の窓が車体の外`);
      if (!(c.under >= 8 && 100 - c.under > c.wheels.y)) bad.push(`${ride} の、タイヤの下の雪を切っていない`);
    }
    /* 山の絵は左右の端がつながらないので、くり返さずに裏返して並べる */
    if (/mountains\.webp[^;]*repeat-x/.test(plain(s.css)) || !/\.dp-far::after \{ transform: scaleX\(-1\)/.test(plain(s.css))) bad.push("山の絵のつなぎ目が縦に切れて見える");
    /* 読めない絵は、割れた印を出さずに隠す（絵の数だけ在ること） */
    if (s.view.split("<img").length !== s.view.split('style.visibility = "hidden"').length) bad.push("読めない絵に、割れた印が出る");
    if (!s.view.includes("clipPath: `inset(0 0 ${car.under}% 0)`")) bad.push("絵の下を切っていない");
    return bad;
  },
  photo(s) {
    const bad = [];
    const none = { open: [], done: [] };
    for (const l of LEGS) {
      const p = s.pages(none, l.id, l.city);
      if (!p.length) bad.push(`${l.city} に荷物の写真が無い`);
      else if (p.length !== 1) bad.push(`${l.city} が、まだ見ていない思い出を出す`);
    }
    const all = { open: [], done: ["c1", "c2", "c3", "c4", "trip:tirana"] };
    const tirana = s.pages(all, "tirana", "ティラナ");
    if (tirana.length < 2 || tirana.some((p) => !p.photo)) bad.push("ティラナの写真が、アルバムの写真から選ばれない");
    /* 進んだ受け取りの見分け */
    const at = (step) => ({ open: [{ chapter: "c4", step }], done: [] });
    if (!movedOf(at("k77:receiveTrip"), at("memory:trip:tirana.2")).length || movedOf(at("k77:buyRecipe"), at("k77:buyRecipe")).length) bad.push("物語が進んだ受け取りを見分けられない");
    return bad;
  },
};

const BASE = { ...SRC, scene: SCENE, rides: K["K-21"], pages: pack.cityPages };
const CONTROLS = [
  ["time", (s) => ({ ...s, scene: { ...s.scene, GO_MS: 4000 } })],
  ["time", (s) => ({ ...s, css: s.css.replace("animation: dp-gone 0.36s", "animation: dp-gone 0.9s") })],
  ["time", (s) => ({ ...s, view: s.view.replace("</div>", '<div className="dp-white" /></div>') })],
  ["time", (s) => ({ ...s, css: `${s.css}\n.dp[data-out] { animation: dp-gone 0.36s linear both; }` })],
  ["motion", (s) => ({ ...s, css: s.css.replace("@keyframes dp-roll { to { transform: rotate(2160deg); } }", "@keyframes dp-roll { to { left: 50%; } }") })],
  ["art", (s) => ({ ...s, css: s.css.replace("/game/arrive/wheel.webp", "/game/arrive/none.webp") })],
  ["art", (s) => ({ ...s, rides: { ...s.rides, train: 1 } })],
  ["once", (s) => ({ ...s, station: s.station.replace(", (a) => trip.answer(a.ok)", "") })],
  ["once", (s) => ({ ...s, use: s.use.replace("r.closing && document.querySelector(BOARD)", "false") })],
  ["once", (s) => ({ ...s, station: s.station.replace("photo: !movedOf(", "photo: true || !movedOf(") })],
  ["once", (s) => ({ ...s, station: s.station.replace("if (offline4()) return notice({ text: OFFLINE_GO });", "") })],
  ["once", (s) => ({ ...s, css: s.css.replace("0.12s 4 both", "0.12s 5 both") })],
  ["words", (s) => ({ ...s, extra: 'export const x = `旅の帰りまで、${1}`;' })],
  ["words", (s) => ({ ...s, extra: "// 旅から帰ってきた\nexport const x = '旅から帰ってきました';" })],
  ["photo", (s) => ({ ...s, pages: () => [] })],
  ["seat", (s) => ({ ...s, css: s.css.replace("overflow: hidden; border-radius: calc(var(--s) * 0.12);", "clip-path: inset(-60% -80% 0 -80%);") })],
  ["seat", (s) => ({ ...s, css: s.css.replace(".dp-far::after { transform: scaleX(-1); }", "") })],
  ["seat", (s) => ({ ...s, view: s.view.replace('style.visibility = "hidden"', "x") })],
  ["seat", (s) => ({ ...s, view: s.view.replace("inset(0 0 ${car.under}% 0)", "none") })],
];

let bad = 0;
if (!BASE.rides) {
  console.log("✕  K-21（乗り物の時間）が読めない");
  bad++;
}
for (const [n, f] of Object.entries(LEGS_OF)) {
  const r = f(BASE);
  console.log(`${r.length ? "✕" : "ok"}  ${n}${r.length ? `: ${r.join("／")}` : ""}`);
  if (r.length) bad++;
}
for (const [leg, breakIt] of CONTROLS) {
  const r = LEGS_OF[leg](breakIt(BASE));
  console.log(`${r.length ? "ok" : "✕"}  対照 ${leg}: ${r[0] ?? "壊しても落ちない"}`);
  if (!r.length) bad++;
}
process.exit(bad ? 1 : 0);
