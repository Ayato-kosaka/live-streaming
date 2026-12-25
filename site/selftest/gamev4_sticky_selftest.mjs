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
 * | `button` | 入口の4つの顔（まだ・空・取ってある・使った）のどれにも「みんなの案」と、次にすることのボタンが在る。空の顔は、書く板でなく素材の道へ導く |
 * | `why` | 特典が付かない訳（口の `perkWhy`）を、そのまま渡す。訳を返さない前の版の口でも、付かなかったと読む |
 * | `worth` | 貼る前に「もう少し」と言う線（`lib/shortNote.ts` の `worthOf`）が、口の線（`tip4.ts` の `tipWorth4`）と同じ答え |
 * | `form` | 欄の題が送る文に混ざらず、見本はどれも全部の欄が埋まり、特典の付く線を越える。足りないときに次の欄を1つ挙げる |
 * | `wall` | みんなの案は公開の付箋の読み口から読み、自分の付箋の印が読めなくても並ぶ。送った字のほかは何も足さない |
 * | `direct` | 島の付箋の口を直に呼ぶのは `sticky4.ts` だけ（`lib/api.ts` を読むのは、ほかに `api4.ts` だけ） |
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { SITE, ast, read, report, stage4, stop, textOf, ts, walk } from "./parts4.mjs";

const V4 = "components/game/v4";
const STICKY = `${V4}/sticky4.ts`;
const FUSEN = `${V4}/screens/place/Fusen4.tsx`;
const NOTE = "lib/shortNote.ts";
const API = "../functions/src/islandApi.ts";
const TIP = "../functions/src/game/v4/tip4.ts";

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
  const bad = { anon: [], say: [], button: [], why: [], worth: [], form: [], wall: [], direct: [], n: 0 };
  const ok = (l, c, why) => (bad.n++, c || bad[l].push(why));
  const S = stage4({ swap, stub: { "@/lib/auth": { useAuth: () => ({ user: null, token: async () => null }) }, "@/lib/dests": { useDests: () => ({ added: null, read: "wait" }) }, "../functions/src/game/v4/serve.ts": {}, "../functions/src/game/v4/studio.ts": {} } });
  const { sendSticky4, stickySay4, readWall4, SAID4 } = S.load(STICKY);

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

    /* why: 口の答えの訳をそのまま渡す。前の版の口（訳なし）は、付かなかったとだけ読む */
    const said = async (body) => ((globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ note: {}, ...body }), text: async () => "" })), sendSticky4(async () => "TOKEN", { theme: "shorts-idea", text: "てすと" }));
    for (const w of ["empty", "thin", "used"]) {
      const r = await said({ perkWhy: w });
      ok("why", r.ok && r.perk === false && r.why === w, `口が「${w}」と言うのに、画面へ「${r.why}」と渡す`);
    }
    const old = await said({});
    ok("why", old.ok && old.perk === false && old.why === undefined, "訳を返さない前の版の口で、特典が付いたことになる");

    /* wall: 公開の読み口・自分の印・印が読めないとき */
    const seen = [];
    const wallOf = async (mineOk) => {
      globalThis.fetch = async (url) => {
        const u = String(url);
        seen.push(u);
        const me = /mine|\/me\//.test(u);
        if (me && !mineOk) throw new TypeError("Failed to fetch");
        return { ok: true, status: 200, json: async () => ({ notes: me ? [{ id: "b" }] : [{ id: "a" }, { id: "b" }] }), text: async () => "" };
      };
      return readWall4(async () => "TOKEN", "shorts-idea");
    };
    const w1 = await wallOf(true);
    ok("wall", seen.some((u) => /\/stickies\?.*theme=shorts-idea/.test(u)), "その宛先の付箋を、公開の読み口から読んでいない");
    ok("wall", w1?.notes.length === 2 && w1.mine.has("b") && !w1.mine.has("a"), "自分の付箋の印が合わない");
    const w2 = await wallOf(false);
    ok("wall", w2?.notes.length === 2 && w2.mine.size === 0, "自分の付箋の印が読めないと、みんなの案まで出ない");
    globalThis.fetch = async () => { throw new TypeError("Failed to fetch"); };
    ok("wall", (await readWall4(async () => null, "shorts-idea")) === null, "読めなかったのに、0枚と同じに見せる");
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
  const band = (tip, work, more = {}) => S.html(S.h(FusenBand4, { tip: { perDay: 1, swept: null, held: false, today: 0, ...tip }, work, onWrite() {}, onSee() {}, ...more }));
  const fill = { word: "素材を選ぶ", run() {} };
  const has = (html, k) => (html.match(new RegExp(`data-fusen-${k}`, "g")) ?? []).length === 1;
  for (const [face, html] of [
    ["open", band({}, 2)],
    ["empty", band({}, 0, { fill })],
    ["held", band({ held: true, today: 1 }, 0)],
    ["used", band({ today: 1 }, 2)],
    ["used", band({ today: 1 }, 0)],
  ]) {
    ok("button", html.includes(`data-fusen="${face}"`), `${face} の顔が出ない`);
    ok("button", has(html, "see"), `${face} の顔に、みんなの案を見るボタンが無い`);
    ok("button", has(html, "go") && textOf(html.slice(html.indexOf("data-fusen-go"))).length > 0, `${face} の顔に、次にすることのボタンが無い`);
  }
  const none = band({}, 0, { fill });
  ok("button", none.includes("素材を選ぶ") && !none.includes("付箋を貼る<") && /先に、素材を入れてね/.test(textOf(none)), "編集所が空なのに、書く板へ誘う");
  const road = band({}, 0, { road: S.h("a", { "data-road": "" }, "道") });
  ok("button", road.includes("data-road") && !has(road, "go"), "素材を1つも持っていない人に、手に入る所への道が無い");

  /* worth・form */
  const N = S.load(NOTE);
  const { tipWorth4 } = S.load(TIP);
  const line = [
    "",
    "ひとこと",
    "あ".repeat(29) + "。" + "いうえお",
    "あ".repeat(15) + "。" + "い".repeat(14),
    "あ".repeat(15) + "。" + "い".repeat(15),
    "あ".repeat(60),
    "あ".repeat(40) + "。はい。",
    "見せ場：" + "あ".repeat(26) + "\nいうえお",
    "見せ場：" + "あ".repeat(24) + "\n※いうえ",
    "あ".repeat(20) + "\nhttps://example.com/abcdefghijklmnopqrstuvwxyz",
    "気になったところ：" + "あ".repeat(12) + "\nこうしてほしい：" + "い".repeat(12),
    "！？！？".repeat(20),
    "ａｂｃｄ".repeat(5) + "、" + "ｱｲｳｴ".repeat(3),
  ];
  const forms = ["shorts", "shorts-idea", "shorts-improvement-idea"].map((id) => [id, N.shortFormOf(id)]);
  for (const [i, t] of [...line, ...forms.flatMap(([, f]) => f.samples.map((s) => N.composeShort(f, s)))].entries()) ok("worth", N.worthOf(t) === tipWorth4(t), `${i + 1} 番目の文で、画面は「${N.worthOf(t) ? "足りる" : "足りない"}」、口は「${tipWorth4(t) ? "足りる" : "足りない"}」`);
  ok("worth", line.some(tipWorth4) && !line.every(tipWorth4), "通る文と通らない文の両方で比べていない");
  for (const id of ["travel", "shortstop", ""]) ok("form", N.shortFormOf(id) === null, `ショートでない宛先「${id}」に、ショートの欄を出す`);
  for (const [id, f] of forms) {
    ok("form", !!f?.samples.length, `${id} に見本が無い`);
    for (const [i, s] of f.samples.entries()) {
      const t = N.composeShort(f, s);
      ok("form", f.fields.every((x) => s[x.key].trim().length >= 12) && /^[\w-]{11}$/.test(s.video) && !!s.alt, `${id} の見本${i + 1}に、埋まっていない欄がある`);
      ok("form", tipWorth4(t), `${id} の見本${i + 1}のとおりに書いても、特典が付かない`);
    }
    ok("form", N.composeShort(f, N.NO_VALS) === "", `${id}: 何も書いていないのに、題だけが送られる`);
    ok("form", N.composeShort(f, { a: " みだし ", b: "", c: "" }) === "みだし", `${id}: 空の欄の題が、送る文に混ざる`);
    ok("form", N.nextField(f, { ...N.NO_VALS, a: "みだし" })?.key === "b", `${id}: 足りないときに、次の空いた欄を挙げない`);
    ok("form", N.nextField(f, f.samples[0]) === null, `${id}: 足りているのに、まだ足せと言う`);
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
  legs: ["anon", "say", "button", "why", "worth", "form", "wall", "direct"],
  run,
  least: 100,
  controls: [
    /* 合言葉なしで送る（前の作り） */
    ["anon", "anon", STICKY, "    if (!t) return { ok: false, say: SIGNIN };\n", ""],
    /* 口に断りが1つ増えた・締め切りを、いつもの字で言う */
    ["newrefusal", "say", API, 'res.status(400).json({error: "text too short"});', 'res.status(400).json({error: "text too new"});'],
    ["blur", "say", STICKY, '"theme shut": "この話の付箋は、もう締め切りました。"', '"theme shut": "いま貼れなかった。少し待って、もう一度。"'],
    /* 1回を取ってある人にだけ、書くボタンが無い・空でも書く板へ誘う（前の作り）・みんなの案が無い */
    ["nobutton", "button", FUSEN, "        {main ? (", "        {main && face !== \"held\" ? ("],
    ["emptywrite", "button", FUSEN, 'const main = face === "empty" ? fill : { word: f.act, run: onWrite };', 'const main = { word: f.act || "付箋を貼る", run: onWrite };'],
    ["nosee", "button", FUSEN, ' data-fusen-see="" onClick={onSee}>', ' hidden onClick={onSee}>'],
    /* 付かない訳を落とす・訳の無い答えを特典が付いたと読む */
    ["nowhy", "why", STICKY, "perk: r.perk === true, why: r.perkWhy", "perk: r.perk === true"],
    ["oldperk", "why", STICKY, "perk: r.perk === true, why: r.perkWhy", "perk: !r.perkWhy, why: r.perkWhy"],
    /* 口の線だけを動かした・画面の線だけを動かした */
    ["lineserver", "worth", TIP, "export const TIP_LETTERS4 = 30;", "export const TIP_LETTERS4 = 31;"],
    ["linesite", "worth", NOTE, "letters(said) >= 30 && parts.length >= 2", "letters(said) >= 30"],
    /* 見本の欄が1つ空いた・空の欄の題まで送る */
    ["hollow", "form", NOTE, 'c: "海外の景色が好きな人。空の色だけで、指が止まる。",', 'c: "",'],
    ["leads", "form", NOTE, "    .filter((x) => x.t)\n", ""],
    /* 自分の印が読めないと、みんなの案まで読めない */
    ["wallmine", "wall", STICKY, "    .catch(() => new Set<string>());", ";"],
    /* 画面から島の付箋の口を直に呼ぶ */
    ["direct", "direct", FUSEN, 'import { useAuth } from "@/lib/auth";', 'import { useAuth } from "@/lib/auth";\nimport { postSticky } from "@/lib/api";\nvoid postSticky;'],
  ],
});
