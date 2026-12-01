/**
 * **支払いの画面から戻ってきたとき、口が「記録に入った」と答えるまで「届いた」と言わないか。
 * 打ちかけが読み直しで残るか。「払う」を続けて押しても、支払いの画面を頼むのは1回か。**
 *
 *     node site/selftest/tipback_selftest.mjs
 *     # 0=通った / 1=食い違った / 2=数えるものが無い
 *
 * ## なぜ要るか（#1469・決定の記録 0023）
 *
 * 前の画面は、戻り先の `?done=1` だけで「届きました」を出していた。`done=1` は Stripe が付けて返す字で、
 * 記録に入ったことは何も言っていない。あやとの言葉:「支払ったのに登録されない…はサービスの信用を崩壊させます」
 * 「単なるアニメーションの終了をもって、決済完了やお届け完了と判定しないでください」。
 * いまは戻り先の `session` で `GET /tip/status` に聞き、答えで紙を出す（`components/tip/back.ts`・`TipBack.tsx`）。
 *
 * **型も巡回も通るまま壊れる**（どの紙も同じ型の JSX を返す・聞き直しの回数は型に出ない）ので、
 * 実物を描いて字で見て、聞き直しは偽の口と止まらない時計で回す。
 *
 * ## どう見るか
 *
 * 本物の `TipDesk.tsx` / `TipBack.tsx` / `back.ts` / `api.ts`（と、それが読む部品）を TypeScript で
 * その場で JS にして、`react-dom/server` で HTML に描く。差し替えるのは外へ出るものだけ:
 *
 * | 差し替え | なぜ |
 * | --- | --- |
 * | `@/lib/auth` の `useAuth` | 筋書きごとの「いまの自分」を渡す（Firebase を起こさない） |
 * | `@/lib/liveStats` | `/state` を取りに行かない |
 * | `api.ts` の `useTipLimits`・`postTipCheckout` | 幅は描く前に渡す。支払いの画面を頼んだ回数と中身を数える（ほかは本物） |
 * | `sessionStorage` | 打ちかけの置き場。Node には無いので、同じ口の箱を置く |
 * | `next/navigation`・`next/link` | Next の外で描くため。問い（`?session=…`）は筋書きごとに渡す |
 *
 * 書き出した HTML の描き方では効果（`useEffect`）が走らず、描いたあとの `setState` は何もしない。
 * だから「押した」は、**描いたときに部品へ渡った押しどころ（`onPay`・`onYen`）を、描いたあとに直に呼ぶ**。
 * 最終確認の紙を描くために、TipDesk の `useState("form")` だけを `"check"` から始める（6章）。
 *
 * ## 対照（`docs/island-standards.md` §15）
 *
 * **毎回いっしょに**、本物をわざと崩した写し（`BREAKS`）で自分を回し直し、狙った行が赤くなるかを見る。
 * 前の形（`done=1` だけで届いたと出す）・聞かずに届いたと出す・聞き直しの上限を外す・知らない答えを届いたことにする・
 * 字を入れ替える・呼び名を面に直に書く・打ちかけを控えない／読まない／早く捨てる・連打を止めない・合言葉を押すたびに作る、の12本と、
 * 面の作り直し（#1478・#1480）で足した守りの4本（確認の紙で道のりを進めない・最終確認から届くものの断りを外す・
 * 取り消しの条件から返金のときを外す・動きを減らす設定の塊を外す）と、「動画で見る」の3本（端末にかかわらず決まった順で出す・
 * 出したときに読みはじめる・畳んであるあいだも描く）。
 *
 * ## 面の作り直しで足した守り（7章。#1478・#1480）
 *
 * - **いまの段が道のりに出る**: 入っていない →「ログイン」、金額の紙 →「金額」、メッセージを書いた →「メッセージ」、
 *   最終確認 →「確認」、戻ってきた紙は字ごと（`components/tip/route.ts` の `spotOf`）。どの紙にも「困ったときはこちら」
 * - **最終確認で、払う額・届くもの（提供するサービス）・払いかた・取り消しの条件が出る**
 * - **動きを減らす設定で、面の中は何も動かない**: `app/tip/tip.css` の `@media (prefers-reduced-motion: reduce)` が
 *   面の中のすべて（`.tip-page *`）の動きを外し、面（`app/tip/page.tsx`）が `.tip-page` で包んでいる。
 *   動いている数が本当に0かは、効果が走るブラウザで `tools/tip/tip_screens.mjs` が数える
 * - **「困ったときはこちら」の「動画で見る」**（`TipHowto.tsx`）: 開いた人の端末の1本が先（`help.ts` の `howtoOrder`）・
 *   畳んであるあいだは `<video>` を描かない・描いても `preload="none"` とポスターで押すまで読まない・
 *   `site/public/tip/howto/` に4本（1本 2MB まで）とポスターが在る
 */

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SELF = fileURLToPath(import.meta.url);
/** 対照のとき、どれを崩しているか（`BREAKS` の番号）。立っていなければ本物 */
const BREAK = process.env.TIPBACK_BREAK ?? "";

let OK = 0;
let BAD = 0;
const check = (name, ok, why = "") => {
  if (ok) {
    OK += 1;
    console.log(`  ok   ${name}`);
  } else {
    BAD += 1;
    console.log(`  NG   ${name}${why ? `  — ${why}` : ""}`);
  }
};
const nothing = (why) => {
  console.log(`\n数えるものが無い: ${why}`);
  process.exit(2);
};

const DESK = "components/tip/TipDesk.tsx";
const BACK_TSX = "components/tip/TipBack.tsx";
const BACK_TS = "components/tip/back.ts";
const API = "components/tip/api.ts";
const ROUTE = "components/tip/route.ts";
const CHECK = "components/tip/TipCheck.tsx";
const CSS = "app/tip/tip.css";
const HELP_TS = "components/tip/help.ts";
const HOWTO_TSX = "components/tip/TipHowto.tsx";

/** [名前, [[崩すファイル（site からの道）, 探す字, 置き換える字], …], 赤くなってほしい行] */
const BREAKS = [
  [
    "done=1 だけで届いたと出す（前の形）",
    [
      [DESK, 'import TipBack from "./TipBack";', 'import TipBack, { TipBackView } from "./TipBack";'],
      [DESK, "  if (session) {\n", '  if (useSearchParams().get("done") === "1") return <TipBackView view="recorded" />;\n  if (session) {\n'],
    ],
    "done=1 だけでは、届いたと出さない",
  ],
  [
    "session が付いていれば、聞かずに届いたと出す",
    [
      [DESK, 'import TipBack from "./TipBack";', 'import { TipBackView } from "./TipBack";'],
      [DESK, "return <TipBack key={session} session={session} />;", 'return <TipBackView view="recorded" />;'],
    ],
    "でたらめの session で戻っても、届いたと出さない（まず「確認しています」）",
  ],
  [
    "聞き直しの上限を外す",
    [[BACK_TS, "    if (i >= waits.length) {", "    if (i >= 1000) {"]],
    "答えが来ないままなら、約1分で「確かめられない」に替える",
  ],
  [
    "知らない答えを届いたことにする",
    [[BACK_TS, '|| "retry";\n  } catch', '|| "recorded";\n  } catch']],
    "知らない state は聞き直す（届いたことにしない）",
  ],
  [
    "404 を聞き直し続ける",
    [[BACK_TS, '  if (a === "missing") return "unknown";\n', ""]],
    "404 は聞き直さず、すぐ「確かめられない」",
  ],
  [
    "お届けの途中を「確認しています」と同じ字にする",
    [[BACK_TSX, 'processing: [`${TIP_NAME}を`, "お届けしています！"],', 'processing: ["お支払いを", "確認しています。"],']],
    "processing: 「ちゅ～るをお届けしています！」",
  ],
  [
    "呼び名を面に直に書く",
    [[BACK_TSX, 'recorded: [`${TIP_NAME}が`,', 'recorded: ["ちゅ～るが",']],
    "呼び名は content/tip.ts の1か所から引く（面に字で書かない）",
  ],
  [
    "打つたびに控えない（前の形）",
    [[DESK, "  const edit = useCallback((d: Draft) => {\n    keepDraft(d);\n", "  const edit = useCallback((d: Draft) => {\n"]],
    "額を打ったら、打ちかけに控える",
  ],
  [
    "開いたときに打ちかけを読まない",
    [[DESK, "useState<Draft | null>(readDraft)", "useState<Draft | null>(null)"]],
    "読み直しても、打ちかけの額とメッセージが残る",
  ],
  [
    "届く前に打ちかけを捨てる",
    [[BACK_TSX, '  if (v === "recorded") keepDraft(null);', "  keepDraft(null);"]],
    "届いたときだけ打ちかけを捨てる（ほかの紙では残す）",
  ],
  [
    "連打を止めない",
    [[API, "      if (busy) return;\n", ""]],
    "5回続けて押しても、支払いの画面を頼むのは1回",
  ],
  [
    "合言葉を押すたびに作る",
    [[DESK, "attempt.current = attempt.current ?? newAttempt();", "attempt.current = newAttempt();"]],
    "答えが来ずに押し直しても、同じ合言葉を送る",
  ],
  [
    "確認の紙でも道のりを金額のまま出す",
    [[ROUTE, "return o.sending ? { now: 4, done: 4 } : { now: 3, done: 3 };", "return { now: 1, done: 1 };"]],
    "段: 最終確認の紙 → 道のりは「確認」",
  ],
  [
    "最終確認から、配信していないときは出ないことを外す",
    [[CHECK, '"配信していないときは",\n                "出ません。",\n', ""]],
    "最終確認に、届くもの（アラート・チャット・配信していないときは出ない・物の発送は無い）",
  ],
  [
    "取り消しの条件から、返金するときを外す",
    [[CHECK, '"確かめて返金します。"', '"確かめます。"']],
    "最終確認に、取り消しの条件（取り消せない・返金するとき）",
  ],
  [
    "動きを減らす設定の塊を外す",
    [[CSS, "  .tip-page *,\n  .tip-page *::before,\n  .tip-page *::after {", "  .tip-nothing {"]],
    "動きを減らす設定で、面の中の動きを全部外す（tip.css の塊と、面の .tip-page）",
  ],
  [
    "端末別の動画を、開いた人の端末にかかわらず決まった順で出す",
    [[HELP_TS, "  return [first, ...HOWTO_DEVICES.filter((d) => d !== first)];", "  return [...HOWTO_DEVICES];"]],
    "動画で見る: 開いた人の端末の1本を先に（iPhone・Android・LINE・パソコン・Android の LINE・Mac と名乗る iPad）・4本とも並ぶ",
  ],
  [
    "端末別の動画を、出したときに読みはじめる",
    [[HOWTO_TSX, '      preload="none"\n', '      preload="auto"\n']],
    "動画で見る: 畳んであるあいだは動画を描かない・開いても押すまで読まない（preload none・ポスター・その場で再生・操作つき）",
  ],
  [
    "畳んであるあいだも動画を描く",
    [[HOWTO_TSX, "{open && <HowtoBody />}", "<HowtoBody />"]],
    "動画で見る: 畳んであるあいだは動画を描かない・開いても押すまで読まない（preload none・ポスター・その場で再生・操作つき）",
  ],
];

/* ===================================================================
   本物の部品を、その場で JS にして読む
   =================================================================== */

const siteRequire = createRequire(join(SITE, "package.json"));
for (const m of ["typescript", "react", "react-dom/server"]) {
  try {
    siteRequire.resolve(m);
  } catch {
    nothing(`site/node_modules に ${m} が無い（site の npm ci がまだ）`);
  }
}
const ts = siteRequire("typescript");
const React = siteRequire("react");
const { renderToStaticMarkup } = siteRequire("react-dom/server");

const broken = BREAK !== "" ? BREAKS[Number(BREAK)] : null;
if (BREAK !== "" && !broken) nothing(`TIPBACK_BREAK=${BREAK} は表に無い`);

/* ---- 打ちかけの置き場（sessionStorage と同じ口） ---- */
const store = new Map();
globalThis.sessionStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => void store.set(k, String(v)),
  removeItem: (k) => void store.delete(k),
  clear: () => store.clear(),
};

/** 筋書きごとの「いまの自分」・問い・幅 */
let auth = null;
let query = "";
let limits = { st: "wait" };
/** 支払いの画面を頼んだ回 */
let posts = [];
/** 頼んだときの返事（筋書きごとに替える） */
let postAnswer = () => Promise.resolve({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_fake" });
/** TipDesk の `useState("form")` を `"check"` から始めるか（6章） */
let startAtCheck = false;
/** 描いたときに部品へ渡った押しどころ */
let formProps = null;
let checkProps = null;

const cache = new Map();

/** `@/…` と相対の道を、site の中のファイルに解く */
function fileOf(id, from) {
  const base = id.startsWith("@/") ? join(SITE, id.slice(2)) : resolve(dirname(from), id);
  for (const ext of ["", ".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    const p = base + ext;
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  return null;
}

/** 崩す対照のとき、そのファイルの字を差し替える */
function breakIn(file, src) {
  if (!broken) return src;
  for (const [f, from, to] of broken[1]) {
    if (file !== join(SITE, f)) continue;
    if (!src.includes(from)) nothing(`崩す字が ${f} に無い: ${from.slice(0, 60)}`);
    src = src.replace(from, to);
  }
  return src;
}

/** 本物の api.ts（幅と、支払いの画面を頼むところだけ差し替える） */
const apiFile = join(SITE, API);
const FAKES = {
  "@/lib/auth": () => ({
    useAuth: () => auth,
    readySignIn: () => Promise.resolve({}),
    withRead: (p) => p,
  }),
  "@/lib/liveStats": () => ({ loadState: () => new Promise(() => {}), reloadState: () => new Promise(() => {}) }),
  [apiFile]: () => ({
    ...load(apiFile),
    useTipLimits: () => [limits, () => {}],
    postTipCheckout: (yen, message, attempt, token) => {
      posts.push({ yen, message, attempt, token });
      return postAnswer();
    },
  }),
  "next/navigation": () => ({ useSearchParams: () => new URLSearchParams(query) }),
  "next/link": () => ({
    __esModule: true,
    default: ({ href, children, prefetch: _p, replace: _r, ...rest }) => React.createElement("a", { href, ...rest }, children),
  }),
};

/** TipDesk だけに渡す react。**`useState("form")` を `"check"` から始められる**ほかは本物 */
const reactForDesk = {
  ...React,
  useState: (init) => React.useState(init === "form" && startAtCheck ? "check" : init),
};

/** 押しどころを拾うための、本物の部品の包み（描くのは本物） */
const capture = (file, keep) => () => {
  const real = load(file).default;
  return {
    __esModule: true,
    default: (props) => {
      keep(props);
      return React.createElement(real, props);
    },
  };
};
FAKES[join(SITE, "components/tip/TipForm.tsx")] = capture(join(SITE, "components/tip/TipForm.tsx"), (p) => (formProps = p));
FAKES[join(SITE, "components/tip/TipCheck.tsx")] = capture(join(SITE, "components/tip/TipCheck.tsx"), (p) => (checkProps = p));

/** 1ファイルを JS にして読む。**崩す対照のときは、そのファイルの字を差し替えてから** */
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  const src = breakIn(file, readFileSync(file, "utf8"));
  const js = ts.transpileModule(src, {
    fileName: file,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText;
  const mod = { exports: {} };
  cache.set(file, mod);
  const req = (id) => {
    if (FAKES[id]) return FAKES[id]();
    if (id === "react" && file === join(SITE, DESK)) return reactForDesk;
    if (id.startsWith("@/") || id.startsWith(".")) {
      const f = fileOf(id, file);
      if (!f) throw new Error(`${file} が読む ${id} が見つからない`);
      if (FAKES[f]) return FAKES[f]();
      if (/\.css$/.test(f)) return {};
      return load(f);
    }
    return siteRequire(id);
  };
  new Function("require", "exports", "module", js)(req, mod.exports, mod);
  return mod.exports;
}

for (const f of [DESK, BACK_TSX, BACK_TS, API, "content/tip.ts"]) if (!existsSync(join(SITE, f))) nothing(`site/${f} が無い`);
const TipDesk = load(join(SITE, DESK)).default;
const { TipBackView, SAY, landed } = load(join(SITE, BACK_TSX));
const back = load(join(SITE, BACK_TS));
const api = load(apiFile);
const { TIP_NAME } = load(join(SITE, "content/tip.ts"));
if (typeof TipDesk !== "function" || typeof TipBackView !== "function" || !SAY || typeof landed !== "function")
  nothing("TipDesk / TipBackView / SAY / landed を取り出せない（名前が変わった？）");
if (typeof back.followTip !== "function" || typeof back.askTipStatus !== "function") nothing("back.ts の followTip / askTipStatus が無い");
if (typeof api.makeGate !== "function" || typeof api.readDraft !== "function") nothing("api.ts の makeGate / readDraft が無い");
if (typeof TIP_NAME !== "string" || !TIP_NAME) nothing("content/tip.ts の TIP_NAME が無い");

const DRAFT_KEY = "ayato-island-tip-draft";
const textOf = (html) => html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

/** 依頼の字そのもの（#1469）。呼び名だけ定数から */
const WORDS = {
  checking: "お支払いを確認しています。",
  processing: `${TIP_NAME}をお届けしています！`,
  recorded: `${TIP_NAME}が届きました！応援ありがとうございます。`,
  unknown: "お届け状況を確認できていません。もう一度お支払いせず、確認ボタンを押してください。",
};
const RECORDED = WORDS.recorded;

/* ===================================================================
   筋書き
   =================================================================== */

const USER = { uid: "u1", name: "にせものアカウント" };
const ME = { uid: "u1", name: "にせものアカウント", nickname: null, showName: false, showPhoto: false, admin: false, channelId: "UCaaaaaaaaaaaaaaaaaaaaaa" };
const LIM = { st: "ok", lim: { tipYenMin: 100, tipYenMax: 99999999, tipMessageMax: 70 } };

const state = (over) => ({
  user: USER,
  me: ME,
  meRead: "ok",
  owner: "no",
  busy: false,
  error: null,
  link: { ok: true },
  linking: false,
  signIn: async () => {},
  signOut: async () => {},
  token: async () => "id-token",
  reloadMe: () => {},
  retryLink: () => {},
  linkFresh: () => true,
  ...over,
});

/** TipDesk を描く */
const desk = ({ q = "", over = {}, lim = LIM, check = false } = {}) => {
  auth = state(over);
  query = q;
  limits = lim;
  startAtCheck = check;
  formProps = null;
  checkProps = null;
  const html = renderToStaticMarkup(React.createElement(TipDesk));
  return { html, text: textOf(html) };
};

console.log("# 1. 紙ごとの字（依頼の4つそのまま）");
{
  for (const [view, want] of Object.entries(WORDS)) {
    const t = textOf(renderToStaticMarkup(React.createElement(TipBackView, { view })));
    check(`${view}: 「${want}」`, t.includes(want), t.slice(0, 90));
  }
  for (const view of ["checking", "processing", "unknown", "notpaid"]) {
    const t = textOf(renderToStaticMarkup(React.createElement(TipBackView, { view })));
    check(`${view}: 「届きました」と言わない`, !t.includes("届きました"), t.slice(0, 90));
  }
  const u = renderToStaticMarkup(React.createElement(TipBackView, { view: "unknown" }));
  check("unknown: 確認ボタンがある", /<button[^>]*>確認する<\/button>/.test(u), u.slice(-200));
  const ua = renderToStaticMarkup(React.createElement(TipBackView, { view: "unknown", asking: true }));
  check("unknown: 確認ボタンは、答えを待つあいだ押せない", /<button[^>]*disabled=""[^>]*>確認しています…<\/button>/.test(ua), ua.slice(-200));
  const n = renderToStaticMarkup(React.createElement(TipBackView, { view: "notpaid" }));
  const nt = textOf(n);
  check("notpaid: 「支払いは完了していません」の旨", /支払いは.*完了していません/.test(nt), nt.slice(0, 80));
  check("notpaid: 入力にもどる道（打ちかけは残す）", /<a[^>]*href="\/tip"[^>]*>入力にもどる<\/a>/.test(n), n.slice(-200));
  for (const view of ["checking", "processing"]) {
    const h = renderToStaticMarkup(React.createElement(TipBackView, { view }));
    check(`${view}: 押しどころを出さない（待つだけ）`, !/<button|<a /.test(h), h.slice(-160));
  }
  /* 呼び名は1か所。面（components/tip）に字で書かない */
  const dir = join(SITE, "components/tip");
  const hard = readdirSync(dir)
    .filter((f) => /\.tsx?$/.test(f))
    .filter((f) => breakIn(join(dir, f), readFileSync(join(dir, f), "utf8")).includes(TIP_NAME));
  check("呼び名は content/tip.ts の1か所から引く（面に字で書かない）", hard.length === 0, hard.join(", "));
}

console.log("\n# 2. 戻ってきた面は、口に聞くまで「届いた」と言わない");
{
  const d1 = desk({ q: "done=1" });
  check("done=1 だけでは、届いたと出さない", !d1.text.includes(RECORDED) && !d1.text.includes("届きました"), d1.text.slice(0, 90));
  check("done=1 だけなら、入力の紙を出す", d1.html.includes('id="tip-yen"'), d1.text.slice(0, 90));
  const d2 = desk({ q: "done=1&session=cs_test_nonsense0000" });
  check("でたらめの session で戻っても、届いたと出さない（まず「確認しています」）",
    !d2.text.includes(RECORDED) && d2.text.includes(WORDS.checking), d2.text.slice(0, 90));
  const d3 = desk({ q: "session=cs_test_x", over: { user: null, me: null } });
  check("入っていなければ、まず入ってもらう（届いたと出さない）", d3.text.includes("YouTube で入ろう") && !d3.text.includes(RECORDED), d3.text.slice(0, 90));
  const d4 = desk({ q: "session=cs_test_x", over: { user: undefined, me: null } });
  check("入っているか分からないあいだは形だけの板", d4.html.includes('aria-busy="true"') && !d4.text.includes(RECORDED), d4.text.slice(0, 90));
  const d5 = desk({ q: "" });
  check("支払いの画面で戻る（cancel_url は /tip）: 届いたと出さない", !d5.text.includes(RECORDED) && d5.html.includes('id="tip-yen"'), d5.text.slice(0, 90));
}

console.log("\n# 3. 聞き直し（偽の口・止まらない時計）");
{
  /** 答えの列を順に返す口。列を使い切ったら最後の答えを返し続ける。**50回を超えたら止める**（上限を外した対照で回り続けないように） */
  const run = async (answers) => {
    let i = 0;
    const views = [];
    const waits = [];
    let asks = 0;
    const got = await back.followTip(
      async () => {
        asks += 1;
        if (asks > 50) throw new Error("50回を超えて聞いた");
        return answers[Math.min(i++, answers.length - 1)];
      },
      (v) => views.push(v),
      async (ms) => void waits.push(ms),
    ).catch((e) => `投げた: ${e.message}`);
    return { got, views, waits, asks, total: waits.reduce((a, b) => a + b, 0) };
  };
  const a = await run(["recorded"]);
  check("recorded → すぐ「届きました」（1回）", a.got === "recorded" && a.views.join() === "recorded" && a.asks === 1, JSON.stringify(a));
  const b = await run(["processing", "processing", "recorded"]);
  check("processing → 「お届けしています」を出して聞き直し、recorded で「届きました」",
    b.views.join() === "processing,recorded" && b.asks === 3, JSON.stringify(b));
  const c = await run(["retry"]);
  check("答えが来ないままなら、約1分で「確かめられない」に替える",
    c.got === "unknown" && c.views.join() === "unknown" && c.total >= 50000 && c.total <= 70000, JSON.stringify(c));
  check("聞き直しは、間をのばしながら数回（1秒から）", c.waits[0] === 1000 && c.waits.every((w, j) => j === 0 || w >= c.waits[j - 1]) && c.asks <= 10,
    c.waits.join(","));
  const d = await run(["missing"]);
  check("404 は聞き直さず、すぐ「確かめられない」", d.got === "unknown" && d.asks === 1 && d.waits.length === 0, JSON.stringify(d));
  const e = await run(["notpaid"]);
  check("払われていなければ「完了していません」", e.got === "notpaid" && e.views.join() === "notpaid", JSON.stringify(e));
  const f = await run(["retry", "retry", "recorded"]);
  check("通信が2回落ちても、3回目の recorded で「届きました」", f.got === "recorded" && f.views.join() === "recorded" && f.asks === 3, JSON.stringify(f));
  const g = await run(["processing"]);
  check("お届けの途中のまま約1分なら「確かめられない」", g.views.join() === "processing,unknown", JSON.stringify(g));
  /* 面を離れたら、それ以上聞かない・紙を替えない */
  let live = true;
  const views = [];
  let asks = 0;
  await back.followTip(
    async () => {
      asks += 1;
      return "retry";
    },
    (v) => views.push(v),
    async () => {
      live = false;
    },
    () => live,
  );
  check("面を離れたら、聞き直さない・紙を替えない", asks === 1 && views.length === 0, `聞いた ${asks}回・紙 ${views.join()}`);
}

console.log("\n# 4. 口の答えの読み方（GET /tip/status）");
{
  const reply = (status, body) => async () => new Response(body === undefined ? "" : JSON.stringify(body), { status });
  const cases = [
    ["200 recorded → recorded", reply(200, { state: "recorded", yen: 100 }), "recorded"],
    ["200 processing → processing", reply(200, { state: "processing", yen: 100 }), "processing"],
    ["200 unpaid → notpaid", reply(200, { state: "unpaid", yen: 100 }), "notpaid"],
    ["200 failed → notpaid", reply(200, { state: "failed", yen: 100 }), "notpaid"],
    ["200 expired → notpaid", reply(200, { state: "expired", yen: 100 }), "notpaid"],
    ["知らない state は聞き直す（届いたことにしない）", reply(200, { state: "paid", yen: 100 }), "retry"],
    ["中身が読めない 200 は聞き直す", async () => new Response("<html>", { status: 200 }), "retry"],
    ["404 → missing", reply(404, { error: "not found" }), "missing"],
    ["503 → 聞き直す", reply(503, { error: "try again" }), "retry"],
    ["429 → 聞き直す", reply(429, { error: "too many" }), "retry"],
    ["401 → 聞き直す", reply(401, { error: "login required" }), "retry"],
    ["通信の失敗 → 聞き直す", async () => { throw new TypeError("Failed to fetch"); }, "retry"],
  ];
  for (const [name, get, want] of cases) {
    const got = await back.askTipStatus("cs_test_a", "tok", get, 200);
    check(name, got === want, `${got}`);
  }
  /* 返事が来ないまま → 時間切れで聞き直し */
  const hang = (_u, init) => new Promise((_, no) => init.signal.addEventListener("abort", () => no(new Error("aborted"))));
  const t0 = Date.now();
  const h = await back.askTipStatus("cs_test_a", "tok", hang, 60);
  check("返事が来ないままなら、時間切れで聞き直す", h === "retry" && Date.now() - t0 < 1000, `${h} ${Date.now() - t0}ms`);
  /* 送るのは ID と合言葉だけ */
  let seen = null;
  await back.askTipStatus("cs_test_a&b", "tok", async (u, init) => {
    seen = { u: String(u), init };
    return new Response(JSON.stringify({ state: "recorded" }), { status: 200 });
  });
  check("聞くのは GET /tip/status?session=…（ID は字を崩さずに送る）",
    !!seen && seen.u.endsWith("/tip/status?session=cs_test_a%26b") && (seen.init.method ?? "GET") === "GET" && !seen.init.body, seen?.u ?? "呼ばれていない");
  check("ログインの合言葉を付ける", seen?.init.headers?.authorization === "Bearer tok", JSON.stringify(seen?.init.headers ?? {}));
  let called = 0;
  const nt = await back.askTipStatus("cs_test_a", null, async () => {
    called += 1;
    return new Response("{}", { status: 200 });
  });
  check("合言葉が取れなければ、口を叩かずに聞き直しへ", nt === "retry" && called === 0, `${nt} ${called}`);
}

console.log("\n# 5. 打ちかけ（読み直し・行き来で失わない。届いたときだけ捨てる）");
{
  store.clear();
  store.set(DRAFT_KEY, JSON.stringify({ yen: "1,000", message: "島の朝ごはん、おいしそう" }));
  const d = desk({ q: "" });
  check("読み直しても、打ちかけの額とメッセージが残る",
    /value="1,000"/.test(d.html) && d.html.includes(">島の朝ごはん、おいしそう</textarea>"), d.html.slice(0, 0) + (d.html.match(/value="[^"]*"/)?.[0] ?? "額なし"));
  /* 支払いの画面から戻る（cancel_url は /tip。ブラウザの戻るも同じ面）→ 入力の紙に、打ちかけのまま */
  const back2 = desk({ q: "" });
  check("支払いの画面から戻っても、届いたと出さずに打ちかけのまま", !back2.text.includes(RECORDED) && /value="1,000"/.test(back2.html), back2.text.slice(0, 80));

  store.clear();
  desk({ q: "" });
  if (!formProps) nothing("入力の紙（TipForm）に渡ったものを拾えない");
  formProps.onYen("2,000");
  const afterYen = JSON.parse(store.get(DRAFT_KEY) ?? "null");
  check("額を打ったら、打ちかけに控える", afterYen?.yen === "2,000", JSON.stringify(afterYen));
  formProps.onMessage("やあ");
  const afterMsg = JSON.parse(store.get(DRAFT_KEY) ?? "null");
  check("メッセージを打ったら、打ちかけに控える", afterMsg?.message === "やあ", JSON.stringify(afterMsg));

  const put = () => store.set(DRAFT_KEY, JSON.stringify({ yen: "500", message: "x" }));
  const kept = ["checking", "processing", "notpaid", "unknown"].filter((v) => {
    put();
    landed(v);
    return store.has(DRAFT_KEY);
  });
  put();
  landed("recorded");
  const gone = !store.has(DRAFT_KEY);
  check("届いたときだけ打ちかけを捨てる（ほかの紙では残す）", kept.length === 4 && gone, `残した ${kept.join(",")}・届いたとき ${gone ? "捨てた" : "残した"}`);
}

console.log("\n# 6. 「払う」の連打（最終確認の紙）");
{
  globalThis.window = { location: { assign: (u) => (window.__went = (window.__went ?? 0) + 1) }, addEventListener() {}, removeEventListener() {} };
  /* 門だけ */
  const gate = api.makeGate();
  let jobs = 0;
  let open;
  const held = new Promise((r) => (open = r));
  const runs = [1, 2, 3, 4, 5].map(() => gate.run(async () => {
    jobs += 1;
    await held;
    return false;
  }));
  open();
  await Promise.all(runs);
  check("門: 走っているあいだの押下は捨てる（5回で1回）", jobs === 1, `${jobs}回`);
  await gate.run(async () => {
    jobs += 1;
    return false;
  });
  check("門: 答えが来たら、また押せる", jobs === 2, `${jobs}回`);

  /* 本物の最終確認の紙で */
  store.clear();
  store.set(DRAFT_KEY, JSON.stringify({ yen: "1,000", message: "ためし" }));
  posts = [];
  let release;
  postAnswer = () => new Promise((r) => (release = () => r({ ok: false, why: "down" })));
  desk({ q: "", check: true });
  if (!checkProps) nothing("最終確認の紙（TipCheck）に渡ったものを拾えない");
  for (let i = 0; i < 5; i++) checkProps.onPay();
  await new Promise((r) => setTimeout(r, 20));
  check("5回続けて押しても、支払いの画面を頼むのは1回", posts.length === 1, `${posts.length}回`);
  const first = posts[0]?.attempt ?? "";
  check("合言葉を付けて頼む（口の形: 16〜64字の英数字と - _）", /^[A-Za-z0-9_-]{16,64}$/.test(first), first);
  check("頼む中身は額とメッセージ（打ちかけのもの）", posts[0]?.yen === 1000 && posts[0]?.message === "ためし", JSON.stringify({ yen: posts[0]?.yen }));
  release?.();
  await new Promise((r) => setTimeout(r, 20));
  /* 答えが「つながらなかった」→ 同じ紙で押し直す */
  postAnswer = () => Promise.resolve({ ok: true, url: "https://checkout.stripe.com/c/pay/cs_test_fake" });
  checkProps.onPay();
  await new Promise((r) => setTimeout(r, 20));
  check("答えが来ずに押し直しても、同じ合言葉を送る", posts.length === 2 && posts[1].attempt === first, `${posts.length}回・${posts[1]?.attempt === first ? "同じ" : "違う"}`);
  check("支払いの画面へ移ったら、閉じたまま（もう頼まない）", (checkProps.onPay(), await new Promise((r) => setTimeout(r, 20)), posts.length === 2), `${posts.length}回`);

  /* 同じ合言葉で別の中身と言われた（409）→ 次は新しい合言葉 */
  posts = [];
  postAnswer = () => Promise.resolve({ ok: false, why: "again" });
  desk({ q: "", check: true });
  checkProps.onPay();
  await new Promise((r) => setTimeout(r, 20));
  postAnswer = () => Promise.resolve({ ok: false, why: "down" });
  checkProps.onPay();
  await new Promise((r) => setTimeout(r, 20));
  check("合言葉を断られたら（409）、次は新しい合言葉で頼む", posts.length === 2 && posts[0].attempt !== posts[1].attempt, posts.map((p) => p.attempt.slice(0, 6)).join(" / "));

  const a1 = api.newAttempt();
  const a2 = api.newAttempt();
  check("合言葉は1回ごとに違う字", a1 !== a2 && /^[A-Za-z0-9_-]{16,64}$/.test(a1), `${a1.length}字`);
  delete globalThis.window;
}

console.log("\n# 7. 面の作り直しで足した守り（段・最終確認・動きを減らす設定。#1478・#1480）");
{
  /** 道のりのいまの印の字と、済んだ印の数 */
  const routeIn = (html) => ({
    now: (html.match(/<li data-st="now" aria-current="step">[\s\S]*?<span class="tr-label">([^<]*)<\/span>/) ?? [, ""])[1],
    done: (html.match(/<li data-st="done"/g) ?? []).length,
  });
  const HELP = "困ったときはこちら";
  store.clear();
  const out = desk({ q: "", over: { user: null, me: null } });
  const r0 = routeIn(out.html);
  check("段: 入っていない → 道のりは「ログイン」・入る理由と押すところを言う",
    r0.now === "ログイン" && out.text.includes("アラートに、あなたのチャンネルの名前を出すためです") && out.text.includes("「YouTubeでログイン」を押してください"), JSON.stringify(r0));
  const form = desk({ q: "" });
  const r1 = routeIn(form.html);
  check("段: 金額の紙 → 道のりは「金額」・済み1・お届けまであと4つ", r1.now === "金額" && r1.done === 1 && /あと<b>4<\/b>つ/.test(form.html), JSON.stringify(r1));
  check("金額の紙: 案内鳥が①金額 ②メッセージ（書かなくても送れる）③「内容を確認する」を言う",
    ["① 応援する金額を選んでください。", "② あやとへのメッセージを書いてください。", "（書かなくても送れます）", "③「内容を確認する」を押してください。"].every((w) => form.text.includes(w)), form.text.slice(0, 120));
  check("金額の紙: 押す前に、押すと何が起きるか（まだ払われない）を言う", form.text.includes("まだお支払いはされません。") && /<button[^>]*class="bbtn tip-go"[^>]*>内容を確認する<\/button>/.test(form.html), "");
  store.set(DRAFT_KEY, JSON.stringify({ yen: "500", message: "やあ" }));
  const r2 = routeIn(desk({ q: "" }).html);
  check("段: メッセージを書いた → 道のりは「メッセージ」・済み2", r2.now === "メッセージ" && r2.done === 2, JSON.stringify(r2));
  store.set(DRAFT_KEY, JSON.stringify({ yen: "1,000", message: "島の朝ごはん" }));
  const chk = desk({ q: "", check: true });
  const r3 = routeIn(chk.html);
  check("段: 最終確認の紙 → 道のりは「確認」", r3.now === "確認" && r3.done === 3, JSON.stringify(r3));
  check("最終確認に、払う額と、届ける数と、メッセージ", chk.text.includes("払う額1,000円") && chk.text.includes("届ける1,000" + TIP_NAME) && chk.text.includes("島の朝ごはん"), chk.text.slice(0, 160));
  check("最終確認に、届くもの（アラート・チャット・配信していないときは出ない・物の発送は無い）",
    ["届くもの", "アラートと、配信のチャットに出ます。", "配信していないときは出ません。", "物の発送はありません。"].every((w) => chk.text.includes(w)), chk.text.slice(0, 200));
  check("最終確認に、払いかた", chk.text.includes("払いかたクレジットカード・Apple Pay・Google Pay・Link"), "");
  check("最終確認に、取り消しの条件（取り消せない・返金するとき）",
    ["取り消し", "払ったあとは、取り消せない", "二重に払われたときや、島の不具合のときは、確かめて返金します。"].every((w) => chk.text.includes(w)), "");
  check("最終確認: 押すと何が起きるか（Stripe の支払いの画面に移る）", chk.text.includes("押すと、Stripe の支払いの画面に移ります。"), "");
  store.clear();
  const back1 = desk({ q: "session=cs_test_route" });
  const r4 = routeIn(back1.html);
  check("段: 戻ってきた（確認しています）→ 道のりは「支払い」", r4.now === "支払い", JSON.stringify(r4));
  const route = load(join(SITE, ROUTE));
  const sp = (view) => route.spotOf("back", { view });
  check("段: お届けしています・確かめられない →「お届け」、払われていない →「支払い」、届いた → 全部済み",
    sp("processing").now === 5 && sp("unknown").now === 5 && sp("notpaid").now === 4 && sp("recorded").now === null && sp("recorded").done === 6,
    JSON.stringify(["processing", "unknown", "notpaid", "recorded"].map(sp)));
  check("どの紙にも「困ったときはこちら」（入っていない・金額・最終確認・戻ってきた紙）",
    [out, form, chk, back1].every((d) => d.text.includes(HELP)), [out, form, chk, back1].map((d) => d.text.includes(HELP)).join(","));
  /* 聞く先の入口の字は、困りごとの表（`content/tip-help.ts` の `TIP_HELP_ASK`）と同じ（面の束に表を入れないので2語だけ写してある） */
  const doors = load(join(SITE, "components/tip/help.ts")).ASK_DOORS;
  const askTable = load(join(SITE, "content/tip-help.ts")).TIP_HELP_ASK;
  check("聞く先の入口の字が、困りごとの表の字と同じ（みんなに聞く・運営にだけ聞く）",
    doors.length === 2 && doors.every((d) => askTable[d.key]?.go === d.go), doors.map((d) => `${d.go}/${askTable[d.key]?.go}`).join(" "));
  /* アプリの中の画面（LINE・X・Instagram）では、ログインの段で「アプリの中で開いたら」の件を先に出す（#1480 の端末別の動画で、
     LINE の真似から開いた「この画面で多いこと」に入っていなかった）。鍵が表に在ること・段に合わない所では足さないことも見る */
  {
    const hm = load(join(SITE, "components/tip/help.ts"));
    const book = { cats: [], items: load(join(SITE, "content/tip-help.ts")).TIP_HELP };
    const ids = (at, inApp) => hm.firstFor(book, { at }, 5, { inApp }).map((h) => h.id);
    const inSign = ids("signin", true);
    const outSign = ids("signin", false);
    check("アプリの中の画面: ログインの段の「この画面で多いこと」の1つ目が、アプリの中で開いたときの件・数は5のまま",
      hm.IN_APP_FIRST.every((id) => book.items.some((h) => h.id === id)) && inSign[0] === hm.IN_APP_FIRST[0] && inSign.length === outSign.length,
      `${inSign.join(",")} / ふだん ${outSign.join(",")}`);
    check("アプリの中の画面: 段に合わない所（金額）には足さない",
      !ids("form", true).some((id) => hm.IN_APP_FIRST.includes(id)) && JSON.stringify(ids("form", true)) === JSON.stringify(ids("form", false)), ids("form", true).join(","));
  }
  /* 動画で見る（端末別。#1480）: 開いた人の端末を先に・押すまで読まない・置き場に4本とポスター */
  {
    const hm = load(join(SITE, HELP_TS));
    const UA = {
      iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1",
      android: "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
      line: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.1",
      pc: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
    };
    const orders = Object.entries(UA).map(([want, ua]) => [want, hm.howtoOrder(ua)]);
    const lineOnAndroid = hm.howtoOrder("Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36 Line/14.19.1")[0];
    const ipadAsMac = hm.howtoOrder("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15", true)[0];
    check("動画で見る: 開いた人の端末の1本を先に（iPhone・Android・LINE・パソコン・Android の LINE・Mac と名乗る iPad）・4本とも並ぶ",
      orders.every(([want, o]) => o[0] === want && o.length === 4 && new Set(o).size === 4) && lineOnAndroid === "line" && ipadAsMac === "iphone",
      `${orders.map(([w, o]) => `${w}→${o.join(",")}`).join(" / ")} / Android の LINE→${lineOnAndroid} / iPad→${ipadAsMac}`);
    const howto = load(join(SITE, HOWTO_TSX));
    const closed = renderToStaticMarkup(React.createElement(howto.default));
    const vids = hm.HOWTO_DEVICES.map((d) => renderToStaticMarkup(React.createElement(howto.HowtoVideo, { dev: d })));
    check("動画で見る: 畳んであるあいだは動画を描かない・開いても押すまで読まない（preload none・ポスター・その場で再生・操作つき）",
      !/<video/.test(closed) && /動画で見る/.test(closed) &&
        vids.every((h, i) => /preload="none"/.test(h) && h.includes(`poster="${hm.howtoFile(hm.HOWTO_DEVICES[i], "webp")}"`) && /playsinline=""/i.test(h) && /controls=""/.test(h)),
      `畳んだ形に video: ${/<video/.test(closed)} / ${vids[0].slice(0, 160)}`);
    const MB2 = 2 * 1024 * 1024;
    const files = hm.HOWTO_DEVICES.flatMap((d) => ["mp4", "webp"].map((k) => [k, join(SITE, "public", hm.howtoFile(d, k))]));
    const bad = files.filter(([k, f]) => !existsSync(f) || statSync(f).size > (k === "mp4" ? MB2 : 100 * 1024));
    check("動画で見る: 4本の動画（1本 2MB まで）とポスター（1枚 100KB まで）が site/public/tip/howto に在る",
      files.length === 8 && bad.length === 0,
      bad.map(([, f]) => `${f.split("/").pop()} ${existsSync(f) ? `${(statSync(f).size / 1048576).toFixed(2)}MB` : "無い"}`).join(" / "));
  }
  check("「困ったときはこちら」は、閉じているあいだ中身を描かない（紙の字に混ざらない）",
    [out, form, chk, back1].every((d) => /<dialog class="tip-help"[^>]*><\/dialog>/.test(d.html)), "");
  /* 動きを減らす設定（CSS の塊が在って、面の中のすべてに当たる） */
  const css = breakIn(join(SITE, CSS), readFileSync(join(SITE, CSS), "utf8"));
  const block = (css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g) ?? []).join("\n");
  const page = readFileSync(join(SITE, "app/tip/page.tsx"), "utf8");
  check("動きを減らす設定で、面の中の動きを全部外す（tip.css の塊と、面の .tip-page）",
    /\.tip-page \*,\s*\.tip-page \*::before,\s*\.tip-page \*::after \{\s*animation: none !important;\s*transition: none !important;/.test(block) &&
      /<div className="tip-page">[\s\S]*<TipDesk \/>[\s\S]*<\/div>/.test(page),
    block.slice(0, 120));
}

/* ===================================================================
   対照。**本物のときだけ、崩した写しで自分を回し直す**
   =================================================================== */
if (!broken) {
  console.log("\n# 対照（崩した写しで回して、狙った行が赤くなるか）");
  BREAKS.forEach(([what, , row], i) => {
    const run = spawnSync(process.execPath, [SELF], {
      env: { ...process.env, TIPBACK_BREAK: String(i) },
      encoding: "utf8",
      timeout: 60000,
    });
    const hit = (run.stdout ?? "").includes(`NG   ${row}`);
    const reds = ((run.stdout ?? "").match(/^ {2}NG /gm) ?? []).length;
    check(`${what}: 「${row}」が赤くなる（赤 ${reds} 行）`, run.status === 1 && hit,
      `終了コード ${run.status} / その行が赤い: ${hit} / ${(run.stdout ?? "").slice(-200)}`);
  });
}

console.log(`\n通った ${OK} / 落ちた ${BAD}`);
process.exit(BAD ? 1 : 0);
