/**
 * **島のくらし Ver.4 の行き方の名前・地区の名前・まだ開いていない趣味の1行**（オーナーの受入 2026-12-16 #384 の6・13・15）。
 * 仕様 `docs/island-game-v4-screens.md` VU-17・VU-38・VU-13、物語の仕様 VS-3-1。
 *
 *     node site/selftest/gamev4_signs_selftest.mjs
 *     BREAK=names-tower node site/selftest/gamev4_signs_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * 足（確かめ）:
 *  1. names     行き方の一覧の行き先の名前が、島で見える施設の名前と同じ字。島の近景には札を貼らないので、見える名前は
 *               施設の前の決めるボタンの字（`signs4.ts` の `SPOT_ACT4`）と、施設の画面の見出し（`screens/place/*.tsx` の
 *               `PlaceScreen4` の `title`）。ボタンのある行き先はボタンの字に名前が入り、画面のある行き先は見出しが名前と同じ。
 *               どちらも無い行き先は `ROUTE_NOSIGN4`（採集の場所と、店が並ぶ料理通り）だけ。島に名前の見えない「宿」の戸口は一覧に出さない。
 *               行き方の画面と島の決めるボタンが、この表を読む
 *  2. district  島の帯に地区の名前（旧市街・新市街）を出さない（案内鳥が話すのは物語の案内だけ）。島の画面の知らせは案内鳥の
 *               顔を付けない（`tell`）
 *  3. lock      まだ開いていない趣味を押したら、その趣味の画面が開く（島民レベルの画面へ飛ばない。決定の記録 0105・VU-24）。
 *               画面は習熟度を Lv0 と見せ、始め方の1行（「島民レベル N で始められます」・選べる趣味は「島民レベル」で選ぶ）を出し、
 *               島クエストと図鑑の札は開いた人と同じに出す（開いていない趣味の画面を閉じる守りを置かない）
 *  4. far       全景で押せる建物（施設の建物・家の形の施設・遊び場の物）を全部数え、どれも返事の1行を引ける（G-155「押すと
 *               必ず返事をします」）。名前は看板の字の表（`signs4.ts` の `farLine4`）から引き、島の画面の `farTap` がその表を読む。
 *               前は行き先の表から名前を引けない浴場・あずまや・旧市街と新市街の飲食店を押しても黙っていた（受入 2026-12-16）。
 *               一般住宅・名所の区画・街の入口（`home:` `plot:` `town:`）は別の返事なので数えない
 *
 * TS は本体をそのまま Node の型の取り除きで読む（`story_now_selftest.mjs` と同じ手）。対照の写しは、読み込みの口が URL の印
 * （`?ctl=名前`）の付いた組だけ字を置き換えて読む。画面の部品（TSX）は字がそのまま在るかだけを見る。
 * どの足にも、守りを1本外すと狙った足だけが落ちる対照（`BREAK=`）がある（`docs/island-standards.md` §15）。
 */

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const V4 = join(SITE, "components", "game", "v4");
const PLACE_DIR = join(V4, "screens", "place");

/** 字だけを見るもの（鍵 → 道） */
const TEXT = {
  "Isle4.tsx": join(V4, "Isle4.tsx"),
  "Menu4.tsx": join(V4, "Menu4.tsx"),
  "Route4.tsx": join(V4, "screens", "Route4.tsx"),
  "Hobby4.tsx": join(V4, "screens", "hobby", "Hobby4.tsx"),
  ...Object.fromEntries(readdirSync(PLACE_DIR).filter((f) => f.endsWith(".tsx")).map((f) => [f, join(PLACE_DIR, f)])),
};
const TEXT_SRC = Object.fromEntries(Object.entries(TEXT).map(([k, p]) => [k, readFileSync(p, "utf8")]));
/** 対照が字を置き換える TS（`v4/` からの道） */
const TS_SRC = { "signs4.ts": readFileSync(join(V4, "signs4.ts"), "utf8"), "district.ts": readFileSync(join(V4, "district.ts"), "utf8") };

/** 対照: [名前, 落ちるはずの足, ファイル, 外す字, 入れる字] */
const CONTROLS = [
  /* 塔のボタンの字だけを書き直す（行き方は「展望の塔」、島のボタンは「展望台にのぼる」と食い違っていた） */
  ["names-tower", "names", "signs4.ts", 'tower: `${name("tower")}にのぼる`,', 'tower: "展望台にのぼる",'],
  /* 行き先の表の名前だけを1字変える（施設の画面の見出し「宿の台所」と食い違う） */
  ["names-kitchen", "names", "signs4.ts", 'kitchen: `${name("kitchen")}のコンロで料理する`,', 'kitchen: "コンロで料理する",'],
  /* 島に名前の見えない「宿」の戸口を、行き方に戻す */
  ["names-hostel", "names", "signs4.ts", 'export const ROUTE_HIDE4: readonly PlaceId4[] = ["hostel"];', "export const ROUTE_HIDE4: readonly PlaceId4[] = [];"],
  /* 行き方の画面が、表を通さずに行き先を並べる */
  ["names-unwired", "names", "Route4.tsx", "const places = ROUTE_IDS4.map((id) => PLACES4[id])", "const places = Object.values(PLACES4).map((p) => p)"],
  /* 地区に入ったら、帯に地区の名前を出す */
  ["district-say", "district", "Isle4.tsx", 'if (up.current.mode === "near") district.current = d;', 'if (up.current.mode === "near") {\n      if (district.current && district.current !== d) say(d);\n      district.current = d;\n    }'],
  /* 島の画面の知らせに案内鳥の顔を付ける */
  ["district-bird", "district", "Isle4.tsx", 'const tell = useCallback((text: string) => say(text, ""), [say]);', "const tell = useCallback((text: string) => say(text), [say]);"],
  /* まだ開いていない趣味を押しても、画面を開かない（前の、メニューの中で1行だけを出す形） */
  ["lock-jump", "lock", "Menu4.tsx", "onClick={() => onTile(id)}", "onClick={() => (locked ? undefined : onTile(id))}"],
  /* まだ開いていない趣味の画面を閉じる（名所写真館の島クエストが見られない。2026-12-21） */
  ["lock-shut", "lock", "Hobby4.tsx", "  if (!row) {", "  if (!row || !row.open) {"],
  /* まだ始めていない趣味の習熟度を、口のレベル（経験値0で1）のまま見せる */
  ["lock-lv0", "lock", "Hobby4.tsx", "const lv = row.open || (row.xp ?? 0) > 0 ? row.level : 0;", "const lv = row.level;"],
  /* 1行に、始められる島民レベルを出さない */
  ["lock-line", "lock", "Menu4.tsx", "return lv ? `島民レベル ${lv} で始められます` : ", "return lv ? `まだ始められません` : "],
  /* 全景の名前の引き方を元に戻す（行き先の表の施設だけ。料理通りは境目の広場の1か所だけ） */
  ["far-table", "far", "signs4.ts", '  ...Object.fromEntries(EATS4.flatMap((e) => e.doors.map((d) => [d.id, e.name]))),\n  ...REST_NAME4,\n};', '  "eat:ring": name("diner"),\n};'],
  /* 島の画面が、看板の字の表を通さずに行き先の表から名前を引く */
  ["far-unwired", "far", "Isle4.tsx", "const line = farLine4(id);", "const line = Object.values(PLACES4).find((p) => PLACE_SPOT[p.id] === id)?.name ?? null;"],
];
const LEGS = ["names", "district", "lock", "far"];

/* 読み込みの口: `@/…` と拡張子の無い import を site/ の .ts に向け、`?ctl=名前` の付いた組は、その対照が狙う TS の字を置き換えて読む */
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
  { data: { patch: Object.fromEntries(CONTROLS.filter((c) => c[2] in TS_SRC).map((c) => [c[0], [["/components/game/v4/" + c[2], c[3], c[4]]]])) } },
);

/** 写しの字（`ctl` が狙うファイルだけ置き換える。1か所だけのはず） */
function variant(src, ctl, f) {
  if (!ctl || ctl[2] !== f) return src;
  const n = src.split(ctl[3]).length - 1;
  if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${f} に ${n} か所（1か所のはず）`);
  return src.replace(ctl[3], ctl[4]);
}

/** 表の TS の組を読む（`ctl` が TS を狙うときだけ、その写し） */
async function build(ctl) {
  const tsCtl = ctl && ctl[2] in TS_SRC ? ctl : null;
  if (tsCtl) variant(TS_SRC[tsCtl[2]], tsCtl, tsCtl[2]);
  const tag = tsCtl ? `?ctl=${tsCtl[0]}` : "";
  const js = (f) => import(pathToFileURL(join(V4, f)).href + tag);
  return { ...(await js("district.ts")), ...(await js("signs4.ts")) };
}

const stripComments = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

/**
 * 施設の画面の見出し（行き先の ID → 見出しの字の並び）。`<PlaceScreen4 place="ID" title="字"` か、`title={title}` と
 * `const title = placeOf("ID")?.name`（行き先の表の名前）の組。字のまま当てる（TS を正規表現で読まない）
 * @param {Record<string, string>} text 字
 * @param {(id: string) => string} nameOf 行き先の表の名前
 * @return {Map<string, string[]>}
 */
function titles(text, nameOf) {
  const out = new Map();
  for (const [f, src0] of Object.entries(text)) {
    if (!(f in TEXT) || !TEXT[f].startsWith(PLACE_DIR)) continue;
    const src = stripComments(src0);
    const head = 'place="';
    for (let at = src.indexOf(head); at >= 0; at = src.indexOf(head, at + 1)) {
      const idEnd = src.indexOf('"', at + head.length);
      const id = src.slice(at + head.length, idEnd);
      /* `top`（場面が替わったら先頭へ戻す印）は、どちらの側に在ってもよい */
      const rest = src.slice(idEnd + 1, idEnd + 80).replace(/^ top=\{[^}]*\}/, "");
      let t = null;
      if (rest.startsWith(' title="')) t = rest.slice(8, rest.indexOf('"', 8));
      else if (rest.startsWith(" title={title}") && src.includes(`const title = placeOf("${id}")?.name`)) t = nameOf(id);
      else t = `（読めない見出し ${rest.slice(0, 20)}）`;
      out.set(id, [...(out.get(id) ?? []), t]);
    }
  }
  return out;
}

/**
 * 足ごとの落ちた理由。
 * @param {object} m 表の TS の組
 * @param {Record<string, string>} text 画面の部品の字
 * @return {Record<string, string[]>}
 */
function check(m, text) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, why) => {
    if (!cond) bad[leg].push(why);
  };

  /* 1. names */
  {
    const nameOf = (id) => m.PLACES4[id]?.name;
    const tt = titles(text, nameOf);
    ok("names", !m.ROUTE_IDS4.includes("hostel"), "行き方に、島に名前の見えない「宿」の戸口が出る（入れるのは中庭の「宿の台所」だけ）");
    ok("names", JSON.stringify([...m.ROUTE_NOSIGN4]) === JSON.stringify(["gather", "diner"]), `札の無い行き先が ${JSON.stringify(m.ROUTE_NOSIGN4)}（採集の場所と料理通りだけのはず。足すなら理由を表に書く）`);
    const seen = new Set();
    for (const id of m.ROUTE_IDS4) {
      const name = nameOf(id);
      ok("names", !!name && !seen.has(name), `行き方の名前「${name}」が無いか2つある`);
      seen.add(name);
      const spot = m.PLACE_SPOT4[id];
      const label = spot ? m.SPOT_ACT4[spot] : undefined;
      const heads = tt.get(id) ?? [];
      if (m.ROUTE_NOSIGN4.includes(id)) continue;
      ok("names", !!label || heads.length > 0, `行き方の「${name}」が、島のどこにも名前を見せない（決めるボタンも施設の画面も無い）`);
      if (spot) ok("names", typeof label === "string" && label.includes(name), `行き方の「${name}」と、島の決めるボタン「${label}」の字が合わない`);
      for (const h of heads) ok("names", h === name, `行き方の「${name}」と、施設の画面の見出し「${h}」の字が合わない`);
    }
    const isle = stripComments(text["Isle4.tsx"]);
    ok("names", isle.includes("return SPOT_ACT4[id] ? { label: SPOT_ACT4[id], run, tone: \"main\" } : null;") && !isle.includes("const LABEL: Record<string, string>"),
      "島の決めるボタンが、看板の字の表（SPOT_ACT4）を読まずに自分の字を持つ");
    const route = stripComments(text["Route4.tsx"]);
    ok("names", route.includes("const places = ROUTE_IDS4.map((id) => PLACES4[id])"), "行き方の画面が、行き先の表（ROUTE_IDS4）を読まない");
  }

  /* 2. district */
  {
    const isle = stripComments(text["Isle4.tsx"]);
    const at = isle.indexOf("moved.current = (x, y) => {");
    const moved = at < 0 ? "" : isle.slice(at, isle.indexOf("\n  };", at));
    ok("district", moved.length > 0 && !/\bsay\(|\btell\(/.test(moved.slice(0, moved.indexOf("const v = viewRef.current;"))), "地区に入ったら、帯に地区の名前を出す");
    ok("district", !isle.includes("DISTRICTS4"), "島の画面が地区の名前の表を読む（帯に地区の名前を出す口が残る）");
    ok("district", isle.includes('const tell = useCallback((text: string) => say(text, ""), [say]);') && isle.includes('{toast.img === "" ? null : <img'),
      "島の画面の知らせに、案内鳥の顔を付ける（案内鳥が話すのは物語の案内だけ）");
  }

  /* 3. lock */
  {
    const menu = stripComments(text["Menu4.tsx"]);
    ok("lock", menu.includes("onClick={() => onTile(id)}") && !menu.includes("setLock("), "まだ開いていない趣味を押しても、その趣味の画面が開かない");
    ok("lock", menu.includes("return lv ? `島民レベル ${lv} で始められます` : ") && menu.includes('if (view?.choice?.includes(id)) return "メニューの「島民レベル」で選ぶと始められます";'),
      "始め方の1行（島民レベル N で始められます・選べる趣味は島民レベルで選ぶ）が無い");
    const hb = stripComments(text["Hobby4.tsx"]);
    ok("lock", hb.includes("  if (!row) {") && !/!row\.open\)\s*(?:return null|\{)|if \(shut\)/.test(hb), "まだ開いていない趣味の画面を閉じる（島クエストの札が見られない）");
    ok("lock", hb.includes("const lv = row.open || (row.xp ?? 0) > 0 ? row.level : 0;") && hb.includes("const start = row.open ? null : lockLine4(view, id);") && hb.includes("<span>{start}</span>"),
      "まだ始めていない趣味の画面に、Lv0 と始め方の1行が無い");
    ok("lock", hb.includes('{tab === "quest" ? <Quest h={id} v={v} veiled=') && hb.includes("<small>布を外しに行く</small>"), "島クエストの札を、開いているかで隠す");
    const isle = stripComments(text["Isle4.tsx"]);
    ok("lock", !isle.includes("locked") && !isle.includes("setLevelAt(viewRef.current?.levels"), "島の画面に、まだ開いていない趣味を島民レベルの画面へ送る口が残る");
  }

  /* 4. far */
  {
    const I = m.ISLAND4;
    /** 押す先 → その押す先を持つ物（描き手 `scene.ts` が全景の当たり `hitSprites` に入れる物のうち、建物と遊び場の物） */
    const spots = new Map();
    const add = (spot, what) => spot && spots.set(spot, [...(spots.get(spot) ?? []), what]);
    for (const h of I.homes ?? []) if (h.spot) add(h.spot, h.id);
    for (const [k, spot] of [["recipe", "recipe"], ["petShop", "petshop"], ["store", "store"], ["seedShed", "seedShed"], ["vet", "vet"], ["coop", "coop"], ["wardrobe", "wardrobe"]]) if (I[k]) add(spot, k);
    for (const d of I.decor ?? []) if (d.spot) add(d.spot, d.art);
    if (I.kitchen) add("kitchen", "kitchen");
    const own = (sp) => sp.startsWith("home:") || sp.startsWith("plot:") || sp.startsWith("town:");
    const all = [...spots].filter(([sp]) => !own(sp));
    const facilities = (I.homes ?? []).filter((h) => h.spot && !own(h.spot));
    ok("far", facilities.length >= 10, `施設の建物が ${facilities.length}（島の定義の施設の建物を読めていない）`);
    const silent = all.filter(([sp]) => !m.farLine4(sp));
    const silentB = facilities.filter((h) => !m.farLine4(h.spot));
    ok("far", silent.length === 0,
      `全景で押しても返事の無い建物 ${silentB.length} / 施設の建物 ${facilities.length}（押す先 ${silent.map(([sp, w]) => `${sp}=${w.join("+")}`).join("・")}）`);
    for (const [sp] of all) {
      const line = m.farLine4(sp);
      if (line) ok("far", /^[^。]+。島を歩いて、(戸口から入ってね|近くのベンチでひと休みしてね|コンロの前へどうぞ)$/.test(line), `全景の返事「${line}」が、ほかの施設と同じ形でない`);
    }
    ok("far", m.farLine4("home:1") === null && m.farLine4("nowhere") === null, "表に無い押す先にも名前を返す（読み取りが何でも返事ありにしている）");
    const isle = stripComments(text["Isle4.tsx"]);
    const at = isle.indexOf("farTap.current = (id) => {");
    const body = at < 0 ? "" : isle.slice(at, isle.indexOf("\n  };", at));
    ok("far", body.includes("const line = farLine4(id);") && body.includes("if (line) tell(line);") && !body.includes("PLACES4"),
      "全景で押した建物の返事が、看板の字の表（farLine4）を読まない");
  }
  return bad;
}

const textOf = (ctl) => Object.fromEntries(Object.keys(TEXT).map((k) => [k, variant(TEXT_SRC[k], ctl && ctl[2] === k ? ctl : null, k)]));
const failedLegs = (bad) => LEGS.filter((l) => bad[l].length);

const BREAK = process.env.BREAK || "";
if (BREAK) {
  const ctl = CONTROLS.find((c) => c[0] === BREAK);
  if (!ctl) {
    console.log(`BREAK=${BREAK} は無い（${CONTROLS.map((c) => c[0]).join(" / ")}）`);
    process.exit(2);
  }
  const bad = check(await build(ctl), textOf(ctl));
  for (const l of LEGS) for (const w of bad[l]) console.log(`✕  ${l}: ${w}`);
  process.exit(failedLegs(bad).length ? 1 : 0);
}

const bad = check(await build(null), textOf(null));
for (const l of LEGS) {
  if (!bad[l].length) console.log(`ok  ${l}`);
  else for (const w of bad[l]) console.log(`✕  ${l}: ${w}`);
}
let ctlBad = 0;
for (const ctl of CONTROLS) {
  const got = failedLegs(check(await build(ctl), textOf(ctl)));
  const hit = got.length === 1 && got[0] === ctl[1];
  if (!hit) ctlBad++;
  console.log(`[対照] BREAK=${ctl[0]} → ${hit ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${got.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
}
if (failedLegs(bad).length || ctlBad) {
  console.log("落ちた");
  process.exit(1);
}
console.log(`足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本。行き方の名前は島の看板の字と同じ、地区の名前は帯に出さず、まだ開いていない趣味も画面が開いて Lv0 と始め方の1行、全景で押した建物はどれも返事をする`);
