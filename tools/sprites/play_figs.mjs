/**
 * **遊び方の面（`/play`）の図21枚を、実際のゲームの画面の撮影から焼く。**（`docs/island-game-v4-screens.md` VU-39）
 *
 *   SPORT=4323 node tools/sprites/play_figs.mjs                    # 21枚ぜんぶ撮って焼く
 *   SPORT=4323 FIGS=gourmet,photo,pet,studio node tools/sprites/play_figs.mjs   # 選んだ図だけ撮り直す
 *
 * 書き出し（`tools/build.sh <番号>`）を `python3 -m http.server <SPORT> --bind 127.0.0.1` で配ってから回す。
 * 開発サーバーは使わない。全部で数分（受入の撮影の全場面 約31分の一部だけを撮る）。
 *
 * ## 1つの台本に、置き場と撮り方を持つ
 *
 * 図の置き場（id）は `site/components/game/v4/play4.ts` の `play4Figs()`（頭の1枚・章・節の順に21個）。
 * このファイルの `FIGS` が、置き場ごとに**どの端末・どの遊ぶ人で、どう操作して撮るか**を持つ。撮るのは受入の撮影の道具
 * （`tools/sprites/game_tour.mjs`）で、ここは `SCRIPT=` でその台本になる（`SCENES`・`DEVICES` を渡す。操作の名前は
 * game_tour の表のまま）。本物の Ver.4 の口を手元の記憶の DB で動かすので、数・断る理由は本番と同じ式で出る。
 * 置き場と `FIGS` が1対1でなければ、撮らずに 2 で落ちる。
 *
 * 画面を作り直したら、**同じ道具を同じ置き場で回し直す**（`FIGS=<id>` で絞れる）。施設の画面がまだ前の形の図
 * （下の `now` 付きの行。2026-12-15 に飲食店・塔・ペットの家・編集所の画面が入り、いまは1つも無い）は、その画面が入ると
 * 撮り方が板を開く形に替わるので、入ったあとに回し直す（表の右の列に出る）。
 *
 * ## 焼き方（いまのサイトの画像の決まり）
 *
 * - 縦持ち: 390×844 を 2 倍で撮り、`site/app/play/figs.ts` の `FIG_PHONE`（幅 600）に縮めて webp（質 `QUALITY`）。
 *   面では幅 240px までの枠に出すので、前の遊び方の画面の写しと同じ重さの帯（1枚 30〜80KB）に収める
 * - 頭の1枚: 広い画面（1280×800）を `FIG_HERO` の寸法で webp
 * - 置き場は `site/public/play/fig/<id>.webp`。面は在る図だけを出す（`site/app/play/figs.ts` の `hasFig`）
 *
 * ## 守ること
 *
 * - キャラクターの絵（視聴者さんの姿）は、この箱では代わりの絵で写る（受入の撮影のように本番から中継しない。`CHAR_RELAY=off`）。
 *   **住人が主役の図にしない**（場面は施設・板・島の引き）
 * - 図の中に内部の言い方（VU-8）や数の崩れ（undefined・NaN）を写さない。焼いたら一覧（`OUT/contact.png`）で目で見る
 * - `playwright install` を走らせない・`playwright-core` の版を上げない（game_tour と同じ読み方）
 *
 * 終了コード: 0=全部焼けた / 1=撮れなかった図がある（焼けたものは置く） / 2=回せない（配りが無い・台本と置き場が合わない）
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { fromRoot, mainRoot, repoPath } from "./repo.mjs";

/* ============================================================================================ 台本 */

/** 端末。縦持ちは 390×844 を2倍、広い画面は 1280×800 を等倍（game_tour の `DEVICES` と同じ形） */
export const DEVICES = [
  {
    id: "phone",
    label: "スマホ（図）",
    iphone: true,
    ctx: { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    dpr: 2,
  },
  { id: "pc", label: "PC（図）", ctx: { viewport: { width: 1280, height: 800 } }, dpr: 1 },
];

/**
 * 遊ぶ人の状態。`new` は書類の無い人（初めて降りた人）。`rich` は、game_tour の既存の人（Ver.3 で旅・料理・ペットを
 * 遊んでいた人を移行した書類）の島民レベルを、5つの趣味が全部開く段の2つ上まで上げ、選ぶ段で美食家を選び、物語の第1話を終えた人。
 * 図は趣味の画面を開いた形で見せたいので、まだ開いていない札の図にしない（段の数は口の式 `level.ts` から引く）
 */
export const STATES = [
  { id: "new", label: "新規" },
  {
    id: "rich",
    label: "5つの趣味が開いた人",
    from: "existing",
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      /* 読むのは game_tour が島の定義を読んだあと（`@/…`・拡張子の無い import の受け口が付いている） */
      const L = await import(pathToFileURL(repoPath("functions", "src", "game", "v4", "level.ts")).href);
      let lv = 1;
      while (L.stageOf(lv) < L.STAGES.length && lv < 99) lv++;
      const at = lv + 2;
      const xp = L.levelFloor(at) + Math.round((L.levelFloor(at + 1) - L.levelFloor(at)) * 0.4);
      return {
        ...doc,
        residentXp: xp,
        hobbies: { ...doc.hobbies, gourmet: { at: now, by: "choice" }, photo: { at: now, by: "level" }, pet: doc.hobbies?.pet ?? { at: now, by: "level" } },
        xp: { ...doc.xp, gourmet: doc.xp?.cook ?? 0, photo: doc.xp?.pet ?? 0 },
        /* 美食家で手に入れた動画素材（`v:<料理>:<星>`）。ショート編集所の図に、選べる素材の格子が写る（空の編集所を図にしない） */
        bag: { ...doc.bag, "v:byrek:3": 2, "v:sufllaqe:2": 1, "v:qofte:1": 1 },
        /* 物語は第1話を終え、第2話の乗り場まで来たところ（次はタカシおじさんと話す。物語の図はその会話） */
        story: { ...doc.story, done: { ...doc.story?.done, c1: now - 3_600_000, "c2:go:busstop": now - 60_000 } },
      };
    },
    /**
     * 島の書類に、みんなで建てた名所を2つ置く（建つ順の頭から。`coop.ts` が開いた時刻を `open` に入れるのと同じ形）。
     * 塔の図が「まだ、遠くに何も見えない」の空の画面にならず、島の全景にも建った名所が写る
     * @param {object} db 偽の置き場（game_tour の `makeDb`）
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      const P = await import(pathToFileURL(repoPath("functions", "src", "game", "v4", "photo.ts")).href);
      const C = await import(pathToFileURL(repoPath("functions", "src", "game", "v4", "chapter.ts")).href);
      const open = Object.fromEntries(P.landmarks4().slice(0, 2).map((m) => [m.plot.id, now - 86_400_000]));
      await db.doc(`gameIsland/${C.CHAPTER4}`).set({ open });
    },
  },
];

/**
 * **図の置き場ごとの撮り方。** `device`・`state`（上の `STATES`）・`do`（game_tour の操作。最後に `shot` を1回）。
 * `fresh` は島を開き直してから撮る。
 *
 * `now` は、施設の画面がまだ前の形のあいだの撮り方（`on` が真のあいだだけ `do` の代わりに使う）。検証用の画面は
 * 内部の数と言い方を出す（VU-8・VU-12）ので図にせず、島の上の建物の前に立った姿を撮る。画面が入れば `on` を偽にし、
 * 同じ道具を回し直すだけで `do`（板を開いて撮る）に替わる。いまの行は全部 `do` で撮る
 */
export const FIGS = [
  /*
   * 頭の1枚: 広い画面で、島の中から引いた全景（歩いている島の画面のまま、真ん中から引く）。
   * 表紙の全景（`far`）はロゴと「島を歩く」が写るので使わない
   */
  { id: "hero", device: "pc", state: "rich", do: [["peek", "island:center", 0.07], ["wait", 2500], ["shot"]] },
  /* はじめかた: 初めて降りた直後。案内鳥が話しかけてくる（VU-41）。降りた直後にしか出ないので、島を開き直して字が出そろうまで待つ */
  { id: "start", device: "phone", state: "new", fresh: true, do: [["wait", 4500], ["shot"]] },
  /* 歩きかた: 広場の売店の前に立つ。上の帯・右の HUD・左下のスティック・右下の決めるボタン */
  { id: "walk", device: "phone", state: "rich", do: [["peek", "place:store"], ["wait", 2200], ["shot"]] },
  { id: "menu", device: "phone", state: "rich", do: [["menu"], ["wait", 900], ["shot"]] },
  /* 5つの趣味: 旅歩きの画面の習熟度の札 */
  { id: "hobby", device: "phone", state: "rich", do: [["board", "hobby:travel"], ["wait", 1200], ["shot"]] },
  { id: "travel", device: "phone", state: "rich", do: [["board", "travel"], ["wait", 1200], ["shot"]] },
  { id: "cook", device: "phone", state: "rich", do: [["board", "cook"], ["wait", 1200], ["shot"]] },
  /* 飲食店・塔・ペットの家: 施設の画面（全画面）。検証用の画面（`*Bench.tsx`）は図にしない（VU-12） */
  { id: "gourmet", device: "phone", state: "rich", do: [["board", "gourmet"], ["wait", 1200], ["shot"]] },
  { id: "photo", device: "phone", state: "rich", do: [["board", "photo"], ["wait", 1200], ["shot"]] },
  { id: "pet", device: "phone", state: "rich", do: [["board", "pet"], ["wait", 1200], ["shot"]] },
  /* 図鑑: クッキングの画面の図鑑の札（料理の絵の格子） */
  { id: "book", device: "phone", state: "rich", do: [["board", "hobby:cook:book"], ["wait", 1400], ["shot"]] },
  /* 島クエスト: 旅歩きの画面の島クエストの札 */
  { id: "coop", device: "phone", state: "rich", do: [["board", "hobby:travel:quest"], ["wait", 1200], ["shot"]] },
  { id: "level", device: "phone", state: "rich", do: [["board", "level"], ["wait", 1200], ["shot"]] },
  { id: "daily", device: "phone", state: "rich", do: [["board", "daily"], ["wait", 1200], ["shot"]] },
  { id: "bag", device: "phone", state: "rich", do: [["board", "bag"], ["wait", 1200], ["shot"]] },
  { id: "shop", device: "phone", state: "rich", do: [["board", "store"], ["wait", 1200], ["shot"]] },
  /* 市場: 手元の DB には、ほかの人の出品が無い。自分の品を売りに出す札（持ち物の格子）を撮る */
  { id: "market", device: "phone", state: "rich", do: [["board", "market"], ["wait", 1200], ["tab", "売りに出す"], ["wait", 900], ["shot"]] },
  /*
   * ショート編集所: 板の名前（`Board4`）を持たず、島の施設の戸口だけから開く全画面（VU-16・VU-60）。
   * 戸口（島の定義の遊び場 `seedShed`）の前へ降ろし、決めるボタン「ショート編集所に入る」で入る
   */
  { id: "studio", device: "phone", state: "rich", do: [["near", "seedShed"], ["wait", 1500], ["press", "ショート編集所"], ["wait", 2500], ["shot"]] },
  { id: "wear", device: "phone", state: "rich", do: [["board", "wear"], ["wait", 1400], ["shot"]] },
  /* 物語: 物語の NPC と話す（会話の板・名前の札・顔の絵）。はじめかたの図（案内鳥）と重ねない。住人は主役にしない */
  { id: "story", device: "phone", state: "rich", do: [["peek", "npc:takashi"], ["wait", 1500], ["press", "話す"], ["wait", 3500], ["shot"]] },
  /* 島の地区: 縦持ちで、島の中から引いた全景（新市街・バザール・旧市街が1枚に入る引き。表紙の全景は使わない） */
  { id: "district", device: "phone", state: "rich", do: [["peek", "island:center", 0.06], ["wait", 2500], ["shot"]] },
];

/** その図をいまどう撮るか（施設の画面がまだ前の形なら `now`） */
const stepsOf = (f) => (f.now?.on ? f.now.do : f.do);

/** game_tour に渡す静止画の台本（場面の id は `fig-<置き場>`。状態は図ごとに1つ） */
export const SCENES = FIGS.map((f) => ({ id: `fig-${f.id}`, label: `遊び方の図 ${f.id}`, states: [f.state], fresh: f.fresh, do: stepsOf(f) }));

/** webp の質（前の遊び方の画面の写しと同じ。面では幅 240px までで出す） */
const QUALITY = 70;
/** 頭の1枚の質（面の幅いっぱいに出るので、少し上げる） */
const QUALITY_HERO = 74;

/* ============================================================================================ 道具 */

const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? "").href;

/** sharp は site の依存。worktree に無ければ本体の clone から借りる */
function loadSharp() {
  for (const base of [repoPath("site") + "/", join(mainRoot(), "site") + "/"]) {
    try {
      return createRequire(base)("sharp");
    } catch {
      /* 次へ */
    }
  }
  console.error("play_figs: sharp が見つかりません（site で npm ci を1回通す）");
  process.exit(2);
}

async function main() {
  const port = process.env.SPORT;
  const origin = (process.env.ORIGIN || (port ? `http://127.0.0.1:${port}` : "")).replace(/\/$/, "");
  if (!origin) {
    console.error("play_figs: SPORT（配りの番号）か ORIGIN を渡してください");
    process.exit(2);
  }
  const { play4Figs } = await import(pathToFileURL(repoPath("site", "components", "game", "v4", "play4.ts")).href);
  const { FIG_PHONE, FIG_HERO } = await import(pathToFileURL(repoPath("site", "app", "play", "figs.ts")).href);
  const slots = play4Figs().map((f) => f.id);
  const mine = FIGS.map((f) => f.id);
  const lack = slots.filter((id) => !mine.includes(id));
  const extra = mine.filter((id) => !slots.includes(id));
  if (lack.length || extra.length || new Set(mine).size !== mine.length) {
    console.error(`play_figs: 台本と図の置き場が合わない（撮り方の無い置き場: ${lack.join(",") || "なし"} / 置き場の無い撮り方: ${extra.join(",") || "なし"}）`);
    process.exit(2);
  }
  const want = (process.env.FIGS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const unknown = want.filter((id) => !mine.includes(id));
  if (unknown.length) {
    console.error(`play_figs: 知らない図 ${unknown.join(",")}（${mine.join("・")}）`);
    process.exit(2);
  }
  const figs = want.length ? FIGS.filter((f) => want.includes(f.id)) : FIGS;

  const OUT = fromRoot(process.env.OUT || "out/play_figs");
  const DEST = repoPath("site", "public", "play", "fig");
  mkdirSync(DEST, { recursive: true });
  const sharp = loadSharp();

  /* 端末×状態ごとに1回ずつ game_tour を回す（島は1回起こせば、場面ごとに閉じて戻る） */
  const groups = new Map();
  for (const f of figs) {
    const k = `${f.device}-${f.state}`;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(f);
  }
  const rows = [];
  for (const [k, list] of groups) {
    const out = join(OUT, k);
    rmSync(out, { recursive: true, force: true });
    const r = spawnSync(process.execPath, ["--no-warnings", fromRoot("tools/sprites/game_tour.mjs")], {
      stdio: "inherit",
      env: {
        ...process.env,
        ORIGIN: origin,
        SCRIPT: "tools/sprites/play_figs.mjs",
        DEVICES: list[0].device,
        STATES: list[0].state,
        SCENES: list.map((f) => `fig-${f.id}`).join(","),
        VIDEOS: "none",
        OUT: out,
        /* 公開の面に焼く図には、本番から中継した視聴者さんのキャラクターの絵を入れない（中継は受入の撮影だけ。`route.mjs` の `relayChars`） */
        CHAR_RELAY: "off",
      },
    });
    if (r.status === 2) {
      console.error(`play_figs: ${k} の撮影が回せなかった（game_tour が 2 で落ちた）`);
      process.exit(2);
    }
    for (const f of list) {
      const png = join(out, `${k}-fig-${f.id}.png`);
      if (!existsSync(png)) {
        rows.push({ id: f.id, ok: false, why: "撮れなかった（game_tour の表を見る）" });
        continue;
      }
      const size = f.device === "pc" ? FIG_HERO : FIG_PHONE;
      const dest = join(DEST, `${f.id}.webp`);
      const was = existsSync(dest) ? statSync(dest).size : 0;
      const buf = await sharp(readFileSync(png))
        .resize(size.w, size.h, { fit: "cover", position: "top", kernel: "lanczos3" })
        .webp({ quality: f.device === "pc" ? QUALITY_HERO : QUALITY })
        .toFile(dest);
      rows.push({ id: f.id, ok: true, kb: buf.size / 1024, was: was / 1024, now: f.now?.on ? f.now.why : "" });
    }
  }
  console.log("\n| 図 | 焼けたか | 重さ | 前の重さ | 撮り直すとき |\n| --- | --- | --- | --- | --- |");
  for (const r of rows) {
    console.log(`| ${r.id} | ${r.ok ? "焼けた" : `× ${r.why}`} | ${r.ok ? `${r.kb.toFixed(1)}KB` : "-"} | ${r.was ? `${r.was.toFixed(1)}KB` : "-"} | ${r.now ?? ""} |`);
  }
  const ok = rows.filter((r) => r.ok);
  console.log(`\nplay_figs: ${ok.length}/${rows.length} 枚を ${DEST} に焼いた（計 ${ok.reduce((s, r) => s + r.kb, 0).toFixed(0)}KB）。一覧の画は ${OUT}/<端末>-<状態>/contact.png`);
  process.exit(ok.length === rows.length ? 0 : 1);
}

if (isMain) await main();
