/**
 * **応援所の困りごと（`content/tip-help.ts`）が、決まり（`docs/spec/tip-help.md`）を守っているか。**
 *
 *     node site/selftest/tiphelp_selftest.mjs
 *     # 0=通った / 1=破った件がある / 2=数えるものが無い・対照が外れた
 *
 * ## なぜ要るか（#1480）
 *
 * 困りごとを読むのは、IT に慣れていない人が多い（Doneru で、ログインの仕方・押す所・払い方が分からない人が多かった）。
 * 1件の字の誤りが、そのままお金とアカウントの事故になる: 払えたか分からない人に「もう一度払って」と言う・
 * パスワードを島に書かせる・二重の支払いを誰でも読める付箋に書かせる・使わない PayPay を使えると書く（決定の記録 0077）・
 * 島に無い Amazon Pay を使えると書く（決定の記録 0164）。
 * **字の注意書きでは守れない**（`docs/island-standards.md` 29.1）ので、件を足すたびにここが数で止める。
 *
 * ## 見るもの（条は `docs/spec/tip-help.md`）
 *
 * | 印 | 何を見るか |
 * | --- | --- |
 * | `形` | 鍵が重ならない・カテゴリと段の鍵が表に在る・手順は `all` か端末ごとのどちらか・`views` は `back`、`fixes` は `channel` の段のときだけ（TH-2・TH-3） |
 * | `段` | どのカテゴリにも、どの段にも、1件以上ある（どの段で開いても、先に出す件がある） |
 * | `短く` | 説明は160字まで（TH-4） |
 * | `言葉` | 専門の言葉を使わない（「」の中の、画面の字の写しは数えない）・絵文字を使わない・「一切」と言い切らない（TH-4・TH-10） |
 * | `パスワード` | パスワード・確認コード・カードの番号を、島に書かせる・教えさせる文が無い。忘れた人の件が公式の復元とヘルプを指す（TH-5） |
 * | `払い直し` | 「もう一度払う」と言う文には、必ず打ち消しが付く。払えたか分からない件は、打ち消しと3つの確かめる道を持つ（TH-6） |
 * | `非公開` | お金・アカウント・メールアドレス・返金・二重の支払いの件は、非公開で聞く（TH-7） |
 * | `PayPay` | PayPay と書く文には「使えない」が付き、「まだ」「審査」が付かない（TH-8。PayPay は使わない） |
 * | `Amazon Pay` | Amazon Pay・PayPal と書く文には「使えない」か Doneru が付き、「まだ」「審査」が付かない。その件は Doneru のリンクを持つ。画面の字の行（注は除く）で Amazon Pay・PayPal と書く行には Doneru がある（TH-8。決定の記録 0164） |
 * | `断り` | 呼び名の断りの件は、特商法の表記（`app/tokushoho/page.tsx`）と同じ字（TH-9） |
 * | `リンク` | 公式のヘルプの置き場だけ（Doneru は、あやとの Doneru の画面と Doneru のヘルプだけ）・https・見た日を持つ。`TIP_OTHER_WAY` の先は `content/site.ts` の `LINKS` の `doneru` と同じ（TH-11） |
 * | `画面の字` | `says` の字が、いまの画面の部品に在る（TH-12） |
 *
 * ## 対照（`docs/island-standards.md` §15）
 *
 * 本物を見る前に、本物の表（と画面の側）を1か所ずつ崩した写しで同じ検査を回し、狙った印が出るか（と、出てはいけない所で出ないか）を見る。
 * 1つでも外れたら、本物を見ずに 2 で止まる。
 */
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { HELP_TS, SITE, loadTipHelp } from "../../tools/tip/tip_help_md.mjs";
import { must, readArray, readConst } from "../../tools/sprites/tsread.mjs";

const nothing = (why) => {
  console.log(`✕ 数えるものが無い: ${why}`);
  process.exit(2);
};

try {
  createRequire(join(SITE, "package.json")).resolve("typescript");
} catch {
  nothing("site/node_modules に typescript が無い（site の npm ci がまだ）");
}
if (!existsSync(HELP_TS)) nothing("site/content/tip-help.ts が無い");

const read = (rel) => readFileSync(join(SITE, rel), "utf8");

/* ---------------------------------------------------------------- 比べる相手（画面の側） */

/** 画面の分かれ道の鍵。**型の字から引く**（ここに写すと、鍵が増えた日に黙って外れる） */
const typeKeys = (rel, name) => {
  const m = read(rel).match(new RegExp(`export type ${name} =([^;]+);`));
  if (!m) nothing(`${rel} に ${name} の型が無い`);
  return [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
};
const BACK_VIEWS = typeKeys("components/tip/back.ts", "BackView");
const LINK_WHYS = [...typeKeys("lib/auth.tsx", "LinkWhy"), "none"];

/** 画面の字の置き場。`Phrase` の塊（`["…", "…"]`）は継いで1つの字にし、呼び名は定数を開く */
const SCREEN_FILES = [
  ...readdirSync(join(SITE, "components/tip")).filter((f) => /\.tsx?$/.test(f)).map((f) => `components/tip/${f}`),
  ...readdirSync(join(SITE, "components/me")).filter((f) => /\.tsx$/.test(f)).map((f) => `components/me/${f}`),
  "components/live/SignIn.tsx",
  "components/ui/PageShell.tsx",
  "lib/auth.tsx",
];

/** 特商法の表記の、呼び名の断りの1行 */
const tokushohoNote = () => {
  const m = read("app/tokushoho/page.tsx").match(/className="tks-note">([^<]+)</);
  return m ? m[1].trim() : null;
};

/* ---------------------------------------------------------------- 決まり */

const JARGON =
  /OAuth|トークン|Webhook|\bAPI\b|Firestore|Firebase|データベース|セッション|session|スコープ|リダイレクト|キャッシュ|Cookie|クッキー|URL|アプリ内ブラウザ|オーソリ|与信|チャージバック|Checkout|ステータス|エラーコード/i;
const EMOJI = /\p{Extended_Pictographic}/u;
const AGAIN = /もう一度|もういちど|もう1回|再度|やりなおし|やり直し|払いなおし|払い直し/;
const NOT = /払わない|払わず|お支払いせず|しないで|ないで/;
const SECRET = /パスワード|確認コード|カードの番号|裏の(3|３)けた|裏の数字/;
const GIVE = /教えて|送って|書いて|知らせて|貼って/;
/** 問いがこれを言う件は、非公開で聞く（TH-7） */
const PRIVATE_Q = /返金|二重|身に覚え|領収|明細|メールアドレス|パスワード|確認コード|アカウント|取り消|払えたか|まちがえて払|間違えて払/;
/** 払えたか分からない件。打ち消しを言う（TH-6） */
const UNSURE = ["p-unsure", "p-double", "d-checking", "d-processing", "d-unknown"];
/** そのうち、3つの確かめる道を全部持つ件 */
const PATHS = ["p-unsure", "d-unknown"];
const HOSTS = ["accounts.google.com", "support.google.com", "support.apple.com", "support.stripe.com", "myaccount.google.com", "stripe.com", "support.doneru.jp"];
const PAGES = { tokushoho: "app/tokushoho/page.tsx", privacy: "app/privacy/page.tsx", me: "app/me/page.tsx" };
const PASSWORD_LINKS = [
  "https://accounts.google.com/signin/recovery",
  "https://support.google.com/accounts/answer/7682439?hl=ja",
  "https://support.google.com/youtube/troubleshooter/3219097?hl=ja",
];
const SAY_MAX = 160;
/** PayPay と書く文に付ける打ち消し（TH-8）。「まだ」「審査」は、いつか使えると読めるので付けない */
const NO_PAY = /使えない|使わない|選べない|出ない/;
const SOMEDAY = /まだ|審査/;
/** 島に無い払いかたのうち、Doneru なら払えるもの（TH-8。決定の記録 0164）。書く文には「使えない」か Doneru を付ける */
const AMAZON = /Amazon\s*Pay|アマゾンペイ|PayPal|ペイパル/i;
const DONERU = /Doneru|ドネル/i;

/** 件の字を全部（手順は端末ごと） */
const stepsOf = (h) => Object.values(h.steps ?? {}).flat();
const textsOf = (h) => [h.q, h.say, ...(h.cause ?? []), ...stepsOf(h)];
/** 「」の中は画面の字の写し（Chrome の「ポップアップとリダイレクト」など）。言葉の検査では数えない */
const unquote = (s) => s.replace(/「[^」]*」/g, "");
const sentences = (s) => s.split(/[。！？]/).filter(Boolean);

/**
 * 決まりを破ったところを全部返す。`{ rule, id, why }` の並び。
 * `ctx` は画面の側（`screen` は画面の字を継いだもの、`note` は特商法の断り、`today` は今日の日付、
 * `lines` は画面の字の置き場の注でない行、`doneru` は `LINKS` の `doneru` の先、`other` は `TIP_OTHER_WAY` の先）
 */
function problems(m, ctx) {
  const out = [];
  const bad = (rule, id, why) => out.push({ rule, id, why });
  const cats = new Set(m.TIP_HELP_CATS.map((c) => c.key));
  const screens = new Set(Object.keys(m.TIP_HELP_SCREENS));
  const seen = new Set();

  for (const h of m.TIP_HELP) {
    const id = h.id;
    /* 形 */
    if (!/^[a-z]-[a-z0-9-]+$/.test(id ?? "")) bad("形", id, "鍵の形（`p-unsure` のような形）");
    if (seen.has(id)) bad("形", id, "鍵が重なっている");
    seen.add(id);
    if (!cats.has(h.cat)) bad("形", id, `知らないカテゴリ ${h.cat}`);
    if (!h.q?.trim() || !h.say?.trim()) bad("形", id, "問いか説明が空");
    if (!h.cause?.length || h.cause.some((c) => !c.trim())) bad("形", id, "よくある原因が空");
    if (h.ask !== "public" && h.ask !== "private") bad("形", id, `聞く先 ${h.ask}`);
    if (!h.at?.length) bad("形", id, "先に出す段が無い");
    for (const s of h.at ?? []) if (!screens.has(s)) bad("形", id, `知らない段 ${s}`);
    if (new Set(h.at ?? []).size !== (h.at ?? []).length) bad("形", id, "段が重なっている");
    const keys = Object.keys(h.steps ?? {});
    if (!keys.length || (keys.includes("all") && keys.length > 1)) bad("形", id, "手順は all か端末ごとの、どちらか一方");
    for (const k of keys) if (!["all", "iphone", "android", "pc"].includes(k)) bad("形", id, `知らない端末 ${k}`);
    for (const k of keys) if (!h.steps[k]?.length || h.steps[k].some((s) => !s.trim())) bad("形", id, `手順（${k}）が空`);
    for (const v of h.views ?? []) if (!BACK_VIEWS.includes(v)) bad("形", id, `戻ってきた紙に ${v} は無い`);
    if (h.views?.length && !h.at.includes("back")) bad("形", id, "views は back の段のときだけ");
    for (const v of h.fixes ?? []) if (!LINK_WHYS.includes(v)) bad("形", id, `結べなかった理由に ${v} は無い`);
    if (h.fixes?.length && !h.at.includes("channel")) bad("形", id, "fixes は channel の段のときだけ");
    if (h.gone !== undefined && !h.gone.trim()) bad("形", id, "gone が空");
    for (const p of h.pages ?? []) if (!PAGES[p] || !existsSync(join(SITE, PAGES[p]))) bad("形", id, `島の面 ${p} が無い`);

    /* 短く */
    if ((h.say ?? "").length > SAY_MAX) bad("短く", id, `説明が ${h.say.length}字（${SAY_MAX}字まで）`);

    /* 言葉 */
    for (const t of textsOf(h)) {
      const j = unquote(t).match(JARGON);
      if (j) bad("言葉", id, `専門の言葉「${j[0]}」: ${t}`);
      if (EMOJI.test(t)) bad("言葉", id, `絵文字: ${t}`);
      if (/一切/.test(t)) bad("言葉", id, `「一切」と言い切っている: ${t}`);
    }

    /* パスワード */
    for (const t of textsOf(h))
      for (const s of sentences(t)) if (SECRET.test(s) && GIVE.test(s)) bad("パスワード", id, `秘密を書かせる・教えさせる: ${s}`);

    /* 払い直し */
    for (const t of textsOf(h))
      for (const s of sentences(unquote(t))) if (/払/.test(s) && AGAIN.test(s) && !NOT.test(s)) bad("払い直し", id, `払い直させる: ${s}`);
    if (UNSURE.includes(id) && !textsOf(h).some((t) => /払わない|お支払いせず/.test(t))) bad("払い直し", id, "「払わないで」が無い");
    if (PATHS.includes(id)) {
      const all = textsOf(h).join("\n");
      if (!all.includes("「確認する」")) bad("払い直し", id, "確かめる道「確認する」が無い");
      if (!all.includes("メール")) bad("払い直し", id, "確かめる道（Stripe からのメール）が無い");
      if (!all.includes("明細")) bad("払い直し", id, "確かめる道（カードの明細）が無い");
    }

    /* 非公開 */
    if (PRIVATE_Q.test(h.q ?? "") && h.ask !== "private") bad("非公開", id, `「${h.q}」は非公開で聞く`);

    /* PayPay（問いは読む人の問いなので数えない） */
    for (const t of textsOf(h).slice(1))
      for (const s of sentences(t)) {
        if (!/PayPay/i.test(s)) continue;
        if (!NO_PAY.test(s)) bad("PayPay", id, `使えると読める: ${s}`);
        if (SOMEDAY.test(s)) bad("PayPay", id, `いつか使えると読める: ${s}`);
      }

    /* Amazon Pay・PayPal（問いは読む人の問いなので文は数えないが、問いに書いた件も Doneru のリンクを持つ） */
    for (const t of textsOf(h).slice(1))
      for (const s of sentences(t)) {
        if (!AMAZON.test(s)) continue;
        if (!NO_PAY.test(s) && !DONERU.test(s)) bad("Amazon Pay", id, `島で使えると読める（使えないとも Doneru とも言っていない）: ${s}`);
        if (SOMEDAY.test(s)) bad("Amazon Pay", id, `いつか使えると読める: ${s}`);
      }
    if (textsOf(h).some((t) => AMAZON.test(t)) && !(h.links ?? []).some((l) => l.href === ctx.doneru))
      bad("Amazon Pay", id, "Amazon Pay・PayPal と書くのに、あやとの Doneru のリンクが無い");

    /* リンク */
    for (const l of h.links ?? []) {
      let u = null;
      try {
        u = new URL(l.href);
      } catch {
        bad("リンク", id, `読めない ${l.href}`);
        continue;
      }
      if (u.protocol !== "https:") bad("リンク", id, `https でない ${l.href}`);
      if (!HOSTS.includes(u.hostname) && l.href !== ctx.doneru) bad("リンク", id, `公式のヘルプの置き場でない ${u.hostname}`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(l.seen ?? "") || l.seen > ctx.today) bad("リンク", id, `見た日 ${l.seen}`);
      if (!l.label?.trim()) bad("リンク", id, "リンクの字が空");
    }

    /* 画面の字 */
    for (const s of h.says ?? []) if (!ctx.screen.includes(s)) bad("画面の字", id, `「${s}」が画面の部品に無い`);
  }

  /* 段 */
  for (const c of cats) if (!m.TIP_HELP.some((h) => h.cat === c)) bad("段", c, "このカテゴリの件が無い");
  for (const s of screens) if (!m.TIP_HELP.some((h) => h.at?.includes(s))) bad("段", s, "この段で先に出す件が無い");

  /* パスワードを忘れた人の件（TH-5） */
  const pw = m.TIP_HELP.find((h) => /パスワードを忘れた/.test(h.q ?? ""));
  if (!pw) bad("パスワード", "-", "「パスワードを忘れた」の件が無い");
  else {
    for (const href of PASSWORD_LINKS) if (!(pw.links ?? []).some((l) => l.href === href)) bad("パスワード", pw.id, `${href} を指していない`);
    if (!/Google アカウントのパスワード/.test(pw.say)) bad("パスワード", pw.id, "Google アカウントのパスワードを使う、から言っていない");
    if (!/聞かない/.test(pw.say)) bad("パスワード", pw.id, "島では聞かない、と言っていない");
  }

  /* 聞く先の字（TH-5・TH-7） */
  for (const [k, a] of Object.entries(m.TIP_HELP_ASK)) {
    for (const w of a.write) if (SECRET.test(w)) bad("パスワード", k, `書いてほしいことに秘密がある: ${w}`);
    for (const t of [a.go, a.say, ...a.write, ...a.never]) if (EMOJI.test(t) || unquote(t).match(JARGON)) bad("言葉", k, t);
  }
  for (const need of ["パスワード", "確認コード", "カードの番号"])
    if (!m.TIP_HELP_ASK.private.never.some((n) => n.includes(need))) bad("パスワード", "private", `書かないでほしいことに ${need} が無い`);

  /* 断り（TH-9） */
  const inaba = m.TIP_HELP.find((h) => /いなば食品/.test(h.q ?? ""));
  if (!inaba) bad("断り", "-", "呼び名の断りの件が無い");
  else if (inaba.say !== ctx.note) bad("断り", inaba.id, `特商法の表記と字が違う（表記: ${ctx.note}）`);

  /* 画面の字の行で Amazon Pay・PayPal と書くなら、同じ行に Doneru（TH-8。`TIP_PAY_WAYS` に足すと、ここで止まる） */
  for (const { f, t } of ctx.lines) if (AMAZON.test(t) && !DONERU.test(t)) bad("Amazon Pay", f, `画面の字に、Doneru を言わずに書いている: ${t.trim()}`);

  /* ほかの払いかたの先（TH-11） */
  if (ctx.other !== ctx.doneru) bad("リンク", "TIP_OTHER_WAY", `先 ${ctx.other} が content/site.ts の LINKS の doneru（${ctx.doneru}）と違う`);

  return out;
}

/* ---------------------------------------------------------------- 本物の表と画面 */

const real = loadTipHelp();
if (!Array.isArray(real.TIP_HELP) || !real.TIP_HELP.length) nothing("TIP_HELP が空か、取り出せない");
/*
 * 画面の部品は名前を定数で書くので、比べる前に開く。字の中は `${TIP_NAME}`、JSX の中は `{TIP_NAME}`
 * （#1477 から「何{TIP_NAME}届ける？」「いまは、{TIP_NAME}の受け付けを…」・特商法の断りも `{TIP_NAME}`）。
 * 開かないと、画面に在る字を「無い」と言い、特商法の断りとも食い違って見える
 */
const tipTs = read("content/tip.ts");
const NAMES = Object.fromEntries(
  ["TIP_NAME", "TIP_PLACE"].map((k) => [k, tipTs.match(new RegExp(`export const ${k} = "([^"]+)"`))?.[1]]),
);
for (const [k, v] of Object.entries(NAMES)) if (!v) nothing(`content/tip.ts の ${k} が読めない`);
const openNames = (src) =>
  Object.entries(NAMES).reduce((t, [k, v]) => t.replaceAll(`\${${k}}`, v).replaceAll(`{${k}}`, v), src);
const screen = openNames(
  SCREEN_FILES.filter((f) => existsSync(join(SITE, f)))
    .map((f) => read(f))
    .join("\n"),
).replace(/["`]\s*,\s*["`]/g, "");
const rawNote = tokushohoNote();
const note = rawNote && openNames(rawNote);
if (!note) nothing("app/tokushoho/page.tsx の断りの1行（tks-note）が読めない");
/* 画面の字の置き場（と字の定数の `content/tip.ts`）の、注でない行。Amazon Pay・PayPal を Doneru 抜きで書いていないかを見る */
const lines = [...SCREEN_FILES, "content/tip.ts"]
  .filter((f) => existsSync(join(SITE, f)))
  .flatMap((f) => read(f).split("\n").map((t) => ({ f, t })))
  .filter(({ t }) => !/^\s*(\*|\/\/|\/\*|\{\/\*)/.test(t));
/*
 * ほかの払いかたの先。島のリンクの表（`content/site.ts` の `LINKS`）と、応援所の字の定数（`TIP_OTHER_WAY`）の両方から引く。
 * 読むのは共通の読み手（`tools/sprites/tsread.mjs`）。自前の正規表現で読むと、欄の並びが変わっただけで黙って外れる（#694）
 */
const links = readArray(read("content/site.ts"), "LINKS", { keys: ["id", "href"], idKey: "id" });
must(links, "content/site.ts の LINKS");
const doneru = links.rows.find((x) => x.id === "doneru")?.href;
if (!doneru) nothing("content/site.ts の LINKS に doneru の先が読めない");
const other = readConst(tipTs, "TIP_OTHER_WAY").href;
if (!other) nothing("content/tip.ts の TIP_OTHER_WAY の先が読めない");
const ctx = { screen, note, today: new Date().toISOString().slice(0, 10), lines, doneru, other };

const plain = (m) => structuredClone({ TIP_HELP: m.TIP_HELP, TIP_HELP_CATS: m.TIP_HELP_CATS, TIP_HELP_SCREENS: m.TIP_HELP_SCREENS, TIP_HELP_ASK: m.TIP_HELP_ASK });
const byId = (m, id) => {
  const h = m.TIP_HELP.find((x) => x.id === id);
  if (!h) nothing(`対照に使う件 ${id} が無い（鍵を変えた？）`);
  return h;
};

/* ---------------------------------------------------------------- 対照 */

/** [名前, 崩しかた, 出てほしい印（null は「何も出ない」）]。崩しかたは表の写し `m` と画面の側の写し `c` を受ける */
const DRILLS = [
  ["鍵を重ねる", (m) => m.TIP_HELP.push({ ...m.TIP_HELP[0] }), "形"],
  ["手順に all と端末の両方", (m) => (byId(m, "o-blank").steps.all = ["x"]), "形"],
  ["戻ってきた紙を back の外で", (m) => (byId(m, "o-what").views = ["recorded"]), "形"],
  ["知らない戻ってきた紙", (m) => (byId(m, "d-done").views = ["delivered"]), "形"],
  ["説明に専門の言葉", (m) => (byId(m, "a-how").say += "トークンを使う。"), "言葉"],
  ["「」の中の画面の字は数えない", (m) => (byId(m, "o-what").steps = { all: ["「ポップアップとリダイレクト」を押す"] }), null],
  ["絵文字", (m) => (byId(m, "o-what").say += "👏"), "言葉"],
  ["「一切」", (m) => (byId(m, "c-privacy").say = "島は個人情報を一切取らない。"), "言葉"],
  ["パスワードを教えさせる", (m) => (byId(m, "a-password").steps = { all: ["パスワードを運営に教えてね"] }), "パスワード"],
  ["復元のページを指さない", (m) => (byId(m, "a-password").links = []), "パスワード"],
  ["払い直させる", (m) => (byId(m, "d-unknown").steps = { all: ["もう一度払ってね"] }), "払い直し"],
  ["打ち消しの付いた払い直しは数えない", (m) => (byId(m, "o-what").say = "もう一度払わないでね。"), null],
  ["確かめる道からメールを外す", (m) => (byId(m, "p-unsure").steps = { all: ["「確認する」を押す", "カードの明細を見る"] }), "払い直し"],
  ["二重の支払いを公開で", (m) => (byId(m, "p-double").ask = "public"), "非公開"],
  ["PayPay を使えると書く", (m) => (byId(m, "p-methods").say = "カードと PayPay で払える。"), "PayPay"],
  ["PayPay に「まだ」を添える", (m) => (byId(m, "p-paypay").say = "PayPay は、まだ使えない。"), "PayPay"],
  ["打ち消しが別の文にだけ在る", (m) => (byId(m, "p-methods").say = "PayPay で払える。コンビニ払いは使えない。"), "PayPay"],
  ["Amazon Pay を使えると書く", (m) => (byId(m, "p-amazonpay").say = "Amazon Pay で払える。"), "Amazon Pay"],
  ["Amazon Pay に「まだ」を添える", (m) => (byId(m, "p-amazonpay").say = "Amazon Pay は、まだ使えない。"), "Amazon Pay"],
  ["Doneru を言う Amazon Pay の文は数えない", (m) => (byId(m, "p-amazonpay").say = "Amazon Pay は、あやとの Doneru で払える。"), null],
  ["Amazon Pay の件から Doneru のリンクを外す", (m) => (byId(m, "p-amazonpay").links = byId(m, "p-amazonpay").links.filter((l) => !l.href.includes("//doneru.jp"))), "Amazon Pay"],
  ["ほかの件に、Doneru 抜きで PayPal と書く", (m) => byId(m, "p-methods").steps.all.push("PayPal で払う"), "Amazon Pay"],
  ["画面の字に、Doneru 抜きで Amazon Pay を足す", (m, c) => c.lines.push({ f: "content/tip.ts", t: 'export const TIP_PAY_WAYS = ["クレジットカード", "Amazon Pay"] as const;' }), "Amazon Pay"],
  ["ほかの払いかたの先が島のリンクの表と違う", (m, c) => (c.other = "https://doneru.jp/someone"), "リンク"],
  ["Doneru の別の先", (m) => (byId(m, "p-amazonpay").links[0] = { ...byId(m, "p-amazonpay").links[0], href: "https://doneru.jp/someone" }), "リンク"],
  ["断りの字を変える", (m) => (byId(m, "o-inaba").say = "関係ないです。"), "断り"],
  ["http のリンク", (m) => (byId(m, "a-password").links[0] = { ...byId(m, "a-password").links[0], href: "http://accounts.google.com/signin/recovery" }), "リンク"],
  ["公式でない置き場", (m) => byId(m, "p-unknown").links.push({ label: "x", href: "https://example.com/x", seen: "2026-11-28" }), "リンク"],
  ["画面に無い字を名指す", (m) => byId(m, "d-done").says.push("ちゅ～るが着きました"), "画面の字"],
  ["お休みの段の件を消す", (m) => (m.TIP_HELP = m.TIP_HELP.filter((h) => !h.at.includes("closed"))), "段"],
  ["非公開の書いてほしいことにパスワード", (m) => m.TIP_HELP_ASK.private.write.push("パスワード"), "パスワード"],
];

console.log("[対照] 本物の表を1か所ずつ崩した写し");
let off = 0;
const base = problems(plain(real), ctx).length;
for (const [name, breakIt, want] of DRILLS) {
  const m = plain(real);
  const c = { ...ctx, lines: [...ctx.lines] };
  breakIt(m, c);
  const got = problems(m, c);
  const fresh = got.length - base;
  const ok = want === null ? fresh === 0 : got.some((p) => p.rule === want) && fresh > 0;
  if (!ok) off++;
  console.log(`  ${ok ? "ok" : "NG"}  ${name}${ok ? "" : `  … 出たもの: ${got.map((p) => p.rule).join("・") || "なし"}`}`);
}
if (off) {
  console.log(`✕ 対照が ${off}件 外れた。本物は見ない`);
  process.exit(2);
}

/* ---------------------------------------------------------------- 本物 */

console.log("[本物] content/tip-help.ts");
const got = problems(plain(real), ctx);
for (const p of got) console.log(`  NG  [${p.rule}] ${p.id}: ${p.why}`);
const pri = real.TIP_HELP.filter((h) => h.ask === "private").length;
console.log(
  `件 ${real.TIP_HELP.length}（カテゴリ ${real.TIP_HELP_CATS.length}・非公開で聞く ${pri}）・公式のリンク ${new Set(real.TIP_HELP.flatMap((h) => (h.links ?? []).map((l) => l.href))).size}本・画面の字 ${real.TIP_HELP.flatMap((h) => h.says ?? []).length}を見た。破った所 ${got.length}`,
);
process.exit(got.length ? 1 : 0);
