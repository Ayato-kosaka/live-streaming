/**
 * あやと配信の応援所（`/tip`。島の投げ銭）の、**支払いのあとの紙を状態ごとに本物のブラウザで動かして撮る**（#1469）。
 * **数の欄（打つ・消す・ボタン・全角・カンマ）も、iPhone・Android・PC の大きさで動かして確かめる**（#1477。下の `amount`）。
 *
 *   tools/build.sh 4517                                  # 書き出し（1本だけ）
 *   OUT=/tmp/tip-screens node tools/tip/tip_screens.mjs 4517
 *   # 0=全部通った / 1=落ちたものがある / 2=回せなかった（書き出しが無い・ブラウザが無い）
 *
 * 書き出した面（`site/.next-<番号>`）を、この道具が自分で配る（`/tip` → `tip.html`）。
 * ログインは `tools/sprites/asme.mjs` の差し込み（Firebase の控えを先に置く）。口（`/island-api/*`）と
 * Stripe の支払いの画面は、筋書きごとにここで返す。**本番にも Stripe にも1バイトも出ない。**
 *
 * `site/selftest/tipback_selftest.mjs` は紙の判定を Node で回す（効果が走らない描き方）。ここは
 * **効果が走る本物の React** で、聞き直し・確認ボタン・読み直し・同じ瞬間の連打・ブラウザの戻るを動かす。
 * 時計は Playwright の偽の時計で進める（「約1分で確かめられない」を1分待たない）。
 *
 * 撮るのは状態ごとに 390px（スマホ）と 1280px（PC）の2枚。横にはみ出していないか・紙の背が状態で
 * 変わらないか（字が替わっても下が跳ねない）も数える。
 *
 * ## 数の欄（#1477）
 *
 * Playwright の端末の真似（`devices` の iPhone 13・Pixel 7・Desktop Chrome）を、**Chromium で**動かす。
 * **実機ではない**（iPhone の Safari・キーボード・日本語の入力の確定は再現しない。全角は `insertText` で入れる）。
 * 始めの数を 100（何も触っていない）・500・1,000（ボタン）の3つにして、それぞれから
 * 打つ（欄に入ると全部選んでいて、打てば上書き）・消す（空になって欄に戻る）・ボタン・全角・カンマで別の数に変える。
 * 外れた数（空・100未満・数字でない字）で、欄の下の1行が字と印で言うか、押すところが 44px 以上か、字が切れていないかも見る。
 *
 * ## 対照（`--drill`。`docs/island-standards.md` §15）
 *
 *   node tools/tip/tip_screens.mjs 4518 --drill        # 番号はふだんの回しと別にする（書き出しを上書きする）
 *   # 0=崩したものは全部赤くなった / 1=緑のままのものが在った / 2=回せなかった
 *
 * 数の欄の守り（入ると全部選ぶ・「消す」で空にして欄に戻る）は、効果が走る本物のブラウザでしか見えないので、
 * `tipback_selftest.mjs` の写しでは崩せない。だから**崩す切り替えを差し込んだ書き出しをもう1本焼く**:
 * `TipForm.tsx` の守りの行に「`__tipDrill` が立っていたら飛ばす」を差し込み、`tools/build.sh` で焼き、
 * **焼き終わったらすぐ `git checkout --` で戻す**（直しかけの `TipForm.tsx` には当てない）。
 * 切り替えが立っていなければ本物と同じに動くので、まず何も崩さずに数の欄の操作を回して全部緑かを見て、
 * そのあと `DRILL_BREAKS` を1つずつ立てて（`addInitScript`）、狙った操作が赤くなるかを PC とスマホの真似で見る。
 * **「離したときに選び直す」（`onMouseUp`）は当てられない**: 崩しても緑のまま（2026-11-29）。選んだのが離したときに
 * 外れるのは Safari の振る舞いで、この Chromium では起きない。表には「当てられない」と出す（実機の Safari で見る）。
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "../sprites/node_modules/playwright-core/index.mjs";
import { chromePath } from "../sprites/chrome.mjs";
import { apply as asMe } from "../sprites/asme.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || process.env.PORT || "";
const DIST = join(HERE, "../../site", `.next-${PORT}`);
const OUT = process.env.OUT || "/tmp/tip-screens";
const VIEWS = [
  { tag: "390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { tag: "1280", viewport: { width: 1280, height: 800 } },
];
const DRAFT = "ayato-island-tip-draft";
const FAKE_PAY = "https://checkout.stripe.com/c/pay/cs_test_screens0000000000000000";

/** 対照（`--drill`）。書き出しはこの道具が自分で焼く */
const DRILL_MODE = process.argv.slice(3).includes("--drill");

if (!PORT || (!DRILL_MODE && !existsSync(join(DIST, "tip.html")))) {
  console.log(`書き出しが無い: ${DIST}/tip.html（先に tools/build.sh ${PORT || "<番号>"}）`);
  process.exit(2);
}
mkdirSync(OUT, { recursive: true });

/* ---------------------------------------------------------------- 配る */

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
};

/** 書き出しを配る。**`/tip` は `tip.html`**（Hosting の cleanUrls と同じ） */
async function serve(dir) {
  const srv = createServer(async (req, res) => {
    const rel = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "").replace(/^\/+/, "");
    for (const cand of [rel, `${rel}.html`, join(rel, "index.html")]) {
      try {
        const body = await readFile(join(dir, cand || "index.html"));
        res.writeHead(200, { "content-type": TYPES[extname(cand || "index.html")] || "application/octet-stream" });
        res.end(body);
        return;
      } catch {
        /* 次の候補 */
      }
    }
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("no");
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  return { base: `http://127.0.0.1:${srv.address().port}`, close: () => srv.close() };
}

/* ---------------------------------------------------------------- 結果 */

const rows = [];
const check = (name, ok, detail = "") => {
  rows.push({ name, ok, detail });
  console.log(`  ${ok ? "ok" : "NG"}   ${name}${detail ? `  — ${detail}` : ""}`);
};

/* ---------------------------------------------------------------- 筋書き */

/**
 * 1つの筋書きの箱。`status` は `GET /tip/status` への答えを返す関数（`null` を返すと返事をしない）。
 * 口に来た回数と、支払いの画面を頼んだ中身を数える
 */
async function room(browser, base, view, { status = () => ({ state: "recorded", yen: 1000 }), clock = false, drill = "" } = {}) {
  const ctx = await browser.newContext({ ...view, locale: "ja-JP", timezoneId: "Asia/Tokyo", baseURL: base });
  await asMe(ctx);
  /* 対照のときだけ、差し込んだ切り替えを立てる（本物の書き出しには切り替えが無いので、立てても何も起きない） */
  if (drill) await ctx.addInitScript((k) => void (globalThis.__tipDrill = k), drill);
  const seen = { status: 0, checkout: [], stripe: 0 };
  /* asme の受け皿より後に足す（後に足した route が先に当たる） */
  await ctx.route(/\/island-api\//, async (r) => {
    const u = new URL(r.request().url());
    const path = u.pathname.replace("/island-api", "");
    const json = (code, body) =>
      r.fulfill({ status: code, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/state") {
      return json(200, {
        current: { place: "ジョージア・トビリシ", theme: "georgia", word: "トビリシにいます。", week: [], updatedAt: "2026-09-04" },
        stats: {}, ideas: [], notes: [], residents: [], nordic: {},
        limits: { tipYenMin: 100, tipYenMax: 99999999, tipMessageMax: 70 },
      });
    }
    if (path === "/tip/status") {
      seen.status += 1;
      const a = await status(seen.status, u.searchParams.get("session"));
      if (a === null) return; /* 返事をしない（時間切れまで待たせる） */
      if (a === "abort") return r.abort("failed");
      if (typeof a === "number") return json(a, { error: "x" });
      return json(200, a);
    }
    if (path === "/tip/checkout") {
      seen.checkout.push(JSON.parse(r.request().postData() || "{}"));
      await new Promise((ok) => setTimeout(ok, 400)); /* 口の遅れ（このあいだに連打が届く） */
      return json(200, { url: FAKE_PAY });
    }
    return r.fallback();
  });
  await ctx.route(/checkout\.stripe\.com/, (r) => {
    seen.stripe += 1;
    return r.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: `<!doctype html><meta charset="utf-8"><title>Stripe</title><a id="back" href="${base}/tip">戻る</a>`,
    });
  });
  const page = await ctx.newPage();
  if (clock) await page.clock.install();
  return { ctx, page, seen };
}

/** いまの紙。`data-view`・字・入力の紙か・横にはみ出しているか・紙の背 */
const look = (page) =>
  page.evaluate(() => {
    const sec = document.querySelector("section.tip-paper");
    const go = document.querySelector("button.tip-go, button.tip-ask");
    return {
      view: sec?.getAttribute("data-view") ?? "",
      text: (sec?.textContent ?? "").replace(/\s+/g, ""),
      form: !!document.querySelector("input#tip-yen"),
      slip: !!document.querySelector(".tip-slip"),
      goOff: go ? go.disabled : null,
      wide: document.scrollingElement.scrollWidth > window.innerWidth,
      h: sec ? Math.round(sec.getBoundingClientRect().height) : 0,
      yen: document.querySelector("input#tip-yen")?.value ?? null,
      msg: document.querySelector("textarea.tip-msg")?.value ?? null,
      draft: sessionStorage.getItem("ayato-island-tip-draft"),
    };
  });

/** `want(s)` が真になるまで待つ（偽の時計の筋書きでは、時計も進める） */
async function until(page, want, ms = 15000, clock = false) {
  const end = Date.now() + ms;
  let s = await look(page);
  while (!want(s) && Date.now() < end) {
    if (clock) await page.clock.runFor(500);
    else await page.waitForTimeout(100);
    s = await look(page);
  }
  return s;
}

/** 対照（`--drill`）では撮らない（崩した面の絵で、ふだんの回しの絵を上書きしない） */
const shot = (page, name, tag) =>
  DRILL_MODE ? Promise.resolve() : page.screenshot({ path: join(OUT, `${name}-${tag}.png`), fullPage: true });

const SAY = {
  checking: "お支払いを確認しています。",
  processing: "ちゅ～るをお届けしています！",
  recorded: "ちゅ～るが届きました！応援ありがとうございます。",
  unknown: "お届け状況を確認できていません。もう一度お支払いせず、確認ボタンを押してください。",
  notpaid: "お支払いは、完了していません。",
};

/* ---------------------------------------------------------------- 数の欄（#1477） */

/** 端末の真似。**Chromium で動かす**（iPhone 13 の既定は WebKit だが、この箱の道具は Chromium だけ） */
const AMOUNT_DEVICES = [
  { tag: "iphone", shot: "390", ...devices["iPhone 13"], defaultBrowserType: undefined },
  { tag: "android", ...devices["Pixel 7"], defaultBrowserType: undefined },
  { tag: "pc", shot: "1280", ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 }, defaultBrowserType: undefined },
];
/** 欄の下の1行に出るはずの字（`components/tip/yen.ts` の `sayYen`。幅は room の `limits`） */
const HINT = {
  ask: "数を入れてね（100ちゅ～るから）",
  low: "100ちゅ～る（100円）からだよ",
  shape: "数字だけで入れてね（例: 500）",
  pay: (n) => `${n.toLocaleString("ja-JP")}円のお支払い`,
};

/** 数の欄のいま。値・選んでいる範囲・欄にいるか・下の1行・押せるか・沈んでいるボタン・切れ・はみ出し */
const field = (page) =>
  page.evaluate(() => {
    const el = document.querySelector("input#tip-yen");
    const hint = document.querySelector("#tip-yen-hint");
    const go = document.querySelector("button.tip-go");
    const pressed = [...document.querySelectorAll(".tip-preset[aria-pressed='true']")].map((b) => b.textContent.replace(/\s+/g, ""));
    const clipped = [...document.querySelectorAll(".tip-preset, .tip-clear, .tip-hint, .tip-paper h2, .tip-unit")]
      /* 切れ = 字（Range）が箱の外へ出ている、か、はみ出しを隠す箱で中身が箱より広い。
         札の飾り（擬似要素）で scrollWidth だけが広い見出しは、字が出ていれば切れではない */
      .filter((e) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        const t = r.getBoundingClientRect();
        const b = e.getBoundingClientRect();
        const hides = getComputedStyle(e).overflowX !== "visible";
        return t.right > b.right + 1 || t.left < b.left - 1 || (hides && e.scrollWidth > e.clientWidth + 1);
      })
      .map((e) => `${e.tagName.toLowerCase()}.${e.className}「${e.textContent.trim().slice(0, 12)}」`);
    return {
      value: el?.value ?? null,
      all: !!el && el.value.length > 0 && el.selectionStart === 0 && el.selectionEnd === el.value.length,
      inField: document.activeElement === el,
      /* 字だけ（印「!」は別に見る） */
      hint: hint?.lastElementChild?.textContent ?? "",
      tone: hint?.getAttribute("data-tone") ?? "",
      mark: !!hint?.querySelector(".tip-hint-mark"),
      invalid: el?.getAttribute("aria-invalid") === "true",
      goOff: go ? go.disabled : null,
      pressed,
      clearShown: getComputedStyle(document.querySelector(".tip-clear")).visibility === "visible",
      clipped,
      wide: document.scrollingElement.scrollWidth > window.innerWidth,
      mode: el?.getAttribute("inputmode") ?? "",
    };
  });

/** 押すところの大きさ（小さいほうの辺）。**44px 以上**（島の決めは 48px。`docs/island-design.md` 3章） */
const sizes = (page) =>
  page.evaluate(() =>
    [
      ["数の欄", "input#tip-yen"],
      ["消す", ".tip-clear"],
      ["数のボタン", ".tip-preset"],
      ["たしかめる", "button.tip-go"],
    ].map(([name, sel]) => {
      const rs = [...document.querySelectorAll(sel)].map((e) => e.getBoundingClientRect());
      return { name, min: rs.length ? Math.round(Math.min(...rs.map((r) => Math.min(r.width, r.height)))) : 0 };
    })
  );

/**
 * 1台ぶん。始めの数（100・500・1,000）ごとに、打つ・消す・ボタン・全角・カンマで別の数に変える。
 * 1回ごとに打ちかけを捨てて開き直す（前の回の数を引き継がない）。
 * 対照（`drill`）では、始めの数を絞り（`froms`）、操作の5つだけを回す（`opsOnly`）
 */
async function amount(browser, base, dev, { froms = [100, 500, 1000], drill = "", opsOnly = false } = {}) {
  const { ctx, page } = await room(browser, base, dev, { drill });
  const press = (loc) => (dev.hasTouch ? loc.tap() : loc.click());
  const preset = (n) => page.locator(".tip-preset", { hasText: n.toLocaleString("ja-JP") }).first();
  const fresh = async () => {
    await page.goto("/tip");
    await page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
    await page.goto("/tip");
    await until(page, (x) => x.form);
  };
  /** 始めの数にする。100 は何も触らない、500・1,000 はボタン */
  const start = async (n) => {
    await fresh();
    if (n !== 100) await press(preset(n));
    return field(page);
  };
  const rowsOf = [];
  const op = (from, name, ok, detail) => {
    rowsOf.push({ from, name, ok });
    check(`${dev.tag} ${from.toLocaleString("ja-JP")}から ${name}`, ok, detail);
  };

  for (const from of froms) {
    const s0 = await start(from);
    const want0 = from.toLocaleString("ja-JP");
    check(
      `${dev.tag} 始め ${want0}: 欄に ${want0}・${from === 100 ? "ボタンは沈まない" : `${want0} のボタンだけ沈む`}・下は払う額`,
      s0.value === (from === 100 ? "100" : want0) &&
        s0.pressed.length === (from === 100 ? 0 : 1) &&
        (from === 100 || s0.pressed[0].startsWith(want0)) &&
        s0.hint === HINT.pay(from) && s0.tone === "ok" && !s0.mark,
      `${s0.value}・沈む [${s0.pressed.join(",")}]・${s0.hint}`
    );
    if (from === 500) await shot(page, `amount-preset500`, dev.tag);

    /* 打つ: 欄に入ると全部選んでいる → 打てば上書き */
    {
      await press(page.locator("input#tip-yen"));
      const a = await field(page);
      await page.keyboard.type("3000");
      const b = await field(page);
      op(from, "打つ（入ると全部選ぶ → 3000 で上書き）",
        a.all && a.inField && b.value === "3000" && b.hint === HINT.pay(3000) && b.pressed.length === 0 && b.goOff === false,
        `入った時 全部選ぶ ${a.all}・打ったあと ${b.value}・${b.hint}`);
    }
    /* 消す: 空になって欄に戻る（打てばそのまま入る）→ 700 */
    {
      await start(from);
      await press(page.locator(".tip-clear"));
      const a = await field(page);
      if (from === 1000) await shot(page, "amount-cleared", dev.tag);
      await page.keyboard.type("700");
      const b = await field(page);
      op(from, "消す（空・欄に戻る・打つと入る）",
        a.value === "" && a.inField && a.tone === "ask" && a.mark && a.hint === HINT.ask && a.goOff === true && !a.clearShown &&
          b.value === "700" && b.hint === HINT.pay(700) && b.goOff === false,
        `消したあと「${a.value}」・欄に ${a.inField}・${a.hint}・押せない ${a.goOff}・打ったあと ${b.value}`);
    }
    /* ボタン: 2,000 が欄に入り、2,000 だけ沈む */
    {
      await start(from);
      await press(preset(2000));
      const b = await field(page);
      op(from, "ボタン（2,000 が入る・2,000 だけ沈む）",
        b.value === "2,000" && b.pressed.length === 1 && b.pressed[0].startsWith("2,000") && b.hint === HINT.pay(2000),
        `${b.value}・沈む [${b.pressed.join(",")}]・${b.hint}`);
    }
    /* 全角: 欄の字は書き換えない・払う額は 2,500円・最終確認も 2,500 */
    {
      await start(from);
      await press(page.locator("input#tip-yen"));
      await page.keyboard.insertText("２５００");
      const b = await field(page);
      if (from === 100) await shot(page, "amount-zenkaku", dev.tag);
      await press(page.locator("button.tip-go"));
      await page.locator(".tip-slip").waitFor({ timeout: 10000 });
      const slip = await page.evaluate(() => ({
        count: document.querySelector(".tip-slip-count dd")?.textContent ?? "",
        yen: document.querySelector(".tip-slip-yen dd")?.textContent ?? "",
        pay: document.querySelector("button.tip-go")?.textContent ?? "",
        wide: document.scrollingElement.scrollWidth > window.innerWidth,
      }));
      if (from === 100) await shot(page, "amount-check", dev.tag);
      op(from, "全角（２５００ のまま・払う額 2,500円・最終確認も 2,500）",
        b.value === "２５００" && b.hint === HINT.pay(2500) && b.goOff === false &&
          slip.count === "2,500ちゅ～る" && slip.yen === "2,500円" && slip.pay === "2,500円を払う" && !slip.wide,
        `欄 ${b.value}・${b.hint}・伝票 ${slip.count} / ${slip.yen} / ${slip.pay}`);
    }
    /* カンマ: 1,500 を1字ずつ打つ。**打っている途中で欄の字が替わらない** */
    {
      await start(from);
      await press(page.locator("input#tip-yen"));
      const seen = [];
      for (const ch of "1,500") {
        await page.keyboard.type(ch);
        seen.push((await field(page)).value);
      }
      const b = await field(page);
      op(from, "カンマ（1,500・打っている途中で書き換えない）",
        JSON.stringify(seen) === JSON.stringify(["1", "1,", "1,5", "1,50", "1,500"]) && b.hint === HINT.pay(1500) && b.goOff === false,
        `途中 ${seen.join(" → ")}・${b.hint}`);
    }
  }
  if (opsOnly) {
    await ctx.close();
    return rowsOf;
  }

  /* 外れた数。**字と印で言う**（色だけにしない）・押せない・欄は aria-invalid */
  for (const [typed, want, tag] of [
    ["50", HINT.low, "low"],
    ["5a0", HINT.shape, "shape"],
    ["1.5", HINT.shape, "decimal"],
  ]) {
    await fresh();
    await page.locator("input#tip-yen").fill(typed);
    const b = await field(page);
    if (tag !== "decimal") await shot(page, `amount-${tag}`, dev.tag);
    check(`${dev.tag} 外れた数「${typed}」→「${want}」と印・押せない`,
      b.hint === want && b.tone === "bad" && b.mark && b.invalid && b.goOff === true && !b.wide,
      `${b.hint}・印 ${b.mark}・押せない ${b.goOff}`);
  }

  /* 数字のキーボード・押すところの大きさ・切れ・はみ出し（いちばん長い 99,999,999 も） */
  await fresh();
  const f0 = await field(page);
  await shot(page, "amount-default", dev.tag);
  const sz = await sizes(page);
  check(`${dev.tag} 数の欄は数字のキーボード（inputmode=numeric）`, f0.mode === "numeric", f0.mode);
  check(`${dev.tag} 押すところが 44px 以上（${sz.map((x) => `${x.name} ${x.min}`).join("・")}）`, sz.every((x) => x.min >= 44), "");
  await page.locator("input#tip-yen").fill("99,999,999");
  const big = await field(page);
  check(`${dev.tag} 字が切れない・横にはみ出さない（99,999,999 も）`,
    f0.clipped.length === 0 && !f0.wide && big.clipped.length === 0 && !big.wide && big.hint === HINT.pay(99999999),
    `切れ [${[...f0.clipped, ...big.clipped].join(",")}]・横 ${f0.wide || big.wide ? "はみ出す" : "収まる"}`);
  await ctx.close();
  return rowsOf;
}

async function main() {
  const exe = chromePath();
  if (!exe) {
    console.log("ブラウザが無い（tools/sprites/chrome.mjs）");
    return 2;
  }
  const srv = await serve(DIST);
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const heights = {};
  try {
    for (const v of VIEWS) {
      console.log(`\n# ${v.tag}px`);
      const H = (heights[v.tag] = {});

      /* 1. 確認しています（返事が来ないあいだ） */
      {
        const { ctx, page } = await room(browser, srv.base, v, { status: () => null });
        await page.goto("/tip?session=cs_test_wait");
        const s = await until(page, (x) => x.view === "checking");
        await shot(page, "checking", v.tag);
        H.checking = s.h;
        check(`${v.tag} checking: 「${SAY.checking}」`, s.view === "checking" && s.text.includes(SAY.checking) && !s.wide, `${s.view} 横 ${s.wide ? "はみ出す" : "収まる"}`);
        await ctx.close();
      }

      /* 2. お届けしています → 届きました（打ちかけを捨てる） */
      {
        const { ctx, page, seen } = await room(browser, srv.base, v, {
          status: (n) => (n < 3 ? { state: "processing", yen: 1000 } : { state: "recorded", yen: 1000 }),
        });
        await page.goto("/tip");
        await page.evaluate((k) => sessionStorage.setItem(k, JSON.stringify({ yen: "1,000", message: "島の朝ごはん" })), DRAFT);
        await page.goto("/tip?session=cs_test_slow");
        const p = await until(page, (x) => x.view === "processing");
        await shot(page, "processing", v.tag);
        H.processing = p.h;
        check(`${v.tag} processing: 「${SAY.processing}」`, p.text.includes(SAY.processing) && !p.wide, p.view);
        check(`${v.tag} processing: 打ちかけはまだ残す`, !!p.draft, String(!!p.draft));
        const r = await until(page, (x) => x.view === "recorded", 20000);
        await shot(page, "recorded", v.tag);
        H.recorded = r.h;
        check(`${v.tag} recorded: 「${SAY.recorded}」`, r.text.includes(SAY.recorded) && !r.wide, `${r.view}・聞いた ${seen.status}回`);
        check(`${v.tag} recorded: 打ちかけを捨てた`, r.draft === null, String(r.draft));
        /* もう一回届ける → 空の紙から */
        await page.getByRole("link", { name: "もう一回届ける" }).click();
        const f = await until(page, (x) => x.form);
        check(`${v.tag} 届いたあとの「もう一回届ける」は、前の額とメッセージを出さない`, f.form && f.msg === "" && f.yen === "100", `${f.yen} / ${f.msg}`);
        await ctx.close();
      }

      /* 3. 404 → 確かめられない → 確認ボタン（押すと聞き直す・答えまで押せない） */
      {
        let flip = false;
        const { ctx, page, seen } = await room(browser, srv.base, v, {
          status: async () => {
            if (!flip) return 404;
            await new Promise((ok) => setTimeout(ok, 800));
            return { state: "recorded", yen: 1000 };
          },
        });
        await page.goto("/tip?session=cs_test_nonsense");
        const u = await until(page, (x) => x.view === "unknown");
        await shot(page, "unknown", v.tag);
        H.unknown = u.h;
        check(`${v.tag} unknown: 「${SAY.unknown}」と確認ボタン`, u.text.includes(SAY.unknown) && u.goOff === false && !u.wide, `${u.view}・聞いた ${seen.status}回`);
        check(`${v.tag} 404 は聞き直さない（1回）`, seen.status === 1, `${seen.status}回`);
        flip = true;
        await page.evaluate(() => {
          const b = document.querySelector("button.tip-ask");
          for (let k = 0; k < 5; k++) b?.click();
        });
        const busy = await look(page);
        await shot(page, "unknown-asking", v.tag);
        check(`${v.tag} 確認ボタンは答えまで押せない（同じ瞬間に5回で、聞くのは1回）`, busy.goOff === true, `押せない ${busy.goOff}`);
        const r = await until(page, (x) => x.view === "recorded");
        check(`${v.tag} 確認ボタン → 届いた答えで「届きました」`, r.view === "recorded" && seen.status === 2, `${r.view}・聞いた ${seen.status}回`);
        await ctx.close();
      }

      /* 4. 答えが来ない（503）まま → 約1分で確かめられない（偽の時計） */
      {
        const { ctx, page, seen } = await room(browser, srv.base, v, { status: () => 503, clock: true });
        await page.goto("/tip?session=cs_test_down");
        const u = await until(page, (x) => x.view === "unknown", 30000, true);
        check(`${v.tag} 503 が続けば、聞き直してから「確かめられない」`, u.view === "unknown" && seen.status >= 5 && seen.status <= 10, `聞いた ${seen.status}回`);
        await ctx.close();
      }

      /* 5. 払われていない → 入力にもどる（打ちかけのまま） */
      {
        const { ctx, page } = await room(browser, srv.base, v, { status: () => ({ state: "unpaid", yen: 500 }) });
        await page.goto("/tip");
        await page.evaluate((k) => sessionStorage.setItem(k, JSON.stringify({ yen: "500", message: "また来ます" })), DRAFT);
        await page.goto("/tip?session=cs_test_unpaid");
        const n = await until(page, (x) => x.view === "notpaid");
        await shot(page, "notpaid", v.tag);
        H.notpaid = n.h;
        check(`${v.tag} notpaid: 「${SAY.notpaid}」`, n.text.includes(SAY.notpaid) && !n.text.includes("届きました") && !n.wide, n.view);
        await page.getByRole("link", { name: "入力にもどる" }).click();
        const f = await until(page, (x) => x.form);
        check(`${v.tag} notpaid → 入力にもどる: 額とメッセージが残る`, f.form && f.yen === "500" && f.msg === "また来ます", `${f.yen} / ${f.msg}`);
        await ctx.close();
      }

      /* 6. done=1 だけ → 入力の紙（届いたと出さない） */
      {
        const { ctx, page, seen } = await room(browser, srv.base, v);
        await page.goto("/tip?done=1");
        const f = await until(page, (x) => x.form);
        check(`${v.tag} done=1 だけ: 届いたと出さない（入力の紙）`, f.form && !f.text.includes("届きました") && seen.status === 0, `口 ${seen.status}回`);
        await ctx.close();
      }

      /* 7. 打って読み直す → 残る。同じ瞬間に5回「払う」→ 頼むのは1回。支払いの画面からブラウザの戻る・画面の戻る */
      {
        const { ctx, page, seen } = await room(browser, srv.base, v);
        await page.goto("/tip");
        await until(page, (x) => x.form);
        await page.locator("input#tip-yen").fill("1,234");
        await page.locator("textarea.tip-msg").fill("読み直しても残る？");
        await page.reload();
        const f = await until(page, (x) => x.form);
        await shot(page, "form-reloaded", v.tag);
        check(`${v.tag} 読み直しても、額とメッセージが残る`, f.yen === "1,234" && f.msg === "読み直しても残る？", `${f.yen} / ${f.msg}`);
        await page.locator("button.tip-go").click();
        await page.locator(".tip-slip").waitFor();
        await page.evaluate(() => {
          const b = document.querySelector("button.tip-go");
          for (let k = 0; k < 5; k++) b?.click();
        });
        await page.waitForURL(/checkout\.stripe\.com/, { timeout: 15000 });
        check(`${v.tag} 同じ瞬間に5回「払う」→ 支払いの画面を頼むのは1回`, seen.checkout.length === 1, `${seen.checkout.length}回`);
        const at = seen.checkout[0]?.attempt ?? "";
        check(`${v.tag} 合言葉を付けて頼む`, /^[A-Za-z0-9_-]{16,64}$/.test(at), `${at.length}字`);
        await page.goBack();
        const b = await until(page, (x) => x.form || (x.slip && x.goOff === false));
        await shot(page, "back", v.tag);
        check(`${v.tag} ブラウザの戻る: 届いたと出ない・押せる・額が残る`,
          !b.text.includes("届きました") && (b.form ? b.yen === "1,234" : b.slip && b.goOff === false && b.text.includes("1,234円")),
          b.form ? `入力の紙 ${b.yen}` : `最終確認の紙・押せない ${b.goOff}`);
        /* 支払いの画面の「戻る」（cancel_url） */
        if (b.slip) await page.locator("button.tip-go").click();
        else {
          await page.locator("button.tip-go").click();
          await page.locator(".tip-slip").waitFor();
          await page.locator("button.tip-go").click();
        }
        await page.waitForURL(/checkout\.stripe\.com/, { timeout: 15000 });
        await page.locator("#back").click();
        const c = await until(page, (x) => x.form);
        check(`${v.tag} 支払いの画面の「戻る」: 届いたと出ない・額とメッセージが残る`,
          c.form && !c.text.includes("届きました") && c.yen === "1,234" && c.msg === "読み直しても残る？", `${c.yen} / ${c.msg}`);
        check(`${v.tag} 押し直し（同じ紙なら同じ合言葉・紙を開き直せば新しい合言葉）`, seen.checkout.length === 2, `${seen.checkout.length}回`);
        await ctx.close();
      }

      /* 確認しています → お届けしています → 届きました／払われていない、は背が変わらない（下が跳ねない）。
         「確かめられない」だけは字がいちばん長く、狭い幅では吹き出しが伸びる（何px伸びたかを出す） */
      const hs = ["checking", "processing", "recorded", "notpaid"].map((k) => H[k]);
      const spread = Math.max(...hs) - Math.min(...hs);
      check(
        `${v.tag} 待ち → 答えで紙の背が変わらない（差 ${spread}px）`,
        spread <= 2,
        `${hs.join(" / ")}・確かめられないは ${H.unknown - H.checking >= 0 ? "+" : ""}${H.unknown - H.checking}px`
      );
    }
    /* 数の欄。端末 × 始めの数 × 操作の表を最後に出す（PR に貼る表） */
    const table = [];
    for (const dev of AMOUNT_DEVICES) {
      console.log(`\n# 数の欄 ${dev.tag}`);
      table.push([dev.tag, await amount(browser, srv.base, dev)]);
    }
    console.log("\n| 端末 | 始め | 打つ | 消す | ボタン | 全角 | カンマ |\n| --- | --- | --- | --- | --- | --- | --- |");
    for (const [tag, rs] of table) {
      for (const from of [100, 500, 1000]) {
        const mine = rs.filter((r) => r.from === from).map((r) => (r.ok ? "○" : "×"));
        console.log(`| ${tag} | ${from.toLocaleString("ja-JP")} | ${mine.join(" | ")} |`);
      }
    }
  } finally {
    await browser.close();
    srv.close();
  }
  const bad = rows.filter((r) => !r.ok).length;
  console.log(`\n通った ${rows.length - bad} / 落ちた ${bad}（絵: ${OUT}）`);
  return bad ? 1 : 0;
}

/* ---------------------------------------------------------------- 対照（--drill。#1477） */

const ROOT = join(HERE, "../..");
const FORM_REL = "site/components/tip/TipForm.tsx";
const FORM = join(ROOT, FORM_REL);

/**
 * `TipForm.tsx` に差し込む切り替え。`[探す字, 置き換える字]`。**どれも1か所ずつ当たらなければ回さない**
 * （字が変わって当たらないまま回すと、崩れていない書き出しを「崩した」と思って読むことになる）
 */
const DRILL_PATCH = [
  [
    "  const selectAll = (el: HTMLInputElement) => {",
    "  const DRILL = (k: string) => (globalThis as unknown as { __tipDrill?: string }).__tipDrill === k;\n  const selectAll = (el: HTMLInputElement) => {",
  ],
  ["              fresh.current = true;\n              selectAll(e.currentTarget);", '              fresh.current = true;\n              if (!DRILL("selectall")) selectAll(e.currentTarget);'],
  [
    "              e.preventDefault();\n              selectAll(e.currentTarget);",
    '              if (DRILL("selectall") || DRILL("reselect")) return;\n              e.preventDefault();\n              selectAll(e.currentTarget);',
  ],
  ["          onMouseDown={(e) => e.preventDefault()}", '          onMouseDown={(e) => {\n            if (!DRILL("clearfocus")) e.preventDefault();\n          }}'],
  ['            onYen("");\n            box.current?.focus();', '            if (!DRILL("clearempty")) onYen("");\n            if (!DRILL("clearfocus")) box.current?.focus();'],
];

/**
 * `[切り替え, 何を崩すか, 赤くなってほしい操作（amount の op の名前の頭）, 当てられない理由]`。
 * **当てられないものは、当てられないと出す**（緑に混ぜない・`docs/island-standards.md` §15）
 */
const DRILL_BREAKS = [
  ["selectall", "欄に入っても全部選ばない", "打つ"],
  [
    "reselect",
    "入った直後に指・マウスを離したとき、選び直さない",
    "打つ",
    /* 2026-11-29 に崩して、PC・スマホの真似とも緑のままだった。この Chromium では、入ったときに選んだのが
       離したときに外れない。外れるのは Safari（と古い Chrome）で、ここでは見えない。実機の Safari で見る */
    "離したときに選んだのを外すのは Safari の振る舞いで、この道具の Chromium では起きない（実機の Safari で見る）",
  ],
  ["clearfocus", "「消す」のあと欄に戻らない（スマホではキーボードが閉じる）", "消す"],
  ["clearempty", "「消す」で空にしない", "消す"],
];

async function drill() {
  const exe = chromePath();
  if (!exe) {
    console.log("ブラウザが無い（tools/sprites/chrome.mjs）");
    return 2;
  }
  const git = (...a) => spawnSync("git", a, { cwd: ROOT, encoding: "utf8" });
  if (git("diff", "--quiet", "--", FORM_REL).status !== 0 || git("diff", "--cached", "--quiet", "--", FORM_REL).status !== 0) {
    console.log(`${FORM_REL} が直しかけ（git で汚れている）。対照は差し込んで git で戻すので、直しかけには当てない`);
    return 2;
  }
  let src = readFileSync(FORM, "utf8");
  for (const [a, b] of DRILL_PATCH) {
    if (src.split(a).length !== 2) {
      console.log(`差し込む先が1か所でない（${FORM_REL} の字が変わった？）: ${a.split("\n").pop().trim()}`);
      return 2;
    }
    src = src.replace(a, b);
  }
  const log = join(OUT, "drill-build.log");
  const back = () => git("checkout", "--", FORM_REL);
  /* 焼いているあいだに止められても、本物を崩したまま残さない */
  const onSig = () => {
    back();
    process.exit(2);
  };
  process.once("SIGINT", onSig).once("SIGTERM", onSig);
  let built;
  try {
    writeFileSync(FORM, src);
    console.log(`切り替えを差し込んだ ${FORM_REL} で書き出す（tools/build.sh ${PORT}。ログは ${log}）`);
    built = spawnSync("bash", ["-c", `"${join(ROOT, "tools/build.sh")}" "${PORT}" > "${log}" 2>&1`], { cwd: ROOT });
  } finally {
    back();
    process.off("SIGINT", onSig).off("SIGTERM", onSig);
  }
  if (git("diff", "--quiet", "--", FORM_REL).status !== 0) {
    console.log(`${FORM_REL} が戻っていない。git checkout -- ${FORM_REL} で戻してから読む`);
    return 2;
  }
  if (built.status !== 0 || !existsSync(join(DIST, "tip.html"))) {
    console.log(`書き出せなかった（終了コード ${built.status}。${log}）`);
    return 2;
  }

  const srv = await serve(DIST);
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  /* Android は iPhone と同じ指の真似（Chromium）なので、PC とスマホの2台で足りる */
  const devs = AMOUNT_DEVICES.filter((d) => d.tag !== "android");
  const table = [];
  try {
    for (const [name, what, want, blind] of [["", "崩さない（差し込んだだけの書き出しが、本物と同じに動く）", null], ...DRILL_BREAKS]) {
      for (const dev of devs) {
        console.log(`\n# 対照 ${name || "なし"} ${dev.tag}: ${what}`);
        const rs = await amount(browser, srv.base, dev, { froms: [100], drill: name, opsOnly: true });
        const red = rs.filter((r) => !r.ok).map((r) => r.name.split("（")[0]);
        const ok = want === null ? red.length === 0 : red.includes(want);
        table.push({ name: name || "なし", what, dev: dev.tag, red, want, ok, blind });
      }
    }
  } finally {
    await browser.close();
    srv.close();
  }
  console.log("\n| 崩したもの | 端末 | 赤くなった操作 | 狙い | 判定 |\n| --- | --- | --- | --- | --- |");
  /* 当てられないものが赤くなったら、見えるようになった（理由を書き直す）。緑のままなら「当てられない」 */
  const mark = (t) => (t.blind ? (t.ok ? "○（当てられないはずが赤くなった。理由を見なおす）" : "当てられない") : t.ok ? "○" : "✕");
  for (const t of table) {
    console.log(`| ${t.name}（${t.what}） | ${t.dev} | ${t.red.join("・") || "なし"} | ${t.want ?? "全部緑"} | ${mark(t)} |`);
  }
  const off = table.filter((t) => !t.ok && !t.blind).length;
  const blinds = DRILL_BREAKS.filter((b) => b[3]);
  const aimed = DRILL_BREAKS.length - blinds.length;
  for (const b of blinds) console.log(`\n当てられない: ${b[0]}（${b[1]}）… ${b[3]}`);
  console.log(
    off
      ? `\n✕ ${off}本が狙いどおりにならなかった`
      : `\n○ 当てた ${aimed}つとも、狙った操作が赤くなった（崩さない回は全部緑）・当てられない ${blinds.length}つ`,
  );
  return off ? 1 : 0;
}

let code = 2;
try {
  code = DRILL_MODE ? await drill() : await main();
} catch (e) {
  console.log(`回せなかった: ${String(e?.message ?? e).split("\n")[0].slice(0, 200)}`);
  code = 2;
}
process.exit(code);
