/**
 * **遊び方の面（`/play`）の画面の写しを、実際のゲームの画面の撮影から焼く。**（`docs/island-game-v4-screens.md` VU-39。
 * 決定の記録 0114）
 *
 *   SPORT=4323 node tools/sprites/play_figs.mjs                    # ぜんぶ撮って焼く
 *   SPORT=4323 FIGS=gourmet,photo,pet,studio node tools/sprites/play_figs.mjs   # 選んだ図だけ撮り直す
 *
 * 書き出し（`tools/build.sh <番号>`）を `python3 -m http.server <SPORT> --bind 127.0.0.1` で配ってから回す。
 * 開発サーバーは使わない。全部で数分（受入の撮影の全場面 約31分の一部だけを撮る）。
 *
 * ## 1つの台本に、置き場と撮り方を持つ
 *
 * 図の置き場（id）は `site/components/game/v4/play4.ts` の `play4Figs()`（章・節の順）。
 * このファイルの `FIGS` が、置き場ごとに**どの端末・どの遊ぶ人で、どう操作して撮るか**を持つ。撮るのは受入の撮影の道具
 * （`tools/sprites/game_tour.mjs`）で、ここは `SCRIPT=` でその台本になる（`SCENES`・`DEVICES` を渡す。操作の名前は
 * game_tour の表のまま）。本物の Ver.4 の口を手元の記憶の DB で動かすので、数・断る理由は本番と同じ式で出る。
 * 置き場と `FIGS` が1対1でなければ、撮らずに 2 で落ちる。
 *
 * 画面を作り直したら、**同じ道具を同じ置き場で回し直す**（`FIGS=<id>` で絞れる）。描いた挿し絵（`site/public/play/art/`）は
 * ここでは作らない（`tools/game/play_art.py`）。
 *
 * ## 焼き方（いまのサイトの画像の決まり）
 *
 * - 縦持ち 390×844 を 2 倍で撮り、`site/app/play/figs.ts` の `FIG_PHONE`（幅 600）に縮めて webp（質 `QUALITY`）。
 *   面では幅 230px までの枠に出すので、1枚 20〜60KB に収める
 * - 置き場は `site/public/play/fig/<id>.webp`。面は在る図だけを出す（`site/app/play/figs.ts` の `hasFig`）
 *
 * ## 守ること
 *
 * - **主人公のほかの人（住人・歩いているほかの人と、その人のペット）を写さない。** この箱にはキャラクターの絵が無く、
 *   前は全員が配信者と同じ絵か無地の人形で写って、**同じ人が3人重なって立つ図**になっていた（オーナー 2026-12-22
 *   「キャラクターがダブってたりとか、汚い」）。絵の中継先を、つながらない番地（`NOBODY`）にする。絵が届かない人を
 *   描き手は出さない（`route.mjs` の `relayChars` の 404 と同じ）。物語の人（NPC）は、サイトの絵なのでそのまま写る
 * - 見せたいものを真ん中に。空の画面（材料が無い・何も入っていない）を図にしない（`life` の状態がそのための持ち物）
 * - 図の中に内部の言い方（VU-8）や数の崩れ（undefined・NaN）を写さない。焼いたら一覧（`OUT/contact.png`）で目で見る
 * - `playwright install` を走らせない・`playwright-core` の版を上げない（game_tour と同じ読み方）
 *
 * 終了コード: 0=全部焼けた / 1=撮れなかった図がある（焼けたものは置く） / 2=回せない（配りが無い・台本と置き場が合わない）
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { fromRoot, mainRoot, repoPath } from "./repo.mjs";

/* ============================================================================================ 台本 */

/** 端末。縦持ちの 390×844 を2倍（game_tour の `DEVICES` と同じ形） */
export const DEVICES = [
  {
    id: "phone",
    label: "スマホ（図）",
    iphone: true,
    ctx: { viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    dpr: 2,
  },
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
        /* 物語は第1話を終えたところ（次は乗り場のタカシおじさんと話す。物語の図はその会話） */
        story: { ...doc.story, done: { ...doc.story?.done, c1: now - 3_600_000 } },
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
  {
    id: "life",
    label: "島のくらしに慣れた人（図）",
    from: "existing",
    /**
     * `rich` に、図が空にならないだけの持ち物・レシピ・図鑑・編集中の素材を足す（`rich` は受入の撮影も使うので触らない）。
     * 品の名前は口の表（`cook.ts` の `RECIPES4`・`catalog.ts`）から引く
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      const at = STATES.find((s) => s.id === "rich");
      const d = await at.patch(doc, now);
      const C = await import(pathToFileURL(repoPath("functions", "src", "game", "v4", "cook.ts")).href);
      const P = await import(pathToFileURL(repoPath("functions", "src", "game", "v4", "photo.ts")).href);
      /* 建っている2つの名所（`rich` の `seed`）の布を外し終えておく。外していないと、展望の塔から何も見えない */
      const land = Object.fromEntries(P.landmarks4().slice(0, 2).map((m) => [`landmark:${m.plot.id}`, now - 3_600_000]));
      const Q = await import(pathToFileURL(repoPath("functions", "src", "game", "v4", "quiz.gen.ts")).href);
      /* 料理通りの席には、受け取った料理だけが出る。ひととおり受け取っておく（同じ写真が並ぶ・全席準備中の図にしない） */
      const dine = Object.fromEntries(Q.QUIZ_DISHES4.map((x) => [`dish:${x.id}`, now - 7_200_000]));
      const have = C.RECIPES4.slice(0, 10);
      const foods = {};
      for (const [i, r] of have.entries()) for (const f of Object.keys(r.uses)) foods[`m:${f}`] ??= 3 + ((i * 5) % 7);
      const dishes = Object.fromEntries(have.slice(0, 7).map((r, i) => [`d:${r.id}:${(i % 3) + 1}`, 1 + (i % 3)]));
      const seen = Object.fromEntries(have.map((r, i) => [`d:${r.id}`, now - (i + 2) * 86_400_000]));
      const best = Object.fromEntries(have.map((r, i) => [`d:${r.id}`, 1 + ((i + 1) % 3)]));
      return {
        ...d,
        recipes: have.map((r) => r.id),
        story: { ...d.story, done: { ...d.story.done, ...land, ...dine } },
        cooked: { ...d.cooked, ...Object.fromEntries(have.map((r, i) => [r.id, 2 + ((i * 3) % 9)])) },
        dex: { ...d.dex, ...seen },
        best: { ...d.best, ...best },
        bag: { ...foods, ...dishes, "v:byrek:3": 2, "v:sufllaqe:2": 1, "v:qofte:1": 1 },
        /* 編集所の枠2つに、編集中の素材を入れておく（空の編集所を図にしない） */
        edit: {
          ...d.edit,
          queue: [],
          lanes: Object.fromEntries(["v:byrek:3", "v:sufllaqe:3"].map((key, i) => [`lane-${i + 1}`, { key, startedAt: now - (40 - i * 25) * 60_000, endsAt: now + (50 + i * 40) * 60_000 }])),
        },
        /* お腹をすかせておく（ご飯のボタンが押せる図にする） */
        petState: Object.fromEntries(Object.entries(d.petState ?? {}).map(([k, v]) => [k, { ...v, full: 45, fullAt: now }])),
      };
    },
    /* 建った名所2つに、いま建てている名所を足す（島クエストの図に、並んで進む名所と、それぞれに合う料理・街が写る） */
    works: 2,
  },
];

/**
 * **図の置き場ごとの撮り方。** `device`・`state`（上の `STATES`）・`do`（game_tour の操作。最後に `shot` を1回）。
 * `fresh` は島を開き直してから撮る。島の上の図は、主人公と話す相手・建物が枠の真ん中に来る所と倍率で撮る
 */
export const FIGS = [
  /* はじめの一歩 1: 初めて降りた直後。案内鳥が話しかけてくる（VU-41）。降りた直後にしか出ないので、島を開き直して字が出そろうまで待つ */
  { id: "start", device: "phone", state: "new", fresh: true, do: [["wait", 7000], ["shot"]] },
  /* 2: 売店の前に立つ。左下のスティック・右下の「売店に入る」 */
  { id: "walk", device: "phone", state: "life", do: [["peek", "place:store", 0.62], ["wait", 2200], ["shot"]] },
  /* 3: 揺する木のそば（game_tour の `stand-shake1` と同じ所） */
  { id: "gather", device: "phone", state: "life", do: [["peek", "at:3350,2948", 0.8], ["wait", 1800], ["shot"]] },
  /* 4: 物語の人と話す（会話の板・名前の札・顔の絵）。案内鳥の図（1）と重ねない */
  { id: "story", device: "phone", state: "life", do: [["peek", "npc:takashi", 0.8], ["wait", 1500], ["press", "話す"], ["wait", 6000], ["shot"]] },
  { id: "travel", device: "phone", state: "life", do: [["board", "travel"], ["wait", 1200], ["shot"]] },
  { id: "cook", device: "phone", state: "life", do: [["near", "kitchen"], ["wait", 1500], ["press", "料理する"], ["wait", 900], ["click", ".w4-go"], ["wait", 1500], ["shot"]] },
  /* 灯りのついた店の前（店は島の中に並ぶ。画面は開かない）。開く店は日で替わるので、焼いたら画を見る */
  { id: "gourmet", device: "phone", state: "life", do: [["peek", "at:2295,2668", 0.8], ["wait", 11000], ["shot"]] },
  /* 前の図（料理）の火の合図が残っていると、決めるボタンが「火を見る」に替わっている。引いてから登る */
  { id: "photo", device: "phone", state: "life", do: [["near", "tower"], ["wait", 1500], ["waitFor", "body:not(:has(.ck-see))"], ["press", "展望の塔にのぼる"], ["waitFor", '.ph4-top[data-phase="aim"]'], ["wait", 2500], ["shot"]] },
  { id: "pet", device: "phone", state: "life", do: [["board", "pet"], ["wait", 1200], ["shot"]] },
  { id: "daily", device: "phone", state: "life", do: [["board", "daily"], ["wait", 1200], ["shot"]] },
  /*
   * ショート編集所: 板の名前（`Board4`）を持たず、島の施設の戸口だけから開く全画面（VU-16・VU-60）。
   * 戸口（島の定義の遊び場 `seedShed`）の前へ降ろし、決めるボタン「ショート編集所に入る」で入る
   */
  { id: "studio", device: "phone", state: "life", do: [["near", "seedShed"], ["wait", 1500], ["press", "ショート編集所"], ["wait", 2500], ["click", ".er4-media .er4-cell button"], ["wait", 700], ["shot"]] },
  /* 島クエスト: 名所写真家の画面の島クエストの札（いま建てている名所が並ぶ） */
  { id: "coop", device: "phone", state: "life", do: [["board", "hobby:photo:quest"], ["wait", 1200], ["shot"]] },
  { id: "level", device: "phone", state: "life", do: [["board", "level"], ["wait", 1200], ["shot"]] },
  /* 図鑑: クッキングの画面の図鑑の札（料理の絵の格子） */
  { id: "book", device: "phone", state: "life", do: [["board", "hobby:cook:book"], ["wait", 1400], ["shot"]] },
  { id: "bag", device: "phone", state: "life", do: [["board", "bag"], ["wait", 1200], ["shot"]] },
  { id: "wear", device: "phone", state: "life", do: [["board", "wear"], ["wait", 1400], ["tab", "手に持つもの"], ["wait", 900], ["shot"]] },
  { id: "shop", device: "phone", state: "life", do: [["board", "store"], ["wait", 1200], ["shot"]] },
  /* 市場: 手元の DB には、ほかの人の出品が無い。自分の品を売りに出す札（持ち物の格子）を撮る */
  { id: "market", device: "phone", state: "life", do: [["board", "market"], ["wait", 1200], ["tab", "売りに出す"], ["wait", 900], ["shot"]] },
  { id: "route", device: "phone", state: "life", do: [["tile", "route"], ["wait", 1200], ["shot"]] },
];

/** キャラクターの絵の中継先。つながらない番地にして、主人公のほかの人を描かせない（頭の説明「守ること」） */
const NOBODY = "http://127.0.0.1:9";

/** game_tour に渡す静止画の台本（場面の id は `fig-<置き場>`。状態は図ごとに1つ） */
export const SCENES = FIGS.map((f) => ({ id: `fig-${f.id}`, label: `遊び方の図 ${f.id}`, states: [f.state], fresh: f.fresh, do: f.do }));

/**
 * 図に写っている字の控え（頼みと名所の図だけ）。画は字として読めないので、画面の言い方を変えたのに図を焼き直していないことが
 * 見えなかった（デイリーを名指しに替えたあとも、遊び方の図は「料理を作る」のままだった。2026-12-23）。
 * `site/selftest/gamev4_named_selftest.mjs` の `figs` が読む
 */
export const SAID = "tools/sprites/play_figs.said.json";
export const SAID_FIGS = ["daily", "coop", "level"];

/** webp の質（面では幅 230px までで出す） */
const QUALITY = 72;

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
  const { FIG_PHONE } = await import(pathToFileURL(repoPath("site", "app", "play", "figs.ts")).href);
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
  const said = existsSync(fromRoot(SAID)) ? JSON.parse(readFileSync(fromRoot(SAID), "utf8")) : {};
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
        SAID: "1",
        OUT: out,
        /* 主人公のほかの人を写さない（頭の説明「守ること」） */
        CHAR_RELAY: NOBODY,
      },
    });
    if (r.status === 2) {
      console.error(`play_figs: ${k} の撮影が回せなかった（game_tour が 2 で落ちた）`);
      process.exit(2);
    }
    const shots = existsSync(join(out, "index.json")) ? JSON.parse(readFileSync(join(out, "index.json"), "utf8")).rows ?? [] : [];
    for (const f of list) {
      const png = join(out, `${k}-fig-${f.id}.png`);
      if (!existsSync(png)) {
        rows.push({ id: f.id, ok: false, why: "撮れなかった（game_tour の表を見る）" });
        continue;
      }
      const size = FIG_PHONE;
      const dest = join(DEST, `${f.id}.webp`);
      const was = existsSync(dest) ? statSync(dest).size : 0;
      const buf = await sharp(readFileSync(png))
        .resize(size.w, size.h, { fit: "cover", position: "top", kernel: "lanczos3" })
        .webp({ quality: QUALITY })
        .toFile(dest);
      if (SAID_FIGS.includes(f.id)) {
        const lines = shots.find((s) => s.scene === `fig-${f.id}`)?.notes?.said ?? [];
        /* 日付と数だけの行は、撮った日で変わるので控えない */
        said[f.id] = lines.map((x) => x.replace(/\u200b/g, "")).filter((x) => !/^[\d\s,./+→]*$/.test(x) && !/^\d+月\d+日$/.test(x));
      }
      rows.push({ id: f.id, ok: true, kb: buf.size / 1024, was: was / 1024 });
    }
  }
  writeFileSync(fromRoot(SAID), `${JSON.stringify(said, null, 1)}\n`);
  console.log("\n| 図 | 焼けたか | 重さ | 前の重さ |\n| --- | --- | --- | --- |");
  for (const r of rows) {
    console.log(`| ${r.id} | ${r.ok ? "焼けた" : `× ${r.why}`} | ${r.ok ? `${r.kb.toFixed(1)}KB` : "-"} | ${r.was ? `${r.was.toFixed(1)}KB` : "-"} |`);
  }
  const ok = rows.filter((r) => r.ok);
  console.log(`\nplay_figs: ${ok.length}/${rows.length} 枚を ${DEST} に焼いた（計 ${ok.reduce((s, r) => s + r.kb, 0).toFixed(0)}KB）。一覧の画は ${OUT}/<端末>-<状態>/contact.png`);
  process.exit(ok.length === rows.length ? 0 : 1);
}

if (isMain) await main();
