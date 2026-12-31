/**
 * あやと配信の応援所（`/tip`。島の投げ銭）の、**支払いのあとの紙を状態ごとに本物のブラウザで動かして撮る**（#1469）。
 * **数の欄（打つ・消す・ボタン・全角・カンマ）も、iPhone・Android・PC の大きさで動かして確かめる**（#1477。下の `amount`）。
 *
 *   tools/build.sh 4517                                  # 書き出し（1本だけ）
 *   OUT=/tmp/tip-screens node tools/tip/tip_screens.mjs 4517
 *   # 0=全部通った / 1=落ちたものがある / 2=回せなかった（書き出しが無い・ブラウザが無い）
 *
 * ふだん回すのは Actions（`tip_e2e.yml` を `what=screens` で。`gh workflow run tip_e2e.yml --ref <枝> -f what=screens`。
 * 絵と表を枝 `review-media/tip-screens` に置く）。作業箱では、直しを当てる1幅だけ（`WIDTHS=320 ONLY=states`）にする。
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
 * ## 面の段ごと（#1478・#1480。下の `states`・`keysOnly`・`softKeys`・`stillness`）
 *
 * 初回・入っていない・入っている途中・入れなかった・チャンネルを確かめている・結べなかった理由ごと・金額とメッセージ・
 * 入力の外れ・確認・支払いへ・支払いの画面から戻る・断られた・確認しています・お届けしています・届きました・
 * 確かめられない・払われていない・お休み・読めなかった・困ったときはこちら、を 390px と 1280px で撮り（`state-*.png`）、
 * どの段でも「道のりのいまの段・はみ出し・字の切れ・押すところの名前と大きさ・困ったときの入口」を数える。
 *
 * ## 全画面の確かめ（#1480 の6。`states` の段ぜんぶ × 5つの幅）
 *
 * 段ごとの面は **320・390・430・768・1280px** で撮る（`WIDTHS=320,1280` で絞れる。ほかの部分は 390 と 1280 のまま）。
 * 段ごと・幅ごとに、次の5つを**数で**出し、表（`summary.md`・`screens.json`・job summary）にする:
 *
 * | 数えるもの | どう数えるか |
 * | --- | --- |
 * | 横あふれ | 面の幅（`scrollWidth > innerWidth`）。はみ出している箱の名前も出す |
 * | 字の切れ | 字（Text の行ごとの箱）が、はみ出しを隠す祖先の箱・画面の外へ出ているか。`…` と行の打ち切りも |
 * | 48px 未満の押しどころ | **島の物差し `tools/sprites/hitbox.mjs` の `measure`**（当たりを `elementFromPoint` で測る。`docs/island-design.md` 3章の 48px）。畳みは開いて測り、閉じ直す。画面の端で止まった向きは「測れず」に分ける |
 * | 重なり | 字の行どうし・字と押しどころ・押しどころどうし・絵と字が、2px（絵は4px）より重なっているか。祖先と子は数えない。画面に貼り付く帯（fixed・sticky）と、その下を流れる紙は数えない（帯が上を流れる作り） |
 * | JS の例外 | `pageerror`（拾われなかった例外）の数。その段に入ってから出たぶん |
 *
 * 面のいちばん下の聞く欄（`#help`。付箋の部品）と島の看板・足もとは数えない（あちらの見張りが見る）。
 * そのほか、キーボードだけで払うところまで行けるか、スマホの文字の板が出ても金額と「内容を確認する」が隠れないか
 * （**実機ではない**。画面ごと縮む Android の真似と、見えている範囲だけ縮む iPhone の真似）、
 * 動きを減らす設定で面の中の動きが0か（対照: 設定なしなら数えられる）。
 *
 * ## 着せ替えの札（#1469 の受け入れの3・#1564。下の `wear`。`ONLY=wear` で絞れる）
 *
 * 「◯◯として届ける」の行の右端の札（`site/components/tip/TipWear.tsx`）は、**キャラクターの棚に絵が1枚でもある人に出る**。
 * 押すと、島のくらし・`/me` と同じ着せ替えの板（`components/wardrobe/WearPanel.tsx`。全画面。VU-34。2026-12-14 に
 * 着せ替えを1つの部品にした。前は行の下に棚を広げ、棚が2枚以上の人にだけ札を出していた）が開く。
 * 口の差し替えの棚（`GET /me/wardrobe`）は、既定では「選ぶものが無い」（`{ character: null }`。札は出ず、ほかの段は前と同じ絵）。
 * `wear` だけ、棚が `WEAR_SHELF` 枚（既定 3）の人として、金額の段（`form` と同じ画面）を ①札が閉じている（`wear-closed`）
 * ②札を押して着せ替えの板が開いた（`wear-open`）の2つで、段ごとと同じ幅・同じ物差しで撮って数える。そのうえで、
 * 札が「◯◯として届ける」の字に重ならないか、板に姿が並びいま着ている1枚に印があるか、板を「とじる」で閉じたあと
 * 額のボタン・数の欄・演出の札が押せるかを見る。
 * 棚の絵は応援所のピポ（`site/public/tip/pipo-*.webp`）。**視聴者さんのキャラクターの絵は使わない**（公開の枝に置く）。
 * 対照は `WEAR_SHELF=0`（絵が1枚も無い人には札が出ないので、`wear` が「札が出ない」で赤になる）。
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
import { appendFileSync, copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, devices } from "../sprites/node_modules/playwright-core/index.mjs";
import { chromePath } from "../sprites/chrome.mjs";
import { apply as asMe } from "../sprites/asme.mjs";
import { measure } from "../sprites/hitbox.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = process.argv[2] || process.env.PORT || "";
const DIST = join(HERE, "../../site", `.next-${PORT}`);
const OUT = process.env.OUT || "/tmp/tip-screens";
const VIEWS = [
  { tag: "390", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  { tag: "1280", viewport: { width: 1280, height: 800 } },
];
/** 段ごと（`states`）を撮る幅（#1480 の6）。320 は小さい iPhone（SE の1代目）、430 は大きい iPhone、768 はタブレットの縦 */
const SWEEP_ALL = {
  320: { tag: "320", viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true },
  390: VIEWS[0],
  430: { tag: "430", viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true },
  768: { tag: "768", viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
  1280: VIEWS[1],
};
const SWEEP = (process.env.WIDTHS || "320,390,430,768,1280")
  .split(",")
  .map((w) => w.trim())
  .filter(Boolean)
  .map((w) => SWEEP_ALL[w] ?? (console.log(`知らない幅: ${w}（${Object.keys(SWEEP_ALL).join("・")}）`), process.exit(2)));
/** 押しどころの下限（`docs/island-design.md` 3章「指で押せる最小 48px」） */
const TAP_MIN = 48;
/** 測る押しどころ。面の中だけ・聞く欄（`#help`）の外 */
const HIT_SEL = '.tip-page :is(a[href],button,[role="button"],input,select,textarea,summary,label,[tabindex]:not([tabindex="-1"])):not(#help *)';
const DRAFT = "ayato-island-tip-draft";
/** 撮るときの人の名前。**架空の名前**（画面写しは公開の枝に置く） */
const TEST_NAME = "ためしのひと";
const FAKE_PAY = "https://checkout.stripe.com/c/pay/cs_test_screens0000000000000000";
/** 撮るときの「いまの目標」（架空の名前）と使いみち（決定の記録 0050。使いみちは本番に入れてある字） */
const GOAL_LABEL = "つぎの旅";
const GOAL_USE = "旅の交通費、カフェ、クリスマスマーケット、SIMなどなど、配信をもっと楽しくするために使います！";
/**
 * 応援所の札と吹き出しの字（あやとが書いた文面。#1469 の受け入れ 2回目）。面の字は `site/content/tip.ts` が正で、
 * ここは**あやとの文面そのもの**を持つ（塊に切った字をつないだものが、言い換えずにこれと同じかを見る）
 */
const USE_HEAD = "あやとへの投げ銭のお約束ごと";
const USE_LEAD = "頂いた応援はすべて配信で使います";
const goalLine = (label) => `いまの目標は「${label}」です！`;
const GAINS = [
  "あやと島から投げ銭すると",
  "手数料が0円！",
  "送り側の手数料が掛からず、貯金箱に全額入ります。（YouTube のスーパーチャットは50%）",
  "配信の画面に、スペシャル演出つきで出せる",
  "100円から、あなたのキャラクターをあやとが作る",
  "キャラクターの着せ替えをして、投げ銭演出に出せる",
  "今後、あやと島ゲームなどにも、少しずつ特典を広げていく予定です！",
];
/** キャラクターの希望の欄の薄い字（あやとの文面） */
const WISH_HINT = "好きな動物、映画、食べ物、趣味など";
/**
 * あやとの受け入れで見せる絵の名前の頭（#1469 の受け入れの回ごとに替える）。390 と 1280 の
 * 「入力の紙（埋めた）」と「頭の札」を、この名前でも置く（枝 `review-media/tip-screens`）
 */
const ACCEPT = "accept2";
/** 撮るときのキャラクターの希望（架空。実在の視聴者さんの字を使わない） */
const FAKE_WISH = "しろいうさぎ、口ぐせはぴょん";

/** 対照（`--drill`）。書き出しはこの道具が自分で焼く */
const DRILL_MODE = process.argv.slice(3).includes("--drill");
/** 回す部分を絞る（`ONLY=states,keys` のように。既定は全部）: back・amount・states・keys・soft・still・wear */
const ONLY = new Set((process.env.ONLY || "").split(",").filter(Boolean));
const runs = (k) => !ONLY.size || ONLY.has(k);
/** 着せ替えの札（`wear`）を撮るときの棚の枚数。対照は 0（札が出ない） */
const WEAR_SHELF = Math.max(0, Math.floor(Number(process.env.WEAR_SHELF || 3)) || 0);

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

/**
 * 書き出しを配る。**`/tip` は `tip.html`**（Hosting の cleanUrls と同じ）。
 * `/__ssr/<名前>` は、`tipdesk_selftest.mjs` が描いた紙（`TIPDESK_DUMP`）を `tip.html` の器に入れた面（段ごとの `states`）
 */
async function serve(dir, ssrDir = "") {
  const srv = createServer(async (req, res) => {
    const rel = normalize(decodeURIComponent(req.url.split("?")[0])).replace(/^(\.\.[/\\])+/, "").replace(/^\/+/, "");
    if (ssrDir && rel.startsWith("__ssr/")) {
      try {
        const body = readFileSync(join(ssrDir, `${rel.slice(6).replace(/[^a-z-]/g, "")}.html`), "utf8");
        /* 器（看板・題・CSS）はそのまま、Suspense の中身だけを描いた紙に替える。動かさないので script は外す */
        const page = readFileSync(join(dir, "tip.html"), "utf8")
          .replace(/<script\b[\s\S]*?<\/script>/g, "")
          .replace(/<!--\$!-->[\s\S]*?<!--\/\$-->/, body);
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        res.end(page);
      } catch {
        res.writeHead(404, { "content-type": "text/plain" });
        res.end("no");
      }
      return;
    }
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
async function room(
  browser,
  base,
  view,
  {
    status = () => ({ state: "recorded", yen: 1000 }),
    clock = false,
    drill = "",
    /* 以下は面の段ごとの筋書き（下の `states`）。既定は前からの筋書きと同じ */
    signedIn = true,
    me = null,
    limits = { tipYenMin: 100, tipYenMax: 99999999, tipMessageMax: 70, tipWishMax: 100 },
    state = 200,
    checkout = null,
    motion = undefined,
    js = true,
    init = null,
    googleDown = false,
    /* 自分の棚（`GET /me/wardrobe` の答え。`shelfOf`）。null は「選ぶものが無い」で、札は出ない（前と同じ見た目） */
    wardrobe = null,
    /* `/state` の貯金箱の目標（`fundGoal`）。null は目標が無い */
    goal = { label: GOAL_LABEL, use: GOAL_USE },
  } = {},
) {
  const ctx = await browser.newContext({
    ...view,
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    baseURL: base,
    javaScriptEnabled: js,
    ...(motion ? { reducedMotion: motion } : {}),
  });
  /* 架空の人（名前は「ためしのひと」、顔は出さない）として撮る。画面写しは公開の枝に置くので、実在の視聴者さんの名前と顔を写さない */
  if (signedIn) await asMe(ctx, { name: TEST_NAME, photo: null, ytPhoto: null });
  if (init) await ctx.addInitScript(init[0], init[1]);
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
      if (state !== 200) return json(state, { error: "x" });
      return json(200, {
        current: { place: "ジョージア・トビリシ", theme: "georgia", word: "トビリシにいます。", week: [], updatedAt: "2026-09-04" },
        stats: {}, ideas: [], notes: [], residents: [], nordic: {},
        /* いまの目標と使いみち（決定の記録 0050。名前は架空、使いみちは本番に入れる字） */
        fundGoal: goal,
        ...(limits ? { limits } : {}),
      });
    }
    if (path === "/me" && me) return json(200, me);
    /* 棚を読む口。着替える（POST）は撮らないので差し替えない */
    if (path === "/me/wardrobe" && r.request().method() === "GET") return json(200, wardrobe ?? { character: null });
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
      if (checkout) {
        const [code, body, wait = 0] = checkout(seen.checkout.length);
        await new Promise((ok) => setTimeout(ok, wait));
        return json(code, body);
      }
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
  /* Google のログインの窓へは出さない（Actions からは Google に届くので、この箱と同じ「届かない」に揃える。
     届くと窓が開いたままになり、入れなかった段が出ない） */
  if (googleDown)
    await ctx.route(/accounts\.google\.com|apis\.google\.com|\/__\/auth\//, async (r) => {
      /* すぐ断ると「つないでいます…」が見える前に失敗の字になる。人が待つくらいの間を置いてから断る */
      await new Promise((ok) => setTimeout(ok, 2500));
      return r.abort("failed").catch(() => {});
    });
  const page = await ctx.newPage();
  /* 拾われなかった例外（段ごとに、入ってから出たぶんを数える。`seeState`） */
  const errs = [];
  page.on("pageerror", (e) => errs.push(String(e?.message ?? e).split("\n")[0].slice(0, 140)));
  ERRS.set(page, errs);
  if (clock) await page.clock.install();
  return { ctx, page, seen };
}

/** 面ごとの例外と、どこまで数えたか */
const ERRS = new WeakMap();
const ERRS_SEEN = new WeakMap();
const newErrors = (page) => {
  const all = ERRS.get(page) ?? [];
  const from = ERRS_SEEN.get(page) ?? 0;
  ERRS_SEEN.set(page, all.length);
  return all.slice(from);
};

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

/* ---------------------------------------------------------------- 面の段ごと（#1478・#1480） */

/**
 * 応援所の**段ごとの面**（初回・入っていない・入っている途中・入れなかった・チャンネルを確かめている・
 * 結べなかった理由ごと・金額とメッセージ・入力の外れ・確認・支払いへ・支払いの画面から戻る・断られた・
 * 確認しています・お届けしています・届きました・確かめられない・払われていない・お休み・困ったときはこちら）を、
 * 390px と 1280px で撮って、どの段でも次を数える:
 *
 * | 見ること | どう見るか |
 * | --- | --- |
 * | いまの段が道のりに出ている | 道のりの `aria-current="step"` の字（済んだ印の数も） |
 * | 横にはみ出さない・字が切れない | 面の幅と、字（Range）が箱の外へ出ていないか |
 * | 押すところに名前がある（読み上げ） | ボタン・リンク・欄の字か `aria-label` か `label` |
 * | 押すところの大きさ | ボタンと欄は 44px 以上、文の中のリンクは 24px 以上（WCAG 2.2 の 2.5.8） |
 * | どの段でも「困ったときはこちら」がある | ボタンが在る |
 *
 * 撮る絵は紙の頭から安心の案内の終わりまで（足もとの看板は撮らない）。**金額と「内容を確認する」の帯は、
 * 撮るときだけ紙の中に置く**（画面の下に貼り付く帯は、縦に長い1枚に撮ると途中に浮いて写る。貼り付くかは下の
 * 「文字の板」で、画面の大きさの絵で見る）。
 *
 * 結べなかった理由ごとの紙は、ブラウザでは作れない（理由はログインの直後にだけ口から来る）。
 * `site/selftest/tipdesk_selftest.mjs` が描いた HTML（`TIPDESK_DUMP`）を、書き出した面の器と CSS に入れて撮る（`/__ssr/`）。
 */
const ROUTE_NOW = (page) =>
  page.evaluate(() => ({
    now: document.querySelector('.tip-route li[aria-current="step"] .tr-label')?.textContent ?? "",
    done: document.querySelectorAll('.tip-route li[data-st="done"]').length,
  }));

/**
 * 面の中を数える（上の表と、頭の「全画面の確かめ」の表）。**面を変えない**（送らない・開かない）。
 * 押しどころの大きさは、撮ったあとに `hits` が島の物差しで測る
 */
const inspect = (page, rootSel = ".tip-page") =>
  page.evaluate((rootSel) => {
    const root = document.querySelector(rootSel) ?? document.body;
    /* 面のいちばん下の聞く欄（`#help`。掲示板の部品）は、その部品の担当の見張りが見る。ここでは数えない */
    const inHelp = (e) => !!e?.closest?.("#help");
    const shown = (e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && !e.closest("[aria-hidden='true']") && !inHelp(e);
    };
    const name = (e) =>
      `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(" ")[0]}「${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 12)}」`;
    /* 見えている度合い（祖先の opacity を掛ける）。配送の絵は場面を opacity で切り替えるので、0 の場面を数えない */
    const alpha = (e) => {
      let a = 1;
      for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
        const cs = getComputedStyle(x);
        if (cs.display === "none" || cs.visibility === "hidden") return 0;
        a *= Number(cs.opacity);
      }
      return a;
    };
    /* 読み上げにだけ残してある字（1px に畳んだ箱の中）。切れにも重なりにも数えない */
    const srOnly = (e) => {
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        const r = a.getBoundingClientRect();
        const cs = getComputedStyle(a);
        if ((r.width <= 1 || r.height <= 1) && (cs.overflow !== "visible" || cs.clipPath !== "none" || cs.clip !== "auto")) return true;
      }
      return false;
    };
    /* 画面に貼り付く箱（金額の帯・看板）。下を流れる紙との重なりは作りなので数えない */
    const pinnedOf = (e) => {
      for (let a = e; a && a !== document.body; a = a.parentElement) {
        const p = getComputedStyle(a).position;
        if (p === "fixed" || p === "sticky") return a;
      }
      return null;
    };
    const closedDialog = (e) => !!e.closest("dialog:not([open])");
    /* 閉じた畳みの中（見出しの summary は除く）。描かれていないのに箱を持つことがあるので、どれにも数えない */
    const folded = (e) => {
      for (let d = e.closest("details"); d; d = d.parentElement?.closest("details")) {
        if (d.open) continue;
        const sm = d.querySelector(":scope > summary");
        if (!sm || !sm.contains(e)) return true;
      }
      return false;
    };

    /* 字（Text の行ごとの箱） */
    const texts = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!(n.nodeValue ?? "").trim()) continue;
      const el = n.parentElement;
      if (!el || inHelp(el) || el.closest("script,style,noscript,template") || closedDialog(el) || folded(el)) continue;
      if (alpha(el) < 0.05 || srOnly(el)) continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      const rects = [...rg.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
      /* 重なりは字の面（字の大きさの正方形の帯。行の箱の真ん中）で見る。行の箱は書体の上下の余白ぶん背が高く、
         行送りを詰めた2行（金額のボタンの「200」と「ちゅ～る」・2行の見出し）で、字は離れているのに箱だけが重なる */
      const fs = parseFloat(getComputedStyle(el).fontSize) || 16;
      const ink = rects.map((r) => {
        const cy = (r.top + r.bottom) / 2;
        const h = Math.min(r.height, fs);
        return { left: r.left, right: r.right, top: cy - h / 2, bottom: cy + h / 2 };
      });
      if (rects.length) texts.push({ el, rects, ink, s: n.nodeValue.trim().slice(0, 12) });
    }

    /* 字の切れ: 行の箱が、はみ出しを隠す祖先の箱か画面の外へ出ている。`…` と行の打ち切りも */
    const clipped = [];
    for (const t of texts) {
      let cut = "";
      for (const r of t.ink) {
        if (r.right > innerWidth + 1 || r.left < -1) {
          cut = "画面の外";
          break;
        }
        for (let a = t.el; a && a !== document.documentElement && !cut; a = a.parentElement) {
          const cs = getComputedStyle(a);
          const hx = cs.overflowX === "hidden" || cs.overflowX === "clip";
          const hy = cs.overflowY === "hidden" || cs.overflowY === "clip";
          if (!hx && !hy) continue;
          const b = a.getBoundingClientRect();
          if ((hx && (r.right > b.right + 1 || r.left < b.left - 1)) || (hy && (r.bottom > b.bottom + 1 || r.top < b.top - 1))) cut = `${name(a)}が隠す`;
        }
        if (cut) break;
      }
      if (!cut) {
        const cs = getComputedStyle(t.el);
        if (cs.textOverflow === "ellipsis" && t.el.scrollWidth > t.el.clientWidth + 1) cut = "…で切れ";
        else if (cs.webkitLineClamp && cs.webkitLineClamp !== "none" && t.el.scrollHeight > t.el.clientHeight + 1) cut = "行で打ち切り";
      }
      if (cut) clipped.push(`${name(t.el)}（${cut}）`);
    }

    /* 重なり。字の行・押しどころ（文の中を流れるリンクは字で見る）・絵 */
    const atoms = texts.map((t) => ({ el: t.el, rects: t.ink, kind: "字", pin: pinnedOf(t.el) }));
    for (const e of root.querySelectorAll("button, input, textarea, select, summary, a[href]")) {
      if (!shown(e) || closedDialog(e) || folded(e) || alpha(e) < 0.05) continue;
      if (e.tagName === "A" && getComputedStyle(e).display === "inline") continue;
      atoms.push({ el: e, rects: [e.getBoundingClientRect()], kind: "押すところ", pin: pinnedOf(e) });
    }
    for (const e of root.querySelectorAll("img, picture, canvas, video, svg")) {
      if (inHelp(e) || closedDialog(e) || folded(e) || e.closest("button, a, summary, label") || e.parentElement?.closest("svg") || alpha(e) < 0.05) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      atoms.push({ el: e, rects: [r], kind: "絵", pin: pinnedOf(e) });
    }
    const overlap = [];
    const seenPair = new Set();
    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        const a = atoms[i];
        const b = atoms[j];
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        if (a.pin !== b.pin) continue;
        if (a.kind === "絵" && b.kind === "絵") continue;
        const min = a.kind === "絵" || b.kind === "絵" ? 4 : 2;
        const hit = a.rects.some((p) =>
          b.rects.some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > min && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > min),
        );
        if (!hit) continue;
        const key = `${name(a.el)}×${name(b.el)}`;
        if (seenPair.has(key)) continue;
        seenPair.add(key);
        overlap.push(`${a.kind}${name(a.el)}×${b.kind}${name(b.el)}`);
      }
    }

    /* 横あふれ。はみ出している箱のうち、いちばん外側のもの（親もはみ出しているものは親だけ） */
    const over = (e) => e.getBoundingClientRect().right > innerWidth + 1;
    const wideBy = [...root.querySelectorAll("*")]
      .filter((e) => !inHelp(e) && shown(e) && over(e) && !(e.parentElement && e.parentElement !== root && over(e.parentElement)))
      .slice(0, 12)
      .map(name);

    const acts = [...root.querySelectorAll("button, a[href], input, textarea")].filter(shown);
    const nameless = acts
      .filter((e) => !((e.getAttribute("aria-label") || "").trim() || (e.textContent || "").trim() || e.labels?.length))
      .map(name);
    return {
      wide: document.scrollingElement.scrollWidth > window.innerWidth,
      wideBy,
      clipped,
      overlap,
      nameless,
      help: !!document.querySelector("button.tip-helpgo"),
      text: [...root.childNodes]
        .filter((n) => !(n instanceof Element && n.id === "help"))
        .map((n) => n.textContent ?? "")
        .join("")
        .replace(/\s+/g, ""),
    };
  }, rootSel);

/**
 * 押しどころの当たりを、**島の物差し**（`tools/sprites/hitbox.mjs` の `measure`）で測る。48px 未満を挙げる。
 * 閉じた畳み（面の中だけ）は開いて測り、測ったら閉じ直して上へ戻す（面を測る前の形に戻す）。
 * 画面の端で止まった向きが足りないものは、小さいとは言わず「測れず」に分ける（実寸ではない）
 */
async function hits(page, sel = HIT_SEL) {
  const opened = await page.evaluate(() => {
    let k = 0;
    for (const d of document.querySelectorAll(".tip-page details:not([open])")) {
      if (d.closest("#help")) continue;
      d.dataset.tipShotFold = "1";
      d.open = true;
      k++;
    }
    return k;
  });
  if (opened) await page.waitForTimeout(250);
  const m = await measure(page, { sel, min: TAP_MIN });
  await page.evaluate(() => {
    for (const d of document.querySelectorAll("details[data-tip-shot-fold]")) {
      d.open = false;
      delete d.dataset.tipShotFold;
    }
    window.scrollTo(0, 0);
  });
  const small = [];
  const blind = m.skipped.map((x) => `${x.c}「${x.t}」${x.why}`);
  for (const r of m.rows) {
    if (!r.small) continue;
    const shortW = Math.round(r.hit[0]) < TAP_MIN;
    const shortH = Math.round(r.hit[1]) < TAP_MIN;
    if ((shortW && r.edge[0]) || (shortH && r.edge[1])) blind.push(`${r.c}「${r.t}」画面の端で止まった（${r.hit.join("×")}）`);
    else small.push(`${r.c}「${r.t}」${r.hit.join("×")}`);
  }
  return { n: m.rows.length, small, blind };
}

/** 段ごと・幅ごとの数（頭の表）。`summary.md`・`screens.json` に書く */
const MATRIX = [];

/** 紙の頭から安心の案内の終わりまでを撮る。帯は撮るときだけ紙の中に置く */
async function stateShot(page, name, tag) {
  if (DRILL_MODE) return;
  /* addStyleTag は script の止まった面（初回の絵）で返ってこないので、字で置く */
  await page.evaluate(() => {
    const st = document.createElement("style");
    st.id = "__tip-shot";
    st.textContent = ".tip-bar{position:static!important}";
    document.head.appendChild(st);
    /* 上へ戻してから撮る（送った位置のまま縦に長く撮ると、看板の帯が途中に浮いて写る） */
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(80);
  const end = await page.evaluate(() => {
    const safe = [...document.querySelectorAll(".tip-page > .tip-safe, .tip-safe")].pop();
    const r = (safe ?? document.querySelector(".tip-page") ?? document.body).getBoundingClientRect();
    return Math.ceil(r.bottom + window.scrollY + 16);
  });
  await page.screenshot({ path: join(OUT, `state-${name}-${tag}.png`), fullPage: true, clip: { x: 0, y: 0, width: page.viewportSize().width, height: end } });
  await page.evaluate(() => document.getElementById("__tip-shot")?.remove());
}

/** 段1つぶんの数え。`want` は道のりのいまの字（無ければ ""）と、面に在ってほしい字 */
async function seeState(page, tag, name, { now, done = null, has = [], hasNot = [] }) {
  /* 書体が揃ってから数える（字の幅で切れと重なりが動く） */
  await page.evaluate(() => document.fonts?.ready).catch(() => null);
  const r = await ROUTE_NOW(page);
  const s = await inspect(page);
  const errs = newErrors(page);
  const miss = has.filter((w) => !s.text.includes(w.replace(/\s+/g, "")));
  const extra = hasNot.filter((w) => s.text.includes(w.replace(/\s+/g, "")));
  await stateShot(page, name, tag);
  const h = await hits(page);
  MATRIX.push({
    w: tag,
    state: name,
    wide: s.wide ? 1 : 0,
    clip: s.clipped.length,
    small: h.small.length,
    overlap: s.overlap.length,
    errors: errs.length,
    taps: h.n,
    blind: h.blind.length,
    detail: { wideBy: s.wideBy, clipped: s.clipped, small: h.small, overlap: s.overlap, errors: errs, blind: h.blind },
  });
  check(
    `${tag} 段「${name}」: 道のりは「${now || "なし"}」${done === null ? "" : `・済み ${done}`}・字・はみ出し・切れ・重なり・名前・押しどころ ${TAP_MIN}px・例外・困ったとき`,
    r.now === now && (done === null || r.done === done) && !miss.length && !extra.length && !s.wide && !s.clipped.length && !s.overlap.length && !s.nameless.length && !h.small.length && !errs.length && s.help,
    [
      `道のり「${r.now}」済み${r.done}`,
      miss.length ? `無い字 [${miss.join(" / ")}]` : "",
      extra.length ? `出てはいけない字 [${extra.join(" / ")}]` : "",
      s.wide ? `横にはみ出す [${s.wideBy.join(", ")}]` : "",
      s.clipped.length ? `切れ [${s.clipped.join(", ")}]` : "",
      s.overlap.length ? `重なり [${s.overlap.join(", ")}]` : "",
      s.nameless.length ? `名前が無い [${s.nameless.join(", ")}]` : "",
      h.small.length ? `${TAP_MIN}px 未満 [${h.small.join(", ")}]` : "",
      errs.length ? `例外 [${errs.join(" / ")}]` : "",
      s.help ? "" : "困ったときが無い",
    ]
      .filter(Boolean)
      .join("・"),
  );
}

const ME_NO_CHANNEL = { uid: "fakeuid0001", name: TEST_NAME, channelId: null, photo: null, channelPhoto: null, nickname: null, showName: true, showPhoto: false, admin: false };
const AWAY = (k) => {
  try {
    sessionStorage.setItem(k, "1");
  } catch {}
};
const textOf = (page, sel) => page.evaluate((q) => document.querySelector(q)?.textContent ?? "", sel);

/** 1つの幅で、段を全部 */
async function states(browser, base, v) {
  const t = v.tag;
  const go = async (opts, path = "/tip") => {
    const r = await room(browser, base, v, opts);
    await r.page.goto(path);
    return r;
  };
  const toForm = async (page) => {
    await page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
    await until(page, (x) => x.form);
  };

  /* 初回（書き出した HTML。画面が動く前に見えるもの） */
  {
    const { ctx, page } = await go({ js: false, signedIn: false });
    await page.locator(".tip-route").waitFor();
    await seeState(page, t, "first", {
      now: "",
      has: ["あやと配信の応援所", USE_HEAD, USE_LEAD, "困ったときはこちら", "カード番号やパスワードは、あやと島に届きません"],
    });
    await ctx.close();
  }
  /* 入っていない（あらまし・使える金額・払いかた・安心の案内） */
  {
    const { ctx, page } = await go({ signedIn: false, googleDown: true });
    await page.locator(".tip-facts dd", { hasText: "100円" }).first().waitFor({ timeout: 15000 });
    await seeState(page, t, "signedout", {
      now: "ログイン",
      has: [
        "YouTube で入ろう",
        "YouTubeでログイン",
        "アラートに、あなたのチャンネルの名前を出すためです",
        "どうやって届くの？",
        "100ちゅ～る（100円）から",
        "クレジットカード・Apple Pay・Google Pay",
        USE_HEAD,
        USE_LEAD,
        goalLine(GOAL_LABEL),
        GOAL_USE,
        "カード番号やパスワードは、あやと島に届きません",
        "お支払いは Stripe（世界中のお店が使う決済の会社）の画面で。カード番号は Stripe に入れます。",
        "ログインは Google の画面で。パスワードは Google に入れます。",
        "あやと島に残るのは、YouTube のチャンネル（ID・名前・アイコン）と、届けた額・メッセージ・選んだ演出・キャラクターの希望・お支払いの番号です。",
        "メールアドレスは残しません。",
        "プライバシーポリシー",
        "特定商取引法に基づく表記",
      ],
      hasNot: ["一切", "Link", "パスワードやカードの番号は、どこで入れるの？"],
    });
    /* 押した直後（Google の画面を開いているあいだ） */
    const btn = page.locator("button.tip-signin");
    const popup = ctx.waitForEvent("page", { timeout: 5000 }).catch(() => null);
    await btn.click();
    const busy = await page
      .waitForFunction(() => document.querySelector("button.tip-signin")?.textContent?.includes("つないでいます"), null, { timeout: 4000 })
      .then(() => true)
      .catch(() => false);
    if (busy) await seeState(page, t, "signing", { now: "ログイン", has: ["つないでいます…"] });
    else check(`${t} 段「signing」: 押したあと「つないでいます…」`, false, "出なかった（Google の画面を開けない箱では、すぐ戻ることがある）");
    /* 入れなかった。この箱からは Google の画面に届かないので、待つとログインの失敗の字が出る（本物の失敗の道） */
    const failed = await page.locator(".tip-err").waitFor({ timeout: 45000 }).then(() => true).catch(() => false);
    if (failed) await seeState(page, t, "signin-failed", { now: "ログイン", has: ["ログインが、まだ終わっていません", "YouTubeでログイン"] });
    else check(`${t} 段「signin-failed」: ログインの失敗の字`, false, "出なかった");
    const pp = await popup;
    await pp?.close().catch(() => {});
    await ctx.close();
  }
  /* 使いみちの札の出しかたの段（#1469 の受け入れ 2回目）。使いみちが無い → 題・1行目・2行目／
     目標が無い・読めない → 題・1行目（名前と使いみちがあるときの4行は、上の「入っていない」で見ている） */
  for (const [k, opts, want] of [
    ["使いみちが無い", { goal: { label: GOAL_LABEL } }, [USE_HEAD, USE_LEAD, goalLine(GOAL_LABEL)]],
    ["目標が無い", { goal: null }, [USE_HEAD, USE_LEAD]],
    ["読めない", { state: 503 }, [USE_HEAD, USE_LEAD]],
  ]) {
    const { ctx, page } = await room(browser, base, v, { signedIn: false, googleDown: true, ...opts });
    const read = page
      .waitForResponse((x) => new URL(x.url()).pathname === "/island-api/state", { timeout: 20000 })
      .then(() => true)
      .catch(() => false);
    await page.goto("/tip");
    const got = await read;
    await page.waitForTimeout(600);
    const lines = await page.evaluate(() =>
      [...document.querySelectorAll(".tip-use > *")].map((el) => (el.textContent ?? "").replace(/\s+/g, "")),
    );
    const wantFlat = want.map((w) => w.replace(/\s+/g, ""));
    check(
      `${t} 使いみちの札（${k}）は ${want.length} 行（${wantFlat.join(" / ")}）`,
      got && JSON.stringify(lines) === JSON.stringify(wantFlat),
      `${got ? "" : "/state を読みに行かなかった・"}${JSON.stringify(lines)}`,
    );
    await ctx.close();
  }
  /* 結べなかった（理由が分からない。戻ってきたが結果が無い → チャンネルの無い自分） */
  {
    const { ctx, page } = await go({ me: ME_NO_CHANNEL, init: [AWAY, "ayato-island-signin-away"] });
    await page.locator("button.fix-go").waitFor({ timeout: 40000 }).catch(() => {});
    await seeState(page, t, "channel-none", { now: "ログイン", has: ["YouTube とつなごう", "アカウントを選んで入りなおす"] });
    await ctx.close();
  }
  /* チャンネルを確かめている・結べなかった理由ごと（tipdesk_selftest が描いた HTML を、書き出した面の器で。
     どちらもログインの直後にしか出ないので、ブラウザでは作れない） */
  for (const why of ["linking", "scope", "no-channel", "quota", "bad-token"]) {
    const { ctx, page } = await go({ js: false, signedIn: false }, `/__ssr/channel-${why}`);
    const ok = await page.locator(".tip-paper").first().waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
    if (!ok) {
      check(`${t} 段「channel-${why}」`, false, `描いた HTML が無い（TIPDESK_DUMP）: ${(await page.content()).replace(/\s+/g, " ").slice(0, 160)}`);
    } else {
      await seeState(page, t, `channel-${why}`, {
        now: "ログイン",
        has: [why === "linking" ? "YouTube のチャンネルを確かめています。" : "あと少しです"],
      });
    }
    await ctx.close();
  }
  /* 金額とメッセージ → 入力の外れ → 書いた → 確認 → 支払いへ → 支払いの画面から戻る */
  {
    const { ctx, page, seen } = await go({ checkout: () => [200, { url: FAKE_PAY }, 2500] });
    await toForm(page);
    await page.waitForTimeout(700);
    await seeState(page, t, "form", {
      now: "金額",
      done: 1,
      has: [
        "お越しいただきありがとうございます！",
        "① 応援する金額を選んでください。",
        "② あやとへのメッセージを書いてください。",
        "（書かなくても送れます）",
        "③「内容を確認する」を押してください。",
        "100ちゅ～る（100円）を届ける",
        "まだお支払いはされません",
        "キャラクターの希望（なくてもOK）",
        ...GAINS,
      ],
      hasNot: ["一切かからない", "ここから届けると", "なしも選べる", "約960円"],
    });
    /* 「あやと島から投げ銭すると」は、紙の頭のひとことと同じ部品（案内鳥と名札）でしゃべる（#1469 の受け入れ 2回目）。
       並びはあやとの文面の順。希望の欄の薄い字もあやとの文面 */
    const say = await page.evaluate(() => {
      const g = document.querySelector(".tip-gains");
      const flat = (el) => (el?.textContent ?? "").replace(/\s+/g, "");
      return {
        bird: !!g?.querySelector(".tip-guide > img.tip-guide-bird"),
        name: flat(g?.querySelector(".tip-guide-say > .tip-guide-name")),
        head: flat(g?.querySelector(".tip-guide-say > h2")),
        rows: [...(g?.querySelectorAll(".tip-guide-say li") ?? [])].map((li) => flat(li)),
        guides: document.querySelectorAll(".tip-guide").length,
        hint: document.querySelector("textarea#tip-wish")?.getAttribute("placeholder") ?? null,
      };
    });
    const flat = (w) => w.replace(/\s+/g, "");
    const wantRows = [GAINS[1] + GAINS[2], ...GAINS.slice(3)].map(flat);
    check(
      `${t} 「${GAINS[0]}」は案内鳥の吹き出し（名札・鳥・頭・並び ${wantRows.length}つがあやとの文面の順）`,
      say.bird && say.name === "あやと島案内鳥" && say.head === flat(GAINS[0]) && say.guides === 2 && JSON.stringify(say.rows) === JSON.stringify(wantRows),
      JSON.stringify(say),
    );
    check(`${t} キャラクターの希望の欄の薄い字は「${WISH_HINT}」`, say.hint === WISH_HINT, String(say.hint));
    /* 100〜199 円には演出が無い: 「なし」の札が押されている（決定の記録 0050） */
    const none100 = await page.evaluate(() => document.querySelector('.tip-fx-tile[data-fx="none"]')?.getAttribute("aria-pressed"));
    check(`${t} 100円では「なし」の札が押されている`, none100 === "true", String(none100));
    await page.locator("input#tip-yen").fill("50");
    await seeState(page, t, "form-error", { now: "金額", has: ["100ちゅ～る（100円）からだよ"] });
    const barBad = await page.evaluate(() => {
      const b = document.querySelector(".tip-bar-sum");
      return { tone: b?.getAttribute("data-tone"), mark: !!b?.querySelector(".tip-hint-mark"), off: document.querySelector("button.tip-go")?.disabled };
    });
    check(`${t} 金額が外れたら、帯も字と印で言い、押せない`, barBad.tone === "bad" && barBad.mark && barBad.off === true, JSON.stringify(barBad));
    await page.locator(".tip-preset", { hasText: "1,000" }).first().click();
    await page.locator("textarea.tip-msg").fill("島の朝ごはん、おいしそう");
    /* キャラクターの希望（キャラクターがまだ無い人。棚の答えが「無い」） */
    await page.locator("textarea#tip-wish").fill(FAKE_WISH);
    /* 演出は「なし」を選ぶ（決定の記録 0050。1,000円の既定は粉雪） */
    await page.locator('.tip-fx-tile[data-fx="none"]').click();
    await page.waitForTimeout(700);
    const fxNow = await page.evaluate(() => ({
      none: document.querySelector('.tip-fx-tile[data-fx="none"]')?.getAttribute("aria-pressed"),
      others: [...document.querySelectorAll('.tip-fx-tile:not([data-fx="none"])[aria-pressed="true"]')].length,
      now: document.querySelector(".tip-fx-now")?.textContent ?? "",
    }));
    check(`${t} 「なし」を押すと、なしだけが押されて、手本の画面も「なし」`, fxNow.none === "true" && fxNow.others === 0 && fxNow.now === "なし", JSON.stringify(fxNow));
    await seeState(page, t, "form-filled", { now: "メッセージ", done: 2, has: ["1,000ちゅ～る（1,000円）を届ける", "キャラクターの希望（なくてもOK）"] });
    /* あやとの受け入れで見せる2枚（390 と 1280）: 入力の紙（埋めた）と、頭の札（絵・題・使いみちの札） */
    if (!DRILL_MODE && (t === "390" || t === "1280")) {
      copyFileSync(join(OUT, `state-form-filled-${t}.png`), join(OUT, `${ACCEPT}-form-filled-${t}.png`));
      await page.locator(".tip-hero").screenshot({ path: join(OUT, `${ACCEPT}-head-${t}.png`) });
    }
    await page.locator("button.tip-go").click();
    await page.locator(".tip-slip").waitFor();
    await page.waitForTimeout(700);
    /* 最終確認の紙の頭（ピポが「確認」に立つ道のり）が画面のいちばん上に来て、題に入っている（決定の記録 0050）。
       seeState は上へ戻してから撮るので、その前に画面の大きさで1枚撮る */
    const top = await page.evaluate(() => {
      const el = document.querySelector(".tip-top");
      const r = el?.getBoundingClientRect();
      const want = el ? parseFloat(getComputedStyle(el).scrollMarginTop) || 0 : 0;
      const bottom = window.scrollY + window.innerHeight >= document.scrollingElement.scrollHeight - 2;
      return {
        top: r ? Math.round(r.top) : null,
        want: Math.round(want),
        bottom,
        y: Math.round(window.scrollY),
        focus: !!document.activeElement?.matches(".tip-check > h2"),
      };
    });
    if (!DRILL_MODE) await page.screenshot({ path: join(OUT, `check-top-${t}.png`) });
    check(
      `${t} 「内容を確認する」のあと、紙の頭が画面のいちばん上・題に入っている`,
      top.top !== null && top.y > 0 && (Math.abs(top.top - top.want) <= 4 || (top.bottom && top.top <= top.want)) && top.focus,
      JSON.stringify(top),
    );
    await seeState(page, t, "check", {
      now: "確認",
      done: 3,
      has: [
        "これで届ける？",
        "1,000ちゅ～る",
        "1,000円",
        "届くもの",
        "アラートと、配信のチャットに出ます。",
        "配信していないときは出ません。",
        "島の朝ごはん、おいしそう",
        "演出なし",
        "キャラクターの希望（配信には出ません）",
        FAKE_WISH,
        "払いかた",
        "クレジットカード・Apple Pay・Google Pay（Stripe の画面で）",
        "取り消し",
        "払ったあとは、取り消せない",
        "確かめて返金します。",
        "押すと、Stripe の支払いの画面に移ります。",
        "1,000円を払う",
      ],
    });
    await page.locator("button.tip-go").click();
    await page.waitForFunction(() => document.querySelector("button.tip-go")?.textContent?.includes("つないでいます"), null, { timeout: 4000 }).catch(() => {});
    await page.waitForTimeout(700);
    await seeState(page, t, "sending", { now: "支払い", done: 4, has: ["つないでいます…"] });
    /* 口に送ったもの: 演出は「なし」（none）・キャラクターの希望（決定の記録 0050） */
    const sent = seen.checkout[0] ?? {};
    check(`${t} 送ったもの: 演出は none・キャラクターの希望つき`, sent.effect === "none" && sent.wish === FAKE_WISH && sent.yen === 1000, JSON.stringify({ effect: sent.effect, wish: sent.wish === FAKE_WISH, yen: sent.yen }));
    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 15000 });
    await page.locator("#back").click();
    await until(page, (x) => x.form);
    await page.waitForTimeout(700);
    await seeState(page, t, "cancel", { now: "メッセージ", has: ["島の朝ごはん、おいしそう"], hasNot: ["届きました"] });
    await ctx.close();
  }
  /* 断られた（つながらない・今日はここまで・使えない言葉） */
  for (const [name, code, body, want, onForm] of [
    ["fail-down", 500, { error: "x" }, "いま、つなげなかった。", false],
    ["fail-today", 429, { error: "x" }, "今日はここまで。", false],
    ["fail-ngword", 400, { error: "ng word" }, "使えない言葉が入っています", true],
  ]) {
    const { ctx, page } = await go({ checkout: () => [code, body] });
    await toForm(page);
    await page.locator("textarea.tip-msg").fill("ためし");
    await page.locator("button.tip-go").click();
    await page.locator(".tip-slip").waitFor();
    await page.locator("button.tip-go").click();
    await page.waitForFunction((w) => document.querySelector(".tip-page")?.textContent?.replace(/\s+/g, "").includes(w), want, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(700);
    await seeState(page, t, name, { now: onForm ? "メッセージ" : "確認", has: [want] });
    await ctx.close();
  }
  /* 支払いの画面から戻ってきた紙（道のりと字） */
  for (const [view, ans, now, done] of [
    ["checking", () => null, "支払い", 4],
    ["processing", () => ({ state: "processing", yen: 1000 }), "お届け", 5],
    ["recorded", () => ({ state: "recorded", yen: 1000 }), "", 6],
    ["unknown", () => 404, "お届け", 5],
    ["notpaid", () => ({ state: "unpaid", yen: 1000 }), "支払い", 4],
  ]) {
    const { ctx, page } = await go({ status: ans }, `/tip?session=cs_test_state_${view}`);
    await until(page, (x) => x.view === view);
    await page.waitForTimeout(1900);
    await seeState(page, t, `back-${view}`, { now, done, has: [SAY[view]] });
    await ctx.close();
  }
  /* お休み（幅が口から出ていない）・読めなかった */
  {
    const { ctx, page } = await go({ limits: null });
    await page.locator(".tip-closed").waitFor({ timeout: 15000 });
    await seeState(page, t, "closed", { now: "", has: ["お休みしています"] });
    await ctx.close();
  }
  {
    const { ctx, page } = await go({ state: 503 });
    await page.locator(".blank-go", { hasText: "もう一度よみこむ" }).waitFor({ timeout: 20000 }).catch(() => {});
    await seeState(page, t, "state-down", { now: "", has: ["もう一度よみこむ"] });
    await ctx.close();
  }
  /* 困ったときはこちら（金額とメッセージの紙の上に開く → いまの段の困りごとが先 → 閉じても打ちかけが残る →
     聞く先を押すと、面のいちばん下の聞く欄へ送る） */
  {
    const { ctx, page } = await go({});
    await toForm(page);
    await page.waitForTimeout(800);
    /* 開いたまま（いちばん上）のとき、聞く欄はまだ取りに行っていない。スマホの幅だけ見る（PC は面が短く、すぐ近づく） */
    const before = await page.evaluate(() => !!document.querySelector("#help"));
    await page.locator("input#tip-yen").fill("2,345");
    await page.locator("textarea.tip-msg").fill("けさの市場");
    await page.locator("button.tip-helpgo").click();
    await page.locator("dialog.tip-help[open] .th-first .th-one").first().waitFor({ timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(300);
    const h = await page.evaluate(() => {
      const d = document.querySelector("dialog.tip-help");
      return {
        open: !!d?.open,
        inDialog: !!d?.contains(document.activeElement),
        first: d?.querySelectorAll(".th-first .th-one").length ?? 0,
        cats: d?.querySelectorAll(".th-cat").length ?? 0,
        doorsOn: [...document.querySelectorAll(".th-door")].every((b) => !b.disabled),
        doors: [...document.querySelectorAll(".th-door b")].map((b) => b.textContent).join("・"),
        safe: !!d?.querySelector(".tip-safe"),
        wide: document.scrollingElement.scrollWidth > window.innerWidth,
      };
    });
    if (!DRILL_MODE) await page.screenshot({ path: join(OUT, `state-help-${t}.png`) });
    check(
      `${t} 困ったときはこちら: 紙の上に開き、中に入る・この画面で多いことが先・カテゴリ6つ・聞く先2つ・安心の案内`,
      h.open && h.inDialog && h.first >= 1 && h.cats === 6 && h.doorsOn && h.doors === "みんなに聞く・運営にだけ聞く" && h.safe && !h.wide,
      JSON.stringify(h),
    );
    /* 1件開いて撮る（中身の読める大きさ） */
    await page.locator("dialog.tip-help .th-first .th-one summary").first().click().catch(() => {});
    if (!DRILL_MODE) await page.screenshot({ path: join(OUT, `state-help-open-${t}.png`) });
    /* 開いた1枚の中も、段と同じ5つを数える（困りごとは畳みを全部開いて、中のリンクまで測る） */
    {
      await page.evaluate(() => document.fonts?.ready).catch(() => null);
      const d = await inspect(page, "dialog.tip-help[open]");
      const errs = newErrors(page);
      const hd = await hits(page, 'dialog.tip-help[open] :is(a[href],button,[role="button"],input,select,textarea,summary,label)');
      MATRIX.push({
        w: t,
        state: "help",
        wide: d.wide ? 1 : 0,
        clip: d.clipped.length,
        small: hd.small.length,
        overlap: d.overlap.length,
        errors: errs.length,
        taps: hd.n,
        blind: hd.blind.length,
        detail: { wideBy: d.wideBy, clipped: d.clipped, small: hd.small, overlap: d.overlap, errors: errs, blind: hd.blind },
      });
      check(
        `${t} 困ったときはこちら（開いた中）: はみ出し・切れ・重なり・押しどころ ${TAP_MIN}px・例外（押しどころ ${hd.n}）`,
        !d.wide && !d.clipped.length && !d.overlap.length && !hd.small.length && !errs.length && hd.n > 0,
        [
          d.clipped.length ? `切れ [${d.clipped.slice(0, 8).join(", ")}]` : "",
          d.overlap.length ? `重なり [${d.overlap.slice(0, 8).join(", ")}]` : "",
          hd.small.length ? `${TAP_MIN}px 未満 ${hd.small.length} [${hd.small.slice(0, 8).join(", ")}]` : "",
          errs.length ? `例外 [${errs.join(" / ")}]` : "",
        ]
          .filter(Boolean)
          .join("・"),
      );
    }
    /* 動画で見る（端末別。#1480）: 開くと端末の札4つと1本が出る。**押すまで動画は読まない**（ポスターだけ。`TipHowto.tsx`）。
       動画の取りに行きは Resource Timing に載らないことがあるので、ブラウザの要求そのもので数える */
    {
      const asked = [];
      const onReq = (r) => {
        if (/\/tip\/howto\/[^?#]*\.(mp4|webp)/.test(r.url())) asked.push(r.url().split("/").pop());
      };
      page.on("request", onReq);
      await page.locator("dialog.tip-help .th-howto > summary").click().catch(() => {});
      await page.locator("dialog.tip-help .th-howto-video").waitFor({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(600);
      const v = await page.evaluate(() => {
        const el = document.querySelector("dialog.tip-help .th-howto-video");
        const devs = [...document.querySelectorAll("dialog.tip-help .th-howto-dev")].map((b) => b.textContent ?? "");
        const got = performance.getEntriesByType("resource").map((e) => e.name);
        return {
          video: !!el,
          preload: el?.getAttribute("preload") ?? "",
          timing: got.filter((n) => /\/tip\/howto\//.test(n)).map((n) => n.split("/").pop()),
          devs: devs.join("・"),
          on: document.querySelector('dialog.tip-help .th-howto-dev[aria-pressed="true"]')?.textContent ?? "",
          wide: (document.querySelector("dialog.tip-help")?.scrollWidth ?? 0) > (document.querySelector("dialog.tip-help")?.clientWidth ?? 0) + 1,
        };
      });
      if (!DRILL_MODE) await page.screenshot({ path: join(OUT, `state-help-video-${t}.png`) });
      const poster = asked.some((n) => /\.webp$/.test(n));
      const mp4 = asked.filter((n) => /\.mp4$/.test(n)).length;
      check(
        `${t} 困ったときはこちら（動画で見る）: 端末の札4つ・1つ目を選んである・ポスターだけ読んで動画は読まない・はみ出さない`,
        v.video && v.devs.split("・").length === 4 && v.on === v.devs.split("・")[0] && v.preload === "none" && poster && mp4 === 0 && !v.wide,
        JSON.stringify({ ...v, asked }),
      );
      /* 数えかたが効いている裏づけ: 再生を押したら、そこで初めて動画を取りに行く（この Chromium は H.264 を映せなくても、取りには行く） */
      await page.evaluate(() => document.querySelector("dialog.tip-help .th-howto-video")?.play()?.catch(() => null)).catch(() => null);
      await page.waitForTimeout(1200);
      page.off("request", onReq);
      const played = asked.filter((n) => /\.mp4$/.test(n)).length;
      check(`${t} 困ったときはこちら（動画で見る）: 再生を押すと、そこで動画を取りに行く`, played > 0, JSON.stringify(asked));
      await page.locator("dialog.tip-help .th-howto > summary").click().catch(() => {});
    }
    await page.locator("button.th-x").click();
    const after = await page.evaluate(() => ({
      open: !!document.querySelector("dialog.tip-help")?.open,
      back: document.activeElement?.classList.contains("tip-helpgo"),
      yen: document.querySelector("input#tip-yen")?.value,
      msg: document.querySelector("textarea.tip-msg")?.value,
    }));
    check(`${t} 困ったときを閉じると、開いたボタンに戻り、打ちかけはそのまま`, !after.open && after.back && after.yen === "2,345" && after.msg === "けさの市場", JSON.stringify(after));
    /* 聞く先（運営にだけ聞く）→ 閉じて、面のいちばん下の「あやとにだけ送る」へ送り、欄に入る */
    await page.locator("button.tip-helpgo").click();
    await page.locator("dialog.tip-help[open] .th-door").first().waitFor();
    await page.locator(".th-door", { hasText: "運営にだけ聞く" }).click();
    await page.locator("#help .ap").waitFor({ timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(500);
    const ask = await page.evaluate(() => {
      const ap = document.querySelector("#help .ap");
      const r = ap?.getBoundingClientRect();
      return {
        open: !!document.querySelector("dialog.tip-help")?.open,
        seen: !!r && r.top < window.innerHeight && r.bottom > 0,
        inAp: !!ap?.contains(document.activeElement),
        yen: document.querySelector("input#tip-yen")?.value,
      };
    });
    if (!DRILL_MODE) await page.screenshot({ path: join(OUT, `state-help-ask-${t}.png`) });
    if (t === "390") check(`${t} 聞く欄は、近づくまで取りに行かない（開いたまま、いちばん上）`, !before, `出ていた ${before}`);
    check(`${t} 「運営にだけ聞く」→ 閉じて、面の下の「あやとにだけ送る」へ送り、欄に入る・打ちかけはそのまま`, !ask.open && ask.seen && ask.inAp && ask.yen === "2,345", JSON.stringify(ask));
    await ctx.close();
  }
}

/* ---------------------------------------------------------------- 着せ替えの札（#1469 の3・#1564） */

/** 棚の絵。応援所のピポ（`site/public/tip`）。**視聴者さんのキャラクターの絵は使わない**（画面写しは公開の枝に置く） */
const WEAR_PICS = ["pipo-sit", "pipo-cheer", "pipo-hop"];
/** 棚の名前。3枚目は空（口は名前の無い1枚も返す。画面は足した月で呼ぶ） */
const WEAR_NAMES = ["いつもの", "1周年", ""];

/**
 * `n` 枚の棚（`GET /me/wardrobe` の答えの形。`site/lib/api.ts` の `MyWardrobe`・`functions/src/wardrobe.ts` の `readShelf`）。
 * いま着ているのは1枚目。キャラクターの id・絵文字は作り物
 */
const shelfOf = (n) => {
  const outfits = Array.from({ length: n }, (_, i) => {
    const src = `/tip/${WEAR_PICS[i % WEAR_PICS.length]}.webp`;
    return {
      id: `outfit${String(i + 1).padStart(4, "0")}`,
      name: WEAR_NAMES[i] ?? "",
      addedAt: new Date(Date.UTC(2026, 8 + i, 1)).toISOString(),
      plain: { full: src, sizes: { 128: src, 256: src, 640: src }, w: null, h: null },
      scene: null,
    };
  });
  return { character: { id: "testchar0001", emoji: "🐦" }, wearing: { outfit: outfits[0]?.id ?? null }, outfits };
};

/**
 * 1つの幅で、着せ替えの札。棚が `WEAR_SHELF` 枚の人として、金額の段（`form` と同じ画面）を
 * ①札が閉じている（`wear-closed`）②札を押して着せ替えの板が開いた（`wear-open`）で撮り、段ごとと同じ物差しで数える。
 * そのうえで、札が「◯◯として届ける」の字に重ならないか・板を閉じたあと額と演出が押せるかを見る
 */
async function wear(browser, base, v) {
  const t = v.tag;
  const { ctx, page } = await room(browser, base, v, { wardrobe: shelfOf(WEAR_SHELF) });
  try {
    await page.goto("/tip");
    await page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
    await until(page, (x) => x.form);
    /* 棚は面が出てから読みに行く（`useMyShelf`）。出なければ、それが答え */
    const shown = await page.locator("button.tip-wear-go").waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
    check(`${t} 着せ替え: 棚が ${WEAR_SHELF} 枚の人に、札が出る`, shown, shown ? "" : `札が出ない（棚 ${WEAR_SHELF} 枚）`);
    if (!shown) return;
    /* 札の絵（いま着ている1枚）が読めてから */
    await page.waitForFunction(() => [...document.querySelectorAll(".tip-wear-go img")].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(700);

    /* ① 閉じている */
    /* キャラクターがもう居る人には、希望の欄を出さない（決定の記録 0050。安心の案内にも「キャラクターの希望」の字はあるので、欄の題で見る） */
    await seeState(page, t, "wear-closed", { now: "金額", done: 1, has: ["として届ける", "着せ替える"], hasNot: ["キャラクターの希望（なくてもOK）"] });
    const row = await page.evaluate(() => {
      const who = document.querySelector(".tip-who > span");
      const go = document.querySelector("button.tip-wear-go");
      const rowEl = document.querySelector(".tip-who");
      const b = go.getBoundingClientRect();
      const rg = document.createRange();
      rg.selectNodeContents(who);
      const rs = [...rg.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5);
      const hit = rs.some((r) => Math.min(r.right, b.right) - Math.max(r.left, b.left) > 2 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 2);
      const textBottom = Math.max(...rs.map((r) => r.bottom));
      return {
        hit,
        /* 字と同じ行にいるか、字の下へ折り返したか（行は折り返す flex） */
        wrapped: b.top >= textBottom - 1,
        size: `${Math.round(b.width)}×${Math.round(b.height)}`,
        rowH: Math.round(rowEl.getBoundingClientRect().height),
        art: [...go.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth > 0),
      };
    });
    check(
      `${t} 着せ替え: 札が「◯◯として届ける」の字に重ならない・札の絵が読める`,
      !row.hit && row.art,
      `札 ${row.size}px・${row.wrapped ? "字の下へ折り返す" : "字と同じ行"}・行の背 ${row.rowH}px${row.hit ? "・字に重なる" : ""}${row.art ? "" : "・絵が読めない"}`,
    );

    /* ② 押すと、島のくらし・/me と同じ着せ替えの板（`components/wardrobe/WearPanel.tsx`。全画面）が開く */
    await page.locator("button.tip-wear-go").click();
    const PANEL = '.u4-full[data-screen="wear"]';
    const opened = await page
      .waitForFunction(([sel, n]) => document.querySelectorAll(`${sel} .wd-looks .wd-look`).length === n, [PANEL, WEAR_SHELF], { timeout: 10000 })
      .then(() => true)
      .catch(() => false);
    await page.waitForFunction((sel) => [...document.querySelectorAll(`${sel} img`)].every((i) => i.complete && i.naturalWidth > 0), PANEL, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(400);
    const shelf = await page.evaluate((sel) => {
      const p = document.querySelector(sel);
      return {
        modal: p?.getAttribute("aria-modal"),
        title: (p?.querySelector(".u4-title")?.textContent ?? "").trim(),
        n: p ? p.querySelectorAll(".wd-looks .wd-look").length : 0,
        worn: p ? p.querySelectorAll(".wd-looks .wd-look.is-on").length : 0,
        art: p ? [...p.querySelectorAll("img")].every((i) => i.complete && i.naturalWidth > 0) : false,
        /* 姿の名前（板は body へ出すので、面の字を数える seeState からは見えない。ここで見る） */
        names: p ? [...p.querySelectorAll(".wd-looks .wd-look")].map((e) => (e.textContent ?? "").trim()) : [],
      };
    }, PANEL);
    check(
      `${t} 着せ替え: 札を押すと、着せ替えの板が開く（姿 ${WEAR_SHELF} 枚・いま着ている1枚に印）`,
      opened && shelf.modal === "true" && shelf.title === "着せ替え" && shelf.n === WEAR_SHELF && shelf.worn === 1 && shelf.art &&
        WEAR_NAMES.slice(0, WEAR_SHELF).filter(Boolean).every((w) => shelf.names.some((x) => x.includes(w))),
      JSON.stringify(shelf),
    );
    if (!opened) return;
    /* 面の字（応援所の紙）は板の下に残っている。板の字は上の shelf で見た */
    await seeState(page, t, "wear-open", { now: "金額", done: 1, has: ["として届ける"] });

    /* ③ 左上の「戻る」で閉じると、額のボタン・数の欄・演出の札が押せる（板は全画面で、開いているあいだは
       応援所の紙の上に重なる。閉じたあとに何もかぶっていない。真ん中を突いて自分が返るかを見る） */
    const closedOk = await page.locator(`${PANEL} button.u4-x`).click({ timeout: 5000 }).then(() => true).catch(() => false);
    await page.waitForFunction((sel) => !document.querySelector(sel), PANEL, { timeout: 5000 }).catch(() => {});
    const covered = await page.evaluate(() => {
      const out = [];
      const targets = [
        ...document.querySelectorAll(".tip-preset, input#tip-yen, .tip-fx-tile:not([disabled])"),
      ];
      for (const e of targets) {
        e.scrollIntoView({ block: "center" });
        const r = e.getBoundingClientRect();
        const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!at || !(at === e || e.contains(at))) {
          const nm = (x) => (x ? `${x.tagName.toLowerCase()}.${String(x.className?.baseVal ?? x.className).split(" ")[0]}` : "なし");
          out.push(`${nm(e)}「${(e.textContent || "").trim().slice(0, 8)}」に ${nm(at)}`);
        }
      }
      window.scrollTo(0, 0);
      return out;
    });
    const tryClick = (loc) => loc.click({ timeout: 5000 }).then(() => true).catch(() => false);
    const yenOk = await tryClick(page.locator(".tip-preset", { hasText: "1,000" }).first());
    const afterYen = await field(page);
    const fieldOk = await tryClick(page.locator("input#tip-yen"));
    const inField = await page.evaluate(() => document.activeElement === document.querySelector("input#tip-yen"));
    /* 1,000 では5つ選べて、既定は粉雪。ふわふわハートに選び直す */
    const fxOk = await tryClick(page.locator(".tip-fx-tile[data-fx='heart']"));
    const fx = await page.evaluate((sel) => ({
      heart: document.querySelector(".tip-fx-tile[data-fx='heart']")?.getAttribute("aria-pressed"),
      gone: !document.querySelector(sel),
    }), PANEL);
    check(
      `${t} 着せ替え: 板を「とじる」で閉じると、額のボタン（1,000）・数の欄・演出の札（ふわふわハート）が押せる`,
      closedOk && fx.gone && !covered.length && yenOk && afterYen.pressed.some((p) => p.includes("1,000")) && fieldOk && inField && fxOk && fx.heart === "true",
      [
        closedOk && fx.gone ? "" : "板が閉じない",
        covered.length ? `かぶっている [${covered.join(", ")}]` : "",
        `額 ${yenOk ? afterYen.pressed.join("/") || "沈まない" : "押せない"}`,
        `欄 ${fieldOk && inField ? "入れた" : "入れない"}`,
        `演出 ${fxOk ? `ハート ${fx.heart}` : "押せない"}`,
      ]
        .filter(Boolean)
        .join("・"),
    );
  } finally {
    await ctx.close();
  }
}

/* ---------------------------------------------------------------- キーボードだけで・文字の板・動きを減らす */

/** キーボードだけで、金額 → メッセージ → 内容を確認する → 払う まで行けるか。困ったときを開いて閉じられるか */
async function keysOnly(browser, base, v) {
  const t = v.tag;
  const { ctx, page } = await room(browser, base, v, {});
  await page.goto("/tip");
  await page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
  await until(page, (x) => x.form);
  await page.evaluate(() => document.activeElement?.blur());
  const order = [];
  let ringless = [];
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press("Tab");
    const a = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || !e.closest(".tip-page")) return null;
      const ring = (x) => x && getComputedStyle(x).outlineStyle !== "none" && parseFloat(getComputedStyle(x).outlineWidth) > 0;
      return {
        k: e.matches("button.tip-helpgo") ? "help" : e.matches("input#tip-yen") ? "yen" : e.matches(".tip-preset") ? "preset" : e.matches("textarea.tip-msg") ? "msg" : e.matches("button.tip-go") ? "go" : e.tagName.toLowerCase(),
        ring: ring(e) || ring(e.closest(".tip-yen")),
        label: (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 10),
      };
    });
    if (!a) continue;
    order.push(a.k);
    if (!a.ring) ringless.push(a.label);
    if (a.k === "go") break;
  }
  const at = (k) => order.indexOf(k);
  check(
    `${t} キーボードだけ: 困ったとき → 金額 → 数のボタン → メッセージ → 内容を確認する の順に届く・どれも枠が見える`,
    at("help") >= 0 && at("help") < at("yen") && at("yen") < at("preset") && at("preset") < at("msg") && at("msg") < at("go") && !ringless.length,
    `${order.join(" → ")}${ringless.length ? `・枠が無い [${ringless.join(", ")}]` : ""}`,
  );
  await page.keyboard.press("Enter");
  const slip = await page.locator(".tip-slip").waitFor({ timeout: 5000 }).then(() => true).catch(() => false);
  let pay = false;
  for (let i = 0; i < 30 && slip; i++) {
    await page.keyboard.press("Tab");
    if (await page.evaluate(() => document.activeElement?.matches("button.tip-go"))) {
      pay = true;
      break;
    }
  }
  check(`${t} キーボードだけ: Enter で確認の紙へ・Tab で「払う」に届く`, slip && pay, `確認の紙 ${slip}・払う ${pay}`);
  await page.locator("button.tip-helpgo").focus();
  await page.keyboard.press("Enter");
  await page.locator("dialog.tip-help[open] .th-paper").waitFor({ timeout: 5000 }).catch(() => {});
  const inD = await page.evaluate(() => !!document.querySelector("dialog.tip-help")?.contains(document.activeElement));
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const out = await page.evaluate(() => ({ open: !!document.querySelector("dialog.tip-help")?.open, back: document.activeElement?.matches("button.tip-helpgo"), slip: !!document.querySelector(".tip-slip") }));
  check(`${t} キーボードだけ: 困ったときを Enter で開き Esc で閉じる・閉じたら元のボタンへ・紙はそのまま`, inD && !out.open && out.back && out.slip, JSON.stringify({ inD, ...out }));
  await ctx.close();
  await askByKeys(browser, base, v);
}

/**
 * Tab で足もとまで送っても、**聞く欄（`#help`）を焦点の後ろに差し込まない**（#1480）。
 * 前は Tab で画面が送られると目印が近づいて欄が出ていて、焦点より上に押しどころが入り、Tab の順から抜けていた
 * （`tools/sprites/reachkeys.mjs` の「じゅんばん」が読み込みの速さしだいで出たり出なかったりした元）。
 *
 * - 開いた時点で欄がもう出ている（面が短い）なら: Tab の順で、欄の押しどころが足もとより先に来る
 * - 出ていないなら: 入口（`.tip-ask-open`。焦点が来たときだけ見える）で止まり、足もとまで送っても欄は出ない。
 *   入口に戻って Enter を押すと、欄が出て中の欄に入る
 */
async function askByKeys(browser, base, v) {
  const t = v.tag;
  const { ctx, page } = await room(browser, base, v, {});
  await page.goto("/tip");
  await page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
  await until(page, (x) => x.form);
  await page.waitForTimeout(800);
  const pre = await page.evaluate(() => !!document.querySelector("#help"));
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.activeElement?.blur();
  });
  const kinds = [];
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press("Tab");
    const k = await page.evaluate(() => {
      const e = document.activeElement;
      if (!e || e === document.body) return "外";
      if (e.matches(".tip-ask-open")) return "入口";
      if (e.closest("#help")) return "欄";
      if (e.closest("footer")) return "足もと";
      return "";
    });
    if (k && kinds[kinds.length - 1] !== k) kinds.push(k);
    if (k === "足もと" || k === "外") break;
  }
  if (pre) {
    check(`${t} キーボードだけ: 開いたときから出ている聞く欄は、足もとより先に Tab で来る`, kinds.indexOf("欄") >= 0 && kinds.indexOf("欄") < kinds.indexOf("足もと"), kinds.join(" → "));
    await ctx.close();
    return;
  }
  /* 足もとまで送った。前の作りなら、ここで欄が焦点の後ろに出ていた */
  await page.waitForTimeout(1500);
  const behind = await page.evaluate(() => !!document.querySelector("#help"));
  await page.keyboard.press("Shift+Tab");
  const open = await page.evaluate(() => {
    const e = document.activeElement;
    const r = e?.getBoundingClientRect();
    return { on: !!e?.matches(".tip-ask-open"), h: r ? Math.round(r.height) : 0, op: e ? getComputedStyle(e).opacity : "" };
  });
  await page.keyboard.press("Enter");
  await page.locator("#help").waitFor({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const after = await page.evaluate(() => ({ help: !!document.querySelector("#help"), inside: !!document.querySelector("#help")?.contains(document.activeElement) }));
  check(
    `${t} キーボードだけ: 足もとまで Tab で送っても聞く欄を後ろに差し込まない・入口は焦点が来たら見えて ${TAP_MIN}px 以上・Enter で欄が出て中に入る`,
    kinds.indexOf("入口") >= 0 && kinds.indexOf("入口") < kinds.indexOf("足もと") && !behind && open.on && open.h >= TAP_MIN && open.op === "1" && after.help && after.inside,
    JSON.stringify({ kinds: kinds.join("→"), behind, ...open, ...after }),
  );
  await ctx.close();
}

/**
 * スマホの文字の板が出ても、金額と「内容を確認する」が隠れないか（**実機ではない**。Chromium で2通りに真似る）。
 *
 * - `android`: 画面ごと縮む（板の背 336px ぶん、画面の大きさを縮める）
 * - `iphone`: 見えている範囲（`visualViewport`）だけ縮む。`visualViewport` を偽物に差し替え、板が出たことにする
 *
 * どちらも、打っている欄が帯の上に見え、帯（金額の字と押しどころ）が板の上に収まっているかを数える。
 */
async function softKeys(browser, base) {
  await near(browser, base);
  const KB = 336;
  const fakeVV = () => {
    const fake = new EventTarget();
    let h = window.innerHeight;
    for (const [k, f] of [
      ["height", () => h],
      ["width", () => window.innerWidth],
      ["offsetTop", () => 0],
      ["offsetLeft", () => 0],
      ["pageTop", () => window.scrollY],
      ["pageLeft", () => 0],
      ["scale", () => 1],
    ])
      Object.defineProperty(fake, k, { get: f });
    Object.defineProperty(window, "visualViewport", { configurable: true, get: () => fake });
    window.__kb = (px) => {
      h = window.innerHeight - px;
      fake.dispatchEvent(new Event("resize"));
    };
  };
  for (const mode of ["android", "iphone"]) {
    for (const field of ["input#tip-yen", "textarea.tip-msg"]) {
      const { ctx, page } = await room(browser, base, VIEWS[0], mode === "iphone" ? { init: [fakeVV, null] } : {});
      await page.goto("/tip");
      await page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
      await until(page, (x) => x.form);
      await page.locator(".tip-preset", { hasText: "1,000" }).first().click();
      await page.locator(field).tap();
      if (mode === "android") await page.setViewportSize({ width: 390, height: 844 - KB });
      else await page.evaluate((px) => window.__kb(px), KB);
      await page.waitForTimeout(400);
      const m = await page.evaluate(
        ({ f, kb, mode }) => {
          const seen = mode === "android" ? window.innerHeight : window.innerHeight - kb;
          const bar = document.querySelector(".tip-bar").getBoundingClientRect();
          const go = document.querySelector("button.tip-go").getBoundingClientRect();
          const sum = document.querySelector(".tip-bar-sum");
          const el = document.querySelector(f).getBoundingClientRect();
          return {
            seen: Math.round(seen),
            barTop: Math.round(bar.top),
            barBottom: Math.round(bar.bottom),
            goIn: go.top >= 0 && go.bottom <= seen + 1,
            sum: sum?.textContent ?? "",
            fieldTop: Math.round(el.top),
            fieldBottom: Math.round(el.bottom),
            focused: document.activeElement === document.querySelector(f),
          };
        },
        { f: field, kb: KB, mode },
      );
      const fieldSeen = field.startsWith("input") ? m.fieldBottom <= m.barTop + 1 : Math.min(m.fieldBottom, m.fieldTop + 60) <= m.barTop + 1;
      if (!DRILL_MODE) {
        if (mode === "iphone")
          await page.evaluate((kb) => {
            const d = document.createElement("div");
            d.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${kb}px;background:#c9ccd3;z-index:99;display:grid;place-items:center;font:700 16px sans-serif;color:#555`;
            d.textContent = "（文字の板）";
            document.body.appendChild(d);
          }, KB);
        await page.screenshot({ path: join(OUT, `kb-${mode}-${field.startsWith("input") ? "yen" : "msg"}.png`) });
      }
      check(
        `${mode}（真似）${field.startsWith("input") ? "金額" : "メッセージ"}の欄で板が出ても: 欄は帯の上・帯と「内容を確認する」は板の上・帯に金額`,
        m.focused && fieldSeen && m.barBottom <= m.seen + 1 && m.goIn && m.sum.includes("1,000ちゅ～る"),
        JSON.stringify(m),
      );
      await ctx.close();
    }
  }
}

/**
 * **金額を選ぶ画面に、メッセージの欄が見えているか**と、小さい画面で文字の板が欄を隠さないか（決定の記録 0162）。
 *
 * - アプリの中のブラウザの大きさ（390×664）で、金額の欄を画面の上に置いたとき、メッセージの欄の頭 40px が帯より上に見える
 * - 小さい画面（375×553）で板（380px）が出ても、打っている欄の頭 100px が見え、いちばん手前に在る（帯が重ならない）
 * - 板を閉じても見えている範囲の数が戻らない端末で、帯が画面の途中に浮いたままにならない
 */
async function near(browser, base) {
  const init = [
    () => {
      const fake = new EventTarget();
      let kb = 0;
      for (const [k, f] of [["height", () => innerHeight - kb], ["width", () => innerWidth], ["offsetTop", () => 0], ["offsetLeft", () => 0], ["pageTop", () => scrollY], ["pageLeft", () => 0], ["scale", () => 1]])
        Object.defineProperty(fake, k, { get: f });
      Object.defineProperty(window, "visualViewport", { configurable: true, get: () => fake });
      window.__kb = (px) => {
        kb = px;
        fake.dispatchEvent(new Event("resize"));
      };
    },
    null,
  ];
  const phone = (width, height) => ({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const open = async (w, h) => {
    const r = await room(browser, base, phone(w, h), { init });
    await r.page.goto("/tip");
    await r.page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
    await until(r.page, (x) => x.form);
    return r;
  };
  {
    const { ctx, page } = await open(390, 664);
    await page.evaluate(() => scrollBy(0, document.querySelector(".tip-yen").getBoundingClientRect().top - 60));
    await page.waitForTimeout(300);
    const m = await page.evaluate(() => ({
      msgTop: Math.round(document.querySelector("textarea.tip-msg").getBoundingClientRect().top),
      barTop: Math.round(document.querySelector(".tip-bar").getBoundingClientRect().top),
    }));
    if (!DRILL_MODE) await page.screenshot({ path: join(OUT, "near-yen.png") });
    check("金額を選ぶ画面（390×664）に、メッセージの欄の頭が見えている", m.msgTop + 40 <= m.barTop, JSON.stringify(m));
    await ctx.close();
  }
  {
    const KB = 380;
    const { ctx, page } = await open(375, 553);
    await page.locator("textarea.tip-msg").tap();
    await page.evaluate((px) => window.__kb(px), KB);
    await page.waitForTimeout(400);
    const m = await page.evaluate((kb) => {
      const r = document.querySelector("textarea.tip-msg").getBoundingClientRect();
      const at = (y) => document.elementFromPoint(r.left + r.width / 2, y)?.matches("textarea.tip-msg") ?? false;
      return { seen: innerHeight - kb, top: Math.round(r.top), front: at(r.top + 8) && at(r.top + 100), size: parseFloat(getComputedStyle(document.querySelector("textarea.tip-msg")).fontSize) };
    }, KB);
    check("小さい画面（375×553）で板が出ても、打っている欄の頭 100px が見える・字は 16px 以上", m.top >= 0 && m.top + 100 <= m.seen && m.front && m.size >= 16, JSON.stringify(m));
    await page.evaluate(() => document.activeElement.blur());
    await page.waitForTimeout(700);
    const gap = await page.evaluate(() => document.querySelector(".tip-form").style.getPropertyValue("--tip-kb"));
    check("板を閉じても数が戻らない端末で、帯が画面の途中に浮かない", gap === "0px", gap);
    await ctx.close();
  }
}

/**
 * 動きを減らす設定で、何も動かないか（`document.getAnimations()` の動いている数が0）。止まった絵が最後の場面か。
 * **対照**: 同じ筋書きを設定なしで回すと、動いているものが1つ以上数えられる（数える道具が動きを見られている）。
 */
async function stillness(browser, base, v) {
  const t = v.tag;
  /* 数えるのは面の中だけ（島の看板の動きは、この面の決めの外） */
  const running = (page) =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.playState === "running" && a.effect?.target?.closest?.(".tip-page"))
        .map((a) => a.animationName || a.transitionProperty || "?"),
    );
  for (const motion of ["reduce", "no-preference"]) {
    const rows = [];
    for (const [view, ans] of [
      ["checking", () => null],
      ["processing", () => ({ state: "processing", yen: 1000 })],
      ["recorded", () => ({ state: "recorded", yen: 1000 })],
    ]) {
      const { ctx, page } = await room(browser, base, v, { motion, status: ans });
      await page.goto(`/tip?session=cs_test_still_${view}`);
      await until(page, (x) => x.view === view);
      await page.waitForTimeout(60);
      const r = await running(page);
      const end =
        view === "recorded"
          ? await page.evaluate(() => {
              const op = (q) => Number(getComputedStyle(document.querySelector(q)).opacity);
              return (
                op(".tt-done-bird") === 1 && op(".tt-done-parcel") === 1 && op(".tt-cheer") === 1 &&
                op(".tt-deliver") === 0 && op(".tt-fly-in") === 0 && op(".tt-hug") === 0 && op(".tt-sit-out") === 0
              );
            })
          : true;
      rows.push({ view, r, end });
      await ctx.close();
    }
    {
      const { ctx, page } = await room(browser, base, v, { motion });
      await page.goto("/tip");
      await page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
      await until(page, (x) => x.form);
      await page.waitForTimeout(900);
      await page.locator(".tip-preset", { hasText: "500" }).first().click();
      await page.locator("textarea.tip-msg").click();
      await page.waitForTimeout(40);
      rows.push({ view: "form", r: await running(page), end: true });
      await ctx.close();
    }
    const moving = rows.filter((x) => x.r.length);
    if (motion === "reduce") {
      check(
        `${t} 動きを減らす設定: 確認しています・お届けしています・届きました・金額を選ぶ で、動いているもの 0・届きましたは最後の場面`,
        !moving.length && rows.every((x) => x.end),
        rows.map((x) => `${x.view} ${x.r.length}${x.end ? "" : "（最後の場面でない）"}`).join("・"),
      );
    } else {
      check(
        `${t} 対照（設定なし）: 同じ筋書きで、動いているものを数えられる`,
        moving.length >= 3,
        rows.map((x) => `${x.view} ${x.r.length}`).join("・"),
      );
    }
  }
}

/**
 * 全画面の確かめの**対照**（`docs/island-standards.md` §15）。金額の紙に、外れたものを1つずつ仕込んで、
 * 5つの数えかたがそれぞれ名前で挙げるか、**挙げてはいけないもの**（60px のボタン・離れた字）を挙げないかを見る。
 * 1つでも外れたら、本物の段の数を1つも出さずに 2 で落ちる（数える道具が当たっていない日の 0 を読ませない）
 */
async function selfCheck(browser, base) {
  const { ctx, page } = await room(browser, base, SWEEP[0] ?? VIEWS[0], {});
  try {
    await page.goto("/tip");
    await page.evaluate((k) => sessionStorage.removeItem(k), DRAFT);
    await until(page, (x) => x.form);
    await page.waitForTimeout(400);
    newErrors(page);
    await page.evaluate(() => {
      const root = document.querySelector(".tip-page");
      const box = document.createElement("div");
      box.innerHTML =
        '<div class="probe-clip" style="width:60px;overflow:hidden;white-space:nowrap"><span>きれるきれるきれるきれる</span></div>' +
        '<button class="probe-small" style="all:unset;display:block;width:40px;height:40px">小</button>' +
        '<button class="probe-big" style="all:unset;display:block;width:60px;height:60px;margin-top:20px">大</button>' +
        '<div style="position:relative;height:60px"><span class="probe-over" style="position:absolute;left:0;top:0">かさなる字</span>' +
        '<span class="probe-over" style="position:absolute;left:6px;top:3px">かさなる字</span>' +
        '<span class="probe-apart" style="position:absolute;left:0;top:30px">はなれた字</span>' +
        '<span class="probe-apart" style="position:absolute;left:160px;top:30px">はなれた字</span></div>';
      root.appendChild(box);
      const wide = document.createElement("div");
      wide.className = "probe-wide";
      wide.style.cssText = "width:3000px;height:2px";
      root.appendChild(wide);
      setTimeout(() => {
        throw new Error("tip-screens-probe");
      }, 0);
    });
    await page.waitForTimeout(300);
    const s = await inspect(page);
    const h = await hits(page);
    const e = newErrors(page);
    const has = (list, k) => list.some((x) => x.includes(k));
    const legs = [
      ["横あふれ: 3000px の箱を挙げる", s.wide && has(s.wideBy, "probe-wide")],
      ["字の切れ: 60px の箱に隠れた字を挙げる", has(s.clipped, "probe-clip")],
      [`押しどころ: 40px を ${TAP_MIN}px 未満に挙げる`, has(h.small, "probe-small")],
      ["押しどころ: 60px は挙げない", !has(h.small, "probe-big") && !has(h.blind, "probe-big")],
      ["重なり: 6px ずれて重なった字を挙げる", has(s.overlap, "probe-over")],
      ["重なり: 離れた字は挙げない", !has(s.overlap, "probe-apart")],
      ["JS の例外: 投げた1つを数える", has(e, "tip-screens-probe")],
    ];
    for (const [n, ok] of legs) check(`対照 ${n}`, ok);
    return legs.every(([, ok]) => ok);
  } finally {
    await ctx.close();
  }
}

async function main() {
  const exe = chromePath();
  if (!exe) {
    console.log("ブラウザが無い（tools/sprites/chrome.mjs）");
    return 2;
  }
  /* 結べなかった理由ごとの紙（ブラウザでは作れない）を、tipdesk_selftest に描いてもらう */
  const ssrDir = join(OUT, "ssr");
  spawnSync(process.execPath, [join(HERE, "../../site/selftest/tipdesk_selftest.mjs")], {
    env: { ...process.env, TIPDESK_DUMP: ssrDir },
    encoding: "utf8",
  });
  const srv = await serve(DIST, ssrDir);
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const heights = {};
  try {
    for (const v of runs("back") ? VIEWS : []) {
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
    for (const dev of runs("amount") ? AMOUNT_DEVICES : []) {
      console.log(`\n# 数の欄 ${dev.tag}`);
      table.push([dev.tag, await amount(browser, srv.base, dev)]);
    }
    if (table.length) console.log("\n| 端末 | 始め | 打つ | 消す | ボタン | 全角 | カンマ |\n| --- | --- | --- | --- | --- | --- | --- |");
    for (const [tag, rs] of table) {
      for (const from of [100, 500, 1000]) {
        const mine = rs.filter((r) => r.from === from).map((r) => (r.ok ? "○" : "×"));
        console.log(`| ${tag} | ${from.toLocaleString("ja-JP")} | ${mine.join(" | ")} |`);
      }
    }
    /* 面の段ごと・キーボードだけ・文字の板・動きを減らす設定（#1478・#1480） */
    if (runs("states") || runs("wear")) {
      console.log("\n# 全画面の確かめの対照");
      if (!(await selfCheck(browser, srv.base))) {
        console.log("対照が外れた（数える道具が当たっていない）。段の数は出さない");
        return 2;
      }
    }
    for (const v of runs("states") ? SWEEP : []) {
      console.log(`\n# 段ごと ${v.tag}px`);
      await states(browser, srv.base, v);
    }
    for (const v of runs("wear") ? SWEEP : []) {
      console.log(`\n# 着せ替えの札 ${v.tag}px`);
      await wear(browser, srv.base, v);
    }
    if (runs("keys")) {
      console.log("\n# キーボードだけ");
      for (const v of VIEWS) await keysOnly(browser, srv.base, v);
    }
    if (runs("soft")) {
      console.log("\n# 文字の板（真似。実機ではない）");
      await softKeys(browser, srv.base);
    }
    if (runs("still")) {
      console.log("\n# 動きを減らす設定");
      for (const v of VIEWS) await stillness(browser, srv.base, v);
    }
    if (runs("states") || runs("wear")) await sheets(browser);
  } finally {
    await browser.close();
    srv.close();
  }
  const bad = rows.filter((r) => !r.ok).length;
  console.log(`\n通った ${rows.length - bad} / 落ちた ${bad}（絵: ${OUT}）`);
  writeMatrix(bad);
  return bad ? 1 : 0;
}

/**
 * 幅ごとの一覧の絵（`sheet-<幅>.jpg`。段の絵を縮めて並べる。PR で一目で見る用）。段の絵（`state-*.png`）は撮ったまま残す
 */
async function sheets(browser) {
  if (DRILL_MODE) return;
  const srv = await serve(OUT);
  try {
    for (const v of SWEEP) {
      const names = [...new Set(MATRIX.filter((r) => r.w === v.tag && r.state !== "help").map((r) => r.state))];
      if (!names.length) continue;
      const thumb = v.viewport.width <= 430 ? 200 : 300;
      const figs = names.map((n) => `<figure><figcaption>${n}</figcaption><img src="/state-${n}-${v.tag}.png"></figure>`).join("");
      writeFileSync(
        join(OUT, `sheet-${v.tag}.html`),
        `<!doctype html><meta charset="utf-8"><style>body{margin:12px;background:#ddd;font:13px sans-serif}` +
          `.g{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-start}figure{margin:0;width:${thumb}px;background:#fff;padding:4px}` +
          `img{width:100%;display:block}figcaption{padding:2px 0 4px}</style><h1>${v.tag}px</h1><div class="g">${figs}</div>`,
      );
      const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
      const p = await ctx.newPage();
      await p.goto(`${srv.base}/sheet-${v.tag}.html`, { waitUntil: "load" });
      await p.screenshot({ path: join(OUT, `sheet-${v.tag}.jpg`), fullPage: true, type: "jpeg", quality: 72 });
      await ctx.close();
    }
  } finally {
    srv.close();
  }
}

/**
 * 段 × 幅の表（`summary.md`・`screens.json`・job summary）。セルは「○」か、0 でない数だけ
 * （横=横あふれ・切=字の切れ・小=48px 未満・重=重なり・例=JS の例外）。下に、外れたものの名前を幅ごとに
 */
function writeMatrix(bad) {
  if (!MATRIX.length) return;
  const widths = [...new Set(MATRIX.map((r) => r.w))];
  const names = [...new Set(MATRIX.map((r) => r.state))];
  const KEYS = [["wide", "横"], ["clip", "切"], ["small", "小"], ["overlap", "重"], ["errors", "例"]];
  const cell = (r) => (r ? KEYS.filter(([k]) => r[k]).map(([k, l]) => `${l}${r[k]}`).join("・") || "○" : "—");
  const sum = (rs, k) => rs.reduce((a, r) => a + r[k], 0);
  const L = [];
  /* 着せ替えの札（`wear-*`）は段と分けて数える（段の数を前と同じに読めるように） */
  const wears = names.filter((n) => n.startsWith("wear-")).length;
  const states = names.filter((n) => n !== "help" && !n.startsWith("wear-")).length;
  const what = [states ? `段 ${states}` : "", names.includes("help") ? "困ったときはこちら" : "", wears ? `着せ替えの札 ${wears}` : ""].filter(Boolean).join("＋");
  L.push(`## 応援所の全画面の確かめ — ${what} × 幅 ${widths.length}（${widths.join("・")}px）`);
  L.push("");
  L.push(
    `見た面 ${MATRIX.length}・押しどころ ${sum(MATRIX, "taps")}（測れず ${sum(MATRIX, "blind")}）。` +
      `横あふれ ${sum(MATRIX, "wide")}面・字の切れ ${sum(MATRIX, "clip")}・${TAP_MIN}px 未満 ${sum(MATRIX, "small")}・重なり ${sum(MATRIX, "overlap")}・JS の例外 ${sum(MATRIX, "errors")}。` +
      `道具の確かめ全体: 通った ${rows.length - bad} / 落ちた ${bad}`,
  );
  L.push("", "横=横あふれ・切=字の切れ・小=48px 未満の押しどころ・重=重なり・例=JS の例外", "");
  L.push(`| 段 | ${widths.join(" | ")} |`, `| --- | ${widths.map(() => "---").join(" | ")} |`);
  for (const n of names) L.push(`| ${n} | ${widths.map((w) => cell(MATRIX.find((r) => r.w === w && r.state === n))).join(" | ")} |`);
  L.push(
    `| **計** | ${widths
      .map((w) => {
        const rs = MATRIX.filter((r) => r.w === w);
        return KEYS.map(([k, l]) => `${l}${sum(rs, k)}`).join("・");
      })
      .join(" | ")} |`,
  );
  const off = MATRIX.filter((r) => KEYS.some(([k]) => r[k]) || r.blind);
  if (off.length) {
    L.push("", "<details><summary>外れたもの・測れなかったもの</summary>", "");
    for (const r of off) {
      const d = r.detail;
      const parts = [
        d.wideBy.length && r.wide ? `横 [${d.wideBy.join(", ")}]` : "",
        d.clipped.length ? `切 [${d.clipped.join(", ")}]` : "",
        d.small.length ? `小 [${d.small.join(", ")}]` : "",
        d.overlap.length ? `重 [${d.overlap.join(", ")}]` : "",
        d.errors.length ? `例 [${d.errors.join(" / ")}]` : "",
        d.blind.length ? `測れず [${d.blind.join(", ")}]` : "",
      ].filter(Boolean);
      L.push(`- ${r.w} ${r.state}: ${parts.join("・")}`);
    }
    L.push("", "</details>");
  }
  const md = L.join("\n") + "\n";
  writeFileSync(join(OUT, "summary.md"), md);
  writeFileSync(join(OUT, "screens.json"), JSON.stringify(MATRIX, null, 1) + "\n");
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md);
  console.log(`\n${md}`);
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
