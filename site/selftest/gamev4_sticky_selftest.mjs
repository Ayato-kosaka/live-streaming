/**
 * **ゲームの中から貼る付箋が、ログインしたままの人の付箋として届き、断りを言い分け、いつでももう1枚書けるか。**
 * （ショート編集所の「ショートの案」。V-A06-4）
 *
 *     node site/selftest/gamev4_sticky_selftest.mjs
 *     BREAK=anon node site/selftest/gamev4_sticky_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * | 足 | 見ていること |
 * | --- | --- |
 * | `anon` | 合言葉を取れない（null・待っても来ない・投げた）とき、口を1回も呼ばない。取れたら、合言葉つきで1回だけ |
 * | `say` | 口（`functions/src/islandApi.ts` の `POST /stickies`。構文木で拾う）の断りの全部に、画面の字が在る。電波・ログイン・締め切りは別の字 |
 * | `button` | 入口の3つの顔（まだ・取ってある・使った）のどれにも、書くボタンが1つ在る |
 * | `direct` | 島の付箋の口を直に呼ぶのは `sticky4.ts` だけ（`lib/api.ts` を読むのは、ほかに `api4.ts` だけ） |
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { SITE, ast, read, report, stage4, stop, textOf, ts, walk } from "./parts4.mjs";

const V4 = "components/game/v4";
const STICKY = `${V4}/sticky4.ts`;
const FUSEN = `${V4}/screens/place/Fusen4.tsx`;
const API = "../functions/src/islandApi.ts";

/** 口の断りの字（`POST /stickies` の中の `json({error: …})`。絵の形は `picBytes` が返す） */
function refusals(src) {
  const sf = ast(API, src);
  const out = new Set();
  const errOf = (o) => {
    const p = o.properties?.find((x) => x.name?.getText(sf) === "error");
    return p?.initializer;
  };
  let block = null;
  walk(sf, (n) => {
    if (ts.isIfStatement(n) && n.expression.getText(sf) === 'method === "POST" && path === "/stickies"') block = n.thenStatement;
    if (ts.isFunctionDeclaration(n) && n.name?.text === "picBytes")
      walk(n, (m) => {
        if (ts.isObjectLiteralExpression(m) && errOf(m) && ts.isStringLiteral(errOf(m))) out.add(errOf(m).text);
      });
  });
  if (!block) stop("islandApi.ts に POST /stickies の所が無い");
  walk(block, (n) => {
    if (!ts.isCallExpression(n) || !n.expression.getText(sf).endsWith(".json") || !n.arguments[0] || !ts.isObjectLiteralExpression(n.arguments[0])) return;
    const e = errOf(n.arguments[0]);
    if (e && ts.isStringLiteral(e)) out.add(e.text);
  });
  out.add("internal");
  if (out.size < 15) stop(`口の断りが ${out.size} 件しか読めない`);
  return [...out];
}

function files(dir) {
  return readdirSync(join(SITE, dir), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? files(`${dir}/${d.name}`) : /\.tsx?$/.test(d.name) ? [`${dir}/${d.name}`] : []));
}

async function run(swap) {
  const bad = { anon: [], say: [], button: [], direct: [], n: 0 };
  const ok = (l, c, why) => (bad.n++, c || bad[l].push(why));
  const S = stage4({ swap, stub: { "@/lib/auth": { useAuth: () => ({ user: null, token: async () => null }) }, "@/lib/dests": { useDests: () => ({ added: null, read: "wait" }) } } });
  const { sendSticky4, stickySay4, SAID4 } = S.load(STICKY);

  /* anon: 本物の `lib/api.ts` を通し、`fetch` だけを数える */
  const calls = [];
  const kept = [globalThis.fetch, globalThis.window, globalThis.localStorage];
  globalThis.window ??= Object.assign(globalThis, { addEventListener() {} });
  globalThis.fetch = async (url, init) => (calls.push([url, init]), { ok: true, status: 200, json: async () => ({ note: {}, perk: true }), text: async () => "" });
  const slow = globalThis.setTimeout;
  try {
    const none = await sendSticky4(async () => null, { theme: "shorts-idea", text: "てすと" });
    ok("anon", calls.length === 0, `合言葉が null なのに、口を ${calls.length} 回呼んだ`);
    ok("anon", none.ok === false && /ログイン/.test(none.say ?? ""), "合言葉が無いのに、ログインのことを言わない");
    calls.length = 0;
    const threw = await sendSticky4(async () => { throw new Error("x"); }, { theme: "shorts-idea", text: "てすと" });
    ok("anon", calls.length === 0 && threw.ok === false, "合言葉の取り直しが落ちたのに、口を呼んだ");
    /* 待っても来ない: 待つ上限だけを早回しする */
    globalThis.setTimeout = (f, ms, ...a) => slow(f, ms >= 10_000 ? 1 : ms, ...a);
    const hung = await sendSticky4(() => new Promise(() => {}), { theme: "shorts-idea", text: "てすと" });
    globalThis.setTimeout = slow;
    ok("anon", calls.length === 0 && hung.ok === false && /電波/.test(hung.say), "合言葉が来ないのに、待ち続けるか口を呼んだ");
    calls.length = 0;
    const got = await sendSticky4(async () => "TOKEN", { theme: "shorts-idea", text: "てすと" });
    ok("anon", got.ok === true && got.perk === true && calls.length === 1, `合言葉があるのに、1回で貼れない（${calls.length} 回）`);
    ok("anon", /Bearer TOKEN/.test(JSON.stringify(calls[0]?.[1]?.headers ?? {})), "合言葉を付けずに送った");
  } finally {
    globalThis.setTimeout = slow;
    [globalThis.fetch] = kept;
  }

  /* say */
  for (const code of refusals(swap.get(API) ?? read(API))) {
    ok("say", Object.hasOwn(SAID4, code), `口の断り「${code}」に、画面の字が無い`);
    const kind = code === "secret" ? ',"kind":"card"' : "";
    const s = stickySay4(new Error(`400 {"error":"${code}"${kind}}`));
    ok("say", !!s && s !== "ask" && (code === "internal" || s !== SAID4.internal), `「${code}」が、いつもの1つの字になる`);
  }
  const net = stickySay4(new TypeError("Failed to fetch"));
  ok("say", /電波/.test(net), `届かないのに「${net}」と言う`);
  ok("say", new Set([net, stickySay4(new Error('409 {"error":"theme shut"}')), stickySay4(new Error('401 {"error":"no token"}')), stickySay4(new Error("503 "))]).size === 4, "電波・締め切り・ログイン・口の不調が、同じ字になる");

  /* button */
  const { FusenBand4 } = S.load(FUSEN);
  for (const [face, tip] of Object.entries({ open: { held: false, today: 0 }, held: { held: true, today: 1 }, used: { held: false, today: 1 } })) {
    const html = S.html(S.h(FusenBand4, { tip: { perDay: 1, swept: null, ...tip }, work: 1, onWrite() {} }));
    ok("button", html.includes(`data-fusen="${face}"`), `${face} の顔が出ない`);
    ok("button", (html.match(/<button/g) ?? []).length === 1 && textOf(html.slice(html.indexOf("<button"))).length > 0, `${face} の顔に、書くボタンが無い`);
  }

  /* direct */
  const may = new Set([STICKY, `${V4}/api4.ts`]);
  for (const f of files(V4)) {
    const sf = ast(f, swap.get(f) ?? read(f));
    for (const s of sf.statements) {
      if (!ts.isImportDeclaration(s) || s.moduleSpecifier.text !== "@/lib/api" || s.importClause?.isTypeOnly) continue;
      ok("direct", may.has(f), `${f} が \`lib/api.ts\` の口を直に呼ぶ`);
    }
  }
  return bad;
}

await report({
  title: "付箋は、ログインしたままの人の1枚として届き、断りを言い分け、いつでも書ける",
  legs: ["anon", "say", "button", "direct"],
  run,
  least: 40,
  controls: [
    /* 合言葉なしで送る（前の作り） */
    ["anon", "anon", STICKY, "    if (!t) return { ok: false, say: SIGNIN };\n", ""],
    /* 口に断りが1つ増えた・締め切りを、いつもの字で言う */
    ["newrefusal", "say", API, 'res.status(400).json({error: "text too short"});', 'res.status(400).json({error: "text too new"});'],
    ["blur", "say", STICKY, '"theme shut": "この話の付箋は、もう締め切りました。"', '"theme shut": "いま貼れなかった。少し待って、もう一度。"'],
    /* 1回を取ってある人にだけ、ボタンが無い */
    ["nobutton", "button", FUSEN, "      ) : (\n        <button type=\"button\" className=\"fs4-more\"", "      ) : face === \"held\" ? null : (\n        <button type=\"button\" className=\"fs4-more\""],
    /* 画面から島の付箋の口を直に呼ぶ */
    ["direct", "direct", FUSEN, 'import { useAuth } from "@/lib/auth";', 'import { useAuth } from "@/lib/auth";\nimport { postSticky } from "@/lib/api";\nvoid postSticky;'],
  ],
});
