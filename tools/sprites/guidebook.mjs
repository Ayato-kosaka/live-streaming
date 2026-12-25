/**
 * **ガイドブック型の街の面（`components/guidebook/`）を、書き出したもので確かめる。**（#1228）
 *
 *   tools/build.sh 3130
 *   python3 -m http.server 4130 --directory site/.next-3130 &
 *   DIST=site/.next-3130 SPORT=4130 node tools/sprites/guidebook.mjs                 # ソフィア
 *   DIST=… SPORT=… PAGE=/travel/north-macedonia/skopje node tools/sprites/guidebook.mjs
 *   …  BASE_PORT=4131 BASE_PAGE=/bulgaria node tools/sprites/guidebook.mjs       # 字の量を前の面と比べる
 *   …  BREAK=pins node tools/sprites/guidebook.mjs     # 対照: エリアの札をずらす前の位置へ戻す（ずらした札のある街で落ちる。ソフィアは名前を絵に焼いたので動かない＝落ちない）
 *   …  BREAK=arrow node tools/sprites/guidebook.mjs    # 対照: 地図の外の矢印を絵の外へ出す（はみ出して落ちる。地図の外のある街で）
 *   …  BREAK=mixed node tools/sprites/guidebook.mjs    # 対照: やりたいことを前の形（1枚目だけ大きく・残りは2列）に戻す（同じ大きさでない・縦1列でないで落ちる）
 *   …  BREAK=chips node tools/sprites/guidebook.mjs    # 対照: 札に豚の印・「イラスト」の札・「必見」を1つずつ差し込む（札の印で落ちる）
 *   …  BREAK=mymap node tools/sprites/guidebook.mjs    # 対照: 見たいもののマイマップを節の終わりへ動かす（札より上にないで落ちる）
 *   …  BREAK=bignum node tools/sprites/guidebook.mjs   # 対照: どんな街に大きな数の札を1枚差し込む（大きな数の札があるで落ちる）
 *   …  BREAK=qa node tools/sprites/guidebook.mjs       # 対照: どんな街に「お金は？」「言葉は？」を足して4組にする（問いの数と、基本情報と同じ話で落ちる）
 *   …  BREAK=title node tools/sprites/guidebook.mjs    # 対照: 題と h1 を前の「〈街〉観光でやりたいこと8選」に戻す（題と表紙の字で落ちる）
 *   …  BREAK=share node tools/sprites/guidebook.mjs    # 対照: og:image を題を焼いた絵に、記事の絵を表紙の1枚に戻す（共有の絵で落ちる）
 *   …  BREAK=writer node tools/sprites/guidebook.mjs   # 対照: 書き手の枠を抜く（書き手で落ちる）
 *   …  BREAK=sum node tools/sprites/guidebook.mjs      # 対照: 要約の4枚を、もう片方の置き場へ動かす（頭の要約で落ちる）
 *   …  BREAK=sumline node tools/sprites/guidebook.mjs  # 対照: 要約の値を長い字に、ひとことの最後の行を1字に、表の1行目を長い字にする（札の折り返しと、狭い幅の横あふれで落ちる）
 *
 * 終了コード 0＝通った / 1＝見つかった / 2＝数えるものが無い（面が開けない・窓が1つも無い）。
 *
 * ## 見るもの
 *
 * | | |
 * | --- | --- |
 * | 節の並び | #1228 の表の順（表紙 → 目次 → どんな街 → やりたいこと → 見たい → 食べたい → 買いたい → 基本情報 → この街の動画）。「何日いる？」の窓のある街は、目次の次に頭の要約 |
 * | 横あふれ | 390 と 1440 で 0。**窓を開いた状態でも** |
 * | 窓の中身が HTML に在る | 書き出した HTML（JS を動かす前）に、窓の数だけ `<dialog>` があり、題の字が入っている |
 * | ハッシュで直に開く | `#do-<id>` で着くと、その窓が開いていて、フォーカスが窓の中 |
 * | Esc・閉じる・背景・戻る | どれでも閉じて、URL からハッシュが消える |
 * | 元の位置に戻る | 札から開いて閉じると、開く前の高さ（±4px）と、押した札にフォーカス |
 * | 窓から窓へ | 窓の中の札で別の窓に入れ替わり、戻る1回で面に戻る |
 * | 字の量 | 最初に開いた状態（窓と畳みは閉じたまま）で `main` に見えている字の数。前の面と比べる |
 * | 節の名前と絵 | 「見たいもの」「食べたいもの」「買いたいもの」。やりたいこと＝チェック（`checklist`）・見たいもの＝カメラ（`camera`）（あやと 2026-11-16） |
 * | やりたいこと | 390 と 1440 で、**どの札も同じ大きさ・4:3・縦1列**（あやと 2026-11-16「すべてのカードを同じサイズ・比率に統一し、縦1列に並べたい」）・札の字が70字まで・絵が描けている（絵の無い札は色の地） |
 * | 札の印 | 面に見えている札（やりたいこと・見たい・食べたい・買いたい）の印が**その国ならでは・値段・季節（と「行った」）だけ**。豚・酒の印は窓の中だけ（一覧の凡例も無い）。「イラスト」「必見」の札が無い。札の読み上げの名前に「豚肉あり」「アルコールあり」が無い（あやと 2026-11-16・`docs/island-misses.md` #328） |
 * | 題と表紙の字 | `<title>` と h1 が「〈街〉観光ガイド」で始まり、「やりたいこと◯選」が無い（あやと 2026-11-18 #1228「この面は『やりたいこと8選』の面ではない」）。題を焼いた表紙（`is-titled`）は、絵の上に字を重ねない（暗幕の字が無い） |
 * | 頭の要約 | 要約の4枚が面に1組だけ。**「何日いる？」の窓（`#guide-days`）のある街は目次のすぐ下に**、行き方・何日いる？・お金・治安の順で、押した先が面に在り、390px で上の端が面の上から `SUM_TOP` px 以内。季節の窓を開く札が実用ガイドに在る。**窓の無い街は基本情報の頭に**（`docs/adr/0129`）。お金の見出し（`#budget` の h3）の下に、表か話か記事が在る |
 * | 札の折り返し | **360 と 390 で**、要約の値が1行・ひとこと（要約と実用ガイドの札）の最後の行が3字以上。止めるのは「何日いる？」の窓のある街だけで、窓の無い街は数を出すだけ。横あふれと、お金の表のはみ出しは、どの街も止める |
 * | 書き手 | 記事の面と同じ書き手の枠（`Writer`）が在り、署名が「あやと島案内鳥」。行った街（表紙に「あやとが◯日いた」）は「あやとが◯に行った」の行も（検索の上位の 71% が書き手を見せている。`docs/seo.md` 7章） |
 * | 共有の絵 | 描いた表紙のある街で、og:image が**字の無い**表紙を切った 1200x630（`-cover-1200x630.jpg`）。記事の構造化データの絵が**字の無い** 16:9・4:3・1:1 の3枚で、どれも横 1200px 以上（配ったファイルの寸法を読む）。題を焼いた絵は面の表紙に残す（Google は og:image と構造化データの絵に字の多い絵を避けるよう言っている。`docs/island-misses.md` #332 の決めごと3） |
 * | どんな街 | 問いと答え（「歴史は？」）が**2〜3組**・問いが「？」で終わる・答えに出どころの行。**大きな数の札（前の `gb-about-num`）と「よく言われること」が無い**。お金・言葉の問いが無い（基本情報と同じ話。あやと 2026-11-18） |
 * | エリアの札 | 描いたエリア地図の上の名前の札が、**390 と 1440 で互いに重ならず、絵の外にはみ出さない**（ソフィアの「中心・セルディカ」と「ネフスキー大聖堂まわり」が 390px で重なった。2026-11-15） |
 * | 名前を焼いた地図 | ソフィア（#1262）は札が絵の一部。面の札（`.gb-amap-pin.is-baked`）は透明の押しどころで、上と同じ重なり・はみ出し・当たり 44px・押した先を見る |
 * | どんな街の地図 | 地区の札・地図の外の矢印が、390 と 1440 で**どの2つも重ならず**、絵の外にはみ出さない。当たり 44px 以上（`hitbox.mjs`）。押すと窓が開く（窓の無い矢印は Google マップ）。**写真のピン・番号の一覧が無い**（概要だけ。詳しい場所はマイマップ）。地区のひとことが地区の数だけ在り、行き先の窓が在る。「詳しい場所は」の案内の先（`#see-mymap`）が在る |
 * | 見たいもののマイマップ | マイマップのある街で、`#see-mymap` が見たいものの最初の札より上 |
 * | 写真 | 書き出した HTML に Wikimedia から直に読む絵が0本 |
 *
 * 撮った絵は `OUT`（既定 `/tmp/guidebook-shots`）に節ごとに置く（390px・dpr 2）。
 *
 * ## 借りた写真は、本物を返す
 *
 * この箱のブラウザからは `upload.wikimedia.org` に届かない（`CLAUDE.md`）。撮った絵が空の枠だらけだと、
 * 見ても何も分からない。**curl では届く**ので、1枚ずつ落として置き場（`WM_CACHE`）に溜め、同じ道で返す。
 * 落とせなかった絵の数は終わりに出す。
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { chromium } from "playwright-core";

import { fmtHit, measure } from "./hitbox.mjs";

const SPORT = process.env.SPORT || "4130";
const PAGE = process.env.PAGE || "/travel/bulgaria/sofia";
const OUT = process.env.OUT || "/tmp/guidebook-shots";
const WM = process.env.WM_CACHE || "/tmp/guidebook-wm";
const EXE = process.env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
const ORDER = ["cover", "toc", "about", "todo", "see", "eat", "buy", "basics", "videos"];
/** 頭の要約の押した先。どの街も同じ（`python/guidebook_bake.py` の `HEAD_SUM`） */
const SUM_TO = ["#guide-airport", "#guide-days", "#budget", "#guide-safety"];
/** 390px で、頭の要約の上の端が面の上から何 px 以内か（`docs/adr/0129`。題と目次の下で、2画面目に答えが見える線） */
const SUM_TOP = 1100;
const url = (port, path, hash = "") => `http://127.0.0.1:${port}${path}.html${hash}`;

mkdirSync(OUT, { recursive: true });
mkdirSync(WM, { recursive: true });

const bad = [];
const notes = [];
const fail = (what) => bad.push(what);
let wmHit = 0;
let wmMiss = 0;

/** 借りた写真を curl で落として返す（同じ道は1回だけ落とす） */
async function wikimedia(route) {
  const u = route.request().url();
  const f = join(WM, createHash("sha1").update(u).digest("hex"));
  /* **続けて落とすと 429（混んでいる）が HTML で返る。** それを絵として溜めると、撮った絵に壊れた枠が出て
     「写真が壊れている」と読み違える（本番では読む人ごとに別の口から取るので起きない）。
     `-f` で失敗にして、間を空けて取り直す。溜めた中身が絵でなければ捨てる */
  const isPic = () => {
    if (!existsSync(f) || statSync(f).size === 0) return false;
    const head = readFileSync(f).subarray(0, 16).toString("latin1");
    return !/^\s*</.test(head);
  };
  for (let i = 0; i < 5 && !isPic(); i++) {
    try {
      execFileSync("curl", ["-sS", "-f", "-L", "-m", "30", "-A", "ayatojima-guidebook-check/1.0", "-o", f, u], { stdio: "ignore" });
    } catch {
      execFileSync("sleep", [String(2 + i * 3)]);
    }
  }
  if (isPic()) {
    wmHit++;
    const ext = u.split("?")[0].split(".").pop().toLowerCase();
    const type = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
    return route.fulfill({ status: 200, contentType: type, body: readFileSync(f) });
  }
  wmMiss++;
  return route.abort();
}

async function ctxOf(b, width) {
  const ctx = await b.newContext({
    viewport: { width, height: width < 720 ? 844 : 900 },
    deviceScaleFactor: 2,
    isMobile: width < 720,
    hasTouch: width < 720,
  });
  await ctx.route(/^https:\/\/(upload\.wikimedia\.org|i\.ytimg\.com)\//, wikimedia);
  /* 島の外へは出さない。**地図の埋め込み（Google）も止める**——半分だけ読めた埋め込みが投げる例外
     （`_startApp is not defined`）が、面の JS の例外に混ざる。地図はこの道具の見る物ではない */
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1|upload\.wikimedia\.org|i\.ytimg\.com)/, (r) => r.abort());
  return ctx;
}

/**
 * エリア地図の札の重なり。札の箱（`getBoundingClientRect`）を2つずつ比べ、1px でも重なれば落とす。
 * 絵（`.gb-amap-art`）は `overflow: hidden` なので、はみ出した札は切れて読めない——それも落とす。
 * 絵が無い面（色の札の地図）は数えるものが無いので、数だけ出す
 */
async function pinCheck(p, width) {
  /* 対照: `BREAK=pins` で、札を manifest の元の位置（ずらす前）へ戻す。重なる絵なら、ここで落ちること */
  if (process.env.BREAK === "pins")
    await p.evaluate(() =>
      document.querySelectorAll(".gb-amap-pin").forEach((e) => {
        e.style.left = `${Number(e.dataset.x) * 100}%`;
        e.style.top = `${Number(e.dataset.y) * 100}%`;
      }),
    );
  const r = await p.evaluate(() => {
    const art = document.querySelector(".gb-amap-art");
    const pins = [...document.querySelectorAll(".gb-amap-pin")].map((e) => ({ t: e.textContent.trim(), r: e.getBoundingClientRect() }));
    const a = art?.getBoundingClientRect();
    const over = [];
    for (let i = 0; i < pins.length; i++)
      for (let j = i + 1; j < pins.length; j++) {
        const x = pins[i].r;
        const y = pins[j].r;
        if (x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom) over.push(`${pins[i].t} と ${pins[j].t}`);
      }
    const out = a ? pins.filter((q) => q.r.left < a.left - 0.5 || q.r.right > a.right + 0.5 || q.r.top < a.top - 0.5 || q.r.bottom > a.bottom + 0.5).map((q) => q.t) : [];
    return { n: pins.length, over, out };
  });
  if (!r.n) {
    notes.push(`${width}px: エリア地図の絵が無い（札の重なりは見ていない）`);
    return;
  }
  notes.push(`${width}px: エリアの札 ${r.n}枚`);
  if (r.over.length) fail(`${width}px でエリアの札が重なる: ${r.over.join("／")}`);
  if (r.out.length) fail(`${width}px でエリアの札が絵の外にはみ出す: ${r.out.join("／")}`);
}

/**
 * **どんな街の地図**（`components/guidebook/SpotMap.tsx`。#1228）。概要だけ——地区の札と地図の外の矢印。
 *
 * - 札と矢印が重ならない（札どうしは `pinCheck` が見る）・矢印が絵の外にはみ出さない（絵は `overflow: hidden`）
 * - **写真のピンと番号の一覧が無い**（あやと 2026-11-16「見どころマップがダサい。マイマップと用途が違う」。
 *   前の形に戻ったら、ここで落ちる）
 * - 地区のひとことが地区（エリアの窓）の数だけ在る
 *
 * 対照: `BREAK=arrow` で、矢印を絵の外（右へ絵の幅ぶん）へ出す。地図の外のある街なら、ここで落ちること
 */
async function mapCheck(p, width) {
  if (process.env.BREAK === "arrow")
    await p.evaluate(() => document.querySelectorAll(".gb-amap-out").forEach((e) => (e.style.left = "110%")));
  const r = await p.evaluate(() => {
    const art = document.querySelector(".gb-amap-art")?.getBoundingClientRect();
    const box = (sel, kind) => [...document.querySelectorAll(sel)].map((e) => ({ t: e.textContent.trim(), kind, b: e.getBoundingClientRect() }));
    const tags = box(".gb-amap-pin", "札");
    const arrows = box(".gb-amap-out", "矢印");
    const over = [];
    for (const a of arrows) {
      for (const q of [...tags, ...arrows])
        if (q !== a && a.b.left < q.b.right && q.b.left < a.b.right && a.b.top < q.b.bottom && q.b.top < a.b.bottom) over.push(`矢印「${a.t}」と${q.kind}「${q.t}」`);
    }
    const out = art
      ? arrows.filter((q) => q.b.left < art.left - 0.5 || q.b.right > art.right + 0.5 || q.b.top < art.top - 0.5 || q.b.bottom > art.bottom + 0.5).map((q) => q.t)
      : [];
    return {
      art: !!art,
      tags: tags.length,
      arrows: arrows.length,
      over: [...new Set(over)],
      out,
      /* 前の形の名残り（写真のピン・引き出し線・番号の一覧） */
      old: document.querySelectorAll(".gb-amap-spot, .gb-amap-lines, .gb-amap-n, .gb-maplg").length,
      lg: document.querySelectorAll(".gb-amap-lg a").length,
      areas: document.querySelectorAll("dialog.gb-dlg[id^='area-']").length,
    };
  });
  if (r.old) fail(`${width}px でどんな街の地図に、写真のピン・番号の一覧が ${r.old} 個ある（概要だけにする。詳しい場所はマイマップ）`);
  if (!r.art) return notes.push(`${width}px: どんな街の地図の絵が無い（色の札の地図。重なりは見ていない）`);
  notes.push(`${width}px: 地区の札 ${r.tags}・地図の外の矢印 ${r.arrows}・地区のひとこと ${r.lg}`);
  if (r.over.length) fail(`${width}px でどんな街の地図の重なり: ${r.over.slice(0, 6).join("／")}`);
  if (r.out.length) fail(`${width}px で矢印が絵の外にはみ出す: ${r.out.join("／")}`);
  if (r.lg !== r.areas) fail(`${width}px で地区のひとこと（${r.lg}）が地区の数（${r.areas}）と合わない`);
}

/** 札と矢印の当たり（44px 以上）と、押した先。ひとことと「詳しい場所は」の行き先。390px で1回だけ */
async function mapPress(p) {
  const { rows, skipped } = await measure(p, { sel: ".gb-amap-pin, .gb-amap-out", min: 44 });
  const small = rows.filter((x) => x.small).map((x) => `${x.t || x.href}（${fmtHit(x)}）`);
  if (skipped.length) fail(`地図の札の真ん中が押せない: ${skipped.map((x) => `${x.t}（${x.why}）`).join("／")}`);
  if (small.length) fail(`当たりが 44px に届かない地図の札: ${small.join("／")}`);
  if (rows.length) notes.push(`地図の札の当たり: いちばん小さい ${Math.min(...rows.map((x) => Math.min(...x.hit)))}px（${rows.length}枚）`);
  /* 押す。窓が開いて、その窓の id が押した札の行き先と同じ */
  const hrefs = await p.$$eval(".gb-amap-pin, .gb-amap-out", (es) => es.map((e) => ({ href: e.getAttribute("href"), cls: e.className, target: e.getAttribute("target") })));
  for (const [i, h] of hrefs.entries()) {
    if (!h.href.startsWith("#")) {
      if (!/^https:\/\/www\.google\.com\/maps\/search\/\?/.test(h.href) || h.target !== "_blank") fail(`地図の外の矢印の行き先が Google マップの検索ではない（${h.href}）`);
      continue;
    }
    const el = p.locator(".gb-amap-pin, .gb-amap-out").nth(i);
    const what = h.cls.includes("out") ? "矢印" : "地区の札";
    await el.scrollIntoViewIfNeeded();
    /* 指の届く所を押す（隠れていれば、Playwright は押さずに待ち続ける。そこで止めずに「押せない」と数える） */
    const ok = await el.click({ timeout: 3000 }).then(
      () => true,
      () => false,
    );
    if (!ok) {
      fail(`${what} ${h.href} が、ほかのものに隠れて押せない`);
      continue;
    }
    await settle(p);
    const got = await openId(p);
    if (got !== h.href.slice(1)) fail(`${what}を押しても ${h.href} が開かない（開いたのは ${got}）`);
    await p.keyboard.press("Escape");
    await settle(p);
  }
  const lost = await p.$$eval(".gb-amap-lg a, .gb-amap-more a", (es) =>
    es.map((e) => e.getAttribute("href").slice(1)).filter((id) => !document.getElementById(id)),
  );
  if (lost.length) fail(`どんな街の地図のひとこと・案内の行き先が無い: ${lost.join(" ")}`);
}

/**
 * **やりたいこと**（`components/guidebook/Todo.tsx`。あやと 2026-11-16「基本的には、すべてのカードを同じサイズ・比率に統一し、
 * 縦1列に並べたい」）。
 *
 * - どの札も同じ大きさ（幅と高さが ±1px）で、比が 4:3（±2%）
 * - 縦1列（どの札も左の端が同じで、上の札の下に次の札がある）
 * - 札の字が70字まで（行き方・お金・コツは窓の中）・どの札にも題
 * - 絵が描けている（絵の無い札は色の地 `is-nopic`）
 *
 * 対照: `BREAK=mixed` で、前の形（1枚目だけ大きく・残りは2列）に戻す。ここで落ちること
 */
async function todoCheck(p, width) {
  if (process.env.BREAK === "mixed")
    await p.addStyleTag({
      content:
        ".gb-todo{grid-template-columns:repeat(2,1fr)!important;max-width:none!important}.gb-todo>li:first-child{grid-column:1/-1!important}.gb-todo>li:first-child>.gb-todo-card{aspect-ratio:4/5!important}",
    });
  /* 札が縦1列で高いので、1440px では下の札が画面の外にあり、遅れて読む絵がまだ来ていない。1枚ずつ送って呼ぶ */
  await p.evaluate(async () => {
    for (const li of document.querySelectorAll(".gb-todo > li")) {
      li.scrollIntoView({ block: "center" });
      await new Promise((r) => setTimeout(r, 120));
    }
  });
  await p.waitForLoadState("networkidle").catch(() => {});
  await p.locator(".gb-todo").scrollIntoViewIfNeeded();
  await settle(p, 400);
  const r = await p.evaluate(() => {
    const ol = document.querySelector(".gb-todo");
    if (!ol) return null;
    const cards = [...ol.querySelectorAll(":scope > li > .gb-todo-card")].map((a) => {
      const b = a.getBoundingClientRect();
      const img = a.querySelector("img");
      return {
        w: b.width,
        h: b.height,
        left: b.left,
        top: b.top,
        bottom: b.bottom,
        chars: a.innerText.replace(/\s/g, "").length,
        title: a.querySelector(".gb-todo-t")?.textContent.trim() ?? "",
        drawn: a.classList.contains("is-nopic") || (!!img && img.complete && img.naturalWidth > 0),
        id: a.getAttribute("href"),
      };
    });
    return { cards };
  });
  if (!r || !r.cards.length) return fail(`${width}px でやりたいことの札が無い`);
  const [first] = r.cards;
  const odd = r.cards.filter((c) => Math.abs(c.w - first.w) > 1 || Math.abs(c.h - first.h) > 1).map((c) => `${c.title}（${Math.round(c.w)}x${Math.round(c.h)}）`);
  if (odd.length) fail(`${width}px でやりたいことの札の大きさがそろっていない（1枚目 ${Math.round(first.w)}x${Math.round(first.h)}px）: ${odd.join("／")}`);
  const ratio = r.cards.filter((c) => Math.abs(c.w / c.h - 4 / 3) > (4 / 3) * 0.02).map((c) => `${c.title}（${(c.w / c.h).toFixed(2)}）`);
  if (ratio.length) fail(`${width}px でやりたいことの札が 4:3 でない: ${ratio.join("／")}`);
  const side = r.cards.filter((c, i) => Math.abs(c.left - first.left) > 1 || (i > 0 && c.top < r.cards[i - 1].bottom - 1)).map((c) => c.title);
  if (side.length) fail(`${width}px でやりたいことが縦1列でない（横に並んだ札: ${side.join("／")}）`);
  const wordy = r.cards.filter((c) => c.chars > 70).map((c) => `${c.title}（${c.chars}字）`);
  if (wordy.length) fail(`${width}px でやりたいことの札の字が多い: ${wordy.join("／")}`);
  const untitled = r.cards.filter((c) => !c.title).map((c) => c.id);
  if (untitled.length) fail(`${width}px で題の無いやりたいことの札: ${untitled.join(" ")}`);
  const blank = r.cards.filter((c) => !c.drawn).map((c) => c.title);
  if (blank.length) fail(`${width}px でやりたいことの絵が描けていない: ${blank.join("／")}`);
  notes.push(
    `${width}px: やりたいこと ${r.cards.length}枚（どれも ${Math.round(first.w)}x${Math.round(first.h)}px・縦1列・札の字 最大${Math.max(...r.cards.map((c) => c.chars))}字）`,
  );
}

/**
 * **札の印**（あやと 2026-11-16「豚・酒も私の好みに偏ってて微妙。『ヨーグルト』とか『薔薇』とかブルガリアならではのチップならまだわかる。
 * 詳細モーダルで酒とかは出せば良い」「イラストのチップ要らない」・`docs/island-misses.md` #328）。390px で1回。
 *
 * - 面に見えている札の印（`[data-mark]`）が、その国ならでは（`local`）・値段（`price`）・季節（`season`）だけ
 * - 豚・酒の印（`.gb-flag`）が窓の外に無い（札にも、食べたいものの凡例にも）。窓の中には在ってよい
 * - 「必見」の札（`.gb-must`）・凡例（`.gb-legend`）が無い
 * - 面に見えている字（窓と畳みは閉じたまま）に「イラスト」が無い
 * - 札の読み上げの名前に「豚肉あり」「アルコールあり」が無い
 *
 * 対照: `BREAK=chips` で、食べたいものの最初の札に豚の印・「イラスト」の札・「必見」を差し込む。ここで落ちること
 */
async function chipCheck(p) {
  if (process.env.BREAK === "chips")
    await p.evaluate(() => {
      const a = document.querySelector('main a.gb-tile[href^="#eat-"]');
      if (!a) return;
      a.insertAdjacentHTML("beforeend", '<span class="gb-flags"><span class="gb-flag is-pork"><b>豚</b></span></span><i class="gb-pic-tag">イラスト</i><span class="gb-must">必見</span>');
      a.setAttribute("aria-label", `${a.getAttribute("aria-label")}・豚肉あり`);
    });
  const r = await p.evaluate(() => {
    const main = document.querySelector("main");
    const outside = (sel) => [...main.querySelectorAll(sel)].filter((e) => !e.closest("dialog"));
    const kinds = {};
    for (const e of outside("[data-mark]")) kinds[e.dataset.mark] = (kinds[e.dataset.mark] ?? 0) + 1;
    return {
      kinds,
      flags: outside(".gb-flag").length,
      inSheet: main.querySelectorAll("dialog .gb-flag").length,
      must: outside(".gb-must, .gb-legend").length,
      illust: (main.innerText.match(/イラスト/g) ?? []).length,
      label: outside("a.gb-tile, a.gb-todo-card").filter((a) => /豚肉あり|アルコールあり/.test(a.getAttribute("aria-label") ?? "")).length,
    };
  });
  const bad = Object.keys(r.kinds).filter((k) => !["local", "price", "season"].includes(k));
  if (bad.length) fail(`札の印に、その国ならでは・値段・季節でないものがある: ${bad.join("・")}`);
  if (r.flags) fail(`豚・酒の印が窓の外に ${r.flags} 個ある（札と一覧には出さない。窓の中だけ）`);
  if (r.must) fail(`「必見」の札か、豚・酒の凡例が ${r.must} 個ある（札の印は、その国ならでは・値段・季節だけ）`);
  if (r.illust) fail(`面に見えている字に「イラスト」が ${r.illust} 回ある（絵の上に札を乗せない。出どころの欄に1行）`);
  if (r.label) fail(`札の読み上げの名前に「豚肉あり」「アルコールあり」が ${r.label} 枚ある（窓の中で読む）`);
  notes.push(
    `札の印: ${Object.entries(r.kinds).map(([k, n]) => `${k} ${n}`).join("・") || "なし"}／豚・酒は窓の中に ${r.inSheet} 個`,
  );
}

/**
 * **どんな街の問いと答え・節の名前と絵・見たいもののマイマップの位置**。390px で1回。
 *
 * 対照: `BREAK=bignum` で前の大きな数の札を1枚差し込む／`BREAK=mymap` でマイマップを節の終わりへ動かす
 */
async function shapeCheck(p) {
  if (process.env.BREAK === "bignum")
    await p.evaluate(() => {
      const a = document.createElement("a");
      a.className = "gb-about-card";
      a.innerHTML = '<span class="gb-about-num"><b>49</b><i>の温泉</i></span>';
      document.querySelector("#about .gb-qa")?.append(a);
    });
  if (process.env.BREAK === "qa")
    await p.evaluate(() => {
      const one = document.querySelector("#about .gb-qa-one");
      for (const q of ["お金は？", "言葉は？"]) {
        const c = one?.cloneNode(true);
        if (!c) continue;
        c.querySelector(".gb-qa-q").textContent = q;
        one.parentElement.append(c);
      }
    });
  if (process.env.BREAK === "mymap")
    await p.evaluate(() => {
      const m = document.getElementById("see-mymap");
      if (m) m.parentElement.insertBefore(m, m.parentElement.querySelector(".gb-up"));
    });
  const r = await p.evaluate(() => {
    const qa = [...document.querySelectorAll("#about .gb-qa-one")].map((e) => ({
      q: e.querySelector(".gb-qa-q")?.textContent.trim() ?? "",
      a: e.querySelector(".gb-qa-a")?.textContent.trim() ?? "",
      src: !!e.querySelector(".gb-src a"),
    }));
    const h2 = (id) => document.getElementById(`${id}-h`)?.textContent.trim() ?? "";
    const icon = (id) => document.querySelector(`#${id} .gb-sec-head`)?.getAttribute("data-icon") ?? "";
    const map = document.getElementById("see-mymap");
    const tile = document.querySelector("#see .gb-tile");
    return {
      qa,
      big: document.querySelectorAll("#about .gb-about-num, #about .gb-about-card").length,
      more: (document.getElementById("about")?.innerText ?? "").includes("よく言われること"),
      heads: { todo: h2("todo"), see: h2("see"), eat: h2("eat"), buy: h2("buy") },
      icons: { todo: icon("todo"), see: icon("see") },
      hasMap: !!map,
      mapFirst: !!map && !!tile && !!(map.compareDocumentPosition(tile) & Node.DOCUMENT_POSITION_FOLLOWING),
      mapInSee: !!map && !!map.closest("#see"),
    };
  });
  if (r.qa.length < 2 || r.qa.length > 3) fail(`どんな街の問いと答えが ${r.qa.length}組（2〜3組。その街が何で知られているかで選ぶ）`);
  for (const x of r.qa) {
    /* お金と言葉は基本情報（通貨・ひとこと現地語）と同じ話（あやと 2026-11-18 #1228「基本情報に書いてあるので要らない」） */
    if (/お金|通貨|言葉|ことば/.test(x.q)) fail(`どんな街の問い「${x.q}」は基本情報と同じ話（その街が何で知られているかで選ぶ）`);
    if (!x.q.endsWith("？")) fail(`どんな街の問いが「？」で終わっていない（${x.q}）`);
    if (!x.a) fail(`どんな街の問い「${x.q}」に答えが無い`);
    if (!x.src) fail(`どんな街の問い「${x.q}」の答えに出どころの行が無い`);
  }
  if (r.big) fail(`どんな街に大きな数の札が ${r.big}枚ある（問いと答えにする。あやと「AI 臭い」）`);
  if (r.more) fail("どんな街に「よく言われること」が残っている（中身はやりたいことへ）");
  const want = { see: "見たいもの", eat: "食べたいもの", buy: "買いたいもの" };
  for (const [k, v] of Object.entries(want)) if (r.heads[k] !== v) fail(`節の名前が「${r.heads[k]}」（「${v}」にする）`);
  if (!/^やりたいこと\d+選$/.test(r.heads.todo)) fail(`やりたいことの節の名前が「${r.heads.todo}」`);
  if (r.icons.todo !== "checklist") fail(`やりたいことの節の絵が ${r.icons.todo}（チェック＝checklist）`);
  if (r.icons.see !== "camera") fail(`見たいものの節の絵が ${r.icons.see}（カメラ＝camera）`);
  if (r.hasMap && !r.mapInSee) fail("見たいもののマイマップ（#see-mymap）が見たいものの節の外にある");
  if (r.hasMap && !r.mapFirst) fail("見たいもののマイマップ（#see-mymap）が、見たいものの札より上にない");
  notes.push(`どんな街: 問いと答え ${r.qa.length}組（${r.qa.map((x) => x.q).join("・")}）・見たいもののマイマップ ${r.hasMap ? "札より上" : "無し"}`);
}

/**
 * **題と表紙の字**（書き出した HTML。JS を動かす前）。h1 は「〈街〉観光ガイド」で始まり、題も同じ字で始まる。
 * どちらにも「やりたいこと◯選」を入れない（節の見出しにだけ残す）。題を焼いた表紙は、絵の上に暗幕の字を重ねない。
 *
 * 対照: `BREAK=title` で題と h1 を前の字（「〈街〉観光でやりたいこと8選」）に戻す
 */
function headCheck(raw) {
  const text = (h) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  let title = text(raw.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "");
  let h1 = text(raw.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1] ?? "");
  if (process.env.BREAK === "title") {
    const town = h1.split("観光")[0];
    title = `${town}観光でやりたいこと8選【2026年・地図付き】`;
    h1 = `${town}観光でやりたいこと8選`;
  }
  if (!title || !h1) return fail(`題（${title ? "有" : "無"}）か h1（${h1 ? "有" : "無"}）が書き出した HTML に無い`);
  const head = h1.match(/^(.+?観光ガイド)/)?.[1];
  if (!head) fail(`h1 が「〈街〉観光ガイド」で始まっていない（${h1}）`);
  else if (!title.startsWith(head)) fail(`題が h1 と同じ「${head}」で始まっていない（${title}）`);
  for (const [k, v] of [["題", title], ["h1", h1]]) if (/やりたいこと\s*\d+\s*選/.test(v)) fail(`${k}に「やりたいこと◯選」がある（${v}）——この面はガイドの面。◯選は節の見出しだけ`);
  const titled = /class="gb-cover-wrap is-titled"/.test(raw);
  if (titled) {
    if (/class="gb-cover-body"/.test(raw)) fail("題を焼いた表紙の上に、暗幕の字（gb-cover-body）も重ねている（同じ字が二重に見える）");
  }
  notes.push(`題: ${title}／h1: ${h1}／表紙 ${titled ? "題を焼いた絵（h1 は絵の上）" : "字を重ねる表紙"}`);
}

/**
 * **要約の4枚**（`components/guidebook/HeadSum.tsx`。`docs/adr/0129`）。置き場は街で2つで、「何日いる？」の窓が在るかで決まる。
 * 街が材料に窓を足したのに面の並べ忘れ（`page.tsx` の `<HeadSum>`）で4枚が消える、を捕まえるのもここ。
 *
 * 対照: `BREAK=sum` で、4枚をもう片方の置き場へ動かす（頭に在る街は基本情報へ、基本情報に在る街は目次の下へ）
 */
async function sumCheck(p) {
  if (process.env.BREAK === "sum")
    await p.evaluate(() => {
      const sum = document.querySelector(".gb-sum");
      if (!sum) return;
      const head = sum.closest('[data-gb="sum"]');
      if (head) {
        document.querySelector("#basics .gb-guides").before(sum);
        head.remove();
      } else document.querySelector('[data-gb="toc"]').after(sum);
    });
  const r = await p.evaluate(() => {
    const sums = [...document.querySelectorAll(".gb-sum")];
    const box = document.querySelector('[data-gb="sum"]');
    const cards = [...(sums[0]?.querySelectorAll("a") ?? [])].map((a) => ({
      to: a.getAttribute("href"),
      blank: ![".gb-sum-l", "b", "i"].every((s) => a.querySelector(s)?.textContent.trim()),
      label: a.querySelector(".gb-sum-l")?.textContent.trim() ?? "",
    }));
    const budget = document.getElementById("budget");
    return {
      days: !!document.getElementById("guide-days"),
      sums: sums.length,
      inHead: !!box?.querySelector(".gb-sum"),
      afterToc: !!box && box.previousElementSibling?.getAttribute("data-gb") === "toc",
      inBasics: !!document.querySelector("#basics .gb-sum"),
      top: box ? Math.round(box.getBoundingClientRect().top + window.scrollY) : null,
      cards,
      lost: cards.map((c) => c.to).filter((to) => !to?.startsWith("#") || !document.getElementById(to.slice(1))),
      season: !!document.querySelector('#basics .gb-guides a[href="#guide-season"]'),
      budgetH: budget?.querySelector("h3")?.textContent.trim() ?? "",
      budgetIn: !!budget?.querySelector("table, [data-went], .gb-article"),
    };
  });
  if (r.sums !== 1) fail(`要約の4枚が面に ${r.sums} 組ある（1組だけ）`);
  if (r.cards.length !== 4) fail(`要約が ${r.cards.length} 枚（4枚）`);
  if (r.cards.some((c) => c.blank)) fail("要約の札に、名前・答え・ひとことのどれかが無い");
  if (r.lost.length) fail(`要約の札の押した先が面に無い: ${r.lost.join(" ")}`);
  if (r.budgetH && !r.budgetIn) fail(`お金の見出し「${r.budgetH}」の下が空（中身が無ければ見出しごと出さない）`);
  if (r.days) {
    if (!r.inHead || !r.afterToc) fail("「何日いる？」の窓のある街なのに、要約が目次のすぐ下に無い（page.tsx の <HeadSum>）");
    if (r.inBasics) fail("要約が基本情報の頭にも残っている（目次のすぐ下だけに置く）");
    const to = r.cards.map((c) => c.to);
    if (JSON.stringify(to) !== JSON.stringify(SUM_TO)) fail(`頭の要約の順が違う（${to.join(" ")}。${SUM_TO.join(" ")} の順）`);
    if (r.top !== null && r.top > SUM_TOP) fail(`390px で頭の要約の上の端が ${r.top}px（${SUM_TOP}px 以内）`);
    if (!r.season) fail("季節の窓を開く札が、実用ガイドに無い");
    notes.push(`頭の要約: 上の端 ${r.top}px・${r.cards.map((c) => c.label).join(" → ")}／お金の見出し「${r.budgetH || "無し"}」`);
  } else {
    if (r.inHead || !r.inBasics) fail("「何日いる？」の窓の無い街なのに、要約が基本情報の頭に無い");
    notes.push(`要約: 基本情報の頭（何日いる？の窓が無い街）・${r.cards.map((c) => c.label).join(" → ")}`);
  }
}

/**
 * **札の字の折り返しと、狭い幅の横あふれ**（`docs/guide-design.md` ★6「頭の要約」）。値が2行に割れた札と、最後の行に1〜2字だけ
 * 残ったひとことは、390px の1枚の絵を見ても気づきにくいので、行の数と最後の行の字の数を画面で数える。
 *
 * 対照: `BREAK=sumline` で、値を長い字に・ひとことの最後の行を1字に・お金の表の1行目を長い字にする
 */
async function lineCheck(p, width) {
  if (process.env.BREAK === "sumline")
    await p.evaluate(() => {
      const a = document.querySelector(".gb-sum a");
      const td0 = document.querySelector("#budget .gb-table tbody td");
      window.__gbLine = [a.querySelector("b"), a.querySelector("i"), td0].filter(Boolean).map((e) => [e, e.innerHTML]);
      a.querySelector("b").textContent = "空港バスで約1時間30分";
      a.querySelector("i").innerHTML = "空港から旧市街の広場まで<br>。";
      const td = document.querySelector("#budget .gb-table tbody td");
      if (td) td.textContent = "150.00〜1,500.00リラ（およそ500〜5,000円）";
    });
  const r = await p.evaluate(() => {
    /** 字を1つずつ測って、行ごとの字の数を返す */
    const lines = (el) => {
      const rows = [];
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        for (let k = 0; k < n.length; k++) {
          const g = document.createRange();
          g.setStart(n, k);
          g.setEnd(n, k + 1);
          const b = g.getBoundingClientRect();
          if (!b.width) continue;
          const last = rows[rows.length - 1];
          if (last && Math.abs(last.y - b.top) < 6) last.n += 1;
          else rows.push({ y: b.top, n: 1 });
        }
      }
      return rows.map((x) => x.n);
    };
    const wide = document.documentElement.clientWidth;
    return {
      days: !!document.getElementById("guide-days"),
      over: document.documentElement.scrollWidth - wide,
      vals: [...document.querySelectorAll(".gb-sum b")].map((e) => ({ t: e.textContent, l: lines(e) })),
      leads: [...document.querySelectorAll(".gb-sum i, .gb-guides i")].map((e) => ({ t: e.textContent, l: lines(e) })),
      tables: [...document.querySelectorAll("#budget table")].map((t) => {
        const b = t.getBoundingClientRect();
        const box = t.parentElement.getBoundingClientRect();
        return Math.max(0, Math.round(b.right - Math.min(box.right, wide)), t.scrollWidth - t.clientWidth);
      }),
    };
  });
  /* 崩した字は戻す（面が横に広がったままだと、あとの押す検査が別の理由で止まる） */
  if (process.env.BREAK === "sumline") await p.evaluate(() => window.__gbLine.forEach(([e, h]) => { e.innerHTML = h; }));
  if (r.over > 0) fail(`${width}px で横あふれ ${r.over}px`);
  if (r.tables.some((x) => x > 1)) fail(`${width}px でお金の表が枠からはみ出す（${r.tables.join("・")}px）`);
  if (!r.vals.length || !r.leads.length) fail(`${width}px で、数える札の字が無い`);
  const tall = r.vals.filter((x) => x.l.length !== 1);
  const orphan = r.leads.filter((x) => x.l.length > 1 && x.l[x.l.length - 1] < 3);
  const say = [
    ...tall.map((x) => `値が${x.l.length}行「${x.t}」`),
    ...orphan.map((x) => `ひとことの最後の行が${x.l[x.l.length - 1]}字「${x.t}」`),
  ];
  if (r.days) for (const s of say) fail(`${width}px で${s}`);
  notes.push(`札の折り返し ${width}px: 値 ${r.vals.length}・ひとこと ${r.leads.length}・直す所 ${say.length}${!r.days && say.length ? `（窓の無い街なので止めない: ${say.join("／")}）` : ""}`);
}

/**
 * **書き手の枠**（書き出した HTML）。記事の面と同じ枠（`components/travel/article/Writer.tsx`）が在り、署名が「あやと島案内鳥」
 * （視聴者さんに見せる所で別の名を名乗らない）。行った街（表紙に「あやとが◯日いた」）は、配信の facts の日から「あやとが◯年◯月◯日に行った」
 * （日の後ろに「〜」を付けない。街を出たあとも居るように読める。2026-12-24）。
 *
 * 対照: `BREAK=writer` で枠を抜く
 */
function writerCheck(raw) {
  let html = raw.match(/<aside class="ta-writer"[\s\S]*?<\/aside>/)?.[0] ?? "";
  if (process.env.BREAK === "writer") html = "";
  const text = html.replace(/<[^>]+>/g, "");
  if (!/aria-label="書き手"/.test(html)) return fail("書き手の枠（記事の面と同じ Writer）が無い");
  if (!text.includes("あやと島案内鳥")) fail("書き手の枠に署名「あやと島案内鳥」が無い");
  if (/claude/i.test(text)) fail("書き手の枠で、案内鳥でない名を名乗っている");
  const para = (cls) => html.match(new RegExp(`<p class="${cls}">([\\s\\S]*?)</p>`))?.[1]?.replace(/<[^>]+>/g, "") ?? "";
  const went = /class="gb-cover-stay"/.test(raw);
  const line = para("ta-writer-went");
  if (went && !/あやとが\d+年\d+月\d+日に行った/.test(line)) fail(`行った街なのに、書き手の枠に「あやとが◯年◯月◯日に行った」が無い（${line || "行が無い"}）`);
  notes.push(`書き手: ${para("ta-writer-by") || "—"}${line ? `／${line}` : ""}`);
}

/** JPEG の寸法（SOF の印から読む）。JPEG でなければ null */
function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length && buf[i] === 0xff) {
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: buf.readUInt16BE(i + 7), h: buf.readUInt16BE(i + 5) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}

/**
 * **共有の絵**（書き出した HTML と、配ったファイル）。描いた表紙のある街で、og:image は**字の無い**表紙を切った 1200x630、
 * 記事（`Article`）の構造化データの絵は**字の無い** 16:9・4:3・1:1 の3枚（Google の Article の手引き。横 1200px 以上）。
 * 題を焼いた表紙は面に出す絵（画像検索に出す絵）で、こちらとは別（Google は og:image と構造化データの絵に字の多い絵を
 * 避けるよう言っている。`docs/island-misses.md` #332 の決めごと3）。字の無い絵かは名前で見分ける
 * （`guide_art.py` の `share_pics` が字の無い表紙から切った絵だけに `-cover-…` の名前を付ける。画素の見張りは `guide_art_selftest.py` の12）。
 *
 * 対照: `BREAK=share` で og:image を前の「題を焼いた絵」（`-guide-og.jpg`）に、記事の絵を表紙の1枚に戻す
 */
async function shareCheck(raw) {
  if (!/class="gb-cover-wrap is-titled"/.test(raw)) return notes.push("共有の絵: 描いた表紙が無い街（国の1枚のまま）");
  const local = (u) => decodeURI(new URL(u, "http://x").pathname);
  let og = local(raw.match(/<meta property="og:image" content="([^"]+)"/)?.[1] ?? "/");
  const lds = [...raw.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => {
    try {
      const j = JSON.parse(m[1]);
      return j["@graph"] ?? [j];
    } catch {
      return [];
    }
  });
  let imgs = [lds.find((x) => x["@type"] === "Article")?.image ?? []].flat().map(local);
  if (process.env.BREAK === "share") {
    og = og.replace(/-cover-1200x630\.jpg$/, "-guide-og.jpg");
    imgs = imgs.slice(0, 1);
  }
  const size = async (path) => {
    const r = await fetch(`http://127.0.0.1:${SPORT}${encodeURI(path)}`);
    return r.ok ? jpegSize(Buffer.from(await r.arrayBuffer())) : null;
  };
  if (!/-cover-1200x630\.jpg$/.test(og)) fail(`og:image が字の無い表紙を切った絵（-cover-1200x630.jpg）でない（${og}）——題を焼いた絵を共有の絵にしない`);
  else {
    const s = await size(og);
    if (!s || s.w !== 1200 || s.h !== 630) fail(`og:image が 1200x630 の JPEG として配られていない（${og}: ${s ? `${s.w}x${s.h}` : "読めない"}）`);
  }
  const want = ["16x9", "4x3", "1x1"];
  const got = [];
  for (const [i, k] of want.entries()) {
    const path = imgs[i] ?? "";
    const s = path ? await size(path) : null;
    const [rw, rh] = k.split("x").map(Number);
    got.push(s ? `${s.w}x${s.h}` : "無し");
    if (!path.endsWith(`-cover-${k}.jpg`) || !s || s.w < 1200 || Math.abs(s.w / s.h - rw / rh) > 0.01)
      fail(`記事の絵の ${i + 1}枚目が、字の無い表紙の ${k}（横 1200px 以上の JPEG）でない（${path || "無し"}: ${got.at(-1)}）`);
  }
  if (imgs.length !== want.length) fail(`記事の絵が ${imgs.length}枚（16:9・4:3・1:1 の3枚）`);
  notes.push(`共有の絵: og ${og.split("/").pop()}／記事の絵 ${got.join("・")}`);
}

const openId = (p) => p.evaluate(() => document.querySelector("dialog.gb-dlg[open]")?.id ?? null);
const hashOf = (p) => p.evaluate(() => location.hash);
const settle = (p, ms = 350) => p.waitForTimeout(ms);

async function main() {
  const b = await chromium.launch({ executablePath: EXE, args: ["--no-sandbox"] });
  try {
    // ---- 0. 書き出した HTML（JS を動かす前）に、窓の中身が在るか
    const raw = await fetch(url(SPORT, PAGE)).then((r) => (r.ok ? r.text() : ""));
    if (!raw) {
      console.error(`開けなかった: ${url(SPORT, PAGE)}`);
      return 2;
    }
    const rawDialogs = [...raw.matchAll(/<dialog id="([^"]+)"[^>]*class="gb-dlg[^"]*"[\s\S]*?<\/dialog>/g)];
    if (!rawDialogs.length) {
      console.error("書き出した HTML に窓（dialog.gb-dlg）が1つも無い");
      return 2;
    }
    const empty = rawDialogs.filter((m) => m[0].replace(/<[^>]+>/g, "").replace(/\s/g, "").length < 20).map((m) => m[1]);
    if (empty.length) fail(`中身の無い窓: ${empty.slice(0, 5).join(" ")}`);
    const todoIds = rawDialogs.map((m) => m[1]).filter((id) => id.startsWith("do-"));
    notes.push(`書き出した HTML の窓 ${rawDialogs.length}（やりたいこと ${todoIds.length}）`);
    /* 借りた写真は島の置き場から配る（`python/guide_photos.py`）。Wikimedia から直に読むと、混んだ日に 429 で
       断られてピンが白い丸になった（2026-11-15）。作者のページへのリンク（commons.wikimedia.org）は数えない */
    const wmImg = (raw.match(/(?:src|srcSet|srcset)="[^"]*upload\.wikimedia\.org/g) ?? []).length;
    if (wmImg) fail(`書き出した HTML に Wikimedia から直に読む絵が ${wmImg} 本ある（python/guide_photos.py で置き場に落として焼き直す）`);
    headCheck(raw);
    await shareCheck(raw);
    writerCheck(raw);
    if (!todoIds.length) fail("やりたいことの窓（#do-…）が無い");
    if (todoIds.length > 8) fail(`やりたいことが ${todoIds.length}（最大8）`);

    // ---- 1. 390px: 並び・横あふれ・字の量・撮る
    const ctx = await ctxOf(b, 390);
    const p = await ctx.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
    await p.goto(url(SPORT, PAGE), { waitUntil: "domcontentloaded" });
    await p.waitForLoadState("networkidle").catch(() => {});
    await settle(p, 800);
    const chars = await p.evaluate(() => document.querySelector("main").innerText.replace(/\s/g, "").length);
    await sumCheck(p);
    const order = await p.evaluate(() => [...document.querySelectorAll("[data-gb]")].map((e) => e.getAttribute("data-gb")));
    const seq = order.filter((x) => ORDER.includes(x));
    /* 頭の要約は節ではないので、節の並びとは別に、目次の次かだけを見る（`sumCheck`） */
    if (JSON.stringify(seq) !== JSON.stringify(ORDER)) fail(`節の並びが違う: ${seq.join(" → ")}`);
    const domDialogs = await p.evaluate(() => document.querySelectorAll("dialog.gb-dlg").length);
    if (domDialogs !== rawDialogs.length) fail(`窓の数が HTML（${rawDialogs.length}）と画面（${domDialogs}）で違う`);

    /* 下まで送って、遅れて読む絵を呼ぶ */
    await p.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
    });
    await p.waitForLoadState("networkidle").catch(() => {});
    await settle(p, 600);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 0) fail(`390px で横あふれ ${over}px`);
    const height = await p.evaluate(() => document.documentElement.scrollHeight);
    await shapeCheck(p);
    await chipCheck(p);
    await pinCheck(p, 390);
    await mapCheck(p, 390);
    await todoCheck(p, 390);
    for (const w of [360, 390]) {
      await p.setViewportSize({ width: w, height: 844 });
      await settle(p, 200);
      await lineCheck(p, w);
    }
    await p.evaluate(() => window.scrollTo(0, 0));
    await settle(p, 300);
    for (const id of order) {
      const el = await p.$(`[data-gb="${id}"]`);
      if (el) await el.screenshot({ path: join(OUT, `${id === "sum" ? "02b" : String(ORDER.indexOf(id) + 1).padStart(2, "0")}-${id}.png`) });
    }
    await p.locator(".gb-amap").screenshot({ path: join(OUT, "areamap-390.png") });
    await p.locator(".gb-todo > li:first-child").screenshot({ path: join(OUT, "todo-first-390.png") });
    await mapPress(p);

    // ---- 2. 札から開いて、閉じるボタンで閉じる → 元の位置
    const first = todoIds[0];
    const card = p.locator(`main a[href="#${first}"]`).first();
    await card.scrollIntoViewIfNeeded();
    await p.evaluate(() => window.scrollBy(0, -120));
    await settle(p);
    const yBefore = await p.evaluate(() => window.scrollY);
    /* 開く「押した瞬間」の高さを控える。Playwright は押す前に、上に覆いがあると面を動かして押し直す（押す直前の
       高さが y0 のままだと、道具の動かした分を「戻らない」と数えてしまう）。窓が開く前（捕まえる段）の高さで測る */
    await p.evaluate(() => {
      window.__gbY = null;
      document.addEventListener("click", () => { window.__gbY = window.scrollY; }, { capture: true, once: true });
    });
    await card.click();
    await settle(p);
    const y0 = (await p.evaluate(() => window.__gbY)) ?? yBefore;
    if ((await openId(p)) !== first) fail(`札を押しても ${first} が開かない`);
    if ((await hashOf(p)) !== `#${first}`) fail(`開いたのに URL が #${first} にならない（${await hashOf(p)}）`);
    const overOpen = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (overOpen > 0) fail(`窓を開くと横あふれ ${overOpen}px`);
    const dlgOver = await p.evaluate((id) => {
      const d = document.getElementById(id).querySelector(".gb-dlg-in");
      return d.scrollWidth - d.clientWidth;
    }, first);
    if (dlgOver > 0) fail(`窓の中で横あふれ ${dlgOver}px（${first}）`);
    await p.locator(`#${first}`).screenshot({ path: join(OUT, "modal-todo.png") });
    await p.locator(`#${first} .gb-dlg-x`).click();
    await settle(p, 600);
    if (await openId(p)) fail("閉じるボタンで閉じない");
    if ((await hashOf(p)) !== "") fail(`閉じたのに URL にハッシュが残る（${await hashOf(p)}）`);
    const y1 = await p.evaluate(() => window.scrollY);
    if (Math.abs(y1 - y0) > 4) fail(`閉じたあと元の位置に戻らない（押した瞬間 ${y0} → ${y1}。押す前 ${yBefore}）`);
    const focused = await p.evaluate((id) => document.activeElement?.getAttribute("href") === `#${id}`, first);
    if (!focused) fail("閉じたあと、押した札にフォーカスが戻らない");

    // ---- 3. Esc
    await card.click();
    await settle(p);
    await p.keyboard.press("Escape");
    await settle(p, 600);
    if (await openId(p)) fail("Esc で閉じない");
    if ((await hashOf(p)) !== "") fail("Esc で閉じたのに URL にハッシュが残る");

    // ---- 4. 背景を押す（狭い画面の窓は下から立ち上がる1枚なので、いちばん上の帯が背景）
    await card.click();
    await settle(p);
    await p.mouse.click(195, 8);
    await settle(p, 600);
    if (await openId(p)) fail("背景を押しても閉じない");

    // ---- 5. ブラウザの戻る
    await card.click();
    await settle(p);
    await p.goBack();
    await settle(p, 600);
    if (await openId(p)) fail("戻るで閉じない");
    if (!p.url().includes(PAGE)) fail(`戻ると面から出てしまう（${p.url()}）`);

    // ---- 6. 窓から窓へ（戻る1回で面に戻る）
    await card.click();
    await settle(p);
    /* 見たい・食べたい・買いたいのどれへの札でもよい（ヨーグルトの窓は、見たいものではなく食べたいものへ繋ぐ） */
    const inner = p.locator(`#${first} :is(a[href^="#see-"], a[href^="#eat-"], a[href^="#buy-"])`).first();
    if (await inner.count()) {
      const to = (await inner.getAttribute("href")).slice(1);
      await inner.click();
      await settle(p);
      if ((await openId(p)) !== to) fail(`窓の中の札で ${to} に入れ替わらない`);
      await p.locator(`#${to}`).screenshot({ path: join(OUT, `modal-${to.split("-")[0]}-from-todo.png`) });
      await p.goBack();
      await settle(p, 600);
      if (await openId(p)) fail("窓から窓へ入れ替えたあと、戻る1回で面に戻らない");
    } else {
      notes.push(`${first} の窓に見たい・食べたい・買いたいへの札が無い（窓から窓へは見ていない）`);
      /* 開いたまま次へ進むと、面の札が窓に隠れて押せない */
      await p.keyboard.press("Escape");
      await settle(p, 600);
    }

    // ---- 7. 食べたいものの窓を撮る
    /* 面の上の札だけ（やりたいことの窓の中にも食べたいものへの札がある。閉じた窓の中の札は押せない） */
    const eat = p.locator('main a.gb-tile[href^="#eat-"]').first();
    if (await eat.count()) {
      await eat.scrollIntoViewIfNeeded();
      await eat.click();
      await settle(p, 600);
      const eid = await openId(p);
      if (eid) await p.locator(`#${eid}`).screenshot({ path: join(OUT, "modal-eat.png") });
      await p.keyboard.press("Escape");
      await settle(p);
    }
    const guide = p.locator('main a[href^="#guide-"]').first();
    if (await guide.count()) {
      await guide.scrollIntoViewIfNeeded();
      await guide.click();
      await settle(p, 600);
      const gid = await openId(p);
      if (gid) await p.locator(`#${gid}`).screenshot({ path: join(OUT, "modal-guide.png") });
      await p.keyboard.press("Escape");
      await settle(p);
    }
    if (errors.length) fail(`JS の例外: ${errors.slice(0, 3).join(" / ")}`);
    await ctx.close();

    // ---- 8. ハッシュで直に開く（新しい窓で）
    const ctx2 = await ctxOf(b, 390);
    const p2 = await ctx2.newPage();
    const last = todoIds[todoIds.length - 1];
    await p2.goto(url(SPORT, PAGE, `#${last}`), { waitUntil: "domcontentloaded" });
    await settle(p2, 1500);
    if ((await openId(p2)) !== last) fail(`#${last} で直に着いても、その窓が開かない（開いているのは ${await openId(p2)}）`);
    const inside = await p2.evaluate((id) => !!document.activeElement?.closest(`#${id}`), last);
    if (!inside) fail("直に開いた窓に、フォーカスが入っていない");
    await p2.keyboard.press("Escape");
    await settle(p2, 600);
    if (await openId(p2)) fail("直に開いた窓が Esc で閉じない");
    const near = await p2.evaluate((id) => {
      const a = document.querySelector(`main a[href="#${id}"]`);
      const r = a?.getBoundingClientRect();
      return r ? r.bottom > 0 && r.top < window.innerHeight : false;
    }, last);
    if (!near) fail("直に開いた窓を閉じても、その札の所に着かない");
    await ctx2.close();

    // ---- 9. 1440px の横あふれ
    const ctx3 = await ctxOf(b, 1440);
    const p3 = await ctx3.newPage();
    await p3.goto(url(SPORT, PAGE), { waitUntil: "domcontentloaded" });
    await settle(p3, 800);
    const over3 = await p3.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over3 > 0) fail(`1440px で横あふれ ${over3}px`);
    await p3.evaluate(async () => {
      document.querySelector(".gb-amap")?.scrollIntoView();
      await new Promise((r) => setTimeout(r, 300));
    });
    await pinCheck(p3, 1440);
    await mapCheck(p3, 1440);
    await p3.locator(".gb-amap").screenshot({ path: join(OUT, "areamap-1440.png") });
    await todoCheck(p3, 1440);
    await p3.locator("[data-gb='todo']").screenshot({ path: join(OUT, "todo-1440.png") });
    await p3.locator(`main a[href="#${first}"]`).first().click();
    await settle(p3, 600);
    await p3.locator(`#${first}`).screenshot({ path: join(OUT, "modal-todo-1440.png") });
    await ctx3.close();

    // ---- 10. 字の量を、前の面と比べる
    let base = null;
    if (process.env.BASE_PORT && process.env.BASE_PAGE) {
      const ctx4 = await ctxOf(b, 390);
      const p4 = await ctx4.newPage();
      const r = await p4.goto(url(process.env.BASE_PORT, process.env.BASE_PAGE), { waitUntil: "domcontentloaded" }).catch(() => null);
      if (r?.ok()) {
        await settle(p4, 800);
        base = await p4.evaluate(() => ({
          chars: document.querySelector("main").innerText.replace(/\s/g, "").length,
          height: document.documentElement.scrollHeight,
        }));
      } else notes.push(`前の面（${process.env.BASE_PAGE}）が開けない`);
      await ctx4.close();
    }
    console.log(`面 ${PAGE}（390px）: 最初に見える字 ${chars}字・高さ ${height}px${base ? `／前の面 ${process.env.BASE_PAGE}: ${base.chars}字・${base.height}px（${Math.round((chars / base.chars) * 100)}%）` : ""}`);
    if (base && chars >= base.chars) fail(`最初に見える字が前の面より減っていない（${base.chars} → ${chars}）`);
  } finally {
    await b.close();
  }
  for (const n of notes) console.log(`  — ${n}`);
  console.log(`  — 借りた写真: 本物で返した ${wmHit}・落とせなかった ${wmMiss}`);
  console.log(`  — 撮った絵: ${OUT}`);
  if (bad.length) {
    for (const x of bad) console.log(`  ✗ ${x}`);
    return 1;
  }
  console.log("  ✓ 並び・横あふれ・窓（HTML に在る・直に開く・閉じる4通り・元の位置・窓から窓へ）・節の名前と絵・やりたいこと（同じ大きさ・4:3・縦1列・字の量）・札の印（ならでは・値段・季節だけ／豚と酒は窓の中／イラストの札なし）・どんな街（問いと答え・大きな数なし）・地図（重なり・はみ出し・当たり 44px・押した先・ピンなし）");
  return 0;
}

main()
  .then((c) => process.exit(c))
  .catch((e) => {
    console.error(e);
    process.exit(2);
  });
