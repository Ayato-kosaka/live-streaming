/**
 * **ログインしたのにチャンネルが結べていないとき、理由ごとに違う1枚が出るか。結んでいる最中に「無い」と言わないか。**
 *
 *     node site/selftest/tipdesk_selftest.mjs
 *     # 0=通った / 1=食い違った / 2=数えるものが無い
 *
 * ## なぜ要るか（#1469）
 *
 * ログインのあと「YouTube のチャンネルが見つからなかった」が出て、抜け出せない人がいた。
 * 画面（`components/tip/TipDesk.tsx`）は `me.channelId` が無いだけでその1枚を出し、ボタンは
 * 同じ要求を出し直すだけだった。同意画面で YouTube のチェックを外した人は、何度押しても同じ所へ戻る。
 * しかも入った直後は**結ぶ前の自分が先に読める**ので、結べている人にも一瞬その1枚が出ていた。
 *
 * いまは、サーバーが返した理由（`useAuth().link`）ごとに文とボタンを分け
 * （`components/live/SignIn.tsx` の `ChannelFix`）、結んでいる最中（`linking`）は形だけの板を出す。
 * **型も巡回も通るまま壊れる**（どの分かれ道も同じ型の JSX を返す）ので、実物を描いて字で見る。
 *
 * ## どう見るか
 *
 * 本物の `TipDesk.tsx` / `TipPanels.tsx` / `SignIn.tsx`（と、それが読む部品）を TypeScript で
 * その場で JS にして、`react-dom/server` で HTML に描く。差し替えるのは外へ出るものだけ:
 *
 * | 差し替え | なぜ |
 * | --- | --- |
 * | `@/lib/auth` の `useAuth` | 筋書きごとの「いまの自分」を渡す（Firebase を起こさない） |
 * | `components/tip/api.ts` | 幅（`/state`）を取りに行かない。いつも「待っている」 |
 * | `next/navigation`・`next/link` | Next の外で描くため |
 *
 * ボタンが Google の画面に何を頼むか（`prompt`）は、描いたボタンの `data-prompt` で読む。
 * 押したときに渡す値と同じところ（`FIX[why].act`）から出ている。
 *
 * ## 対照（`docs/island-standards.md` §15）
 *
 * **毎回いっしょに**、本物をわざと崩した写し（`BREAKS`）で自分を回し直し、狙った行が赤くなるかを見る。
 * 崩すのは「結んでいる最中も②を出す（前の形）」「理由を見ずに1枚にする（前の形）」
 * 「同意のやり直しを頼まない」「送り直しのボタンで入りなおさせる」「/me で結んでいる最中も出す」の5つ。
 *
 * じぶんのこと（`components/me/MyPage.tsx`）も同じ部品で同じ判定をしているので、同じ筋書きで描く（4）。
 *
 * ## 描いた紙を書き出す（`TIPDESK_DUMP=<置き場>`）
 *
 * 結べなかった理由ごとの紙は、ブラウザでは作れない（理由はログインの直後にだけ口から来る）。
 * `tools/tip/tip_screens.mjs` が理由ごとの紙を撮るときに、ここで描いた HTML を `channel-<理由>.html` に書き出す。
 * 書き出すのは本物のとき（対照ではない回）だけで、判定は変わらない。
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SELF = fileURLToPath(import.meta.url);
/** 対照のとき、どれを崩しているか（`BREAKS` の番号）。立っていなければ本物 */
const BREAK = process.env.TIPDESK_BREAK ?? "";
/** 理由ごとの紙の HTML を書き出す置き場（`tools/tip/tip_screens.mjs` が撮る）。立っていなければ書き出さない */
const DUMP = BREAK === "" ? process.env.TIPDESK_DUMP ?? "" : "";
const dump = (name, html) => {
  if (!DUMP) return;
  mkdirSync(DUMP, { recursive: true });
  writeFileSync(join(DUMP, `${name}.html`), html);
};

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

/** [名前, 崩すファイル（site からの道）, 探す字, 置き換える字, 赤くなってほしい行] */
const BREAKS = [
  [
    "結んでいる最中も②を出す（前の形）",
    "components/tip/TipDesk.tsx",
    "linking ? <TipWaiting /> : <TipNoChannel name={user.name} />",
    "<TipNoChannel name={user.name} />",
    "結んでいる最中は形だけの板（②を出さない）",
  ],
  [
    "理由を見ずに1枚にする（前の形）",
    "components/live/SignIn.tsx",
    'const f = FIX[link && !link.ok ? link.why : "none"];',
    'const f = FIX["none"];',
    "scope: 札が「YouTube のチェックを入れよう」",
  ],
  [
    "同意のやり直しを頼まない",
    "components/live/SignIn.tsx",
    'act: { signIn: true, prompt: "consent" },',
    "act: { signIn: true },",
    "scope: ボタンが Google に頼むのは consent",
  ],
  [
    "混んでいたときに入りなおさせる",
    "components/live/SignIn.tsx",
    'go: "もう一度たしかめる",\n    act: { signIn: false },\n  },\n  down:',
    'go: "もう一度たしかめる",\n    act: { signIn: true },\n  },\n  down:',
    "quota: ボタンは入りなおさずに送り直す（retry）",
  ],
  [
    "/me で結んでいる最中も出す",
    "components/me/MyPage.tsx",
    "!me.channelId && !linking && !!link && !link.ok",
    "!me.channelId && !!link && !link.ok || linking",
    "/me: 結んでいる最中は出さない",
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

/** 崩す対照のとき、そのファイルの字だけ差し替える */
const broken = BREAK !== "" ? BREAKS[Number(BREAK)] : null;
if (BREAK !== "" && !broken) nothing(`TIPDESK_BREAK=${BREAK} は表に無い`);

/** 筋書きごとの「いまの自分」。描く前に入れ替える */
let auth = null;

/** 差し替える部品。**外へ出るものだけ** */
const FAKES = {
  "@/lib/auth": () => ({
    useAuth: () => auth,
    readySignIn: () => Promise.resolve({}),
    withRead: (p) => p,
  }),
  [join(SITE, "components/tip/api.ts")]: () => ({
    useTipLimits: () => [{ st: "wait" }, () => {}],
    postTipCheckout: async () => ({ ok: false, why: "down" }),
    keepDraft: () => {},
    readDraft: () => null,
  }),
  "next/navigation": () => ({ useSearchParams: () => new URLSearchParams("") }),
  "next/link": () => ({
    __esModule: true,
    default: ({ href, children, prefetch: _p, ...rest }) => React.createElement("a", { href, ...rest }, children),
  }),
};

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

/** 1ファイルを JS にして読む。**崩す対照のときは、そのファイルの字を差し替えてから** */
function load(file) {
  if (cache.has(file)) return cache.get(file).exports;
  let src = readFileSync(file, "utf8");
  if (broken && file === join(SITE, broken[1])) {
    if (!src.includes(broken[2])) nothing(`崩す字が ${broken[1]} に無い: ${broken[2].slice(0, 60)}`);
    src = src.replace(broken[2], broken[3]);
  }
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

const deskFile = join(SITE, "components/tip/TipDesk.tsx");
const signInFile = join(SITE, "components/live/SignIn.tsx");
for (const f of [deskFile, signInFile]) if (!existsSync(f)) nothing(`${f} が無い`);
const TipDesk = load(deskFile).default;
const { FIX } = load(signInFile);
if (typeof TipDesk !== "function" || !FIX) nothing("TipDesk / FIX を取り出せない（名前が変わった？）");

/* ===================================================================
   筋書き
   =================================================================== */

const USER = { uid: "u1", name: "にせものアカウント" };
const ME_NO_CH = { uid: "u1", name: "にせものアカウント", nickname: null, showName: false, showPhoto: false, admin: false };
const ME_CH = { ...ME_NO_CH, channelId: "UCaaaaaaaaaaaaaaaaaaaaaa" };

/** いまの自分を組む。**押しどころは呼ばれたら記録するだけ** */
const state = (over) => ({
  user: USER,
  me: ME_NO_CH,
  meRead: "ok",
  owner: "no",
  busy: false,
  error: null,
  link: null,
  linking: false,
  signIn: async () => {},
  signOut: async () => {},
  token: async () => "t",
  reloadMe: () => {},
  retryLink: () => {},
  linkFresh: () => true,
  ...over,
});

/** 描いて、HTML と「字だけ」を返す */
const draw = (over) => {
  auth = state(over);
  const html = renderToStaticMarkup(React.createElement(TipDesk));
  const text = html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
  const prompt = (html.match(/data-prompt="([^"]*)"/) ?? [, null])[1];
  return { html, text, prompt };
};

/** どの理由の札でもない字。**これが出たら、結んでいる最中に「無い」と言っている** */
const HEADS = Object.values(FIX).map((f) => f.head.join(""));
const anyFix = (text) => HEADS.find((h) => text.includes(h)) ?? "";
/** 前の1枚の字。**どの筋書きでも出ない** */
const OLD = "見つからなかった";

console.log("# 1. 結んでいる最中は「無い」と言わない");
{
  const d = draw({ linking: true });
  dump("channel-linking", d.html);
  check("結んでいる最中は形だけの板（②を出さない）",
    d.html.includes('aria-busy="true"') && !anyFix(d.text), anyFix(d.text) || d.text.slice(0, 80));
  check("結んでいる最中に「見つからなかった」が出ない", !d.text.includes(OLD));
  const d2 = draw({ linking: true, me: null, meRead: "down" });
  check("結んでいる最中は、自分が読めていなくても「読めなかった」に倒さない",
    d2.html.includes('aria-busy="true"') && !d2.text.includes("読みに行けなかった"), d2.text.slice(0, 80));
  const d3 = draw({ link: { ok: true }, me: ME_CH });
  check("結べた人には②を出さない", !anyFix(d3.text), anyFix(d3.text));
}

console.log("\n# 2. 理由ごとに、文とボタンが分かれる");
/** [理由, 札, Google に頼むもの（retry は送り直し）, 但し書き（Google の画面が開く）を出すか] */
const WANT = [
  ["scope", "YouTube のチェックを入れよう", "consent", true],
  ["no-channel", "チャンネルのあるアカウントを選ぼう", "select_account", true],
  ["quota", "いま確かめられなかった", "retry", false],
  ["down", "いま確かめられなかった", "retry", false],
  ["bad-token", "入りなおそう", "", true],
];
const WARN = "このアプリは確認されていません";
for (const [why, head, prompt, warn] of WANT) {
  const d = draw({ link: { ok: false, why } });
  dump(`channel-${why}`, d.html);
  const f = FIX[why];
  check(`${why}: 札が「${head}」`, d.text.includes(head), d.text.slice(0, 80));
  check(`${why}: ボタンの字が「${f.go}」`, d.text.includes(f.go), d.text.slice(0, 120));
  if (prompt === "retry") {
    check(`${why}: ボタンは入りなおさずに送り直す（retry）`, d.prompt === "retry", String(d.prompt));
  } else {
    check(`${why}: ボタンが Google に頼むのは ${prompt || "（何も頼まない）"}`, d.prompt === prompt, String(d.prompt));
  }
  check(`${why}: Google の画面が開くときだけ但し書きを出す`, d.text.includes(WARN) === warn, `出ている: ${d.text.includes(WARN)}`);
  check(`${why}: 「見つからなかった」が出ない`, !d.text.includes(OLD));
}
{
  const d = draw({ link: { ok: false, why: "no-channel" } });
  check("no-channel: どのアカウントで入ったかを見せる", d.text.includes(`いまの ${USER.name} には`), d.text.slice(0, 80));
  check("no-channel: ボタンの先で何を選べばいいかを1行添える",
    d.text.includes("配信にコメントしているアカウント"), d.text.slice(-120));
  const s = draw({ link: { ok: false, why: "scope" } });
  check("scope: ボタンの先で何をすればいいかを1行添える", s.text.includes("チェックを入れて"), s.text.slice(-120));
  const q = draw({ link: { ok: false, why: "quota" }, linkFresh: () => false });
  check("quota: 合言葉が切れていたら、但し書きを出す（入りなおすことになるので）",
    q.text.includes(WARN) && q.prompt === "retry", `但し書き ${q.text.includes(WARN)} / ${q.prompt}`);
}

console.log("\n# 3. 理由が分からない（このタブで結ぶところを見ていない）");
{
  const d = draw({ link: null });
  dump("channel-none", d.html);
  check("札が「YouTube とつなごう」", d.text.includes("YouTube とつなごう"), d.text.slice(0, 80));
  check("アカウントと許可の両方を選び直してもらう", d.prompt === "select_account consent", String(d.prompt));
  check("「見つからなかった」と言い切らない", !d.text.includes(OLD) && !d.text.includes("なかったよ"), d.text.slice(0, 80));
}

console.log("\n# 4. じぶんのこと（/me）も同じ部品で、同じ判定");
{
  const MyPage = load(join(SITE, "components/me/MyPage.tsx")).default;
  const page = (over) => {
    auth = state(over);
    const html = renderToStaticMarkup(React.createElement(MyPage, { planDays: {} }));
    return html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ");
  };
  const failed = page({ link: { ok: false, why: "scope" } });
  check("/me: 結べなかったら、/tip と同じ理由の1枚を出す", failed.includes(FIX.scope.head.join("")), failed.slice(0, 120));
  const busy = page({ linking: true });
  check("/me: 結んでいる最中は出さない", !anyFix(busy), anyFix(busy));
  const quiet = page({ link: null });
  check("/me: 前のログインを引き継いだだけの人には出さない（訊いていないことを言わない）", !anyFix(quiet), anyFix(quiet));
  const fine = page({ link: { ok: false, why: "scope" }, me: ME_CH });
  check("/me: チャンネルが結べている人には出さない", !anyFix(fine), anyFix(fine));
}

/* ===================================================================
   対照。**本物のときだけ、崩した写しで自分を回し直す**
   =================================================================== */
if (!broken) {
  console.log("\n# 対照（崩した写しで回して、狙った行が赤くなるか）");
  BREAKS.forEach(([what, , , , row], i) => {
    const run = spawnSync(process.execPath, [SELF], {
      env: { ...process.env, TIPDESK_BREAK: String(i) },
      encoding: "utf8",
    });
    const hit = (run.stdout ?? "").includes(`NG   ${row}`);
    const reds = ((run.stdout ?? "").match(/^ {2}NG /gm) ?? []).length;
    check(`${what}: 「${row}」が赤くなる（赤 ${reds} 行）`, run.status === 1 && hit,
      `終了コード ${run.status} / その行が赤い: ${hit} / ${(run.stdout ?? "").slice(-200)}`);
  });
}

console.log(`\n通った ${OK} / 落ちた ${BAD}`);
process.exit(BAD ? 1 : 0);
