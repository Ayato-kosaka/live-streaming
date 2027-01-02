/**
 * **受入の撮影の台（`?v4mock=1`）の顔ぶれが、本番と同じ見た目か。**（受入の撮影の審査 2026-12-16）
 *
 *     node site/selftest/gamev4_mockcast_selftest.mjs
 *     BREAK=bots-art node site/selftest/gamev4_mockcast_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（読むファイルが無い）。
 *
 * 撮影の台では、本番に出ない前の島の箱型の人形3体がほかの人の代わりに歩き、住人（視聴者さんのキャラクター）は本物の絵で
 * 写らず、連れたペットは月に関係なくハロウィンの2匹だった。審査も受入も、本番に無い姿で点が付いていた
 * （受入は撮影の台の画面が本番と同じ見た目であることが前提。`docs/island-standards.md` §4）。
 *
 * 足（確かめ）:
 *  1. bots     見本の歩く人（`walkers.ts` の `mockWalk` の `bots`）の絵は、名簿（`content/residents.ts`）の視聴者さんの
 *              キャラクターの絵の id で、島に出る日（`on`）の少ない順・出席の少ない順に3人・重なりなし。`art:` の絵（箱型の人形）は使わない
 *  2. pets     見本の歩く人が連れるペット（`mockWalk.petsOf`）は、撮った日（日本時間）の月にいちばん近い月の子から2匹。
 *              12月はサンタのピポ・城主のピポ、10月はハロウィンの2匹、11月は城主のピポ・サンタのピポ。冬（11〜1月）に
 *              ハロウィンの子は出ない。ペットの表の子は、どれも生まれた月が読める
 *  3. isle     Ver.4 の島（`v4/Isle4.tsx`）の撮影の台が、ペットを撮った月で選び（`MOCK_PETS4`）、見本の歩く人へ渡す
 *  4. villager 歩く画面は前の島の箱型の人形（`/sprites/villager-*`）を読まない。絵の表（`art.ts` の `ART`）のどの絵も、
 *              借りる表（`WINTER`）の借り先も、先読みの束（`warm.ts` の `firstArtSrcs`）も、街の家の絵（`townArt`）も
 *  5. relay    撮影の道具（`tools/sprites/route.mjs` の `relayChars`）は、キャラクターの絵の口への要求を中継先の同じ道へ
 *              取りにいって返す。同じ絵は1回だけ取る。届かない・絵でない・中継先に無い絵は 404（代わりの人形・配信者の絵に
 *              落とさない＝その人は写らない）。`CHAR_RELAY=off` なら中継しない
 *  6. tour     受入の撮影（`game_tour.mjs`）は、代わりの絵のあとに中継を登録し（後に登録した route が先に当たる）、表に
 *              中継の数と、撮った画に箱型の人形が何人いたかを出す。公開の面に焼く図（`play_figs.mjs`）は
 *              本番から中継せず、中継先をつながらない番地にして主人公のほかの人を写さない（決定の記録 0114）
 *
 * TS と道具の .mjs は本体をそのまま Node で読む（TS は型の取り除き）。対照の写しは、読み込みの口が URL の印（`?ctl=名前`）の
 * 付いた組だけ字を置き換えて読む（本体のファイルは触らない）。画面の部品は字がそのまま在るかを見る。
 * どの足にも、守りを1本外すと狙った足だけが落ちる対照（`BREAK=`）がある（`docs/island-standards.md` §15）。
 * 名簿の id・名前は、落ちたときも出さない（数と順番だけ）。中継の確かめは手元の偽の中継先（127.0.0.1）で行い、本番には出ない。
 */

import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const GAME = join(SITE, "components", "game");
const TOOLS = join(ROOT, "tools", "sprites");

/** 読むファイル（鍵 → 道）。`ts`・`mjs` は読み込んで動かし、ほかは字だけを見る */
const FILES = {
  "walkers.ts": join(GAME, "walkers.ts"),
  "art.ts": join(GAME, "art.ts"),
  "warm.ts": join(GAME, "warm.ts"),
  "Isle4.tsx": join(GAME, "v4", "Isle4.tsx"),
  "route.mjs": join(TOOLS, "route.mjs"),
  "game_tour.mjs": join(TOOLS, "game_tour.mjs"),
  "play_figs.mjs": join(TOOLS, "play_figs.mjs"),
  "residents.ts": join(SITE, "content", "residents.ts"),
  "game.ts": join(SITE, "content", "game.ts"),
  stand: join(TOOLS, "stand-in", "stand-in-1.png"),
};
for (const [k, p] of Object.entries(FILES)) {
  if (!existsSync(p)) {
    console.log(`見張れません: ${k}（${p}）が無い`);
    process.exit(2);
  }
}
const SRC = Object.fromEntries(Object.entries(FILES).filter(([k]) => k !== "stand").map(([k, p]) => [k, readFileSync(p, "utf8")]));

/** 対照: [名前, 落ちるはずの足, ファイル（FILES の鍵）, 外す字, 入れる字] */
const CONTROLS = [
  /* 見本の歩く人を、前の箱型の人形に戻す */
  ["bots-art", "bots", "walkers.ts", "botIcons ??= mockBotIcons(n);", 'botIcons ??= ["art:villager-b", "art:villager-c", "art:villager-e"].slice(0, n);'],
  /* えらばれやすさの高い順に選ぶ（毎日の住人と同じ人が並ぶ） */
  ["bots-top", "bots", "walkers.ts", "sort((a, b) => a.out - b.out || a.days - b.days || a.i - b.i)", "sort((a, b) => b.out - a.out || b.days - a.days || a.i - b.i)"],
  /* 月を見ずに、表の並びの2匹目と3匹目（前のハロウィンの2匹） */
  ["pets-fixed", "pets", "walkers.ts", ".sort((a, b) => a.g - b.g || a.i - b.i)", ".sort((a, b) => a.i - b.i)\n    .slice(1)"],
  /* 月を日本時間ではなく世界時で読む（12月1日の朝が11月になる） */
  ["pets-utc", "pets", "walkers.ts", "new Date(when.getTime() + 9 * 3600000).getUTCMonth() + 1", "when.getUTCMonth() + 1"],
  /* Ver.4 の島の撮影の台が、前の固定の2匹に戻る */
  ["isle-slice", "isle", "Isle4.tsx", "const MOCK_PETS4 = mockWalk.petsOf(PETS, new Date());", "const MOCK_PETS4 = PETS.slice(1, 3).map((p) => p.id);"],
  /* 物語の人物の控えに、箱型の人形を借りる */
  ["npc-sprite", "villager", "art.ts", '["npc-chef", K_NPC, 60, 30, { game: "npc-chef" }],', '["npc-chef", K_NPC, 60, 30, { sprite: "villager-male-c" }],'],
  /* ベンチに座る人に、箱型の人形を借りる（置かないのに先読みで読む） */
  ["sit-sprite", "villager", "art.ts", '["sit-a", K_PROP, 40, 26, { game: "sit-a" }],', '["sit-a", K_PROP, 40, 26, { sprite: "villager-female-b-sit" }],'],
  /* 絵の表に箱型の人形を戻す */
  ["art-villager", "villager", "art.ts", '  "pot-plant": spriteArt("pot-plant", 24),\n', '  "pot-plant": spriteArt("pot-plant", 24),\n  "villager-b": spriteArt("villager-male-b", 52),\n'],
  /* 中継できなかった絵を、前の代わりの絵（無地の人形）に落とす */
  ["relay-stand", "relay", "route.mjs", 'return r.fulfill({ status: 404, contentType: "text/plain", body: "relay: not found" });', "return r.fallback();"],
  /* 同じ絵を毎回取りにいく（本番を何度も叩く） */
  ["relay-nocache", "relay", "route.mjs", "    if (!RELAY_GOT.has(url)) RELAY_GOT.set(url, fetchImage(url, ms));\n    const img = await RELAY_GOT.get(url);", "    const img = await fetchImage(url, ms);"],
  /* 絵でない返事（口の誤りの頁）を絵として返す */
  ["relay-html", "relay", "route.mjs", '      if (!type.startsWith("image/")) return null;\n', ""],
  /* 受入の撮影が中継を入れない（代わりの絵のまま写る） */
  ["tour-order", "tour", "game_tour.mjs", "      await relayChars(ctx);\n", ""],
  /* 表に箱型の人形の数を出さない */
  ["tour-dolls", "tour", "game_tour.mjs", "・うち箱型の人形 ${wk.dolls} 人", ""],
  /* 公開の面に焼く図が、本番から中継した視聴者さんの絵を写す */
  ["figs-relay", "tour", "play_figs.mjs", '        CHAR_RELAY: NOBODY,\n', ""],
];
const LEGS = ["bots", "pets", "isle", "villager", "relay", "tour"];

/*
 * 読み込みの口: `@/…` と拡張子の無い import を site/ の .ts に向け、`?ctl=名前` の付いた組は、その対照が狙うファイルの字を
 * 置き換えて読む（印は import した側から子へ引き継ぐので、対照ごとに別の組になる。中継の数えも組ごとに別）
 */
const PATCH = {};
for (const [name, , f, a, b] of CONTROLS) if (/\.(ts|mjs)$/.test(f)) (PATCH[name] ??= []).push([FILES[f], a, b]);
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const ROOT = ${JSON.stringify(pathToFileURL(ROOT + "/").href)};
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
  if (tag && r.url.startsWith(ROOT) && !r.url.includes("/node_modules/") && !r.url.includes("?")) r = { ...r, url: r.url + tag };
  return json(r, ctx);
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0) return next(url, ctx);
  const ts = url.endsWith(".ts", i);
  if (!ts && !url.endsWith(".mjs", i)) return next(url, ctx);
  const file = fileURLToPath(url.slice(0, i));
  let src = readFileSync(file, "utf8");
  for (const [f, a, b] of PATCH[url.slice(i + 5)] ?? []) if (file === f) src = src.replace(a, b);
  return { format: ts ? "module-typescript" : "module", source: src, shortCircuit: true };
}`),
  { data: { patch: PATCH } },
);

/** 写しの字（`ctl` が狙うファイルだけ置き換える）。置き換える字が1か所でなければ投げる */
function variant(ctl, f) {
  let src = SRC[f];
  if (ctl && ctl[2] === f) {
    const n = src.split(ctl[3]).length - 1;
    if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    src = src.replace(ctl[3], ctl[4]);
  }
  return src;
}

/** コメント（`/* … *\/` と行末の `// …`）を除いた字（道の `https://` は残す） */
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ブラウザの身代わり（見本の行き来は localStorage を印の入れ物にする） */
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

/* ---------------------------------------------------------------- 偽の中継先（127.0.0.1。本番には出ない） */

const IMG = readFileSync(FILES.stand);
const hits = new Map();
const server = createServer((req, res) => {
  const p = new URL(req.url, "http://x").pathname;
  hits.set(p, (hits.get(p) ?? 0) + 1);
  if (/\/characters\/ok\d\/(plain|scene)-\d+\.webp$/.test(p)) {
    res.writeHead(200, { "content-type": "image/png" });
    return res.end(IMG);
  }
  if (p.includes("/characters/html/")) {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    return res.end("<html>口の誤り</html>");
  }
  res.writeHead(404, { "content-type": "text/plain" });
  res.end("no");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const RELAY_AT = `http://127.0.0.1:${server.address().port}`;
/** 閉じた口（つながらない中継先） */
const DEAD = await new Promise((ok) => {
  const s = createServer();
  s.listen(0, "127.0.0.1", () => {
    const at = `http://127.0.0.1:${s.address().port}`;
    s.close(() => ok(at));
  });
});

/**
 * Playwright の route の身代わり。登録した順に持ち、要求には**後に登録したものから**当てる（`fallback` で前のものへ）
 * @return {{ route: Function, routes: Array, ask: (url: string) => Promise<object> }}
 */
function fakeCtx() {
  const routes = [];
  return {
    routes,
    async route(re, fn) {
      routes.push([re, fn]);
    },
    async ask(url) {
      for (const [re, fn] of [...routes].reverse()) {
        if (!re.test(url)) continue;
        let out = null;
        let fell = false;
        await fn({
          request: () => ({ url: () => url, method: () => "GET" }),
          fulfill: async (o) => {
            out = o;
          },
          fallback: async () => {
            fell = true;
          },
        });
        if (out) return out;
        if (!fell) return { none: true };
      }
      return { unrouted: true };
    },
  };
}

/* ---------------------------------------------------------------- 足 */

/**
 * 1組（対照の名前、本体なら "clean"）を読んで、足ごとに true か落ちた理由を返す
 * @param {Array|null} ctl 対照
 * @return {Promise<Record<string, true|string>>} 足ごとの結果
 */
async function runLegs(ctl) {
  const tag = `?ctl=${ctl ? ctl[0] : "clean"}`;
  const mod = (f) => import(pathToFileURL(FILES[f]).href + tag);
  const text = Object.fromEntries(Object.keys(SRC).map((f) => [f, variant(ctl, f)]));
  const out = {};
  const guard = async (leg, f) => {
    try {
      out[leg] = await f();
    } catch (e) {
      out[leg] = `投げた: ${String(e?.message ?? e).split("\n")[0]}`;
    }
  };
  const W = await mod("walkers.ts");
  const { RESIDENTS } = await mod("residents.ts");
  const { PETS } = await mod("game.ts");

  await guard("bots", async () => {
    const rows = await W.mockWalk("mock:me", { bots: 3, at: () => ({ x: 100, y: 100 }) }).read(0);
    const bots = rows.filter((r) => r.key.startsWith("mock:bot:"));
    if (bots.length !== 3) return `見本の歩く人が ${bots.length} 人（3人のはず）`;
    const icons = bots.map((b) => b.icon);
    const dolls = icons.filter((i) => i.startsWith("art:")).length;
    if (dolls) return `見本の歩く人のうち ${dolls} 人が箱型の人形（art: の絵）`;
    const known = new Set(RESIDENTS.map((r) => r.icon).filter(Boolean));
    const strangers = icons.filter((i) => !known.has(i)).length;
    if (strangers) return `見本の歩く人のうち ${strangers} 人の絵が名簿に無い`;
    if (new Set(icons).size !== icons.length) return "見本の歩く人に、同じ絵の人が並ぶ";
    const want = RESIDENTS.map((r, i) => ({ icon: r.icon, out: [...(r.on ?? "")].filter((c) => c !== "0").length, days: r.days, i }))
      .filter((r) => r.icon)
      .sort((a, b) => a.out - b.out || a.days - b.days || a.i - b.i)
      .slice(0, 3)
      .map((r) => r.icon);
    if (!same(icons, want)) return `見本の歩く人が、島に出る日の少ない順の3人になっていない（${icons.map((i) => want.indexOf(i)).join(",")} 番目）`;
    if (/["'`]art:/.test(bare(text["walkers.ts"]))) return "walkers.ts の中に art: の絵の印が残っている";
    return true;
  });

  await guard("pets", async () => {
    const ids = new Set(PETS.map((p) => p.id));
    const unread = PETS.filter((p) => !/^\d{1,2}月/.test(p.from)).length;
    if (unread) return `ペットの表に、生まれた月の読めない子が ${unread} 匹`;
    const at = (iso) => W.mockWalk.petsOf(PETS, new Date(iso));
    const cases = [
      ["2026-12-16T03:00:00Z", ["pipo-xmas", "pipo-castle"], "12月"],
      ["2026-10-15T03:00:00Z", ["kuro", "kuro-bell"], "10月"],
      ["2026-11-15T03:00:00Z", ["pipo-castle", "pipo-xmas"], "11月"],
      ["2027-01-10T03:00:00Z", ["pipo-xmas", "pipo-castle"], "1月"],
      /* 日本時間の12月1日 0時30分（世界時ではまだ11月） */
      ["2026-11-30T15:30:00Z", ["pipo-xmas", "pipo-castle"], "日本時間の12月1日の朝"],
    ];
    for (const [iso, want, label] of cases) {
      const got = at(iso);
      if (!same(got, want)) return `${label}の子が [${got}]（[${want}] のはず）`;
    }
    const halloween = new Set(PETS.filter((p) => /^10月/.test(p.from)).map((p) => p.id));
    for (let m = 1; m <= 12; m++) {
      const got = at(`2026-${String(m).padStart(2, "0")}-15T03:00:00Z`);
      if (got.length !== 2 || new Set(got).size !== 2 || got.some((p) => !ids.has(p))) return `${m}月の子が表の子2匹になっていない（[${got}]）`;
      if ([11, 12, 1].includes(m) && got.some((p) => halloween.has(p))) return `${m}月にハロウィンの子を連れる（[${got}]）`;
    }
    return true;
  });

  await guard("isle", async () => {
    const isle = bare(text["Isle4.tsx"]);
    if (!isle.includes("const MOCK_PETS4 = mockWalk.petsOf(PETS, new Date());")) return "Ver.4 の島の撮影の台が、ペットを撮った月で選ばない（MOCK_PETS4）";
    if (!isle.includes("pets: MOCK_PETS4 });")) return "Ver.4 の島の撮影の台が、選んだペットを見本の歩く人へ渡さない";
    return true;
  });

  await guard("villager", async () => {
    const A = await mod("art.ts");
    const bad = (src) => typeof src === "string" && /\/sprites\/(past\/)?villager-/.test(src);
    const inArt = Object.values(A.ART).filter((a) => bad(a?.src)).length;
    if (inArt) return `絵の表（ART）に箱型の人形の絵が ${inArt} 枚`;
    const art = bare(text["art.ts"]);
    const w0 = art.indexOf("const WINTER:");
    const w1 = art.indexOf("\n];", w0);
    if (w0 < 0 || w1 < 0) return "借りる表（WINTER）が読めない";
    const lent = (art.slice(w0, w1).match(/villager-/g) ?? []).length;
    if (lent) return `借りる表（WINTER）に、箱型の人形を借りる行が ${lent} 行`;
    const warm = await mod("warm.ts");
    const pre = warm.firstArtSrcs("balkans").filter(bad).length;
    if (pre) return `歩く画面の先読みの束に、箱型の人形の絵が ${pre} 枚`;
    const { BALKANS } = await import(pathToFileURL(join(GAME, "islands", "balkans.ts")).href + tag);
    const { ISLAND4 } = await import(pathToFileURL(join(GAME, "v4", "district.ts")).href + tag);
    for (const [name, def] of [["いまの島", BALKANS], ["Ver.4 の島", ISLAND4]]) {
      const houses = [...Object.values(def.town ?? {}), def.recipe, def.wardrobe, def.petShop, def.store].filter(Boolean);
      const n = houses.filter((h) => bad(A.townArt(h).src)).length;
      if (n) return `${name}の家の絵に、箱型の人形が ${n} 軒`;
    }
    return true;
  });

  await guard("relay", async () => {
    const R = await mod("route.mjs");
    const ctx = fakeCtx();
    const quiet = process.stderr.write;
    process.stderr.write = () => true;
    try {
      await R.offline(ctx, { stand: true });
    } finally {
      process.stderr.write = quiet;
    }
    const before = ctx.routes.length;
    if ((await R.relayChars(ctx, { origin: RELAY_AT, waitMs: 3000 })) !== true) return "中継を入れない";
    if (ctx.routes.length !== before + 1) return `中継の route が ${ctx.routes.length - before} 本（1本のはず）`;
    const page = "http://127.0.0.1:4318/island-api/characters";
    hits.clear();
    const ok = await ctx.ask(`${page}/ok1/plain-128.webp`);
    if (ok.path || (ok.status ?? 200) !== 200 || !Buffer.isBuffer(ok.body) || !ok.body.equals(IMG) || ok.contentType !== "image/png") return `中継先の絵をそのまま返さない（${ok.path ? "手元の絵を返した" : `status ${ok.status}`}）`;
    await ctx.ask(`${page}/ok1/plain-128.webp`);
    if (hits.get("/island-api/characters/ok1/plain-128.webp") !== 1) return `同じ絵を ${hits.get("/island-api/characters/ok1/plain-128.webp")} 回取りにいった（1回のはず）`;
    const wide = await ctx.ask(`${page}/ok2/scene-256.webp`);
    if ((wide.status ?? 200) !== 200 || !Buffer.isBuffer(wide.body)) return "背景つき・256 の絵を中継しない";
    for (const [what, url] of [
      ["中継先に無い絵", `${page}/miss/plain-128.webp`],
      ["絵でない返事", `${page}/html/plain-128.webp`],
    ]) {
      const r = await ctx.ask(url);
      if (r.path) return `${what}を、手元の代わりの絵で返した（その人が代わりの姿で写る）`;
      if (r.status !== 404) return `${what}を ${r.status ?? 200} で返した（404 のはず）`;
    }
    const t = R.relayTally();
    if (!same(t, { asked: 5, relayed: 3, failed: 2 })) return `中継の数えが ${JSON.stringify(t)}（5回・本番の絵 3・出さない 2 のはず）`;
    const dead = fakeCtx();
    await R.relayChars(dead, { origin: DEAD, waitMs: 2000 });
    const d = await dead.ask(`${page}/ok1/plain-128.webp`);
    if (d.status !== 404 || d.path) return "つながらない中継先で、404 にしない";
    const off = fakeCtx();
    if ((await R.relayChars(off, { origin: "off" })) !== false || off.routes.length) return "CHAR_RELAY=off でも中継を入れる";
    return true;
  });

  await guard("tour", async () => {
    const tour = bare(text["game_tour.mjs"]);
    const a0 = tour.indexOf("async attach(ctx) {");
    const a1 = tour.indexOf("\n    },\n  };\n}", a0);
    if (a0 < 0 || a1 < 0) return "受入の撮影の attach が読めない";
    const attach = tour.slice(a0, a1);
    const i0 = attach.indexOf("await offline(ctx, { stand: true });");
    const i1 = attach.indexOf("await relayChars(ctx);");
    if (i0 < 0) return "受入の撮影が、代わりの絵（offline）を入れない";
    if (i1 < 0) return "受入の撮影が、キャラクターの絵を本番から中継しない";
    if (i1 < i0) return "中継を代わりの絵より先に登録している（代わりの絵が先に当たる）";
    if (!tour.includes("meta.relay = relayTally();")) return "受入の撮影が、中継の数えを表に渡さない";
    const G = await mod("game_tour.mjs");
    const rows = [
      {
        kind: "shot", device: "phone", state: "new", scene: "field", label: "フィールド", ok: true, missing: false, files: ["a.png"], reason: null, jsErrors: 0,
        notes: { walkers: [{ file: "a.png", shown: 5, dolls: 0, pets: ["pipo-xmas", "pipo-castle"] }] },
      },
    ];
    const md = G.summarize(rows, { date: "d", sha: "s", relay: { asked: 13, relayed: 12, failed: 1 }, standIns: 0 });
    if (!md.includes("住人とほかの人は本番のキャラクターの絵")) return "表に「住人とほかの人は本番のキャラクターの絵」の行が無い";
    if (!md.includes("12 / 13") || !md.includes("（1 回）の人は写さない")) return "表に中継の数（本番の絵で返した数・写さなかった数）が無い";
    if (!md.includes("箱型の人形 0 人")) return "表に、撮った画の箱型の人形の数が無い";
    if (!md.includes("pipo-xmas 1")) return "表に、見本の歩く人が連れていたペットが無い";
    const figs = bare(text["play_figs.mjs"]);
    if (!figs.includes("CHAR_RELAY: NOBODY,") || !/const NOBODY = "http:\/\/127\.0\.0\.1:9";/.test(figs)) return "公開の面に焼く図（play_figs）が、主人公のほかの人（本番から中継した絵・代わりの絵）を写す";
    return true;
  });
  return out;
}

/* ---------------------------------------------------------------- 回す */

const only = process.env.BREAK;
if (only && !CONTROLS.some((c) => c[0] === only)) {
  console.log(`知らない対照: ${only}（${CONTROLS.map((c) => c[0]).join("・")}）`);
  process.exit(2);
}
let fails = 0;
try {
  if (only) {
    const ctl = CONTROLS.find((c) => c[0] === only);
    const r = await runLegs(ctl);
    for (const l of LEGS) console.log(`${r[l] === true ? "ok " : "NG "} ${l}${r[l] === true ? "" : `  ${r[l]}`}`);
    process.exitCode = LEGS.every((l) => r[l] === true) ? 0 : 1;
  } else {
    const clean = await runLegs(null);
    for (const l of LEGS) {
      console.log(`${clean[l] === true ? "ok " : "NG "} ${l}${clean[l] === true ? "" : `  ${clean[l]}`}`);
      if (clean[l] !== true) fails += 1;
    }
    for (const ctl of CONTROLS) {
      const r = await runLegs(ctl);
      const fell = LEGS.filter((l) => r[l] !== true);
      const good = fell.length === 1 && fell[0] === ctl[1];
      console.log(`[対照] BREAK=${ctl[0]} → ${good ? "○" : "×"} ${good ? `${ctl[1]} だけが落ちる` : `落ちたのは ${fell.join("・") || "無し"}（${ctl[1]} だけのはず）`}`);
      if (!good) {
        fails += 1;
        for (const l of fell) console.log(`     ${l}: ${r[l]}`);
      }
    }
    console.log(`足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${fails}`);
    process.exitCode = fails ? 1 : 0;
  }
} finally {
  server.close();
  /* 偽の route に数えさせた route.mjs の終わりの1行（本物で返した枚数）は、この確かめでは意味が無いので出さない */
  process.removeAllListeners("exit");
}
