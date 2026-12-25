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
 * | `why` | 特典が付かない訳（口の `perkWhy`）を、そのまま渡す。訳を返さない前の版の口でも、付かなかったと読む。取り置きの1回を持つ人に「もう1枚貼ると」と言わない |
 * | `draft` | 送っているあいだは、板を閉じて開き直しても2枚目を送れない。貼れたら書きかけを空に、貼れなければ残す。閉じたあとの断りは、呼んだ側へ渡す |
 * | `worth` | 貼る前に「もう少し」と言う線（`lib/shortNote.ts` の `worthOf`）が、口の線（`tip4.ts` の `tipWorth4`）と同じ答え |
 * | `form` | 欄の題が送る文に混ざらず、見本はどれも全部の欄が埋まり、特典の付く線を越える。足りないときに次の欄を1つ挙げる |
 * | `real` | 見本の「」の言葉が、その配信の文字起こしに在る。直してほしいところの見本は、実際に出したショート（`content/shorts.ts`）を、ショートの長さの中の秒で指す |
 * | `bare` | 素材が1本も入っていないことを、書く前にいつも言う（持っていない人には道、仕上がりが待っている人には受け取るボタン）。題とボタンが同じことを言う |
 * | `name` | 「名無しさん さん」と重ねない。付箋を書いた人の名を出す面は、「さん」を直に足さず `lib/callName.ts` を通す |
 * | `wall` | みんなの案は公開の付箋の読み口から読み、自分の付箋の印が読めなくても並ぶ。送った字のほかは何も足さない |
 * | `direct` | 島の付箋の口を直に呼ぶのは `sticky4.ts` だけ（`lib/api.ts` を読むのは、ほかに `api4.ts` だけ） |
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SITE, ast, read, report, stage4, stop, textOf, ts, walk } from "./parts4.mjs";

const V4 = "components/game/v4";
const STICKY = `${V4}/sticky4.ts`;
const FUSEN = `${V4}/screens/place/Fusen4.tsx`;
const DRAFT = `${V4}/screens/place/fusenDraft4.ts`;
const CALL = "lib/callName.ts";
const NOTE = "lib/shortNote.ts";
const API = "../functions/src/islandApi.ts";
const TIP = "../functions/src/game/v4/tip4.ts";
/** 見本に使ったショート → 元の配信（`shorts/videos/<配信>/` と `tools/shorts/post/posted.json`） */
const SHORT_FROM = { rVGC150Y3hA: "yk-by7R7iPA" };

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
  const bad = { anon: [], say: [], button: [], why: [], draft: [], worth: [], form: [], real: [], bare: [], name: [], wall: [], direct: [], n: 0 };
  const ok = (l, c, why) => (bad.n++, c || bad[l].push(why));
  const S = stage4({ swap, stub: { "@/lib/auth": { useAuth: () => ({ user: null, token: async () => null }) }, "@/lib/dests": { useDests: () => ({ added: null, read: "wait" }) }, "@/lib/liveStats": { useLimits: () => ({ note: 2000, link: 2048 }) }, "../functions/src/game/v4/serve.ts": {}, "../functions/src/game/v4/studio.ts": {} } });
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
  const { FusenBand4, FusenPad4, thanks4 } = S.load(FUSEN);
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

  /* why: 取り置きの1回があれば、つぎに入れた素材はもう1枚貼らなくても仕上がる */
  for (const w of ["empty", "thin", "used", undefined]) {
    ok("why", !/もう1枚/.test(thanks4(w, true)), `取り置きの1回を持つ人に「${thanks4(w, true)}」と言う`);
    ok("why", /もう1枚/.test(thanks4(w, false)) === (w === "empty" || w === "thin"), `「${w}」のとき「${thanks4(w, false)}」と言う`);
  }

  /* bare: 素材を1本も入れていない人が、入口とみんなの案のどちらから来ても、貼る前に分かる */
  const pad0 = (more) => S.html(S.h(FusenPad4, { dests: [{ id: "shorts-idea", name: "案" }], tab: "write", work: 0, more: 0, perk: true, onClose() {}, onPosted() {}, onFailed() {}, ...more }));
  const get = { word: "できあがりを受け取る", run() {} };
  for (const [who, html, want] of [
    ["素材を1つも持っていない人", pad0({ road: S.h("a", { "data-road": "" }, "道") }), "data-road"],
    ["仕上がりを受け取っていない人", pad0({ fill: get }), get.word],
    ["道もボタンも渡らない人", pad0({}), "素材を入れてから"],
  ]) {
    ok("bare", html.includes('data-fusen-now="0"') && /素材を入れてから貼ると、ぜんぶ仕上がるよ/.test(textOf(html)), `${who}に、素材が入っていないことを貼る前に言わない`);
    ok("bare", html.includes(want), `${who}の板に「${want}」が無い`);
  }
  const wait = textOf(band({}, 0, { fill: get, done: true }));
  ok("bare", /できあがりを受け取って、つぎの素材を入れてね/.test(wait) && !/先に、素材を/.test(wait), `ボタンは「${get.word}」なのに、題が「${wait.slice(0, 24)}」`);
  ok("bare", /できあがりを受け取ってね/.test(thanks4("empty", false, true)) && !/できあがり/.test(thanks4("empty", false)), "編集が終わっていた人に、できあがりが待っていることを言わない");

  /* draft: 送っているあいだに閉じて、開き直す */
  const D = S.load(DRAFT);
  const form0 = { a: "みだし", b: "見せ場", c: "" };
  const later = () => {
    let end;
    const p = new Promise((f) => (end = f));
    return { p, end };
  };
  const padNow = () => S.html(S.h(FusenPad4, { dests: [{ id: "shorts-idea", name: "案" }], tab: "write", work: 2, more: 0, perk: true, onClose() {}, onPosted() {}, onFailed() {} }));
  const submitOf = (html) => /<button type="submit"[^>]*>/.exec(html)?.[0] ?? "";
  for (const [good, back] of [[true, true], [true, false], [false, true], [false, false]]) {
    const at = `${good ? "貼れた" : "貼れなかった"}・板は${back ? "開き直した" : "閉じたまま"}`;
    D.setDraft4({ vals: form0, link: "", sending: false, err: null });
    ok("draft", !!submitOf(padNow()) && !/disabled/.test(submitOf(padNow())), "書いてあるのに、貼るボタンが押せない");
    let sent = 0;
    const w = later();
    const hide = D.showDraft4();
    const first = D.postDraft4(() => (sent++, w.p));
    hide();
    const again = back ? D.showDraft4() : null;
    ok("draft", /disabled/.test(submitOf(padNow())), `${at}: 送っているのに、開き直した板で「貼る」を押せる`);
    const second = D.postDraft4(async () => (sent++, { ok: true, perk: false }));
    w.end(good ? { ok: true, perk: true } : { ok: false, say: "だめ" });
    const [a, b] = [await first, await second];
    ok("draft", sent === 1 && b === null, `${at}: 同じ書きかけを ${sent} 回送った`);
    ok("draft", a?.hidden === !back && a.r.ok === good, `${at}: 板が閉じていたかを、呼んだ側へ正しく渡さない`);
    const d = D.draft4();
    ok("draft", !d.sending && (good ? !d.vals.a : d.vals.a === "みだし"), `${at}: 書きかけが${good ? "残る" : "消える"}か、送っているままになる`);
    ok("draft", d.err === (good || !back ? null : "だめ"), `${at}: 板の中の1行が「${d.err}」`);
    again?.();
  }
  D.setDraft4({ vals: S.load(NOTE).NO_VALS });

  /* name */
  const { callName } = S.load(CALL);
  ok("name", callName("名無しさん") === "名無しさん" && callName("たび") === "たび さん", `「${callName("名無しさん")}」「${callName("たび")}」と呼ぶ`);
  let named = 0;
  for (const f of files("components")) {
    const src = swap.get(f) ?? read(f);
    if (!/\.by\b/.test(src) || !/さん|callName/.test(src)) continue;
    const sf = ast(f, src);
    const by = (e) => /\.by$/.test(e?.getText(sf) ?? "");
    let raw = 0;
    walk(sf, (n) => {
      if (ts.isCallExpression(n) && n.expression.getText(sf) === "callName") named++;
      raw += (ts.isTemplateSpan(n) && by(n.expression) && /^\s*さん/.test(n.literal.text)) ||
        (ts.isJsxText(n) && /^\s*さん/.test(n.text) && n.parent.children?.some((c, i, all) => all[i + 1] === n && ts.isJsxExpression(c) && by(c.expression)));
    });
    ok("name", !raw, `${f} が、書いた人の名に「さん」を直に足す`);
  }
  ok("name", named >= 4, `付箋の名前を \`callName\` で出す面が ${named} か所しか無い`);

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
    "ａｂｃｄ".repeat(5) + "。" + "ｱｲｳｴ".repeat(3),
    "海外のきれいな街のショート動画を、もっとたくさん作ってくれたらうれしいです",
    "おもしろい動画をこれからも作ってほしいです、楽しみに待っています,どうぞよろしく",
  ];
  /* 読点があるだけの長いひとことに、特典を付けない（2026-12-25 の審査で付いた） */
  for (const t of line.slice(-2)) ok("worth", !tipWorth4(t) && !N.worthOf(t), `読点だけの1文「${t.slice(0, 16)}…」で足りると答える`);
  const forms = ["shorts", "shorts-idea", "shorts-improvement-idea"].map((id) => [id, N.shortFormOf(id)]);
  for (const [i, t] of [...line, ...forms.flatMap(([, f]) => f.samples.map((s) => N.composeShort(f, s)))].entries()) ok("worth", N.worthOf(t) === tipWorth4(t), `${i + 1} 番目の文で、画面は「${N.worthOf(t) ? "足りる" : "足りない"}」、口は「${tipWorth4(t) ? "足りる" : "足りない"}」`);
  ok("worth", line.some(tipWorth4) && !line.every(tipWorth4), "通る文と通らない文の両方で比べていない");
  for (const id of ["travel", "shortstop", ""]) ok("form", N.shortFormOf(id) === null, `ショートでない宛先「${id}」に、ショートの欄を出す`);
  for (const [id, f] of forms) {
    ok("form", !!f?.samples.length, `${id} に見本が無い`);
    for (const [i, s] of f.samples.entries()) {
      const t = N.composeShort(f, s);
      ok("form", f.fields.every((x) => s[x.key].trim().length >= 12) && /^[\w-]{11}$/.test(s.video) && !!s.alt, `${id} の見本${i + 1}に、埋まっていない欄がある`);
      ok("form", !t.includes("|") && f.fields.every((x) => s.cut[x.key].map((l) => l.join("")).join("\n") === s[x.key]), `${id} の見本${i + 1}の句をつないでも、元の文にならない`);
      ok("form", tipWorth4(t), `${id} の見本${i + 1}のとおりに書いても、特典が付かない`);
    }
    ok("form", N.composeShort(f, N.NO_VALS) === "", `${id}: 何も書いていないのに、題だけが送られる`);
    ok("form", N.composeShort(f, { a: " みだし ", b: "", c: "" }) === "みだし", `${id}: 空の欄の題が、送る文に混ざる`);
    ok("form", N.nextField(f, { ...N.NO_VALS, a: "みだし" })?.key === "b", `${id}: 足りないときに、次の空いた欄を挙げない`);
    ok("form", N.nextField(f, f.samples[0]) === null, `${id}: 足りているのに、まだ足せと言う`);
  }

  /* real: 見本の言葉と動画 */
  const root = join(SITE, "..");
  const scripts = (id) =>
    readdirSync(join(root, "streams"), { recursive: true })
      .filter((f) => String(f).endsWith(`_${id}.transcript.txt`))
      .map((f) => readFileSync(join(root, "streams", String(f)), "utf8").replace(/\[[\d:]+\]|‹[\d:]+›|\s/g, ""));
  const { SHORTS } = S.load("content/shorts.ts");
  const out = new Set(Object.values(SHORTS).flat().map((x) => x.id));
  for (const [id, f] of forms.slice(1)) {
    const fix = /improve/.test(id);
    for (const [i, s] of f.samples.entries()) {
      ok("real", out.has(s.video) === fix, `${id} の見本${i + 1}の動画が、${fix ? "出したショートでない" : "配信でない"}`);
      if (fix) ok("real", s.at > 0 && s.at < 60 && N.clockOf(s.at) === `${s.at}秒ごろ`, `${id} の見本${i + 1}が、ショートの中の秒を指していない（${N.clockOf(s.at)}）`);
      /* 本人の言葉は「配信の「…」」か、案の欄の「…」。題とショートの字は文字起こしに無い */
      const said = fix ? [...s.c.matchAll(/配信の「([^」]+)」/g)] : [...s.b.matchAll(/「([^」]+)」/g)];
      const from = scripts(fix ? SHORT_FROM[s.video] : s.video);
      ok("real", from.length === 1 && said.length > 0, `${id} の見本${i + 1}の、文字起こしか本人の言葉が無い`);
      for (const [, q] of said) ok("real", from.some((t) => t.includes(q)), `${id} の見本${i + 1}の「${q}」が、文字起こしに無い`);
    }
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
  legs: ["anon", "say", "button", "why", "draft", "worth", "form", "real", "bare", "name", "wall", "direct"],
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
    ["heldmore", "why", FUSEN, '!held && why === "empty"', 'why === "empty"'],
    /* 送っている印を見ずに送る・開き直した板で押せる・閉じたあとの断りを板の中にだけ置く・貼れても書きかけを残す */
    ["resend", "draft", DRAFT, "  if (now.sending) return null;\n", ""],
    ["pushagain", "draft", FUSEN, '<button type="submit" className="u4-btn" disabled={sending}>', '<button type="submit" className="u4-btn">'],
    ["unseen", "draft", DRAFT, "const hidden = !shown;", "const hidden = false;"],
    ["keepdraft", "draft", DRAFT, "{ sending: false, vals: NO_VALS, link: \"\" }", "{ sending: false }"],
    /* 「さん」を重ねる・面が直に足す */
    ["sansan", "name", CALL, 'name.trimEnd().endsWith("さん") ? name : ', ""],
    ["rawsan", "name", "components/live/Notes.tsx", "{callName(n.by)}", "{n.by} さん"],
    /* 読点でも分ける（口と画面の片方だけ） */
    ["comma", "worth", NOTE, "[\\n。!?※→]", "[\\n。、,!?※→]"],
    /* 口の線だけを動かした・画面の線だけを動かした */
    ["lineserver", "worth", TIP, "export const TIP_LETTERS4 = 30;", "export const TIP_LETTERS4 = 31;"],
    ["linesite", "worth", NOTE, "letters(said) >= 30 && parts.length >= 2", "letters(said) >= 30"],
    /* 見本の欄が1つ空いた・空の欄の題まで送る */
    ["hollow", "form", NOTE, 'c: "海外の景色が|好きな人。|空の色だけで、|指が止まる。",', 'c: "",'],
    ["leads", "form", NOTE, "    .filter((x) => x.t)\n", ""],
    /* 文字起こしに無い言葉・配信の時刻を、ショートの見本に使う（前の見本） */
    ["unsaid", "real", NOTE, "なってて|美味しい」の声", "なっとって|うまい」の声"],
    ["hour", "real", NOTE, "at: 25,", "at: 3594,"],
    /* 素材を持っていない人に何も言わない（前の作り）・題とボタンがずれる（前の作り） */
    ["quiet", "bare", FUSEN, ") : perk ? (", ") : perk && (work || fill) ? ("],
    ["split", "bare", FUSEN, 'face === "empty" && done ? DONE4', 'face === "used" && done ? DONE4'],
    /* 自分の印が読めないと、みんなの案まで読めない */
    ["wallmine", "wall", STICKY, "    .catch(() => new Set<string>());", ";"],
    /* 画面から島の付箋の口を直に呼ぶ */
    ["direct", "direct", FUSEN, 'import { useAuth } from "@/lib/auth";', 'import { useAuth } from "@/lib/auth";\nimport { postSticky } from "@/lib/api";\nvoid postSticky;'],
  ],
});
