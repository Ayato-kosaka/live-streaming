/**
 * 共有画像（`site/public/og.png`、**1200×630**）の下絵を、いまの島から撮る。
 *
 *   python3 tools/sprites/avatars.py && python3 tools/sprites/chars.py   # 先に顔を落とす
 *   PORT=4200 node tools/sprites/og.mjs
 *   PORT=4200 OUT=/tmp/og-new.png node tools/sprites/og.mjs
 *
 * **ここは撮るだけで、`site/public/og.png` は置き換えない。**
 * 差し替えるのは `tools/sprites/ognight.sh` で、毎晩
 * `.github/workflows/rebake.yml` から回る。撮る／見る／差し替えるを分けてあるのは、
 * 手元で「いまどう写るか」だけ見たいときに、リポジトリを汚さずに済ませるため。
 *
 * ## 字を、この道具から渡さない
 *
 * 絵の中の言葉（島の名前・毎日の帯・いま何日目でどこにいるか）は、**全部
 * 画面がすでに出しているもの**を撮っているだけで、ここには1文字も書いていない。
 * 帯は `content/voice.ts`、旅のしるべは旅程（`content/nordic.ts`）から出る。
 * 本番に出ていた「いま ジョージア・トビリシ」は、画面のほうが直ったあとも
 * 絵だけが焼いた日のまま止まっていたもの（`island-misses.md` #134）。
 * **焼き込みから出ていれば、撮り直すだけで正しくなる。**
 *
 * ## 枠の埋めかた
 *
 * 引き（島ぜんぶ）は**島の縦幅を画面の高さに合わせる**（`IsleStage` の
 * `wideSpan`）。縦に細い島を 630px の枠に丸ごと入れると横は 400px にしかならず、
 * **残り 800px が海だけ**になる。だから島を枠より大きく置いて、上下を枠で切る
 * （`app/css/hero.css` の `html[data-og]`）。切る量が偏らないように、
 * **島の陸そのものを測って枠の中央に合わせる。** 島の形は章で変わるので、
 * ここに座標を書かない。
 *
 * **どれだけ大きく置くかは `ogframe.mjs`。** 幅だけで決めていたら、丸い島の章
 * （アルバニア、9/28〜）で陸が枠の高さに届かず、上下に 167px ずつ海が余った。
 * いまは幅と高さの大きいほうを採る。計算をあちらへ切り出してあるのは、
 * **この道具は開くだけでブラウザを起こす**ので見張りから当てられないため。
 *
 * ## 顔は1人ずつ本物で
 *
 * `route.mjs` の `offline()` を通す。落としていないと全員 `ayato.webp` に
 * なり、**島の12人が全員そっくり同じ顔**で焼かれる（本番の og.png が
 * 実際にそうなっていた）。1枚でも落ちていたら撮らずに止まる——絵は出るので、
 * 見ただけでは気づけない。
 *
 * ## 絵に写るべき字を、絵と一緒に書き出す（`STAMP=`）
 *
 * 毎晩ひとりでに撮り直すために要る。**同じ入力で2回撮っても、絵のバイト列は
 * 毎回ちがう**（住人が歩き、波が動く。実測で 756,000画素のうち 4.1〜4.6% が
 * 入れ替わる）ので、「バイトが変わったら差し替える」だと**毎晩1枚ずつ
 * 意味のないコミットが積まる。** 見たいのは絵の揺れではなく、
 * **絵に写っている字が変わったかどうか**（何日目・どこ・帯・島の札）。
 *
 * `STAMP=<path>` を渡すと、その字だけを JSON で書き出す。**時刻は入れない**
 * ——入れると毎晩ちがう字になって、結局毎晩コミットすることになる。
 * いま配ってある `site/public/og.png` のぶんが `tools/sprites/og-stamp.json`
 * に入れてあり、`.github/workflows/rebake.yml` が毎晩それと突き合わせる。
 *
 * ## ブラウザの置き場
 *
 * この箱は `/opt/pw-browsers` に入っているが、**GitHub のランナーには無い。**
 * `CHROME=` で渡せるようにして、渡されなければ箱の置き場 →
 * `playwright-core` が入れた先（`chromium.executablePath()`）の順に探す。
 *
 * ## 日付をずらして撮る（`OG_NOW=`、対照のときだけ）
 *
 * 旅のしるべ（何日目・どこ）は**開いた日**で決まるので、日替わりで効くかは
 * 日をずらしてみないと分からない。`OG_NOW=2026-09-20` を渡すとブラウザの
 * 時計だけがその日になる。**本番では1度も渡さない。**
 *
 * **終了コード**: 0＝撮れて、対照も通った / 1＝撮れたが絵が島に見えない /
 * 2＝撮れなかった（島が出ない・顔が揃わない・対照が落ちた）。
 */
import { spawnSync } from "child_process";
import { existsSync, writeFileSync } from "fs";
import { chromium } from "playwright-core";
import { offline, offlineTally } from "./route.mjs";
import { fromRoot } from "./repo.mjs";
import { findStage } from "./stage.mjs";
import { isleHeight, framingFaults, LAND_W as FRAME_LAND_W } from "./ogframe.mjs";

/** 並列で作業するとき、エージェントごとに別のポートを使う。既定は 3000。 */
const PORT = process.env.PORT || "3000";
const OUT = process.env.OUT || "/tmp/og-new.png";
/** 絵に写るべき字の書き出し先。渡さなければ書かない */
const STAMP = process.env.STAMP || "";
/** 対照のときだけ渡す、ブラウザの中の「いま」。本番では渡さない */
const NOW = process.env.OG_NOW || "";
const W = 1200, H = 630;
/**
 * 島の陸を、枠の何割の幅に置くか。**ここは下限で、これだけでは決まらない。**
 *
 * 「丸い島はまるごと入る——こちらが決めなくてよい」と書いてあったのが外れた。
 * まるごと入った結果、9/28 にアルバニアの章へ移った翌晩から**上下に 167px ずつ
 * 海が余って**、毎晩の焼き直しが「海 70.2% / 陸 13.3%」で赤くなっている。
 * 決め方そのものは `ogframe.mjs` に移した（幅と高さの大きいほうを採る）。
 */
const LAND_W = Number(process.env.OG_LAND || FRAME_LAND_W);
/** 測るための、最初の高さ。ここから比で伸ばすので、値そのものに意味は無い */
const PROBE = 780;
/**
 * **撮りかたの版。撮りかたを変えたら1つ上げる。**
 *
 * 毎晩の差し替えは「**絵に写るべき字**が変わったか」で決めている（下の `STAMP=`）。
 * 字で見るのは正しい——絵のバイト列は毎晩4%入れ替わるので、そちらでは毎晩
 * 意味のないコミットが積まる。
 *
 * **ただし、字が変わらないまま絵だけ変わることがある**——撮りかたを直したとき。
 * 2026-10-12 に枠のへりのつなぎ目を直したが、字は1文字も変わらないので
 * `ognight.sh` は「字は前のままです。絵は据え置きます」で終わり、
 * **直した絵は永遠に配られないところだった**（`docs/island-misses.md` #226）。
 *
 * だから版を字と一緒に書き出して、同じ物差しで突き合わせる。
 * **上げ忘れると、その直しは配られない。**
 *
 * 1 … 字で差し替えるようにした（2026-10-11）
 * 2 … 枠のへりに島の水を敷き、波打ちぎわの帯を消した（2026-10-12。#226）
 * 3 … 表紙が遊ぶ島（`.gi-frame`）になった。島の絵がまるごと別物（2026-12-11。#1650）
 */
const SHOT = 3;

/** 枠ごと送られたぶんを、上の箱まで全部ゼロに戻す（ブラウザの中で走る） */
const unscroll = () => {
  for (let n = document.querySelector(".hero"); n; n = n.parentElement) {
    n.scrollTop = 0;
    n.scrollLeft = 0;
  }
  window.scrollTo(0, 0);
};

const bye = async (browser, code, msg) => {
  if (msg) console.error(msg);
  await browser.close();
  process.exit(code);
};

/**
 * ブラウザの実体。**箱の置き場を決め打ちにしない。**
 * この道具は毎晩 GitHub のランナーからも回るので、そちらには `/opt/pw-browsers` が無い。
 * 見つからなければ `playwright-core` が入れた先を聞く（`PLAYWRIGHT_BROWSERS_PATH` も
 * そこで効く）。**どこにも無ければ、黙って落ちずに 2 で止める。**
 */
const BOX = "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
let CHROME = process.env.CHROME || (existsSync(BOX) ? BOX : "");
if (!CHROME) {
  try {
    CHROME = chromium.executablePath();
  } catch (e) {
    console.error(`ブラウザが見つかりません（${BOX} も無い）: ${String(e.message || e)}`);
    process.exit(2);
  }
}
if (!existsSync(CHROME)) {
  console.error(`ブラウザが ${CHROME} にありません。CHROME= で渡すか、playwright-core で入れる`);
  process.exit(2);
}

const b = await chromium.launch({ executablePath: CHROME, args:["--no-sandbox"]});
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await offline(ctx);
/* **対照のときだけ、ブラウザの時計をずらす。** 旅のしるべは開いた日で
   決まるので、日替わりで効いているかはこれでしか見られない。
   `setFixedTime` は Date だけを止める（タイマーは走るので島は動いたまま）。 */
if (NOW) {
  await ctx.clock.setFixedTime(new Date(NOW));
  console.log(`対照: ブラウザの中の「いま」を ${NOW} にしています`);
}
const p = await ctx.newPage();
await p.addInitScript(() => localStorage.setItem("ayato-island-arrived", "1"));
await p.goto(`http://localhost:${PORT}/?gamemock=1`, { waitUntil: "domcontentloaded", timeout: 60000 });
await p.waitForTimeout(4500);

let S;
try {
  S = await findStage(p);
} catch (e) {
  await bye(b, 2, String(e.message || e));
}

/* ---- 遊ぶ島（`.gi-frame`）の撮りかた ---------------------------------------
   **章の島のように、陸を測って寄せない。** 遊ぶ島は枠の縦（`--gi-h`）で島の置き方まで
   解いてあり（`farLayout.ts`。枠の大きさが変わると `GameLive` が解き直す）、表紙の引きは
   島ぜんぶが1枚の枠に収まる。だから**枠を 1200x630 にするだけ**で、共有画像の構図になる。

   - 枠の縦は `--gi-h` で 630 に決める（既定は画面の 86%）。`html[data-og]` は立てない——
     あれは章の島の寸法（`hero.css`）で、看板や帯の大きさまで変えてしまい、
     遊ぶ島が看板を避けて解いた置き方とずれる
   - **止まった1枚（poster）を撮らない。** あれは住人のいない島で、キャラクターの顔が
     1枚も写らない。描き手が起きて（`data-live`）、住人が出てから撮る
   - 口は見本（`?gamemock=1`）。localhost でしか開かないので本番には効かない
     （`site/components/game/local.ts`）。**この道具は localhost を開く**ので足してよい */
/* 枠の縦。**630 ではなく 640。** 一言の板は、枠の縦が 640 から出る（これだけでは足りず、画面の縦も要る。下）
   （`hero.css` の「縦 640 未満は印」・`farLayout.ts` の表）。630 で解くと、小さい印しか
   出ず、帯の字が絵に写らない（2026-12-11 に実際そうなった）。下の 10px は撮る範囲の外 */
const FRAME_H = 640;

/* **画面の縦も 745。** 看板と一言の板の出し分けは枠の縦ではなく**画面の縦**で決まる
   （`hero.css`: 幅 1024 から、縦 744.18px 以下は印だけで一言の板が消える）。枠だけ 640 に
   しても、画面が 630 のままだと印のままだった（2026-12-11・2回目の撮り直しで確認）。
   撮る範囲は上の 1200x630 だけなので、画面が高くても絵は変わらない */
const VIEW_H = 745;

async function prepGame() {
  await p.setViewportSize({ width: W, height: VIEW_H });
  await p.addStyleTag({
    content: `.gi-frame,.gi-hold{--gi-h:${FRAME_H}px!important}${S.chrome}{display:none!important}`,
  });
  // 描き手を起こす（PC は自分で起きるが、待たずに）。起きたら島の外へ逃がす
  await p.mouse.move(W / 2, H / 2);
  const live = await p
    .waitForFunction(
      () => {
        const f = document.querySelector(".gi-frame");
        return !!(f && f.dataset.live);
      },
      null,
      { timeout: 60000 },
    )
    .then(() => true)
    .catch(() => false);
  if (!live) await bye(b, 2, "描き手が起きません（.gi-frame に data-live が立たない）。WebGL が使えないか、島の読み込みが落ちている");
  await p.mouse.move(W - 3, H - 3);
  /* **住人の顔を取りにいくのが落ち着くまで待つ。** 描き手が起きた直後（`data-live`）は
     島の絵がまだ最初の版で、住人もいない——実測で、起きてから 4.5 秒の絵は**住人の居ない
     別の絵**（冬の1枚）で、そのあとの絵が住人の居る本物だった。固定の秒数で待つと、
     混んだ晩にだけ前の絵を撮る。顔の頼みが1つ以上来て、1.5 秒増えなくなるまで見る */
  let lastAsked = -1;
  let still = 0;
  for (let i = 0; i < 80 && still < 3; i++) {
    await p.waitForTimeout(500);
    const asked = offlineTally()["キャラ"]?.asked ?? 0;
    still = asked > 0 && asked === lastAsked ? still + 1 : 0;
    lastAsked = asked;
  }
  // そこから、住人が歩き出して、枠の解き直し（ResizeObserver → rAF）が済むまで
  await p.waitForTimeout(3500);
  await p.evaluate(unscroll);
  await p.waitForTimeout(300);
  const g = await p.evaluate(() => {
    const f = document.querySelector(".gi-frame");
    const r = f.getBoundingClientRect();
    return { view: f.dataset.view || "", x: r.x, y: r.y, w: r.width, h: r.height, poster: getComputedStyle(document.querySelector(".gi-poster")).visibility };
  });
  if (process.env.OG_DEBUG) {
    // 画面に出ているものの一覧（撮れなかった晩に、何が写り込んでいるかを読むため）
    await p.screenshot({ path: "/tmp/og-debug.png", clip: { x: 0, y: 0, width: W, height: H } });
    const els = await p.evaluate(() => {
      const out = [];
      for (const n of document.querySelectorAll(".hero *")) {
        const r = n.getBoundingClientRect();
        const c = getComputedStyle(n);
        if (r.width < 4 || r.height < 4 || c.visibility === "hidden" || c.display === "none") continue;
        if (r.bottom < 0 || r.top > 700) continue;
        out.push(`${n.tagName.toLowerCase()}.${String(n.className?.baseVal ?? n.className).split(" ").slice(0, 3).join(".")} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} z${c.zIndex}`);
      }
      return out.slice(0, 120);
    });
    console.log("DEBUG 要素:\n" + els.join("\n"));
  }
  console.log(`島 ${S.kind}（${S.root}）  view ${g.view}  枠 ${Math.round(g.w)}x${Math.round(g.h)}（${Math.round(g.x)},${Math.round(g.y)}）  1枚の絵 ${g.poster}`);
  if (g.view !== "far") await bye(b, 2, `引き（far）ではありません（data-view=${g.view}）`);
  if (Math.abs(g.w - W) > 1 || Math.abs(g.h - FRAME_H) > 1 || Math.abs(g.x) > 1 || Math.abs(g.y) > 1) {
    await bye(b, 2, `枠が撮る範囲と合っていません: ${Math.round(g.w)}x${Math.round(g.h)} @ ${Math.round(g.x)},${Math.round(g.y)}（${W}x${FRAME_H} @ 0,0 のはず）`);
  }
  if (g.poster !== "hidden") await bye(b, 2, "止まった1枚が残っています（描き手の絵に替わっていない）");
}

if (S.kind === "game") {
  await prepGame();
} else {
/* 共有画像のための寸法に切り替える。**この印が立つのはここだけ。**
   本番のブラウザでは立たないので、画面の見た目は変わらない。 */
await p.evaluate(([isle, h]) => {
  const r = document.documentElement;
  r.setAttribute("data-og", "1");
  r.style.setProperty("--og-h", `${h}px`);
  r.style.setProperty("--og-isle", `${isle}px`);
  // 昼の色で撮る。時間帯で色が変わるので固定する
  r.setAttribute("data-time", "day");
}, [PROBE, H]);
await p.waitForTimeout(900);

/* **引きで撮る。** 共有画像は島ぜんぶが写っていないと何の島か分からない。
   PC の既定は「島に降り立った視点」（寄り）なので、明示的に引く。 */
const z = await p.$(S.zoom);
if (!z) await bye(b, 2, `引きに切り替える札（${S.zoom}）がありません`);
if ((await p.getAttribute(S.root, "data-cam")) !== "wide") {
  await z.click();
  await p.waitForTimeout(2500);
}
/* **押したあと、送られたぶんを戻す。**
   共有画像の枠（`.hero`）は `overflow: hidden` ＝ **それ自体が送れる箱**で、
   島はその枠より背が高い。押すものを画面へ入れようとしてブラウザが枠ごと
   送るので、そのままだと中身が丸ごと上へずれる（実測で看板の屋根が 75px 切れ、
   `window.scrollY` は 0 のままだったので**送られたことに気づけなかった**）。 */
await p.evaluate(unscroll);
await p.waitForTimeout(300);

// 隅の道具・案内・吹き出しは共有画像には要らない（島ごとに名前が違う。`stage.mjs`）
await p.addStyleTag({ content: `${S.chrome}{display:none!important}` });

/* **枠のうしろに、島と同じ水の色を敷く。**

   島の開いた水は、絵ではなく**島の層そのものの地の色**（`chain.css` の
   `.isle { background: var(--sea-deep) }`）。中の `<svg>` は陸と波打ちぎわ
   しか描いていないので、島の層が無いところには**何も塗られない。**

   いっぽう、この枠は島を左右にずらして撮る（`--og-shift-x`。陸をまん中へ
   寄せるため、最大 110px）。島の層は `overflow: hidden` なので、
   **ずらすと切り口も一緒に動いて、枠のへりに島の層の外側が出る。**
   実測（1200×630・引き・`dx = -101`）:

   | | 生きている面 | 撮るとき |
   | --- | --- | --- |
   | 島の層（`.isle`） | x 0 → 1200 | x **-101 → 1099** |
   | 島の絵（`.isle-svg`） | x -140 → 1340 | x -241 → 1239（1099 で切られる） |
   | 枠の右はし（1150, 300）に居るもの | `svg.isle-svg` | **`SECTION.hero`** |

   出ていたのは `--page-bg`（濃い青）で、**島の水が青かったあいだは
   見えなかった。** 水が翡翠になった日から、右 8% が青い帯として写った。

   `overflow: visible` にしても直らない（試した）——`<svg>` に地は無いので、
   広げても透けるだけ。**塗るしかない。** 色は島の層から読む——
   `var(--sea-deep)` と書くと、島の色を持っているのは `.isle` のほうなので
   （`data-theme`）、枠では既定の青（#0d87de）に解決される。実際それで
   「青が青に変わる」だけだった。

   波打ちぎわの帯（`.isle-shore`）も消す。あれは**島の水をページの地へ
   溶かす**ためのもので、1枚の絵には「下のページ」が無い。残すと、
   底の 27px だけが青へ寄って、やはり島の層のへりで切れる。 */
const water = await p.evaluate((sel) => {
  const n = document.querySelector(sel);
  const bg = getComputedStyle(n).backgroundColor;
  // 透明なら、島が持っている水の色を直に聞く（島の作りが変わったときの逃げ道）
  if (bg && !/^rgba\(0, 0, 0, 0\)$|^transparent$/.test(bg)) return bg;
  return getComputedStyle(n).getPropertyValue("--sea-deep").trim();
}, S.root);
if (water) {
  await p.addStyleTag({
    content: `html[data-og] .hero{background:${water}!important}` +
      (S.shore ? `html[data-og] ${S.shore}{display:none!important}` : ""),
  });
} else {
  console.error("島の水の色が読めませんでした。枠のへりに地が出るかもしれません");
}
await p.waitForTimeout(1200);

/* 島の陸を測る。**座標も倍率も書かない。**
   島の形（縦横・カメラの寄せ先）は章で変わるので、そのたびに測り直す。 */
const measure = async () =>
  p.evaluate((sels) => {
    for (const s of sels) {
      const n = document.querySelector(s);
      if (!n) continue;
      const r = n.getBoundingClientRect();
      if (r.width > 40 && r.height > 40) return { sel: s, x: r.x, y: r.y, w: r.width, h: r.height };
    }
    return null;
  }, S.land ?? []);

let land = await measure();
if (!land) {
  await bye(b, 2, `島の陸（${(S.land ?? []).join(" / ")}）が見つかりません。` +
    `島の絵の class が変わったなら tools/sprites/stage.mjs の STAGES に足す`);
}
/* 測った箱から、島を置く高さを出す。**決まりは `ogframe.mjs`。**
   幅で決めた大きさと、高さで決めた大きさの大きいほう——縦に細い島は幅で
   決まって前と変わらず、丸い島だけ高さまで伸びる。 */
const fit = isleHeight(land, { probe: PROBE, landW: LAND_W });
const isle = fit.isle;
await p.evaluate((v) => document.documentElement.style.setProperty("--og-isle", `${v}px`), isle);
await p.evaluate(unscroll);
await p.waitForTimeout(1200);
land = await measure();
if (!land) await bye(b, 2, "島の陸が、大きさを決め直したあとに見つかりません");
/* 寄せるのは、はみ出した陸のぶんだけ。**海の外まで送らない**——島の絵は
   画面より各辺 140px だけ広く描いてある（`SCENE_PAD`）ので、それ以上ずらすと
   端に地の色が出る。 */
const clamp = (v, lim) => Math.max(-lim, Math.min(lim, v));
const dx = clamp(W / 2 - (land.x + land.w / 2), 110);
const dy = clamp(H / 2 - (land.y + land.h / 2), 260);
await p.evaluate(([x, y]) => {
  const r = document.documentElement;
  r.style.setProperty("--og-shift-x", `${x}px`);
  r.style.setProperty("--og-shift", `${y}px`);
}, [dx, dy]);
await p.evaluate(unscroll);
await p.waitForTimeout(700);
const scrolled = await p.evaluate(() => {
  let n = document.querySelector(".hero");
  const out = [];
  for (; n; n = n.parentElement) if (n.scrollTop || n.scrollLeft) out.push(`${n.tagName}.${n.className}`);
  if (window.scrollY || window.scrollX) out.push("window");
  return out;
});
if (scrolled.length) await bye(b, 2, `送られたままの箱があります: ${scrolled.join(" / ")}`);

const after = await p.evaluate((sel) => {
  const r = document.querySelector(sel).getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
}, land.sel);
console.log(
  `島 ${S.kind}（${S.root}）  cam ${await p.getAttribute(S.root, "data-cam")}  枠 ${W}x${H}  ` +
    `島を置いた高さ ${isle}px（${fit.by}で決定${fit.capped ? "・止めに当たり" : ""}）  ` +
    `島の陸 ${Math.round(after.w)}x${Math.round(after.h)}（${land.sel}）  ` +
    `寄せ ${dx.toFixed(0)},${dy.toFixed(0)}`,
);
/* 置いたあとの陸の箱が、**枠として成り立っているか。**
   細すぎる（止めに当たった）・広すぎる（左右から海が消える）・
   枠を埋めていない（上下に海が余る）を、撮る前に言う。
   画素で見るのは `ogcheck.py` のほうで、こちらは箱でしか言えないぶん。 */
const framing = framingFaults(after, { landW: LAND_W, frame: { w: W, h: H } });
if (framing.length) {
  await bye(b, 2, `島の置き方が枠に合っていません: ${framing.join(" / ")}`);
}

}

/* **看板と帯が、枠の中にまるごと入っているか。**
   紙と浜の砂はほとんど同じ色なので、**画素では板の有無を見分けられない**
   （砂だけの絵が「板 3.2%」と出た）。要素の箱で見るのはここしかない。
   実際、島を上へずらした回に看板の屋根が 75px 切れていた。 */
const musts = { 看板: ".hero-logo-full", 帯: ".hero-say" };
const cut = await p.evaluate(([m, w, h]) => {
  const out = [];
  for (const [name, sel] of Object.entries(m)) {
    const n = document.querySelector(sel);
    if (!n) { out.push(`${name}（${sel}）が画面にいません`); continue; }
    const r = n.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) { out.push(`${name} の大きさが ${Math.round(r.width)}x${Math.round(r.height)}`); continue; }
    if (r.x < -0.5 || r.y < -0.5 || r.right > w + 0.5 || r.bottom > h + 0.5) {
      out.push(`${name} が枠からはみ出しています（${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}）`);
    }
  }
  return out;
}, [musts, W, H]);
if (cut.length) await bye(b, 2, cut.join(" / "));

/* **顔が1枚でも既定の絵に落ちていたら、出さない。**
   落ちても絵は出るので、撮った写真を見ても「そういう顔」にしか見えない。
   本番の og.png は、これで12人が全員おなじ顔のまま配られていた。 */
const tally = offlineTally();
/* **種類を1つに絞らない。** キャラだけ数えていると、島が住人のアイコン
   （lh3）を出すようになった日に、そちらが全部 `ayato.webp` に落ちても
   気づけない。**きかれた種類はぜんぶ、本物で返せていること。** */
const short = Object.entries(tally).filter(([, t]) => t.real < t.asked);
console.log(
  `顔 ${Object.entries(tally).map(([k, t]) => `${k} 本物 ${t.real}/${t.asked}`).join(" / ") || "きかれていません"}`,
);
if ((tally["キャラ"]?.asked ?? 0) === 0) {
  await bye(b, 2, "島がキャラクターの絵を1枚もきいてきません（島が出ていないか、差し替えが効いていない）");
}
if (short.length) {
  await bye(b, 2,
    `顔が ${short.map(([k, t]) => `${k} ${t.asked - t.real}枚`).join(" / ")} 足りません` +
      `（既定の絵に落ちています）。python3 tools/sprites/chars.py と avatars.py を先に回す`);
}

/* **絵に写るべき字を、絵と一緒に取っておく。**
   毎晩ひとりでに撮り直すときの「変わったか」の判定に使う。絵そのものは
   撮るたびに 4% の画素が入れ替わるので（住人が歩き、波が動く）、
   バイト列では「変わった」が毎晩立つ。見たいのはそこではない。

   拾うのは**場所を名指しした4つだけ**で、「枠に写っている字ぜんぶ」にはしない。
   島の札は枠のふちに半分だけ写っているものがあり、測りが1px動くと出たり
   入ったりする＝**意味のない撮り直しが毎晩立つ。** 札は枠に入っているかを
   問わず、島が持っているぶんを DOM の順で全部書く。 */
const stamp = await p.evaluate(([root, markSel]) => {
  const flat = (v) => (v || "").replace(/\s+/g, " ").trim();
  /* 行ごとに割って読めるようにする。**`innerText` は使わない**——あれは
     折り返しの位置で改行が入るので、枠の幅を 1px 変えただけで字が変わる。 */
  const lines = (sel) => {
    const n = document.querySelector(sel);
    if (!n) return null;
    const kids = [...n.querySelectorAll("b, i, em")].map((k) => flat(k.textContent)).filter(Boolean);
    return kids.length ? kids.join(" / ") : flat(n.textContent);
  };
  const isle = document.querySelector(root);
  return {
    // 遊ぶ島の枠は色の持ち替えの印を持たない。1枚の絵の置き場（`/game/poster/<島>-wide.webp`）から読む
    島: isle?.getAttribute("data-theme") || /\/poster\/([^/]+?)-(?:phone|wide)\./.exec(document.querySelector(".gi-poster img")?.getAttribute("src") || "")?.[1] || "",
    /* 島の絵の版（表紙の止まった1枚の道に付く中身の指紋。焼き直すと替わる）。字が同じでも、島の置き場や版が替わった夜は撮り直す
       （2026-12-19 に全員を新しい版の島へ替えたあとも、共有の画は前の版の島のまま残っていた） */
    島の版: /\?v=([0-9a-z]+)/.exec(document.querySelector(".gi-poster img")?.getAttribute("src") || "")?.[1] || "",
    看板: lines(".hero-logo"),
    帯: lines(".hero-say"),
    // 旅が終われば要素ごと消える。**消えたことも「変わった」**なので null で残す
    旅: lines(".htrip"),
    // 札は見えている名前だけ。中の説明まで入れると、絵に写らない字の書き換えで
    // 撮り直しが立つ（1枚 540KB のコミットが、絵は同じまま積まる）
    札: [...document.querySelectorAll(markSel)].map((n) =>
      flat(n.querySelector("b")?.textContent ?? n.textContent),
    ),
  };
}, [S.root, S.mark]);
console.log(`字 ${JSON.stringify(stamp, null, 0)}`);
if (STAMP) {
  /* **時刻を入れない。** 入れた瞬間、毎晩ちがう字になって毎晩コミットが積まる。
     人が読んで何のファイルか分かるように、先頭に1行だけ説明を置く。 */
  writeFileSync(
    STAMP,
    JSON.stringify(
      {
        これは: "いま配ってある site/public/og.png に写っている字と、撮りかたの版。毎晩 rebake.yml がこれと突き合わせて、変わっていたら絵を差し替える。手で書き換えない（tools/sprites/og.mjs が書く）",
        撮りかた: SHOT,
        ...stamp,
      },
      null,
      2,
    ) + "\n",
    "utf-8",
  );
  console.log(`書いた ${STAMP}`);
}

await p.screenshot({ path: OUT, clip: { x: 0, y: 0, width: W, height: H } });
console.log(`書いた ${OUT}  ${W}x${H}`);

await b.close();

/* 撮っただけでは「島が写っている」ことにならない。**判定は別の道具に任せて、
   終了コードだけを読む**（#132 の決めごと1: 名指しした側が回す）。 */
const judge = spawnSync("python3", [fromRoot("tools/sprites/ogcheck.py"), OUT], { stdio: "inherit" });
process.exit(judge.status === 0 ? 0 : judge.status === 1 ? 1 : 2);
