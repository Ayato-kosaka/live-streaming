/**
 * **ショートの付箋の板で、見本が語の途中で折れず、足元のボタンの下から字や写真がのぞかないか**を、本物の部品と css をブラウザに
 * 描いて px で見る。（V-A06-6・V-A06-7）
 *
 *     node site/selftest/gamev4_fusen_fit_selftest.mjs
 *     BREAK=peek node site/selftest/gamev4_fusen_fit_selftest.mjs    # 対照を1本だけ → 1
 *     SHOT=/tmp/fusen.png node site/selftest/gamev4_fusen_fit_selftest.mjs   # 並べて撮る
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）。
 *
 * 起きたこと（2026-12-25 の審査）: 見本が「すき／焼き」「は／ちみつ」と折れた。足元に貼り付く「書きはじめる」の下の約20pxに、
 * 見本の写真の端や、次の付箋の字が見えた。次の審査で、断りの1行だけがリンクの欄の下に残り、足元のボタンを何度押しても、断られた
 * 訳が画面の外に出ているだけだった（390×844・360×640・1280×800）。
 *
 * | 足 | 見ていること |
 * | --- | --- |
 * | `phrase` | 見本の全部（掲示板と同じ部品）で、句（`lib/shortNote.ts` の `|`）が1行に収まり、紙の幅からはみ出さない |
 * | `corner` | 広い画面で、足元の帯の角が、板の丸い角からはみ出さない |
 * | `send` | 足りるだけ書けたら、板をどこまで送っても「貼る」が足元に見えている |
 * | `err` | 足りるだけ書けて貼るのを断られたら、板をどこまで送っても、断りの1行がぜんぶ、送るボタンのすぐ上に見えている |
 * | `peek` | 板をどこまで送っても、足元のボタンの左右と下は板の地の色の帯で、うしろの見本を触れない（＝見えない） |
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { faces4, FONT4, READY4 } from "./faces4.mjs";
import { read, report, stage4, stop } from "./parts4.mjs";

const PLACE = "components/game/v4/screens/place";
const CSS = ["app/css/tokens.css", "components/game/v4/ui/ui4.css", "components/ui/shortnote.css", `${PLACE}/editroom4.css`];
/** 板を出す画面（幅×高さ） */
const SIZES = [[390, 844], [390, 664], [375, 667], [360, 640], [1280, 800]];
const CHROME = [process.env.CHROME, "/opt/pw-browsers/chromium-1194/chrome-linux/chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((p) => p && existsSync(p));
if (!CHROME) stop("ブラウザが無い");

/** 1つの枠の中で測る */
function measure(doc) {
  const out = { phrase: [], corner: [], send: [], err: [], peek: [], n: 0 };
  const win = doc.defaultView;
  const size = `${win.innerWidth}×${win.innerHeight}`;
  for (const i of doc.querySelectorAll(".sn-sheet dd i")) {
    out.n++;
    const g = doc.createRange();
    g.selectNodeContents(i);
    const rows = new Set([...g.getClientRects()].filter((q) => q.width).map((q) => Math.round(q.top))).size;
    if (rows !== 1) out.phrase.push(`${size}: 句「${i.textContent}」が ${rows} 行`);
    if (i.getBoundingClientRect().right > i.closest("dd").getBoundingClientRect().right + 1) out.phrase.push(`${size}: 句「${i.textContent}」が紙からはみ出す`);
  }
  const body = doc.querySelector(".u4-body");
  const sends = !doc.querySelector("[data-fusen-start]");
  const btn = doc.querySelector(sends ? "[data-fusen-send] .u4-btn" : "[data-fusen-start]");
  const max = body.scrollHeight - body.clientHeight;
  if (!btn || max < 60) return out.peek.push(`${size}: 送れる板に、足元のボタンが無い`), out;
  if (win.innerWidth >= 640) {
    const p = doc.querySelector(".u4-panel").getBoundingClientRect();
    for (const x of [p.left + 2, p.right - 2]) if (doc.elementFromPoint(x, p.bottom - 2)?.closest(".fs4-dock")) out.corner.push(`${size}: 足元の帯の角が、板の丸い角からはみ出す`);
  }
  for (let k = 0; k <= 8; k++) {
    body.scrollTop = (max * k) / 8;
    const b = btn.getBoundingClientRect();
    const r = body.getBoundingClientRect();
    if (sends && (b.bottom > r.bottom + 1 || b.top < r.top)) {
      out.send.push(`${size}: 書けたのに、送るボタンが板の外に在る（${k}/8 まで送った所）`);
      continue;
    }
    const says = doc.querySelector(".fs4-err");
    if (says) {
      const e = says.getBoundingClientRect();
      const seen = (y) => says.contains(doc.elementFromPoint((e.left + e.right) / 2, y));
      out.n++;
      if (e.top < r.top || e.bottom > Math.min(r.bottom, win.innerHeight) || !seen(e.top + 3) || !seen(e.bottom - 3)) out.err.push(`${size}: 断りの1行が見えない（${k}/8 まで送った所。上端 ${Math.round(e.top)}px・板の下端 ${Math.round(r.bottom)}px）`);
      else if (e.bottom > b.top || b.top - e.bottom > 16) out.err.push(`${size}: 断りの1行が、送るボタンのすぐ上に無い（すきま ${Math.round(b.top - e.bottom)}px）`);
    }
    if (b.bottom > r.bottom + 1) out.peek.push(`${size}: 足元のボタンが板の外に出る`);
    /* 帯に入っていない送るボタンは、のぞくかではなく、見えているか（上の `send`）だけを見る */
    if (sends && !btn.closest(".fs4-dock")) continue;
    for (const x of [r.left + 4, b.left + 24, (b.left + b.right) / 2, b.right - 24, r.right - 4]) {
      const low = win.innerWidth >= 640 && (x < r.left + 22 || x > r.right - 22) ? 22 : 1;
      for (let y = b.top + b.height / 2; y < r.bottom - low; y += 3) {
        if (x > b.left && x < b.right && y < b.bottom) continue;
        out.n++;
        const e = doc.elementFromPoint(x, y);
        if (!e?.closest(".fs4-dock")) out.peek.push(`${size}: ボタンのまわりに ${e?.className || e?.tagName} がのぞく（下から ${Math.round(r.bottom - y)}px）`);
      }
    }
  }
  return out;
}

async function run(swap, first) {
  const S = stage4({
    swap,
    stub: { "@/lib/auth": { useAuth: () => ({ user: null, token: async () => null }) }, "@/lib/dests": { useDests: () => ({ added: null, read: "wait" }) }, "@/lib/liveStats": { useLimits: () => ({ note: 2000, link: 2048 }) }, "../functions/src/game/v4/serve.ts": {}, "../functions/src/game/v4/studio.ts": {} },
  });
  const { FusenPad4 } = S.load(`${PLACE}/Fusen4.tsx`);
  const { ShortSamples } = S.load("components/ui/ShortNote.tsx");
  const { shortFormOf } = S.load("lib/shortNote.ts");
  const samples = ["shorts-idea", "shorts-improvement-idea"].map(shortFormOf).flatMap((f) => f.samples.map((s) => S.html(S.h(ShortSamples, { form: { ...f, samples: [s] } }))));
  const padOf = () => S.html(S.h(FusenPad4, { dests: [{ id: "shorts-idea", name: "案" }], tab: "write", work: 2, more: 0, perk: true, onClose() {}, onPosted() {}, onFailed() {} }));
  const D = S.load(`${PLACE}/fusenDraft4.ts`);
  const [a, b] = [shortFormOf("shorts-idea").samples[0], S.load("lib/shortNote.ts").NO_VALS];
  D.setDraft4({ vals: a });
  const full = padOf();
  /* 断りの字は、電話番号の形の字を入れたときの1行（`lib/ask.ts`。いちばん長い） */
  D.setDraft4({ err: "メールアドレスや電話番号は、みんなが読む付箋には貼れないよ。" });
  const refused = padOf();
  D.setDraft4({ vals: b, err: null });
  const pad = padOf();
  /* ほかの見本は、板のうしろ（同じ幅の列）に並べる */
  const htmls = [pad, full, refused].map((p) => `<div style="padding:0 16px">${samples.join("")}</div>${p}`);
  const css = CSS.map((f) => swap.get(f) ?? read(f)).join("\n");
  const docs = htmls.map((html) => `<!doctype html><meta charset=utf-8><style>${faces4(html)}*{box-sizing:border-box}body{margin:0;font:700 16px/1.6 ${FONT4}}${css}*{animation:none!important}</style>${html}`);
  const work = mkdtempSync(join(tmpdir(), "fusen-"));
  const page = join(work, "fit.html");
  writeFileSync(
    page,
    `<!doctype html><meta charset=utf-8><style>body{margin:8px;display:flex;gap:8px;align-items:flex-start}iframe{border:0;flex:none}pre{display:none}</style>` +
      docs.flatMap((doc) => SIZES.map(([w, h]) => `<iframe width=${w} height=${h} srcdoc="${doc.replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"></iframe>`)).join("") +
      `<pre id=out></pre><script>${READY4};const m=${measure};onload=async()=>{const d=[...document.querySelectorAll("iframe")].map(f=>f.contentDocument);await ready4(d);out.textContent=JSON.stringify(d.map(m))}</script>`,
  );
  const args = ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--disable-web-security", `--user-data-dir=${join(work, "u")}`, "--window-size=1600,900", "--virtual-time-budget=4000"];
  try {
    if (first && process.env.SHOT) execFileSync(CHROME, [...args, `--screenshot=${process.env.SHOT}`, pathToFileURL(page).href], { stdio: "pipe", timeout: 90000 });
    const dump = () => execFileSync(CHROME, [...args, "--dump-dom", pathToFileURL(page).href], { stdio: "pipe", timeout: 60000, maxBuffer: 1e8 }).toString();
    let dom;
    try {
      dom = dump();
    } catch (e) {
      /* 混んだ箱でブラウザが起きないことがある（時間切れだけ、もう1回。測った答えは変わらない） */
      if (e?.code !== "ETIMEDOUT") throw e;
      dom = dump();
    }
    const got = /<pre id="out">([^<]+)<\/pre>/.exec(dom);
    if (!got) stop("ブラウザが測った数を返さない");
    const all = JSON.parse(got[1].replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&"));
    return { phrase: all.flatMap((x) => x.phrase), corner: all.flatMap((x) => x.corner), send: all.flatMap((x) => x.send), err: all.flatMap((x) => x.err), peek: [...new Set(all.flatMap((x) => x.peek))], n: all.reduce((a, x) => a + x.n, 0) };
  } catch (e) {
    return stop(`ブラウザで描けない: ${String(e?.message ?? e).split("\n")[0]}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

let first = true;
await report({
  title: "ショートの付箋の板で、見本は語の途中で折れず、断りはボタンのすぐ上に出て、足元のボタンの下から何ものぞかない",
  legs: ["phrase", "corner", "send", "err", "peek"],
  run: (swap) => {
    const f = first;
    first = false;
    return run(swap, f);
  },
  least: 400,
  controls: [
    /* 句に分けずに出す（前の作り。1文が1つの塊になり、中で折れる） */
    ["unsplit", "phrase", "lib/shortNote.ts", 'x.split("|"))', '[x.split("|").join("")])'],
    ["square", "corner", `${PLACE}/editroom4.css`, "{ .fs4-dock { border-radius: 0 0 22px 22px; } }", "{ .fs4-dock { border-radius: 0; } }"],
    /* 書けても、送るボタンをリンクの欄の下に置いたまま（前の作り） */
    ["under", "send", `${PLACE}/Fusen4.tsx`, 'className={ready ? "fs4-send fs4-dock" : "fs4-send"}', 'className="fs4-send"'],
    /* 断りの1行を、足元の帯の外（リンクの欄の下）に置いたまま（前の作り） */
    ["far", "err", `${PLACE}/Fusen4.tsx`, '{begun || text ? (\n        <div ref={foot} className={ready ? "fs4-send fs4-dock" : "fs4-send"} data-fusen-send={ready ? "dock" : ""}>\n          {says}', '{says}\n      {begun || text ? (\n        <div ref={foot} className={ready ? "fs4-send fs4-dock" : "fs4-send"} data-fusen-send={ready ? "dock" : ""}>'],
    /* 帯を敷かず、ボタンだけを足元に貼り付ける（前の作り） */
    ["peek", "peek", `${PLACE}/editroom4.css`, "bottom: -20px; z-index: var(--in4-1); margin: 0 -16px -20px; padding: 18px 16px 20px;", "bottom: 0; z-index: var(--in4-1);"],
    /* 帯が板の下の余白まで届かない */
    ["short", "peek", `${PLACE}/editroom4.css`, "bottom: -20px; z-index", "bottom: 0; z-index"],
  ],
});
