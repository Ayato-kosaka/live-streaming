/**
 * **表紙の最初の1枚（`site/public/game/poster/`）が、いまの島で焼かれているか。**
 *
 *   node tools/sprites/gameposter_selftest.mjs
 *   BREAK=moved node tools/sprites/gameposter_selftest.mjs   # わざと食い違わせて回す → 1
 *
 * 表紙は、止まった1枚を先に出し、描き手が届いたら同じ場所に描いた島へ入れ替える。1枚が古いと、描いた瞬間に島が替わって見える。
 *
 * - 2026-12-09: 1枚を焼いた1分後に家の絵が差し替わり、家がすり替わった
 * - 2026-12-19: 全員を Ver.4 の島へ替えたのに、1枚だけ前の版の島のまま残った。前の見張りは絵の目録しか見ておらず、
 *   島が替わっても・物の置き場を動かしても緑だった
 *
 * ## 足（8本）
 *  1. print   焼いたときの指紋（島の定義の全部・地面の描き方・絵の目録・写っている絵の中身）が、いまのものと同じ
 *  2. files   1枚が2つとも在り、中身が控え（`cover.gen.ts` の `v`。絵の道に付く）と同じ
 *  3. layer   表紙に焼く島（`islands/cover.ts`）が、答えの無いときに描く島（`gate4.ts` の `COVER_LAYER`）と同じ版
 *  4. wire    表紙（`GameIsland.tsx`・`GameLive.tsx`）が島の定義を `cover.ts` からだけ引き、落ちたときの面も同じ絵の道を使う
 *  5. sign    章の島の面で、描画の前に解く並べ方（`farLayout.ts` の `bootMain`）が、章の名前の札の実測の箱で解いている
 *             （表のロゴの箱で解くと、描いたあとに島が縦へ 18px 動いた）
 *  6. tap     隣の家に掛かった名札が、見えている札より広く、その家の押せる所を取らない（「あやとのこと」の札が、すぐ上の
 *             家の下半分を取り、家を押したのに別の面が開いた）
 *  7. logo    最初の1枚が使う看板の箱（`farLayout.ts` の表）が、画面の CSS（`hero.css` の `.hero-logo`）の箱と同じ
 *             （看板の絵を替えた日に表だけ 9px 高くして、描いた瞬間に島と名札が縦へ 4.5px 動いた。2026-12-22）
 *  8. small   札の無い家が、隣の札に隠れても、縦 48px は押せる（「住んでる人」が 390 で 44px・360 で 37px しか押せなかった。
 *             重い見張りの reachwatch でしか見えず、出す前に気づけなかった。2026-12-23）
 *
 * あわせて、巡回が「最初の1枚と描いたあとが違う」と言う判定（`cover_look.mjs` の `coverBad`）を、見本の数で確かめる。
 *
 * 赤くなったら `node tools/sprites/gameposter.mjs`（1分ほど。書き出しは要らない）で焼き直す。
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { KINDS, coverPrint, imagePrint, load } from "./gameposter.mjs";
import { coverBad } from "./cover_look.mjs";
import { repoRoot } from "./repo.mjs";

const SITE = join(repoRoot(), "site");
const PUBLIC = join(SITE, "public");
const disk = (p) => readFileSync(join(PUBLIC, p));
const { def, was, files } = await load();
const at = (p) => import(pathToFileURL(join(SITE, "components", "game", p)).href);
const [{ ISLAND4 }, { gameIslandOf }, { COVER_LAYER }, far] = await Promise.all([at("v4/district.ts"), at("islands/index.ts"), at("v4/gate4.ts"), at("farLayout.ts")]);
/** 章の島の面の枠（幅 390）で `bootMain` を走らせ、書いた CSS を返す。札は表のロゴの箱と違う大きさ */
const W = 390, H = 726, SIGN = [8, 8, 242, 86];
function bootCss(boot, d) {
  const sign = { offsetLeft: SIGN[0], offsetTop: SIGN[1], offsetWidth: SIGN[2] - SIGN[0], offsetHeight: SIGN[3] - SIGN[1] };
  const st = { textContent: "" };
  const fr = { getBoundingClientRect: () => ({ width: W, height: H }), querySelector: (q) => (q === ".gi-sign" ? sign : null) };
  const doc = { querySelector: () => fr, getElementById: () => st };
  new Function("window", "document", `return ${boot}`)({}, doc)(far.farLayout, far.farCss, far.farIn(d), { posters: far.posterBoxes(d.poster), drop: ["say", "today"] });
  return st.textContent;
}
/** 名札の押せる面が、見えている札の外で、ほかの家に掛かっている所（幅ごと）。無ければ空 */
function tapOver(css, d) {
  const I = far.farIn(d);
  const cut = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  const out = [];
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024], [1280, 688], [1920, 1000]]) {
    const o = far.farLayout(I, w, h);
    const s = css(o, w, h, I, null);
    const doors = [...s.matchAll(/\[data-door="([\w-]+)"\]\{(--hx[^}]*)\}/g)].map(([, id, body]) => {
      const v = Object.fromEntries(body.split(";").map((x) => x.split(":")).map(([k, x]) => [k.slice(2), parseFloat(x)]));
      const p = o.plates.find((x) => x.id === id);
      const r = p.rect;
      return { id, house: [v.hx, v.hy, v.hx + v.hw, v.hy + v.hh], plate: p.mute ? null : r, tap: p.mute ? null : [r[0] - v.hl, r[1] - v.ht, r[2] + v.hr, r[3] + v.hb] };
    });
    if (doors.length !== I.houses.length) out.push(`幅 ${w}: 入口が ${doors.length} しか読めない`);
    for (const p of doors) if (p.tap) for (const q of doors) if (p !== q && cut(p.tap, q.house) - cut(p.plate, q.house) > 6) out.push(`幅 ${w}: ${p.id} の札が ${q.id} の家を取る`);
  }
  return out;
}
/** 札の無い家で、隣の札に隠れていない縦が 48px に届かない所（幅ごと）。無ければ空 */
function tapShort(css, d) {
  const I = far.farIn(d);
  const out = [];
  /* 島の枠の大きさ（画面の縦から 28 引いて 520〜800。`gameisle.css` の `--gi-h`）。画面でいうと 320×568・360×640・360×740・390×664・390×844・430×932 */
  for (const [w, h] of [[320, 540], [360, 612], [360, 712], [390, 636], [390, 800], [430, 800]]) {
    const o = far.farLayout(I, w, h);
    const s = css(o, w, h, I, null);
    const plates = o.plates.filter((p) => p.kind === "door" && !p.mute).map((p) => p.rect);
    const mute = o.plates.filter((p) => p.kind === "door" && p.mute);
    if (!mute.length) out.push(`幅 ${w}: 札の無い家が1軒も読めない`);
    for (const m of mute) {
      const body = s.split(`[data-door="${m.id}"]{`)[1].split("}")[0];
      const v = Object.fromEntries(body.split(";").map((x) => x.split(":")).map(([k, x]) => [k.slice(2), parseFloat(x)]));
      const mid = v.hx + v.hw / 2, cy = v.hy + v.hh / 2;
      const [x0, x1] = [Math.min(v.hx, mid - 24), Math.max(v.hx + v.hw, mid + 24)];
      let [y0, y1] = [Math.min(v.hy - (v.mt || 0), cy - 24), Math.max(v.hy + v.hh + (v.mb || 0), cy + 24)];
      for (const r of plates) {
        /* 札の押せる面は縦 48px まで広がり、家の箱の手前で止まる */
        const e = Math.max(0, (48 - (r[3] - r[1])) / 2);
        const t = r[1] >= v.hy + v.hh ? Math.max(r[1] - e, v.hy + v.hh) : r[1];
        const b = r[3] <= v.hy ? Math.min(r[3] + e, v.hy) : r[3];
        if (r[0] >= x1 || r[2] <= x0 || t >= y1 || b <= y0) continue;
        if (t > v.hy) y1 = Math.min(y1, t);
        else y0 = Math.max(y0, b);
      }
      /* 320 は9軒が縦に詰まり、上の家との間が無い（あやとグッズ 45.6）。そこだけ 44 まで */
      if (y1 - y0 < (w < 360 ? 44 : 47.5)) out.push(`幅 ${w}: ${m.id} の家が縦 ${Math.round((y1 - y0) * 10) / 10}px しか押せない`);
    }
  }
  return out;
}
const text = (p) => readFileSync(join(SITE, "components", p), "utf8");
const BASE = {
  def,
  gen: was,
  files,
  read: disk,
  boot: String(far.bootMain),
  css: far.farCss,
  far: far.farLayout,
  hero: readFileSync(join(SITE, "app", "css", "hero.css"), "utf8"),
  src: { island: text("game/GameIsland.tsx"), live: text("game/GameLive.tsx"), fallen: text("fresh/Fallen.tsx") },
};

function legs({ def: d, gen, files: fs, read, src, boot, css, far: solve, hero }) {
  const out = { print: "", files: "", layer: "", wire: "", sign: "", tap: "", logo: "", small: "" };
  const now = coverPrint(d, fs, read);
  if (now !== gen.print) out.print = `焼いたとき ${gen.print || "なし"}・いま ${now}`;
  if (!fs.length) out.print ||= "写っている絵の一覧が空";
  for (const k of KINDS) if (!existsSync(join(PUBLIC, d.poster[k].src))) out.files = `${d.poster[k].src} が無い`;
  if (!out.files) {
    const v = imagePrint(d, read);
    if (v !== gen.v) out.files = `控え ${gen.v}・いまの絵 ${v}`;
  }
  const want = COVER_LAYER === "v4" ? ISLAND4 : gameIslandOf(d.key);
  if (d.name !== want.name || JSON.stringify(d.houses) !== JSON.stringify(want.houses) || JSON.stringify(d.town) !== JSON.stringify(want.town)) out.layer = `表紙に焼く島が ${COVER_LAYER} の島ではない`;
  if (!src.island.includes("coverIslandOf(") || src.island.includes("gameIslandOf(")) out.wire = "GameIsland.tsx が cover.ts の島を使っていない";
  else if (!src.live.includes("coverIslandOf(") || src.live.includes("gameIslandOf(")) out.wire = "GameLive.tsx が cover.ts の島を使っていない";
  else if (!src.fallen.includes("COVER_ART.v")) out.wire = "Fallen.tsx の絵の道に、中身の指紋が付いていない";
  const I = far.farIn(d);
  const hud = { ...far.farLayout(I, W, H).hud, logo: SIGN };
  delete hud.say;
  delete hud.today;
  if (bootCss(boot, d) !== far.farCss(far.farLayout(I, W, H, hud), W, H, I, far.posterBoxes(d.poster))) out.sign = "章の名前の札の実測の箱で解いていない";
  out.tap = tapOver(css, d).slice(0, 3).join("／");
  /* 看板の箱: スマホ・スマホの低い枠・広い枠・広い低い枠（`hero.css` に出てくる順）と、枠の大きさ */
  const box = [...hero.matchAll(/\.gi-frame ~ \.hero-ui \.hero-logo \{[^}]*?width: (\d+)px;\s*height: (\d+)px;/g)].map((m) => `${m[1]}×${m[2]}`);
  const tab = [[390, 800], [390, 664], [390, 540], [1280, 688], [1280, 600]].map(([w, h]) => solve(I, w, h).hud.logo).map((r) => `${r[2]}×${r[3]}`);
  if (box.join() !== tab.join()) out.logo = `表 ${tab.join("・")}／CSS ${box.join("・")}`;
  out.small = tapShort(css, d).slice(0, 6).join("／");
  return out;
}

const first = files.find((f) => f !== "/game/art.json") ?? "";
const CONTROLS = {
  /* 家を1軒動かした（目録は1字も変わらない） */
  moved: ["print", { ...BASE, def: { ...def, homes: def.homes.map((h, i) => (i ? h : { ...h, x: h.x + 10 })) } }],
  /* 道の幅を変えた */
  road: ["print", { ...BASE, def: { ...def, paths: def.paths.map((p, i) => (i ? p : { ...p, w: p.w + 2 })) } }],
  /* 目録の寸法が替わった */
  manifest: ["print", { ...BASE, read: (p) => (p === "/game/art.json" ? String(disk(p)).replace(/"w": ?(\d+)/, (_, n) => `"w":${+n + 1}`) : disk(p)) }],
  /* 目録はそのまま、写っている絵だけ描き替えた */
  repaint: ["print", { ...BASE, read: (p) => (p === first ? Buffer.concat([disk(p), Buffer.from([0])]) : disk(p)) }],
  /* 焼いた絵だけ置き換えて、控え（絵の道の字）を替えていない */
  swapped: ["files", { ...BASE, read: (p) => (p === def.poster.phone.src ? Buffer.from("x") : disk(p)) }],
  /* 前の版の島のまま（2026-12-19 に起きたこと） */
  oldisle: ["print,layer,small", { ...BASE, def: gameIslandOf(def.key) }],
  /* 表紙が前の引きかたに戻った */
  unwire: ["wire", { ...BASE, src: { ...BASE.src, island: BASE.src.island.replaceAll("coverIslandOf(", "gameIslandOf(") } }],
  /* 看板の絵を替えて、表の箱だけ高くした（2026-12-22 に起きたこと） */
  tall: ["logo", { ...BASE, far: (i, w, h, hud) => { const o = far.farLayout(i, w, h, hud); o.hud.logo = o.hud.logo.map((v, k) => (k === 3 ? v + 9 : v)); return o; } }],
  /* 章の名前の札を測らず、表のロゴの箱で解く */
  nosign: ["sign", { ...BASE, boot: BASE.boot.replaceAll('".gi-sign"', '".none"') }],
  /* 札が掛かった家の側へも、押せる面を広げる（2026-12-23 に見つけたこと） */
  widetap: ["tap", { ...BASE, css: new Function(`return ${String(far.farCss).replace("want[1] = r[1]", "0")}`)() }],
  /* 札に隠れた家の押せる面を、反対側へ伸ばさない（2026-12-23 に起きたこと） */
  noreach: ["small", { ...BASE, css: new Function(`return ${String(far.farCss).replace("lack > 0", "false")}`)() }],
};
const red = (r) => Object.entries(r).filter(([, v]) => v).map(([k]) => k);

const only = process.env.BREAK;
if (only) {
  if (!CONTROLS[only]) process.exit(2);
  const r = legs(CONTROLS[only][1]);
  console.log(r);
  process.exit(red(r).length ? 1 : 0);
}
let bad = 0;
for (const [k, v] of Object.entries(legs(BASE))) {
  if (v) bad++;
  console.log(v ? `::error::表紙の最初の1枚（${k}）: ${v}${k === "print" || k === "files" ? "。node tools/sprites/gameposter.mjs で焼き直す" : ""}` : `  ok  ${k}`);
}
/* 読まない写し（md・xs）を足しただけでは鳴らない */
const noisy = coverPrint(def, files, (p) => {
  if (p !== "/game/art.json") return disk(p);
  const art = JSON.parse(String(disk(p)));
  for (const e of Object.values(art)) if (e && typeof e === "object" && e.src) e.xs = { src: "/x.webp", w: 1, h: 1 };
  return JSON.stringify(art);
});
if (noisy !== coverPrint(def, files)) {
  bad++;
  console.log("  NG  読まない写しを足しただけで鳴る");
}
for (const [name, [leg, args]] of Object.entries(CONTROLS)) {
  const got = red(legs(args)).join();
  if (got !== leg) bad++;
  console.log(`  ${got === leg ? "ok" : "NG"}  BREAK=${name} → 落ちた [${got}]（狙い ${leg}）`);
}
/* 巡回の表紙の段の判定 */
{
  const door = (o = {}) => ({ id: "map", href: "/map", plate: [100, 100, 160, 126], house: [105, 130, 155, 190], hit: "map", houseHit: "map", ...o });
  const run = (lay, after = door(), swap = { diff: 0.01, seen: 3 }) => coverBad({ swap, first: { doors: [door()] }, after: { doors: after ? [after] : [] }, lay: { diff: 0.02, dx: 0, dy: 0, ...lay } });
  const cases = [
    ["同じ島", run({}), 0],
    ["島が違う", run({ diff: 0.6 }), 1],
    ["島がずれる", run({ dx: 3 }), 1],
    ["名札が動く", run({}, door({ plate: [110, 100, 170, 126] })), 1],
    ["名札が家から離れている", run({}, door({ house: [105, 190, 155, 250] })), 1],
    ["名札を押してもほかの入口に当たる", run({}, door({ hit: "apps" })), 1],
    ["家を押すと、隣の札の入口に当たる", run({}, door({ houseHit: "apps" })), 1],
    ["入れ替わりの途中で島が透ける", run({}, door(), { diff: 0.56, seen: 3 }), 1],
    ["入口が消える", run({}, null), 1],
  ];
  for (const [name, got, n] of cases) {
    if (got.length !== n) bad++;
    console.log(`  ${got.length === n ? "ok" : "NG"}  巡回の判定「${name}」→ ${got.length} 件（狙い ${n}）`);
  }
}
process.exit(bad ? 1 : 0);
