/**
 * **一歩ごとの思い出**（物語の仕様 `docs/island-game-v4-story.md` VS-4-1・決定の記録 0110）が、全部の手順に在って、
 * 中身が配信の記録と合っているかの確かめ。
 *
 *     node site/selftest/story_moments_selftest.mjs
 *     BREAK=hole node site/selftest/story_moments_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * ## 何を見ているか（足は8本）
 *
 *  1. cover   サーバーの物語（骨組みの章 `STORY` と、物語で増える中身の全部 `allItemStories4`）の**どの手順にも思い出がある**。
 *             手順は次のどれか: 自分の1枚（`moments.data.ts`）を持つ／思い出の場面そのもの／次の手順が思い出の場面／
 *             会話（その前後の行動の1枚に添う）／思い出の場面の直後の受け取り。どれでもない手順（歩くだけ・押すだけ）が1つでも
 *             あれば落ちる。どの手順にも使われない1枚も無い（公開の順が前後する `AHEAD` を除く）
 *  2. photo   写真が置き場に在り、640×512 の WebP・60KB まで。どの1枚も指さない写真が置き場に無い
 *  3. data    台本 `moments.data.ts` が、元の表 `tools/game/story/moments.tsv` と同じ（手で直していない・焼き忘れていない）
 *  4. facts   日付が、その動画の記録（`facts.json` か `streams/manifest.tsv`）の配信の日と同じ。秒が、facts の項目か文字起こしの行の頭。
 *             一言が、文字起こしのその秒の前後60秒に字のまま在る
 *  5. twice   1つの物語の中で、同じ出来事・同じ写真を2回見せない。続けて同じ写真を見せない（物語の並びをまたいでも）
 *  6. order   手順の並びの写し（`ITEM_STEPS`・`CHAPTER_STEPS`）がサーバーと同じ（ずれるとアルバムが抜ける）
 *  7. moved   済んだ手順の拾い方: 進んだら出す・最後の手順は章を終えたら出す・始まっただけ／戻った／変わらないは出さない・
 *             会話のあとに済んでいた行動をまとめて越えたらその行動の1枚・思い出の場面の直後は重ねない。アルバムは進みから組める
 *  8. wire    島の物語の層が、思い出を物語の板より先に出し、歩かせず、出てすぐの押し間違いを受け止める。画面に出す字が
 *             仕組みの話をせず、視聴者さんを指す字（@ハンドル・チャンネル ID）が無い
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * 下の `CONTROLS` が、読んだ中身の写しを1か所だけ壊し、狙った足だけが落ちることを見る。どの足にも対照がある。
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const ROOT = join(SITE, "..");
const STORY = join(SITE, "components", "game", "v4", "story");
const ALBUM = join(SITE, "public", "game", "album");

/* 本体の TS を Node の型の取り除きでそのまま読む（`story_layer_selftest.mjs` と同じ手。写しを置かない） */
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
const pack = await load(STORY, "momentPack.ts");
const { MOMENTS, ITEM_STEPS } = await load(STORY, "moments.data.ts");
const { movedOf } = await load(STORY, "moments.ts");
const { tapPasses } = await load(STORY, "tapGuard.ts");
const { CHAPTER_STEPS } = await load(STORY, "aim.ts");
const { STEPS } = await load(STORY, "script.ts");
const SERVER = await load(ROOT, "functions", "src", "game", "v4", "story.ts");
const SHELF = await load(ROOT, "functions", "src", "game", "v4", "shelf.ts");
const ITEMS = await load(ROOT, "functions", "src", "game", "v4", "items.ts");

/**
 * 物語の本体より先に置いてよい1枚（サーバーの骨組みにまだ無い章のもの。第8話〈#1962・決定の記録 0107〉が入ったら、cover の足が
 * 使われていることを見るので、ここは空にする）
 */
const AHEAD = SERVER.STORY.some((c) => c.id === "c8") ? [] : ["c8|go:tower", "play:photo"];

/** 物語 → 手順（サーバーの並び） */
const CHAPTERS = new Map([
  ...SERVER.STORY.map((c) => [c.id, c.steps]),
  ...SHELF.allItemStories4().filter((id) => !SERVER.STORY.some((c) => c.id === id)).map((id) => [id, ITEMS.itemSteps4(id)]),
]);

/* ======================================================= 記録を読む */

const secOf = (t) => t.split(":").reduce((a, x) => a * 60 + +x, 0);
const MANIFEST = new Map(readFileSync(join(ROOT, "streams", "manifest.tsv"), "utf8").split("\n").slice(1).filter(Boolean).map((l) => {
  const c = l.split("\t");
  return [c[0], c];
}));
const STREAMS = new Map();
function streamOf(video) {
  if (STREAMS.has(video)) return STREAMS.get(video);
  const stem = MANIFEST.get(video)?.[2];
  const at = (ext) => join(ROOT, "streams", `${stem}.${ext}`);
  let out = null;
  if (stem) {
    const facts = existsSync(at("facts.json")) ? JSON.parse(readFileSync(at("facts.json"), "utf8")) : null;
    const lines = existsSync(at("transcript.txt"))
      ? readFileSync(at("transcript.txt"), "utf8").split("\n").map((l) => /^\[(\d+:\d{2}:\d{2})\] (.*)$/.exec(l)).filter(Boolean)
        .map((m) => ({ at: secOf(m[1]), text: m[2].replace(/‹\d+:\d{2}:\d{2}›/g, "") }))
      : [];
    out = { facts, lines, name: stem.split("/").pop() };
  }
  STREAMS.set(video, out);
  return out;
}

/** 元の表（`#` の行と見出しを除く） */
function tableOf() {
  const L = readFileSync(join(ROOT, "tools", "game", "story", "moments.tsv"), "utf8").split("\n").filter((l) => l && !l.startsWith("#"));
  const head = L[0].split("\t");
  return L.slice(1).map((l) => Object.fromEntries(l.split("\t").map((v, i) => [head[i], v])));
}

/** WebP の大きさ（VP8・VP8L・VP8X の頭だけを読む。読めなければ null） */
function webpSize(b) {
  if (b.length < 30 || b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") return null;
  const kind = b.toString("ascii", 12, 16);
  if (kind === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  if (kind === "VP8X") return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  if (kind === "VP8L") {
    const v = b.readUInt32LE(21);
    return { w: (v & 0x3fff) + 1, h: ((v >>> 14) & 0x3fff) + 1 };
  }
  return null;
}

const files = () => new Map(readdirSync(ALBUM).map((f) => [f, readFileSync(join(ALBUM, f))]));
const text = (f) => readFileSync(join(STORY, f), "utf8");

/** 確かめる中身の一式（対照は、この写しを壊す） */
const world = () => ({
  moments: structuredClone(MOMENTS),
  table: tableOf(),
  files: files(),
  items: structuredClone(ITEM_STEPS),
  chapters: structuredClone(CHAPTER_STEPS),
  moved: movedOf,
  tap: tapPasses,
  pick: pack.momentFor,
  layer: text("Layer4.tsx"),
  card: text("Moment4.tsx"),
  hook: text("useMoments.ts"),
});

/* ======================================================= 確かめ */

const LEGS = ["cover", "photo", "data", "facts", "twice", "order", "moved", "wire"];

function check(w) {
  const bad = [];
  const ok = (leg, c, why) => c || bad.push([leg, why]);
  const momentOf = (ch, st) => w.moments[`${ch}|${st}`] ?? w.moments[st] ?? null;
  const isMem = (st) => !!st && st.startsWith("memory:");

  /* 1. cover */
  const used = new Set();
  let steps = 0;
  for (const [ch, list] of CHAPTERS) {
    list.forEach((st, i) => {
      steps++;
      if (momentOf(ch, st)) {
        used.add(w.moments[`${ch}|${st}`] ? `${ch}|${st}` : st);
        return;
      }
      const fine = isMem(st) || isMem(list.slice(i + 1).find((x) => !x.startsWith("talk:"))) || st.startsWith("talk:") || (st.startsWith("reward:") && isMem(list[i - 1]));
      ok("cover", fine, `${ch} の「${st}」に思い出が無い（tools/game/story/moments.tsv に1行足す）`);
    });
  }
  for (const k of Object.keys(w.moments)) ok("cover", used.has(k) || AHEAD.includes(k), `「${k}」の1枚を使う手順が無い`);

  /* 2. photo */
  const pointed = new Set();
  for (const [k, m] of Object.entries(w.moments)) {
    const f = /^\/game\/album\/([\w-]+\.webp)$/.exec(m.photo)?.[1];
    const b = f && w.files.get(f);
    if (!b) {
      ok("photo", false, `「${k}」の写真が無い（${m.photo}）`);
      continue;
    }
    pointed.add(f);
    const s = webpSize(b);
    ok("photo", s?.w === 640 && s?.h === 512, `「${k}」の写真が 640×512 の WebP でない`);
    ok("photo", b.length <= 60 * 1024, `「${k}」の写真が ${Math.ceil(b.length / 1024)}KB（60KB まで）`);
  }
  for (const f of w.files.keys()) ok("photo", pointed.has(f), `どの1枚も指さない写真が在る（${f}）`);

  /* 3. data */
  ok("data", w.table.length === Object.keys(w.moments).length, `表 ${w.table.length} 行・台本 ${Object.keys(w.moments).length} 件`);
  for (const r of w.table) {
    const m = w.moments[r["鍵"]];
    const same = m && m.date === r["日付"] && m.place === r["場所"] && m.title === r["題"] && m.text[0] === r["文1"] && m.text[1] === r["文2"] &&
      (m.quote ?? "") === r["一言"] && m.video === r["動画"] && m.at === +r["秒"];
    ok("data", same, `「${r["鍵"]}」が表と違う（python3 tools/game/story/moments.py で焼き直す）`);
  }

  /* 4. facts */
  for (const [k, m] of Object.entries(w.moments)) {
    const s = streamOf(m.video);
    if (!s) {
      ok("facts", false, `「${k}」の動画 ${m.video} が配信の記録に無い`);
      continue;
    }
    const day = s.facts?.date_local ?? s.name.slice(0, 10);
    ok("facts", day === m.date, `「${k}」の日付 ${m.date} が、配信の日 ${day} と違う`);
    ok("facts", s.facts?.items.some((x) => x.t === m.at) || s.lines.some((l) => l.at === m.at), `「${k}」の ${m.at} 秒に、facts の項目も文字起こしの行も無い`);
    if (m.quote) {
      const near = s.lines.filter((l) => l.at >= m.at - 90 && l.at <= m.at + 60).map((l) => l.text).join("");
      ok("facts", near.replace(/\s/g, "").includes(m.quote.replace(/\s/g, "")), `「${k}」の一言「${m.quote}」が、${m.at} 秒の前後の文字起こしに無い`);
    }
  }

  /* 5. twice */
  let last = null;
  for (const [ch, list] of CHAPTERS) {
    const seen = new Map();
    for (const st of list) {
      const m = momentOf(ch, st) ?? (isMem(st) ? STEPS[st]?.memory : null);
      if (!m) continue;
      const id = `${m.video}@${m.at}`;
      ok("twice", !seen.has(id), `${ch} の「${st}」が「${seen.get(id)}」と同じ出来事`);
      seen.set(id, st);
      if (m.photo) {
        ok("twice", !seen.has(m.photo), `${ch} の「${st}」が「${seen.get(m.photo)}」と同じ写真`);
        seen.set(m.photo, st);
        ok("twice", m.photo !== last, `${ch} の「${st}」が、すぐ前と同じ写真`);
        last = m.photo;
      }
    }
  }

  /* 6. order */
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const [ch, list] of CHAPTERS) {
    const mine = w.chapters[ch] ?? w.items[ch] ?? pack.stepsOf(ch);
    ok("order", same([...mine], [...list]), `${ch} の手順の並びがサーバーと違う（中身の物語なら moments.py で焼き直す）`);
  }

  /* 7. moved */
  const at = (chapter, step, done = []) => ({ chapter: "c4", ready: true, level: null, step: null, open: step ? [{ chapter, step, until: null }] : [], done });
  const title = (a, b) => w.moved(a, b).map((x) => w.pick(x)?.step ?? null).filter(Boolean);
  const cases = [
    ["売店で売った", at("c4", "k77:sellShop"), at("c4", "k77:receiveTrip"), ["k77:sellShop"]],
    ["最後の手順で章を終えた", at("c4", "choose"), at("c4", null, ["c4"]), ["choose"]],
    ["変わらない", at("c4", "k77:sellShop"), at("c4", "k77:sellShop"), []],
    ["古い答えで戻った", at("c4", "go:market"), at("c4", "k77:sellShop"), []],
    ["物語が始まっただけ", at("c4", null), at("c4", "talk:nextlevel.c4"), []],
    ["最初の読み込み", null, at("c4", "k77:sellShop"), []],
    ["拾ったあと、済んでいた行動も越えた", at("c1", "k77:pick"), at("c1", "talk:nextlevel.c1end"), ["k77:pick"]],
    ["会話をはさんで次が思い出の場面なら、続けて出さない", at("c4", "go:market"), at("c4", "talk:fred.c4"), []],
    ["会話のあとが行動なら、その場で出す", at("c4", "open:level"), at("c4", "choose"), ["open:level"]],
    ["次が思い出の場面なら、続けて出さない", at("c4", "talk:fred.c4"), at("c4", "memory:recipe:raisin-walnut-bread.1"), []],
    ["思い出の場面を見た直後", at("c4", "memory:c4"), at("c4", "go:market"), []],
    ["物語だけの1枚", at("recipe:hottarakashi-bread", "go:market"), at("recipe:hottarakashi-bread", "own:flour:2"), ["go:market"]],
  ];
  for (const [name, a, b, want] of cases) ok("moved", same(title(a, b), want), `${name}: ${JSON.stringify(title(a, b))}（${JSON.stringify(want)} のはず）`);
  const album = pack.albumOf(at("c4", "go:market", ["c1", "c2", "c3"]));
  ok("moved", album.map((c) => c.id).join() === "c1,c2,c3,c4", `アルバムの物語が ${album.map((c) => c.id).join()}`);
  ok("moved", album[3]?.pages.map((p) => p.step).join() === "memory:c4,k77:sellShop,k77:receiveTrip,memory:trip:tirana.2" && album[3]?.left > 0, "進めている物語のアルバムが、いまの手順の手前までになっていない");
  ok("moved", album[0]?.left === 0, "終えた物語に、これから貼る所が残る");
  ok("moved", pack.albumOf(at("c4", null, ["landmark:white-stairs"])).length === 1, "名所の物語（3手順）がアルバムに出ない");

  /* 8. wire */
  ok("wire", /const shown: Panel \| null = moment\s*\?/.test(w.layer), "物語の層が、思い出を物語の板より先に出していない");
  ok("wire", w.card.includes('<Modal4 kind="moment" />'), "思い出のあいだに歩ける");
  ok("wire", w.card.includes("leaving.current || !tap.current()") && text("MemoryCard.tsx").includes("tap() && onDone()"), "出てすぐ・閉じる途中の押し間違いを受け止めていない");
  /* 続けて押す指（80・150・250 ミリ秒おき）は2秒のあいだ受けず、指を止めた人・ゆっくり押した人・2.5 秒を超えた人は受ける */
  for (const gap of [80, 150, 250]) {
    const g = { born: 1000, last: 0 };
    let passed = 0;
    for (let t = 1010; t < 3000; t += gap) passed += w.tap(g, t) ? 1 : 0;
    ok("wire", passed === 0, `${gap} ミリ秒おきに続けて押すと、見る前に閉じる`);
    ok("wire", w.tap(g, 3500) === true, `${gap} ミリ秒おきに押し続けた人が、2.5 秒たっても閉じられない`);
  }
  ok("wire", w.tap({ born: 1000, last: 0 }, 1460) === true, "ふつうに1回押した人が閉じられない");
  ok("wire", /QUIET_MS = 30_000/.test(w.hook) && w.hook.includes("performance.now() - looked.current < QUIET_MS") && w.hook.includes('if (moved.some((x) => x.from.startsWith("memory:"))) looked.current = performance.now();'),
    "思い出を閉じて30秒のうちに、次の1枚をまた大きく開く（決定の記録 0115）");
  ok("wire", /<Line4 from="chip">\s*<MomentChip/.test(w.layer), "続けて出る1枚を、小さく見せていない");
  ok("wire", w.card.includes("stopImmediatePropagation"), "Esc で、下の売店の板まで閉じる");
  ok("wire", ["Store4.tsx", "RecipeShop4.tsx"].every((f) => readFileSync(join(STORY, "..", "screens", "place", f), "utf8").includes("but={{ moment: true }}")), "売店・レシピ屋の板の上に出していない");
  for (const [k, m] of Object.entries(w.moments)) {
    const s = [m.title, ...m.text, m.quote ?? "", m.place].join(" ");
    ok("wire", !/(サーバー|記録しました|送信|データ|仕様|手順|facts|議事録|文字起こし)/.test(s), `「${k}」の字が仕組みの話をしている`);
    ok("wire", !/@|UC[\w-]{20}|さん/.test(s.replace(/(視聴者|おじ|屋|口ず|店員|お客)さん/g, "")), `「${k}」に、人の名前らしい字がある（「◯◯さん」と名前で呼ばない）`);
  }
  return { bad, steps };
}

/* ======================================================= 対照 */

const CONTROLS = [
  ["hole", "cover", (w) => { delete w.moments["go:edit"]; w.table = w.table.filter((r) => r["鍵"] !== "go:edit"); w.files.delete("go-edit.webp"); }],
  ["extra", "photo", (w) => { w.files.set("nobody.webp", Buffer.alloc(0)); }],
  ["gone", "photo", (w) => { w.files.delete("k77-sellShop.webp"); }],
  ["hand", "data", (w) => { w.table[3]["文1"] += "。"; }],
  ["quote", "facts", (w) => { const m = Object.entries(w.moments).find(([, x]) => x.quote); m[1].quote += "と言った"; w.table.find((r) => r["鍵"] === m[0])["一言"] = m[1].quote; }],
  ["day", "facts", (w) => { w.moments["go:edit"].date = "2026-01-01"; w.table.find((r) => r["鍵"] === "go:edit")["日付"] = "2026-01-01"; }],
  ["again", "twice", (w) => { w.moments["k77:buyRecipe"].photo = w.moments["go:market"].photo; w.files.delete("k77-buyRecipe.webp"); }],
  ["steps", "order", (w) => { w.items["recipe:biryani"].splice(2, 1); }],
  ["back", "moved", (w) => { w.moved = (a, b) => movedOf(a, b).map((x) => ({ ...x, to: null })); }],
  ["guard", "wire", (w) => { w.tap = () => true; }],
  ["burst", "wire", (w) => { w.tap = (g, now) => now - g.born >= 450; }],
  ["stuck", "wire", (w) => { w.tap = () => false; }],
  ["quiet", "wire", (w) => { w.hook = w.hook.replace("performance.now() - looked.current < QUIET_MS", "false"); }],
  ["after", "wire", (w) => { w.layer = w.layer.replace("const shown: Panel | null = moment", "const shown: Panel | null = !panel && moment"); }],
];

const show = (bad) => {
  for (const leg of LEGS) {
    const b = bad.filter((x) => x[0] === leg);
    console.log(`${b.length ? "NG" : "ok"}  ${leg}`);
    for (const [, why] of b.slice(0, 12)) console.log(`      ${why}`);
    if (b.length > 12) console.log(`      ほか ${b.length - 12} 件`);
  }
};

const brk = process.env.BREAK;
if (brk) {
  const c = CONTROLS.find((x) => x[0] === brk);
  if (!c) {
    console.log(`対照の名前が無い（${CONTROLS.map((x) => x[0]).join("・")}）`);
    process.exit(2);
  }
  const w = world();
  c[2](w);
  const { bad } = check(w);
  show(bad);
  process.exit(bad.length ? 1 : 0);
}

const { bad, steps } = check(world());
show(bad);
let fail = bad.length > 0;
for (const [name, leg, hurt] of CONTROLS) {
  const w = world();
  hurt(w);
  const legs = [...new Set(check(w).bad.map((x) => x[0]))].filter((l) => !bad.some((b) => b[0] === l));
  const good = legs.length === 1 && legs[0] === leg;
  if (!good) fail = true;
  console.log(`[対照] BREAK=${name} → ${good ? `○ ${leg} だけが落ちる` : `✕ ${legs.join("・") || "どれも落ちない"}（${leg} のはず）`}`);
}
console.log(`物語 ${CHAPTERS.size}・手順 ${steps}・一歩ごとの思い出 ${Object.keys(MOMENTS).length}・思い出の場面 ${Object.values(STEPS).filter((s) => s.kind === "memory").length}。足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本`);
console.log(fail ? "一歩ごとの思い出に、直すところがある" : "どの手順にも、写真と配信の記録に合う思い出がある");
process.exit(fail ? 1 : 0);
