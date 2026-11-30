/**
 * 応援所（`/tip`）を、**端末の真似ごとに「開いてから『届きました』まで」の短い動画**にする（#1480 の3。依頼の端末別の動画）。
 *
 *   node tools/tip/tip_devices.mjs     # 回すのは Actions（`tip_e2e.yml` を `what=devices` で）。作業箱では回さない
 *
 * 端末は4つ: iPhone の Safari・Android の Chrome・LINE の中のブラウザ・パソコンの Chrome。
 * **どれも実機ではない。** Playwright の端末の真似（画面の大きさ・UA・指の操作）を、Chromium で動かす。
 * 真似では確かめられないもの（Safari のポップアップの止め方・LINE の中での Google のログインの断り・本物の文字の板など）は
 * 動画に映らない。何が映らないかは PR とこの道具の表（`LIMITS`）に書く。
 *
 * 払うのは**テストの支払い**（`tip_e2e.mjs` の試しの人。custom claim `tipTest: true`。決定の記録 0029）。
 * 支払いの画面がテスト（`cs_test_`）でなければ、払わずに止める。試しの人・ログイン・支払いの画面の部品は
 * `tip_e2e.mjs` のものをそのまま使う（同じことを2か所に書かない）。
 *
 * ## 動画（1台1本。`device-<端末>.mp4`）
 *
 * - 押すところは、押す直前に**橙の枠と指の丸**で示す（面の中に重ねる。`ring`）
 * - 字幕だけで分かるように、段ごとの1行を画面の下の帯に出す（`CAPS`。面の案内鳥の字と同じ言い方）。音は無い
 * - 帯の1行目に「テストの支払い・◯◯の真似（実機ではありません）」
 * - **帯の字は、撮る前に測る**（`tip_band.mjs`）。書き出しと同じ drawtext で描いて字の画素の右端を見て、幅に入らなければ
 *   1行目は折る・それでもだめなら縮める、字幕はそろえて縮める。下限まで縮めても入らなければ、**払う前に止まる**（終了コード 1）。
 *   書き出したあとも、字幕ごとに1コマ抜いて帯の字の右端を測り、確かめの表に出す。字や端末の名前を変えたら
 *   `node tools/tip/tip_devices.mjs --fit` で測れる（撮らない・払わない。Playwright と Firebase を読まない。ffmpeg と IPA ゴシックが要る）
 * - 支払いの画面の欄（メール・カード番号・期限・CVC・名義）は、撮る前にブラウザの中で塗る（`tip_e2e.mjs` の `stripeVeil`）。
 *   試しの人の名前は架空（「案内鳥のためし」）
 * - コマは届いた時刻つきで残し（CDP の screencast）、1/30 秒の刻みに並べて書く（`tip_flow.mjs` と同じ。
 *   Playwright の録画は演出の山で間延びする）
 *
 * LINE だけ、**ログインする前の面**と、そこで開いた「困ったときはこちら」を1枚ずつ撮る（`device-line-signedout.png`・
 * `device-line-help.png`）。LINE の中では Google がログインを断ることがあるので、動画（ログインしたあと）だけでは足りない。
 *
 * ## 書くもの（`<OUT>/pub/` が枝 `review-media/tip-devices` に載る）
 *
 * `device-<端末>.mp4`・ポスター `device-<端末>.webp`・確かめのコマ `device-<端末>-<場面>.png`・`devices.json`・`summary.md`。
 * コマ（`<OUT>/frames/`）は公開の枝に載せない。
 *
 * ## 面に出す（応援所の「困ったときはこちら」の「動画で見る」）
 *
 * 面は `site/public/tip/howto/` に置いた写しを出す（`site/components/tip/TipHowto.tsx`。押すまで読まない）。
 * **面の押しどころや字を変えたら、ここで撮り直して、`device-<端末>.mp4` と `device-<端末>.webp` の8つを置き替える。**
 * 1本 `MAX_BYTES`（2MB）を超えたら、ここで crf を上げて縮める（作業箱では縮めない）。
 * ポスターは「① 応援する金額を選ぶ」の出だしのコマ（`POSTER_AT`）。
 *
 * 終了コード: 0=4台とも「届きました」まで撮れて書けた / 1=撮れたが条件に外れる・帯の字が入らない（撮る前に止めた） /
 * 2=回せなかった（準備・本番の鍵・CAPTCHA・帯の見張りが落ちられない）
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chromePath } from "../sprites/chrome.mjs";
import { LS, LS_SMALL, PAD, drawOf, drill, inkOnVideo, layBand } from "./tip_band.mjs";

/** `--fit`: 帯の字が入るかを測るだけ（撮らない・払わない）。Playwright と Firebase（`tip_e2e.mjs`）を読まずに回る */
const FIT = process.argv.includes("--fit");
const { chromium, devices } = FIT ? { chromium: null, devices: {} } : await import("../sprites/node_modules/playwright-core/index.mjs");
const e2e = FIT ? null : await import("./tip_e2e.mjs");
/* ブラウザの箱は試しの端末の印つきでだけ作る（応援所の道のりの数に入れない。決定の記録 0037） */
const testDevice = FIT ? null : await import("./test_device.mjs");

const OUT = process.env.TIP_DEVICES_OUT || "/tmp/tip-devices";
const PUB = join(OUT, "pub");
const FRAMES = join(OUT, "frames");
const SITE = e2e?.SITE ?? "";
const FPS = e2e?.FLOW_FPS ?? 30;
/** 1台で払う額。ボタンで選べる額にする（打つより押すほうが、見て分かる） */
const YEN = 500;
const MESSAGE = "いつも見てます";
/** 1本の長さの上限（秒）。区切りの時刻がおかしいときに、長い動画を書かない */
const MAX_SEC = 120;
/** 1本の重さの目安。面の「動画で見る」で押した人が落とす重さなので、超えたら crf を上げて縮める */
const MAX_BYTES = 2 * 1024 * 1024;
/** ポスターにする場面（`CAPS` の始めの印）と、そこから何秒あとか。面が読み終わって金額の紙が見えている時刻 */
const POSTER_AT = ["form", 0.6];
const BG = "0x1c2127";

const say = (s) => console.log(`[tip-devices] ${s}`);
const sleep = e2e?.sleep;
const why = e2e?.why ?? ((e) => String(e?.message ?? e).split("\n")[0].slice(0, 160));

/* iPhone の LINE の中のブラウザの UA（`Line/` が付く。Safari の「Version/…」は付かない） */
const LINE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Safari Line/14.19.1";

/**
 * 端末。`ctx` は Playwright の端末の真似（`devices`）。**Chromium で動かす**（`defaultBrowserType` は外す）。
 * `out` は書き出す動画の面の大きさ（帯を除く）、`cap` は帯の背と字の大きさ（上限）。
 * 字が帯の幅に入るかは、ここで目分量で決めない。`tip_band.mjs` が書き出しと同じ描きかたで測って、折る・縮める・止める
 * （2026-11-29 の撮り直しで、幅 540・17px の「LINE の中のブラウザ」の行の閉じかっこが切れて面に出た）
 */
const DEVICES = [
  {
    tag: "iphone",
    name: "iPhone の Safari",
    ctx: { ...devices["iPhone 13"], defaultBrowserType: undefined },
    out: { w: 540, h: 920 },
    cap: { band: 160, size: 27, small: 16 },
  },
  {
    tag: "android",
    name: "Android の Chrome",
    ctx: { ...devices["Pixel 7"], defaultBrowserType: undefined },
    out: { w: 540, h: 1100 },
    cap: { band: 160, size: 27, small: 16 },
  },
  {
    /* LINE の中の画面は、上に LINE の帯、下に戻る・進むの帯が出るので、見える背が Safari より低い（大きさは目安） */
    tag: "line",
    name: "LINE の中のブラウザ",
    ctx: { ...devices["iPhone 13"], defaultBrowserType: undefined, viewport: { width: 390, height: 620 }, userAgent: LINE_UA },
    out: { w: 540, h: 858 },
    cap: { band: 160, size: 27, small: 16 },
  },
  {
    tag: "pc",
    name: "パソコンの Chrome",
    ctx: { ...devices["Desktop Chrome"], defaultBrowserType: undefined, viewport: { width: 1280, height: 800 } },
    out: { w: 1280, h: 800 },
    cap: { band: 130, size: 32, small: 19 },
  },
];

/**
 * 真似では確かめられないこと（PR に貼る表と同じ。動画のどこにも映らない）。
 * `[端末, こと, なぜ真似で見えないか, どこで見るか]`
 */
export const LIMITS = [
  ["ぜんぶ", "Google のログインの画面（YouTube でログイン → アカウントを選ぶ → 許可）", "試しの人はカスタムトークンで入る。Actions から本物の Google の画面は通せない（人の確認が出る）", "あやとの実機（iPhone・Android・PC）"],
  ["ぜんぶ", "本物の文字の板（キーボード）が出たときに、金額と「内容を確認する」が隠れないか", "真似の端末には文字の板が無い（`tip_screens.mjs` の `softKeys` が画面の背を縮めて真似る）", "実機"],
  ["ぜんぶ", "PayPay・Apple Pay・Google Pay", "PayPay は Stripe の審査待ちで出ない。Apple Pay は Safari（WebKit）の `ApplePaySession` が要り、Chromium には無い。Google Pay は支払いの用意のあるブラウザでしか出ない", "実機（審査のあと）"],
  ["iPhone", "Safari のポップアップの止め方（押してから間があくと、ログインの窓を開かせない）", "Chromium はポップアップを止めない。面は止められたら同じ画面のまま移る道（redirect）に切り替えるが、その道は真似では通らない", "iPhone の実機"],
  ["iPhone", "Safari の見た目（下のアドレスバーの伸び縮み・字の太さ・入ったときの拡大）", "描くのは Chromium。画面の大きさと UA だけを iPhone 13 にしている", "iPhone の実機"],
  ["LINE", "LINE の中での Google のログインの断り（「このブラウザまたはアプリは安全でない可能性があります」）", "Google が断るのは本物の LINE の中の画面。真似は UA の字を替えただけで、Google の画面にも行かない", "LINE の実機。面は「困ったときはこちら」の『LINE や X、Instagram から開いたら、ログインできない』で Safari・Chrome へ案内する"],
  ["LINE", "LINE の上の帯・下の帯・「ブラウザで開く」のメニュー", "LINE が自分で描く帯で、面の外。真似は見える背を低くしただけ", "LINE の実機"],
  ["Android", "Chrome の「ページを翻訳」の帯・文字の大きさの設定", "端末の設定で、真似には無い", "Android の実機"],
  ["PC", "ブラウザの拡大（125%・150%）・Windows の字", "真似は 100%・Linux の字", "PC の実機"],
];

/* ---------------------------------------------------------------- 押すところを示す */

/**
 * 押す直前に、**押すところを橙の枠で囲み、真ん中に指の丸**を置く（0.9秒。そのあと消える）。
 * 面の中（いちばん上の枠）に重ねる。押す・打つは邪魔しない（`pointer-events: none`）。
 * 支払いの画面の欄の上にも出す（欄の塗りは `stripeVeil` の板。枠は板の外側に出るので、欄は塗ったまま）
 */
async function ring(page, loc, ms = 900) {
  await loc.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => null);
  const b = await loc.boundingBox().catch(() => null);
  if (!b) return;
  await page
    .evaluate(
      ({ x, y, width: w, height: h, ms }) => {
        const top = document.documentElement || document.body;
        if (!top) return;
        const box = document.createElement("div");
        box.setAttribute("aria-hidden", "true");
        box.style.cssText =
          `position:fixed;left:${x - 6}px;top:${y - 6}px;width:${w + 12}px;height:${h + 12}px;box-sizing:border-box;` +
          "border:4px solid #ff7a00;border-radius:14px;box-shadow:0 0 0 4px rgba(255,122,0,.28);" +
          "z-index:2147483647;pointer-events:none;transition:opacity .35s";
        const dot = document.createElement("div");
        dot.setAttribute("aria-hidden", "true");
        const d = Math.max(22, Math.min(40, h * 0.7));
        dot.style.cssText =
          `position:fixed;left:${x + w / 2 - d / 2}px;top:${y + h / 2 - d / 2}px;width:${d}px;height:${d}px;border-radius:50%;` +
          "background:rgba(255,122,0,.55);border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);" +
          "z-index:2147483647;pointer-events:none;transition:opacity .35s";
        top.appendChild(box);
        top.appendChild(dot);
        setTimeout(() => {
          box.style.opacity = "0";
          dot.style.opacity = "0";
          setTimeout(() => {
            box.remove();
            dot.remove();
          }, 400);
        }, ms + 250);
      },
      { ...b, ms }
    )
    .catch(() => null);
  await sleep(ms);
}

/** 示してから押す（指の端末は tap、PC は click） */
async function press(page, loc, touch) {
  await ring(page, loc);
  if (touch) await loc.tap();
  else await loc.click();
}

/* ---------------------------------------------------------------- 字幕 */

/** 段ごとの1行（`[始めの印, 終わりの印, 字]`）。面の案内鳥と同じ言い方にする（`components/tip/TipFrame.tsx`）。
 *  改行は読む切れ目として手で書く（帯の幅に入らなければ `tip_band.mjs` が縮めるか止める。勝手には折らない） */
const yenLabel = `${YEN.toLocaleString("ja-JP")}円`;
const CAPS = [
  ["opened", "form", "応援所を開く（ログインしたあと）"],
  ["form", "amount", "① 応援する金額を選ぶ"],
  ["amount", "message", "② あやとへのメッセージを書く\n（書かなくても送れます）"],
  ["message", "check", "③「内容を確認する」を押す\n（まだお支払いはされません）"],
  ["check", "stripe", `④ 内容をたしかめて\n「${yenLabel}を払う」を押す`],
  ["stripe", "submit", "⑤ Stripe の画面でカードを入れて\n「支払う」を押す（欄は塗ってあります）"],
  ["submit", "recorded", "⑥ 応援所にもどって、お届けを待つ\n（もう一度払わない）"],
  ["recorded", "end", "「ちゅ～るが届きました！」が出たら\n完了。画面を閉じても大丈夫"],
];

/* ---------------------------------------------------------------- 1台ぶん */

/**
 * LINE の、ログインする前の面と「困ったときはこちら」（1枚ずつ）。LINE の中の困りごとが先に出ているかも控える
 */
async function lineBefore(browser, dev) {
  const ctx = await testDevice.tipContext(browser, { ...dev.ctx, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  const page = await ctx.newPage();
  const out = { signedOut: false, help: false, inappFirst: null };
  try {
    await page.goto(`${SITE}/tip`, { waitUntil: "domcontentloaded" });
    out.signedOut = await page
      .locator("button.tip-signin")
      .waitFor({ state: "visible", timeout: 30000 })
      .then(() => true)
      .catch(() => false);
    await sleep(1500);
    await page.screenshot({ path: join(PUB, "device-line-signedout.png") }).catch(() => null);
    const go = page.locator("button.tip-helpgo").first();
    if (await go.isVisible().catch(() => false)) {
      await go.click();
      out.help = await page
        .locator("dialog.tip-help[open] .th-first .th-one")
        .first()
        .waitFor({ timeout: 15000 })
        .then(() => true)
        .catch(() => false);
      await sleep(600);
      /* 「この画面で多いこと」に、アプリの中で開いたときの1件が入っているか（字で見る。鍵は面に出ていない） */
      out.inappFirst = await page
        .evaluate(() => [...document.querySelectorAll("dialog.tip-help .th-first .th-one")].some((e) => /LINE/.test(e.textContent ?? "")))
        .catch(() => null);
      await page.screenshot({ path: join(PUB, "device-line-help.png") }).catch(() => null);
    }
  } catch (e) {
    out.error = why(e);
  } finally {
    await ctx.close().catch(() => null);
  }
  return out;
}

async function runDevice(browser, dev, uid) {
  const row = { tag: dev.tag, name: dev.name, marks: {}, outcome: null };
  const mark = (k) => {
    row.marks[k] = Date.now();
  };
  const touch = !!dev.ctx.hasTouch;
  const vw = dev.ctx.viewport.width;
  const vh = dev.ctx.viewport.height;
  const ctx = await testDevice.tipContext(browser, { ...dev.ctx, locale: "ja-JP", timezoneId: "Asia/Tokyo" });
  /* 支払いの画面の欄は、ブラウザの中で塗ってから撮る（`tip_e2e.mjs` と同じ） */
  await ctx.addInitScript(e2e.stripeVeil);
  await e2e.tapCheckout(ctx);
  /* 試しの人は、あやと本人のチャンネル（公開の ID）を借りている（`tip_e2e.mjs` の `makeTester`）。
     初めての人に見せる動画で「送る人」の顔にあやとの写真が出ないよう、面が読む `/me` の写真の欄だけを空にする
     （名前は架空の「案内鳥のためし」のまま。口と支払いは本物のまま通す） */
  await ctx.route(
    (u) => u.href.startsWith(`${SITE}/island-api/me`),
    async (route) => {
      const resp = await route.fetch();
      let body = await resp.text();
      try {
        const j = JSON.parse(body);
        for (const k of ["photo", "channelPhoto"]) if (j && typeof j === "object" && k in j) j[k] = null;
        body = JSON.stringify(j);
      } catch {
        /* JSON でない返事はそのまま */
      }
      return route.fulfill({ response: resp, body });
    }
  );
  const page = await ctx.newPage();
  let cam = null;
  try {
    const token = await e2e.customToken(uid);
    await e2e.signIn(page, uid, token);
    /* 撮るのはログインの控えを置いたあと、開き直すところから（控えを置く途中の面は映さない） */
    const scale = touch ? 2 : 1;
    cam = await e2e.startCam(ctx, page, join(FRAMES, dev.tag), { width: vw * scale, height: vh * scale });
    await e2e.openForm(page, mark);
    await sleep(2500);

    /* ① 金額のボタン */
    await e2e.glide(page, ".tip-presets");
    const preset = page
      .locator("button.tip-preset")
      .filter({ hasText: new RegExp(`^\\s*${YEN.toLocaleString("ja-JP")}\\D`) })
      .first();
    if (await preset.isVisible().catch(() => false)) await press(page, preset, touch);
    else await page.locator(e2e.AMOUNT).fill(String(YEN));
    mark("amount");
    row.amountBy = (await page.locator(e2e.AMOUNT).inputValue()).replace(/[,\s]/g, "") === String(YEN) ? "ボタン" : "打った";
    await sleep(1500);

    /* ② メッセージ（1字ずつ） */
    const box = page.locator("textarea.tip-msg");
    await e2e.glide(page, "textarea.tip-msg");
    await press(page, box, touch);
    await box.pressSequentially(MESSAGE, { delay: 140 });
    mark("message");
    await sleep(1300);

    /* ③ 内容を確認する → ④ 払う（口の返事は `tapCheckout` が面に渡す前に読む） */
    await ring(page, page.locator("button.tip-go").first());
    const ws = e2e.watchSessions(page);
    const r = await e2e.pressPay(page, async () => {
      mark("check");
      await sleep(700);
      await e2e.glide(page, "section.tip-paper h2", "start");
      await sleep(3200);
      await e2e.glide(page, "button.tip-go");
      await ring(page, page.locator("button.tip-go").first());
    });
    const url = typeof r.body?.url === "string" ? r.body.url : "";
    e2e.mask(url);
    ws.grab(url);
    if (r.status !== 200 || !url) {
      ws.stop();
      row.outcome = `checkout ${r.status} ${r.body?.error ?? ""}`.trim();
      return row;
    }
    await page.waitForURL((u) => u.hostname.endsWith("stripe.com"), { timeout: 30000 });
    mark("stripe");
    const cs = await e2e.sessionOf(ws, 15000);
    if (!cs || !cs.startsWith("cs_test_")) {
      ws.stop();
      /* **テストの支払い画面だと分からなければ払わない** */
      row.outcome = cs ? "live" : "no-session";
      return row;
    }

    /* ⑤ 支払いの画面（テストのカード。欄は塗ってある） */
    const flow = { yen: YEN, marks: {}, currency: null };
    const email = `tip-e2e-${randomBytes(4).toString("hex")}@example.com`;
    e2e.mask(email);
    const paid = await e2e.payOnStripe(page, email, join(PUB, `device-${dev.tag}-pay`), null, flow, (l) => ring(page, l, 700));
    ws.stop();
    row.currency = flow.currency;
    row.veil = Array.isArray(flow.veil) ? flow.veil.reduce((a, x) => [a[0] + x.filled, a[1] + (x.covers ?? 0)], [0, 0]) : null;
    row.outcome = paid.outcome;
    if (paid.t0) row.marks.submit = paid.t0;
    if (paid.back) row.marks.back = paid.back;
    if (paid.outcome !== "done") return row;

    /* ⑥ 戻った面が口に聞いて「届きました」を出すまで */
    const [scr, doc] = await Promise.all([
      e2e.watchScreen(page, (x) => ["recorded", "unknown", "notpaid"].includes(x.view), 60000),
      e2e.waitSiteTip(cs, 40000),
    ]);
    row.views = scr.views;
    if (scr.last.view === "recorded") row.marks.recorded = scr.at;
    row.doc = doc ? { livemode: doc.livemode, amount: doc.amount, status: doc.status, own: doc.uid === uid } : null;
    /* 配送の絵が止まるまで撮る */
    await sleep(5000);
    mark("end");
    return row;
  } catch (e) {
    row.outcome = row.outcome ?? `止まった: ${why(e)}`;
    return row;
  } finally {
    if (cam) row.cam = await cam.stop().catch((e) => ({ error: why(e) }));
    await ctx.close().catch(() => null);
  }
}

/* ---------------------------------------------------------------- 書き出し */

/** 日本語の書体（`ffmpeg.sh fonts-ipafont-gothic`）。無ければ字が豆腐になるので書かない */
function fontFile() {
  const r = spawnSync("fc-match", ["-f", "%{file}", "IPAGothic:lang=ja"], { encoding: "utf8" });
  const f = String(r.stdout ?? "").trim();
  if (f && existsSync(f) && /ipa|gothic|cjk|noto.*jp/i.test(f)) return f;
  return ["/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", "/usr/share/fonts/truetype/fonts-japanese-gothic.ttf"].find((p) => existsSync(p)) ?? null;
}

/** 帯の1行目 */
const labelOf = (dev) => `テストの支払い・${dev.name}の真似（実機ではありません）`;

/**
 * 4台の帯の置きかたを、**撮る前に**決める（払ってから字が入らないと分かっても遅い）。先に見張りが落ちられるかを確かめる。
 * 返り: `{ plans: { 端末: layBand の返り } }`、止めるときは `{ code, stopped }`
 */
function planBands(font) {
  const dir = join(FRAMES, "band");
  rmSync(dir, { recursive: true, force: true });
  const broken = drill(font, join(dir, "drill"));
  if (broken) return { code: 2, stopped: `帯の字の見張りが落ちられない（${broken}）。測りかたを直すまで撮らない` };
  const plans = {};
  for (const dev of DEVICES) {
    const p = layBand(font, { w: dev.out.w, band: dev.cap.band, small: dev.cap.small, size: dev.cap.size, label: labelOf(dev), caps: CAPS.map((c) => c[2]) }, join(dir, dev.tag));
    if (p.error) return { code: 1, stopped: `帯の字が入らない（${dev.name}: ${p.error}）。字を短くするか、帯の背と字の上限（\`DEVICES\` の cap）を見直す` };
    say(`${dev.name}: 帯 1行目 ${p.label.lines.length}行・${p.label.size}px・字幕 ${p.caps.size}px・右端 ${p.right}/${p.room}・下端 ${p.bottom}/${dev.cap.band}`);
    plans[dev.tag] = p;
  }
  return { plans };
}

/**
 * 1台ぶんを mp4 にする。コマを開いた時刻から終わりまで 1/30 秒ずつ刻み、刻みごとに「その時刻までに届いたいちばん新しいコマ」を当てる
 * （`tip_flow.mjs` の `lay` と同じ）。下に帯を足して、1行目に「テストの支払い・◯◯の真似」、その下に段の字幕。
 * 帯の字の置きかた（折りかた・大きさ・字のファイル）は `planBands` が測って決めたもの（`plan`）をそのまま描く
 */
function encode(dev, row, font, plan) {
  const m = row.marks;
  const S = m.opened;
  const E = m.end;
  if (!S || !E) return { error: "始めか終わりの印が無い（届きましたまで撮れていない）" };
  const span = (E - S) / 1000;
  if (!(span > 5) || span > MAX_SEC) return { error: `長さがおかしい（${span.toFixed(1)}秒）` };
  let rows;
  try {
    rows = JSON.parse(readFileSync(join(FRAMES, dev.tag, "frames.json"), "utf8")).filter((r) => typeof r?.f === "string" && Number.isFinite(r?.t));
  } catch {
    return { error: "コマの控えが読めない" };
  }
  if (rows.filter((r) => r.t * 1000 >= S && r.t * 1000 <= E).length < 10) return { error: `区間の中のコマが足りない（全部 ${rows.length}枚）` };
  const n = Math.round(span * FPS) + 1;
  const seq = join(FRAMES, `seq-${dev.tag}`);
  rmSync(seq, { recursive: true, force: true });
  mkdirSync(seq, { recursive: true });
  let src = 0;
  for (let i = 0; i < n; i++) {
    const t = S / 1000 + i / FPS;
    while (src + 1 < rows.length && rows[src + 1].t <= t + 1e-6) src++;
    symlinkSync(join(FRAMES, dev.tag, rows[src].f), join(seq, `${String(i).padStart(6, "0")}.jpg`));
  }
  const at = (k) => (typeof m[k] === "number" ? Math.max(0, (m[k] - S) / 1000) : null);
  const { w, h } = dev.out;
  const { band } = dev.cap;
  const draws = [drawOf({ font, file: plan.label.file, x: PAD, y: h + plan.label.y, size: plan.label.size, spacing: LS_SMALL, color: "white@0.78" })];
  const shown = [];
  CAPS.forEach(([a, b, s], i) => {
    const t0 = at(a);
    const t1 = b === "end" ? span : at(b);
    if (t0 === null || t1 === null || t1 <= t0) return;
    shown.push({ cap: s.replace(/\n/g, ""), from: Number(t0.toFixed(2)), to: Number(t1.toFixed(2)) });
    draws.push(
      drawOf({ font, file: plan.caps.files[i], x: PAD, y: h + plan.caps.y, size: plan.caps.size, spacing: LS, color: "white", enable: `between(t,${t0.toFixed(2)},${t1.toFixed(2)})` })
    );
  });
  const out = join(PUB, `device-${dev.tag}.mp4`);
  const graph = `[0:v]scale=${w}:${h}:flags=lanczos,setsar=1,pad=${w}:${h + band}:0:0:color=${BG},${draws.join(",")},format=yuv420p[v]`;
  const args = (crf) => [
    "-y", "-loglevel", "error",
    "-framerate", String(FPS), "-i", join(seq, "%06d.jpg"),
    "-filter_complex", graph, "-map", "[v]",
    "-r", String(FPS),
    "-c:v", "libx264", "-profile:v", "main", "-preset", "medium", "-crf", String(crf),
    "-an", "-movflags", "+faststart",
    out,
  ];
  let bytes = 0;
  for (const crf of [22, 26, 30]) {
    rmSync(out, { force: true });
    const r = spawnSync("ffmpeg", args(crf), { stdio: "inherit" });
    if (r.status !== 0 || !existsSync(out)) return { error: `ffmpeg で書けなかった（crf ${crf}）` };
    bytes = statSync(out).size;
    if (bytes <= MAX_BYTES) break;
  }
  /* ポスター（面の「動画で見る」が押す前に出す1枚）。書けなくても動画は使えるので、止めずに控えだけ残す */
  let poster = null;
  const pAt = at(POSTER_AT[0]);
  if (pAt !== null) {
    const file = `device-${dev.tag}.webp`;
    const sec = Math.min(pAt + POSTER_AT[1], span - 0.05);
    const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", sec.toFixed(3), "-i", out, "-frames:v", "1", "-c:v", "libwebp", "-quality", "72", "-compression_level", "6", join(PUB, file)], { stdio: "inherit" });
    if (r.status === 0 && existsSync(join(PUB, file))) poster = { file, sec: Number(sec.toFixed(2)), bytes: statSync(join(PUB, file)).size };
  }
  /* 確かめのコマ（金額・最終確認・支払いの画面・届きました） */
  const stills = [];
  for (const [key, k, off] of [
    ["1-form", "amount", 0.5],
    ["2-check", "check", 2.5],
    ["3-stripe", "submit", -0.4],
    ["4-recorded", "recorded", 2.0],
  ]) {
    const t = at(k);
    if (t === null) {
      stills.push({ file: null, key });
      continue;
    }
    const file = `device-${dev.tag}-${key}.png`;
    const sec = Math.min(Math.max(t + off, 0), span - 0.05);
    const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", sec.toFixed(3), "-i", out, "-frames:v", "1", "-update", "1", join(PUB, file)], { stdio: "inherit" });
    stills.push({ file: r.status === 0 ? file : null, key, sec: Number(sec.toFixed(2)) });
  }
  /* 帯の字を、書き出した動画でも測る（字幕ごとに真ん中の1コマ）。測って決めた見込みと別に、映ったものを見る */
  const seen = inkOnVideo(out, { w, h, band }, shown.map((c) => (c.from + c.to) / 2));
  const measured = seen.filter((x) => x.right !== null);
  const bandInk = {
    label: { lines: plan.label.lines.length, size: plan.label.size },
    caps: plan.caps.size,
    planned: plan.right,
    right: measured.length ? Math.max(...measured.map((x) => x.right)) : null,
    bottom: measured.length ? Math.max(...measured.map((x) => x.bottom)) : null,
    frames: seen.length,
    unread: seen.length - measured.length,
  };
  return { file: `device-${dev.tag}.mp4`, seconds: Number(span.toFixed(1)), bytes, size: `${w}×${h + band}`, caps: shown, stills, poster, band: bandInk };
}

/* ---------------------------------------------------------------- 本体 */

const checks = [];
const check = (name, ok, detail = "") => {
  checks.push({ name, ok, detail });
  say(`${ok === true ? "OK " : ok === false ? "NG " : "?? "}${name}${detail ? `（${detail}）` : ""}`);
};

async function main() {
  mkdirSync(PUB, { recursive: true });
  mkdirSync(FRAMES, { recursive: true });
  const font = fontFile();
  if (!font) return { code: 2, stopped: "日本語の書体が無い（fonts-ipafont-gothic）。字幕が書けない", rows: [] };
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) return { code: 2, stopped: "ffmpeg が無い（tools/shorts/ingest/ffmpeg.sh）", rows: [] };
  const bands = planBands(font);
  if (!bands.plans) return { code: bands.code, stopped: bands.stopped, rows: [] };
  e2e.initAdmin();
  const owners = await e2e.ownerKeys();
  const before = await e2e.snapshot(owners);
  await e2e.testAlertbox(owners);
  const stale = await e2e.leftovers();
  if (stale.length) await Promise.all(stale.map((u) => e2e.dropTester(u, [e2e.utcDay(Date.now()), e2e.utcDay(Date.now() - 864e5)])));
  const startedMs = Date.now();
  const uid = `tip-e2e-${randomBytes(6).toString("hex")}`;
  e2e.mask(uid);
  const rows = [];
  let line = null;
  let browser = null;
  let stopped = null;
  try {
    await e2e.makeTester(uid);
    say("試しの人を作った（admin なし・名前も顔も出さない・試しの印 tipTest つき）");
    const exe = chromePath();
    browser = await chromium.launch({ ...(exe ? { executablePath: exe } : {}), headless: true });
    for (const dev of DEVICES) {
      if (dev.tag === "line") line = await lineBefore(browser, dev);
      say(`${dev.name}: 撮る`);
      const row = await runDevice(browser, dev, uid);
      rows.push(row);
      say(`${dev.name}: ${row.outcome}・紙 ${(row.views ?? []).join("→") || "—"}`);
      if (row.outcome === "live" || row.outcome === "captcha") {
        stopped = row.outcome === "live" ? "支払いの画面がテストでなかった（払わずに止めた）" : "支払いの画面で CAPTCHA が出た（解かずに止めた）";
        break;
      }
    }
  } catch (e) {
    stopped = `途中で止まった: ${why(e)}`;
  } finally {
    if (browser) await browser.close().catch(() => null);
    const days = [...new Set([e2e.utcDay(startedMs), e2e.utcDay(Date.now())])];
    await e2e.dropTester(uid, days).catch((e) => say(`試しの人を消せなかった: ${why(e)}`));
  }

  for (const row of rows) {
    const dev = DEVICES.find((d) => d.tag === row.tag);
    row.video = row.marks.recorded ? encode(dev, row, font, bands.plans[dev.tag]) : { error: "届きましたまで撮れていない" };
    const y = row.name;
    check(`${y}: 払って「届きました」まで`, row.outcome === "done" && !!row.marks.recorded, `${row.outcome}・紙 ${(row.views ?? []).join("→") || "—"}`);
    check(
      `${y}: islandSiteTips が livemode: false・額 ${YEN}`,
      !!row.doc && row.doc.livemode === false && row.doc.amount === YEN && row.doc.own,
      row.doc ? `livemode ${row.doc.livemode}・額 ${row.doc.amount === YEN ? "合う" : "違う"}・${row.doc.status}` : "書かれていない"
    );
    check(`${y}: 支払いの画面の値のある欄が塗られている`, !!row.veil && row.veil[0] > 0 && row.veil[1] >= row.veil[0], row.veil ? `値のある欄 ${row.veil[0]}・板 ${row.veil[1]}` : "控えが無い");
    check(`${y}: 動画が書けた`, !!row.video?.file && row.video.stills.every((s) => s.file), row.video?.file ? `${row.video.seconds}秒・${(row.video.bytes / 1048576).toFixed(1)}MB・${row.video.size}` : row.video?.error ?? "");
    const bi = row.video?.band;
    if (bi) {
      /* 映った字の右端が、幅から PAD の半分より内側か（測って決めた見込みは PAD の内側。圧縮のにじみの分だけ緩める）。
         下は帯の下2行に字が無いか（字が下で切れていれば、いちばん下まで届く） */
      const edge = dev.out.w - PAD / 2;
      check(
        `${y}: 帯の字が幅 ${dev.out.w} の中（書き出した動画で測る）`,
        bi.frames > 0 && bi.unread === 0 && bi.right <= edge && bi.bottom <= dev.cap.band - 2,
        `1行目 ${bi.label.lines}行・${bi.label.size}px・字幕 ${bi.caps}px・右端 ${bi.right ?? "—"}/${edge}（見込み ${bi.planned}）・下端 ${bi.bottom ?? "—"}/${dev.cap.band}・${bi.frames}コマ${bi.unread ? `（${bi.unread}コマ測れない）` : ""}`
      );
    }
  }
  if (line) {
    check("LINE: ログインする前の面と「困ったときはこちら」を撮れた", line.signedOut && line.help, JSON.stringify(line));
  }
  await sleep(3000);
  const after = await e2e.snapshot(owners);
  check("本番の豚（fund.box.island）が動かない", before.island === after.island, before.island === after.island ? "同じ" : "違う");
  check("台帳 islandTips に入らない", before.tips === after.tips && before.tipsIsland === after.tipsIsland, `${before.tips}→${after.tips}件`);
  check("本番の支払い（livemode: true）が増えない", before.liveSite === after.liveSite, `${before.liveSite}→${after.liveSite}件`);
  check(
    "本番のアラートの1枚が動かない",
    before.ownerSeqs.length > 0 ? before.ownerSeqs.every((s, j) => s === after.ownerSeqs[j]) : null,
    before.ownerSeqs.length ? "比べた" : "あやとの合言葉が無い"
  );
  check("試しの人が残っていない", await e2e.testerGone(uid));
  check("試しの回が応援所の道のりの数（islandSteps）に入らない", ...(await e2e.stepsCheck([testDevice.jstDay(startedMs), testDevice.jstDay(Date.now())])));
  const code = stopped ? 2 : checks.some((c) => c.ok !== true) ? 1 : 0;
  return { code, stopped, rows, line };
}

function summary({ code, stopped, rows, line }) {
  const L = [];
  L.push(`## 応援所の端末別の動画（テストの支払い・実機ではない）— ${code === 0 ? "撮れた" : code === 1 ? "条件に外れたものがある" : "回せなかった"}`);
  L.push("", `面: ${SITE}・1台 ${YEN.toLocaleString("ja-JP")}円（テストの支払い）・メッセージ「${MESSAGE}」`);
  if (stopped) L.push("", `**止まった: ${stopped}**`);
  L.push("", "| 端末 | 動画 | 長さ・大きさ | 金額 | 支払いの画面の通貨 | 紙の移り |", "| --- | --- | --- | --- | --- | --- |");
  for (const r of rows ?? []) {
    L.push(
      `| ${r.name} | ${r.video?.file ? `\`${r.video.file}\`` : `— ${r.video?.error ?? ""}`} | ${r.video?.file ? `${r.video.seconds}秒・${(r.video.bytes / 1048576).toFixed(1)}MB・${r.video.size}` : "—"} | ${r.amountBy ?? "—"} | ${r.currency ?? "—"} | ${(r.views ?? []).join("→") || r.outcome || "—"} |`
    );
  }
  if (line) L.push("", `LINE のログインする前: 面 ${line.signedOut ? "出た" : "出ない"}・困ったときはこちら ${line.help ? "開いた" : "開かない"}・「LINE や X、Instagram から開いたら」がこの画面で多いことに ${line.inappFirst === true ? "入っている" : line.inappFirst === false ? "入っていない" : "—"}（\`device-line-signedout.png\`・\`device-line-help.png\`）`);
  L.push("", "| 確かめ | 結果 | 中身 |", "| --- | --- | --- |");
  for (const c of checks) L.push(`| ${c.name} | ${c.ok === true ? "○" : c.ok === false ? "×" : "?"} | ${c.detail || ""} |`);
  L.push("", "### 真似では確かめられないこと（動画に映らない）", "", "| 端末 | こと | なぜ真似で見えないか | どこで見るか |", "| --- | --- | --- | --- |");
  for (const x of LIMITS) L.push(`| ${x.join(" | ")} |`);
  const heavy = (rows ?? []).filter((r) => r.video?.bytes > MAX_BYTES).map((r) => r.name);
  if (heavy.length) L.push("", `**${MAX_BYTES / 1048576}MB を超えた（crf 30 でも）: ${heavy.join("・")}。面に置く前に縮めかたを見直す**`);
  const noPoster = (rows ?? []).filter((r) => r.video?.file && !r.video?.poster).map((r) => r.name);
  if (noPoster.length) L.push("", `ポスターを書けなかった: ${noPoster.join("・")}`);
  L.push("", "動画と絵: 枝 `review-media/tip-devices`。面に出すのは `device-<端末>.mp4` と `device-<端末>.webp` を `site/public/tip/howto/` へ");
  return L.join("\n");
}

/* `--fit`: 帯の字だけを測って帰る（撮らない・払わない・書かない） */
if (FIT) {
  const font = fontFile();
  if (!font) {
    say("日本語の書体が無い（fonts-ipafont-gothic）。測れない");
    process.exit(2);
  }
  if (spawnSync("ffmpeg", ["-version"]).status !== 0) {
    say("ffmpeg が無い。測れない");
    process.exit(2);
  }
  let bands;
  try {
    bands = planBands(font);
  } catch (e) {
    bands = { code: 2, stopped: `測れなかった: ${why(e)}` };
  }
  if (!bands.plans) say(bands.stopped);
  else for (const dev of DEVICES) say(`${dev.name}: 「${bands.plans[dev.tag].label.lines.join(" / ")}」`);
  process.exit(bands.plans ? 0 : bands.code);
}

let res = { code: 2, stopped: "準備で止まった", rows: [] };
try {
  res = await main();
} catch (e) {
  res = { code: 2, stopped: `準備で止まった: ${why(e)}`, rows: [] };
}
mkdirSync(PUB, { recursive: true });
const md = summary(res);
writeFileSync(
  join(PUB, "devices.json"),
  JSON.stringify(
    {
      site: SITE,
      code: res.code,
      stopped: res.stopped ?? null,
      line: res.line ?? null,
      rows: (res.rows ?? []).map((r) => ({ tag: r.tag, name: r.name, outcome: r.outcome, views: r.views ?? [], currency: r.currency ?? null, veil: r.veil ?? null, video: r.video ?? null })),
      checks,
    },
    null,
    2
  ) + "\n"
);
writeFileSync(join(PUB, "summary.md"), md + "\n");
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
say(`終わり: ${res.code}`);
process.exit(res.code);
