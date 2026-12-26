/**
 * **断りの1行が、どの操作のどの理由でも、その操作の話になっているか。**（RU-1。2026-12-23 の総点検 P17・O10・R8・R9・S1・S7・S8）
 *
 *     node site/selftest/gamev4_why_selftest.mjs
 *     BREAK=oneword node site/selftest/gamev4_why_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと: 断りの字の表が画面ごとに8つに割れ、操作の名前を渡さずに引けた。同じ理由で別の操作の話が出た
 * （市場の受け取りで「売り切れました」・布を外して「もう持っています」・物語の手順は手入れ中でも「もう一度押して」）。
 * 「どれかの表に字が在れば緑」の前の足（`gamev4_notice` の why）は、これを通していた。
 *
 * 足:
 *  1. cells    操作×理由の全部のマスで、字が在り、いつもの1行（「うまくいきませんでした。もう一度…」）に落ちない
 *  2. common   ログイン切れ・手入れ中・混み合い・電波は、どの操作でも同じ字
 *  3. talk     同じ理由でも話が違う操作は、別の字（総点検で食い違った10組）
 *  4. rows     口の表（`OPS4`）の行が、口のコードが実際に返す理由と同じ（足りない理由も、もう返さない理由も無い）
 *  5. typed    操作に理由を足して字を書かないと、画面の型検査が落ちる
 *  6. tables   断りの字の表が `why4.ts`（と台本の `STORY_WHY`）のほかに無い
 *  7. callers  操作の名前を渡さない前の呼び方（`screens/reply4.ts` の `why4`）が増えていない
 *  8. skew     口が返す理由を、いま本番に出ている画面も知っている（開いたままの前の画面が「もう一度押して」と言わない）
 *  9. shut     始めていない趣味だと断られうる操作（`locked`）を送る画面が、全部 `SHUT` に在って、始めていない人にボタンを出さない
 *              守りの字が画面に在る。島の上の遊び（コンロ・店・塔・予定地）は、画面 × 状態の検査が押せないので、ここで見る
 *              （名所の「布を外す」が、押せるのに断られていた。`docs/island-misses.md` 451）
 *
 * 6・7 の `LEFT` は、ほかの担当の画面に残っている数（減るだけ）。0 にしたら行を消す。
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { world } from "../../tools/game/sound/load.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const FN = join(SITE, "..", "functions");
const F = join(FN, "src", "game", "v4");
const WHY = join(V4, "why4.ts");
const OPS = join(F, "why4.ts");
const stop = (m) => {
  console.log(`確かめられません: ${m}`);
  process.exit(2);
};
let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  stop("typescript が無い（cd site && npm ci）");
}

/** 断りの字の表が残っている画面（表の数）と、操作の名前を渡さない呼び方の残り（画面 → 数） */
const LEFT = {
  tables: {},
  callers: {},
};
/**
 * 始めていない趣味だと断られうる操作を送る画面 → [守りの在る画面, 始めていない人にボタンを出さない字]。
 * 新しい画面がこの操作を送ったら、守りを確かめて行を足すまで赤
 */
const SHUT = {
  "screens/place/PetHouse4.tsx": ["screens/place/PetHouse4.tsx", 'if (!p.open) return head(<GuideTo4 g={{ why: "locked", hobby: "pet" }}'],
  "screens/place/RecipeShop4.tsx": ["screens/place/RecipeShop4.tsx", "const shelves = SHELVES.filter((s) => isOpen(s.hobby));"],
  "screens/place/Station4.tsx": ["screens/place/Station4.tsx", "const pick = t.cities.find((c) => c.id === city && c.open);"],
  "screens/place/Store4.tsx": ["screens/place/Store4.tsx", "const canUse = b.open && b.have > 0 && !b.active;"],
  "screens/place/useAsk4.ts": ["world/gourmet/store.ts", "if (!g?.open) return [];"],
  /* のぞく: 入れない店も含めて、店は1軒も出さない。通りの1軒を呼ぶ（押さない）のは、アプリの効き目が残る人だけ（使えるのは始めた人） */
  "world/gourmet/Peek.tsx": ["world/gourmet/store.ts", "if (!g?.open) return [];"],
  "world/gourmet/Layer.tsx": ["world/gourmet/Layer.tsx", "if (app?.active && app.active.left > 0 && !mine.length) void call({ type: \"gourmet.call\""],
  "world/gourmet/Meal.tsx": ["world/gourmet/store.ts", "if (!g?.open) return [];"],
  "world/cook/useStoves4.ts": ["world/cook/Layer.tsx", "return c && open ? <Court"],
  "world/photo/play.ts": ["world/photo/play.ts", "const can = !dark && list.length > 0 && this.p.open;"],
};
/**
 * いま本番に出ている画面（00177d5c）が知っている理由（`WHY4`・`WHY_PLACE`・施設ごとの表）。**画面を出したら撮り直す**:
 * 口に新しい理由を足すときは、字を持つ画面が先に出て、この一覧に載ってから、口がその理由を返す
 */
const PROD = new Set(("active ad-limit ad-off already bad-play bad-request cap claim-first closed coins down early energy full gone jewels level "
  + "listing-limit locked maintenance no-art no-chance no-done no-item no-landmark no-material no-pet no-play no-recipe no-target no-trip not-built "
  + "not-dex not-done not-food not-now not-owned not-worn not-yet owned queue-full quota seat signin sold-out stamina stamina-guard started story stove ticket wrong").split(" "));

/**
 * 中をたどらない関数（断りを返さない。中で「いまできるか」を調べるために、断りの判断を呼ぶだけ）。返す型に理由が入ったら、下で止まる
 */
const ASKS = new Set(["ensureDaily"]);

const read = new Map();
const srcOf = (edits) => (p) => {
  if (!read.has(p)) read.set(p, readFileSync(p, "utf8"));
  const e = edits.filter((x) => x[0] === p);
  return e.reduce((s, [, a, b]) => (s.split(a).length === 2 ? s.replace(a, () => b) : stop(`対照の当て先が1つでない: ${basename(p)}: ${a}`)), read.get(p));
};
const files = (dir, out = []) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.tsx?$/.test(f) && !/Bench\.tsx$/.test(f)) out.push(p);
  }
  return out;
};
const walk = (n, f) => (f(n), ts.forEachChild(n, (c) => walk(c, f)));
const parse = (p, src) => ts.createSourceFile(p, src, ts.ScriptTarget.ES2022, true, p.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
const keyOf = (n) => (n && (ts.isStringLiteralLike(n) || ts.isIdentifier(n)) ? n.text : null);

/* ------------------------------------------------ 口のコードが返す理由（型の木でたどる。1度だけ組む） */
let prog = null;
const roots = () => files(join(F, "parts")).filter((p) => p.endsWith(".ts"));
/** 口の操作 → コードが返す理由。`src` は細工した字 */
function codeWhys(edits, all) {
  const src = srcOf(edits);
  const cfg = ts.readConfigFile(join(FN, "tsconfig.json"), ts.sys.readFile).config;
  const { options } = ts.parseJsonConfigFileContent(cfg, ts.sys, FN);
  const host = ts.createCompilerHost({ ...options, noEmit: true });
  const get = host.getSourceFile.bind(host);
  host.getSourceFile = (p, v) => (edits.some((e) => e[0] === p) ? ts.createSourceFile(p, src(p), v, true) : prog?.getSourceFile(p) ?? get(p, v));
  const pr = ts.createProgram(roots(), { ...options, noEmit: true, incremental: false, composite: false }, host);
  if (!edits.length) prog = pr;
  const ck = pr.getTypeChecker();
  const decl = (id) => {
    let s = ck.getSymbolAtLocation(id);
    if (s && s.flags & ts.SymbolFlags.Alias) s = ck.getAliasedSymbol(s);
    return s?.valueDeclaration ?? null;
  };
  const isFn = (d) => ts.isFunctionDeclaration(d) || (ts.isVariableDeclaration(d) && d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer)));
  const whyFn = (n) => {
    let f = n.parent;
    while (f && !ts.isFunctionLike(f)) f = f.parent;
    const t = f && ck.getReturnTypeOfSignature(ck.getSignatureFromDeclaration(f));
    const ms = t ? (t.isUnion() ? t.types : [t]).filter((x) => !(x.flags & ts.TypeFlags.Null)) : [];
    return ms.length > 0 && ms.every((x) => x.isStringLiteral() && (all.has(x.value) || x.value === "bad-request"));
  };
  const scan = (node, seen, out) => walk(node, (n) => {
    const say = (e) => {
      if (ts.isStringLiteral(e) && all.has(e.text)) out.add(e.text);
      if (ts.isConditionalExpression(e)) (say(e.whenTrue), say(e.whenFalse));
    };
    if (ts.isPropertyAssignment(n) && keyOf(n.name) === "why") say(n.initializer);
    /* 理由の字だけを返す関数（`choose`）は、返す字も数える。同じ綴りの、ほかの印を返す関数は数えない */
    if (ts.isReturnStatement(n) && n.expression && whyFn(n)) say(n.expression);
    if (ts.isIdentifier(n) && !(ts.isPropertyAssignment(n.parent) && n.parent.name === n)) {
      const d = decl(n);
      if (d && ASKS.has(keyOf(d.name))) {
        const sig = ck.getSignatureFromDeclaration(d);
        if (/\bwhy\b/.test(ck.typeToString(ck.getReturnTypeOfSignature(sig), d, ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.InTypeAlias))) stop(`${keyOf(d.name)} が理由を返すようになった（ASKS から外す）`);
        return;
      }
      if (d && d.getSourceFile().fileName.startsWith(F) && isFn(d) && !seen.has(d)) scan(d, seen.add(d), out);
    }
  });
  const out = new Map();
  for (const f of pr.getSourceFiles()) {
    if (!f.fileName.startsWith(join(F, "parts"))) continue;
    walk(f, (n) => {
      if (!ts.isCallExpression(n) || keyOf(n.expression) !== "defineOp") return;
      const by = Object.fromEntries(n.arguments[0].properties.map((q) => [keyOf(q.name), q]));
      const whys = new Set(by.hobby ? ["locked"] : []);
      scan(by.run, new Set(), whys);
      const lit = ck.getTypeAtLocation(by.type.initializer);
      out.set(ts.isStringLiteral(by.type.initializer) ? by.type.initializer.text : (lit.value ?? by.type.initializer.getText()), whys);
    });
  }
  return out;
}

let siteBase = null;
/** `why4.ts` だけの型の誤り（操作に理由を足した写し） */
function typeErrors(edits) {
  const src = srcOf(edits);
  const cfg = ts.readConfigFile(join(SITE, "tsconfig.json"), ts.sys.readFile).config;
  const { options } = ts.parseJsonConfigFileContent({ ...cfg, include: [], files: [WHY] }, ts.sys, SITE);
  const host = ts.createCompilerHost(options);
  const get = host.getSourceFile.bind(host);
  host.getSourceFile = (p, v) => (edits.some((e) => e[0] === p) ? ts.createSourceFile(p, src(p), v, true) : siteBase?.getSourceFile(p) ?? get(p, v));
  const pr = ts.createProgram([WHY], { ...options, noEmit: true, incremental: false }, host);
  siteBase ??= pr;
  return pr.getSemanticDiagnostics(pr.getSourceFile(WHY)).map((d) => ts.flattenDiagnosticMessageText(d.messageText, " "));
}

const V4FILES = [...files(V4), ...files(join(SITE, "components", "wardrobe"))];
const short = (p) => relative(V4, p);

/** 足を全部回す。`only` があれば、その足だけ */
function run(edits, only) {
  const src = srcOf(edits);
  const bad = {};
  const ok = (leg, cond, m) => void (cond || (bad[leg] ??= []).push(m));
  const want = (leg) => !only || only.includes(leg);
  const load = world({ globals: { Intl }, edit: (f) => src(f) });
  const ops = load(OPS);
  const why = load(WHY);
  const all = [...ops.COMMON4, ...ops.WHYS4];
  const base = why.why4("gather", "bad-request");
  let cells = 0;
  if (want("cells")) for (const [op, ws] of Object.entries(ops.OPS4)) for (const w of [...ws, ...ops.COMMON4]) {
    cells++;
    const line = why.why4(op, w);
    ok("cells", typeof line === "string" && line.length > 3 && (line !== base || w === "bad-request"), `${op}×${w}: ${line}`);
  }
  if (want("common")) for (const w of ops.COMMON4) {
    const lines = new Set(Object.keys(ops.OPS4).map((op) => why.why4(op, w)));
    ok("common", lines.size === 1, `${w} の字が ${lines.size} 通り`);
  }
  if (want("talk")) {
    const say = (op, w) => why.why4(op, w);
    const no = (op, w, re) => ok("talk", !re.test(say(op, w)), `${op}×${w}: ${say(op, w)}`);
    no("choose", "not-now", /戻って/);
    no("story.step", "not-now", /戻って/);
    no("market.cancel", "gone", /売り切れ/);
    no("market.cancel", "already", /売り切れ|売れた分/);
    no("market.claim", "already", /売り切れ|取り下げ/);
    no("landmark.unveil", "already", /持って/);
    no("recipe.buy", "not-yet", /荷物/);
    no("shelf.trip", "not-yet", /荷物/);
    no("shelf.dish", "not-yet", /荷物/);
    no("boost.ad", "not-done", /できあが/);
    for (const [w, group] of [["no-play", ["cook.step", "photo.shoot", "gourmet.answer"]], ["full", ["dish.eat", "trip.go", "rest.start", "pet.feed"]], ["not-now", ["gather", "choose", "pet.care", "rest.stop", "story.step"]], ["not-done", ["boost.ad", "cook.end", "gourmet.finish", "photo.finish"]], ["already", ["pet.adopt", "market.claim", "market.cancel", "landmark.unveil"]]])
      ok("talk", new Set(group.map((o) => say(o, w))).size === group.length, `${w} の字が、別の操作と同じ（${group.join("・")}）`);
  }
  if (want("rows")) {
    const code = codeWhys(edits, new Set(ops.WHYS4));
    ok("rows", code.size === Object.keys(ops.OPS4).length, `口の操作 ${code.size}・表 ${Object.keys(ops.OPS4).length}`);
    for (const [op, whys] of code) {
      const row = new Set(ops.OPS4[op] ?? []);
      for (const w of whys) ok("rows", row.has(w), `${op} が ${w} を返すのに、表に無い`);
      for (const w of row) ok("rows", whys.has(w), `${op} は ${w} をもう返さないのに、表に在る`);
    }
  }
  if (want("typed")) for (const m of typeErrors(edits)) ok("typed", false, m.slice(0, 160));
  if (want("tables") || want("callers")) {
    const known = new Set([...all, "sending"]);
    const got = { tables: {}, callers: {} };
    for (const p of V4FILES) {
      const text = src(p);
      const f = !edits.length || edits.some((e) => e[0] === p) || !run.trees?.has(p) ? parse(p, text) : run.trees.get(p);
      if (!edits.length) (run.trees ??= new Map()).set(p, f);
      const old = f.statements.some((s) => ts.isImportDeclaration(s) && /reply4$/.test(s.moduleSpecifier.text ?? "") && s.importClause?.namedBindings?.elements?.some((e) => e.name.text === "why4"));
      if (old) got.callers[short(p)] = 1;
      if (p === WHY || p.endsWith("story/script.ts")) continue;
      walk(f, (n) => {
        if (!ts.isVariableDeclaration(n) || !n.initializer || !ts.isObjectLiteralExpression(n.initializer)) return;
        const ks = n.initializer.properties.map((q) => keyOf(q.name)).filter(Boolean);
        const says = n.initializer.properties.filter((q) => ts.isPropertyAssignment(q) && ts.isStringLiteralLike(q.initializer) && /[ぁ-ん]/.test(q.initializer.text));
        if (says.length > 1 && ks.filter((k) => known.has(k)).length > ks.length * 0.8) got.tables[short(p)] = (got.tables[short(p)] ?? 0) + 1;
      });
    }
    for (const leg of ["tables", "callers"]) {
      for (const [p, n] of Object.entries(got[leg])) ok(leg, n <= (LEFT[leg][p] ?? 0), `${p}: ${leg === "tables" ? "断りの字の表" : "操作の名前を渡さない呼び方"}が ${n}（残してよいのは ${LEFT[leg][p] ?? 0}）`);
      run.left ??= {};
      run.left[leg] = Object.values(got[leg]).reduce((a, b) => a + b, 0);
    }
  }
  if (want("skew")) {
    const fromServer = new Set([...Object.values(ops.OPS4).flat(), ...ops.COMMON4.filter((w) => w !== "unread")]);
    for (const w of fromServer) ok("skew", PROD.has(w), `口が返す ${w} を、本番の画面が知らない（字を持つ画面を先に出す）`);
  }
  if (want("shut")) {
    const locked = Object.keys(ops.OPS4).filter((op) => ops.OPS4[op].includes("locked"));
    const sends = new Map();
    for (const p of V4FILES) {
      if (p === WHY) continue;
      const os = locked.filter((op) => src(p).includes(`type: "${op}"`));
      if (os.length) sends.set(short(p), os);
    }
    for (const [p, os] of sends) ok("shut", SHUT[p], `${p} が ${os.join("・")} を送るのに、始めていない人への守りが SHUT に無い`);
    for (const [p, [at, guard]] of Object.entries(SHUT)) {
      ok("shut", sends.has(p), `${p} は、もうその操作を送らないのに SHUT に在る`);
      ok("shut", src(join(V4, at)).includes(guard), `${at} に、始めていない人への守りの字が無い: ${guard}`);
    }
  }
  run.cells = cells || run.cells;
  return bad;
}

/** [名前, 何を壊すか, 赤くなる足, 回す足, 字の置き換え…] */
const BREAKS = {
  oneword: ["いつもの1行に落とす（操作の字を消す）", "cells", ["cells", "common", "talk"], [WHY, '  "market.claim": { already: "売れた分は、もう受け取っています。" },\n', ""]],
  onetable: ["布を外す操作に、買い物の字を出す（直す前）", "talk", ["cells", "common", "talk"], [WHY, '"布は、もう外してあります。"', '"それは、もう持っています。"']],
  storydown: ["物語の手順だけ、手入れ中を「もう一度押して」と言う（直す前）", "common", ["cells", "common", "talk"], [WHY, '  "story.step": { ', '  "story.step": { maintenance: "うまく進めませんでした。もう一度押してください。", ']],
  newwhy: ["口の表に無い理由を、口が返す", "rows", ["rows"], [join(F, "parts", "market.ts"), 'if (l.status !== "open") return {ok: false, why: "gone"};', 'if (l.status !== "open") return {ok: false, why: "sold-out"};']],
  deadrow: ["もう返さない理由を、口の表に残す", "rows", ["rows"], [OPS, '"rest.start": ["full"]', '"rest.start": ["full", "gone"]']],
  untold: ["操作に理由を足して、字を書かない", "typed", ["typed"], [OPS, '"rest.start": ["full"]', '"rest.start": ["full", "gone"]']],
  unsaid: ["理由の綴りを足して、字を書かない", "typed", ["typed"], [OPS, '  "active", "ad-limit",', '  "active", "tired", "ad-limit",']],
  owntable: ["画面に断りの字の表を足す", "tables", ["tables", "callers"], [join(V4, "screens", "place", "Store4.tsx"), "type Tab = ", 'const NG: Record<string, string> = { coins: "コインが足りないよ", locked: "まだだよ" };\ntype Tab = ']],
  oldcall: ["操作の名前を渡さない呼び方を足す", "callers", ["tables", "callers"], [join(V4, "screens", "place", "Store4.tsx"), "type Tab = ", 'import { why4 } from "../reply4";\ntype Tab = ']],
  unveil: ["布を外す操作が、また始めていない人を断る（直す前。島の画面はボタンを出す）", "shut", ["shut"], [OPS, '"landmark.unveil": ["already", "not-built"]', '"landmark.unveil": ["already", "locked", "not-built"]']],
  noguard: ["塔の上の「撮る」を、始めていない人にも出す", "shut", ["shut"], [join(V4, "world", "photo", "play.ts"), "const can = !dark && list.length > 0 && this.p.open;", "const can = !dark && list.length > 0;"]],
  tooearly: ["本番の画面が知らない理由を、口が先に返す", "skew", ["skew"], [OPS, '"market.claim": ["already"]', '"market.claim": ["claimed"]']],
};
const LEGS = ["cells", "common", "talk", "rows", "typed", "tables", "callers", "skew", "shut"];

const one = process.env.BREAK;
if (one) {
  if (!BREAKS[one]) stop(`BREAK=${one} は無い（${Object.keys(BREAKS).join("・")}）`);
  const [, , only, ...edits] = BREAKS[one];
  const red = run(edits, only);
  for (const [k, ms] of Object.entries(red)) console.log(`落ちた ${k}: ${ms.slice(0, 5).join(" / ")}`);
  process.exit(Object.keys(red).length ? 1 : 0);
}
let bad = 0;
const red = run([]);
for (const k of LEGS) {
  console.log(red[k] ? `落ちた ${k}（${red[k].length}）: ${red[k].slice(0, 8).join(" / ")}` : `ok     ${k}`);
  if (red[k]) bad++;
}
console.log(`       操作×理由 ${run.cells} マス・断りの字の表の残り ${run.left.tables}・前の呼び方の残り ${run.left.callers}`);
for (const [k, [what, leg, only, ...edits]] of Object.entries(BREAKS)) {
  const got = Object.keys(run(edits, only));
  const fine = got.join() === leg;
  console.log(`${fine ? "ok    " : "落ちた"} 対照 ${k}（${what}）→ 赤 ${got.join("・") || "なし"}`);
  if (!fine) bad++;
}
process.exit(bad ? 1 : 0);
