/**
 * **島のくらし（Ver.4）の受入用のキャプチャと動画を、決まった巡回の台本で撮る。**
 *
 *   ORIGIN=http://127.0.0.1:4318 node tools/sprites/game_tour.mjs
 *   ORIGIN=... DEVICES=pc STATES=new SCENES=menu,field VIDEOS=none node tools/sprites/game_tour.mjs
 *   ORIGIN=... VIDEOS=tutorial TUTORIAL_SEC=120 node tools/sprites/game_tour.mjs
 *
 * 書き出し（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1` で配ってから回す。
 * 開発サーバーは使わない。重いので、ふだんは Actions（`.github/workflows/game_tour.yml`）で回し、表と画だけを読む。
 *
 * ## なぜ在るか
 *
 * オーナーの評価（2026-12-14）は Ver.4 が「100点中5点」。画面・機能ごとの受入を、実装したゲームの**キャプチャと動画**で
 * 行う（受入の対象: フィールド・メニューと全アイコン・5つの趣味の各画面とタブ・島民レベル・デイリー・持ち物・着せ替え・
 * 行き方・NPC との会話・チュートリアル・島全体の俯瞰・地区ごとの街並み・地区間の移動・遊び方）。
 * 刷新の前（いまの Ver.4）の基準の撮影と、刷新のあとの受入の両方に、同じ台本で使う。
 *
 * ## 何を撮るか（台本はこのファイルの頭の配列だけ）
 *
 * - 端末は `DEVICES`（スマートフォン＝iPhone 13 相当の縦・PC 1280×800）、遊ぶ人の状態は `STATES`（新規・既存）
 * - 静止画は `SCENES`。1つの場面は「降りた直後の島（板もメニューも閉じた近景）」から始めて、`do` の操作を順に行う。
 *   画面に無いもの（タブ・ボタン・板）は**撮らずに「無い」と表に出す**（撮れなかった＝失敗とは分ける）
 * - 動画は `VIDEOS`（Playwright の recordVideo）。チュートリアルは自動で進め、進めなくなった所を記録する
 * - **画面を刷新したら、直すのは頭の `SEL`（画面の部品の印）と `SCENES`・`VIDEOS` だけ。** 道具の本体は触らない
 *
 * ## サーバーの代わり（偽の口は作らない）
 *
 * ゲームは手元の配り（127.0.0.1）で `?v4mock=1` を付けると、ログインを待たずに Ver.4 の口（`/island-api/game/v4/*`）に
 * 聞く（`site/components/game/PlayPick.tsx`・`local.ts`）。その口を、**本物の口の中身**（`functions/src/game/v4/serve.ts` の
 * `serve4` と `parts.ts` の部品の並び）に、見張りと同じ偽の置き場（`functions/selftest/game_harness.mjs` の `makeDb`）を
 * 差して答える。TS は Node の型の取り除きでそのまま読む（tsc も firebase も要らない）。決まり・物語の進み・デイリー・
 * 断る理由は本番と同じ式で決まる。
 *
 * - 新規: 書類の無い人（初めて島に降りた人）。切り替えの目印は `v4`（全員が Ver.4 の人）
 * - 既存: Ver.3 で遊んでいた人の書類を、本物の移行（`functions/src/game/v4/migrate.ts` の `migratePlayer`）で
 *   Ver.4 の形にしたもの（`EXISTING_V3`）
 * - キャラクターの絵・写真は `route.mjs` の `offline(ctx)`。ほかの口（`/island-api/*`）は 404 で返す（数えて表に出す）
 * - **キャラクターの絵の口（`/island-api/characters/{id}/plain-128.webp` など）だけは、本番（https://ayato-arigato.com）の
 *   同じ道から中継する**（`route.mjs` の `relayChars`）。住人とほかの人（撮影の台の見本の歩く人。絵は名簿から選んだ視聴者さんの
 *   キャラクター）を、本番と同じ絵で写すため（受入は撮影の台の画面が本番と同じ見た目であることが前提。`docs/island-standards.md` §4）。
 *   中継できなかった絵の人は写さない（代わりの人形・箱型の人形には落とさない）。数は表の「住人とほかの人」の行。
 *   撮った絵は受入の資料（Actions の成果物）にだけ置き、公開の場所に置かない（公開の面に焼く `play_figs.mjs` は、中継先をつながらない番地にして主人公のほかの人を写さない）
 *
 * ## 出すもの（`OUT`。既定は `out/game_tour/`。中身は git に入れない。置き場に `.gitignore` を置く）
 *
 * - `<端末>-<状態>-<場面>.png`（板が長いときは `-p2`・`-p3`）と `<端末>-<状態>-<動画>.webm`
 * - `index.json`（場面・撮れたか・無いか・JS エラー数・止まった理由・チュートリアルの進み）
 * - `contact.png`（一覧を1枚で。場面名の字入り。`contact.html` はその元）
 * - `summary.md`（全部の表。Actions の要約に出す）と `pr.md`（PR に貼る5行＋表）
 *
 * 終了コード: 0＝回し切った（撮れなかった場面があっても 0。表に出す。トップページの表紙の最初の1枚と描いたあとが違えば 1）／2＝回せなかった（手元の配りでない・島が1度も起きない・
 * 偽の口を起こせない）。受入の道具なので、品質の良し悪しでは赤くしない。
 *
 * ## 守ること
 *
 * - 出力（表・JSON・ログ）に視聴者さんの名前やハンドルを書かない。住人との会話の本文・名前の札は読まない
 *   （画には写る。画は Actions の成果物にだけ置く）
 * - `playwright install` を走らせない・`playwright-core` の版を上げない。手元は箱の Playwright を使う（`loadPw`）
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { register } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { coverLook } from "./cover_look.mjs";
import { coveredIn, PRESS_PLACES, PRESS_SIZES, TOUCH_SIZES } from "./game_covered.mjs";
import { eatAt, ownShop } from "./eatclock.mjs";
import { runDoubleTaps, runMashes } from "./game_dbltap.mjs";
import { flipTable, runFlips } from "./game_flip.mjs";
import { fromRoot, loadPlaywright, repoRoot } from "./repo.mjs";
import { offline, relayChars, relayTally, standInTally, RELAY_ORIGIN, STAND_INS } from "./route.mjs";

/* ============================================================================================ 台本 */

/** スマホの画面の大きさ（`360x560` の形。書かれていなければ iPhone の Safari の見える高さ） */
const phoneView = (v) => {
  const m = /^(\d{3})x(\d{3})$/.exec(v ?? "");
  return m ? { width: Number(m[1]), height: Number(m[2]) } : { width: 390, height: 664 };
};

/** 端末。`ctx` は Playwright の newContext に渡す。スマートフォンの画は既定で2倍（3倍は `PHONE_DPR=3`） */
export const DEVICES = [
  {
    id: "phone",
    label: "スマホ",
    iphone: true,
    /* `PHONE=360x560` で小さい端末の大きさに替える */
    ctx: { viewport: phoneView(process.env.PHONE), screen: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    dpr: Number(process.env.PHONE_DPR || 2),
  },
  { id: "pc", label: "PC", ctx: { viewport: { width: 1280, height: 800 } }, dpr: 1 },
];

/**
 * 一般公開の戻しのあとの書類を、物語の1つの手順の頭まで進める（前の手順は全部済んだ形）。
 * @param {object} doc 移行した書類
 * @param {number} now いま
 * @param {string} chapter 章
 * @param {string} step いまにする手順
 * @param {{level: string, drop?: RegExp, coins?: number}} o 段（K-03 の鍵）・無くす持ち物・コイン
 * @return {Promise<object>} 書類
 */
async function sideDoc(doc, now, chapter, step, o) {
  const load = (f) => import(pathToFileURL(fromRoot(f)).href);
  const [{ K }, L, { CHAPTER_STEPS }] = await Promise.all([load("functions/src/game/v4/k.gen.ts"), load("functions/src/game/v4/level.ts"), load("site/components/game/v4/story/aim.ts")]);
  const t = now - 3_600_000;
  const order = ["c1", "c2", "c3", "c4", "c5g", "c6", "c7", "c8", "c9"];
  const story = {};
  const intro = { done: {}, seen: {} };
  const pass = (st) => {
    if (!st.startsWith("k77:")) return false;
    const ev = st.slice(4);
    intro.done[L.introSteps().find((x) => x.ev === ev || (ev.startsWith("n:") && x.ev.startsWith("n:")))?.ev ?? ev] = t;
    if (!ev.startsWith("n:")) intro.seen[ev] = 1;
    return true;
  };
  for (const c of order.slice(0, order.indexOf(chapter))) {
    CHAPTER_STEPS[c].forEach(pass);
    story[c] = t;
  }
  const steps = CHAPTER_STEPS[chapter];
  if (!steps.includes(step)) throw new Error(`寄り道の状態: ${chapter} に ${step} が無い`);
  for (const st of steps.slice(0, steps.indexOf(step))) if (!pass(st) && st !== "choose") story[`${chapter}:${st}`] = t;
  if (chapter > "c4") intro.seen.cook = L.seenCap("cook");
  const u = K["K-03"];
  const lv = u[o.level];
  const open = (at) => ({ at: t, by: at });
  const hobbies = { travel: open("level"), ...(lv >= u.cook ? { cook: open("level") } : {}), ...(chapter > "c4" ? { gourmet: open("choice") } : {}), ...(lv >= u.remaining ? { photo: open("level") } : {}), ...(lv >= u.pet ? { pet: open("level") } : {}) };
  const bag = Object.fromEntries(Object.entries(doc.bag ?? {}).filter(([k]) => !o.drop?.test(k)));
  return {
    ...doc, bag, coins: o.coins ?? doc.coins, recipes: [K["K-66"].recipe, "assassins-pasta"], hobbies, intro,
    story: { done: { ...story, ...(chapter > "c5" ? { "dish:sufllaqe": t } : {}) } }, residentXp: L.levelFloor(lv),
  };
}

/** 届いている旅の荷物1つ（`functions/src/game/v4/travel.ts` の `Trip4`）。`hit` は珍品が入っているか */
const parcelOf = (city, ride, now, hit) => ({
  city, ride, startedAt: now - 7_200_000, endsAt: now - 60_000, haul: { items: { "m:tomato": 2, "m:olive": 1, "m:wheat": 2 }, coins: 45 }, rare: null, hit, xp: 10, buff: null, old: false,
});

/**
 * 遊ぶ人の状態。`named: true` の状態は、`states` でその状態を名指しした場面・動画だけを回す（名指しの無い場面は回さない）。
 * `rich` は、既存の人の書類を、5つの趣味が全部開いた人に上げたもの（遊び方の図と同じ人。`play_figs.mjs` の `rich`）。
 * まだ開いていない趣味の画面は作らない（VU-24）ので、5つの趣味の画面と札は、この人で撮る
 */
const stateOf = (id) => STATES.find((s) => s.id === id);
/** 遊び方の図の状態の書類（`play_figs.mjs`） */
async function figState(id, doc, now) {
  const { STATES: FIG_STATES } = await import("./play_figs.mjs");
  return FIG_STATES.find((s) => s.id === id).patch(doc, now);
}
/** 4軒の工事の途中（進みはばらばら。点と、要る点。建つ順の、まだ建っていない頭から） */
const WORKS = [[512, 750], [640, 1650], [210, 2950], [90, 4450]];
/**
 * 島の書類に、同時に進む名所の工事を置く（`coop.ts` の `works`）。
 * @param {object} db 偽の置き場
 * @param {number} now いま
 * @param {number} built 先に建った名所の数
 * @return {Promise<void>}
 */
export async function seedWorks(db, now, built) {
  const P = await import(pathToFileURL(fromRoot("functions/src/game/v4/photo.ts")).href);
  const C = await import(pathToFileURL(fromRoot("functions/src/game/v4/chapter.ts")).href);
  const order = P.landmarks4().map((m) => m.plot.id);
  const t = now - 86_400_000;
  const on = order.slice(built, built + WORKS.length);
  await db.doc(`gameIsland/${C.CHAPTER4}`).set({
    v: 4, island: C.CHAPTER4, first: t - 86_400_000,
    open: Object.fromEntries(order.slice(0, built).map((id) => [id, t])),
    base: Object.fromEntries(on.map((id) => [id, {}])),
    works: Object.fromEntries(on.map((id, i) => [id, { n: WORKS[i][0], need: WORKS[i][1] }])),
    seen: {},
  });
}
export const STATES = [
  { id: "new", label: "新規" },
  { id: "existing", label: "既存" },
  {
    id: "rich",
    label: "5つの趣味が開いた人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類（遊び方の図の `rich` と同じ1つの式）
     */
    async patch(doc, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      return FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
    },
    /**
     * @param {object} db 偽の置き場
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      return FIG_STATES.find((s) => s.id === "rich").seed(db, now);
    },
  },
  /*
   * 島クエストが進んでいる島（2026-12-21 のオーナーの指摘を撮り直す形）。`rich` の人で、島はコンロ2台目まで開き、
   * 次のコンロ（K-70 で 2台 → 4台）と旅枠2が途中まで進んでいる。数え札も Ver.4 の形（`v: 4`）で置く。
   * 数は 2026-12-21 に本番で見た件数（数え札の合計・始まりの数・人数）を、戻しの道具で戻したあとの形にそろえた
   */
  {
    id: "coop",
    label: "島クエストが進んでいる島",
    from: "existing",
    named: true,
    async patch(doc, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      return FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
    },
    async seed(db, now) {
      const C = await import(pathToFileURL(fromRoot("functions/src/game/v4/chapter.ts")).href);
      const isl = `gameIsland/${C.CHAPTER4}`;
      const t = now - 86_400_000;
      await db.doc(`${isl}/shards/0`).set({ v: 4, counts: { cook: 163, trip: 44, dine: 16, shot: 0, gather: 870, edit: 4 }, cooks: {}, active: {} });
      await db.doc(isl).set({
        v: 4, island: C.CHAPTER4, first: t - 86_400_000, open: { "stove-2": t },
        counts: { cook: 163, trip: 44, dine: 16, shot: 0, gather: 870, edit: 4 }, cooks: {},
        base: { "stove-3": { cook: 116 }, "trip-2": { trip: 18 }, "lane-3": { edit: 0 } },
        people: { "stove-3": 5, "trip-2": 4, "lane-3": 4 },
      });
    },
  },
  /*
   * **一般公開の戻しのあとの人**（本番と同じ形。`python/admin/game_v4_release_reset.py` の `fresh_player`）。前の版から移行した書類の
   * レシピをはじめの1品（K-66）・趣味を空・導入と物語を始めた人の形・島民経験値を 0 に戻し、ほかの欄（コイン・持ち物・習熟度）は残す。
   * 島の書類は置かない（コンロ1台・旅の枠1つから始まる）。字だけのプレイ（`text-recipe`・`text-trip`）が使う
   */
  {
    id: "reset",
    label: "一般公開の戻しのあとの人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @return {Promise<object>} 戻した書類
     */
    async patch(doc) {
      const { K } = await import(pathToFileURL(fromRoot("functions/src/game/v4/k.gen.ts")).href);
      return { ...doc, recipes: [K["K-66"].recipe], hobbies: {}, intro: { done: {}, seen: {} }, story: { done: {} }, residentXp: 0 };
    },
  },
  /*
   * **美食家を選んで第7話まで終えた、一般公開の戻しのあとの人**（2026-12-21 のオーナーの指摘「美食家 Lv1 の画面に ？？？ が並ぶのに、
   * レシピ屋に料理が売っていない」）。`reset` の書類に、美食家を選んだ形（第5話で選び、スフラキを受け取った）と、第1話〜第7話を終えた
   * 形を足す。島の書類は置かない。字だけのプレイ（`text-dish`）が使う
   */
  {
    id: "gourmet",
    label: "美食家を選んで第7話まで終えた、一般公開の戻しのあとの人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 戻した書類
     */
    async patch(doc, now) {
      const { K } = await import(pathToFileURL(fromRoot("functions/src/game/v4/k.gen.ts")).href);
      const t = now - 3_600_000;
      const done = Object.fromEntries(["c1", "c2", "c3", "c4", "c5g", "c6", "c7", "dish:sufllaqe"].map((k) => [k, t]));
      return { ...doc, recipes: [K["K-66"].recipe], hobbies: { gourmet: { at: t, by: "choice" } }, intro: { done: {}, seen: {} }, story: { done }, residentXp: 0, met: { qofte: t, banitsa: t - 90_000_000 } };
    },
  },
  /*
   * **寄り道した人・前からの利用者**（記録 #409）。戻しのあとの人の書類を、物語の1つの手順の頭まで進め、その手順に要る物を無くす。
   * 字だけのプレイ（`text-side-*`）が、帯の字だけでその手順を越えられるかを見る（手順×寄り道の総当たりは `story_side_selftest.mjs`）
   */
  {
    id: "side-eat",
    label: "第3話の「食べる」で、作った料理を先に売った人",
    from: "existing",
    named: true,
    patch: (doc, now) => sideDoc(doc, now, "c3", "k77:eat", { level: "cook", drop: /^d:/ }),
  },
  {
    id: "first-eat",
    label: "第5話の、はじめて店で食べる手順の人",
    from: "existing",
    named: true,
    patch: (doc, now) => sideDoc(doc, now, "c5g", "k77:media1", { level: "choice", drop: /^[vf]:/ }),
  },
  {
    id: "side-media",
    label: "第5話の「編集所に素材を入れる」で、素材を先に売った人",
    from: "existing",
    named: true,
    patch: (doc, now) => sideDoc(doc, now, "c5g", "k77:enqueue", { level: "choice", drop: /^[vf]:/ }),
  },
  {
    id: "moment-sell",
    label: "第4話の「売店で、あまったものを売る」の頭（一歩ごとの思い出・アルバム）",
    from: "existing",
    named: true,
    patch: (doc, now) => sideDoc(doc, now, "c4", "k77:sellShop", { level: "cook" }),
  },
  {
    id: "moment-eat",
    label: "第3話の「自分の分も食べて、元気をつけよう」の頭（一歩ごとの思い出を閉じた直後の帯）",
    from: "existing",
    named: true,
    patch: (doc, now) => sideDoc(doc, now, "c3", "k77:eat", { level: "cook" }),
  },
  /*
   * **旅に行って、荷物を受け取る人**（VU-93・決定の記録 0122）。`trip-first` は、はじめての旅の頭（第2話の `dispatch`）。`trip-home` は、はじめての
   * 荷物が届いている人（第4話の `receiveTrip`。受け取ると思い出の場面が開く）。`trip-more` は、荷物が2つ届いている人（1つに珍品。物語は進まない）
   */
  {
    id: "trip-first",
    label: "第2話の「はじめての旅に出る」の頭",
    from: "existing",
    named: true,
    patch: async (doc, now) => ({ ...(await sideDoc(doc, now, "c2", "k77:dispatch", { level: "cook" })), trips: {} }),
  },
  {
    id: "trip-home",
    label: "はじめての旅の荷物が届いている人（第4話）",
    from: "existing",
    named: true,
    patch: async (doc, now) => ({ ...(await sideDoc(doc, now, "c4", "k77:receiveTrip", { level: "cook" })), trips: { "trip-1": parcelOf("tirana", "bus", now, false) } }),
  },
  {
    id: "trip-more",
    label: "旅の荷物が2つ届いている人（物語は第6話まで済み）",
    from: "existing",
    named: true,
    patch: async (doc, now) => {
      const d = await sideDoc(doc, now, "c7", "talk:bird.c7", { level: "remaining" });
      return { ...d, rares: {}, xp: { ...d.xp, travel: 0 }, trips: { "trip-1": parcelOf("tirana", "bus", now, false), "trip-2": parcelOf("skopje", "walk", now, true) } };
    },
  },
  {
    id: "side-coins",
    label: "第4話の「レシピを買う」で、コインが足りない人",
    from: "existing",
    named: true,
    patch: (doc, now) => sideDoc(doc, now, "c4", "k77:buyRecipe", { level: "cook", coins: 100 }),
  },
  /* 第6話の「2つ目のレシピを作る」の頭。パンもパスタも1皿ぶんの材料がある（どちらも作れるので、選び口がどちらで開くかが見える） */
  {
    id: "side-cook2",
    label: "第6話の「料理を作る」（まだ作っていない料理）で、パンもパスタも作れる人",
    from: "existing",
    named: true,
    patch: async (doc, now) => {
      const d = await sideDoc(doc, now, "c6", "k77:cook2", { level: "remaining", drop: /^m:/ });
      return { ...d, cooked: { [d.recipes[0]]: 12 }, bag: { ...d.bag, "m:flour": 8, "m:honey": 4, "m:tomato": 4, "m:spice": 2, "m:olive": 2 } };
    },
  },
  {
    id: "side-pet",
    label: "第7話の「ペットの家へ行く」で、前からペットを1匹飼っている人",
    from: "existing",
    named: true,
    patch: async (doc, now) => {
      const d = await sideDoc(doc, now, "c7", "go:petshop", { level: "pet" });
      /* 飼える数の上限（K-48）は習熟度で上がる。上限が1匹のままの人にする */
      return { ...d, pets: ["kuro"], xp: { ...d.xp, pet: 0 } };
    },
  },
  /*
   * **第7話を終えて、第8話が開く島民レベルを待っている人**（物語の仕様 VS-3・VS-27）。島は本番と同じく名所が1つ建ち、布は外して
   * ある（第5話か第6話で撮っている）。あと1つのデイリー依頼で第8話が開く。字だけのプレイ（`text-chapter8`）が使う
   */
  {
    id: "after7",
    label: "第7話を終えて、第8話が開くのを待っている人",
    from: "existing",
    named: true,
    patch: async (doc, now) => {
      const load = (f) => import(pathToFileURL(fromRoot(f)).href);
      const [{ K }, L, P] = await Promise.all([load("functions/src/game/v4/k.gen.ts"), load("functions/src/game/v4/level.ts"), load("functions/src/game/v4/photo.ts")]);
      const d = await sideDoc(doc, now, "c8", "talk:bird.c8", { level: "pet" });
      const marks = Object.fromEntries(P.landmarks4().map((m) => [`landmark:${m.plot.id}`, now - 3_600_000]));
      return { ...d, story: { done: { ...d.story.done, ...marks } }, residentXp: L.levelFloor(K["K-82"].c8.level) - K["K-06"].xp };
    },
    seed: (db, now) => STATES.find((s) => s.id === "isle1").seed(db, now),
  },
  /* **第8話を終えて、第9話が開く島民レベルを待っている人**（VS-27）。`after7` と同じ島・同じ始め方。字だけのプレイ（`text-chapter9`）が使う */
  {
    id: "after8",
    label: "第8話を終えて、第9話が開くのを待っている人",
    from: "existing",
    named: true,
    patch: async (doc, now) => {
      const load = (f) => import(pathToFileURL(fromRoot(f)).href);
      const [{ K }, L, P] = await Promise.all([load("functions/src/game/v4/k.gen.ts"), load("functions/src/game/v4/level.ts"), load("functions/src/game/v4/photo.ts")]);
      const d = await sideDoc(doc, now, "c9", "talk:takashi.c9", { level: "pet" });
      const marks = Object.fromEntries(P.landmarks4().map((m) => [`landmark:${m.plot.id}`, now - 3_600_000]));
      /* 待っている荷物は無い（第9話の手順は旅に出る。枠が空いているところから始める） */
      return { ...d, trips: {}, story: { done: { ...d.story.done, ...marks } }, residentXp: L.levelFloor(K["K-82"].c9.level) - K["K-06"].xp };
    },
    seed: (db, now) => STATES.find((s) => s.id === "isle1").seed(db, now),
  },
  /* 美食家を選び、第6話の頭まで来た人（長い回の後ろ半分 `long6` が使う）。島は本番と同じく名所が1つ */
  {
    id: "at6",
    label: "第6話の頭（美食家を選んだ人・名所が1つ建った島）",
    from: "existing",
    named: true,
    patch: (doc, now) => sideDoc(doc, now, "c6", "talk:nextlevel.c6", { level: "remaining" }),
    seed: (db, now) => STATES.find((s) => s.id === "isle1").seed(db, now),
  },
  /*
   * 受入の資料のために物語を進める人（書類の無い新規から始める）。物語の途中の場面（第1話の思い出・第1話の途中の住人との
   * 会話・第3話のコンロ）は、置き場の物語を先へ進めるので、ほかの状態の場面と置き場を分ける（新規の場面の撮り方を変えない）。
   * 場面は物語の順に並べる（`until:` は戻れない）
   */
  { id: "story", label: "物語を進める人（新規）", named: true },
  /*
   * 書類の無い新規で、島には名所が1つ建っている（本番と同じ形。本番では白い大階段が開いている。2026-12-21）。字だけのプレイの
   * チュートリアル（`text-tutorial`・`text-tutorial-photo`）が使う。名所が無い島では第5話〈名所写真家〉・第6話〈美食家〉の撮る手順が
   * 名所が建つまで進まない（VS-14）ので、話の終わりまでは通らない（待つ補足は `nolm` で確かめる）
   */
  {
    id: "isle1",
    label: "新規（名所が1つ建った島）",
    named: true,
    /**
     * @param {object} db 偽の置き場
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      const P = await import(pathToFileURL(fromRoot("functions/src/game/v4/photo.ts")).href);
      const C = await import(pathToFileURL(fromRoot("functions/src/game/v4/chapter.ts")).href);
      const all = P.landmarks4();
      const m = all.find((x) => x.plot.id === "white-stairs") ?? all[0];
      await db.doc(`gameIsland/${C.CHAPTER4}`).set({ open: { [m.plot.id]: now - 86_400_000 } });
    },
  },
  /*
   * 名所写真家を選び、第5話の撮る手順（`k77:media1`）まで来た人で、島に名所が1つも建っていない（VS-14。U-11 のご回答 C）。
   * `veil` と同じ書類で、島の書類を置かない
   */
  {
    id: "nolm",
    label: "名所写真家の撮る手順で、島に名所が建っていない人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      return STATES.find((s) => s.id === "veil").patch(doc, now);
    },
  },
  /*
   * **中庭のコンロで料理する人**（VU-104。`world_film.mjs` の `PLAY=cook`）。`life` の書類に材料を足し、コンロを開けておく。
   * `cook` コンロ4台・腕前は中ほど／`cook1` コンロ1台で、まだ覚えているあいだの人（焦げた材料を宿の人が渡し直す）／`cook6` 6台／
   * `cook-short` 材料が1品分も無い人／`cook-mix` 4台が、できた・煮えて6秒でできる・焦げた・3.5秒で合図、の人／`cook6-mix` 6台が
   * ばらばらの段の人
   */
  ...[
    ["cook", "コンロ4台で料理する人", { tiers: 2, made: 60 }],
    ["cook1", "コンロ1台で、料理を覚えているあいだの人", { tiers: 0, made: 1 }],
    ["cook6", "コンロ6台で料理する人", { tiers: 3, made: 60 }],
    ["cook-short", "材料の足りない人", { tiers: 0, made: 60, foods: 0 }],
    ["cook-mix", "4台が別々の段の人", { tiers: 2, made: 60, row: ["done", "after:6", "burnt", "cue:3.5"] }],
    ["cook6-mix", "6台が別々の段の人", { tiers: 3, made: 60, row: ["cue:1", "cue:3.5", "burnt", "done", "after:20", null] }],
  ].map(([id, label, o]) => ({
    id,
    label,
    from: "existing",
    named: true,
    async patch(doc, now) {
      const C = await import(pathToFileURL(fromRoot("functions/src/game/v4/cook.ts")).href);
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      const life = await FIG_STATES.find((s) => s.id === "life").patch(doc, now);
      const own = o.made > 9 ? life.recipes : life.recipes.slice(0, 3);
      const foods = Object.fromEntries(own.flatMap((id2) => Object.keys(C.recipe4(id2).uses).map((f) => [`m:${f}`, o.foods ?? 40])));
      const intro = o.made > 9 ? { ...life.intro, done: { ...life.intro?.done, "n:cook:10": now - 86_400_000 } } : { ...life.intro, n: { ...life.intro?.n, cook: o.made }, seen: { ...life.intro?.seen, cook: o.made } };
      const pots = { play: { ...life.play, cook: {} } };
      (o.row ?? []).forEach((x, i) => {
        if (!x) return;
        const [what, sec = 0] = x.split(":");
        const rec = C.recipe4(own[i % own.length]);
        const plan = C.makePlan(rec, 4, null);
        const cue = plan.at[0];
        const ago = what === "done" ? plan.durMs + 5_000 : what === "after" ? plan.durMs - sec * 1000 : what === "burnt" ? cue + 9_000 : cue - sec * 1000;
        const steps = what === "cue" ? [] : [{ i: 0, input: { t: what === "burnt" ? null : cue }, judge: what === "burnt" ? "miss" : "hit", at: now - ago + cue + (what === "burnt" ? plan.grace : 0) }];
        pots.play.cook[String(i + 1)] = { id: `tour-pot-${i}`, startedAt: now - ago, seed: 7 + i, plan, steps, shownAt: null, paid: { items: {} } };
      });
      /* 覚えているあいだの人は、まだ何も作り終えていない（1品目に「はじめて」が付く） */
      const dex = o.made > 9 ? life.dex : Object.fromEntries(Object.entries(life.dex ?? {}).filter(([k]) => !own.some((x) => k === `d:${x}`)));
      return { ...life, dex, play: pots.play, recipes: own, bag: Object.fromEntries(Object.entries({ ...life.bag, ...foods }).filter(([, n]) => n > 0)), cooked: Object.fromEntries(own.slice(0, 2).map((x) => [x, Math.max(1, Math.floor(o.made / 2))])), intro,
        /* 案内鳥が「おなかがすいたみたい」と話しかけて、台の前をふさがない */
        petState: Object.fromEntries(Object.entries(life.petState ?? {}).map(([k, v]) => [k, { ...v, full: 100, fullAt: now }])) };
    },
    async seed(db, now) {
      const C = await import(pathToFileURL(fromRoot("functions/src/game/v4/chapter.ts")).href);
      await db.doc(`gameIsland/${C.CHAPTER4}`).set({ open: Object.fromEntries(Array.from({ length: o.tiers }, (_, i) => [`stove-${i + 2}`, now - 86_400_000])) });
    },
  })),
  /*
   * **塔からの眺めで撮る人**（VU-105。`world_film.mjs` の `PLAY=photo`）。`rich` の書類に、布を外して物語を終えた名所と
   * 残りの撮影の機会を置く。`photo` 名所8つ・機会5つ／`photo-two` 名所2つ／`photo-one` 機会1つ／`photo-dark` 機会0（1つが
   * もうすぐ戻る）／`photo-mid` 1枚撮った所で閉じた人／`photo-old` 影を選べる前の画面で始めた1回の途中／
   * `photo-rare` いちばん手前に珍しい名所の影／`photo-none` 建った名所が1つも無い
   */
  ...[
    ["photo", "塔からの眺めで撮る人", {}],
    ["photo-two", "建った名所が2つだけの島で撮る人", { lms: 2, lv: 1 }],
    ["photo-one", "撮影の機会が残り1つの人", { used: 4 }],
    ["photo-dark", "撮影の機会を使い切った人", { used: 5 }],
    ["photo-mid", "1枚撮った所で閉じた人", { play: "mid" }],
    ["photo-rare", "手前に、珍しい名所の影が来ている人", { rare: true }],
    ["photo-none", "名所がまだ1つも建っていない島で登った人", { lms: 0, lv: 1 }],
    ["photo-old", "影を選べる前の画面で始めた1回の途中の人", { play: "old" }],
  ].map(([id, label, o]) => ({
    id,
    label,
    from: "existing",
    named: true,
    async patch(doc, now) {
      const load = (f) => import(pathToFileURL(fromRoot(f)).href);
      const [{ STATES: FIG_STATES }, P, C] = await Promise.all([import("./play_figs.mjs"), load("functions/src/game/v4/photo.ts"), load("functions/src/game/v4/chapter.ts")]);
      const rich = await FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
      const isl = C.CHAPTER4;
      const lms = P.landmarks4().slice(0, o.lms ?? 8);
      const marks = Object.fromEntries(lms.map((m) => [`landmark:${m.plot.id}`, now - 3_600_000]));
      const SHOT_MS = 360_000;
      const local = rich.local?.[isl] ?? { points: {}, seats: {}, shots: {} };
      /* 使った機会。いちばん先に戻る1つは、撮り始めて 40 秒ほどで灯る */
      const shots = Object.fromEntries(Array.from({ length: o.used ?? 0 }, (_, i) => [String(i), now - SHOT_MS + 40_000 + i * 70_000]));
      const d = {
        ...rich,
        xp: { ...rich.xp, photo: (o.lv ?? 4) > 1 ? 2_000 : 0 },
        stamina: { v: 100, at: now },
        story: { ...rich.story, done: { ...rich.story?.done, ...marks } },
        local: { ...rich.local, [isl]: { ...local, shots } },
      };
      if (o.rare) d.local[isl].shade = { 4: { lm: lms.find((m) => m.rarity === "rare").plot.id, n: 1 } };
      if (o.play) {
        const w = { island: isl, landmarks: lms.length, built: lms.map((m) => m.plot.id) };
        const r = P.startPhoto(d, w, now - 60_000, 7, "tour-photo", "tour", 1);
        if (!("play" in r)) throw new Error(`撮っている途中の書類を作れない（${r.why}）`);
        const q = d.play.photo;
        q.steps = [{ i: 0, input: { t: 1500 }, judge: o.play === "mid" ? "2" : "miss" }];
        if (o.play === "old") delete q.plan.shade;
      }
      return d;
    },
    async seed(db, now) {
      const load = (f) => import(pathToFileURL(fromRoot(f)).href);
      const [P, C] = await Promise.all([load("functions/src/game/v4/photo.ts"), load("functions/src/game/v4/chapter.ts")]);
      await db.doc(`gameIsland/${C.CHAPTER4}`).set({ open: Object.fromEntries(P.landmarks4().slice(0, o.lms ?? 8).map((m) => [m.plot.id, now - 86_400_000])) });
    },
  })),
  /*
   * **島クエストが同時に4軒進んでいる島**（K-85。本番は、島に最初の数えが入った日からいつもこの形）の、いろいろな人。デイリー・
   * 島クエスト・「いまやること」・帯・知らせを、オーナーの言う5つの状態で見る（決定の記録 0126）。`gamev4_named_selftest.mjs` も
   * 同じ状態を読む
   */
  { id: "q-new", label: "始めたばかり（名所の工事が4か所）", named: true, seed: (db, now) => seedWorks(db, now, 0) },
  { id: "q-mid", label: "途中（第6話の頭・名所の工事が4か所）", from: "existing", named: true, patch: (doc, now) => stateOf("at6").patch(doc, now), seed: (db, now) => seedWorks(db, now, 1) },
  { id: "q-all", label: "全部開いた（名所の工事が4か所）", from: "existing", named: true, patch: (doc, now) => figState("life", doc, now), seed: (db, now) => seedWorks(db, now, 2) },
  {
    id: "q-nopet", label: "ペットのいない人（名所の工事が4か所）", from: "existing", named: true,
    patch: async (doc, now) => ({ ...(await figState("life", doc, now)), pets: [], pet: {} }),
    seed: (db, now) => seedWorks(db, now, 2),
  },
  { id: "q-nolm", label: "名所が1つも建っていない人（名所の工事が4か所）", from: "existing", named: true, patch: (doc, now) => stateOf("veil").patch(doc, now), seed: (db, now) => seedWorks(db, now, 0) },
  /*
   * ログインしていない人（`?v4mock=guest`。島の画面はくらしを読まず、メニューをログインしていない人の形にする。`Isle4.tsx` の
   * `guestMock`）。全景・近景・メニューで何が見えるかを撮る（オーナー 2026-12-18「非ログインの人の仕様」）
   */
  { id: "guest", label: "ログインしていない人", named: true, query: "guest" },
  /*
   * 名所写真家を選び、第5話の撮る手順（`k77:media1`）まで来た人。島には名所が2つ建っているが、本人はまだ布を外していない
   * （撮れる名所が0。展望台でのぞくと `no-landmark` で断られていた）。`rich` の書類から、選んだ趣味を名所写真家にし、
   * 物語を第4話まで終えて、第5話の案内鳥の会話と展望台へ歩くを済ませた形にする。島の名所は `rich` と同じ2つ
   */
  {
    id: "veil",
    label: "名所写真家の撮る手順で、名所の布を外す前の人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      const rich = await FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
      const t = now - 3_600_000;
      const { gourmet: _gourmet, ...hobbies } = rich.hobbies;
      return {
        ...rich,
        hobbies: { ...hobbies, photo: { at: t, by: "choice" } },
        story: { ...rich.story, done: { c1: t, c2: t, c3: t, c4: t, "c5p:talk:bird.c5p": t, "c5p:go:tower": t } },
      };
    },
    /**
     * @param {object} db 偽の置き場
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      return FIG_STATES.find((s) => s.id === "rich").seed(db, now);
    },
  },
  /**
   * 名所写真家を始めていない人（第4話で美食家を選んだ、島民レベル3）。島には名所が2つ建っていて、どちらの布もまだ外していない。
   * 前は、この人にも「布を外す」が出るのに、押すと断られていた（記録 #451）
   */
  {
    id: "veil-early",
    label: "名所写真家を始める前に、建った名所の布を外す人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      const rich = await FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
      const { levelFloor } = await import("../../functions/src/game/v4/level.ts");
      const t = now - 3_600_000;
      const { photo: _photo, pet: _pet, ...hobbies } = rich.hobbies;
      return {
        ...rich,
        hobbies: { ...hobbies, gourmet: { at: t, by: "choice" } },
        residentXp: levelFloor(3),
        xp: { ...rich.xp, photo: 0, pet: 0 },
        story: { ...rich.story, items: [], done: { c1: t, c2: t, c3: t, c4: t } },
      };
    },
    /**
     * @param {object} db 偽の置き場
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      return FIG_STATES.find((s) => s.id === "rich").seed(db, now);
    },
  },
  /* `veil` と同じ人で、島の開きの口（`/game/island`）が読めない（本番でも、読み込みに失敗すると次の1分まで同じ） */
  {
    id: "veil-down",
    label: "名所の布を外す前の人で、島の開きの口が読めない",
    from: "existing",
    named: true,
    noIsland: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      return STATES.find((s) => s.id === "veil").patch(doc, now);
    },
    /**
     * @param {object} db 偽の置き場
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      return STATES.find((s) => s.id === "veil").seed(db, now);
    },
  },
  /* 料理を全部持っていて、受け取ったばかりの1つだけまだ食べていない人（記録 #428。VU-94）。通りは料理通りでないほう */
  {
    id: "dish-new",
    label: "受け取ったばかりの料理が1つある人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      const rich = await FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
      const { QUIZ_DISHES4 } = await import(pathToFileURL(fromRoot("functions/src/game/v4/quiz.gen.ts")).href);
      const t = now - 86_400_000;
      const last = QUIZ_DISHES4.filter((d) => d.city !== "ティラナ").at(-1).id;
      const done = { ...rich.story?.done, ...Object.fromEntries(QUIZ_DISHES4.map((d) => [`dish:${d.id}`, d.id === last ? now - 60_000 : t])) };
      const dex = { ...rich.dex, ...Object.fromEntries(QUIZ_DISHES4.map((d) => [`o:${d.id}`, t])) };
      delete dex[`o:${last}`];
      return { ...rich, dex, story: { ...rich.story, done } };
    },
  },
  /* `dish-new` の1つ前: 同じ料理の物語が、受け取る手順まで来た人（受け取る手順の字と、受け取った直後の知らせ） */
  {
    id: "dish-take",
    label: "料理を受け取る手順まで来た人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      const next = await STATES.find((s) => s.id === "dish-new").patch(doc, now);
      const I = await import(pathToFileURL(fromRoot("functions/src/game/v4/items.ts")).href);
      const { QUIZ_DISHES4 } = await import(pathToFileURL(fromRoot("functions/src/game/v4/quiz.gen.ts")).href);
      const story = `dish:${QUIZ_DISHES4.filter((d) => d.city !== "ティラナ").at(-1).id}`;
      const done = { ...next.story.done };
      delete done[story];
      for (const st of I.itemSteps4(story)) if (!st.startsWith("reward:")) done[`${story}:${st}`] = now - 60_000;
      return { ...next, story: { ...next.story, done, items: [...(next.story.items ?? []), story] } };
    },
  },
  /*
   * レシピ屋で買って、まだ受け取っていない品がある人（2026-12-20 の利用者の付箋「買ったものはどこに行ったのか」）。`rich` の書類に、
   * 持っていないレシピ1つ（フレッドと話す前）・ほったらかしパン（発酵を待っているあいだ）・行き先1つ（タカシおじさんと話す前。
   * 移行した人は行き先を全部持っているので、最後の1つを受け取る前に戻す）を買った形にする。レシピ屋・台所・乗り場の「準備中」の行を撮る（VU-61 の注）
   */
  {
    id: "bought",
    label: "レシピと行き先を買って、まだ受け取っていない人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      const rich = await FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
      const I = await import(pathToFileURL(fromRoot("functions/src/game/v4/items.ts")).href);
      const { RECIPES4 } = await import(pathToFileURL(fromRoot("functions/src/game/v4/cook.ts")).href);
      const { CITIES4 } = await import(pathToFileURL(fromRoot("functions/src/game/v4/content4.ts")).href);
      const done = { ...(rich.story?.done ?? {}) };
      const owned = new Set(Array.isArray(rich.recipes) ? rich.recipes : Object.keys(rich.recipes ?? {}));
      const free = (kind, id) => !I.chapterGiven4({ kind, id }) && !done[`${kind}:${id}`];
      const recipe = RECIPES4.find((r) => !r.story && r.id !== "hottarakashi-bread" && !owned.has(r.id) && free("recipe", r.id))?.id;
      /* 移行した人は行き先を全部持っているので、章が渡さない最後の行き先を、買って受け取る前の形に戻す */
      const trip = [...CITIES4].reverse().find((c) => !I.chapterGiven4({ kind: "trip", id: c.id }))?.id;
      if (trip) for (const k of Object.keys(done)) if (k === `trip:${trip}` || k.startsWith(`trip:${trip}:`)) delete done[k];
      const items = [];
      if (recipe) items.push(`recipe:${recipe}`);
      if (!owned.has("hottarakashi-bread") && free("recipe", "hottarakashi-bread")) {
        const B = "recipe:hottarakashi-bread";
        const steps = I.ITEM_STEPS_BY_ID4[B];
        for (const st of steps.slice(0, steps.indexOf("wait:ferment"))) done[`${B}:${st}`] = now - 30 * 60_000;
        items.push(B);
      }
      if (trip) items.push(`trip:${trip}`);
      return { ...rich, story: { ...rich.story, done, items: [...(rich.story?.items ?? []), ...items] } };
    },
    /**
     * @param {object} db 偽の置き場
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      return FIG_STATES.find((s) => s.id === "rich").seed(db, now);
    },
  },
  /*
   * 買ったレシピの物語を追う人（2026-12-20 のオーナーの指摘「売店に行くとしか書いていないので、何をすればよいか分からない」
   * 「左上を押して物語を切り替えたい」「図鑑に買ったクリームシチューが見えない」。記録 #398）。`rich` の書類に、売店に入る手順を持つ
   * オリーブのマルゲリータ（フレッドと話す前）とチキンクリームシチュー（フレッドと話す前）を買った形にし、マルゲリータの材料は
   * 小麦だけ足りなくする（売店で買うと、そろって次へ進む）。VU-66
   */
  {
    id: "follow",
    label: "レシピを2つ買って、物語を追う人",
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      const rich = await FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
      const { RECIPES4 } = await import(pathToFileURL(fromRoot("functions/src/game/v4/cook.ts")).href);
      const ids = ["olive-margherita", "chicken-cream-stew"];
      const mine = (k) => ids.some((id) => k === `recipe:${id}` || k.startsWith(`recipe:${id}:`));
      const done = Object.fromEntries(Object.entries(rich.story?.done ?? {}).filter(([k]) => !mine(k)));
      const recipes = Array.isArray(rich.recipes) ? rich.recipes.filter((r) => !ids.includes(r)) : rich.recipes;
      const uses = RECIPES4.find((r) => r.id === "olive-margherita")?.uses ?? {};
      const bag = Object.fromEntries(Object.entries(rich.bag ?? {}).filter(([k]) => k !== "m:flour"));
      for (const [f, n] of Object.entries(uses)) if (f !== "flour") bag[`m:${f}`] = Math.max(Number(bag[`m:${f}`]) || 0, n);
      const items = [...(rich.story?.items ?? []).filter((x) => !mine(x)), ...ids.map((id) => `recipe:${id}`)];
      return { ...rich, recipes, bag, coins: Math.max(Number(rich.coins) || 0, 5000), story: { ...rich.story, done, items } };
    },
    /**
     * @param {object} db 偽の置き場
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      return FIG_STATES.find((s) => s.id === "rich").seed(db, now);
    },
  },
  /*
   * 着せ替えで品を手に持たせた人（2026-12-20 のオーナーの指摘「なぜ？不具合じゃん」。料理のほかの品が島を歩く姿の手に出なかった）。
   * `rich` の書類に、持てる品の4種類（料理 `d:`・外食 `o:`・名所の写真 `l:`・珍品 `r:`）を1つずつ図鑑に載せて品の枠に付ける。
   * 置き方は着せ替えの画面の既定（`WEAR_DEFAULT`）。品の鍵は口の一覧の頭から選ぶ（名所は `rich` が島に建てる頭の1つ）
   */
  ...[
    ["dish", "料理", async () => "d:assassins-pasta"],
    ["dine", "外食", async () => `o:${(await import(pathToFileURL(fromRoot("functions/src/game/v4/quiz.gen.ts")).href)).QUIZ_DISHES4[0].id}`],
    ["sight", "名所の写真", async () => `l:${(await import(pathToFileURL(fromRoot("functions/src/game/v4/photo.ts")).href)).landmarks4()[0].plot.id}`],
    ["rare", "珍品", async () => "r:gear"],
  ].map(([kind, name, pick]) => ({
    id: `hold-${kind}`,
    label: `着せ替えで${name}を手に持たせた人`,
    from: "existing",
    named: true,
    /**
     * @param {object} doc 移行した書類
     * @param {number} now いま
     * @return {Promise<object>} 手を入れた書類
     */
    async patch(doc, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      const rich = await FIG_STATES.find((s) => s.id === "rich").patch(doc, now);
      const key = await pick();
      return { ...rich, dex: { ...rich.dex, [key]: now - 3_600_000 }, wear: { ...rich.wear, item: key, x: 0.72, y: 0.58, s: 0.32 } };
    },
    /**
     * @param {object} db 偽の置き場
     * @param {number} now いま
     * @return {Promise<void>}
     */
    async seed(db, now) {
      const { STATES: FIG_STATES } = await import("./play_figs.mjs");
      return FIG_STATES.find((s) => s.id === "rich").seed(db, now);
    },
  })),
];

/** その場面・動画を、その状態で回すか（`states` の名指しが無ければ、名指しを求めない状態だけ） */
const runsIn = (x, state) => (x.states ? x.states.includes(state.id) : !state.named);

/**
 * **既存の人の書類（Ver.3 の形）。** 移行（`migratePlayer`）に通して Ver.4 の書類にしてから置く。
 * 旅・料理・ペットを遊んでいた人（趣味のレベルが付き、レシピ2つ・料理・ペット1匹・めずらしい品を持つ）。
 * @param {number} now いま
 * @return {object} Ver.3 の書類
 */
export function EXISTING_V3(now) {
  const H = 3600_000;
  const pasta = "assassins-pasta";
  const stew = "chicken-cream-stew";
  return {
    island: "balkans",
    made: now - 400 * H,
    coins: 2400,
    bag: { "m:flour": 6, "m:veg": 4, [`d:${pasta}`]: 2, [`d:${stew}`]: 1 },
    bagAt: { "m:flour": now - 50 * H },
    recipes: [pasta, stew],
    seen: [],
    cooked: { [pasta]: 12, [stew]: 3 },
    xp: { errand: 2400, cook: 1300, farm: 300, pet: 200 },
    dex: { "c:flour": now - 70 * H, "m:flour": now - 80 * H, [`d:${pasta}`]: now - 60 * H, [`d:${stew}`]: now - 30 * H },
    seeds: ["flour", "tomato"],
    fert: 2,
    farmN: 3,
    hens: {},
    stoves: {},
    farm: {},
    wear: { dish: null, x: 0.5, y: 0.5, s: 1 },
    pets: ["kuro"],
    petState: { kuro: { full: 60, sick: false } },
    walkAt: now - 2 * H,
    rares: { gear: 1 },
    tutorial: { cook: true, errand: true },
    deck: { seed: 777, drawn: 5, count: 2 },
    ads: { day: "2026-12-13", n: 1 },
    stall: { day: "2026-12-13", n: 2, sold: 0, coins: 0 },
    jewelDebt: 0,
    ops: [],
    rev: 30,
    updatedAt: now - H,
  };
}

/**
 * **画面の部品の印。** 画面を刷新したら、ここを新しい画面に合わせる。
 * 道具の本体はこの名前でしか画面を触らない。
 */
export const SEL = {
  /** 島の枠（`data-view` が far / near） */
  frame: ".gi-frame",
  /** 歩く層（`data-ready="1"` で描き手が動いている） */
  play: ".gi-play",
  /** 全景の「島を歩く」 */
  walk: "button.gi-walk",
  /** 近景の「島をながめる」（全景へ） */
  far: ".gi-look",
  /** 近景の「見わたす」（引いた近景） */
  zoom: ".gi-zoom",
  /** メニューを開くボタン（HUD のいちばん上。`site/components/game/v4/screens/Hud4.tsx`） */
  menuButton: '.h4-btn[data-hud="menu"]',
  /** メニューのパネル（`Menu4.tsx`。板と同じ `.u4-panel` に `.m4` が付く） */
  menuPanel: "#gm-panel",
  /** メニューのタイル（`data-tile` が持ち物・趣味などの id）。行き方・遊び方の小さいボタンも同じ印 */
  tile: (id) => `#gm-panel [data-tile="${id}"]`,
  /** メニューのタイル全部 */
  tiles: "#gm-panel [data-tile]",
  /**
   * 開いている板と、その中の送れる体・閉じるボタン。世界を残す板（`.u4-panel`）・全画面（`.u4-full`。`ui/panel.tsx`）と、
   * 自分の枠をまだ持たない施設の板（`.g-sheet`。`components/game/ui.tsx` の `Sheet`）。メニュー（`.m4`）は板に数えない
   */
  sheet: ".u4-panel:not(.m4), .u4-full, .g-sheet",
  /** 板の中から開く1枚の札（受け取った・確かめる。板の外＝body の直下に出る。`ui/gotcard4.tsx`） */
  got: ".st4-got",
  sheetBody: ":is(.u4-panel:not(.m4), .u4-full) > .u4-body, .g-sheet .g-sheet-body",
  sheetClose: ":is(.u4-panel:not(.m4), .u4-full) > .u4-head .u4-x, .g-sheet .g-close",
  /** 板の中のタブ */
  tab: ":is(.u4-panel:not(.m4), .u4-full, .g-sheet) [role=tab]",
  /** 板の中の「？」（ゲーム内の遊び方） */
  help: ":is(.u4-panel:not(.m4), .u4-full, .g-sheet) .hp4-q",
  /** 決めるボタン（話す・入る・拾うなど）と「自動で歩く」 */
  act: ".play-act",
  /** 決めるボタンの中の、使うスタミナの数（`Cost4`）。何をするボタンかを読むときは外す */
  cost: ".pl4-cost",
  auto: ".play-auto",
  /** 物語の帯（上の1行）と、島の知らせの帯 */
  band: ".st4-band p",
  say: ".play-band.is-say p",
  /** 物語の板（会話・思い出・手順）と、その中の送るボタン・3択 */
  story: ".st4-isle",
  /** 思い出の場面の写真と字（`story/MemoryCard.tsx`） */
  memory: ".st4-mem",
  storyGo: ".st4-isle button.is-gold:not(:disabled)",
  storyChoice: ".st4-isle .st4-choices button:not(:disabled)",
  /** 住人との会話の板 */
  folkTalk: ".gt",
  /** 中庭のコンロの泡（`world/cook/Layer.tsx`。字は `STOVE_ORDER` と「煮えています」）と、選び口の決めるボタン（「火にかける」か、足りない材料を「…を拾う」） */
  stove: ".w4-bub[aria-label], .w4-pick .w4-go:not(:disabled)",
  /** 画面が「待っている」と示す札（物語の待ちの残り時間 `story/Steps.tsx`・施設の残り時間 `screens/place/Time4.tsx`） */
  /* 乗り場の旅の残りも同じ字の形（`.st4-left`）なので、物語の待ちは物語の板の中だけを見る。前は旅の残りを「物語の待ち」と読み、
     止まりの理由が取り違えられていた（長い回 run 51188322880。記録 #407 の追記） */
  waitStory: ".st4-isle .st4-left:not(.is-ready)",
  waitTime: ".tm4[role=progressbar], .st4-road[role=progressbar]:not([aria-valuenow='100'])",
};

/** 確かめの口（手元の配りで `?v4mock=1` のときだけ出る。`site/components/game/v4/Isle4.tsx` の `Game4Hook`） */
export const HOOK = "__game4";

/** 5つの趣味（メニューのタイルの id・名前）。趣味の画面の板は `hobby:<id>`（`site/components/game/v4/slot4.ts` の `hobbyBoard4`） */
const HOBBIES = [
  { id: "travel", name: "旅歩き" },
  { id: "cook", name: "クッキング" },
  { id: "gourmet", name: "美食家" },
  { id: "photo", name: "名所写真家" },
  { id: "pet", name: "ペット" },
];
/**
 * 趣味の画面に在ってほしい札（V3 の情報設計を引き継ぐ。オーナー 2026-12-14 の4。VU-20・VU-23）。
 * ペットは島の発展の行を持たないので、3つ目が「お世話」（`screens/hobby/Hobby4.tsx` の `TABS`）
 */
const HOBBY_TABS = [
  { id: "mastery", text: "習熟度" },
  { id: "dex", text: "図鑑" },
  { id: "quest", text: "島クエスト" },
];
const PET_TABS = [...HOBBY_TABS.slice(0, 2), { id: "care", text: "お世話" }];

/** 物語の NPC の名前（決めるボタンは「（名前）と話す」。`site/components/game/v4/story/script.ts` の `NPCS`） */
const NPC = { bird: "案内鳥", nextlevel: "ネクストレベルニキ", takashi: "タカシおじさん", chef: "シェフおじ", fred: "フレッド" };

/**
 * **静止画の台本。** 1つの場面は、降りた直後の近景（板もメニューも閉じた形）から始まる（`fresh` は島を開き直す）。
 *
 * 操作（`do` の1つは `[名前, ...引数]`。名前の末尾が `?` なら、無くても「無い」にしない）:
 *
 * | 操作 | すること |
 * | --- | --- |
 * | `menu` | 時計を押してメニューを開く |
 * | `tile <id>` | メニューのタイルを押す（閉じていれば開く） |
 * | `board <id>` | 板を開く（確かめの口の `open`。施設まで歩いて入ったときと同じ板） |
 * | `tab <字>` | 板の中のタブのうち、その字を含むものを押す |
 * | `tabs` | 板の中のタブを順に押して、1つずつ撮る |
 * | `help` | 板の中の最初の「？」を押す |
 * | `find <字>` | 板の中で、その字を含む見出しまで送る |
 * | `far` | 「島をながめる」で全景へ |
 * | `zoomOut` | 「見わたす」で引いた近景へ |
 * | `near <遊び場>` | 近景をその遊び場（島の定義の点の id。例 `seedShed`＝ショート編集所の戸口）の前へ降ろし直す（確かめの口の `near`） |
| `peek <所> [倍率]` | 主人公とカメラをその所へ置く（`district:<id>`・`npc:<who>`・`place:<id>`・`island:center`。倍率はいまの近景に掛ける数） |
 * | `presses` | 6つの画面の広さで、塔・屋台の裏・台所・広場に立ち、見えているボタンが何かに覆われていないか（`game_covered.mjs`）。続けて3つの広さで、匂い・店・コンロ・塔の扉の絵のまん中を本当に押し、歩く・席に着く・選び口が開く・登るまで見る |
 * | `pickOne` | いちばん近い点に立って1回拾う（品と、進んだ名所の知らせ） |
 * | `sites` | 口が建設中と返す名所の区画を1つずつ撮る |
 * | `reroute <場所> [beside]` | 話す手順の途中で（`beside` は先に相手のそばまで歩いて）、行き方の一覧からその場所へ歩き、着いたあとに帯の「物語にもどる」と「自動で歩く」で相手へ戻って話せるか |
 * | `veilWalk` | 布をかぶった名所へ「自動で歩く」で着き、「布を外す」を押す（着いた所の1枚も撮る） |
 * | `press <字>` | 決めるボタンの字がその字を含めば押す |
 * | `waitAct <字>` | 決めるボタンにその字が出るまで待つ（住人が通りかかるのを待つ） |
 * | `page <道>` | サイトの面を開く（`/play`） |
 * | `wait <ms>` | 待つ |
 * | `cover` | トップページの表紙を、まっさらな端末で2回開く。最初の1枚（描き手の束を止めた画）と描いたあとを重ね、違えば失敗（`cover_look.mjs`） |
 * | `cover-chapter` | 同じ島を出す章の島の面（`/island/<章>`）を、同じ物差しで |
 * | `shot [後ろに付ける名前]` | 画面を撮る |
 * | `sheetShots` | 板を撮る（長ければ下へ送って3枚まで） |
 * | `fullShot` | 面の全体を撮る |
 * | `story <目標>` | 物語を遊ぶ人と同じ押しかたで目標（`goalReached`。例 `until:memory:c1`）まで進める。届かなければ「無い」 |
 * | `memory` | 思い出の場面が開くまで待つ（開いていなければ決めるボタンで開く） |
 * | `skipTrip <出発のボタン>` | 旅に発つ場面を、途中で「スキップ」で飛ばす（場面がその場で終わるところまで見る） |
 * | `seekFolk <字> [wide]` | 住人のそばに立って、決めるボタンがその字になる所で止まる（`wide` は降り立つ点のまわりも見る） |
 * | `cross [地区,…]` | いまの地区の外の、いちばん近い街並みの点へ「自動で歩く」で歩き、地区をまたいだ直後を撮る（帯に地区の名前が出ていないか） |
 * | `shotAct <字> [後ろに付ける名前]` | 決めるボタンがその字のときに撮る（住人は動くので、撮る前とあとで同じ字のときだけ残す） |
 * | `cookWatch [目標]` | 物語を目標まで進めながら、第3話の料理の場面を撮る（足りない食材の帯・採集の点・調理中・合図・できた） |
 *
 * 場面の `accept` は受入の指摘の番号（`SCENES=accept` で受入の資料に載せる場面だけを回す）。`named: true` の場面は
 * 名指し（id か `accept`）したときだけ回す（既定の「全部」の巡回の長さと表を変えない）
 */
export const SCENES = [
  /*
   * トップページの表紙（島に降りる前）。最初の1枚と、描き手が描いたあとを、まっさらな端末で撮って重ねる。食い違えば赤にする
   * （2026-12-19 から4日間、1枚だけ前の版の島のまま残り、読み込みのあとに島がまるごと替わっていた。巡回は降りたあとしか見ていなかった）
   */
  { id: "cover", label: "トップページの表紙（最初の1枚と、描いたあと）", states: ["new"], own: true, do: [["cover"]] },
  { id: "cover-chapter", label: "章の島の面（最初の1枚と、描いたあと）", states: ["new"], own: true, do: [["cover", "/island/balkans.html"]] },
  /* 店の絵を押す見えない広さが、塔の前で決めるボタンを覆い、「展望の塔にのぼる」で飲食店に入っていた（2026-12-24 の審査） */
  { id: "eat-round", label: "まだ会っていない店をのぞく → レシピを開く → 看板に色が付く → 次に会ったら入れる", named: true, states: ["gourmet"], do: [["eatRound"], ["wait", 4000], ["shot"]] },
  { id: "eat-first", label: "第5話のはじめの1軒: 通りへ歩いていくと目の前で開き、入れる", named: true, states: ["first-eat"], do: [["eatFirst"], ["wait", 4000], ["shot"]] },
  { id: "presses", label: "見えているボタンが、店・コンロの押せる広さに覆われていないか", named: true, states: ["cook"], do: [["presses"], ["near", "tower"], ["wait", 800], ["shot"]] },
  { id: "presses-peek", label: "レシピの無い店の絵を押すと、窓からのぞく", named: true, states: ["gourmet"], do: [["pressPeek"], ["shot"]] },
  { id: "field", label: "フィールド（島に降りた直後）", accept: "②③⑧", fresh: true, do: [["wait", 1500], ["shot"]] },
  { id: "overview", label: "島全体の俯瞰（島をながめる）", accept: "⑧", do: [["far"], ["wait", 1800], ["shot"]] },
  { id: "menu", label: "メニュー（全アイコン）", accept: "①⑧⑨", do: [["menu"], ["wait", 600], ["shot"]] },
  { id: "guest-field", label: "ログインしていない人：島に降りた直後", states: ["guest"], fresh: true, do: [["wait", 1500], ["shot"]] },
  { id: "guest-overview", label: "ログインしていない人：島全体の俯瞰", states: ["guest"], do: [["far"], ["wait", 1800], ["shot"]] },
  { id: "guest-menu", label: "ログインしていない人：メニュー（ログインの入口）", states: ["guest"], do: [["menu"], ["wait", 600], ["shot"]] },
  { id: "guest-place", label: "ログインしていない人：遊びの場所を押したとき（その場のログイン）", states: ["guest"], do: [["tile", "cook"], ["wait", 800], ["shot"]] },
  { id: "guest-wear", label: "ログインしていない人：着せ替え", states: ["guest"], do: [["tile", "wear"], ["wait", 800], ["shot"]] },
  { id: "level", label: "島民レベル", do: [["tile", "level"], ["wait", 800], ["sheetShots"]] },
  /* デイリー依頼はメニューの基本4の1枚（VU-16・VU-28。島民レベルの板の中ではない） */
  { id: "daily", label: "デイリー依頼", do: [["tile", "daily"], ["wait", 800], ["sheetShots"]] },
  { id: "bag", label: "持ち物", do: [["tile", "bag"], ["wait", 800], ["sheetShots"]] },
  { id: "wear", label: "着せ替え", do: [["tile", "wear"], ["wait", 800], ["sheetShots"]] },
  /* 図鑑はメニューの項目ではなく、各趣味の画面の「図鑑」タブ（VU-16・VU-22）。メニューからクッキングを開いて札を押す。
     初めての人（new）はクッキングがまだ開いていない（タイルは島民レベルの板を開く）ので、続けて遊んでいる人だけ */
  { id: "book", label: "図鑑（クッキングの図鑑タブ）", accept: "⑭", states: ["existing"], do: [["tile", "cook"], ["wait", 800], ["tab", "図鑑"], ["wait", 600], ["shot"]] },
  /* 一歩ごとの思い出（物語の仕様 VS-4-1）: 売店で1つ売ると、板の上に配信の1枚が出る。続けて押しても、下の品は売れない。貼ったら、
     メニューの下のアルバムに残っている */
  {
    id: "moment-store",
    label: "売店で売る → 配信の思い出の1枚 → アルバム",
    accept: "VS-4-1",
    named: true,
    states: ["moment-sell"],
    do: [["board", "store"], ["wait", 1200], ["shot", "01-before"], ["mash"], ["shot", "02-moment"], ["click", ".st4-mo .is-gold"], ["wait", 900], ["shot", "03-after"], ["close"], ["wait", 600], ["tile", "album"], ["wait", 1500], ["shot", "04-album"], ["click", ".st4-al-item"], ["wait", 800], ["shot", "05-one"]],
  },
  {
    /* 元気が出る → 思い出の1枚 → 貼った直後に、帯を1回押して補足の全文が出る（1枚が消えたあとに、押せない層が残らない） */
    id: "moment-eat",
    label: "持ち物から食べる → 配信の思い出の1枚 → すぐ帯を押す",
    accept: "VS-4-1",
    named: true,
    states: ["moment-eat"],
    do: [["tile", "bag"], ["wait", 800], ["click", 'button:has-text("食べる")'], ["waitFor", ".st4-mo"], ["wait", 900], ["shot", "01-moment"], ["click", ".st4-mo .is-gold"], ["click", ".st4-band"], ["waitFor", ".st4-band[data-open]"], ["shot", "02-band"]],
  },
  { id: "album", label: "アルバム（物語で済ませた手順の思い出）", accept: "VS-4-1", named: true, states: ["existing", "rich", "new"], do: [["tile", "album"], ["wait", 1800], ["sheetShots"]] },
  { id: "route", label: "行き方", accept: "⑬", do: [["tile", "route"], ["wait", 800], ["sheetShots"]] },
  ...HOBBIES.flatMap((h) => [
    /* 名所写真家は初めての人にはまだ開いていない（受入の⑮「未開放の趣味を押した場面」。押すと Lv0 の趣味の画面が開く。決定の記録 0105） */
    { id: `tile-${h.id}`, label: `${h.name}（メニューの趣味）`, ...(h.id === "photo" ? { accept: "⑮" } : {}), do: [["tile", h.id], ["wait", 800], ["shot"]] },
    { id: `hobby-${h.id}`, label: `${h.name}の画面`, states: ["rich"], do: [["board", `hobby:${h.id}`], ["wait", 1200], ["sheetShots"]] },
    ...(h.id === "pet" ? PET_TABS : HOBBY_TABS).map((t) => ({
      id: `hobby-${h.id}-${t.id}`,
      label: `${h.name}：${t.text}タブ`,
      states: ["rich"],
      do: [["board", `hobby:${h.id}`], ["wait", 800], ["tab", t.text], ["wait", 600], ["shot"]],
    })),
  ]),
  /* まだ始めていない趣味の画面（2026-12-21 の指摘「名所写真館が押せない」。決定の記録 0105・VU-24）。趣味を1つも開いていない
     新しい人が、メニューの影絵から開いて、習熟度は Lv0 と始め方の1行・島クエストの札は始めた人と同じに見える */
  ...["photo", "cook", "gourmet", "travel", "pet"].flatMap((h) => [
    { id: `fresh-${h}`, label: `まだ始めていない${HOBBIES.find((x) => x.id === h)?.name ?? h}の画面（Lv0）`, states: ["new"], do: [["tile", h], ["wait", 1200], ["shot"]] },
    ...(h === "pet"
      ? []
      : [{ id: `fresh-${h}-quest`, label: `まだ始めていない${HOBBIES.find((x) => x.id === h)?.name ?? h}：島クエストタブ`, states: ["new"], do: [["tile", h], ["wait", 1000], ["tab", "島クエスト"], ["wait", 600], ["shot"]] }]),
  ]),
  /* 島クエストの板（2026-12-21 の指摘）。いまの数・上限・次に増えるもの・帯が合っているか */
  ...["cook", "travel", "gourmet", "photo"].map((h) => ({
    id: `coop-${h}`,
    label: `島クエストが進んでいる島：${HOBBIES.find((x) => x.id === h)?.name ?? h}の島クエスト`,
    states: ["coop"],
    do: [["board", `hobby:${h}`], ["wait", 800], ["tab", "島クエスト"], ["wait", 600], ["shot"]],
  })),
  /* ショート編集所はメニューに置かず、島の施設だけ（VU-16。新市街の大通りの事務所の1階）。戸口の前に立って決めるボタンを撮る */
  { id: "studio", label: "ショート編集所（新市街の戸口）", do: [["near", "seedShed"], ["wait", 1200], ["shot"]] },
  /* ペットの家の立つ所は、戸口の前の東の角（料理通りから 15 秒の内。決定の記録 0094 の追記）。着いた主人公がペットの家の前にいるように見えるか */
  { id: "petshop-stand", label: "ペットの家の立つ所（公園の脇。戸口の前の東の角）", states: ["new"], do: [["near", "petshop"], ["wait", 1200], ["shot"]] },
  /* 浴場（旧市街の休む場所の建物。VU-57・決定の記録 0096）を押したときの行き先は市場の通りの南の中庭。浴場の戸口の前と、中庭の休む場所の近景を並べ、中庭から浴場が見えるかを見る */
  /* 名所写真家の撮る手順で、島に名所が建っているのに本人がまだ布を外していない（撮れる名所が0）。帯と印が展望台でなく布をかぶった
     名所を指すか（展望台の前に立って、帯と向きの矢印を撮る）。塔に登ると「撮る」が出ず、岸に布をかぶった名所が見えるか */
  { id: "photo-veil", label: "名所写真家の撮る手順で、布を外す前（帯と展望台の画面）", states: ["veil"], do: [["peek", "place:tower"], ["wait", 1500], ["shot", "band"], ["near", "tower"], ["wait", 1200], ["press", "展望の塔にのぼる"], ["waitFor", '.ph4-top[data-phase="aim"]'], ["wait", 1200], ["shot"]] },
  /* 印へ「自動で歩く」で着いたら「布を外す」が出て、押すと物語が始まる（第5話〈名所写真家〉。記録 #405）。島の開きの口が読めない人でも同じ */
  { id: "veil-walk", label: "布をかぶった名所へ歩いて、布を外す", states: ["veil", "veil-down"], do: [["peek", "place:tower"], ["wait", 1500], ["veilWalk"], ["wait", 900], ["shot"]] },
  /* 名所写真家を始めていない人が、布を外して、その名所の物語を最後まで読む（記録 #451）。最後の知らせは「撮れます」でなく、次の楽しみを言う */
  { id: "veil-early", label: "名所写真家を始める前に、布を外して物語を読み終える", accept: "V-F01-1", named: true, states: ["veil-early"], do: [["near", "plot:white-stairs"], ["wait", 1500], ["shot", "01-veil"], ["press", "布を外す"], ["wait", 12000], ["shot", "02-off"], ["click", '[role="dialog"] button:has-text("とじる")'], ["wait", 900], ["shot", "03-next"], ["waitAct", "お話の続き"], ["press", "お話の続き"], ["wait", 2500], ["shot", "03-walk"], ["waitAct?", "案内鳥"], ["waitAct?", "案内鳥"], ["waitAct?", "案内鳥"], ["shot", "03-bird"], ["press", "案内鳥"], ["waitFor", ".st4-talk", 60000], ["wait", 1500], ["shot", "04-talk"], ["click", ".st4-skip"], ["waitFor", ".st4-mem"], ["wait", 1200], ["shot", "05-memory"], ["click", ".st4-memwrap .st4-end .is-gold"], ["wait", 1200], ["shot", "06-done"], ["wait", 2500], ["shot", "07-after"]] },
  { id: "hammam-press", label: "浴場の戸口の前と、浴場の押し先（旧市街の休む場所）", states: ["new"], do: [["peek", "at:2110,1208"], ["wait", 1200], ["shot", "door"], ["peek", "at:1950,1632"], ["wait", 1200], ["shot"]] },
  /*
   * 着せ替えで持たせた品が、島を歩く姿の手に出るか（料理・外食・名所の写真・珍品。名指ししたときだけ回す）。近くの1枚と、
   * 珍品の人だけ引きの1枚。立たせるのは売店の前（ほかの場面と同じ所）。受入の番号はオーナーの指摘の PR（#1909）
   */
  ...["dish", "dine", "sight", "rare"].map((k) => ({
    id: `hold-${k}`,
    label: `島を歩く姿の手の品（${k}・近く）`,
    accept: "#1909",
    named: true,
    states: [`hold-${k}`],
    do: [["peek", "place:store", 1.7], ["wait", 2500], ["shot"]],
  })),
  /* 品の向き（#1979。決定の記録 0130）: つまみで傾け、ボタンで左右を返し、見本・配信での姿・島を歩く姿が同じ向きになる */
  {
    id: "wear-turn",
    label: "手に持つ品を傾けて左右を反転する（着せ替え → 島を歩く姿）",
    accept: "#1979",
    named: true,
    states: ["hold-dine", "hold-rare"],
    do: [
      ["tile", "wear"], ["wait", 800], ["tab", "手に持つもの"], ["wait", 400], ["click", ".wd-fixgo"], ["wait", 400],
      ["slide", ".wd-tilt input", -45], ["click", ".wd-flip"], ["waitFor", '.wd-flip[aria-pressed="true"]'], ["wait", 1500], ["shot"],
      ["click", ".wd-fix-ok"], ["wait", 300], ["close"], ["peek", "place:store", 1.4], ["wait", 2500], ["shot", "walk"],
    ],
  },
  { id: "hold-wide", label: "島を歩く姿の手の品（珍品・引き）", accept: "#1909", named: true, states: ["hold-rare"], do: [["peek", "place:store", 0.7], ["wait", 2500], ["shot"]] },
  /* 島の発展はメニューに置かず、各趣味の「島クエスト」タブ（VU-16・VU-23） */
  /*
   * **対象の名前で言う頼み**（決定の記録 0126）を、5つの状態で並べて見る: 帯・デイリー・島クエスト（名所と施設）・島民レベル・
   * 遊んだ直後の知らせ・4か所の工事。`SCENES=quest-*` か `SCENES=0126` で回す
   */
  { id: "quest-band", label: "帯と「いまやること」の頼み", accept: "0126", named: true, fresh: true, states: ["q-new", "q-mid", "q-all", "q-nopet", "q-nolm"], do: [["wait", 2500], ["endTalk"], ["wait", 800], ["shot"]] },
  { id: "quest-daily", label: "デイリー依頼（名指し）", accept: "0126", named: true, states: ["q-new", "q-mid", "q-all", "q-nopet", "q-nolm"], do: [["tile", "daily"], ["wait", 900], ["sheetShots"]] },
  { id: "quest-land", label: "島クエスト：同時に建てている名所", accept: "0126", named: true, states: ["q-new", "q-mid", "q-all", "q-nopet", "q-nolm"], do: [["board", "hobby:photo:quest"], ["wait", 900], ["sheetShots"]] },
  { id: "quest-stove", label: "島クエスト：コンロ", accept: "0126", named: true, states: ["q-new", "q-mid", "q-all", "q-nopet", "q-nolm"], do: [["board", "hobby:cook:quest"], ["wait", 900], ["sheetShots"]] },
  { id: "quest-level", label: "島民レベルの「いまやること」", accept: "0126", named: true, states: ["q-new", "q-mid", "q-all", "q-nopet", "q-nolm"], do: [["tile", "level"], ["wait", 900], ["sheetShots"]] },
  { id: "quest-bag", label: "持ち物（空の札の1行）", accept: "0126", named: true, states: ["q-new", "q-mid", "q-all", "q-nopet", "q-nolm"], do: [["tile", "bag"], ["wait", 900], ["sheetShots"]] },
  { id: "quest-news", label: "採った直後の知らせ（品と、進んだ名所）", accept: "0126", named: true, fresh: true, states: ["q-new", "q-mid", "q-all", "q-nopet", "q-nolm"], do: [["wait", 2500], ["endTalk"], ["pickOne"], ["shot"]] },
  { id: "quest-sites", label: "工事中の名所の4か所", accept: "0126", named: true, states: ["q-new", "q-mid", "q-all", "q-nopet", "q-nolm"], do: [["sites"]] },
  { id: "coop", label: "島の発展（クッキングの島クエストタブ）", states: ["existing"], do: [["tile", "cook"], ["wait", 800], ["tab", "島クエスト"], ["wait", 600], ["shot"]] },
  /* 買って、まだ受け取っていない品の「準備中」の行（VU-61 の注。名指ししたときだけ回す） */
  /* 美食家 Lv1 の人のレシピ屋の美食家の棚と、美食家の画面の「レベルごとに増えるもの」（2026-12-21 の指摘。同じ料理が出るか。記録 #402） */
  { id: "dish-shelf", label: "レシピ屋：美食家 Lv1 の人の美食家の料理の棚", accept: "#402", named: true, states: ["gourmet"], do: [["board", "recipe"], ["wait", 1200], ["sheetShots"]] },
  { id: "dish-ladder", label: "美食家の画面：美食家 Lv1 の人のレベルごとに増えるもの", accept: "#402", named: true, states: ["gourmet"], do: [["board", "hobby:gourmet"], ["wait", 1200], ["sheetShots"]] },
  { id: "dish-book", label: "美食家の図鑑：受け取って、まだ食べていない料理", accept: "#428", named: true, states: ["dish-new"], do: [["board", "hobby:gourmet:book"], ["wait", 1200], ["sheetShots"], ["click", "li[data-own] button"], ["wait", 600], ["shot", "09-detail"]] },
  { id: "dish-take", label: "料理を受け取る手順 → 受け取った直後の知らせ", accept: "#428", named: true, states: ["dish-take"], do: [["wait", 1500], ["endTalk"], ["click", ".st4-band"], ["waitFor", ".st4-follow"], ["click", '[data-follow^="dish:"]'], ["wait", 1000], ["shot", "01-step"], ["click", ".st4-go"], ["wait", 900], ["shot", "02-got"], ["wait", 1200], ["shot", "03-after"]] },
  { id: "dish-route", label: "行き方：飲食店街の3つ", accept: "#428", named: true, states: ["dish-new"], do: [["board", "route"], ["wait", 1200], ["sheetShots"]] },
  { id: "bought-recipe", label: "レシピ屋：買って受け取る前の品（準備中）", accept: "#1926", named: true, states: ["bought"], do: [["board", "recipe"], ["wait", 1200], ["sheetShots"]] },
  { id: "bought-kitchen", label: "宿の台所：買って受け取る前のレシピ（準備中）", accept: "#1926", named: true, states: ["bought"], do: [["near", "kitchen"], ["wait", 1500], ["press", "料理する"], ["wait", 900], ["shot"]] },
  { id: "bought-station", label: "乗り場：買って受け取る前の行き先（準備中）", accept: "#1926", named: true, states: ["bought"], do: [["board", "travel"], ["wait", 1200], ["sheetShots"]] },
  /*
   * 追う物語の切り替えと、売店に入る手順（記録 #398。VU-66。名指ししたときだけ回す）。左上の帯を押して一覧から選び、島の画面の
   * 操作だけで（建物は歩いて入る）マルゲリータの物語を受け取るまで進め、手順が替わるたびに撮る（`followRun`）
   */
  {
    id: "follow-run",
    label: "追う物語の切り替え → フレッド → 売店に入る → 受け取る",
    accept: "#398",
    named: true,
    states: ["follow"],
    do: [["wait", 1500], ["endTalk"], ["shot", "01-band"], ["click", ".st4-band"], ["waitFor", ".st4-follow"], ["shot", "02-list"], ["click", '[data-follow="recipe:olive-margherita"]'], ["wait", 1200], ["shot", "03-picked"], ["followRun", "recipe:olive-margherita"]],
  },
  /* 図鑑の準備中の行から「物語を見る」で始める（記録 #398。VU-66） */
  {
    id: "follow-book",
    label: "図鑑の準備中 → 物語を見る → 左上の帯",
    accept: "#398",
    named: true,
    states: ["follow"],
    do: [["board", "hobby:cook:book"], ["wait", 1200], ["sheetShots"], ["click", '[data-story="recipe:chicken-cream-stew"]'], ["wait", 1500], ["endTalk"], ["shot", "band"]],
  },
  { id: "store", label: "売店", do: [["board", "store"], ["wait", 800], ["sheetShots"]] },
  { id: "market", label: "市場", do: [["board", "market"], ["wait", 800], ["sheetShots"]] },
  { id: "help-ingame", label: "遊び方（ゲーム内の「？」）", do: [["board", "travel"], ["wait", 800], ["help"], ["wait", 400], ["shot"]] },
  { id: "howto-menu", label: "遊び方（メニューのボタン）", do: [["tile", "howto"], ["wait", 2500], ["shot"]] },
  { id: "howto-page", label: "遊び方（/play ページ）", do: [["page", "/play"], ["wait", 1500], ["shot"], ["fullShot"]] },
  { id: "npc-bird", label: "NPC との会話（案内鳥・物語）", accept: "⑥", do: [["wait", 2500], ["endTalk"], ["peek", "npc:bird"], ["wait", 1200], ["shot", "stand"], ["press", `${NPC.bird}と話す`], ["wait", 900], ["shot"]] },
  ...["nextlevel", "takashi", "chef", "fred"].map((who) => ({
    id: `npc-${who}`,
    label: `NPC の立ち位置（${NPC[who]}）`,
    do: [["wait", 2500], ["endTalk"], ["peek", `npc:${who}`], ["wait", 1200], ["shot"], ["press?", `${NPC[who]}と話す`], ["wait", 900], ["shot?", "talk"]],
  })),
  /* Ver.4 の地区は旧市街・境目の広場・新市街の3つ（`v4/district.ts` の `DISTRICTS4`。バザールは境目の広場になった） */
  { id: "district-ring", label: "街並み：境目の広場", do: [["peek", "district:ring", 0.75], ["wait", 1500], ["shot"]] },
  { id: "district-ring-wide", label: "街並み：境目の広場（引き）", do: [["peek", "district:ring", 0.45], ["wait", 1500], ["shot"]] },
  { id: "district-newtown", label: "街並み：新市街", do: [["peek", "district:newtown", 0.75], ["wait", 1500], ["shot"]] },
  { id: "district-newtown-wide", label: "街並み：新市街（引き）", do: [["peek", "district:newtown", 0.45], ["wait", 1500], ["shot"]] },
  { id: "district-oldtown", label: "街並み：旧市街", do: [["peek", "district:oldtown", 0.75], ["wait", 1500], ["shot"]] },
  { id: "district-oldtown-wide", label: "街並み：旧市街（引き）", do: [["peek", "district:oldtown", 0.45], ["wait", 1500], ["shot"]] },
  /* 横に長い施設の絵（第3便 I3）が区画に収まって、隣の建物と通りに重ならないか（2026-12-16） */
  { id: "town-cafe-wide", label: "街並み：大通りの西の角（カフェとペットの家。引き）", do: [["peek", "at:2000,2230", 0.45], ["wait", 1500], ["shot"]] },
  { id: "town-terminal-wide", label: "街並み：乗り場と売店（引き）", do: [["peek", "at:3250,2230", 0.45], ["wait", 1500], ["shot"]] },
  /* 人と物の縮尺（決定の記録 0095）: 店構えと乗り場のバスの横に主人公を立たせる（焼き場の2軒は店の戸口・テラス席は飲食店街の東の立つ所・バスは前の端。
     バスの引きは、車体の長さ 330 が入る倍率） */
  { id: "scale-bazaar-w", label: "縮尺：焼き場の西の店構えと主人公", do: [["peek", "at:1850,1494"], ["wait", 1500], ["shot"]] },
  { id: "scale-bazaar-e", label: "縮尺：焼き場の東の店構えと主人公", do: [["peek", "at:2075,1494"], ["wait", 1500], ["shot"]] },
  { id: "scale-ring", label: "縮尺：環状の大通りのテラス席と主人公", do: [["peek", "at:3785,1679"], ["wait", 1500], ["shot"]] },
  { id: "scale-cafe", label: "縮尺：大通りのカフェのテラス席と主人公", do: [["peek", "at:1940,2364"], ["wait", 1500], ["shot"]] },
  { id: "scale-coach", label: "縮尺：乗り場の前のバスと主人公", do: [["peek", "at:3340,2463"], ["wait", 1500], ["shot"]] },
  { id: "scale-coach-wide", label: "縮尺：乗り場の前のバスと主人公（引き）", do: [["peek", "at:3340,2463", 0.5], ["wait", 1500], ["shot"]] },
  /* 主人公が立つ所を、手前の屋根と木が隠さないか（決定の記録 0096）。市場の通りの戸口（焼き場の2軒は scale-bazaar-w・-e）と、
     直す前に覆われる割合の大きかった3か所（揺する木 1・旧市街の休む場所・揺する木 3。どれもオリーブか中庭） */
  { id: "stand-recipe", label: "立つ所：レシピ屋の戸口", do: [["peek", "at:2610,1494"], ["wait", 1500], ["shot"]] },
  { id: "stand-market", label: "立つ所：市場の前", do: [["peek", "at:2400,1528"], ["wait", 1500], ["shot"]] },
  { id: "stand-shake1", label: "立つ所：揺する木 1", do: [["peek", "at:3350,2948"], ["wait", 1500], ["shot"]] },
  { id: "stand-rest-old", label: "立つ所：旧市街の休む場所（市場の通りの南の中庭）", do: [["peek", "at:1950,1632"], ["wait", 1500], ["shot"]] },
  { id: "stand-shake3", label: "立つ所：揺する木 3", do: [["peek", "at:1880,2948"], ["wait", 1500], ["shot"]] },
  /* 旧市街の中庭の菜園（名所の予定地の空き区画）。引きの画で畝が濃い縞に見えないか（2026-12-16） */
  { id: "town-garden-wide", label: "街並み：旧市街の中庭の菜園（引き）", do: [["peek", "at:2800,1100", 0.3], ["wait", 1500], ["shot"]] },
  /*
   * 住人との会話。島のボタンはどの手順のあいだも出す（VU-43 の注）。降りた直後は案内鳥のそばで物語の相手と話すボタンが
   * 先に出るので、物語を第2話の「はじめての旅に出る」まで進めてから、住人のそばに立つ。住人は立っている主人公から空けて歩く（scene.ts の `FOLK_GAP_ME`）
   */
  { id: "npc-folk", label: "住人との会話", states: ["new"], do: [["tutorial", "until:k77:dispatch"], ["seekFolk", "話す", "wide"], ["press", "話す"], ["talkOpens"], ["wait", 900], ["shot"]] },
  /*
   * 島民レベルが上がったときの祝いの札（`.u4-gain`）。初めての人が第2話の「はじめての旅に出る」を終えると島民レベル 2 に
   * 上がる（受入の巡回の通しのプレイの記録）。物語が進んで置き場の書類が変わるので、いちばん最後に回す。物語を遊ぶ人と同じ押しかたで、その次の手順（第2話の思い出）まで進めて札を撮る
   */
  { id: "levelup", label: "島民レベルが上がった（祝いの札）", states: ["new"], do: [["tutorial", "until:memory:c2"], ["close"], ["waitFor", ".u4-gain"], ["wait", 700], ["shot"]] },
  /* 話す手順の途中で、行き方から採集の場所へ寄り道して戻る（着いたあと帯の相手への印が戻らず、帯だけが残った。記録 #405） */
  { id: "reroute-place", label: "話す相手のそばから、行き方で別の場所（宿の台所）へ歩いて着き、相手のところへ戻る", states: ["new"], do: [["tutorial", "until:talk:takashi.c2end"], ["reroute", "kitchen", "beside"], ["wait", 500], ["shot"]] },
  { id: "reroute", label: "話す手順の途中で行き方から寄り道して、相手のところへ戻る", states: ["new"], do: [["tutorial", "until:talk:takashi.c2end"], ["reroute", "gather"], ["wait", 500], ["shot"]] },
  /*
   * ───── 受入の資料だけの場面（`named: true`。`SCENES=accept` か id で名指ししたときだけ回す）─────
   * 既存の人の2つは、主人公の位置とカメラを動かすので、既存の人の場面のいちばん後ろに置く
   */
  /*
   * ④ 望遠鏡（見わたす）を戻した。島の上の「見わたす」を押した直後の引いた近景。前の場面の `peek` は近景の倍率を固定したまま
   * 残り、見わたすを押しても引かない（2026-12-16 の受入の巡回で見た）ので、島を開き直してから押す
   */
  { id: "zoom", label: "見わたす（望遠鏡を押した直後）", accept: "④", named: true, fresh: true, states: ["existing"], do: [["endTalk"], ["zoomOut"], ["waitFor", '.gi-zoom[data-zoom="small"]'], ["wait", 1500], ["shot"]] },
  /* ⑥ 地区の名前は帯に出さない（案内鳥が話すのは物語の案内だけ）。降り立つ点から、いちばん近いほかの地区の街並みへ歩いて、またいだ直後を撮る */
  { id: "cross", label: "地区をまたいだ直後（帯に地区の名前が出ない）", accept: "⑥", named: true, fresh: true, states: ["existing"], do: [["cross"]] },
  /* ⑦ 第1話の思い出の場面（写真・日付と場所・題・本人の一言） */
  { id: "c1-memory", label: "第1話の思い出の場面", accept: "⑦", named: true, states: ["story"], do: [["story", "until:memory:c1"], ["memory"], ["wait", 2500], ["shot"]] },
  /* ⑤ 第1話の途中（帯が「ネクストレベルニキと話す」）で、ほかの住人と話す。`stand` は話す前（帯と「話す」のボタン） */
  {
    id: "c1-folk",
    label: "第1話の途中で住人と話す（帯はネクストレベルニキと話す）",
    accept: "⑤",
    named: true,
    states: ["story"],
    do: [["story", "until:talk:nextlevel.c1end"], ["seekFolk", "話す", "wide"], ["shotAct", "話す", "stand"], ["press", "話す"], ["talkOpens"], ["wait", 900], ["shot"]],
  },
  /*
   * ⑪ コンロの調理中と合図（と、できた）・1品目の長さ ／ ⑫ 料理に足りない食材の帯と、近い採集の点の印。
   * 第3話「コンロで料理を作る」まで進め、そこから遊ぶ人と同じ押しかたで1品目ができるまで続けて、途中を撮る
   */
  { id: "c3-cook", label: "第3話 コンロの料理（足りない食材の帯・採集の点・調理中・合図）", accept: "⑪⑫", named: true, states: ["story"], do: [["story", "until:k77:cook"], ["cookWatch"]] },
  /*
   * **旅の一連**（VU-93・決定の記録 0122）。乗り場で選ぶ → 発つ場面 → 島に戻って荷物を待つ → 届いた荷物を受け取る → 旅先の写真。
   * 見る所: 場面のあいだ島の自分が見えない・場面のあと乗り場の板が閉じている・待つ字が「荷物が届くまで」・写真を続けて2枚見せない
   */
  {
    id: "trip-go", label: "旅：出発 → 発つ場面 → 荷物を待つ", accept: "#1966", states: ["trip-first"], fresh: true,
    do: [["board", "travel"], ["wait", 1200], ["shot", "01-station"], ["click", 'button.u4-btn:has-text("出発")'], ["waitFor", ".dp"], ["wait", 500], ["shot", "02-leave"], ["wait", 900], ["shot", "03-there"], ["gone", ".dp"], ["wait", 900], ["shot", "04-after"], ["memory"], ["endTalk"], ["wait", 1200], ["shot", "05-wait"], ["board", "travel"], ["wait", 1200], ["shot", "06-parcel"]],
  },
  {
    id: "trip-skip", label: "旅：発つ場面を押して飛ばす", accept: "#1966", states: ["trip-more"], fresh: true,
    do: [["board", "travel"], ["wait", 1200], ["shot", "01-arrived"], ["click", 'button.u4-btn:has-text("荷物を受け取る")'], ["waitFor", ".st4-got"], ["wait", 1200], ["shot", "02-open"], ["click", ".st4-got button.u4-btn"], ["wait", 900], ["click", 'button.u4-btn:has-text("荷物を受け取る")'], ["waitFor", ".st4-got"], ["wait", 1200], ["shot", "03-rare"], ["click", ".st4-got button.u4-btn"], ["wait", 900], ["shot", "04-empty"], ["skipTrip", 'button.u4-btn:has-text("出発")'], ["gone", ".dp"], ["wait", 700], ["shot", "05-back"], ["wait", 3500], ["shot", "06-home"]],
  },
  {
    id: "trip-first-parcel", label: "旅：はじめての荷物（受け取ると思い出の場面が開く）", accept: "#1966", states: ["trip-home"], fresh: true,
    do: [["near", "busstop"], ["wait", 1200], ["shot", "01-door"], ["press", "荷物を受け取る"], ["waitFor", ".st4-got"], ["wait", 1200], ["shot", "02-open"], ["click", ".st4-got button.u4-btn"], ["memory"], ["wait", 900], ["shot", "03-memory"]],
  },
];

/**
 * **動画の台本。** 静止画も動画も、表紙（全景）で「島を歩く」を押して降りる（遊ぶ人と同じ入りかた）。
 * `from: "walk"` は `/?walk=1`（遊び方のページの「あやと島へ」と同じ入口）で、表紙を通らずに降りる。
 * 操作は静止画と同じものに、`tutorial`（物語を自動で進める）と `walkTo <場所>`（行き方の「自動で歩く」で歩く）を足す。
 * 動画では操作のあいだに `pace` ミリ秒ずつ間を置く（見て分かる速さ）。
 */
export const VIDEOS = [
  { id: "tutorial", label: "初めて島に降りてからチュートリアルを進める", states: ["new"], do: [["tutorial"]] },
  {
    id: "walk",
    label: "地区間を歩いて移動（新市街 → バザール → 新市街 → 旧市街）",
    states: ["new"],
    do: [["walkTo", "market"], ["walkTo", "tower"], ["walkTo", "edit"]],
  },
  {
    id: "menu-flow",
    label: "メニューの開閉と画面遷移",
    pace: 900,
    do: [
      ["menu"], ["wait", 600], ["tile", "level"], ["wait", 1500], ["close"],
      /*
       * 図鑑はメニューの項目ではなく、各趣味の画面の図鑑の札（VU-16・VU-22）。初めての人にも開いている旅歩きの画面を開き、
       * 図鑑の札へ替えてから閉じる
       */
      ["tile", "travel"], ["wait", 1200], ["tab", "図鑑"], ["wait", 1200], ["close"],
      ["tile", "bag"], ["wait", 1200], ["close"],
      ["tile", "wear"], ["wait", 1200], ["close"],
      ["tile", "route"], ["wait", 1200], ["close"],
      ["menu"], ["wait", 600], ["closeMenu"], ["wait", 600],
    ],
  },
  {
    id: "menu-walk",
    label: "遊び方のページの入口（/?walk=1）から降りて、メニューの板を開いて閉じる",
    from: "walk",
    states: ["new"],
    pace: 900,
    do: [["menu"], ["wait", 600], ["tile", "level"], ["wait", 1500], ["close"], ["wait", 1500], ["menu?"], ["wait", 600], ["closeMenu"]],
  },
  /*
   * **通しのプレイ**（`docs/island-standards.md` §36.6。`play: true`）。受入の巡回の既定には入れず、`tools/sprites/game_play.mjs`
   * が名指しして回す（手助けなし・止まった手順で終了コード 1）。画面の操作だけで進め、状態は差し込まない
   */
  {
    id: "play",
    /*
     * PR ごとの合格の線（決定の記録 0090 の2つ目の改め 2026-12-16・§36.6）: 上限の時間（`TUTORIAL_SEC`）まで止まらずに進み、
     * 第4話の料理の手順（`k77:n:cook:40`）に入っていること。3つ目の趣味に届けばそこで終える。料理の手順を終えて、つぎの趣味を
     * 選ぶのが島民レベルを待っている（決定の記録 0102）ところまで進めば、そこで終える。3つ目の趣味まで届くかは毎晩の長い回で見る
     */
    label: "通しのプレイ（新規。最初の会話から、止まらずに第4話の料理の手順まで。3つ目の趣味に届けばそこまで）",
    states: ["new"],
    play: true,
    do: [["tutorial", "hobbies:3", "k77:n:cook:40"]],
  },
  {
    id: "long",
    /* 日をまたぐ長い回（毎晩・手で起こしたとき。PR では回さない）。時計を進めて日をまたぎ、デイリー依頼を画面の操作でこなす */
    label: "日をまたぐ長い回（新規。最初の会話から5つの趣味が全部開くまで）",
    /* 本番と同じく名所が1つ建った島（字だけの長い回と同じ）。名所が無い島の待ちは `text-photo-wait` が見る */
    states: ["isle1"],
    play: true,
    long: true,
    do: [["tutorial", "hobbies"]],
  },
  {
    id: "long6",
    /* 長い回の後ろ半分だけ（`PLAY=long6`。手で起こして直しを早く確かめるため。毎晩は回さない） */
    label: "日をまたぐ長い回の後ろ半分（第6話の頭から5つの趣味が全部開くまで）",
    states: ["at6"],
    play: true,
    long: true,
    do: [["tutorial", "hobbies"]],
  },
  {
    id: "resume",
    label: "途中で閉じて開き直す（第2話の途中で読み直し、続きから再開する）",
    states: ["new"],
    play: true,
    do: [["tutorial", "until:k77:dispatch"], ["reopen"], ["tutorial", "more:2"]],
  },
  /*
   * **画面の字だけで進む通しのプレイ**（記録 #398・#399。`tools/sprites/game_textplay.mjs` が名指しして回す）。手順の id・行き先の表を
   * 使わず、帯の題・字・補足と、決めるボタン・板・行き方の字だけで押すものを選ぶ（`textPlay`）。島クエストの板（4種）は段ごとに口の数と比べる
   */
  { id: "text-tutorial", label: "字だけのプレイ: 新しく始めた人のチュートリアル（美食家を選ぶ。第1話〜第9話の終わり。PR では第4話の料理の手順まで）", states: ["isle1"], play: true, do: [["textPlay", "tutorial"]] },
  { id: "text-tutorial-photo", label: "字だけのプレイ: 新しく始めた人のチュートリアル（名所写真家を選ぶ。第1話〜第9話の終わり）", states: ["isle1"], play: true, do: [["textPlay", "tutorial-photo"]] },
  { id: "text-photo-wait", label: "字だけのプレイ: 名所が建っていない島で、名所写真家の撮る手順の待ちの補足が出るまで", states: ["nolm"], play: true, do: [["textPlay", "photo-wait"]] },
  { id: "text-recipe", label: "字だけのプレイ: 一般公開の戻しのあとの人が、チュートリアル途中でレシピを買い、帯から物語を切り替えて受け取るまで", states: ["reset"], play: true, do: [["textPlay", "recipe"]] },
  { id: "text-trip", label: "字だけのプレイ: 一般公開の戻しのあとの人が、旅先を買って受け取り、旅に出て荷物を受け取るまで", states: ["reset"], play: true, do: [["textPlay", "trip"]] },
  { id: "text-dish", label: "字だけのプレイ: 美食家を選んだ人が、レシピ屋で料理を買って受け取り、料理通りで食べるまで", states: ["gourmet"], play: true, do: [["textPlay", "dish"]] },
  { id: "text-side-eat", label: "字だけのプレイ: 作った料理を先に売った人が、第3話の「食べる」を越えるまで", states: ["side-eat"], play: true, do: [["textPlay", "side-eat"]] },
  { id: "text-side-media", label: "字だけのプレイ: 素材を先に売った人が、第5話の「編集所に素材を入れる」を越えるまで", states: ["side-media"], play: true, do: [["textPlay", "side-media"]] },
  { id: "text-side-coins", label: "字だけのプレイ: コインの足りない人が、第4話の「レシピを買う」を越えるまで", states: ["side-coins"], play: true, do: [["textPlay", "side-coins"]] },
  { id: "text-side-cook2", label: "字だけのプレイ: パンを1つ焼いてから、帯の名指す料理（暗殺者のパスタ）を作って、第6話の「料理を作る」を越えるまで", states: ["side-cook2"], play: true, do: [["textPlay", "side-cook2"]] },
  { id: "text-side-pet", label: "字だけのプレイ: 前からペットを飼っている人が、第7話を終えるまで", states: ["side-pet"], play: true, do: [["textPlay", "side-pet"]] },
  { id: "text-chapter8", label: "字だけのプレイ: 第7話を終えた人が、第8話が開くのを待つ帯から始めて、第8話を終えるまで", states: ["after7"], play: true, do: [["textPlay", "chapter8"]] },
  { id: "text-chapter9", label: "字だけのプレイ: 第8話を終えた人が、第9話が開くのを待つ帯から始めて、第9話を終えるまで", states: ["after8"], play: true, do: [["textPlay", "chapter9"]] },
  {
    id: "continue",
    label: "既存のプレイヤーのデータから続ける（帯と目的地が出て、次の手順へ進む）",
    /* 既存（Ver.3 から移行しただけの人）は第1話の案内鳥の会話から始まる（12/15 の実測）。続きの形は、物語を進めた人（`rich`）で見る */
    states: ["rich"],
    play: true,
    do: [["expectAim"], ["tutorial", "more:1"]],
  },
];

/** チュートリアルを自動で進めるときの決め */
export const TUTORIAL = {
  /** 動画1本の上限（秒） */
  maxSec: Number(process.env.TUTORIAL_SEC || 420),
  /** 手順が進まないまま、この秒数たったら「止まった」 */
  stallSec: Number(process.env.STALL_SEC || 25),
  /** 止まったあと、手助け（行き方で歩かせる・届かなければ主人公を置く）で先を見る。手助けした所は表に「手助け」と出す */
  assist: process.env.ASSIST !== "0" && process.env.STRICT !== "1",
  /**
   * 画面が「待っている」と示している（物語の待ちの残り時間・コンロの「調理中」・施設の残り時間の札）あいだは、
   * 止まりの時計を進めない。ただし1つの手順でこの秒数を超えて待ったら止まりに数える（待ちが明けない画面を見逃さない）
   */
  waitMaxSec: Number(process.env.WAIT_MAX_SEC || 420),
  /** 通しのプレイの判定（`game_play.mjs`）。止まり・目標に届かない・確かめの不一致で終了コード 1 */
  strict: process.env.STRICT === "1",
  /**
   * 手助けの行き先。`talk:<NPC>.*` は NPC の立ち位置、`go:<場所>` はその場所、`k77:pick|shake` は採集の点が決まりで、
   * それ以外の手順はこの表で引く（`place:<場所>` へ歩いて決めるボタン、`tile:<メニューの札>` はメニューから開く、
   * `board:<板>` はその板を開く）
   */
  steps: {
    "k77:dispatch": "place:busstop",
    "k77:receiveTrip": "place:busstop",
    "k77:trip2city": "place:busstop",
    "k77:dispatch2": "place:busstop",
    "play:dispatch": "place:busstop",
    "reward:recipe:assassins-pasta": "place:kitchen",
    "k77:cook": "board:cook",
    "k77:eat": "tile:bag",
    "k77:cook2": "board:cook",
    "tap:dishes": "place:kitchen",
    "k77:sellShop": "board:store",
    "k77:sellMedia": "board:store",
    "k77:buyRecipe": "place:recipe",
    "k77:enqueue": "place:edit",
    "k77:receiveEdit": "place:edit",
    "k77:adoptPet": "place:petshop",
    /* 図鑑はクッキングの画面の図鑑の札（`story/aim.ts` の `OPEN_BOARD`。VU-22）。メニューの「クッキング」から開いて札を選ぶ */
    "open:book": "tile:cook",
    "open:daily": "tile:daily",
    "open:level": "tile:level",
    /* 第4話の終わり「美食家か名所写真家を選ぶ」は、島民レベルの画面の選ぶ段で選ぶ（V-A05-2） */
    choose: "tile:level",
    "wear:dish": "tile:wear",
    "wear:pet": "tile:wear",
  },
  /**
   * 板の中で品を選んでから決める手順（遊ぶ人が板を開いて、タブを選び、品のマスを押す）。`tab` はタブの字（タブの無い板は書かない）、
   * `grid` は品のマスの並び（既定は板の中の最初のマスの並び）。選んだあとの決めるボタン（「食べる」など）は、板の中の金のボタンとして押す
   * - 編集所は素材のマス（`screens/place/EditRoom4.tsx` の `er4-media`）を選んでから「編集に入れる」。選ばないと決めるボタンが押せず、
   *   金のボタンを2回まで押す決まりで板を閉じ、第5話の「編集所に素材を入れる」で止まった（長い回 2026-12-16）
   */
  picks: {
    "k77:eat": { tab: "料理" },
    "open:book": { tab: "図鑑", cell: false },
    "k77:enqueue": { grid: ".er4-media" },
  },
};

/* ============================================================================================ 道具 */

const ROOT = repoRoot();
const ORIGIN = (process.env.ORIGIN || "").replace(/\/$/, "");
const OUT = fromRoot(process.env.OUT || "out/game_tour");
const pick = (env, all) => {
  const v = (process.env[env] || "").trim();
  if (!v || v === "all") return all;
  const want = v.split(",").map((s) => s.trim()).filter(Boolean);
  return all.filter((x) => want.some((w) => (w.endsWith("*") ? x.id.startsWith(w.slice(0, -1)) : x.id === w)));
};
/**
 * **台本を外から渡す**（`SCRIPT=<.mjs の道>`）。そのファイルが export する `DEVICES`・`STATES`・`SCENES` を頭の台本の
 * 代わりに使う（操作の名前はこのファイルの表のまま）。状態に `from: "existing"` と `patch(書類, いま)` を持たせると、既存の人の
 * 書類を移行したあとに手を入れた人で撮れる。`seed(置き場, いま)` を持たせると、島の書類（建った名所など）も置ける。遊び方の面の図（`tools/sprites/play_figs.mjs`）が、図の置き場ごとの撮り方を渡す
 */
const EXT = process.env.SCRIPT ? await import(pathToFileURL(fromRoot(process.env.SCRIPT)).href) : {};
const ONLY_DEVICES = pick("DEVICES", EXT.DEVICES ?? DEVICES);
const ONLY_STATES = pick("STATES", EXT.STATES ?? STATES);
/**
 * 回す静止画の場面。id をカンマで（末尾の `*` は前方一致）、`accept` は受入の資料に載せる場面（`accept` を持つ場面）を
 * まとめて指す。`named: true` の場面は名指ししたときだけ回す（空・`all` の「全部」には入れない）。`none` で撮らない
 * @param {string | undefined} want `SCENES` の字
 * @param {object[]} [all] 台本
 * @return {object[]} 場面（台本の順のまま。物語を進める場面は順が意味を持つ）
 */
export function scenesFor(want, all = SCENES) {
  const v = (want || "").trim();
  if (!v || v === "all") return all.filter((x) => !x.named);
  const ids = v.split(",").map((x) => x.trim()).filter(Boolean);
  return all.filter((x) => ids.some((w) => (w === "accept" ? !!x.accept : w.endsWith("*") ? x.id.startsWith(w.slice(0, -1)) : x.id === w)));
}
const ONLY_SCENES = scenesFor(process.env.SCENES, EXT.SCENES ?? SCENES);
/**
 * **通しのプレイの仕事に回す分**（`game_play.mjs` が、通しのあとに続けて回す）。巡回の仕事は1本で上限が 90 分、遅い実行機の日は
 * 静止画と動画だけで 81 分かかり、後ろに足した検査に届かないまま打ち切られた（2026-12-23）。減らさずに、空いている仕事へ移す。
 * 名指しの無い巡回はこの分を回さず「どこで回るか」を1行出す。ここの行を消すときは、代わりに回る所を先に作る
 * （`game_flip_selftest.mjs` が、行と渡し先の両方を見る）
 */
export const SIDE = [
  { id: "flip", label: "切り替わりの全コマと、入口を続けて押す", env: { SCENES: "none", VIDEOS: "none", FLIP: "1" } },
  { id: "pc-videos", label: "PC の動画（歩く・メニュー）", env: { DEVICES: "pc", SCENES: "none", VIDEOS: "walk,menu-flow,menu-walk", FLIP: "0" } },
  /* 画面の広さを替えて何度も開き直し、店とコンロを本当に押すので、1場面で2分を超える */
  /* 店に会うたびに画面を開き直すので、1場面で30秒を超える */
  { id: "eat-round", label: "美食家の1周（のぞく → レシピを開く → 入る）と、はじめの1軒", env: { SCENES: "eat-round,eat-first,presses-peek", STATES: "gourmet,first-eat", VIDEOS: "none", FLIP: "0" } },
  { id: "presses", label: "ボタンが覆われていないか・店とコンロを本当に押す", env: { SCENES: "presses", STATES: "cook", VIDEOS: "none", FLIP: "0" } },
];
/** 名指しの無い巡回で、通しのプレイの仕事に回した動画か */
export const sideVideo = (dev, v) => SIDE.some((x) => x.env.DEVICES === dev.id && x.env.VIDEOS.split(",").includes(v.id));
/**
 * 回す動画。通しのプレイ（`play: true`）は名指ししたときだけ回す（受入の巡回の既定の「全部」には入れない）
 * @param {string | undefined} want `VIDEOS` の字
 * @return {object[]} 動画の台本
 */
export function videosFor(want) {
  const v = (want || "").trim();
  if (["0", "none", "no"].includes(v)) return [];
  if (!v || v === "all") return VIDEOS.filter((x) => !x.play);
  const ids = v.split(",").map((x) => x.trim()).filter(Boolean);
  return VIDEOS.filter((x) => ids.some((w) => (w.endsWith("*") ? x.id.startsWith(w.slice(0, -1)) : x.id === w)));
}
const ONLY_VIDEOS = videosFor(process.env.VIDEOS);
const DEBUG = process.env.DEBUG === "1";
/**
 * 自己テストの対照（`game_playthrough_selftest.mjs`）。`BREAK=tired`: スタミナで断られた店・塔で休みに行く手を外す。
 * `BREAK=leadtalk`: 帯が指す物語の続きの会話（帯と同じ「（名前）と話す」）を押さない。
 * `BREAK=floor`: 場面 `presses` で、島の絵を押す所の層を細い帯に縮める（手で回す。押しても何も起きないと言えば通り）。
 * `BREAK=reach`: 島民レベルが足りず進めない導入クエストの手順（`intro.step.reachable` が false）も、いまの手順に数える
 */
const BREAK = process.env.BREAK || "";
/**
 * **長い回の控えの続きから始める**（`SAVE_FROM=<save-….json>`）。字だけの長い回は、題（第n話）が替わるたびに置き場の書類を
 * `OUT` に控える。第6話・第7話の止まりを直すたびに第1話から1〜2時間かけて回し直さないため。**合格は控え無しの通しで取る**
 * （控えから始めた回は表に「控えの続きから」と出る）
 */
const SAVE_FROM = process.env.SAVE_FROM || "";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dbg = (...a) => DEBUG && console.log("   ·", ...a);

/** 回せないときは数字を出さずに 2 で落ちる */
function blind(why) {
  console.error(`game_tour: 回せません: ${why}`);
  process.exit(2);
}

/**
 * Playwright を読む。CI は `tools/sprites/node_modules` の playwright-core（1.56）、手元の箱は箱に入っている版
 * （`/opt/node-tools`）。**install はしない・版は上げない。**
 */
async function loadPw() {
  if (process.env.PLAYWRIGHT_MODULE) return import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
  try {
    return loadPlaywright();
  } catch {
    /* 次へ */
  }
  for (const p of ["/opt/node-tools/node_modules/playwright/index.mjs", "/opt/node-tools/node_modules/playwright-core/index.mjs"]) {
    if (existsSync(p)) return import(pathToFileURL(p).href);
  }
  blind("playwright-core が見つからない（tools/sprites で npm ci）");
}

/* ------------------------------------------------------------------ 本物の口の中身を読む（偽の口は作らない） */

/**
 * `functions/src/game/v4/` の口の中身と、島の定義（地区・NPC の立ち位置）を、Node の型の取り除きで読む。
 * `@/…`・拡張子の無い import・JSON は、`gamedef.mjs` と同じ受け口で解く。firebase の2つは、読まれても
 * 使われない（`serve.ts` から先は firebase を読まない）ので、空の写しを渡す。
 */
export async function loadGame() {
  const site = pathToFileURL(join(ROOT, "site") + "/").href;
  register(
    "data:text/javascript," +
      encodeURIComponent(`
const SITE = ${JSON.stringify(site)};
const json = (r, ctx) => (r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
const STUB = {
  "firebase-functions": "export const logger={info(){},warn(){},error(){},debug(){},log(){}};",
  "firebase-admin": "export const apps=[];export function initializeApp(){};export function firestore(){throw new Error('game_tour: firestore は使わない')};",
};
export async function resolve(spec, ctx, next) {
  if (STUB[spec]) return { url: "data:text/javascript," + encodeURIComponent(STUB[spec]), shortCircuit: true };
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { return json(await next(spec + ext, ctx), ctx); } catch {} }
    throw e;
  }
}
/* 型を取り除いて読む TS は、はじめから ES の形と告げる（形を当て直すときの注意を出させない） */
export async function load(url, ctx, next) {
  if (/\.tsx?$/.test(url) && url.startsWith("file:")) return next(url, { ...ctx, format: "module-typescript" });
  return next(url, ctx);
}`),
  );
  const imp = (p) => import(pathToFileURL(join(ROOT, p)).href);
  try {
    const [sv, parts, eng, mig, harness, district, aim, script, chapter, names] = await Promise.all([
      imp("functions/src/game/v4/serve.ts"),
      imp("functions/src/game/v4/parts.ts"),
      imp("functions/src/game/v4/engine.ts"),
      imp("functions/src/game/v4/migrate.ts"),
      imp("functions/selftest/game_harness.mjs"),
      imp("site/components/game/v4/district.ts"),
      imp("site/components/game/v4/story/aim.ts"),
      imp("site/components/game/v4/story/script.ts"),
      imp("functions/src/game/v4/chapter.ts"),
      imp("site/components/game/v4/name4.ts"),
    ]);
    SCRIPT = script;
    ORDER = aim.CHAPTER_STEPS;
    return { sv, parts, eng, mig, harness, district, aim, script, chapter, names };
  } catch (e) {
    blind(`口の中身か島の定義を読めない（${String(e).split("\n")[0].slice(0, 200)}）`);
  }
}

/**
 * 1つの文脈（端末×状態×撮る回）の口。書類は文脈ごとに別（新規は空、既存は移行した書類）。
 * 乱数の種は呼ばれた順に決めた値（同じ台本なら同じ答え）。
 */
export async function makeServer(G, state) {
  const { db, docs } = G.harness.makeDb();
  const uid = "tour";
  const who = { operator: false, tester: false, open: true };
  const stats = { me: 0, act: 0, refused: {}, other: {} };
  let n = 0;
  let last = null;
  /*
   * 置き場の時計（通しのプレイが、画面が待ちを示しているあいだだけ進める。`advance`）。画面の時計（Playwright の
   * `clock.fastForward`）と同じだけ進め、口の「いま」と画面の「いま」をそろえる。書類には触らない
   */
  const saved = SAVE_FROM ? JSON.parse(readFileSync(fromRoot(SAVE_FROM), "utf8")) : null;
  let skew = saved ? Math.max(0, saved.now - Date.now()) : 0;
  let follow = null;
  const clock = () => (follow ? follow() : Date.now()) + skew;
  await db.doc(G.sv.SWITCH_PATH).set({ mode: "v4", cutoverAt: 0, marketStopAt: null });
  if (state.id === "existing" || state.from === "existing") {
    const now = clock();
    const out = G.mig.migratePlayer({ ...EXISTING_V3(now), uid }, { now });
    if (out.kind !== "write") blind(`既存の人の書類を移行できない（${out.kind}）`);
    await db.doc(G.sv.pathOf("live", uid)).set(state.patch ? await state.patch(out.doc, now) : out.doc);
  }
  /* 島の書類（みんなで建てた名所など。遊ぶ人の書類の外）を置く状態は、ここで置く */
  if (state.seed) await state.seed(db, clock());
  /* 台本（`play_figs.mjs`）は、ここを import すると互いの読み込みを待って止まるので、数だけ渡す */
  if (state.works !== undefined) await seedWorks(db, clock(), state.works);
  /* 美食家の店の時刻表の種。口は無ければ乱数で作るので、置いておかないと、回すたびに違う店が開く（決定の記録 0150） */
  const isle = `gameIsland/${G.chapter.CHAPTER4}`;
  await db.doc(isle).set({ ...((await db.doc(isle).get()).data() ?? {}), eats: G.harness.EATS });
  /* 控えの続きから始める回（`SAVE_FROM`）は、書類を控えのとおりに置き直す */
  for (const [path, v] of Object.entries(saved?.docs ?? {})) await db.doc(path).set(v);
  async function answer(method, path, body, ops = null) {
    const route = G.sv.routeOf(await G.sv.readSwitch4(db), who);
    if (route === "closed" || route === "maintenance") return [route === "closed" ? 403 : 503, { ok: false, why: route }];
    let act = null;
    if (method === "POST") {
      act = G.eng.parseAct4(body, G.parts.REG4);
      if (!act) return [400, { ok: false, why: "bad-request" }];
    }
    const world = await G.sv.readWorld(db);
    n += 1;
    const seed = (1234567 + n * 2654435761) >>> 0;
    const out = await G.sv.serve4(db, { uid, who, now: clock(), seed, world, route, act, card: null, ...(ops !== null && !act ? { asked: ops.split(",") } : {}) }, G.parts.REG4);
    if (!("me" in out)) return [503, { ok: false, why: out.route }];
    last = out.me;
    if (!out.ok) return [out.why === "bad-request" ? 400 : 200, { ok: false, why: out.why, me: out.me }];
    return [200, { ok: true, me: out.me, ...(out.got ? { got: out.got } : {}), ...(out.landed ? { landed: out.landed } : {}) }];
  }
  return {
    /** 口の答え（画面を開かない確かめが、同じ状態の「くらし」を読む） */
    answer,
    stats,
    last: () => last,
    /** 置き場の「いま」（進めた分を足した時刻） */
    now: clock,
    /** 置き場の時計を、止めて進める画面の時計に合わせる（`world_film.mjs`。実の時計のままだと、撮るあいだに口だけ先へ進む） */
    follow(fn) {
      follow = fn;
    },
    /** 置き場の時計を進める（ミリ秒）。進めた合計を返す */
    advance(ms) {
      skew += Math.max(0, ms);
      return skew;
    },
    /** 置き場の書類と時刻の控え（`SAVE_FROM` で、ここからの続きを始められる） */
    save: () => ({ now: clock(), docs: Object.fromEntries([...docs].map(([path, d]) => [path, d.v])) }),
    /** いまの置き場（書類と時計）を控える。返す関数で、そこへ戻す（場面の撮り直しが、1回めの途中から始まらないように） */
    mark() {
      const kept = [...docs].map(([path, d]) => [path, structuredClone(d)]);
      const at = skew;
      return () => {
        docs.clear();
        for (const [path, d] of kept) docs.set(path, structuredClone(d));
        skew = at;
      };
    },
    async attach(ctx) {
      /* ほかの口（住人の数え・島の開き・見た印など）は 404。数えて表に出す */
      await ctx.route(/\/island-api\//, async (r) => {
        const req = r.request();
        const p = new URL(req.url()).pathname.replace(/^\/island-api/, "");
        if (p === "/game/v4/me" || p === "/game/v4/act") {
          let body = null;
          try {
            body = req.postDataJSON();
          } catch {
            body = null;
          }
          let res;
          try {
            res = await answer(req.method(), p, body, new URL(req.url()).searchParams.get("ops"));
          } catch (e) {
            res = [500, { ok: false, why: "down" }];
            dbg("口が投げた", String(e).slice(0, 200));
          }
          if (p.endsWith("/me")) stats.me += 1;
          else stats.act += 1;
          if (!res[1].ok) stats.refused[res[1].why] = (stats.refused[res[1].why] ?? 0) + 1;
          return r.fulfill({ status: res[0], contentType: "application/json", body: JSON.stringify(res[1]) });
        }
        /* 島の開き（建った名所・開いた旅の枠など）は、置き場の島の書類をそのまま返す。前は 404 で、口は名所が建ったと言うのに
           島の画面は知らず、布をかぶった名所の前で「予定地を見る」が出て、名所写真家の道が止まった（run 50970614053） */
        if (p === "/game/island" && req.method() === "GET" && !state.noIsland) {
          const isle = (await db.doc(`gameIsland/${G.chapter.CHAPTER4}`).get()).data() ?? {};
          const body = { island: "balkans", cooks: {}, errands: {}, harvests: {}, open: isle.open ?? {}, ...(isle.base ? { base: isle.base } : {}), people: {}, first: null, at: clock() };
          return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
        }
        const k = p.split("/").slice(0, 3).join("/");
        stats.other[k] = (stats.other[k] ?? 0) + 1;
        return r.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ ok: false, why: "down" }) });
      });
      /*
       * キャラクターの絵・写真（後に登録したほうが先に当たる。上の 404 より先に答える）。落としていない住人は無地の人形
       * （`route.mjs` の `stand`）。ayato.webp に落とすと主人公と同じ絵の住人が並び、審査が「同じ人物の複製」を本番の崩れと
       * 読んだ（2026-12-16）。表に「住人は代わりの絵」と出す
       */
      await offline(ctx, { stand: true });
      /*
       * キャラクターの絵の口だけは本番から中継する（上の代わりの絵より後に登録して、先に当てる）。住人とほかの人が本番と同じ
       * 絵で写る。中継できなかった絵は 404（その人は写さない）。表に「住人とほかの人」と出す
       */
      await relayChars(ctx);
    },
  };
}

/* ------------------------------------------------------------------ 島の上の所 */

/**
 * 地区ごとに、街並みがいちばん詰まって見える所（`district.ts` の地区の幅の中で、建物（入口の家・施設・飲食店）が
 * 半径 450 の内にいちばん多く集まる建物の前）。主人公は建物の戸口から少し南（手前）に立つ
 */
function districtSpots(G) {
  const { DISTRICTS4, ISLAND4, districtAt } = G.district;
  const blds = [];
  const add = (o) => {
    if (o && typeof o.x === "number" && typeof o.y === "number" && (o.stand || o.footprint)) blds.push({ x: o.x, y: o.y, stand: o.stand ?? null });
  };
  for (const v of Object.values(ISLAND4.town ?? {})) add(v);
  for (const v of Object.values(ISLAND4)) if (v && typeof v === "object" && !Array.isArray(v)) add(v);
  for (const v of ISLAND4.decor ?? []) if (/^eatery-/.test(v.art ?? "")) blds.push({ x: v.x, y: v.y, stand: null });
  const out = {};
  for (const d of DISTRICTS4) {
    const mine = blds.filter((b) => districtAt([b.x, b.y]) === d.id);
    const xc = (d.x0 + d.x1) / 2;
    let best = null;
    for (const b of mine) {
      const n = mine.filter((o) => Math.hypot(o.x - b.x, o.y - b.y) < 450).length;
      if (!best || n > best.n || (n === best.n && Math.abs(b.x - xc) < Math.abs(best.b.x - xc))) best = { n, b };
    }
    const at = best ? best.b.stand ?? [best.b.x, best.b.y + 40] : [xc, ISLAND4.spawn?.y ?? ISLAND4.world.h / 2];
    out[d.id] = [Math.round(at[0]), Math.round(at[1] + 20)];
  }
  return out;
}

/** `peek` の行き先を点にする */
function spotOf(G, where) {
  const [kind, id] = String(where).split(":");
  if (kind === "district") return G.spots.district[id] ?? null;
  if (kind === "npc") {
    const p = G.aim.standOf(id);
    /* NPC の横に立つ（描き手が NPC へ歩いて止まる所と同じ。`scene.ts` の `KEEPER_SIDE`）。真南に立つと NPC が主人公に隠れる */
    return p ? [p[0] - 44, p[1] + 2] : null;
  }
  if (kind === "place") return G.district.placeOf(id)?.at ?? null;
  /* 島の上の点そのもの（`at:2700,1000`。地面や景色を確かめる撮影で使う） */
  if (kind === "at") {
    const p = String(id ?? "").split(",").map(Number);
    return p.length === 2 && p.every(Number.isFinite) ? p : null;
  }
  if (kind === "island") {
    /* 島の真ん中（`island:center`）。島の中から全景を見る（表紙の全景はロゴと「島を歩く」が写るので使わない） */
    const w = G.district.ISLAND4?.world;
    return w ? [w.w / 2, w.h / 2] : null;
  }
  return null;
}

/** 点がどの地区か */
function districtName(G, x) {
  const d = G.district.DISTRICTS4.find((q) => x >= q.x0 && x < q.x1);
  return d ? d.name : "?";
}

/* ------------------------------------------------------------------ 画面を読む・押す */

/**
 * 旅に発つ短い場面（`.dp`。決定の記録 0122）が出ていれば、押して飛ばす。場面のあいだは下の画面を押せないので、画面を読む前に
 * 片づける（場面が済むと口の答えが画面に映る）
 * @param {import("playwright-core").Page} page 画面
 * @return {Promise<void>}
 */
async function skipDepart(page) {
  for (let i = 0; i < 12; i++) {
    const on = await page.evaluate(() => {
      const el = document.querySelector(".dp");
      if (el && !el.hasAttribute("data-out")) el.click();
      return !!el;
    }).catch(() => false);
    if (!on) return;
    await sleep(250);
  }
}

/** いまの画面（印は `SEL`） */
async function look(page) {
  await skipDepart(page);
  return page
    .evaluate(
      ([S, H]) => {
        const q = (s) => document.querySelector(s);
        const vis = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
        const txt = (s) => {
          const el = q(s);
          return vis(el) ? el.textContent.replace(/\s+/g, " ").trim() : null;
        };
        const story = q(S.story);
        const hook = window[H];
        let where = null;
        try {
          where = hook?.where?.() ?? null;
        } catch {
          where = null;
        }
        return {
          url: location.pathname,
          hook: !!hook,
          view: q(S.frame)?.dataset.view ?? null,
          ready: q(S.play)?.dataset.ready === "1",
          band: txt(S.band),
          say: txt(S.say),
          /* 使うスタミナの数は外して読む（「入る12」では、店の前に着いても入るボタンと分からず、通り過ぎていた） */
          act: txt(S.act) && [...q(S.act).childNodes].filter((n) => !n.matches?.(S.cost)).map((n) => n.textContent).join("").replace(/\s+/g, " ").trim(),
          actOff: !!q(S.act)?.disabled,
          auto: vis(q(S.auto)),
          story: story
            ? {
                go: [...story.querySelectorAll("button.is-gold:not(:disabled)")].map((b) => b.textContent.trim()),
                say: story.querySelector(".st4-talk-words")?.textContent.trim() || null,
                choices: [...document.querySelectorAll(S.storyChoice)].length,
                any: [...story.querySelectorAll("button:not(:disabled)")].length,
              }
            : null,
          sheet: q(S.sheet)?.getAttribute("aria-label") ?? null,
          menu: !!q(S.menuPanel),
          folk: !!q(S.folkTalk),
          zoom: q(S.zoom)?.dataset.zoom ?? null,
          where: where ? { x: Math.round(where.x), y: Math.round(where.y), s: where.s, mode: where.mode } : null,
          /* 画面が「待っている」と示しているか（示している字。止まりの時計を進めない） */
          wait: (() => {
            const all = (s) => [...document.querySelectorAll(s)].filter(vis);
            if (all(S.waitStory).length) return "物語の待ち（残り時間）";
            if (all(S.stove).some((b) => b.getAttribute("aria-label") === "煮えています")) return "コンロで調理中";
            if (all(S.waitTime).length) return "残り時間の札";
            return null;
          })(),
          /* 押せるコンロ（`aria-label`） */
          stoves: [...document.querySelectorAll(S.stove)].filter((b) => vis(b) && b.tagName === "BUTTON").map((b) => b.getAttribute("aria-label") ?? b.textContent.trim()),
        };
      },
      [{ ...SEL, tile: undefined }, HOOK],
    )
    .catch(() => ({ url: null, hook: false }));
}

class Missing extends Error {}

/** 島を開いて近景に降りる。`cover` なら表紙から「島を歩く」を押して降りる */
async function boot(t, { cover = true } = {}) {
  const { page } = t;
  const me0 = t.server.stats.me;
  const mock = `?v4mock=${t.state?.query ?? "1"}`;
  const q = cover ? mock : `${mock}&walk=1`;
  await page.goto(`${ORIGIN}/index.html${q}`, { waitUntil: "domcontentloaded", timeout: 60_000 });
  if (cover) {
    await page.waitForSelector(SEL.walk, { state: "visible", timeout: 60_000 });
    await sleep(2500);
    await page.click(SEL.walk);
  }
  await page.waitForFunction(
    ([S, H]) => !!window[H] && document.querySelector(S.frame)?.dataset.view === "near" && document.querySelector(S.play)?.dataset.ready === "1",
    [{ frame: SEL.frame, play: SEL.play }, HOOK],
    { timeout: 120_000 },
  );
  /* 最初のくらし（`me`）が届いて、帯と決めるボタンが出るまで（開き直したときは、開き直したあとの1回） */
  for (let i = 0; i < 40 && t.server.stats.me <= me0; i++) await sleep(250);
  await sleep(1200);
  /* 起きたての近景の倍率を控える（`peek` の倍率の基準。peek のあとの `where().s` は peek の倍率になるので使わない） */
  if (t.baseS) return;
  /* 降りるときの寄りが終わるまで待つ（混んだ箱では寄りの途中を控え、遠い倍率のまま会話を撮っていた） */
  let w = (await look(page)).where;
  const seen = [w?.s];
  for (let i = 0, calm = 0; i < 60 && calm < 3; i++) {
    await sleep(250);
    const v = (await look(page)).where;
    calm = v?.s && w?.s && Math.abs(v.s - w.s) < 0.001 ? calm + 1 : 0;
    w = v;
    seen.push(v?.s);
  }
  if (process.env.SHOW_BASE) console.log("近景の倍率:", seen.map((v) => v?.toFixed?.(2)).join(" "));
  if (w?.s) t.baseS = w.s;
}

/** 場面の頭: 板・メニュー・会話を閉じ、近景の大きいカメラに戻す（島の外の面にいたら開き直す） */
async function reset(t) {
  const { page } = t;
  for (let i = 0; i < 8; i++) {
    const s = await look(page);
    if (!s.hook || s.url !== "/index.html" && s.url !== "/") return boot(t);
    /* 塔の上・店の席に居たまま終わった場面のあと（登ったままだと、次の場面が塔の眺めと島の混ざった形から始まる） */
    if (await page.$('.ph4-top[data-phase="aim"], .ph4-top[data-phase="shoot"], .ge-meal')) {
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector(".ph4-top[data-phase], .ge-meal"), null, { timeout: 10_000 }).catch(() => {});
      await sleep(600);
      continue;
    }
    if (s.view !== "near") {
      if (await page.$(SEL.walk)) await page.click(SEL.walk).catch(() => {});
      await page.waitForFunction((S) => document.querySelector(S)?.dataset.view === "near", SEL.frame, { timeout: 30_000 }).catch(() => {});
      await sleep(600);
      continue;
    }
    if (s.menu) {
      await page.evaluate((H) => window[H].menu(false), HOOK);
    } else if (s.sheet) {
      await page.click(SEL.sheetClose, { timeout: 3000 }).catch(() => page.keyboard.press("Escape"));
    } else if (s.story || s.folk) {
      await page.keyboard.press("Escape");
    } else if (s.zoom === "small") {
      await page.click(SEL.zoom).catch(() => {});
    } else return;
    await sleep(450);
  }
  return boot(t);
}

/** 板が出るまで待つ */
async function waitSheet(page, ms = 6000) {
  await page.waitForSelector(SEL.sheet, { state: "visible", timeout: ms }).catch(() => {
    throw new Missing("板が開かない");
  });
}

/** 板の中で送れる体（いちばん内側の、縦に送れるもの） */
async function scrollBox(page) {
  return page.evaluateHandle((S) => {
    const root = document.querySelector(S);
    if (!root) return null;
    const all = [root, ...root.querySelectorAll("*")];
    let best = null;
    for (const el of all) {
      const cs = getComputedStyle(el);
      if (!/(auto|scroll)/.test(cs.overflowY)) continue;
      if (el.scrollHeight <= el.clientHeight + 24) continue;
      if (!best || el.clientHeight > best.clientHeight) best = el;
    }
    return best;
  }, SEL.sheet);
}

/* ------------------------------------------------------------------ 操作 */

/**
 * 開いている会話（物語の板・住人との会話）を、遊ぶ人と同じ押しかたで終える。会話のあいだは HUD（メニューの時計・
 * 「自動で歩く」）が消える（VU-14）。初めて島に降りた人には案内鳥の最初の会話が自動で始まる（VU-42）ので、表紙から
 * 降りた動画では、メニューを開く前・歩く前にここを通す。3択は1つ目、ほかは金のボタン（送る・閉じる）、無ければ板を押して送る
 * @param {object} t 撮る回の持ち物
 */
async function endTalk(t) {
  const { page } = t;
  let calm = 0;
  let esc = 0;
  for (let i = 0; i < 60 && calm < 2; i++) {
    const s = await look(page);
    const folk = await page.$(SEL.folkTalk);
    if (!s.story && !folk) {
      calm += 1;
      await sleep(300);
      continue;
    }
    calm = 0;
    if (!t.notes.endTalk) t.notes.endTalk = s.band ?? "会話";
    /* まず閉じる（巡回の `reset` と同じ。物語は進めない）。閉じない会話だけ、送って終える */
    if (esc < 2) {
      esc += 1;
      await page.keyboard.press("Escape");
    } else if (s.story?.choices) await page.click(SEL.storyChoice).catch(() => {});
    else if (s.story?.go?.length) await page.click(SEL.storyGo).catch(() => {});
    else if (s.story) await page.click(SEL.story).catch(() => {});
    else await page.keyboard.press("Escape");
    await sleep(450);
  }
}

/** 操作1つ。`t` は撮る回の持ち物（page・server・files・notes・name） */
/**
 * 表紙の最初の1枚と、描いたあとを比べる（`cover_look.mjs`）。ログインしていない初めての人として開き、島の開きは本番の答えを使う
 * （名所が新しく建って、最初の1枚が古くなったことも、ここで分かる）。食い違いは場面の失敗にする（終了コード 1）
 */
async function coverScene(t, path = "/index.html") {
  const { load, readIsle, builtSince } = await import("./gameposter.mjs");
  const isle = await readIsle();
  const { was } = await load();
  const m = await coverLook({
    open: async () => {
      const ctx = await newContext(t.browser, t.pw, t.dev, null);
      await t.server.attach(ctx);
      await ctx.route(/\/island-api\/game\/island$/, (r) => (isle ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(isle) }) : r.fulfill({ status: 503, body: "{}" })));
      return ctx;
    },
    url: `${ORIGIN}${path}`,
    dpr: t.dev.dpr,
    save: (kind, png) => {
      const file = `${t.name}-${kind}.png`;
      writeFileSync(join(OUT, file), png);
      t.files.push(file);
    },
  });
  const since = isle ? await builtSince(isle, was) : [];
  const bad = [...since.map((id) => `名所 ${id} が、最初の1枚を焼いたあとに建った（消えた）。node tools/sprites/gameposter.mjs で焼き直す`), ...m.bad];
  t.notes.cover = { diff: Math.round(m.lay.diff * 1000) / 10, swap: Math.round(m.swap.diff * 1000) / 10, swapSeen: m.swap.seen, shift: [m.lay.dx, m.lay.dy], signs: m.first.doors.filter((d) => d.plate).length, isle: isle ? "本番" : "届かない", bad };
  if (bad.length) throw new Error(`表紙が入れ替わる: ${bad.join("／")}`);
}

async function op(t, [name0, ...args]) {
  const { page } = t;
  const optional = name0.endsWith("?");
  const name = optional ? name0.slice(0, -1) : name0;
  try {
    switch (name) {
      case "wait":
        return sleep(Number(args[0]) || 500);
      case "cover":
        return coverScene(t, args[0]);
      case "menu": {
        await endTalk(t);
        const s = await look(page);
        if (s.menu) return;
        if (!(await page.$(SEL.menuButton))) throw new Missing("メニューの時計が無い");
        /* 降りてすぐは、案内鳥の会話が少し遅れて始まる（VU-42）。押せなかったら会話を終えてもう一度 */
        await page
          .click(SEL.menuButton, { timeout: 8000 })
          .catch(async () => {
            await endTalk(t);
            await page.click(SEL.menuButton, { timeout: 8000 });
          })
          .catch(() => {
            throw new Missing("メニューの時計を押せない（隠れている）");
          });
        await page.waitForSelector(SEL.menuPanel, { state: "visible", timeout: 5000 }).catch(() => {
          throw new Missing("メニューが開かない");
        });
        return;
      }
      case "closeMenu":
        await page.evaluate((H) => window[H].menu(false), HOOK);
        return sleep(300);
      case "close": {
        const was = (await look(page)).view;
        /* 施設の画面の上に開いた付箋の板は、その板の × から。先頭の「戻る」は下の画面のもので、板に隠れて押せない（#1977） */
        const pad = await page.$('[data-panel="fusen"] .u4-x');
        if (pad) await pad.click();
        else if (await page.$(SEL.sheetClose)) await page.click(SEL.sheetClose);
        else await page.keyboard.press("Escape");
        await sleep(1000);
        /* 板を閉じただけで表紙（全景）へ戻されたら、気づいたこととして残す */
        if (was === "near" && (await look(page)).view === "far") t.notes.fell = "板を閉じたら、表紙（全景）に戻された";
        return;
      }
      case "tile": {
        await op(t, ["menu"]);
        const el = await page.$(SEL.tile(args[0]));
        if (!el) throw new Missing(`メニューに「${args[0]}」のタイルが無い`);
        try {
          await el.click({ timeout: 5000 });
        } catch {
          /* 板を閉じた直後は、メニューが「開いている」まま隠れていることがある。閉じて開き直す */
          await page.evaluate((H) => window[H].menu(false), HOOK);
          await sleep(500);
          await op(t, ["menu"]);
          await page.click(SEL.tile(args[0]), { timeout: 10_000 });
        }
        return;
      }
      case "board": {
        await page.evaluate(([H, id]) => window[H].open(id), [HOOK, args[0]]);
        await waitSheet(page);
        return;
      }
      case "tab": {
        const tabs = await page.$$(SEL.tab);
        for (const el of tabs) {
          if ((await el.textContent()).replace(/[\u200b\n]/g, "").includes(args[0])) {
            await el.click();
            return;
          }
        }
        throw new Missing(tabs.length ? `タブ「${args[0]}」が無い（タブ ${tabs.length} 個）` : `タブが無い（「${args[0]}」）`);
      }
      case "tabs": {
        const tabs = await page.$$(SEL.tab);
        t.notes.tabs = [];
        for (let i = 0; i < tabs.length; i++) {
          t.notes.tabs.push((await tabs[i].textContent()).trim());
          await tabs[i].click();
          await sleep(600);
          await shot(t, `tab${i + 1}`);
        }
        return;
      }
      case "help": {
        const el = await page.$(SEL.help);
        if (!el) throw new Missing("板に「？」が無い");
        await el.click();
        return;
      }
      case "find": {
        const ok = await page.evaluate(
          ([S, text]) => {
            const root = document.querySelector(S);
            const el = root && [...root.querySelectorAll("h1,h2,h3,h4,[role=heading],summary,b,strong,p,span")].find((e) => e.textContent.replace(/[\u200b\n]/g, "").includes(text));
            if (!el) return false;
            el.scrollIntoView({ block: "start" });
            return true;
          },
          [SEL.sheet, args[0]],
        );
        if (!ok) throw new Missing(`板に「${args[0]}」が無い`);
        return sleep(400);
      }
      case "far": {
        if (!(await page.$(SEL.far))) throw new Missing("「島をながめる」が無い");
        await page.click(SEL.far);
        await page.waitForFunction((S) => document.querySelector(S)?.dataset.view === "far", SEL.frame, { timeout: 15_000 });
        return;
      }
      case "zoomOut": {
        if (!(await page.$(SEL.zoom))) throw new Missing("「見わたす」が無い");
        const s = await look(page);
        if (s.zoom !== "small") await page.click(SEL.zoom);
        return;
      }
      case "near": {
        const ok = await page.evaluate(([H, at]) => {
          const g = window[H];
          if (!g.spots().some((s) => s.id === at)) return false;
          g.near(at);
          return true;
        }, [HOOK, args[0]]);
        if (!ok) throw new Missing(`遊び場「${args[0]}」が島に無い`);
        t.notes.at = args[0];
        return sleep(800);
      }
      case "peek": {
        const p = spotOf(t.G, args[0]);
        if (!p) throw new Missing(`所「${args[0]}」が島の定義に無い`);
        /* 2つ目の引数は、起きたての近景の倍率に掛ける数（0.5 で引いた画） */
        const scale = (t.baseS || (await look(page)).where?.s || 2) * (Number(args[1]) || 1);
        await page.evaluate(([H, x, y, k]) => window[H].peek(x, y, k), [HOOK, p[0], p[1], scale]);
        t.notes.at = `${args[0]} (${p[0]}, ${p[1]})`;
        return;
      }
      case "eatRound":
        t.notes.eatRound = await eatRound(t);
        return;
      case "eatFirst": {
        /* はじめの1軒は、扉の近くへ来たときに火が入り、数秒で開く（VS-14-2）。待つだけで開き、時刻表を待たせない */
        const r = await eatAt(t.server, t.G, { when: "first" });
        if (!r) throw new Missing("はじめの1軒が、時刻表に無い");
        await boot(t, { cover: false });
        await page.evaluate(([H, x]) => window[H].near(x), [HOOK, r.spot]);
        await page.waitForFunction(([q, w]) => (document.querySelector(q)?.textContent ?? "").trim().startsWith(w), [SEL.act, "入る"], { timeout: EAT_WAIT }).catch(async () => {
          throw new Error(`はじめの1軒の前に立っても「入る」が出ない（${(await look(page)).act ?? "ボタン無し"}）`);
        });
        await page.click(SEL.act, { timeout: EAT_WAIT });
        await page.waitForSelector(".ge-meal", { timeout: EAT_WAIT });
        return;
      }
      case "pressPeek":
        t.notes.touched = await touchReal(t, "peek");
        return;
      case "presses": {
        /* 立つ所 × 画面の広さ。見えているボタンが、店・匂い・コンロの見えない広さや、ほかの部品に覆われていないか */
        const size = page.viewportSize();
        const bad = [];
        const shops = new Set();
        try {
          for (const [w, h] of PRESS_SIZES) {
            await page.setViewportSize({ width: w, height: h });
            await sleep(500);
            /* 店の押せる広さが画に入るように、いま入れる店の前も見る（店は時刻表で現れて消える） */
            const eat = await ownShop(t.server, t.G);
            if (eat?.moved) await boot(t, { cover: false });
            for (const [name, [x, y], spot] of [...PRESS_PLACES, ...(eat ? [["店", [0, 0], eat.spot]] : [])]) {
              await page.evaluate(([H, at, px, py]) => {
                const g = window[H];
                g.near(at ?? "square");
                if (!at) g.peek(px, py, g.where().s);
              }, [HOOK, spot ?? null, x, y]);
              await sleep(900);
              const r = await page.evaluate(coveredIn);
              if (r.seen.length < 4) bad.push(`${w}×${h} ${name}: 見えているボタンが ${r.seen.length} つしか無い`);
              for (const b of r.bad) bad.push(`${w}×${h} ${name}: ${b}`);
              for (const e of await page.$$eval(".w4-floor > button", (a) => a.map((b) => b.className))) shops.add(e);
            }
          }
        } finally {
          if (size) await page.setViewportSize(size);
        }
        t.notes.presses = { bad, floor: [...shops] };
        /* 見えない広さが1つも無い島では、覆うものが無いので、見たことにならない */
        if (!shops.has("ge-shop") || !shops.has("ck-touch")) throw new Missing(`店か台の押せる広さが、1度も画に入らない（${[...shops].join("・") || "無し"}）`);
        t.notes.presses.touch = await touchReal(t);
        if (bad.length) throw new Error(`覆われているボタンが ${bad.length} つ: ${bad.slice(0, 4).join(" / ")}`);
        return;
      }
      case "pickOne": {
        /* いる所にいちばん近い「拾う」の点に立って、1回拾う（島クエストに効く品を手に入れた直後の知らせを撮る） */
        const to = dailyAim(t.server.last(), { type: "gather", target: "pick" }, t.G.district.GATHER4, (await look(page)).where);
        if (!to) throw new Missing("いま拾える点が無い");
        await op(t, ["peek", `at:${to.at[0]},${to.at[1]}`]);
        await page.waitForFunction((q) => /を拾う$/.test(document.querySelector(q)?.textContent?.trim() ?? ""), SEL.act, { timeout: 8000 }).catch(() => {
          throw new Missing("点に立っても「拾う」が出ない");
        });
        await page.click(SEL.act);
        await sleep(1300);
        return;
      }
      case "sites": {
        /* 口が「建設中」と返す名所の区画を1つずつ、引いた近景で撮る */
        const plots = t.server.last()?.coop?.plots ?? [];
        t.notes.sites = plots.map((x) => x.id);
        for (const x of plots) {
          const p = await page.evaluate(([H, id]) => window[H].spots().find((q) => q.id === id) ?? null, [HOOK, `plot:${x.id}`]);
          if (!p) throw new Missing(`名所「${x.id}」の区画が島の定義に無い`);
          await op(t, ["peek", `at:${Math.round(p.x)},${Math.round(p.y)}`, 0.5]);
          await sleep(1600);
          await shot(t, x.id);
        }
        return;
      }
      case "reroute":
        return reroute(t, args[0], args[1] === "beside");
      case "veilWalk": {
        for (let i = 0; i < 4 && (await look(page)).auto; i++) {
          await tap(page, SEL.auto);
          await settle(page, 60_000);
        }
        const s = await look(page);
        t.notes.veil = { where: s.where, act: s.act, band: s.band };
        await shot(t, "arrive");
        if (!s.act?.includes("布を外す")) throw new Missing(`布をかぶった名所の前に着いても「布を外す」が出ない（出ているのは「${s.act ?? "無し"}」・帯「${s.band ?? "無し"}」）`);
        const before = await page.$eval(".st4-band", (e) => e.textContent).catch(() => "");
        await tap(page, SEL.act);
        await page.waitForFunction((b) => { const e = document.querySelector(".st4-band"); return !e || e.textContent !== b; }, before, { timeout: 8000 }).catch(() => {
          throw new Missing("「布を外す」を押しても、帯が次に進まない");
        });
        return;
      }
      case "press": {
        const s = await look(page);
        if (!s.act || !s.act.includes(args[0])) {
          const why = `決めるボタンに「${args[0]}」が出ない（出ているのは「${s.act ?? "無し"}」）`;
          /* 住人のそばに立てたあとで消えたのは、「無い」でなく失敗 */
          throw t.notes.folk ? new Error(why) : new Missing(why);
        }
        await page.click(SEL.act);
        return;
      }
      case "mash": {
        /* 「1つ売る」を続けて押す指（80 ミリ秒おき）。思い出の1枚が出ても、読む前に閉じず、下の品も続けて売れない */
        const b = page.locator('button[aria-label^="1つ売る"]').last();
        const box = await b.boundingBox({ timeout: 8000 }).catch(() => null);
        if (!box) throw new Missing("「1つ売る」が出ない");
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        /* 押す間は画面の中の時計で刻む（この道具から1押しずつ送ると、混んだ箱では間が 0.45 秒を超えて「続けて押した指」にならない）。
           1枚が出る前から押し続け、出てから 1.2 秒まで押す */
        const r = await page.evaluate(
          ([px, py]) =>
            new Promise((done) => {
              const t0 = performance.now();
              const o = { sold: 0, more: 0, gap: 0, still: false, shown: false };
              let born = 0;
              let last = t0;
              const id = setInterval(() => {
                const now = performance.now();
                const card = document.querySelector(".st4-mo");
                if (card && !born) born = now;
                o.gap = Math.max(o.gap, Math.round(now - last));
                last = now;
                const b = document.elementFromPoint(px, py)?.closest("button") ?? null;
                if (b && !b.disabled) {
                  if (b.getAttribute("aria-label")?.startsWith("1つ売る")) o[born ? "more" : "sold"] += 1;
                  b.click();
                }
                if ((born && now - born >= 1200) || now - t0 >= 12_000) {
                  clearInterval(id);
                  setTimeout(() => done({ ...o, shown: born > 0, still: !!document.querySelector(".st4-mo:not([data-out] *)") }), 500);
                }
              }, 80);
            }),
          [x, y],
        );
        t.notes.mash = r;
        if (!r.shown) throw new Missing("売っても、思い出の1枚が出ない");
        if (r.gap >= 450) throw new Missing(`画面が重くて、押す間が ${r.gap} ミリ秒あいた（続けて押した指にならない）`);
        if (r.more) throw new Error(`思い出の1枚が出ているあいだに、下の「1つ売る」が ${r.more} 回押せた`);
        if (!r.still) throw new Error("続けて押した指で、思い出の1枚が読む前に閉じた");
        return;
      }
      case "waitAct": {
        for (let i = 0; i < 40; i++) {
          const s = await look(page);
          if (s.act && s.act.includes(args[0])) return;
          await sleep(500);
        }
        throw new Missing(`決めるボタンに「${args[0]}」が出ない（20秒待った）`);
      }
      case "seekFolk": {
        /*
         * 住人のそばに立つ。住人は立ち止まった主人公から空けて歩く（`scene.ts` の `roomy`）ので、待っても決めるボタンは
         * 出ない。降り立つ点のまわり（最初の2人の家がある輪）を、話せる近さ（`TALK_REACH` 56）より細かい目で順に立って、
         * 決めるボタンがちょうど「話す」になった所で止まる。的になった住人は、その場に残る（`scene.ts` の `FOLK_STAY`）。
         * 立ってから2秒後も「話す」なら着いた: 「話す」は住人が離れたあとも 1.5 秒残る（`Isle4.tsx` の `FOLK_HOLD_MS`）ので、
         * すぐ読むと、立つ前の所の住人の残りや、歩いて行く途中の住人を「そばに居る」と読む（押す前にボタンが消えた。記録 #432）
         */
        /* 島を開き直した直後は、案内鳥の会話が始まっていることがある（VU-42。会話のあいだは決めるボタンが出ない） */
        await endTalk(t);
        const w0 = (await look(page)).where;
        if (!w0) throw new Missing("主人公の位置が読めない");
        const scale = t.baseS || w0.s || 2;
        const pts = [];
        for (let dy = -175; dy <= 175; dy += 50) for (let dx = -280; dx <= 280; dx += 70) pts.push([w0.x + dx, w0.y + dy]);
        pts.sort((a, b) => Math.hypot(a[0] - w0.x, a[1] - w0.y) - Math.hypot(b[0] - w0.x, b[1] - w0.y));
        /* `wide`: いま立っている所のまわりで見つからなければ、降り立つ点のまわり（最初の2人の家がある輪）も見る */
        const sp = t.G.district.ISLAND4?.spawn;
        if (args[1] === "wide" && sp) {
          const more = [];
          for (let dy = -175; dy <= 175; dy += 50) for (let dx = -280; dx <= 280; dx += 70) more.push([sp.x + dx, sp.y + dy]);
          more.sort((a, b) => Math.hypot(a[0] - sp.x, a[1] - sp.y) - Math.hypot(b[0] - sp.x, b[1] - sp.y));
          pts.push(...more);
        }
        for (const [x, y] of pts) {
          await page.evaluate(([H, px, py, k]) => window[H].peek(px, py, k), [HOOK, x, y, scale]);
          /* 決めるボタンは、主人公の位置の知らせ（4Hz）のあとに替わる */
          await sleep(320);
          const a = (await look(page)).act;
          if (a) (t.notes.acts ??= {})[a] = ((t.notes.acts ?? {})[a] ?? 0) + 1;
          if (a === args[0]) {
            await sleep(2000);
            if ((await look(page)).act === args[0]) {
              t.notes.at = `住人のそば (${Math.round(x)}, ${Math.round(y)})`;
              t.notes.folk = true;
              return;
            }
          }
        }
        /* 住人はいつも島に居る。話せないのは「無い」でなく失敗（緑で流さない） */
        throw new Error(`決めるボタンに「${args[0]}」が出ない（降り立つ点のまわり ${pts.length} か所に立った）`);
      }
      case "page": {
        await page.goto(`${ORIGIN}${args[0] === "/" ? "/index.html" : `${args[0]}.html`}`, { waitUntil: "load", timeout: 60_000 });
        return;
      }
      case "shot":
        return shot(t, args[0]);
      case "sheetShots":
        return sheetShots(t);
      case "fullShot":
        return shot(t, "full", { fullPage: true });
      case "tutorial":
        return tutorial(t, args[0], args[1]);
      case "textPlay":
        return textPlay(t, args[0]);
      case "reopen":
        return reopen(t);
      case "expectAim":
        return expectAim(t);
      case "walkTo":
        await endTalk(t);
        return walkTo(t, args[0]);
      case "endTalk":
        return endTalk(t);
      case "talkOpens": {
        /* 押したら会話が始まる（会話のあいだは HUD と決めるボタンが消える。VU-14）。決めるボタンが残ったままなら、会話が出ていない */
        const before = (await look(page)).act;
        for (let i = 0; i < 12; i++) {
          await sleep(250);
          const s = await look(page);
          if (s.act !== before || s.story || (await page.$(SEL.folkTalk))) return;
        }
        throw new Missing(`「${before}」を押しても会話が始まらない（決めるボタンが残ったまま）`);
      }
      case "story": {
        /* 物語を目標まで進める（`tutorial` と同じ押しかた）。届かなければ、その先の操作は撮っても意味が無いので「無い」 */
        await tutorial(t, args[0]);
        const run = t.notes.tutorial?.runs?.at(-1);
        if (!run?.reached) throw new Missing(`物語が「${args[0]}」まで進まない（最後の手順 ${stepLabel(run?.end ?? null)}）`);
        return;
      }
      case "memory": {
        /* 思い出の場面は、前の会話を送り終えると続けて開く。開いていなければ、帯の手順を決めるボタンで開く */
        if (await page.waitForSelector(SEL.memory, { state: "visible", timeout: 8000 }).then(() => true, () => false)) return;
        const s = await look(page);
        if (s.act && !s.actOff) await page.click(SEL.act).catch(() => {});
        await page.waitForSelector(SEL.memory, { state: "visible", timeout: 8000 }).catch(() => {
          throw new Missing(`思い出の場面が開かない（帯「${s.band ?? "無し"}」・決めるボタン「${s.act ?? "無し"}」）`);
        });
        return;
      }
      case "cross":
        return cross(t, args[0]);
      case "shotAct": {
        for (let i = 0; i < 30; i++) {
          if ((await look(page)).act === args[0]) {
            await shot(t, args[1]);
            if ((await look(page)).act === args[0]) return;
            t.files.pop();
          }
          await sleep(150);
        }
        throw new Missing(`決めるボタンが「${args[0]}」のまま撮れない`);
      }
      case "click": {
        /* 画面の部品を押す（遊ぶ人が押すのと同じ。帯・追う物語の一覧・図鑑の「物語を見る」） */
        const el = await page.waitForSelector(args[0], { state: "visible", timeout: 8000 }).catch(() => null);
        if (!el) throw new Missing(`「${args[0]}」が出ない`);
        await el.click();
        return sleep(400);
      }
      case "slide": {
        /* つまみを、決まった値へ動かす（矢印のキー。遊ぶ人の操作と同じ道で `input` が起きる） */
        const el = await page.waitForSelector(args[0], { state: "visible", timeout: 8000 }).catch(() => null);
        if (!el) throw new Missing(`「${args[0]}」が出ない`);
        await el.focus();
        for (let i = 0; i < 200; i++) {
          const v = Number(await el.inputValue());
          if (v === args[1]) return;
          await page.keyboard.press(v < args[1] ? "ArrowRight" : "ArrowLeft");
        }
        throw new Error(`つまみが ${args[1]} にならない`);
      }
      case "hit": {
        /* 動いている場面の中のボタンを、止まるのを待たずに押す（`click` は止まるのを待つので、押す前に場面が終わって「外れた」で落ちた） */
        const ok = await page.evaluate((q) => {
          const el = document.querySelector(q);
          if (el instanceof HTMLElement) el.click();
          return !!el;
        }, args[0]);
        if (!ok) throw new Missing(`「${args[0]}」が出ない`);
        return sleep(400);
      }
      case "followRun":
        return followRun(t, args[0]);
      case "cookWatch":
        return cookWatch(t, args[0]);
      case "skipTrip": {
        /*
         * 押した瞬間から始まる旅に発つ場面（`.dp`。2.3 秒）を、途中で「スキップ」で飛ばす。出てから押すまでの間は、画面の中の時計で
         * 刻む（この道具から1手ずつ送ると、混んだ箱では間が 2 秒を超え、押す前に場面が終わっていた。記録 #432）。押せる所に
         * 「スキップ」が見えていること・押したら場面がその場で終わり始めることまで見る（自然に終わったのを飛ばしたと数えない）
         */
        const el = await page.waitForSelector(args[0], { state: "visible", timeout: 8000 }).catch(() => null);
        if (!el) throw new Missing(`「${args[0]}」が出ない`);
        const wait = page.evaluate(
          () =>
            new Promise((done) => {
              const seen = () => {
                const dp = document.querySelector(".dp");
                if (!dp) return;
                mo.disconnect();
                clearTimeout(late);
                const born = performance.now();
                setTimeout(() => {
                  const b = document.querySelector(".dp .dp-skip");
                  const q = b?.getBoundingClientRect();
                  const hit = q && document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2)?.closest(".dp-skip");
                  const early = !dp.isConnected || dp.hasAttribute("data-out");
                  hit?.click();
                  setTimeout(() => done({ at: Math.round(performance.now() - born), hit: !!hit, early, out: !dp.isConnected || dp.hasAttribute("data-out") }), 0);
                }, 600);
              };
              const mo = new MutationObserver(seen);
              const late = setTimeout(() => (mo.disconnect(), done(null)), 15_000);
              mo.observe(document.body, { childList: true, subtree: true });
            }),
        );
        await el.click();
        const r = await wait;
        t.notes.skipTrip = r;
        if (!r) throw new Missing("旅に発つ場面が出ない");
        if (r.early) throw new Error(`「スキップ」を押す前に、場面が終わり始めた（出てから ${r.at} ミリ秒）`);
        if (!r.hit) throw new Error("旅に発つ場面の「スキップ」が、押せる所に見えていない");
        if (!r.out) throw new Error("「スキップ」を押しても、場面が終わらない");
        return;
      }
      case "gone":
        /* 出ていたものが消えるまで（旅に発つ場面が終わって、島に戻るまで） */
        await page.waitForSelector(args[0], { state: "detached", timeout: 15_000 }).catch(() => {
          throw new Missing(`「${args[0]}」が消えない`);
        });
        return;
      case "waitFor":
        await page.waitForSelector(args[0], { state: "visible", timeout: Number(args[1]) || 15_000 }).catch(() => {
          throw new Missing(`「${args[0]}」が出ない`);
        });
        return;
      default:
        throw new Error(`知らない操作: ${name}`);
    }
  } catch (e) {
    if (optional && e instanceof Missing) {
      t.notes.skipped = [...(t.notes.skipped ?? []), e.message];
      t.skip = true;
      return;
    }
    throw e;
  }
}

/** 画面を撮る。`suffix` があれば名前の後ろに付ける。直前の任意の操作が無かったら（`shot?`）撮らない */
async function shot(t, suffix, opt = {}) {
  if (t.skip && suffix === "talk") return;
  const file = `${t.name}${suffix ? `-${suffix}` : ""}.png`;
  await t.page.screenshot({ path: join(OUT, file), ...opt, timeout: 60_000 });
  t.files.push(file);
  /*
   * 撮った瞬間に描き手へ渡っていた、ほかの人（見本の歩く人を含む）の数・そのうち箱型の人形（`art:` の絵）の数・連れていた
   * ペット。絵の id は書かない（視聴者さんの素性）。近景でなければ渡っていない（0人）
   */
  const ws = await t.page.evaluate((H) => window[H]?.walkers?.() ?? null, HOOK).catch(() => null);
  /* 開いている画面の字（`play_figs.mjs` だけが頼む。遊び方の図に写る言い方を、字として控える） */
  if (process.env.SAID) t.notes.said = await t.page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].at(-1)?.innerText?.split("\n").map((x) => x.trim()).filter(Boolean) ?? []).catch(() => []);
  if (Array.isArray(ws)) {
    (t.notes.walkers ??= []).push({ file, shown: ws.length, dolls: ws.filter((w) => String(w.icon).startsWith("art:")).length, pets: ws.map((w) => w.pet).filter(Boolean) });
  }
}

/**
 * 撮った画ごとの、ほかの人の数え（`shot` の `notes.walkers`）を足す
 * @param {object[]} shots 場面の行
 * @return {{ shots: number, shown: number, dolls: number, pets: string }} 画の枚数・のべ人数・箱型の人形・ペットの内訳
 */
function walkerNotes(shots) {
  const all = shots.flatMap((r) => r.notes?.walkers ?? []).filter((w) => w.shown > 0);
  const pets = {};
  for (const w of all) for (const p of w.pets) pets[p] = (pets[p] ?? 0) + 1;
  return {
    shots: all.length,
    shown: all.reduce((a, w) => a + w.shown, 0),
    dolls: all.reduce((a, w) => a + w.dolls, 0),
    pets: Object.entries(pets).map(([p, n]) => `${p} ${n}`).join("・"),
  };
}

/** 板を撮る。中が長ければ、下へ送って3枚まで */
async function sheetShots(t) {
  const { page } = t;
  await waitSheet(page);
  await shot(t);
  const box = await scrollBox(page);
  if (!(await box.evaluate((el) => !!el))) return;
  for (let i = 2; i <= 3; i++) {
    const moved = await box.evaluate((el) => {
      const before = el.scrollTop;
      el.scrollTop = before + el.clientHeight * 0.85;
      return el.scrollTop > before + 4;
    });
    if (!moved) break;
    await sleep(350);
    await shot(t, `p${i}`);
  }
  t.notes.pages = t.files.filter((f) => f.startsWith(t.name)).length;
}

/* ------------------------------------------------------------------ 歩く（行き方の「自動で歩く」） */

/** 主人公が止まるまで（`ms` を超えたら諦める） */
async function settle(page, ms = 45_000) {
  const t0 = Date.now();
  let prev = null;
  let still = 0;
  while (Date.now() - t0 < ms) {
    await sleep(500);
    const s = await look(page);
    const w = s.where;
    if (w && prev && Math.abs(w.x - prev.x) < 2 && Math.abs(w.y - prev.y) < 2) still += 1;
    else still = 0;
    prev = w;
    if (still >= 3 && !s.auto) return true;
    if (still >= 6) return true;
  }
  return false;
}

/** 行き方で道を引き、「自動で歩く」で歩く。通った地区を記録する */
/**
 * **追う物語を、島の画面の操作だけで受け取るまで進める**（記録 #398）。手順が替わるたびに1枚撮り、表に手順・帯・補足の並びを残す。
 * 物語の板は金のボタンで送り、決めるボタンが出ていれば押し、印があれば「自動で歩く」で歩く。建物は歩いて入る（戸口で板が開く。
 * 遊ぶ人と同じ道）。品をそろえる手順で足りない食材は、歩いて入った売店で買う
 * @param {object} t 巡回
 * @param {string} chapter 物語の id
 * @return {Promise<void>}
 */
async function followRun(t, chapter) {
  const { page, server } = t;
  const { foodName4 } = await import(pathToFileURL(fromRoot("functions/src/game/v4/catalog.ts")).href);
  const log = [];
  t.notes.follow = log;
  let last = null;
  let same = 0;
  const t0 = Date.now();
  while (Date.now() - t0 < 300_000) {
    const me = server.last();
    const st = me?.story?.open?.find((x) => x.chapter === chapter) ?? null;
    const fin = !!me?.story?.done?.includes(chapter);
    const cur = fin ? "（受け取った）" : (st?.step ?? null);
    if (cur !== last) {
      await sleep(900);
      const s0 = await look(page);
      const hint = await page.evaluate(() => document.querySelector(".st4-band-h")?.textContent ?? null).catch(() => null);
      log.push({ step: cur, band: s0.band ?? null, hint, sheet: !!s0.sheet, sec: Math.round((Date.now() - t0) / 1000) });
      await shot(t, `step${String(log.length).padStart(2, "0")}`).catch(() => {});
      last = cur;
      same = 0;
    }
    if (fin || !st) break;
    same += 1;
    if (same > 90) throw new Missing(`物語が「${cur}」から進まない（帯「${(await look(page)).band ?? "無し"}」）`);
    const s = await look(page);
    if (s.story) {
      if (s.story.choices) {
        const bs = await page.$$(SEL.storyChoice);
        await bs[same % Math.max(1, bs.length)]?.click().catch(() => {});
      } else if (s.story.go.length) await page.click(SEL.storyGo).catch(() => {});
      else await page.keyboard.press("Escape");
      await sleep(700);
      continue;
    }
    if (s.folk) {
      await page.keyboard.press("Escape");
      await sleep(400);
      continue;
    }
    /* 品をそろえる: 足りない食材を、歩いて入った売店で買う */
    const lack = (st.needs ?? []).filter((x) => x.have < x.n && x.at.includes("store"));
    if (st.step.startsWith("own:") && lack.length) {
      if (s.sheet) {
        for (const x of lack) await buyFood(t, foodName4(x.food), x.n - x.have);
        await op(t, ["close"]);
        continue;
      }
      await page.evaluate(([H]) => window[H].route("store"), [HOOK]);
      await autoWalk(t);
      const s1 = await look(page);
      if (!s1.sheet && s1.act?.includes("売店")) await page.click(SEL.act).catch(() => {});
      await sleep(1200);
      continue;
    }
    if (s.sheet) {
      /* 建物に入った（歩いて着いた戸口で板が開く）。入ったことで手順が済むのを待ってから閉じる */
      await sleep(1500);
      await op(t, ["close"]);
      continue;
    }
    /* 決めるボタンが帯と同じ字（物語の手順）なら押す。印があれば歩く。建物の前で建物のボタンしか出ていなければ、降り立つ点へ
       離れる（どこでもできる手順は、建物の前では建物のボタンの後に出る。VU-43 の注） */
    if (s.act && !s.actOff && s.act === s.band) {
      await page.click(SEL.act).catch(() => {});
      await sleep(900);
      continue;
    }
    if (await page.$(SEL.auto)) {
      await autoWalk(t);
      continue;
    }
    if (s.act && same % 6 === 5) {
      const sp = t.G.district.ISLAND4?.spawn;
      if (sp) await page.evaluate(([H, x, y, k]) => window[H].peek(x, y, k), [HOOK, sp.x, sp.y, t.baseS || s.where?.s || 2]);
      t.notes.left = (t.notes.left ?? 0) + 1;
    }
    await sleep(600);
  }
}

/**
 * 「自動で歩く」を押して、止まるまで待つ（`walkTo` の後半）。
 * @param {object} t 巡回
 * @return {Promise<void>}
 */
async function autoWalk(t) {
  const { page } = t;
  const el = await page.waitForSelector(SEL.auto, { state: "visible", timeout: 8000 }).catch(() => null);
  if (!el) return;
  await sleep(t.pace ?? 600);
  await page.click(SEL.auto).catch(() => {});
  const t0 = Date.now();
  while (Date.now() - t0 < 60_000) {
    await sleep(500);
    const s = await look(page);
    if (!s.auto && s.where && (await settle(page, 4000))) break;
  }
}

/**
 * 売店の「買う」の欄で、食材を n 個買う（格子の品を押して、下の「買う」を押す。遊ぶ人と同じ手）。
 * @param {object} t 巡回
 * @param {string} name 食材の名前（格子のマスの読み上げの名前）
 * @param {number} n 個数
 * @return {Promise<void>}
 */
async function buyFood(t, name, n) {
  const { page } = t;
  for (let i = 0; i < n; i++) {
    const ok = await page.evaluate(([S, nm]) => {
      const root = document.querySelector(S);
      const cell = root && [...root.querySelectorAll("button[aria-pressed]")].find((b) => (b.getAttribute("aria-label") ?? "").split(" ")[0] === nm);
      if (!cell) return false;
      cell.click();
      return true;
    }, [SEL.sheet, name]);
    if (!ok) throw new Missing(`売店の「買う」に ${name} が無い`);
    await sleep(500);
    const buy = await page.$(`:is(${SEL.sheet}) .pl4-pick .u4-btn:not(:disabled)`);
    if (!buy) throw new Missing(`売店で ${name} の「買う」が押せない`);
    const sent = t.server.stats.act;
    await buy.click();
    await sleep(900);
    /* 押しても口に届かなければ、その場で落とす（届かないまま同じ買い物を繰り返して時間切れにしない） */
    if (t.server.stats.act === sent) throw new Missing(`売店で ${name} の「買う」を押しても、口に届かない`);
    t.notes.bought = [...(t.notes.bought ?? []), name];
  }
  await shot(t, "buy").catch(() => {});
}

async function walkTo(t, place) {
  const { page } = t;
  const from = (await look(page)).where;
  await page.evaluate(([H, id]) => window[H].route(id), [HOOK, place]);
  await page.waitForSelector(SEL.auto, { state: "visible", timeout: 8000 }).catch(() => {
    throw new Missing(`「${place}」へ「自動で歩く」が出ない`);
  });
  await sleep(t.pace ?? 600);
  await page.click(SEL.auto);
  const t0 = Date.now();
  const seen = [];
  let last = null;
  while (Date.now() - t0 < 60_000) {
    await sleep(500);
    const s = await look(page);
    if (s.where) {
      const d = districtName(t.G, s.where.x);
      if (d !== last) seen.push(d);
      last = d;
    }
    if (!s.auto && s.where && (await settle(page, 4000))) break;
  }
  const to = (await look(page)).where;
  t.notes.walk = [...(t.notes.walk ?? []), { to: place, from: from && [from.x, from.y], at: to && [to.x, to.y], districts: seen, sec: Math.round((Date.now() - t0) / 1000) }];
}

/**
 * **話す手順の途中で、行き方の一覧から別の場所へ歩き、着いたあとに帯の相手へ戻れるか。** 画面の操作だけで進める
 * （メニュー → 行き方 → 場所 → 自動で歩く → 着く → 自動で歩く → 相手と話すボタン）。着いたあとに「自動で歩く」が戻らない・
 * 相手のそばで話すボタンが出なければ「無い」
 * @param {object} t 巡回
 * @param {string} place 行き方の場所の id
 * @param {boolean} [beside] 先に帯の相手のそばまで歩いてから始めるか
 * @return {Promise<void>}
 */
async function reroute(t, place, beside = false) {
  const { page, server } = t;
  const step = stepNow(server.last());
  if (!/^talk:/.test(step ?? "")) throw new Missing(`話す手順ではない（${stepLabel(step)}）`);
  /* 祝いの札を閉じてから */
  await page.waitForSelector(".u4-gain button.u4-btn", { state: "visible", timeout: 6000 }).then((b) => b.click({ timeout: 3000, force: true })).catch(() => {});
  await sleep(600);
  for (let i = 0; beside && i < 5; i++) {
    const b = await look(page);
    if (b.act && actFits(step, b.act)) break;
    if (i === 4) throw new Missing(`相手のそばまで歩けない（決めるボタン「${b.act ?? "無し"}」）`);
    if (b.auto) await tap(page, SEL.auto);
    await settle(page, 40_000);
  }
  await op(t, ["tile", "route"]);
  await sleep(800);
  const row = await page.$(`.rt5-place[data-place="${place}"]`);
  if (!row) throw new Missing(`行き方に「${place}」が無い`);
  await row.click();
  /* 一度だけ押し、消えるか動かなくなるまで待つ（着いたあとに引き直された道は押さない） */
  await page.waitForSelector(SEL.auto, { state: "visible", timeout: 8000 }).catch(() => {});
  await sleep(600);
  await tap(page, SEL.auto);
  await settle(page, 60_000);
  await sleep(2500);
  let s = await look(page);
  /* 行き方で選んだ所に着いたか（前は、相手から離れた所で帯の道に上書きされ、途中で止まっても、出た「自動で歩く」を見て通していた。#408） */
  const goal = t.G.district.placeOf(place)?.at ?? null;
  const short = goal && s.where ? Math.round(Math.hypot(s.where.x - goal[0], (s.where.y - goal[1]) * 1.4)) : null;
  if (short !== null && short > 160) throw new Missing(`行き方で「${place}」を選んで歩いても着かない（${short} 手前で止まった。帯「${s.band}」・自動で歩く ${s.auto ? "有り" : "無し"}）`);
  const n = { place, step, short, apart: apartOf(t, step, s.where), where: s.where, auto: s.auto, act: s.act };
  t.notes.reroute = n;
  /* 行き方の用事は、着いてもその画面を使うか離れるまで残る（VU-43-2）。帯の「物語にもどる」を押すと、相手への道が戻る */
  const back = s.auto ? null : await page.$(".st4-band-more");
  if (back && /物語にもどる/.test((await back.innerText()) ?? "")) {
    await tap(page, ".st4-band");
    await page.waitForSelector(SEL.auto, { state: "visible", timeout: 8000 }).catch(() => {});
    s = await look(page);
    n.back = true;
  }
  if (!s.auto) throw new Missing(`行き方で「${place}」に着いたあと、帯「${s.band}」の相手への「自動で歩く」が出ない（相手まで ${n.apart}・決めるボタン「${s.act ?? "無し"}」）`);
  for (let i = 0; i < 4; i++) {
    await tap(page, SEL.auto);
    await settle(page, 40_000);
    const e = await look(page);
    Object.assign(n, { endApart: apartOf(t, step, e.where), endAct: e.act });
    if (e.act && actFits(step, e.act)) return;
    if (!e.auto) break;
  }
  throw new Missing(`相手のそばまで歩いても話すボタンが出ない（相手まで ${n.endApart}・決めるボタン「${n.endAct ?? "無し"}」）`);
}

/* ------------------------------------------------------------------ 受入の資料の場面（地区をまたぐ・料理） */

/**
 * **地区をまたいだ直後を撮る**（受入の⑥）。行き方で `place` への道を引いて「自動で歩く」で歩き、主人公の足元の地区
 * （`district.ts` の `districtAt`。島の判定と同じ式）が替わった少しあとに撮る。帯・島の知らせの帯に地区の名前が出ていないかを
 * 控える（知らせの帯の本文は控えない。出ていたか・地区の名前を含むかだけ）
 * @param {object} t 撮る回の持ち物
 * @param {string} place 行き方の場所の ID
 */
async function cross(t, place) {
  const { page, G } = t;
  const { districtAt, DISTRICTS4 } = G.district;
  const nameOf = (id) => DISTRICTS4.find((d) => d.id === id)?.name ?? id;
  const names = DISTRICTS4.map((d) => d.name);
  await endTalk(t);
  const w0 = (await look(page)).where;
  if (!w0) throw new Missing("主人公の位置が読めない");
  const d0 = districtAt([w0.x, w0.y]);
  /*
   * 行き先は、ほかの地区の街並みの点（`districtSpots`。その地区の建物がいちばん詰まった所の前）のうち、いちばん遠い所
   * （道の途中で、さかいをはっきりまたぐ）。施設の着く点は地区のさかいの大通りに立つことがあり（展望の塔の前は境目の広場の
   * 帯の中）、着いてもまたがなかった。降り立つ点は新市街と境目の広場のさかいの上にあるので、歩き出しの 200 の内の
   * 替わりは数えない（2026-12-16 の受入の巡回）。`place` は回る地区の ID をカンマで（空なら全部）
   */
  const only = String(place ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  const cands = Object.entries(G.spots.district)
    .filter(([id, at]) => id !== d0 && (!only.length || only.includes(id)) && at && districtAt(at) !== d0)
    .sort(([, a], [, b]) => Math.hypot(b[0] - w0.x, b[1] - w0.y) - Math.hypot(a[0] - w0.x, a[1] - w0.y));
  if (!cands.length) throw new Missing(`いまの地区（${nameOf(d0)}）の外に行き先が無い`);
  const [toId, toAt] = cands[0];
  place = `${nameOf(toId)}の街並み (${toAt[0]}, ${toAt[1]})`;
  await page.evaluate(([H, x, y]) => window[H].route([x, y]), [HOOK, toAt[0], toAt[1]]);
  await page.waitForSelector(SEL.auto, { state: "visible", timeout: 8000 }).catch(() => {
    throw new Missing(`「${place}」へ「自動で歩く」が出ない`);
  });
  await page.click(SEL.auto);
  const t0 = Date.now();
  let prev = null;
  let still = 0;
  let again = 0;
  let last = null;
  let cur = d0;
  while (Date.now() - t0 < 90_000) {
    await sleep(200);
    const s = await look(page);
    if (!s.where) continue;
    last = s;
    /* 止まったまま「自動で歩く」が出ていれば、遊ぶ人と同じくもう一度押す（3回まで） */
    still = prev && Math.hypot(s.where.x - prev.x, s.where.y - prev.y) < 2 ? still + 1 : 0;
    prev = s.where;
    if (still >= 25 && s.auto && again < 3) {
      again += 1;
      still = 0;
      await page.click(SEL.auto).catch(() => {});
    }
    /* 着いた（「自動で歩く」が消えて止まった）のにまたいでいなければ、待っても変わらない */
    if (still >= 25 && !s.auto) break;
    const d = districtAt([s.where.x, s.where.y]);
    if (d === cur) continue;
    const was = cur;
    cur = d;
    if (Math.hypot(s.where.x - w0.x, s.where.y - w0.y) < 200) continue;
    /* 地区の名前の帯が出るなら、またいだ直後に出る（出ていないことを撮る） */
    await sleep(900);
    const s2 = await look(page);
    const has = (x) => !!x && names.some((n) => x.includes(n));
    t.notes.cross = {
      from: nameOf(was),
      to: nameOf(d),
      sec: Math.round((Date.now() - t0) / 100) / 10,
      at: [s.where.x, s.where.y],
      band: s2.band ?? null,
      bandHasDistrict: has(s2.band),
      say: !!s2.say,
      sayHasDistrict: has(s2.say),
    };
    t.notes.at = `${nameOf(was)} → ${nameOf(d)} (${s.where.x}, ${s.where.y})・行き先 ${place}`;
    return shot(t);
  }
  const at = last?.where ? `(${last.where.x}, ${last.where.y})` : "?";
  throw new Missing(`「${place}」へ歩いても地区をまたがない（${nameOf(cur)} のまま。出発 (${w0.x}, ${w0.y}) → いま ${at}・自動で歩く ${last?.auto ? "出ている" : "無し"}・押し直し ${again} 回）`);
}

/** 第3話の料理の手順（受入の⑪⑫は1品目。第4話の40回・第6話の2つ目は見ない） */
const COOK_ONE = /^k77:cook$/;
/** 帯が採集の1つ（料理に足りない食材を採る。`bandFits` と同じ字の形） */
const GATHER_BAND = /を(拾う|揺する|掘る)$/;

/**
 * **料理の場面を撮りながら、物語を目標まで進める**（受入の⑪⑫。場面 `c3-cook`）。`tutorial` の押しかたはそのまま
 * （`t.watch` を置いたときだけ、ループの中で `watchShots`・`watchWalk` が撮る。通しのプレイとほかの場面では置かない）。
 * 撮るもの: `band`（足りない食材の帯の1行）・`near`（採集の点と印が画面に入った所）・`cooking`（コンロの「調理中」）・
 * `signal`（合図「いま！」）・`ready`（できた）。1品目の長さ（「調理中」を見てから「できた」を見るまでの秒）を `notes.cook` に残す
 * @param {object} t 撮る回の持ち物
 * @param {string} [goal] 目標（既定は第3話の次の手順＝1品目を受け取ったあと）
 */
async function cookWatch(t, goal = "until:talk:nextlevel.c3") {
  const w = { t0: Date.now(), got: {}, cook: { signals: 0 } };
  t.watch = w;
  try {
    await tutorial(t, goal);
  } finally {
    t.watch = null;
    const c = w.cook;
    const s = (a, b) => (a && b ? Math.round((b - a) / 100) / 10 : null);
    t.notes.cook = {
      dish: c.dish ?? null,
      firstDishSec: s(c.start, c.ready),
      signalAtSec: s(c.start, c.signal),
      signals: c.signals,
      band: w.got.band?.band ?? null,
      nearDist: w.got.near?.dist ?? null,
      shots: Object.keys(w.got),
    };
  }
  const lack = ["band", "near", "cooking", "signal"].filter((k) => !w.got[k]);
  if (lack.length) throw new Missing(`撮れなかった: ${lack.join("・")}（最後の手順 ${stepLabel(t.notes.tutorial?.end ?? null)}）`);
}

/**
 * `cookWatch` のあいだ、ループの1回ごとに呼ぶ。足りない食材の帯・コンロの調理中・合図・できたを、それぞれ最初の1回だけ撮る。
 * 合図は押す前に撮る（合図は3秒。撮ってから同じ回のループが押す）
 * @param {object} t 撮る回の持ち物
 * @param {string | null} now いまの手順
 * @param {object} s いまの画面（`look`）
 */
async function watchShots(t, now, s) {
  const w = t.watch;
  const sec = () => Math.round((Date.now() - w.t0) / 100) / 10;
  if (!w.got.band && COOK_ONE.test(now ?? "") && GATHER_BAND.test(s.band ?? "") && !s.sheet && !s.story) {
    await sleep(600);
    await shot(t, "band");
    w.got.band = { sec: sec(), band: s.band, auto: s.auto };
  }
  const st = s.stoves ?? [];
  const cooking = st.find((l) => l === "煮えています");
  const live = st.some((l) => l === "火を見る");
  if (cooking && !w.cook.start) {
    w.cook.start = Date.now();
    w.cook.dish = (t.server.last()?.cook?.row ?? []).find((x) => x.play)?.play.recipe ?? null;
  }
  if (cooking && !w.got.cooking && Date.now() - w.cook.start > 1200) {
    await shot(t, "cooking");
    w.got.cooking = { sec: sec() };
  }
  if (live && !w.cook.live) w.cook.signals += 1;
  w.cook.live = live;
  if (live && !w.got.signal) {
    w.cook.signal = Date.now();
    await shot(t, "signal");
    w.got.signal = { sec: sec() };
  }
  if (w.cook.start && !w.cook.ready && st.some((l) => /を受け取る$/.test(l))) {
    w.cook.ready = Date.now();
    await shot(t, "ready");
    w.got.ready = { sec: sec() };
  }
}

/**
 * `cookWatch` のあいだ、帯が足りない食材を指して「自動で歩く」が出ているとき、ループの「自動で歩く」の代わりに呼ぶ。
 * 同じく押して歩き、行き先（行き方の印 `goal`）が画面の中ほどに入った所で1枚撮ってから、止まるまで待つ。
 * 撮り終えたら false（ループの押しかたに戻す）
 * @param {object} t 撮る回の持ち物
 * @param {string | null} now いまの手順
 * @param {object} s いまの画面（`look`）
 * @return {Promise<boolean>} 代わりに歩いたか
 */
async function watchWalk(t, now, s) {
  const w = t.watch;
  if (w.got.near || (w.walks ?? 0) >= 2 || !COOK_ONE.test(now ?? "") || !GATHER_BAND.test(s.band ?? "")) return false;
  w.walks = (w.walks ?? 0) + 1;
  const { page } = t;
  const vp = page.viewportSize() ?? { width: 390, height: 664 };
  /* 画面の短い辺の半分（世界の大きさ）の 6 割より近ければ、印は画面の中ほどに入っている */
  const reach = (0.6 * Math.min(vp.width, vp.height)) / 2 / (s.where?.s || t.baseS || 1);
  const took = (d, how) => {
    w.got.near = { sec: Math.round((Date.now() - w.t0) / 100) / 10, dist: Math.round(d), how };
  };
  await page.click(SEL.auto).catch(() => {});
  const t0 = Date.now();
  let prev = null;
  let still = 0;
  while (Date.now() - t0 < 40_000) {
    await sleep(150);
    const s2 = await look(page);
    if (!s2.where) continue;
    /* 歩き終えた（着いた・止まった）: 着いていれば採集の点は足元にあるので、そこで撮る */
    still = prev && Math.hypot(s2.where.x - prev.x, s2.where.y - prev.y) < 2 ? still + 1 : 0;
    prev = s2.where;
    if (still >= 8) {
      if (s2.act && s2.act === s2.band) {
        await shot(t, "near");
        took(0, "着いてから");
      }
      break;
    }
    const goal = await page.evaluate((H) => window[H].spots().find((p) => p.id === "goal") ?? null, HOOK).catch(() => null);
    if (!goal) continue;
    const d = Math.hypot(goal.x - s2.where.x, goal.y - s2.where.y);
    if (d > reach) continue;
    await shot(t, "near");
    took(d, "歩いている途中");
    break;
  }
  await settle(page, 40_000);
  return true;
}

/* ------------------------------------------------------------------ チュートリアルを自動で進める */

/**
 * いまの手順（物語のメインの章の手順。無ければ導入クエスト）。**導入クエストの手順は、いまの島民レベルで進められる
 * （口の `intro.step.reachable`）ときだけ数える。** 第5話を終えて第6話が島民レベル4を待っているあいだ、口は次の手順
 * 「残りの趣味を初めて遊ぶ」（`media2`。段4）を「島民レベルが上がると進めます」の札つきで返す。これを手順に数えると、
 * 画面（帯は始まっているレシピの物語、HUD の板は「島民レベルが上がると進めます」）が示していない手順を追い、デイリー依頼で
 * 島民レベルを上げる手（`dailyRound`）に入らずに「進まない」で止まった（長い回 2026-12-17・6057秒）
 * @param {object | null} me 口が返した画面の形
 * @return {string | null} 手順
 */
export function stepNow(me) {
  if (!me) return null;
  const i = me.intro?.step;
  const intro = i && (i.reachable !== false || BREAK === "reach") ? `k77:${i.ev}` : null;
  return me.story?.step?.step ?? intro;
}

/**
 * **通しのプレイの目標に着いたか**（純粋な式。自己テスト `tools/sprites/game_playthrough_selftest.mjs` が見る）。
 * - `end`（既定）: 物語の手順が無くなった
 * - `hobbies`: 5つの趣味が全部開いた
 * - `hobbies:<n>`: 趣味が n 個開いた（PR ごとの通しは `hobbies:3`。上限の時間で届かなくても、最低の手順 `k77:n:cook:40` に入っていれば合格。`judgePlay`）
 * - `until:<手順>`: いまの手順がその手順になった（例 `until:k77:dispatch`＝第2話の途中）
 * - `more:<n>`: 手順が n 回進んだ
 * @param {string} goal 目標
 * @param {{ step: string | null, hobbies: Record<string, unknown>, moved: number }} at いまの様子
 * @return {boolean} 着いたか
 */
export function goalReached(goal, { step, hobbies, moved }) {
  const g = String(goal || "end");
  if (g === "hobbies") return HOBBIES.every((h) => !!hobbies?.[h.id]);
  if (g.startsWith("hobbies:")) return HOBBIES.filter((h) => !!hobbies?.[h.id]).length >= Number(g.slice(8));
  if (g.startsWith("until:")) return step === g.slice(6);
  if (g.startsWith("more:")) return moved >= Number(g.slice(5));
  return !step;
}

/**
 * **レシピ屋で、運転の目当てとして買う品**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。目当ての品が並んでいなければ、
 * 帯が「レシピを1つ買う」と言っているときだけ、代わりに最初の品を買う。どの場面でも代わりを買っていたころは、第2話の途中に寄った店で
 * （ほったらかしパンは第3話のあとに並ぶ）お好み焼きを買い、材料に要る600コインの行き先を買えずに止まった（2026-12-25 の #1998）
 * @param {{ kind: string, name?: string, bought: boolean } | null} want 運転の目当て
 * @param {{ label: string }[]} cells その棚の買える品
 * @param {string} text 帯と補足の字
 * @return {{ label: string } | null} 買う品
 */
export function shopPick(want, cells, text) {
  if (!want || want.bought) return null;
  const named = want.name ? cells.find((c) => c.label.includes(want.name)) : cells[0];
  return named ?? (want.kind === "recipe" && /レシピ屋でレシピを/.test(text) ? (cells[0] ?? null) : null);
}

/**
 * **最低の手順に入ったか、もう過ぎたか**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。料理の手順は回数が
 * はじめからの合計なので、寄り道でたくさん作った回は一瞬で済み、見回りの合間に通り過ぎる。居た瞬間だけを数えていたころは、
 * 過ぎたのに「届いていない」と扱い、そのあとの島民レベル待ちを止まりにした（2026-12-25 の #1998 の字だけのプレイ）
 * @param {string | undefined} floor 最低の手順
 * @param {string | null} step いまの手順
 * @param {string[] | undefined} done 終えた章
 * @param {Record<string, readonly string[]>} order 章の手順の並び（`CHAPTER_STEPS`）
 * @return {boolean} 入ったか過ぎた
 */
export function floorPassed(floor, step, done, order = ORDER) {
  if (!floor) return false;
  const [ch, steps] = Object.entries(order).find(([, l]) => l.includes(floor)) ?? [null, []];
  return step === floor || (!!step && steps.indexOf(step) > steps.indexOf(floor)) || (!!ch && (done ?? []).includes(ch));
}

/**
 * **止まりの時計を、動いた量で戻す**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。時計を戻した所の位置（`anchor`）から
 * `min` を超えて離れたら時計を戻し、そこを新しい起点にする。1回の見回りごとの動きで見ていたころは、Actions の遅い歩き（約21/秒。
 * 描画が毎秒約7コマで、1コマで進む時間に上限がある）では1回の見回りで 24 に届かず、歩き続けているのに「止まった」と数えた
 * （2026-12-16、#1852 の第4話「あまいものを拾う」。台所から巣箱へ約113秒歩くうち、押してから81秒で止まりにした）。
 * その場で揺れるだけ（引き直してあきらめたあと）は起点から離れないので、これまでどおり止まりになる
 * @param {{ anchor: { x: number, y: number } | null, idleFrom: number }} c いまの起点と時計
 * @param {{ x: number, y: number } | null | undefined} where 主人公の足元
 * @param {number} tick いまの時刻（ミリ秒）
 * @param {number} [min] 動いたと数える離れ
 * @return {{ anchor: { x: number, y: number } | null, idleFrom: number }} 次の起点と時計
 */
export function moveClock({ anchor, idleFrom }, where, tick, min = 24) {
  if (!where) return { anchor, idleFrom };
  if (!anchor) return { anchor: where, idleFrom };
  if (Math.hypot(where.x - anchor.x, where.y - anchor.y) > min) return { anchor: where, idleFrom: tick };
  return { anchor, idleFrom };
}

/**
 * **その手順で初めて出た台詞か**（純粋な式。`seen` に足す）。遅い機械で会話を1つずつ送っているあいだは、手順も足元も
 * 変わらないまま 40 秒を超える（PC の動画、第2話・第3話の会話。2026-12-24）。同じ台詞で固まったら・同じ会話を開き直して
 * いるだけなら、進んだと数えない
 * @param {Set<string>} seen 出た台詞
 * @param {string | null} step いまの手順
 * @param {string | null | undefined} say いま出ている字
 * @return {boolean} 初めてなら true
 */
export function freshLine(seen, step, say) {
  const k = `${step}|${say}`;
  if (!say || seen.has(k)) return false;
  seen.add(k);
  return true;
}

/**
 * 帯が無いのは、知らせの1行（「料理ができました」など、数秒で消えるもの）が同じ場所に出ているからか。字だけのプレイは、そのあいだを
 * 「押すものを選べない」に数えない（知らせが引っ込めば帯が戻る）。
 *
 * 知らせの長さは画面の時計で決まるが、仮の時計（`page.clock`）で本物の島を動かすと、画面の時計は実の時計の 0.35〜0.5 倍でしか
 * 進まない（2026-12-25 に測った。実 460 秒で画面 157 秒）。9秒の知らせが実の時計で 20〜26 秒居座り、30回（約26秒）の上限に届いて、
 * 遊ぶ人なら何も困らない所で赤になった。知らせが引っ込まない不具合は、進まないままの時計（`stallOf`）が止まりにする。
 * @param {{band?: object | null, say?: string | null}} s 画面から読んだ字
 * @return {boolean}
 */
export const bandCovered = (s) => !s.band && !!s.say;

/**
 * **止まったか**（純粋な式）。画面が「待っている」と示していた時間は止まりの時計に入れない（`idleMs` は待ちを除いた秒）。
 * ただし1つの手順で待ちが `waitMaxSec` を超えたら止まりに数える。
 * @param {{ idleMs: number, waitMs: number, stallSec: number, waitMaxSec: number }} c 時計
 * @return {"idle" | "wait" | null} 止まった理由（止まっていなければ null）
 */
export function stallOf({ idleMs, waitMs, stallSec, waitMaxSec }) {
  if (waitMs > waitMaxSec * 1000) return "wait";
  if (idleMs > stallSec * 1000) return "idle";
  return null;
}

/**
 * **通しのプレイの判定**（純粋な式）。動画の行（`runVideo` の `row`）から、合格か・落ちた理由を出す。
 * 落ちるのは: 動画が回り切らない（操作が「無い」・失敗）／物語が止まった／目標に届かない（最低の手順 `floor` を持つ運転は、
 * その手順に入っていれば、上限の時間で目標に届かなくても落とさない。決定の記録 0090 の2つ目の改め）／開き直して続きから始まらない／
 * 既存の人で帯か目的地が出ない
 * @param {object} row 動画の行
 * @return {{ pass: boolean, why: string[] }} 判定
 */
export function judgePlay(row) {
  const why = [];
  const n = row.notes ?? {};
  for (const st of n.tutorial?.stalls ?? []) why.push(`止まった: ${stepLabel(st.step)}（${st.sec}秒・${st.kind === "wait" ? "待ちが明けない" : "進まない"}）`);
  for (const r of n.tutorial?.runs ?? []) {
    if (r.reached || (n.tutorial?.stalls ?? []).length) continue;
    if (r.floor && r.floorHit) continue;
    why.push(r.floor ? `最低の手順 ${stepLabel(r.floor)} に届かない（最後の手順 ${stepLabel(r.end)}）` : `目標「${r.goal}」に届かない（最後の手順 ${stepLabel(r.end)}）`);
  }
  if (n.resume && !n.resume.same) why.push(`開き直したら続きから始まらない（前 ${stepLabel(n.resume.before)} → 後 ${stepLabel(n.resume.after)}・帯「${n.resume.band ?? "無し"}」）`);
  if (n.aim && !n.aim.ok) why.push(`帯と目的地が出ない（帯「${n.aim.band ?? "無し"}」・自動で歩く ${n.aim.auto ? "有り" : "無し"}・決めるボタン「${n.aim.act ?? "無し"}」）`);
  if (n.textplay) why.push(...judgeText(n.textplay));
  if (!row.ok && row.reason && !why.length) why.push(row.reason);
  if (!row.ok && !why.length) why.push("回し切れなかった");
  return { pass: row.ok && !why.length, why };
}

/** コンロの押す順（合図に応える → できた品を受け取る → こげた鍋を片づける → 空いたコンロで火にかける） */
const STOVE_ORDER = [/^火にかける$/, /^.+を(拾う|揺する|掘る)$/, /^火を見る$/, /^料理を受け取る$/, /片づける$/, /^料理する$/];
/**
 * 島の絵（匂いの帯・店・コンロ・塔の扉）のまん中を、指と同じに押して、起きることまで見る。着せ替えを1度開いて、その css も読んだ島で見る
 * （層の名前が着せ替えの css と重なって、どれを押しても何も起きなかった。2026-12-24）
 * @param {object} t 巡回の1場面
 * @param {"play" | "peek"} what 遊べる絵の全部か、レシピの無い店の絵だけか（全部のレシピを持つ人には、のぞく店が1軒も無い。1つの場面に
 *   まとめると、最後の「無い」が、それまでに見つけた赤ごと隠す）
 * @return {Promise<string[]>} 見たこと（広さ × 絵）
 */
async function touchReal(t, what = "play") {
  const { page } = t;
  const size = page.viewportSize();
  const said = [];
  const bad = [];
  const near = (id) => page.evaluate(([H, at]) => window[H].near(at), [HOOK, id]);
  const where = () => page.evaluate((H) => window[H].where(), HOOK);
  /* 画面に出ているいちばん手前のものが、その絵を押す所そのものである点（まん中。上の道具の裏なら、すぐ下へずらす） */
  const mid = (sel) =>
    page.evaluate((q) => {
      /* 画のまん中（主人公の立つ所）に近い順。広い画に店が2軒入ると、書かれた順では隣の店を押した（2026-12-27） */
      const off = (e) => Math.abs(e.getBoundingClientRect().left + e.getBoundingClientRect().width / 2 - innerWidth / 2);
      for (const b of [...document.querySelectorAll(q)].sort((x, y) => off(x) - off(y))) {
        const r = b.getBoundingClientRect();
        for (const k of [0.5, 0.65, 0.8]) {
          const [x, y] = [r.left + r.width / 2, r.top + r.height * k];
          if (r.width > 30 && r.height > 30 && document.elementFromPoint(x, y) === b) return [x, y];
        }
      }
      return null;
    }, sel);
  const until = async (f, ms) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) if (await f()) return true;
    return false;
  };
  const has = (sel) => async () => !!(await page.$(sel));
  /* 画面を開き直すたびに要る（読み込んだ css は、開き直すと消える） */
  const dress = async () => {
    await page.evaluate((H) => window[H].open("wear"), HOOK);
    if (!(await until(() => page.evaluate(() => [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => /\.wd-/.test(r.cssText)); } catch { return false; } })), 15_000))) throw new Missing("着せ替えの css が読まれない");
    await page.keyboard.press("Escape");
    await sleep(900);
    /* 対照 `BREAK=floor`: 押す所の層を、着せ替えの影と同じ帯に縮める（起きたことの形） */
    if (BREAK === "floor") await page.addStyleTag({ content: ".gi-frame > .w4-floor { inset: auto 22% 6px 22%; height: 16px; }" });
  };
  await dress();
  /**
   * 絵を1つ押す
   * @param {string} name 呼び名
   * @param {string} sel 押す所
   * @param {() => Promise<boolean>} done 起きること
   * @param {number} ms 待つ長さ
   */
  const one = async (name, sel, done, ms) => {
    let p = null;
    await until(async () => !!(p = await mid(sel)), 6000);
    if (!p) return void bad.push(`${name}: 押せる所が画に無い`);
    await page.mouse.click(p[0], p[1]);
    if (await until(done, ms)) said.push(name);
    else bad.push(`${name}: (${p.map(Math.round).join(",")}) を押しても何も起きない`);
  };
  /* いま入れる店（無ければ、開く所まで見本の口の時計を送って、開き直す） */
  const own = async () => {
    const x = await ownShop(t.server, t.G);
    if (!x) throw new Missing("入れる店が、時刻表に無い");
    if (x.moved) {
      await boot(t, { cover: false });
      await dress();
    }
    return x.spot;
  };
  try {
    for (const [w, h] of what === "play" ? TOUCH_SIZES : []) {
      const at = `${w}×${h}`;
      await page.setViewportSize({ width: w, height: h });
      await sleep(400);
      const shop = await own();
      /* 匂い: 店の前から歩いて離れ、帯が流れてきたら止まって押すと、歩き出す（`peek` は画を止めるので、歩けない） */
      let smell = false;
      for (const key of ["ArrowLeft", "ArrowRight"]) {
        await near(shop);
        /* 押し続けた矢印は、本物のキーボードと同じに、くり返し届ける。降りた直後の歩けない一瞬に1度だけ押すと読まれず、
           歩かないまま「帯が出ない」と言った（2026-12-27。店の時刻しだいで赤くなった） */
        smell = await until(async () => { await page.keyboard.down(key); return !!(await mid(".ge-smell")); }, 3500);
        await page.keyboard.up(key);
        await sleep(500);
        if ((smell = smell && !!(await mid(".ge-smell")))) break;
      }
      if (!smell) bad.push(`${at} 匂い: 帯を押す所が出ない`);
      else {
        const from = await where();
        await one(`${at} 匂い`, ".ge-smell", async () => { const n = await where(); return Math.hypot(n.x - from.x, n.y - from.y) > 40; }, 6000);
      }
      /* 匂いのほうへ歩き終えるのを待つ（歩いている途中で店の前へ降ろすと、匂いの店のほうへ歩いて離れる） */
      let was = await where();
      await until(async () => { await sleep(350); const n = await where(); const still = Math.hypot(n.x - was.x, n.y - was.y) < 1; was = n; return still; }, 20_000);
      /* 店の絵: 押すと席に着く */
      await near(shop);
      await sleep(900);
      await one(`${at} 店`, ".ge-shop", has(".ge-meal"), 12_000);
      if (await page.$(".ge-meal")) {
        await until(has(".ge-stand"), 6000);
        await page.click(".ge-stand").catch(() => {});
        await until(async () => !(await page.$(".ge-meal")), 10_000);
      }
      /* コンロの絵: 押すと選び口が開く */
      await near("kitchen");
      await sleep(900);
      await one(`${at} コンロ`, ".ck-touch", has(".w4-pick"), 8000);
      await page.keyboard.press("Escape");
      await until(async () => !(await page.$(".w4-pick")), 5000);
      /* 塔の扉の絵: 押すと登る */
      await near("tower");
      await sleep(900);
      await one(`${at} 塔の扉`, ".ph4-door", has(".ph4-top[data-phase]"), 15_000);
      await until(has(".ph4-down"), 10_000);
      await page.click(".ph4-down").catch(() => {});
      await until(async () => !(await page.$(".ph4-top[data-phase]")), 10_000);
    }
    /* レシピの無い店の絵: 押すと、窓からのぞく */
    if (what === "peek") {
      const x = await eatAt(t.server, t.G, { face: "new" });
      if (!x) throw new Error("まだ会っていない店が、時刻表に無い（この場面の人には、必ず在る）");
      await boot(t, { cover: false });
      await dress();
      await near(x.spot);
      await sleep(1200);
      await one("のぞく", ".ge-shop", has(".ge-peek"), 12_000);
    }
  } finally {
    if (size) await page.setViewportSize(size);
  }
  if (bad.length) throw new Error(`島の絵を押しても、起きるはずのことが起きない: ${bad.join(" / ")}`);
  return said;
}

/** 店の前の1手を待つ上限（ミリ秒）。いつもは1〜3秒で起きる。箱が混むと、1コマに1秒かかって押す所が落ち着かず、5秒では、起きる前に落ちていた */
const EAT_WAIT = 45_000;

/**
 * **野鳥観察の1周**（決定の記録 0150 の「足す検査」9）: まだ会っていない店の前に立つ → のぞく → 図鑑に載る → その料理のレシピを
 * 開く → 看板に色が付く → 次に会ったら「入る」が出て、席に着く。店の前の手は画面で押し、口は本物。レシピを買って物語を読む所だけは、
 * 画面を通さずに同じ口へ頼む（画面での買い方は `text-dish` が見る）。見つけるまで歩くところは `findEatery` が見る
 * @param {object} t 巡回の1場面
 * @return {Promise<string>} 1周した店と料理
 */
async function eatRound(t) {
  const { page, G, server } = t;
  let n = 0;
  const post = async (b) => {
    const [, r] = await server.answer("POST", "/game/v4/act", { op: `tour-round-${String(++n).padStart(6, "0")}`, ...b });
    if (!r.ok) throw new Error(`${b.type} が断られた（${r.why}）`);
    return r;
  };
  const stand = async (spot, want) => {
    await boot(t, { cover: false });
    await page.evaluate(([H, x]) => window[H].near(x), [HOOK, spot]);
    await page.waitForFunction(([q, w]) => (document.querySelector(q)?.textContent ?? "").trim().startsWith(w), [SEL.act, want], { timeout: EAT_WAIT }).catch(async () => {
      throw new Error(`${spot} の前で「${want}」が出ない（${(await look(page)).act ?? "ボタン無し"}）`);
    });
  };
  const signs = async () => (await server.answer("GET", "/game/v4/me", null))[1].me.gourmet.streets.flatMap((x) => x.signs ?? []);
  let met = null;
  for (let i = 0; i < 12 && !met; i++) {
    const r = await eatAt(server, G, { face: "new" });
    if (!r) break;
    /* 屋台には看板が無い。レシピ屋の棚に出ている料理は、のぞいてみないと分からない */
    if (r.x.at.startsWith("cart:")) continue;
    await stand(r.spot, "のぞく");
    await page.click(SEL.act, { timeout: EAT_WAIT });
    const name = await page.waitForSelector(".ge-seen", { timeout: EAT_WAIT }).then(async (e) => (await e.innerText()).split("\n")[0].trim(), () => null);
    if (!name) throw new Error(`${r.x.at} をのぞいても、料理の名前が出ない`);
    await page.waitForFunction(() => !document.querySelector(".ge-peek"), null, { timeout: EAT_WAIT });
    const row = server.last().shelf.gourmet.find((x) => x.met && x.name === name);
    if (row) met = { at: r.x.at, spot: r.spot, id: row.id, name };
  }
  if (!met) throw new Missing("棚に出ている料理の店に、会えない");
  const faceOf = async () => (await signs()).find((x) => x.at === met.at && x.dish?.id === met.id)?.face;
  if ((await faceOf()) !== "met") throw new Error(`のぞいた ${met.id} の看板が、影絵にならない（${await faceOf()}）`);
  let me = (await post({ type: "shelf.dish", dish: met.id })).me;
  for (let k = 0; k < 40; k++) {
    const o = me.story.open.find((x) => JSON.stringify(x).includes(`dish:${met.id}`));
    if (!o) break;
    me = (await post({ type: "story.step", step: o.step?.step ?? o.step })).me;
  }
  if ((await faceOf()) !== "own") throw new Error(`レシピを開いた ${met.id} の看板に、色が付かない（${await faceOf()}）`);
  for (let i = 0; i < 6; i++) {
    const r = await eatAt(server, G, { face: "own", street: met.at });
    if (!r) break;
    const me1 = (await server.answer("GET", "/game/v4/me", null))[1].me;
    if (me1.gourmet.shops.find((x) => x.id === r.x.id)?.dish?.id !== met.id) continue;
    await stand(r.spot, "入る");
    await page.click(SEL.act, { timeout: EAT_WAIT });
    await page.waitForSelector(".ge-meal", { timeout: EAT_WAIT });
    return `${met.at}「${met.name}」`;
  }
  throw new Error(`${met.id} の店に、もう一度会えない`);
}

/**
 * **開いている選び口が、帯の名指す料理を選んでいるか**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る。VU-31-1）。
 * 帯が「暗殺者のパスタを作る」なのに、選び口がパンを選んで開くと、そのまま「火にかける」を押した人は手順を進められない（夜の通し
 * 2026-12-26。パンを23分焼き続けて止まった。記録 #450）。名指しの料理が並んでいなければ見ない
 * @param {string | null | undefined} text 帯の字（「宿のみんなに、暗殺者のパスタを作る」）
 * @param {{ name: string, on: boolean }[]} rows 選び口の料理
 * @return {string | null} 食い違い（無ければ null）
 */
export function wrongDish(text, rows) {
  const want = /(?:^|、)([^、]+)を作る/.exec(text ?? "")?.[1];
  const on = rows.find((r) => r.on)?.name;
  return want && on && on !== want && rows.some((r) => r.name === want) ? `帯は「${want}」を作ると言うのに、選び口は「${on}」を選んで開いた` : null;
}

/**
 * **帯が隠れているあいだ、コンロの前で待つか**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。できた料理を掲げる演出の
 * あいだ帯は隠れ、出てくると次にすることへ替わっている。覚えておいた前の字のまま「料理する」を押して選び口と比べ、済んだ依頼の料理を
 * 「選んでいない」と止まりにした（夜の字だけの長い回 2026-12-29。帯は2秒あとに「1皿食べる」へ替わっていた）。火を見る・受け取る・
 * 片づけるは待たない。帯が戻らなければ、呼ぶ側の「物語が進まない」の時計が止まりにする
 * @param {object | null | undefined} band いま見えている帯（隠れていれば null）
 * @param {string[]} stoves いま見えているコンロの字
 * @param {boolean} open 選び口が開いているか
 * @param {boolean} ask 料理を求められているか（覚えておいた字で読む）
 * @return {boolean} 待つなら true
 */
export const stoveWaits = (band, stoves, open, ask) => !band && (open || (ask && stoves.every((l) => STOVE_ORDER.at(-1).test(l))));

/** コンロの前の選び口に並ぶ料理（開いていなければ空） */
const dishRows = (page) => page.$$eval('.w4-pick[aria-label="作る料理をえらぶ"]:not([data-out]) .w4-pick-it', (l) => l.map((b) => ({ name: b.getAttribute("aria-label") ?? "", on: b.hasAttribute("data-on") }))).catch(() => []);

/**
 * **コンロの前の1手**（島の上の泡・選び口）。火を見る・受け取る・片づけるは、出ていればいつでも押す。空いた台の「料理する」は、
 * 料理を求められているとき（`ask`）だけ押し、選び口が開いたら、はじめに選んである料理のまま「火にかける」を押す
 * @param {object} t 撮る回の持ち物
 * @param {string[] | undefined} stoves いま見えている字（`look` の `stoves`）
 * @param {boolean} ask 料理を求められているか
 * @return {Promise<string | null>} 押した字（押すものが無ければ null）
 */
async function cookMove(t, stoves, ask) {
  const lab = STOVE_ORDER.map((re, i) => (i === STOVE_ORDER.length - 1 && !ask ? null : stoves?.find((l) => re.test(l)))).find(Boolean);
  if (!lab) return null;
  /* 合図のあいだは、右下の「火を見る」がいつでも押せる（台が画面の外でも） */
  const at = lab === "火を見る" ? ".ck-see" : STOVE_ORDER.slice(0, 2).some((re) => re.test(lab)) ? ".w4-pick .w4-go" : `.w4-bub[aria-label="${lab}"]:visible >> nth=0`;
  await t.page.click(at, { timeout: 3000, force: true }).catch(() => {});
  await sleep(lab === "火を見る" ? 150 : 700);
  return lab;
}

/**
 * **美食家の問いで選ぶ項目**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。画面に出ている字だけで選ぶ:
 * 項目の字とヒントの字に、ひらがなでない字（漢字・カタカナ・英数）が2字続けて同じ並びで出れば、その項目を選ぶ。
 * 助詞・語尾のひらがなだけの重なりは数えない。重なる項目が無ければ、はじめの項目を1つ選ぶ（何も選ばずに答えない）
 * @param {string[]} opts 項目の字（画面の並び）
 * @param {string | null} hint ヒントの字（開いていなければ null）
 * @return {number[]} 選ぶ項目の番号
 */
export function quizPicks(opts, hint) {
  const h = String(hint ?? "");
  const runs = (s) => String(s ?? "").match(/[^\p{Script=Hiragana}\s\p{P}]{2,}/gu) ?? [];
  const hit = (s) => runs(s).some((r) => [...r].some((_, k, cs) => k + 1 < cs.length && h.includes(cs[k] + cs[k + 1])));
  const out = opts.map((o, i) => (hit(o) ? i : -1)).filter((i) => i >= 0);
  return out.length ? out : opts.length ? [0] : [];
}

/**
 * **施設の画面の中で、通しのプレイが次に押すもの**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。
 * 板の金のボタンを2回まで押す決まりの外で、遊ぶ人と同じ手で進める画面だけを受け持つ（ほかは null を返し、いままでの押しかた）。
 * - **料理通りの店の問い**（島の中の席 `world/gourmet/Meal.tsx`。正しいものを全部選んで「これ！」が3問）: ヒントを開いて読み
 *   （料理通りの店のヒントは点を引かない）、`quizPicks` で選んだ組に合わせて項目を押し、そろったら「これ！」。答え合わせは
 *   「つぎへ」「写真を撮る」、そのあと丸いボタンで料理を撮る（`snap`）。料理の名前と星が出たら、画面を押して店を出る（`leave`）
 *   （物語の「選んだ趣味を1回やる」と、デイリーの「店で食べる」は食べ終えた時点で進む。全部まちがえても星1の素材で終える。V-C05-4）。
 *   **口の答え（正しい項目）は覗かない**: 正しい項目は答えて判定したあとにだけ口が返す（V-C05-11）。読むのは画面の字だけ
 * - **塔からの眺め**（`world/photo/`。影を選んで投げ、枠が重なるときに3回撮る）: 「撮る」が出ていれば押す（はじめから近い影に
 *   輪が付いている）。出ていないあいだ（登る・ゆらぎ・霧が割れる）は待つ。1回撮り終えて影の前に戻ったら降りる（「選ばなかった
 *   趣味を1回やる」は撮り終えた時点で進む）
 * - **スタミナが足りないと断られている店・塔**（店の扉の前・塔の上で、入る・撮るを押すと「スタミナが（数）足りません」の1行が下に出る。
 *   V-D03-5）: 板を閉じ、そばの休む場所で休んでから戻る（`restNearby`。V-D03-4・V-D05-5「入店と撮影の場所から歩いてすぐ」）。
 *   押せないボタンの前で板を開け閉めし続け、長い回の第5話「選んだ趣味を1回やる」で止まった（2026-12-16、4881秒。スタミナ 8・入店 12）
 * @param {object | null} p 画面の様子（`lookPlace`）
 * @return {{ kind: "hint" | "answer" | "next" | "close" | "shoot" | "wait" | "rest" | "snap" | "leave" } | { kind: "toggle", i: number } | null} 押すもの
 */
export function placeMove(p) {
  if (!p) return null;
  if ((p.place === "diner" || p.place === "tower") && p.tired && BREAK !== "tired") return { kind: "rest" };
  if (p.place === "tower") return p.done ? { kind: "close" } : p.shutter === "on" ? { kind: "shoot" } : { kind: "wait" };
  if (p.place !== "diner" || !p.phase) return null;
  if (p.phase === "wait") return { kind: "wait" };
  if (p.phase === "shoot") return { kind: "snap" };
  if (p.phase === "done") return { kind: "leave" };
  if (p.phase !== "ask") return { kind: "next" };
  if (!p.hint && p.hintButton) return { kind: "hint" };
  /* 「どれか1つ」の問いは、選ぶと前の選択と入れ替わる。2つ選ぼうとすると、いつまでも「これ！」に届かない（2026-12-24、字だけの
     プレイの `dish` が 243 秒で止まった） */
  const want = quizPicks(p.opts.map((o) => o.text), p.hint).slice(0, p.one ? 1 : undefined);
  const i = p.opts.findIndex((o, k) => o.on !== want.includes(k));
  return i >= 0 ? { kind: "toggle", i } : { kind: "answer" };
}

/**
 * 通しのプレイが読む、画面のもう少しの様子（`look` の外に置く。受入の巡回の静止画は使わない）:
 * - `hudAim`: HUD のボタンに付いた目的地の印（`data-aim`。島に行き先を持たない手順で、画面が指しているボタン）
 * - `bandWait`: 帯が「また実るのを待つ」の形か（`data-wait`。採集の生え直しを待っている）
 * - `picks`・`picked`: 島民レベルの画面の選ぶ段の候補の数と、選んだか
 */
async function lookPlay(page) {
  return page
    .evaluate(() => {
      const aim = document.querySelector('[data-hud][data-aim="1"]');
      const band = document.querySelector(".st4-band[data-wait]");
      const picks = [...document.querySelectorAll(".lv5-choose .lv5-pick")];
      return {
        hudAim: aim?.getAttribute("data-hud") ?? null,
        bandWait: !!band && band.getClientRects().length > 0,
        errand: !!document.querySelector(".st4-band[data-errand]"),
        picks: picks.length,
        picked: picks.some((b) => b.getAttribute("aria-checked") === "true"),
      };
    })
    .catch(() => ({ hudAim: null, bandWait: false, errand: false, picks: 0, picked: false }));
}

/**
 * 施設の画面の様子（`placeMove` が読む）。**画面の字と押せるかだけを読む**（口の答え・確かめの口は読まない）:
 * - 料理通りの店（島の中の席 `.ge-meal`）: 段（問い `ask`・答え合わせ `review`・撮る `shoot`・食べ終えた `done`・ほか `wait`）、
 *   問いの字、ヒントの字（開いていれば）、ヒントのボタンが在るか、項目の字と選んでいるか
 * - 塔からの眺め（`.ph4-top`）: 段（`data-phase`）・「撮る」が出ているか（`on`・`off`）・1回撮り終えて影の前に戻ったか、灯りが無いか
 *   （`done`。どちらも、もう降りるところ）
 * - どちらも `tired`: 下に出る1行（`.w4-weary .pl4-foot-line`。`facility4.tsx` の `Tired4` を `world/Weary4.tsx` が出す）が
 *   「スタミナが（数）足りません」で始まるか（入る・撮るがスタミナで断られている。V-D03-5）
 * @param {import("playwright-core").Page} page 画面
 * @return {Promise<object | null>} 様子
 */
async function lookPlace(page) {
  return page
    .evaluate(() => {
      const vis = (el) => !!el && el.getClientRects().length > 0;
      const tired = [...document.querySelectorAll(".w4-weary .pl4-foot-line")].some((el) => vis(el) && /^スタミナが\d*足りません/.test(el.textContent.trim()));
      const deck = document.querySelector(".ph4-top[data-phase]");
      if (deck) {
        const phase = deck.getAttribute("data-phase");
        const go = vis(deck.querySelector(".ph4-go:not([data-go=veil])"));
        const took = Number(deck.getAttribute("data-took")) || 0;
        return {
          place: "tower",
          phase,
          tired,
          done: phase === "aim" && (took > 0 || !go),
          shutter: go ? "on" : "off",
        };
      }
      const place = document.querySelector(".u4-full .pl4[data-place]")?.getAttribute("data-place") ?? null;
      if (place) return { place };
      /* 料理通りの店は、島の中の席（`world/gourmet/Meal.tsx`）。施設の画面は無い */
      const meal = document.querySelector(".ge-meal");
      if (!meal) return tired ? { place: "diner", phase: null, tired, opts: [] } : null;
      const sec = meal.querySelector(".ge-ask");
      const talk = meal.querySelector(".ge-talk");
      const h = talk?.querySelector("small[data-hint]");
      const step = meal.getAttribute("data-step");
      return {
        place: "diner",
        phase: step === "eat" && sec ? (sec.hasAttribute("data-review") ? "review" : "ask") : step === "shoot" ? "shoot" : step === "show" ? "done" : "wait",
        tired: false,
        q: (sec && talk?.querySelector("p"))?.textContent.trim() ?? null,
        hint: vis(h) ? h.textContent.replace(/\s+/g, " ").trim() : null,
        hintButton: vis(talk?.querySelector(".ge-hint-b")),
        one: !!sec?.querySelector(".ge-opts[data-one]"),
        opts: [...(sec?.querySelectorAll(".ge-opts .ge-opt") ?? [])].map((o) => ({ text: o.textContent.trim(), on: o.getAttribute("aria-pressed") === "true" })),
      };
    })
    .catch(() => null);
}

/**
 * `placeMove` の1手を画面で押す。
 * @param {import("playwright-core").Page} page 画面
 * @param {{ kind: string, i?: number }} m 押すもの
 * @return {Promise<void>}
 */
async function pressPlace(page, m) {
  if (m.kind === "hint") await page.click(".ge-hint-b", { timeout: 3000 }).catch(() => {});
  else if (m.kind === "toggle") await (await page.$$(".ge-opts button.ge-opt"))[m.i]?.click({ timeout: 3000 }).catch(() => {});
  else if (m.kind === "answer" || m.kind === "next") await page.click(".ge-go:not(:disabled)", { timeout: 3000 }).catch(() => {});
  else if (m.kind === "snap") await page.click(".ge-shutter", { timeout: 3000, force: true }).catch(() => {});
  else if (m.kind === "leave") await page.click(".ge-next", { timeout: 3000 }).catch(() => {});
  else if (m.kind === "shoot") {
    /* 遊ぶ人と同じく、枠が影に重なって「撮る」が光るのを待って押す（狙う段ならすぐ押す。4秒で重ならなければそのまま押す） */
    await page
      .waitForFunction(
        () => {
          const d = document.querySelector(".ph4-top");
          return !d || d.getAttribute("data-phase") !== "shoot" || d.hasAttribute("data-hot");
        },
        null,
        { timeout: 4000, polling: 40 },
      )
      .catch(() => {});
    await page.click(".ph4-go", { timeout: 3000, force: true }).catch(() => {});
  }
}

/** 塔から降りる（スタミナの1行が出ていれば、それを閉じてから） */
async function leaveTower(page) {
  for (let k = 0; k < 4 && (await page.$(".ph4-top[data-phase]")); k++) {
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForFunction(() => !document.querySelector(".ph4-top[data-phase]"), null, { timeout: 2500 }).catch(() => {});
  }
}

/**
 * 料理通りの店の席・塔の上（島の中。板は開かない）にいるあいだの1手。いなければ null。2つの回し方（手順の表・字だけ）が同じ手を使う
 * @param {object} t 撮る回の持ち物
 * @return {Promise<{ p: object, kind: string } | null>} 画面の様子と、押したもの
 */
async function seatStep(t) {
  let p = await lookPlace(t.page);
  /* 塔に着いたばかりは、影がまだ選べない（撮り終えて降りる形と同じに見える）。少し待って読み直す */
  if (p?.place === "tower" && placeMove(p)?.kind === "close") {
    await sleep(1500);
    p = await lookPlace(t.page);
  }
  if (p?.place !== "diner" && p?.place !== "tower") return null;
  const m = placeMove(p);
  if (!m) return null;
  if (m.kind === "rest") await restNearby(t, p.place);
  else if (m.kind === "close") await leaveTower(t.page);
  else await pressPlace(t.page, m);
  await sleep(m.kind === "toggle" || m.kind === "wait" ? 300 : (t.pace ?? 900));
  return { p, kind: m.kind };
}

/** 物語が進まないまま、塔の撮影・店の席をやり直してよい回数（撮影は腕で外れる。外れ続けるのは、進めない形の疑い） */
const SEAT_TRIES = 6;

/**
 * **塔の上・店の席で、止まりの時計を戻すか**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。段か問いが替わったら
 * 進んでいる（`tutorial` と同じ決まり）。撮影は外れることがあり、登り直して撮っている途中を「物語が進まない」と数えた（夜の字だけの
 * 長い回 2026-12-29、名所写真家の第8話）。物語が同じ進みのまま `SEAT_TRIES` 回やり直したら、もう戻さない
 * @param {{ g: string, sig: string, n: number } | null} was 前の控え
 * @param {{ p: object, kind: string }} seat いまの1手（`seatStep`）
 * @param {string} g 物語の進み
 * @return {{ g: string, sig: string, n: number, fresh: boolean }} 次の控えと、時計を戻すか
 */
export function seatClock(was, seat, g) {
  const st = was?.g === g ? was : { g, sig: "", n: 0 };
  const now = JSON.stringify([seat.p.place, seat.p.phase ?? null, seat.p.q ?? null, seat.p.shutter ?? null]);
  const n = st.n + (seat.kind === "close" || seat.kind === "leave" ? 1 : 0);
  return { g, sig: now, n, fresh: now !== st.sig && n < SEAT_TRIES };
}

/** 島の上のスタミナ（HUD の `aria-label`「スタミナ 8 / 110。…」。画面の字だけ） */
async function hudStamina(page) {
  return page
    .evaluate(() => {
      const m = /スタミナ\s*(\d+)\s*\/\s*(\d+)/.exec(document.querySelector('[data-hud="stamina"]')?.getAttribute("aria-label") ?? "");
      return m ? { v: Number(m[1]), max: Number(m[2]) } : null;
    })
    .catch(() => null);
}

/**
 * **スタミナで断られた店・塔から、そばの休む場所で休んで戻る**（`placeMove` の `rest`）。遊ぶ人と同じ手: 板を閉じ、いる地区の
 * 休む場所（料理通りと展望台は境目の広場のベンチ。V-D05-5）へ「自動で歩く」で歩き、近づくと画面が休み始める（`rest.start`）。
 * HUD のスタミナが入る・撮るの量（K-12）に届くまで見ていて、もとの施設へ歩いて戻る（入るボタンは、戻ったあとの帯の決めるボタン）。
 * 時計は進めない（休むのは K-75 の速さで、その場の秒で戻る）。データの書き換え・状態の差し込みはしない
 * @param {object} t 撮る回の持ち物
 * @param {"diner" | "tower"} back 戻る施設（行き方の場所の ID）
 * @return {Promise<{ from: number, to: number, need: number } | null>} 休む前と後のスタミナと、入る・撮るの量（休めなければ null）
 */
async function restNearby(t, back) {
  const { page, G } = t;
  const K = (await import(pathToFileURL(join(ROOT, "site/components/game/v4/k4.gen.ts")).href)).K4;
  const need = K["K-12"].value[back === "tower" ? "photo" : "dine"];
  const perSec = K["K-75"].value.secPerPoint;
  await op(t, ["close"]).catch(() => {});
  await leaveTower(page);
  await sleep(600);
  const s0 = await hudStamina(page);
  const at = restAt(G, (await look(page)).where);
  if (!s0 || !at) return null;
  const walk = async (to) => {
    await page.evaluate(([H, x]) => window[H].route(x), [HOOK, to]).catch(() => {});
    await sleep(900);
    if ((await look(page)).auto) {
      await page.click(SEL.auto).catch(() => {});
      await settle(page, 40_000);
    }
    await page.evaluate((H) => window[H].route(null), HOOK).catch(() => {});
  };
  await walk([at[0], at[1]]);
  /* 足りない分を休む速さで戻す秒の2倍（と画面が読み直す間）まで見る。届かなくても戻る（届かなければ、止まりの時計を戻さない） */
  const until = Date.now() + Math.max(0, need - s0.v) * perSec * 2000 + 20_000;
  let s = s0;
  while (s.v < need && Date.now() < until) {
    await sleep(2000);
    s = (await hudStamina(page)) ?? s;
  }
  await walk(back);
  return { from: s0.v, to: s.v, need };
}

/**
 * **時計を進める**（通しのプレイだけ。`t.clock` のとき）。置き場の時計と画面の時計（`page.clock`）を同じだけ進める。
 * 呼ぶのは画面が待ちを示しているあいだだけ（料理の完成・旅の荷物・採集の生え直し。決定の記録 0090 の改め 2026-12-16）。
 * データの書き換え・状態の差し込みはしない
 * @param {object} t 撮る回の持ち物
 * @param {number} ms 進める秒（ミリ秒）
 */
async function advance(t, ms) {
  if (!t.clock) return 0;
  t.server.advance(ms);
  await t.page.clock.fastForward(ms).catch((e) => dbg("時計を進められない", String(e).slice(0, 80)));
  t.notes.clock = (t.notes.clock ?? 0) + ms;
  return ms;
}

/**
 * 待ちの1回で進める時計（ミリ秒）。煮えているあいだは、火の合図（数秒）を飛び越えない長さにする。20秒ずつ進めると、
 * 合図の始まりと終わりを1回でまたぎ、「火を見る」を1度も押せずに毎回焦がした（字だけの通しのプレイ 2026-12-23）
 */
export const waitStep = (wait) => (/調理中/.test(wait ?? "") ? 1500 : 20_000);

/** 日本時間の時差。ゲームの日は日本時間の0時で替わる（`functions/src/game/v4/day.ts` の `day4`・K-76） */
const JST_MS = 9 * 3_600_000;

/** デイリー依頼の型 → 歩く先（行き方の場所の ID）。採集は出ているポイントへ歩く */
const DAILY_AT = { cook: "kitchen", trip: "busstop", dine: "diner", photo: "tower", edit: "edit", pet: "petshop" };

/**
 * **デイリー依頼1件の、次に歩く先**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。遊ぶ人と同じ選びかた:
 * - 依頼は対象を名指しする（`on`。決定の記録 0126）。採集はその食材の点、料理はその料理だけを見る
 * - 採集は、出ている点のうち**いる所にいちばん近い点**（前は並びの先頭の点で、島の端まで歩いて時間を使い切った）
 * - 料理は、作れれば台所。作れなければ、採集だけでそろうなら**足りない食材**の点
 *   （前は並びの先頭の点を拾い続け、トマトだけが増えて1品も作れない日があった）
 * - 編集は、入れる素材も編集中・仕上がりも無ければ、素材が手に入る料理通りの店（編集所の画面の1行のとおり）
 * @param {object | null} me 口の返事
 * @param {{ type: string, on?: string, target?: string | null }} task 依頼
 * @param {{ pick: readonly (readonly number[])[], shake: readonly (readonly number[])[] }} spots 採集の場所
 * @param {{ x: number, y: number } | null | undefined} where いる所
 * @param {readonly { at: string, spot: string, street: string }[]} [shops] 飲食店と屋台（`district.ts` の `SHOPS4`・`CARTS4`）
 * @return {{ type: string, at: string | [number, number], street?: string } | null} 歩く先（いまはできなければ null）
 */
export function dailyAim(me, task, spots, where, shops = []) {
  const points = me?.gather?.points ?? [];
  const canShake = me?.gather?.canShake !== false;
  const near = (ok) => {
    let best = null;
    for (const p of points) {
      const xy = spots?.[p.kind]?.[p.spot];
      if (!xy || (p.kind === "shake" && !canShake) || !ok(p)) continue;
      const d = where ? Math.hypot(xy[0] - where.x, xy[1] - where.y) : 0;
      if (!best || d < best.d) best = { d, xy };
    }
    return best ? { type: "gather", at: [best.xy[0], best.xy[1] + 20] } : null;
  };
  const on = BREAK === "dailyon" ? null : task.on?.slice(2) ?? null;
  if (task.type === "gather") return near((p) => (on ? p.food === on : p.kind === (task.target === "shake" ? "shake" : "pick")));
  if (task.type === "cook") {
    const recipes = (me?.cook?.recipes ?? []).filter((r) => !on || r.id === on);
    const busy = (me?.cook?.row ?? []).some((x) => x.play);
    if (busy || recipes.some((r) => r.can > 0)) return { type: "cook", at: DAILY_AT.cook };
    const have = new Map((me?.cook?.foods ?? []).map((f) => [f.food, f.n]));
    const out = new Set(points.filter((p) => p.kind === "pick" || canShake).map((p) => p.food));
    const lacks = recipes
      .map((r) => Object.entries(r.uses ?? {}).map(([f, n]) => [f, n - (have.get(f) ?? 0)]).filter(([, n]) => n > 0))
      .filter((l) => l.length && l.every(([f]) => out.has(f)))
      .sort((a, b) => a.reduce((x, [, n]) => x + n, 0) - b.reduce((x, [, n]) => x + n, 0));
    return lacks.length ? near((p) => lacks[0].some(([f]) => f === p.food)) : null;
  }
  if (task.type === "edit") {
    const e = me?.edit;
    if (e && !(e.media?.length || e.busy?.length || e.queue?.length || e.done?.n)) return { type: "dine", at: DAILY_AT.dine };
  }
  /* 食べる依頼は、頼まれた通り（`s:<通り>`）の入口（画面の「行き方」と同じ。`goal4.ts` の `streetDoor4`）。どの店が開いているかは見ない */
  if (task.type === "dine" && on) {
    const door = shops.find((e) => e.street === on)?.spot;
    if (door) return { type: "dine", at: door, street: on };
  }
  return DAILY_AT[task.type] ? { type: task.type, at: DAILY_AT[task.type] } : null;
}

/** デイリーで歩いた先の決めるボタン（施設の字は `site/components/game/v4/signs4.ts` の `SPOT_ACT4` と、`due4.ts` の `DUE4` の `act`。
    飲食店は「入る」と「席にもどる」（店の名前は、店先の看板が出す）。「◯◯に入る」のほかの施設は通さない。台所は、立っている
    コンロのすることを短く言う（`world/cook/index.tsx`）） */
const DAILY_ACT = {
  gather: /を(拾う|揺する|掘る)$/,
  cook: /^(宿の台所のコンロで料理する|(宿の台所で、)?(料理を受け取る|鍋を片づける)|片づける)$/,
  /* 旅に出ているあいだは「旅の荷物を見る」。中で、届くまでの残りを見て待つ（押さない回は、乗り場の前に立ち続けて、旅の依頼が毎日残った。
     夜の長い回 2026-12-26） */
  trip: /^乗り場(から旅に出る|で、荷物を受け取る|で、旅の荷物を見る)$/,
  dine: /^(入る|席にもどる)$/,
  photo: /^展望の塔にのぼる$/,
  edit: /^ショート編集所(に入る|で、ショートを受け取る)$/,
  pet: /^ペットの家(に入る|で、ご飯をあげる)$/,
};

/**
 * **デイリーで歩いた先の決めるボタンを押してよいか**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。いまの依頼の
 * 施設のボタンだけを押す。前は出ているボタンを何でも押し、道がまだ出ていない遅い回では、いる所の施設に入っていた。料理通りへ行く
 * つもりで乗り場に入り、旅の出発と受け取りを繰り返して「待ちが明けない」で止まった（長い回 run 51188322880。記録 #407 の追記）
 * @param {string} type 歩く先の型（`dailyAim` の `type`）
 * @param {string | null | undefined} act 決めるボタンの字
 * @return {boolean} 押してよいか
 */
export function dailyFits(type, act) {
  if (!act) return false;
  if (BREAK === "dailyact") return act !== "話す" && !/と話す$/.test(act) && !/へ$/.test(act);
  return !!DAILY_ACT[type]?.test(act);
}

/**
 * **デイリーの行き先へ、いま歩くか**（純粋な式。自己テスト `game_playthrough_selftest.mjs` が見る）。
 * - `arrived`: 着いている。歩かない。行き方の道は着くと消え、帯の相手への道と「自動で歩く」が出直す（`host4.ts` の `redraws4`）。前は
 *   それを自分の道と取り違えて押し、着いた料理通り・編集所からフレッドの所まで歩いていた（長い回 2026-12-23。記録 #407 の追記）
 * - `ask`: 着いていなくて「自動で歩く」が出ている。帯の道かもしれないので、自分の道を引き直してから押す
 * - `wait`: 歩いている途中（「自動で歩く」は隠れる）か、まだ道が出ていない
 * 近さは縦を 1.4 倍に縮めて測る（描き手と同じ。64 は `scene.ts` の `ARRIVE`）。施設はボタンが 64 より遠くから出る（宿の台所は 290）ので、
 * 依頼のボタンが出ていれば着いたとみる。遠い別の通りの店のボタンでは着いたとみない
 * @param {{ type: string, act?: string | null, auto: boolean, where?: { x: number, y: number } | null, at?: { x: number, y: number } | null }} c いまの様子と行き先の点
 * @return {"arrived" | "ask" | "wait"} 次の手
 */
export function dailyWalk({ type, act, auto, where, at }) {
  const d = where && at ? Math.hypot(where.x - at.x, (where.y - at.y) * 1.4) : null;
  if (BREAK !== "dailywalk" && d !== null && (d < 64 || (type !== "gather" && d < 300 && dailyFits(type, act)))) return "arrived";
  return auto ? "ask" : "wait";
}

/** デイリーの施設 → 描き手の遊び場の鍵（場所の ID と違うものだけ。`Isle4.tsx` の `PLACE_SPOT`） */
const DAILY_SPOT = { edit: "seedShed" };

/** デイリーの行き先の点。施設は描き手の遊び場の点（道はそこへ引かれる）、無ければ場所の表の点 */
async function dailyPoint(t, at) {
  if (typeof at !== "string") return { x: at[0], y: at[1] };
  const p = await t.page.evaluate(([H, id]) => window[H].spots().find((x) => x.id === id) ?? null, [HOOK, DAILY_SPOT[at] ?? at]).catch(() => null);
  const xy = t.G.district.placeOf(at)?.at;
  return p ?? (xy ? { x: xy[0], y: xy[1] } : null);
}

/**
 * **入れる店を、歩いて見つける**（VU-103。どの店が開いているかは、画面のどこにも書いていない）。遊ぶ人と同じ手: 匂いの帯が
 * 見えたらそちらを押し、見えなければ通りの次の店先まで歩く。レシピの無い店が開いていれば、いちど「のぞく」。ひとまわりして
 * 入れる店が無ければ、しばらくおいて、もうひとまわりする（店は時刻で替わる）。口の答えは読まない
 * @param {object} t 撮る回の持ち物
 * @param {string | null} [street] 頼まれた通り（無ければ、どの通りでも）
 * @param {number} [rounds] まわる回数
 * @return {Promise<boolean>} 決めるボタンが「入る」になったか
 */
async function findEatery(t, street = null, rounds = street ? 30 : 10) {
  const { page, G } = t;
  const all = G.district.SHOPS4.filter((x) => !street || x.street === street);
  t.peeked ??= new Set();
  const go = async (to) => {
    await page.evaluate(([H, x]) => window[H].route(x), [HOOK, to]).catch(() => {});
    await sleep(900);
    if ((await look(page)).auto) {
      await page.click(SEL.auto, { timeout: 3000 }).catch(() => {});
      await settle(page, 40_000);
    }
    await page.evaluate((H) => window[H].route(null), HOOK).catch(() => {});
  };
  for (let round = 0; round < rounds; round++) {
    let left = [...all];
    /* のぞいた店の匂いは、同じ所へ連れ戻すので、その回は追わない */
    let nosy = false;
    for (let k = 0; k < 24; k++) {
      let s = await look(page);
      if (dailyFits("dine", s.act)) return true;
      const far = (a) => Math.hypot(a.stand[0] - (s.where?.x ?? 0), a.stand[1] - (s.where?.y ?? 0));
      if (s.act === "のぞく") {
        nosy = true;
        const here = [...G.district.SHOPS4, ...G.district.CARTS4].toSorted((a, b) => far(a) - far(b))[0].at;
        if (!t.peeked.has(here)) {
          t.peeked.add(here);
          await page.click(SEL.act, { timeout: 3000 }).catch(() => {});
          const saw = await page.waitForSelector(".ge-seen", { timeout: 8000 }).then(async (el) => (await el.innerText()).split("\n")[0], () => null);
          (t.notes.peeks ??= []).push(saw ?? `（${here} で、のぞいた料理が出ない）`);
          dbg(`のぞいた「${saw}」`);
          await page.waitForFunction(() => !document.querySelector(".ge-peek"), null, { timeout: 12_000 }).catch(() => {});
          s = await look(page);
        }
      } else if (!nosy && !street && (await page.click(".ge-smell", { timeout: 400, force: true }).then(() => true, () => false))) {
        await settle(page, 12_000);
        continue;
      }
      const near = left.toSorted((a, b) => far(a) - far(b))[0];
      if (!near) break;
      left = left.filter((x) => x !== near);
      await go([near.stand[0], near.stand[1]]);
    }
    /* 店は3分より長く開いているので、2分ずつなら、開いたのを飛び越えない（K-15 の openMin） */
    if (!(await advance(t, street ? 120_000 : 60_000))) await sleep(20_000);
    await sleep(600);
  }
  return false;
}

/**
 * **デイリーの行き先まで歩く。** 「自動で歩く」を押すのは、自分の道を引いた直後だけ。押しには3秒の上限を付ける（祝いの札が上に出ると、
 * Playwright が既定の30秒を待っていた）。札が出ていれば閉じて押し直す
 * @param {object} t 撮る回の持ち物
 * @param {{ type: string, at: string | [number, number] }} to 歩く先（`dailyAim`）
 * @return {Promise<string>} 着けなかった理由（着いたら空）
 */
async function dailyGo(t, to) {
  const { page } = t;
  const at = await dailyPoint(t, to.at);
  const step = async () => {
    const w = await look(page);
    return dailyWalk({ type: to.type, act: w.act, auto: w.auto, where: w.where, at });
  };
  let why = "";
  let walking = false;
  /* 遠い行き先は1回の見守り（40秒）では着かない。歩き続けているあいだは続きを見守る */
  for (let k = 0; k < 6; k++) {
    let now = await step();
    if (now === "arrived") return "";
    if (now === "ask" || !walking) {
      /* 道を引き、「自動で歩く」が出るまで待つ（遅い描画では 0.7 秒で出ないことがある） */
      await page.evaluate(([H, x]) => window[H].route(x), [HOOK, to.at]).catch(() => {});
      await sleep(700);
      for (let i = 0; i < 6 && (now = await step()) === "wait"; i++) await sleep(400);
      if (now === "arrived") return "";
      if (now === "wait") {
        why = "道が出ない";
        continue;
      }
      const err = await page.click(SEL.auto, { timeout: 3000 }).then(() => null, (e) => String(e?.message ?? e).split("\n")[0]);
      if (err) {
        const gain = await page.$(".u4-gain button.u4-btn");
        why = gain ? "「自動で歩く」を押せない・祝いの札が上に出ている" : `「自動で歩く」を押せない・${err.slice(0, 80)}`;
        if (gain) await page.evaluate(() => document.querySelector(".u4-gain button.u4-btn")?.click()).catch(() => {});
        await sleep(600);
        continue;
      }
    }
    walking = !(await settle(page, 40_000));
    why = walking ? "歩き終わらない" : "着く前に止まった";
  }
  return (await step()) === "arrived" ? "" : why;
}

/**
 * **デイリーのあいだに開いている施設が、いまの依頼のものでないか**（純粋な式）。歩いて戸口に入った・前の依頼の施設が開いたとき。
 * 依頼に関係のない施設では、そこの残り時間を待たずに閉じる。依頼の施設の待ちは、これまでどおり止まりの時計が数える（`stallOf`）
 * @param {string} type 歩く先の型
 * @param {string | null | undefined} place 開いている施設（`data-place`。施設の画面でなければ null）
 * @return {boolean} 閉じてよいか
 */
export const dailyStray = (type, place) => !!place && BREAK !== "dailyact" && DAILY_AT[type] !== place;

/**
 * 開いている板の中で、字に名前の入ったマスを押す（まだ選ばれていないもの）。名前の折れる所の幅の無い切れ目と「（◯◯）」は読まない
 * @param {object} page 画面
 * @param {string} name 対象の名前
 * @return {Promise<boolean>} 押したか
 */
async function pickNamed(page, name) {
  const want = String(name ?? "").replace(/（.*$/, "");
  if (!want) return false;
  return page
    .evaluate(
      ([sel, w]) => {
        const box = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length > 0);
        const cells = [...(box?.querySelectorAll("li button, .u4-grid button") ?? [])].filter((b) => !b.disabled && b.getAttribute("aria-pressed") !== null);
        const b = cells.find((x) => (x.textContent + (x.getAttribute("aria-label") ?? "")).replace(/[\s\u200b]/g, "").includes(w));
        if (!b || b.getAttribute("aria-pressed") === "true") return false;
        b.click();
        return true;
      },
      [SEL.sheet, want],
    )
    .catch(() => false);
}

/** デイリーの途中で開いた板で、品のマスを選ぶ手順（`TUTORIAL.picks` の鍵） */
const DAILY_PICK = { edit: "k77:enqueue" };

/**
 * 物語の手順が、遊ぶ人の手では進まない待ちか（島に名所が建つのを待つ。VS-14）。帯の字で読む（`story/now.ts` の
 * `landmarkBand`・`LANDMARK_WAIT_BAND`。いま建てている名所の名前で「〈名所〉の完成を待つ」と言う）。このあいだ、遊ぶ人はデイリー依頼などで遊ぶ
 * @param {string | null | undefined} band 帯の字
 * @return {boolean} 待ちか
 */
export const bandWaits = (band) => /^(島に名所が建つの|.+の完成)を待つ$/.test(String(band ?? ""));

/**
 * 帯が島民レベルを待つ1行か（「島民レベル6で、第8話へ」「島民レベル3で、つぎの趣味」）。字は画面の `waitChapterLine`・`waitChooseLine`
 * （`story/script.ts`）が作る。前はここに古い字（「島民レベル n になると」）を書き写していて、画面の字が替わった夜に、待ちの帯で
 * 押すものが無いと止まった（夜の長い回 2026-12-23 #1977）。自己テストが、画面の式の答えをここへ通す
 * @param {string | null | undefined} band 帯の字
 * @return {boolean} 待ちか
 */
export const levelWaits = (band) => /^島民レベル\s*\d+\s*で、/.test(String(band ?? ""));

/**
 * 板の一番の操作のボタン。脇のボタン（`.is-sub`。「レシピ屋への道を出す」など）は、一番の操作が無いときだけ。文書の順の先頭を押すと、
 * 店の「この店に入る」より上にある脇のボタンで店を離れ、第5話の「食べる」で止まった（夜の長い回 2026-12-23 #1977）。
 * 編集所の「付箋を貼る」（`.fs4-go`）も押さない。字を書く板が開くだけで、物語は進まない
 * @param {import("playwright-core").Page} page 画面
 * @return {Promise<import("playwright-core").ElementHandle | null>} ボタン
 */
async function goldOf(page) {
  const any = `:is(${SEL.sheet}) :is(button.is-gold, button.u4-btn):not(:disabled):not(.pl4-bought-go):not([data-story]):not(.fs4-go)`;
  return (await page.$(any.replaceAll("):not(:disabled)", "):not(.is-sub):not(:disabled)"))) ?? page.$(any);
}

/**
 * **日をまたぐ長い回の1手**（`MODE=long`）。物語の章が島民レベルを待っているあいだ（帯の手順が無い）、遊ぶ人と同じく
 * デイリー依頼の画面を開いて見て（日に1回）、済んでいない依頼を1つずつ画面の操作でこなす（採集はポイントへ歩いて拾う・
 * 揺する。ほかは行き方でその施設へ歩いて決めるボタン。板の中は通しの板の押しかたのまま）。こなせる依頼が無くなったら、
 * 日の切れ目（日本時間の0時）まで時計を進める（帯が章の待ちの1行を出している＝画面が待ちを示している）。
 * こなせなかった依頼は日ごとに控える（`notes.days`）。データの書き換え・状態の差し込みはしない
 * @param {object} t 撮る回の持ち物
 * @param {number} sec 動画の頭からの秒
 * @return {Promise<string>} したこと
 */
async function dailyRound(t, sec) {
  /* 1手ごとの控え（依頼・押したボタン・かかった秒・進み）。長い回が時間切れになったとき、どの依頼で空振りしたかを表の数から
     読めなかった（夜の長い回 2026-12-17〜22 は、録画と「こなせなかった依頼」の名前しか残らなかった） */
  const { server } = t;
  const from = Date.now();
  const day0 = server.last()?.daily?.day ?? null;
  const left0 = dailyLeft(server.last());
  const did = await dailyMove(t, sec);
  const rec = (t.notes.days ?? []).find((x) => x.day === day0);
  if (rec) (rec.moves ??= []).push([did, Math.round((Date.now() - from) / 1000), left0, dailyLeft(server.last())]);
  return did;
}

/**
 * **火にかけた料理の、そばで火の番をする**（デイリーの料理）。煮えているあいだは時計を少しずつ進め、合図が出たら「火を見る」を押す。
 * できたら（ほかの字になったら）戻る。前は、決めるボタンの無いコンロの前で8秒ずつ4回待ってその日の料理を打ち切り、合図も見ずに離れて
 * 焦がし、料理の依頼が1日も済まなかった（夜の長い回 2026-12-26）
 * @param {object} t 撮る回の持ち物
 * @return {Promise<object>} いまの画面（`look`）
 */
async function mindStove(t) {
  let a = await look(t.page);
  for (let i = 0; i < 80; i++) {
    if (a.stoves?.includes("火を見る")) await cookMove(t, a.stoves, false);
    else if (a.wait === "コンロで調理中") {
      await advance(t, waitStep(a.wait));
      await sleep(t.clock ? 400 : 1000);
    } else break;
    a = await look(t.page);
  }
  return a;
}

/** 今日のデイリー依頼の進み（`cook 0/1` の並び） */
const dailyLeft = (me) => (me?.daily?.tasks ?? []).map((x) => `${x.on ?? x.type} ${x.done ? "済" : `${x.n ?? "?"}/${x.need ?? "?"}`}`).join("・");

/** `dailyRound` の1手の中身。したことの字を返す */
async function dailyMove(t, sec) {
  const { page, server, G } = t;
  const me = server.last();
  const d = me?.daily;
  const day = d?.day ?? null;
  const tasks = d?.tasks ?? [];
  t.notes.days ??= [];
  let rec = t.notes.days.find((x) => x.day === day);
  if (day && !rec) {
    rec = { day, sec, level: me?.resident?.level ?? null, tasks: tasks.map((x) => `${x.type}${x.on ? `:${x.on}` : ""}`), done: [], skipped: [] };
    t.notes.days.push(rec);
    /* その日のデイリー依頼の画面を開いて見る（遊ぶ人が HUD のボタンから開くのと同じ） */
    await op(t, ["tile", "daily"]).catch(() => {});
    await sleep(1500);
    await op(t, ["close"]).catch(() => {});
    return "デイリー依頼を見た";
  }
  t.dailyTries ??= new Map();
  for (const task of tasks.filter((x) => !x.done)) {
    /* 試しは「続けて何も進まなかった回」で数える（進めば数え直す）。前は1件6回で、採集5つ・料理2品のように手数の多い依頼が、
       順調に進んでいても打ち切られていた（長い回 2026-12-17〜22）。1件の手の合計にも上限を置き、回り続けない */
    const key = `${day}|${task.id}`;
    const sig = JSON.stringify([task.n ?? 0, me?.bag?.items?.map((x) => [x.key, x.n]) ?? null]);
    const was = t.dailyTries.get(key) ?? { sig: null, idle: 0, all: 0 };
    const idle = was.sig === sig ? was.idle + 1 : 0;
    if (idle >= 4 || was.all >= 40) {
      if (rec && !rec.skipped.includes(task.type)) rec.skipped.push(task.type);
      continue;
    }
    const to = dailyAim(me, task, G.district.GATHER4, (await look(page)).where, [...G.district.SHOPS4, ...G.district.CARTS4]);
    if (!to) continue;
    t.dailyTries.set(key, { sig, idle, all: was.all + 1 });
    /* 板の中の押しかた（`tutorial` の板の手）が、いまどの依頼で開いたかを読む */
    t.dailyNow = { id: task.id, day, type: to.type, on: task.on ?? null, care: task.care ?? null, visit: (t.dailyNow?.visit ?? 0) + 1 };
    const why = await dailyGo(t, to);
    await page.evaluate((H) => window[H].route(null), HOOK).catch(() => {});
    if (to.type === "dine" && !why && !dailyFits("dine", (await look(page)).act)) await findEatery(t, to.street ?? null);
    let a = to.type === "cook" && !why ? await mindStove(t) : await look(page);
    /* 採る所に開いている店が重なると、そこで出るのは「入る」か「のぞく」（VU-103）。依頼のカードの「行き方」を押すのと同じ用事にすると「小麦を拾う」が
       出る。点へ歩かせただけの回は、同じ所で待って日を使い切った（夜の長い回 2026-12-26。小麦だけで446秒） */
    if (to.type === "gather" && !why && task.on && (dailyFits("dine", a.act) || a.act === "のぞく")) {
      await page.evaluate(([H, f]) => window[H].errand({ place: "gather", foods: [f] }), [HOOK, task.on.slice(2)]).catch(() => {});
      await sleep(900);
      a = await look(page);
    }
    /* 着いた所に住人がいると「話す」が先に出る。通り過ぎるまで少し待つ（8秒まで） */
    for (let k = 0; k < 10 && !why && !dailyFits(to.type, a.act); k++) {
      await sleep(800);
      a = await look(page);
    }
    /* 依頼の施設・採集のボタンだけを押す（`dailyFits`）。島の外へ出るボタン（「配信へ」など）を押すと島の画面を離れ、そのあとの
       デイリーが全部空振りした（字だけの通しのプレイの長い回 2026-12-22） */
    const fits = dailyFits(to.type, a.act);
    let off = "";
    if (fits && !a.actOff) {
      off = await page.click(SEL.act, { timeout: 3000 }).then(() => "", () => "（3秒で押せなかった）");
      await sleep(1200);
    }
    return `デイリー「${task.on ?? task.type}」 → ${a.act ? `「${a.act}」${a.actOff ? "（押せない）" : fits ? off : "（押さない）"}` : "ボタン無し"}${why ? `（${why}）` : ""}`;
  }
  /* こなせる依頼が無い: 日の切れ目まで時計を進める */
  const now = server.now();
  const next = (Math.floor((now + JST_MS) / 86_400_000) + 1) * 86_400_000 - JST_MS + 5_000;
  if (rec) rec.left = tasks.filter((x) => !x.done).map((x) => x.type);
  await advance(t, next - now);
  await sleep(2500);
  /* 日が替わったことを口から読み直す（遊ぶ人がデイリー依頼の画面を開くのと同じ）。読み直さないと、最後の答え（`server.last()`）が
     前の日のまま残り、済んだ依頼の日を何千回も繰り返した（字だけのプレイの長い回・名所写真家の道 2026-12-22。4724回） */
  if (server.last()?.daily?.day === day) {
    await op(t, ["tile", "daily"]).catch(() => {});
    await sleep(1500);
    await op(t, ["close"]).catch(() => {});
    if (server.last()?.daily?.day === day) {
      /* 読み直すと表紙から始まるので、「島を歩く」で降りるところまでする。読み直しただけでは表紙に残り、帯が無いまま止まった
         （字だけの長い回 2026-12-22 run 51149058098。島民レベル3を待つ所） */
      await boot(t).catch(() => {});
    }
  }
  return "日の切れ目まで進めた";
}

/**
 * **デイリー依頼のために開いた板の1手**（字だけの長い回。`textPlay`）。`tutorial` の板の手と同じ決まり: 受け取った品の札 →
 * 済んだら閉じる → コンロ → 店・塔 → 待ち → 品を選ぶ → 金のボタン2回まで → 閉じる。帯が島民レベルの待ちの1行なので、帯の字では
 * 板の中の押すものを選べない（前は料理に火をかけず、旅にも出ずに板を閉じ、デイリーが1件も済まなかった。2026-12-22）
 * @param {object} t 撮る回の持ち物
 * @param {object} s いまの画面（`look`）
 * @return {Promise<string>} したこと
 */
async function dailyBoard(t, s) {
  const { page, server, G } = t;
  const d = t.dailyNow;
  const me = server.last();
  const got = await page.$(`${SEL.got} button.u4-btn`);
  if (got) {
    await got.click({ timeout: 3000, force: true }).catch(() => {});
    await sleep(600);
    return "受け取った品の札を閉じる";
  }
  if (me?.daily?.day !== d.day || me.daily.tasks.find((x) => x.id === d.id)?.done) {
    await op(t, ["close"]).catch(() => {});
    return "済んだので閉じる";
  }
  const ps = await lookPlace(page);
  if (dailyStray(d.type, ps?.place)) {
    await op(t, ["close"]).catch(() => {});
    return "依頼と違う施設なので閉じる";
  }
  const pm = placeMove(ps);
  if (pm) {
    if (pm.kind === "rest") await restNearby(t, ps.place);
    else if (pm.kind === "close") await op(t, ["close"]).catch(() => {});
    else await pressPlace(page, pm);
    await sleep(pm.kind === "toggle" || pm.kind === "wait" ? 300 : pm.kind === "shoot" ? 1100 : 900);
    return `塔の画面: ${pm.kind}`;
  }
  if (s.wait) {
    await advance(t, s.wait === "残り時間の札" ? 60_000 : waitStep(s.wait));
    await sleep(250);
    return "";
  }
  const left = (k, n) => {
    const key = `${k}|${d.visit}|${sigOf(me)}|${s.sheet}`;
    const c = t.boardTries?.get(key) ?? 0;
    (t.boardTries ??= new Map()).set(key, c + 1);
    return c < n;
  };
  /* 依頼が名指しする品（料理・行き先・素材・ペット）のマスを、画面の字で選ぶ。1つの板で3回まで */
  if (d.on && left("named", 3) && (await pickNamed(page, G.names.nameOfKey4(d.on, "")))) {
    await sleep(900);
    return `「${G.names.nameOfKey4(d.on, "")}」を選ぶ`;
  }
  /* お世話の依頼: その世話のボタン（ごはんは下の「あげる」。金のボタンとして押す） */
  if (d.care && d.care !== "feed" && left("care", 2)) {
    const b = await page.$(`:is(${SEL.sheet}) .pt5-care[data-care="${d.care}"]:not(:disabled)`);
    if (b) {
      await b.click().catch(() => {});
      await sleep(900);
      return `お世話「${d.care}」`;
    }
  }
  const want = TUTORIAL.picks[DAILY_PICK[d.type]];
  if (want && !(await page.$(`:is(${SEL.sheet}) [aria-pressed="true"]`)) && left("pick", 3)) {
    const cell = await page.$(`:is(${SEL.sheet}) ${want.grid} li button:not(:disabled)`);
    if (cell) {
      await cell.click().catch(() => {});
      await sleep(900);
      return "品を選ぶ";
    }
  }
  const gold = left("gold", 2) ? await goldOf(page) : null;
  const text = gold ? ((await gold.textContent()) ?? "").trim() : "";
  if (gold) await gold.click().catch(() => {});
  else await op(t, ["close"]).catch(() => {});
  await sleep(1200);
  return gold ? `「${text}」` : "閉じる";
}

/** 進んだかの印（手順が同じでも、40回の数・持ち物・コイン・レベルが動けば「進んだ」。止まりの時計を戻す） */
/* 始まっている章の手順（買った行き先・レシピ・名所の物語）が進んだら、メインの手順が同じでも進んでいる（第5話「2つ目の街へ旅に出る」で、
   レシピ屋で買った行き先の物語を進めるあいだ。2026-12-17） */
const sigOf = (me) =>
  me
    ? JSON.stringify([
        me.story?.step?.progress?.n ?? null,
        (me.bag?.items ?? []).reduce((a, x) => a + (x.n ?? 0), 0),
        me.coins ?? null,
        me.resident?.level ?? null,
        (me.story?.open ?? []).map((x) => `${x.chapter}:${x.step}`).join(","),
      ])
    : "";


/**
 * 島のボタンを、3秒までで押す。上限を付けないと、押す直前に祝いの全画面や札が上に出たとき、Playwright がどくのを 30秒待ち、
 * 札を閉じるのも止まりの時計を戻すのも、その後になった（巡回のスマホ・新規、第2話「タカシおじさんと話す」で、島民レベル 2 の
 * 札が 34秒 出たままになり、閉じた直後に止まりに数えた。run 50970570428）。押せなければ画面を読み直して選び直す
 * @param {import("playwright-core").Page} page 画面
 * @param {string} sel 押すもの
 * @return {Promise<void>}
 */
const tap = (page, sel) => page.click(sel, { timeout: 3000 }).then(() => {}, () => {});

/**
 * 話す手順の相手の立ち位置までの遠さ（島の画面と同じ物差し。縦は 1.4 倍。64 未満で話せる）。話す手順でなければ null
 * @param {object} t 巡回
 * @param {string | null} step 手順
 * @param {{ x: number, y: number } | null} where 主人公の足元
 * @return {number | null}
 */
function apartOf(t, step, where) {
  const at = /^talk:/.test(step ?? "") ? t.G.aim.standOf(step.slice(5).split(".")[0]) : null;
  return at && where ? Math.round(Math.hypot(where.x - at[0], (where.y - at[1]) * 1.4)) : null;
}

/**
 * 物語を、遊ぶ人と同じ押しかたで進める（帯の行き先へ「自動で歩く」・決めるボタン・物語の板の金のボタン・板の中の金のボタン・
 * 台所のコンロ）。手順が `stallSec` 進まなければ「止まった」と記録し、`assist` なら NPC・行き先・採集の場所へ主人公を置いて先を見る。
 * 画面が「待っている」と示しているあいだは止まりの時計を進めない（`stallOf`）。
 * 1本の動画で何度呼んでもよい（記録は足していく）。`goal` は `goalReached` の目標。`floor` は、上限の時間で目標に届かなかったときに
 * 合格に数える最低の手順（その手順に一度でも入り、止まりが無ければ合格。`judgePlay`）
 * @param {object} t 撮る回の持ち物
 * @param {string} [goal] 目標
 * @param {string} [floor] 最低の手順
 */
async function tutorial(t, goal = "end", floor = undefined) {
  const { page, server } = t;
  const T = TUTORIAL;
  t.t0 ??= Date.now();
  const r0 = Date.now();
  const sec = () => Math.round((Date.now() - t.t0) / 1000);
  const prev = t.notes.tutorial ?? { steps: [], stalls: [], hobbies: {}, runs: [], waits: {} };
  const log = [];
  const stalls = [];
  const hobbies = { ...prev.hobbies };
  const waits = { ...prev.waits };
  let step = undefined;
  let moved = -1;
  let idleFrom = Date.now();
  let waitMs = 0;
  let lastTick = Date.now();
  let assisted = null;
  let reached = false;
  let levelWait = false;
  let floorHit = false;
  const said = new Set();
  const sheetTries = new Map();
  const tileTries = new Map();
  /* 祝いの札を押しても閉じなかった回（`gainMiss`）と、続けて押した数 */
  let gainTries = 0;
  const gainMiss = [];
  /*
   * 手順ごとの控えの1枚（`SNAPS=k77:cook,k77:sellShop,…`。名指しした手順で、島（帯が出ている）と板・物語の板を
   * それぞれ最初の1回だけ撮る）。判定には使わない。直した所を自分の目で見るため
   */
  const snaps = new Set((process.env.SNAPS || "").split(",").map((x) => x.trim()).filter(Boolean));
  const snapped = new Set();
  const snap = async (now, s) => {
    if (!now || !snaps.has(now)) return;
    const kind = s.story ? "story" : s.sheet ? "sheet" : s.band ? "isle" : null;
    const k = `${now}|${kind}`;
    if (!kind || snapped.has(k)) return;
    snapped.add(k);
    await sleep(700);
    await shot(t, `snap-${now.replace(/[^a-z0-9.]+/gi, "_")}-${kind}`).catch(() => {});
  };
  const noteHobbies = (me) => {
    for (const h of me?.hobbies ?? []) if (h.open && !hobbies[h.id]) hobbies[h.id] = { sec: sec(), level: me.resident?.level ?? null, by: h.by };
  };
  let sig = "";
  /* 施設の画面の問い・撮影の進み（`placeMove` の画面が替わったら、止まりの時計を戻す） */
  let placeSig = "";
  let anchor = null;
  /* 待ちのあいだに進める1回の幅（コンロは合図（3秒）を飛ばさない幅。ほかは旅・採集の戻りの秒に比べて十分小さい幅） */
  const tickClock = async (s) => advance(t, waitStep(s.wait));
  while (Date.now() - r0 < T.maxSec * 1000) {
    const me = server.last();
    noteHobbies(me);
    const now = stepNow(me);
    const s = await look(page);
    const x = await lookPlay(page);
    /* 帯が「また実るのを待つ」なら、画面が採集の生え直しを待っていると示している */
    if (!s.wait && x.bandWait) s.wait = "採集の生え直し";
    const tick = Date.now();
    /*
     * 待ちを「いまの手順の待ち」として扱うのは、物語の待ちの板か、施設で何かをする手順（拾う・作る・旅に出る…）のときだけ。
     * 話す・思い出を見る・行く手順のときに開いている施設の残り時間（例: 旅に出た直後の乗り場の「あと 4:59」）は、その手順の待ちではない
     */
    const holds = !!s.wait && (!!s.story || !/^(talk|memory|go):/.test(now ?? ""));
    if (floorPassed(floor, now, me?.story?.done)) floorHit = true;
    if (now !== step) {
      dbg(`${sec()}秒 手順 ${now ?? "（無し）"}・帯「${s.band ?? ""}」・レベル ${me?.resident?.level ?? "?"}・進めた時計 ${Math.round((t.notes.clock ?? 0) / 1000)}秒`);
      log.push({ sec: sec(), step: now, band: s.band ?? null, level: me?.resident?.level ?? null, assisted: assisted !== null && assisted === step ? true : undefined });
      step = now;
      moved += 1;
      idleFrom = tick;
      waitMs = 0;
    } else if (holds) {
      /* 画面が待っていると示している: 止まりの時計を進めない（待った秒は手順ごとに控える） */
      waitMs += tick - lastTick;
      idleFrom = tick;
      const k = now ?? "（手順なし）";
      waits[k] = { what: s.wait, sec: Math.round(((waits[k]?.ms ?? 0) + (tick - lastTick)) / 1000), ms: (waits[k]?.ms ?? 0) + (tick - lastTick) };
    }
    lastTick = tick;
    /* 手順が同じでも、40回の数・持ち物・コインが動いたら進んでいる（止まりの時計を戻し、板の押し直しの数も新しく数える） */
    const sg = sigOf(me);
    if (sg !== sig) {
      sig = sg;
      idleFrom = tick;
    }
    /* 「自動で歩く」で歩いているあいだ（主人公が動いている）は止まりに数えない（市場から海沿いのオリーブの林までは 40 秒を超える）。
       動いたかは、時計を戻した所（`anchor`）からの離れで見る（`moveClock`）。この回の見回りで時計を戻したら、いまの足元を起点にする */
    if (freshLine(said, now, s.story?.say)) idleFrom = tick;
    if (idleFrom === tick) anchor = s.where ?? anchor;
    ({ anchor, idleFrom } = moveClock({ anchor, idleFrom }, s.where, tick));
    if (snaps.size) await snap(now, s);
    /* 受入の料理の場面（`cookWatch`）だけ: 途中を撮る。押しかたは変えない */
    if (t.watch) await watchShots(t, now, s);
    if (goalReached(goal, { step: now, hobbies, moved })) {
      reached = true;
      break;
    }
    /*
     * PR ごとの通し（日をまたがない回）: 最低の手順を通ったあと、物語が島民レベルを待っている（帯の手順が無く、口の物語が
     * 待ちを返す）なら、導入クエストは終わっている。足りない島民経験値はデイリーで貯める（決定の記録 0102）ので、その先は
     * 毎晩の長い回（`dailyRound`）で見る。ここで「進まない」と数えない
     */
    if (!t.long && floor && floorHit && !now && me?.story && me.story.ready === false) {
      levelWait = true;
      reached = true;
      break;
    }
    if (!now && goal === "end") break;
    /* 祝いの札は止まりを数える前に閉じる（札が出ているあいだに止まりの時計が切れ、手助けに回って札を押さないまま止まりに数えていた。
       巡回のスマホ・新規、第2話「タカシおじさんと話す」。2026-12-22） */
    const gain = await page.$(".u4-gain button.u4-btn");
    if (gain) {
      /* 祝いの札は出てくるあいだ動いている。止まるのを待つと押せないまま30秒たち、止まりに数えていた（長い回、第3話の
         クッキング レベル 2 の札。2026-12-16）。コンロと同じく、止まるのを待たずに押す */
      /*
       * 押しても閉じないことがある（PR #1898 の巡回、スマホ・新規の島民レベル 2 の札。札は閉じないまま 100 秒以上残り、その間
       * 第2話の手順で止まりに数えた。同じ作りを Actions で回し直すと閉じた）。Playwright の座標の押しが札に届かなかった回は、
       * 2回目から札のボタンそのものを押す（`el.click()`）。押せなかった回数は控え、表に出す（画面の不具合を隠さない）
       */
      gainTries += 1;
      const err = await gain.click({ timeout: 3000, force: true }).then(() => null, (e) => String(e?.message ?? e).split("\n")[0]);
      await sleep(600);
      if (await page.$(".u4-gain button.u4-btn")) {
        /* 押した所でいちばん上にあった要素（札の上に何かかぶっていれば、遊ぶ人も押せない。画面の不具合か道具の押しかたかを分ける） */
        const top = await page
          .evaluate(() => {
            const b = document.querySelector(".u4-gain button.u4-btn");
            const r = b?.getBoundingClientRect();
            if (!r) return null;
            const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return { hit: el === b || !!b?.contains(el), el: el ? `${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}` : null, y: Math.round(r.top), h: innerHeight };
          })
          .catch(() => null);
        gainMiss.push({ sec: sec(), step: now, err, top });
        if (gainTries >= 2) {
          await page.evaluate(() => document.querySelector(".u4-gain button.u4-btn")?.click()).catch(() => {});
          await sleep(600);
        }
      } else gainTries = 0;
      continue;
    }
    const why = stallOf({ idleMs: tick - idleFrom, waitMs, stallSec: T.stallSec, waitMaxSec: T.waitMaxSec });
    if (why) {
      const stall = { sec: sec(), step: now, kind: why, apart: apartOf(t, now, s.where), band: s.band, act: s.act, auto: s.auto, sheet: s.sheet, story: !!s.story, wait: s.wait, stoves: s.stoves, where: s.where, assisted: false };
      stalls.push(stall);
      if (!T.assist || assisted === now || !now || !(await assist(t, now, stall))) break;
      assisted = now;
      idleFrom = Date.now();
      anchor = null;
      waitMs = 0;
      continue;
    }
    if (s.story) {
      /* 物語の板: 3択は順に、ほかは金のボタン（送る・閉じる・思い出をとじる）。待ちの板は残り時間が明けるまで見ている */
      if (s.story.choices) {
        const bs = await page.$$(SEL.storyChoice);
        const i = Math.floor((tick - idleFrom) / 4000) % Math.max(1, bs.length);
        await bs[i]?.click().catch(() => {});
      } else if (s.story.go.length) await tap(page, SEL.storyGo);
      else if (holds) {
        await tickClock(s);
        await sleep(t.clock ? 400 : 1000);
        continue;
      } else await page.keyboard.press("Escape");
      await sleep(t.pace ?? 900);
      continue;
    }
    if (s.folk) {
      await page.keyboard.press("Escape");
      await sleep(400);
      continue;
    }
    /* 島で、帯が採集の生え直しを待っている: 何も押さずに時計を進める */
    if (holds && !s.sheet && x.bandWait) {
      await tickClock(s);
      await sleep(t.clock ? 400 : 1000);
      continue;
    }
    /* 章の待ちのあいだ（手順が無い・名所が建つのを待つ）に、デイリー依頼のために開いた板か */
    const free = !now || bandWaits(s.band) || (t.dailyNow && now === t.dailyNow.step);
    const daily = t.long && free ? (t.dailyNow ?? null) : null;
    /* 受け取った品の札は、上にかぶっている「持ち物に入れた」を先に押す。札は板の外（`body` の直下。`gotcard4.tsx`）に在るので、物語の
       手順の板でも同じ（デイリーの板だけにしていて、第4話の荷物で、札の下のボタンを待って落ちた。記録 #441） */
    const got = s.sheet ? await page.$(`${SEL.got} button.u4-btn`) : null;
    if (got) {
      await got.click({ timeout: 3000, force: true }).catch(() => {});
      await sleep(600);
      continue;
    }
    if (s.sheet && daily) {
      /* その依頼が済んでいれば板を閉じて次へ */
      if (me?.daily?.day === daily.day && me.daily.tasks.find((x) => x.id === daily.id)?.done) {
        await op(t, ["close"]);
        continue;
      }
      /* 依頼と違う施設が開いていれば、そこの残り時間を待たずに閉じる */
      if (dailyStray(daily.type, (await lookPlace(page))?.place)) {
        dbg(`${sec()}秒 デイリー「${daily.type}」と違う施設「${s.sheet}」を閉じる`);
        await op(t, ["close"]).catch(() => {});
        continue;
      }
    }
    /* 中庭のコンロ（板は無い）: 出ている合図・できた皿は、いつでも先に。料理の手順かデイリーのときだけ、空いた台に火を入れる */
    if (!s.sheet && !s.story && !s.folk && s.stoves?.length) {
      /* 帯が足りない食材を指しているあいだは、台に戻らない（泡が見えるたびに引き返して、拾いに行けない） */
      /* デイリーは章の待ちのあいだだけ（`daily`）。覚えた依頼（`t.dailyNow`）をそのまま見ると、料理で島民レベルが上がって物語が
         話す手順へ進んだあとも、目の前の「話す」より先に台を押し、食材を拾いに行っては戻って止まった（長い回 2026-12-28） */
      const lab = await cookMove(t, s.stoves, !GATHER_BAND.test(s.band ?? "") && (/^k77:(cook|cook2|n:cook:\d+)$/.test(String(now)) || daily?.type === "cook"));
      if (lab) {
        dbg(`${sec()}秒 コンロ`, s.stoves.join(" / "), `→ ${lab}`);
        continue;
      }
    }
    if (s.sheet) {
      /*
       * 料理通りの店の問い・塔の撮影: 画面の字だけで、遊ぶ人と同じ手で進める（`placeMove`）。金のボタンを2回まで押して閉じる
       * 決まりでは、問いの画面でヒントと「こたえる」を押したところで板を閉じ、第5話の「選んだ趣味を1回やる」で止まった
       * （長い回 2026-12-16）。問いの段・問いの字・シャッターが替わったら進んでいる（止まりの時計を戻す）
       */
      const ps = await lookPlace(page);
      const pm = placeMove(ps);
      if (pm) {
        const pk = JSON.stringify([ps.place, ps.phase ?? null, ps.q ?? null, ps.shutter ?? null, ps.done ?? null]);
        if (pk !== placeSig) {
          placeSig = pk;
          idleFrom = tick;
        }
        dbg(`${sec()}秒 ${ps.place} ${ps.phase ?? ps.shutter ?? ""} → ${pm.kind}${pm.kind === "toggle" ? ` ${pm.i}` : ""}`);
        if (pm.kind === "rest") {
          /*
           * スタミナで断られた: そばの休む場所で休んで戻る。休んで入る・撮るの量に届いたときだけ進んだと数える。届かないとき
           * （休む場所に着けず時間の戻りで少し増えただけ・HUD は足りているのに店が断る）は止まりの時計を戻さない。歩いた往復も
           * 動いたと数えない（起点を戻った所に置き直す）。開けては休みに行くのを繰り返して、止まりを見逃さないため
           */
          const r = await restNearby(t, ps.place);
          dbg(`${sec()}秒 休む場所で休んだ`, r ? `スタミナ ${r.from} → ${r.to}（要る ${r.need}）` : "（休めない）");
          anchor = null;
          if (r && r.to >= r.need && r.to > r.from) idleFrom = Date.now();
          continue;
        }
        if (pm.kind === "close") await op(t, ["close"]);
        else await pressPlace(page, pm);
        await sleep(pm.kind === "toggle" || pm.kind === "wait" ? 300 : pm.kind === "shoot" ? 1100 : (t.pace ?? 900));
        continue;
      }
      if (holds) {
        /* デイリーの待ち（旅の荷物・編集の仕上がり。1時間を超える）は、20秒ずつでは待ちだけで数分かかる。1分ずつ進める */
        if (daily && s.wait === "残り時間の札") await advance(t, 60_000);
        else await tickClock(s);
        await sleep(250);
        continue;
      }
      /* 島民レベルの画面の選ぶ段（V-A05-2）: 候補の最初の1つを選ぶ（選んだあとの「始める」は下の金のボタン） */
      if (x.picks && !x.picked) {
        await page.click(".lv5-choose .lv5-pick").catch(() => {});
        await sleep(t.pace ?? 900);
        continue;
      }
      /* 品を選ぶ手順: タブを選び、最初の品のマスを押す（選んだあとの決めるボタンは下の金のボタン） */
      const want = T.picks[daily ? DAILY_PICK[daily.type] : now];
      /* デイリーは来るたびに数え直す。手順の名前（無し）・持ち物が同じだと、前の日の「2回まで」が残り、帰った旅・編集所の板を
         開いた直後に閉じ続けた（検証の回 50973657784。乗り場6回・編集所6回とも2秒で閉じた） */
      const at = daily ? `daily${daily.visit}` : now;
      const pk = `${at}|${sig}|${s.sheet}|pick`;
      if (want && (sheetTries.get(pk) ?? 0) < 3 && !(await page.$(`:is(${SEL.sheet}) [aria-pressed="true"], :is(${SEL.sheet}) .bg5-detail`))) {
        sheetTries.set(pk, (sheetTries.get(pk) ?? 0) + 1);
        if (want.tab) {
          const tabs = await page.$$(SEL.tab);
          for (const el of tabs) if ((await el.textContent()).includes(want.tab)) await el.click().catch(() => {});
          await sleep(t.pace ?? 900);
        }
        if (want.cell === false) continue;
        const cell = await page.$(`:is(${SEL.sheet}) ${want.grid ?? ".u4-grid"} li button:not(:disabled)`);
        if (cell) {
          await cell.click().catch(() => {});
          await sleep(t.pace ?? 900);
          continue;
        }
      }
      /* 物語が開いた板・施設の板: 中の金のボタンを2回まで押して、進まなければ閉じる */
      const k = `${at}|${sig}|${s.sheet}`;
      const n = sheetTries.get(k) ?? 0;
      sheetTries.set(k, n + 1);
      /* 準備中の行の「物語を見る」は追う物語を替える脇のボタン（VU-66）。押すと帯がその物語に向き、通しのプレイの手順の物差しとずれる。
         買った直後の帯の同じボタン（`data-story`。記録 #413）も同じ */
      const gold = n < 2 ? await goldOf(page) : null;
      if (gold) await gold.click().catch(() => {});
      else await op(t, ["close"]);
      await sleep(t.pace ?? 1200);
      continue;
    }
    /* 料理通りの店の席・塔の上（島の中。板は開かない）: 段か問いが替わったら進んでいる（止まりの時計を戻す） */
    const seat = await seatStep(t);
    if (seat) {
      const pk = JSON.stringify([seat.p.phase, seat.p.q, seat.p.shutter]);
      if (pk !== placeSig) {
        placeSig = pk;
        idleFrom = tick;
      }
      dbg(`${sec()}秒 ${seat.p.place === "tower" ? "塔の上" : "料理通りの席"} ${seat.p.phase ?? "断り"} → ${seat.kind}`);
      continue;
    }
    /* 料理通りに着いたが、店のボタンが出ていない: 匂いと灯りをたどって、開いている店を探す（1手順に2回まで） */
    if (/灯りのついた/.test(String(s.band ?? "")) && !s.auto && !dailyFits("dine", s.act)) {
      const fk = `${now}|${sig}|eatery`;
      if ((tileTries.get(fk) ?? 0) < 2) {
        tileTries.set(fk, (tileTries.get(fk) ?? 0) + 1);
        if (await findEatery(t)) await tap(page, SEL.act);
        idleFrom = Date.now();
        anchor = null;
        await sleep(t.pace ?? 900);
        continue;
      }
    }
    /* 旅の荷物・料理・編集を待つあいだ（帯は「待つあいだ、島で拾う」）: 拾って過ごす代わりに、時計を進めて待つ */
    if (/^待つあいだ/.test(String(s.band ?? "")) && !s.story && !s.sheet) {
      await advance(t, 60_000);
      idleFrom = tick;
      await sleep(t.clock ? 400 : 1000);
      continue;
    }
    /*
     * 島に行き先の無い手順（食べる・図鑑・着せ替え…）は、遊ぶ人と同じくメニューのタイルを押して開く（1手順に2回まで）。
     * そのあいだ島の決めるボタン（そばの施設の「入る」など）は、いまの手順ではないので押さない
     */
    /* 画面が HUD のボタンに目的地の印を付けているときだけ（食べる手順で満タンのあいだは、帯と印が島の採集を指す） */
    const tile = T.steps[now]?.startsWith("tile:") && (x.hudAim || !T.strict) ? T.steps[now].slice(5) : null;
    if (tile) {
      const tk = `${now}|${sig}`;
      if ((tileTries.get(tk) ?? 0) < 2) {
        tileTries.set(tk, (tileTries.get(tk) ?? 0) + 1);
        await op(t, ["tile", tile]).catch((e) => dbg("タイルを開けない", String(e.message ?? e).slice(0, 80)));
        await sleep(t.pace ?? 1200);
      } else await sleep(700);
      continue;
    }
    /* 日をまたぐ長い回: 物語の章が島民レベルを待っているあいだは、デイリー依頼をこなし、済んだら日の切れ目まで進める */
    if (t.long && (!now || bandWaits(s.band)) && !s.story && !s.sheet && me?.story) {
      const did = await dailyRound(t, sec());
      if (t.dailyNow) t.dailyNow.step = now;
      waitMs = 0;
      dbg(`${sec()}秒 ${did}`);
      /* デイリー依頼の1手（見る・1件こなす・日の切れ目まで進める）は、章の待ちのあいだの遊ぶ人の手。1件の試しは日ごとに6回までで、
         尽きれば日の切れ目まで進めるので、止まりの時計を戻しても回り続けない（届かなければ上限の時間で目標に届かないと落ちる） */
      idleFrom = Date.now();
      anchor = null;
      continue;
    }
    /* 人に話す手順で、その人の「（名前）と話す」が出ていれば先に押す（そばに着いても「自動で歩く」が残り、押し続けて
       止まった。第3話の台所のネクストレベルニキ、通しのプレイ 2026-12-16。人は目の前のボタンを押す）。名指しの人の
       ボタンだけなので、通り道のほかの人・施設のボタンは押さない */
    const talkNow = String(now ?? "").startsWith("talk:");
    if (talkNow && s.act && !s.actOff && actFits(now, s.act)) {
      await tap(page, SEL.act);
      await sleep(t.pace ?? 900);
      continue;
    }
    /* 台所の「行き方」で頼んだ用事（VU-43-2）のあいだに、物語が人と話す手順へ進んだ: 帯の「物語にもどる」を押して、相手への道に戻す
       （料理の40回のあと「オリーブの木を揺する」の用事が残って止まった。長い回 2026-12-24）。ほかの手順では押さない: 帯とボタンが食い違う
       不具合（記録 #441）を、用事をやめて通り過ぎてしまう */
    if (talkNow && x.errand) {
      await tap(page, ".st4-band");
      await sleep(t.pace ?? 900);
      continue;
    }
    /* 帯の行き先へ「自動で歩く」が出ていれば、先に歩く（行き先に着くまでのそばの施設の決めるボタンは、いまの手順ではない） */
    if (t.watch && s.auto && (await watchWalk(t, now, s))) {
      idleFrom = Date.now();
      continue;
    }
    if (s.auto) {
      await tap(page, SEL.auto);
      const w0 = s.where;
      await settle(page, 40_000);
      const w1 = (await look(page)).where;
      if (w0 && w1 && Math.hypot(w1.x - w0.x, w1.y - w0.y) > 24) {
        idleFrom = Date.now();
        anchor = w1;
      }
      continue;
    }
    /* 思い出を見る手順で、決めるボタンがそばの遊び場（宿の台所など）を指している: 遊び場の前ではそちらが先（`aim.ts` の
       `isleOrder`）。遊ぶ人は帯の補足「ここを押すと、思い出がひらきます」のとおり帯を押す。一覧が開いたら、その行を押す */
    if (String(now ?? "").startsWith("memory:") && s.band === "思い出を見る" && s.act !== "思い出を見る") {
      await page.click(".st4-band", { timeout: 3000 }).catch(() => {});
      await sleep(600);
      const row = await page.$('.st4-follow [data-follow][aria-pressed="true"], .st4-follow [data-follow]');
      if (row) await row.click({ timeout: 3000 }).catch(() => {});
      await sleep(t.pace ?? 900);
      continue;
    }
    if (s.act && !s.actOff && (actFits(now, s.act) || leadTalk(s.band, s.act)) && bandFits(now, s.band, s.act)) {
      await tap(page, SEL.act);
      await sleep(t.pace ?? 900);
      continue;
    }
    await sleep(700);
  }
  const me = server.last();
  noteHobbies(me);
  const end = stepNow(me);
  if (!reached) reached = goalReached(goal, { step: end, hobbies, moved });
  t.notes.tutorial = {
    sec: sec(),
    steps: [...prev.steps, ...log],
    stalls: [...prev.stalls, ...stalls],
    runs: [...prev.runs, { goal, reached, end, sec: Math.round((Date.now() - r0) / 1000), stalled: stalls.length > 0, ...(floor ? { floor, floorHit: floorHit || end === floor } : {}), ...(levelWait ? { levelWait } : {}) }],
    waits,
    gainMiss: [...(prev.gainMiss ?? []), ...gainMiss],
    end,
    level: me?.resident?.level ?? null,
    intro: me ? `${me.intro?.done ?? 0}/${me.intro?.total ?? 0}` : null,
    done: me?.story?.done ?? [],
    hobbies,
  };
  /* 止まった所（最初の1つ）。手助けで先へ進めたかどうかも */
  const all = t.notes.tutorial.stalls;
  if (all.length) t.reason = `最初に止まった: ${stepLabel(all[0].step)}（${all[0].sec}秒・帯「${all[0].band ?? "無し"}」）・最後に着いた手順 ${stepLabel(t.notes.tutorial.end)}`;
}

/** 帯が出るまで待つ（`ms` まで）。出た画面の様子を返す */
async function waitBand(page, ms = 20_000) {
  let s = await look(page);
  for (let i = 0; i < ms / 500 && !(s.band && (s.auto || s.act)); i++) {
    await sleep(500);
    s = await look(page);
  }
  return s;
}

/**
 * **途中で閉じて開き直す。** いまの手順を控え、ページを開き直して（表紙から「島を歩く」で降りる。置き場は同じ人のまま）、
 * 同じ手順の続きから始まり、帯が出るかを見る。始まらなければ「無い」で落とす
 */
async function reopen(t) {
  const before = stepNow(t.server.last());
  const bandBefore = (await look(t.page)).band;
  await boot(t);
  const s = await waitBand(t.page);
  const after = stepNow(t.server.last());
  t.notes.resume = { before, after, bandBefore, band: s.band, auto: s.auto, act: s.act, same: !!before && before === after && !!s.band };
  if (!t.notes.resume.same) {
    throw new Missing(`開き直したら続きから始まらない（前 ${stepLabel(before)} → 後 ${stepLabel(after)}・帯「${s.band ?? "無し"}」）`);
  }
}

/**
 * **既存の人で、帯と目的地が出るか。** 降りた直後の画面に、物語の帯の1行と、目的地へ向かう手立て（「自動で歩く」か、
 * 着いていれば決めるボタン）が出ているかを見る。出なければ「無い」で落とす
 */
async function expectAim(t) {
  const s = await waitBand(t.page);
  const step = stepNow(t.server.last());
  t.notes.aim = { step, band: s.band, auto: s.auto, act: s.act, story: !!s.story, sheet: s.sheet, ok: !!(s.band && (s.auto || s.act)) };
  await shot(t, "aim");
  if (!s.band) throw new Missing(`帯が出ない（手順 ${stepLabel(step)}）`);
  if (!s.auto && !s.act) throw new Missing(`帯「${s.band}」は出たが、目的地へ向かう「自動で歩く」も決めるボタンも出ない（手順 ${stepLabel(step)}）`);
}

/**
 * いまの手順で、決めるボタンを押してよいか。人に話す手順ではその人の「（名前）と話す」だけ、
 * 行き先の手順では押さない（着けば進む）。ほかの手順（拾う・料理する・旅に出る…）は住人との「話す」以外を押す
 */
function actFits(step, act) {
  const [kind, rest = ""] = String(step).split(":");
  if (kind === "talk") {
    const name = NPC[rest.split(".")[0]];
    return /と話す$/.test(act) && (!name || act.includes(name));
  }
  /* 着くだけの手順は押さない。市場だけは、のぞくまで進まない（`story/aim.ts` の `LOOK_IN`） */
  if (kind === "go") return rest === "market" && act === "市場をのぞく";
  return act !== "話す" && !/と話す$/.test(act);
}

/**
 * **島民レベルを待つ帯の補足が、いま終えられる依頼を名前で言っているか**（「暗殺者のパスタを作る・あと40」。`story/script.ts` の `waitHint`）。
 * 帯を押して開いたデイリー依頼の、まだの依頼のどれかと同じ字か。前の補足は「デイリー依頼でたまる」で、その字を探していた
 * @param {string | null | undefined} hint 補足
 * @param {string[]} cards 開いた画面の、まだの依頼の字
 * @return {boolean} 言っているか
 */
export function waitAsks(hint, cards) {
  const flat = (x) => String(x ?? "").replace(/\s/g, "");
  const ask = flat(hint).replace(/・?あと[\d,]+$/, "");
  return ask.length > 0 && cards.some((c) => flat(c) === ask);
}

/**
 * **帯が、いまの手順の代わりに物語の続きの会話を指していて、決めるボタンがその人と話すか**（帯と決めるボタンが同じ「（名前）と話す」）。
 * 第5話「2つ目の街へ旅に出る」で行ける街が1つのあいだ、帯はレシピ屋で買った行き先の物語の「タカシおじさんと話す」を指す
 * （`story/now.ts` の `tripLead`。撮れる名所が0のときの名所の物語の続きも同じ形）。いまの手順は導入クエストのままなので、
 * `actFits` は話すボタンを押さず、そばに着いても押さないまま止まる。帯と同じ字のボタンだけを押す（通り道のほかの人は押さない）
 * @param {string | null} band 帯の字
 * @param {string} act 決めるボタンの字
 * @return {boolean} 押してよいか
 */
export function leadTalk(band, act) {
  if (BREAK === "leadtalk") return false;
  return !!band && band === act && /と話す$/.test(act);
}

/**
 * いまの帯で、決めるボタンを押してよいか（帯・印・決めるボタンは同じ1つを指す。VU-43）。料理の手順で帯が採集の1つ（「トマトを拾う」）なら
 * その字のボタンだけ、満タンの「揺すって、おなかをすかせる」なら揺する・掘るだけ、料理を作る手順は台所か採集のボタンだけ
 * （40回のあいだは施設のボタンが絞られず、そばの「やってほしいことへ」で島の外の面へ出ていた）
 * @param {string | null} step いまの手順
 * @param {string | null} band 帯の字
 * @param {string} act 決めるボタンの字
 * @return {boolean} 押してよいか
 */
export function bandFits(step, band, act) {
  const b = band ?? "";
  const cook = /^k77:(cook|cook2|n:cook:\d+)$/.test(String(step));
  if (cook && /を(拾う|揺する|掘る)$/.test(b)) return act === b;
  if (/おなかをすかせる$/.test(b)) return /を(揺する|掘る)$/.test(act);
  if (cook) return /料理する$|を(拾う|揺する|掘る)$/.test(act);
  return true;
}

/**
 * 休む場所の手助けの行き先。休む場所は場所の ID を持たず、いる地区の休む場所（`story/aim.ts` の `go:rest`）。
 * 第5話（美食家）は料理通り（境目の広場の飲食店街。決定の記録 0094 の 5）のそばのベンチ
 */
function restAt(G, where) {
  const d = where ? G.district.districtAt([where.x, where.y]) : null;
  return (G.district.RESTS4?.find((r) => r.district === d) ?? G.district.RESTS4?.[0])?.at ?? null;
}

/** 手助けの行き先（点と、着いたら押す決めるボタンの字）。メニューから開く手順は `tile`。`where` はいる所（休む場所を選ぶ） */
function assistAim(t, step, where = null) {
  const { G, server } = t;
  const [kind, rest = ""] = step.split(":");
  if (kind === "talk") {
    const who = rest.split(".")[0];
    /* 行き方で引くのは相手の立ち位置そのもの（島の画面と同じ。描き手が相手の横で止める）。置くときだけ横の点（`side`）。
       前は横の点へ引いていて、その手前（相手から 79）で止まり、話せる近さ（64）に入らないまま足あとを消していた */
    return { at: G.aim.standOf(who), side: spotOf(G, `npc:${who}`), press: "と話す" };
  }
  if (kind === "go") {
    const id = rest.replace(/-back$/, "");
    return { at: id === "rest" ? restAt(G, where) : G.district.placeOf(id)?.at ?? null, press: null };
  }
  if (kind === "k77" && (rest === "pick" || rest === "shake")) {
    const p = (server.last()?.gather?.points ?? []).find((q) => q.kind === rest);
    const xy = p && G.district.GATHER4[p.kind]?.[p.spot];
    return { at: xy ? [xy[0], xy[1] + 20] : null, press: "" };
  }
  const to = TUTORIAL.steps[step];
  if (to?.startsWith("tile:")) return { tile: to.slice(5) };
  if (to?.startsWith("board:")) return { board: to.slice(6) };
  if (to) return { at: spotOf(G, to), press: "" };
  return {};
}

/**
 * 止まった手順の手助け。まず行き方で道を引いて「自動で歩く」で歩かせ（動画に歩くところが残る）、
 * 届かなければ主人公をその点に置く。着いたら決めるボタンを押す。メニューから開く手順は札を押す
 */
async function assist(t, step, stall) {
  const { page } = t;
  const aim = assistAim(t, step, step === "go:rest" ? (await look(page)).where : null);
  if (aim.tile || aim.board) {
    stall.assist = aim.tile ? `メニューの「${aim.tile}」を開いた` : `板「${aim.board}」を開いた`;
    try {
      await op(t, aim.tile ? ["tile", aim.tile] : ["board", aim.board]);
      stall.assisted = true;
      await sleep(1500);
      return true;
    } catch (e) {
      stall.assist += `（開けない: ${String(e.message ?? e).slice(0, 60)}）`;
      return false;
    }
  }
  const at = aim.at;
  if (!at) {
    stall.assist = "手助けできない手順";
    return false;
  }
  const xy = `(${Math.round(at[0])}, ${Math.round(at[1])})`;
  let s = await look(page);
  if (s.sheet) await op(t, ["close"]);
  if (s.menu) await op(t, ["closeMenu"]);
  /* 行き方で歩く */
  await page.evaluate(([H, x, y]) => window[H].route([x, y]), [HOOK, at[0], at[1]]).catch(() => {});
  await sleep(900);
  s = await look(page);
  let how = "置いた";
  if (s.auto) {
    await page.click(SEL.auto).catch(() => {});
    await settle(page, 60_000);
    const w = (await look(page)).where;
    if (w && Math.hypot(w.x - at[0], w.y - at[1]) < 60) how = "行き方で歩かせた";
  }
  if (how === "置いた") {
    const put = aim.side ?? at;
    await page.evaluate(([H, x, y, k]) => window[H].peek(x, y, k), [HOOK, put[0], put[1], t.baseS || s.where?.s || 2]);
  }
  await page.evaluate((H) => window[H].route(null), HOOK).catch(() => {});
  stall.assist = `主人公を ${xy} へ${how}`;
  await sleep(1500);
  const a = await look(page);
  stall.afterAct = a.act;
  stall.afterApart = apartOf(t, step, a.where);
  if (aim.press !== null && a.act && !a.actOff && a.act.includes(aim.press) && a.act !== "話す" && actFits(step, a.act)) {
    await page.click(SEL.act).catch(() => {});
    stall.assisted = true;
  } else if (aim.press === null) stall.assisted = true;
  await sleep(1200);
  return true;
}

/* ------------------------------------------------------------------ 撮る回 */

/** 1つの文脈を作る（動画なら recordVideo を付ける） */
async function newContext(browser, pw, dev, video) {
  const base = dev.iphone ? { ...pw.devices["iPhone 13"] } : {};
  delete base.defaultBrowserType;
  const opts = { ...base, ...dev.ctx, deviceScaleFactor: dev.dpr, locale: "ja-JP", timezoneId: "Asia/Tokyo" };
  if (video) {
    /* 録画は画面の CSS の大きさで撮る。2倍の枠を渡すと、絵は左上の4分の1に収まり残りが灰色になる（12/15 の録画で見た） */
    const vp = dev.ctx.viewport;
    opts.recordVideo = { dir: video, size: { width: vp.width, height: vp.height } };
  }
  return browser.newContext(opts);
}

/** ページの JS エラー（落ちた例外と console.error。資源の 404 は別に数える） */
function watchErrors(page, box) {
  page.on("pageerror", (e) => box.page.push(String(e).split("\n")[0].slice(0, 160)));
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const s = m.text();
    if (/Failed to load resource/.test(s)) box.net += 1;
    else box.console.push(s.split("\n")[0].slice(0, 160));
  });
}

/**
 * **島の上に短く出る字の、重なりの見張り**（記録 #432。コインの +N が案内鳥の1行の字の上に出ていた）。出ては消える字
 * （`LAP_MOVERS`）が、ほかの字・いつも出ている部品（`LAP_FIXED`）に重なっていないかを、場面を回しているあいだ画面の中で見続ける。
 * 出入りの途中（うすい・縮んでいる）と、開いた板の後ろに隠れている部品は数えず、2回続けて重なっていたものだけを数える
 */
export const LAP_MOVERS = {
  "コインの +N": ".gm-toast-in",
  "案内鳥の1行": ".st4-tip .st4-bubble",
  "小さい写真": ".st4-mo-chip",
  "島の知らせ": ".play-band.is-say",
  "通信の1行": ".sd4 p",
  "手に入れた知らせ": ".u4-notice",
};
export const LAP_FIXED = {
  "物語の帯": ".st4-band",
  "スタミナ": ".h4-st",
  "島をながめる": ".gi-look",
  "見わたす": ".gi-zoom",
  "決めるボタン": ".play-act",
  "自動で歩く": ".play-auto",
};
/**
 * 画面の中で回る見張り（`addInitScript` で入れる。この関数の外の名前は使えない）
 * @param {[Record<string, string>, Record<string, string>]} sets 出ては消える字・いつも出ている部品
 */
export function lapWatch([movers, fixed]) {
  const boxes = (set) =>
    Object.entries(set).flatMap(([name, sel]) =>
      [...document.querySelectorAll(sel)].flatMap((el) => {
        if (!el.checkVisibility?.({ visibilityProperty: true })) return [];
        for (let e = el; e; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 0.6) return [];
        const b = el.getBoundingClientRect();
        if (b.width < 4 || Math.abs(b.width - el.offsetWidth) > el.offsetWidth * 0.04) return [];
        return [{ name, el, b }];
      }),
    );
  /* 部品が板の後ろに隠れていないか（まん中を押したら、その部品か、上に出た字に当たるか） */
  const open = ({ el, b }) => {
    const at = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return !!at && (el.contains(at) || Object.values(movers).some((sel) => at.closest(sel)));
  };
  let last = new Set();
  const told = new Set();
  setInterval(() => {
    const m = boxes(movers);
    const now = new Set();
    if (m.length) {
      const all = [...m, ...boxes(fixed).filter(open)];
      m.forEach((a, i) =>
        all.slice(i + 1).forEach((c) => {
          const w = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left);
          const h = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top);
          if (w < 3 || h < 3) return;
          const key = `${a.name} × ${c.name}`;
          now.add(key);
          if (!last.has(key) || told.has(key)) return;
          told.add(key);
          window.__tourLap?.(`${key}（${Math.round(w)}×${Math.round(h)}px）`);
        }),
      );
    }
    last = now;
  }, 150);
}

/** 静止画の台本を、1つの端末×状態で回す */
async function runScenes(browser, pw, G, dev, state, rows) {
  const scenes = ONLY_SCENES.filter((s) => runsIn(s, state));
  if (!scenes.length) return;
  const server = await makeServer(G, state);
  const ctx = await newContext(browser, pw, dev, null);
  await server.attach(ctx);
  const page = await ctx.newPage();
  const errs = { page: [], console: [], net: 0 };
  watchErrors(page, errs);
  const laps = new Set();
  await page.exposeFunction("__tourLap", (x) => void laps.add(x));
  await page.addInitScript(lapWatch, [LAP_MOVERS, LAP_FIXED]);
  const t = { page, server, G, files: [], notes: {}, name: "", state, browser, pw, dev };
  let booted = false;
  if (scenes.some((s) => !s.own)) try {
    await boot(t);
    booted = true;
  } catch (e) {
    console.log(`  ${dev.label}・${state.label}: 島が起きない（${String(e).split("\n")[0].slice(0, 120)}）`);
  }
  for (const sc of scenes) {
    const name = `${dev.id}-${state.id}-${sc.id}`;
    const row = { kind: "shot", device: dev.id, state: state.id, scene: sc.id, label: sc.label, ok: false, missing: false, files: [], reason: null, jsErrors: 0, consoleErrors: 0, notes: {} };
    rows.push(row);
    if (!booted && !sc.own) {
      row.reason = "島が起きない";
      continue;
    }
    const e0 = { page: errs.page.length, console: errs.console.length };
    const ms0 = Date.now();
    laps.clear();
    const rewind = server.mark();
    /* 撮れなかった場面は、口の置き場をその場面の頭に戻し、島を開き直して1回だけ撮り直す（混んだ箱の取りこぼし。通っても、前の理由を
       表に残す）。置き場を戻さないと、1回めで席に着いた人が「店が開かない」と、起きていない理由で落ちた（2026-12-25 の審査）。
       最初から自分で開く場面（表紙）は撮り直さない: ときどきしか出ない入れ替わりを、撮り直しで消さない */
    for (let take = 0; take < (sc.own ? 1 : 2); take++) {
      if (take) {
        row.retried = row.reason;
        /* 1回めの画面を先に閉じる（送りかけの操作が、戻したあとの置き場に届かないように） */
        await page.goto("about:blank").catch(() => {});
        rewind();
      }
      Object.assign(row, { missing: false, reason: null });
      Object.assign(t, { files: [], notes: {}, name, skip: false, reason: null });
      try {
        if (sc.fresh || take) await boot(t);
        else if (!sc.own) await reset(t);
        for (const o of sc.do) await op(t, o);
        row.ok = t.files.length > 0;
        if (!row.ok) row.reason = "撮る操作が無い";
      } catch (e) {
        if (e instanceof Missing) {
          row.missing = true;
          row.reason = e.message;
        } else {
          row.reason = `失敗: ${String(e.message || e).split("\n")[0].slice(0, 140)}`;
          if (!sc.own) await shot(t, "error").catch(() => {});
        }
      }
      if (row.ok || row.missing) break;
      if (!take && !sc.own) console.log(`  ${name}: 撮り直す（${row.reason}）`);
    }
    /* 重なりは、撮り直しても消さない（撮れた場面も失敗にする） */
    if (laps.size) Object.assign(row, { ok: false, missing: false, reason: `失敗: 画面の字が重なった（${[...laps].join("・")}）${row.reason ? ` / ${row.reason}` : ""}` });
    const s = sc.own ? {} : await look(page);
    row.files = t.files;
    row.notes = { ...t.notes, act: s.act ?? undefined, band: s.band ?? undefined };
    row.jsErrors = errs.page.length - e0.page;
    row.consoleErrors = errs.console.length - e0.console;
    if (row.jsErrors) row.errorSample = errs.page.slice(e0.page, e0.page + 2);
    row.ms = Date.now() - ms0;
    console.log(`  ${name}: ${row.ok ? (row.retried ? "撮り直して撮れた" : "撮れた") : row.missing ? "無い" : "×"}${row.reason ? `（${row.reason}）` : ""}${row.jsErrors ? ` JS ${row.jsErrors}` : ""}`);
  }
  rows.push({ kind: "context", device: dev.id, state: state.id, api: server.stats, net404: errs.net });
  await ctx.close();
}

/** 動画を1本撮る */
async function runVideo(browser, pw, G, dev, state, v, rows) {
  const dir = join(tmpdir(), `game_tour_v_${process.pid}_${dev.id}_${state.id}_${v.id}`);
  mkdirSync(dir, { recursive: true });
  const server = await makeServer(G, state);
  const ctx = await newContext(browser, pw, dev, dir);
  await server.attach(ctx);
  const page = await ctx.newPage();
  const errs = { page: [], console: [], net: 0 };
  watchErrors(page, errs);
  const name = `${dev.id}-${state.id}-${v.id}`;
  const t = { page, server, G, files: [], notes: {}, name, pace: v.pace, reason: null };
  /* 通しのプレイは、画面が待ちを示しているあいだだけ時計を進める（`advance`。`game_play.mjs` が PLAY_CLOCK=1） */
  if (v.play && process.env.PLAY_CLOCK === "1") {
    /* 控えの続きから始める回は、置き場の時計が先へ進んでいる。画面の時計も同じ時刻から始める */
    await page.clock.install({ time: server.now() });
    t.clock = true;
  }
  t.long = !!v.long || (v.do?.[0]?.[0] === "textPlay" && process.env.MODE === "long");
  const row = { kind: "video", device: dev.id, state: state.id, scene: v.id, label: v.label, ok: false, missing: false, files: [], reason: null, jsErrors: 0, consoleErrors: 0, notes: {} };
  rows.push(row);
  const ms0 = Date.now();
  try {
    await boot(t, { cover: v.from !== "walk" });
    row.booted = true;
    for (const o of v.do) {
      t.at = o.join(" ");
      await op(t, o);
      if (v.pace) await sleep(v.pace);
    }
    t.at = null;
    await sleep(1500);
    row.ok = true;
  } catch (e) {
    row.missing = e instanceof Missing;
    const at = t.at ? `「${t.at}」で ` : "";
    row.reason = e instanceof Missing ? at + e.message : `失敗: ${at}${String(e.message || e).split("\n")[0].slice(0, 140)}`;
  }
  if (!row.reason && t.reason) row.reason = t.reason;
  row.notes = t.notes;
  if (v.play) row.play = judgePlay(row);
  row.jsErrors = errs.page.length;
  row.consoleErrors = errs.console.length;
  if (row.jsErrors) row.errorSample = errs.page.slice(0, 2);
  row.ms = Date.now() - ms0;
  const vid = page.video();
  await ctx.close();
  if (vid) {
    const file = `${name}.webm`;
    await vid.saveAs(join(OUT, file)).catch(() => {});
    await vid.delete().catch(() => {});
    if (existsSync(join(OUT, file))) row.files = [file];
    else row.ok = false;
  }
  rmSync(dir, { recursive: true, force: true });
  console.log(`  ${name}.webm: ${row.ok ? "撮れた" : "×"}${row.reason ? `（${row.reason}）` : ""}（${Math.round(row.ms / 1000)}秒）${row.jsErrors ? ` JS ${row.jsErrors}` : ""}`);
  if (row.play) console.log(`  ${name}: 通しのプレイ ${row.play.pass ? "合格" : `不合格（${row.play.why.join(" / ")}）`}`);
}

/* ------------------------------------------------------------------ 画面の字だけで進む通しのプレイ（記録 #398・#399） */

/*
 * **なぜ在るか。** 通しのプレイ（`tutorial`）は、台本が手順の id（`talk:` `k77:cook` …）と、手順ごとの行き先の表（`TUTORIAL.steps`）を
 * 知って、正しいボタンを押す。だから「帯に『売店に寄る』としか出ず、売店で何をすればよいか分からない」（記録 #398）や、
 * 「島クエストの板の数が合わない」（記録 #399）を見つけられなかった。
 *
 * ここは**手順の id・口の答え・行き先の表を使わずに**、画面に見えている字（左上の帯の題・字・補足、決めるボタンの字、板の見出し・
 * タブ・品のマスの読み上げ・ボタンの字、行き方の場所の名前、メニューのタイルの字）だけを読んで、次に押すものを選ぶ。
 * 選べない（帯と補足の字に当たる押せるものが画面に無い）回が続いたら、その場面を撮って「止まり」にする。
 *
 * 口（`server.last()`）を読むのは**判定だけ**（物語が進んだか・目標に着いたか・島クエストの板の数が口の数と合うか）。押すものの選びには使わない。
 * 例外は2つで、表に名前を出す: 島民レベルを待つあいだのデイリー依頼（`dailyRound`。物語の手順の外の遊び）と、スタミナが足りず店で
 * 断られたときに休む場所へ歩く手（`restNearby`）。
 */

/** 帯の補足の字を壊す対照（`BREAK=hint`: 補足から入口の名前「クッキング」を外す。「図鑑を開く」は補足だけが入口を言うので、外すとそこで止まる。売店は「拾う」でも小麦がそろうので、外しても止まらない）・板の数をずらす対照（`BREAK=quest`: 島クエストの板の「いま」を1つ足して読む） */
const TEXT_BREAK = BREAK;

/** 字の止まり: 押すものを選べない回がこれだけ続いたら止まり（1回はおよそ 0.7〜1 秒） */
const TEXT_BLIND = Number(process.env.TEXT_BLIND || 30);

/**
 * ひらがな・空白・記号・数字でない字の並び（2字以上）。帯の字と押せるものの字を比べる単位
 * @param {string | null | undefined} s 字
 * @return {string[]} 並び
 */
export function textRuns(s) {
  return String(s ?? "").match(/[^\p{Script=Hiragana}\s\p{P}\p{S}0-9０-９]{2,}/gu) ?? [];
}

/**
 * **ボタンの名前が、帯の1行にそのまま入っているか**（3字から。「迎えた子をなでる」の「なでる」）。`textHits` は漢字・カタカナの
 * 重なりで見るので、ひらがなだけの名前に当たらない
 * @param {string | null} label ボタンの字
 * @param {string} band 帯の1行（補足は入れない）
 * @return {boolean} 入っているか
 */
export function sameWord(label, band) {
  const l = String(label ?? "").trim();
  return [...l].length >= 3 && !/^(とじる|閉じる|もどる|戻る)$/.test(l) && String(band ?? "").includes(l);
}

/**
 * **押せるものの字が、帯の字に当たるか**（純粋な式）。押せるものの字のひらがなでない並びのうち、2字続きの1つが帯の字に出れば当たる。
 * 「話す」「入る」のような1字の漢字とひらがなだけの重なりは数えない（住人の「話す」を、案内鳥の手順と取り違えない）
 * @param {string | null | undefined} label 押せるものの字
 * @param {string | null | undefined} text 帯の字と補足
 * @return {boolean} 当たるか
 */
export function textHits(label, text) {
  const h = String(text ?? "");
  if (!h) return false;
  /* 飲食店のボタンは「入る」だけ（店の名前は店先の看板が出す）。補足が「お店に入る」と言っているときだけ、その店のこと */
  if (DAILY_ACT.dine.test(String(label ?? "").trim())) return /お店に入る/.test(h);
  if (textRuns(label).some((r) => [...r].some((_, k, cs) => k + 1 < cs.length && h.includes(cs[k] + cs[k + 1])))) return true;
  /* 末尾の動詞（漢字1字＋送りがな。「拾う」「揺する」）が帯に出れば当たる。どの手順にも出る動詞（話す・入る・行く・見る…）は数えない */
  const verb = /\p{Script=Han}\p{Script=Hiragana}{1,2}$/u.exec(String(label ?? "").trim())?.[0];
  if (!verb || VERB_STOP.has(verb)) return false;
  /* 送りがなが2字の動詞は、活用しても変わらない頭（「食べる」→「食べ」）で当てる（帯の「食べて」） */
  return h.includes(verb.length === 3 ? verb.slice(0, 2) : verb);
}

/** 動詞だけでは当てない字（どの手順・どの建物にも出る） */
const VERB_STOP = new Set(["話す", "入る", "行く", "見る", "開く", "押す", "閉じる", "選ぶ"]);

/**
 * 帯の字から「（場所）の近くで」を外す。することは場所の外（その近く）にあるので、その場所のボタンや行き方を選ぶ字ではない
 * （第1話の「乗り場の近くで、落ちているものを拾う」で「乗り場から旅に出る」を押し続け、旅を12回くり返して止まった。
 * 字だけのプレイ・幅 360・2026-12-23）
 * @param {string | null | undefined} text 帯の字
 * @return {string} 外した字
 */
export function notNear(text) {
  return String(text ?? "").replace(/[^\s、。「」]+の近くで、?/g, "");
}

/**
 * 字の中に出る場所の名前（行き方の一覧の名前のうち、いちばん長く当たるもの）
 * @param {string | null | undefined} text 字
 * @param {string[]} places 行き方の場所の名前
 * @return {string | null} 名前
 */
export function placeIn(text, places) {
  const s = String(text ?? "");
  return [...places].sort((a, b) => b.length - a.length).find((p) => p && s.includes(p)) ?? null;
}

/**
 * 補足の「要る品の数」の字を読む（「小麦 0/2（売店で買う・拾う）、トマト 1/1（そろった）」）
 * @param {string | null | undefined} hint 補足
 * @return {{ name: string, have: number, n: number, at: string }[]} 品
 */
export function needsOf(hint) {
  const out = [];
  for (const m of String(hint ?? "").matchAll(/([^\s、,（）()0-9]+)\s*(\d+)\s*\/\s*(\d+)\s*（([^）]*)）/g)) {
    out.push({ name: m[1], have: Number(m[2]), n: Number(m[3]), at: m[4] });
  }
  return out;
}

/**
 * 補足が名指しするメニューのタイル（「メニューの「持ち物」から食べられます」→ 持ち物）
 * @param {string | null | undefined} text 字
 * @return {string | null} タイルの字
 */
export function menuNamed(text) {
  return /メニューの「([^」]+)」/.exec(String(text ?? ""))?.[1] ?? null;
}

/**
 * **島クエストの板が、口の数と合っているか**（純粋な式）。板1枚の読み（いま・上限・次に増えるもの・島の進みの帯）と、口の行を比べる。
 * - いま・上限・帯（集めた数 / 要る数）が口の行と同じ
 * - 次に増えるものの番号（「3台目」「3台目と4台目」「3〜5台目」）が、いまの次から始まり、次の段の数で終わる
 *   （2026-12-21 のオーナーの指摘「コンロの台数の数値が変です。次は3台目じゃない？」）
 * - 帯の集めた数が要る数を超えない・いまが上限を超えない
 * @param {{ now: number | null, max: number | null, next: string | null, have: number | null, need: number | null }} seen 板の読み
 * @param {{ kind: string, now: number, max?: number | null, next: number | null, have?: number | null, need?: number | null }} row 口の行
 * @param {readonly { id: string, name: string, have: number, need: number }[]} [plots] 口の建設中の名所
 * @return {string[]} 合わないところ（合っていれば空）
 */
export function questBad(seen, row, plots = []) {
  const bad = [];
  const max = row.max ?? row.next ?? row.now;
  if (seen.now !== row.now) bad.push(`いまの数が ${seen.now}（口は ${row.now}）`);
  if (seen.max !== null && seen.max !== max) bad.push(`上限が ${seen.max}（口は ${max}）`);
  if (seen.now !== null && seen.max !== null && seen.now > seen.max) bad.push(`いま ${seen.now} が上限 ${seen.max} を超える`);
  if (row.next !== null && row.next !== undefined && row.kind !== "landmark") {
    const nums = [...String(seen.next ?? "").matchAll(/(\d+)/g)].map((m) => Number(m[1]));
    const from = Math.min(row.now + 1, row.next);
    if (!nums.length) bad.push(`次に増えるものに番号が無い（「${seen.next ?? "無し"}」）`);
    else if (nums[0] !== from || nums[nums.length - 1] !== row.next) bad.push(`次に増えるものが「${seen.next}」（いま ${row.now} の次は ${from}、次の段は ${row.next}）`);
  }
  /* 名所の板は、同時に進む軒ごとに絵・名前・帯（決定の記録 0126）。口の並びと同じ軒が、前に見せた値より戻らず出る */
  if (row.kind === "landmark") {
    for (const p of plots) {
      const b = (seen.plots ?? []).find((x) => x.id === p.id);
      if (!b) bad.push(`建設中の「${p.name}」が板に無い`);
      else if (!b.art) bad.push(`建設中の「${p.name}」に絵が無い`);
      else if (b.need !== p.need || b.have < Math.min(p.have, p.need) || b.have > b.need) bad.push(`「${p.name}」の帯が ${b.have}/${b.need}（口は ${p.have}/${p.need}）`);
    }
    if ((seen.plots ?? []).length > plots.length) bad.push(`板に出た名所が ${seen.plots.length} 軒（口は ${plots.length} 軒）`);
    return bad;
  }
  const need = row.need ?? 0;
  if (need > 0) {
    if (seen.need !== need || seen.have !== Math.min(row.have ?? 0, need)) bad.push(`島の進みの帯が ${seen.have}/${seen.need}（口は ${row.have ?? 0}/${need}）`);
    if (seen.have !== null && seen.need !== null && seen.have > seen.need) bad.push(`島の進みの帯 ${seen.have} が要る数 ${seen.need} を超える`);
  }
  return bad;
}

/**
 * **字のプレイの判定**（純粋な式）。止まり・補足が切れて読めない・島クエストの板の不一致・目標に届かない、で不合格
 * @param {object} n 字のプレイの控え（`notes.textplay`）
 * @return {string[]} 落ちた理由（合格なら空）
 */
export function judgeText(n) {
  if (!n) return ["字のプレイを回していない"];
  const why = [];
  for (const s of n.stalls ?? []) why.push(`止まった（${s.sec}秒・${s.why}・帯「${s.band ?? "無し"}」${s.hint ? `／補足「${s.hint}」` : ""}）`);
  for (const c of n.cut ?? []) why.push(`帯の補足が切れて、押しても全部読めない（「${c}」）`);
  for (const q of n.quests ?? []) for (const b of q.bad ?? []) why.push(`島クエストの板（${q.stage}・${q.board}）: ${b}`);
  if (!n.reached && !(n.stalls ?? []).length) why.push(`目標（${n.goalLabel ?? n.route}）に届かない（最後の帯「${n.lastBand ?? "無し"}」）`);
  return why;
}

/**
 * 待ちの板の残りの字（「あと7時間14分」「あと10分」「あと2日」）を、進める時計の長さにする（1分足す）
 * @param {string|null|undefined} s 字
 * @return {number} ミリ秒（読めなければ 0）
 */
export function leftMs(s) {
  const m = /あと\s*(?:(\d+)\s*日)?\s*(?:(\d+)\s*時間)?\s*(?:(\d+)\s*分)?\s*(?:(\d+)\s*秒)?/.exec(s ?? "");
  if (!m || !(m[1] || m[2] || m[3] || m[4])) return 0;
  return ((+(m[1] ?? 0) * 24 + +(m[2] ?? 0)) * 60 + +(m[3] ?? 0) + 1) * 60_000 + +(m[4] ?? 0) * 1000;
}

/**
 * 画面の字を読む（押すものを選ぶのはこの読みだけ。口・確かめの口は読まない）
 * @param {import("playwright-core").Page} page 画面
 * @return {Promise<object>} 読み
 */
async function textLook(page) {
  await skipDepart(page);
  return page
    .evaluate((S) => {
      const vis = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
      const tx = (el) => (el ? el.textContent.replace(/\u200b/g, "").replace(/\s+/g, " ").trim() : null);
      const cut = (el) => !!el && el.scrollWidth > el.clientWidth + 1;
      const q = (s) => document.querySelector(s);
      const bandEl = q(".st4-band");
      const band = vis(bandEl)
        ? {
            title: tx(bandEl.querySelector(".st4-band-t > span:first-child")),
            text: tx(bandEl.querySelector("p")),
            hint: tx(bandEl.querySelector(".st4-band-h")),
            cut: cut(bandEl.querySelector(".st4-band-h")),
            more: !!bandEl.querySelector(".st4-band-more"),
            n: tx(bandEl.querySelector(".st4-band-n")),
          }
        : null;
      const actEl = q(S.act);
      const story = q(S.story);
      const storyRead = story
        ? {
            title: story.getAttribute("aria-label"),
            /* 一歩ごとの思い出の1枚か、思い出の場面（どちらも題を控える。物語の仕様 VS-4-1） */
            moment: story.getAttribute("data-moment") ?? (story.querySelector(".st4-mem") ? "memory" : null),
            follow: [...story.querySelectorAll("button[data-follow]")].map((b) => ({ text: tx(b), on: b.getAttribute("aria-pressed") === "true" })),
            choices: [...story.querySelectorAll(".st4-choices button:not(:disabled)")].length,
            gold: [...story.querySelectorAll("button.is-gold:not(:disabled)")].map((b) => tx(b)),
            body: (story.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 200),
            busy: [...story.querySelectorAll("button.is-gold:disabled")].some(vis),
            wait: [...story.querySelectorAll(".st4-left:not(.is-ready)")].some(vis),
            left: tx(story.querySelector(".st4-left:not(.is-ready) b")),
          }
        : null;
      const sheetEl = q(S.sheet);
      let sheet = null;
      if (sheetEl) {
        const inSheet = (s) => [...sheetEl.querySelectorAll(s)].filter(vis);
        sheet = {
          title: sheetEl.getAttribute("aria-label"),
          place: sheetEl.querySelector(".pl4[data-place]")?.getAttribute("data-place") ?? null,
          tabs: inSheet("[role=tab]").map((b) => ({ text: tx(b), on: b.getAttribute("aria-selected") === "true" })),
          cells: inSheet("button[aria-pressed]").map((b) => ({ label: b.getAttribute("aria-label") ?? tx(b), on: b.getAttribute("aria-pressed") === "true", off: b.disabled, shelf: b.closest("ul")?.getAttribute("aria-label") ?? null })),
          /* 札が開いているあいだ、下の板は押せない（押せるのは札のボタンだけ） */
          buttons: [...(q(S.got) ?? sheetEl).querySelectorAll("button:not([role=tab]):not([aria-pressed])")]
            .filter(vis)
            .filter((b) => !b.matches(".u4-x, .g-close, .hp4-q, .fs4-go"))
            .map((b) => ({ text: tx(b) || b.getAttribute("aria-label") || "", off: b.disabled, gold: b.matches(".is-gold, .u4-btn"), sub: b.matches(".is-sub") })),
          picks: inSheet(".lv5-choose .lv5-pick").map((b) => ({ text: tx(b), on: b.getAttribute("aria-checked") === "true" })),
          places: inSheet(".rt5-place b").map((b) => tx(b)),
          got: vis(q(S.got)) || inSheet(".pl4-got").length > 0,
        };
      }
      const menu = q(S.menuPanel);
      return {
        band,
        say: vis(q(".play-band.is-say p")) ? tx(q(".play-band.is-say p")) : null,
        act: vis(actEl) ? [...actEl.childNodes].filter((n) => !n.matches?.(S.cost)).map((n) => tx(n)).join("") : null,
        actOff: !!actEl?.disabled,
        auto: vis(q(S.auto)),
        gain: !!q(".u4-gain button.u4-btn"),
        story: storyRead,
        folk: !!q(S.folkTalk),
        sheet,
        menu: menu ? [...menu.querySelectorAll("[data-tile]")].filter(vis).map((b) => ({ id: b.getAttribute("data-tile"), text: tx(b) })) : null,
      };
    }, { act: SEL.act, cost: SEL.cost, auto: SEL.auto, story: SEL.story, sheet: SEL.sheet, got: SEL.got, stove: SEL.stove, menuPanel: SEL.menuPanel, folkTalk: SEL.folkTalk })
    .then((r) => {
      /* 対照 `BREAK=hint`: 補足を読むところ（帯・帯を押して開いた全文・追う物語の一覧）のどれからも、入口の名前を外す */
      if (TEXT_BREAK === "hint") {
        const cut = (x) => (typeof x === "string" ? x.replace(/「クッキング」/g, "") : x);
        if (r.band) r.band.hint = cut(r.band.hint);
        for (const f of r.story?.follow ?? []) f.text = cut(f.text);
      }
      return r;
    })
    .catch(() => ({ band: null, sheet: null, story: null, menu: null }));
}

/** 字を押す（板の中のボタン・マスを、読んだ字で引き当てて押す） */
async function pressText(page, scope, kind, text) {
  return page
    .evaluate(
      ([scope, kind, text, got]) => {
        const root = (kind === "button" && document.querySelector(got)) || document.querySelector(scope);
        if (!root) return false;
        const tx = (el) => (el.textContent ?? "").replace(/\u200b/g, "").replace(/\s+/g, " ").trim();
        const vis = (el) => el.getClientRects().length > 0;
        const all =
          kind === "cell"
            ? [...root.querySelectorAll("button[aria-pressed]")].filter((b) => (b.getAttribute("aria-label") ?? tx(b)) === text)
            : kind === "tab"
              ? [...root.querySelectorAll("[role=tab]")].filter((b) => tx(b) === text)
              : kind === "place"
                ? [...root.querySelectorAll(".rt5-place")].filter((b) => tx(b.querySelector("b") ?? b) === text)
                : kind === "pick"
                  ? [...root.querySelectorAll(".lv5-choose .lv5-pick")].filter((b) => tx(b) === text)
                  : kind === "follow"
                    ? [...root.querySelectorAll("button[data-follow]")].filter((b) => tx(b) === text)
                    : [...root.querySelectorAll("button:not([role=tab]):not([aria-pressed])")].filter((b) => (tx(b) || b.getAttribute("aria-label")) === text);
        const b = all.find((x) => vis(x) && !x.disabled);
        if (!b) return false;
        b.click();
        return true;
      },
      [scope, kind, text, SEL.got],
    )
    .catch(() => false);
}

/** 口の書類から島クエストの行を探す（判定だけに使う） */
function coopRowsOf(me) {
  const seen = new Set();
  const walk = (x, d) => {
    if (!x || typeof x !== "object" || d > 6 || seen.has(x)) return null;
    seen.add(x);
    if (Array.isArray(x.rows) && x.rows.some((r) => r && typeof r === "object" && "kind" in r && "now" in r)) return x.rows;
    for (const v of Object.values(x)) {
      const r = walk(v, d + 1);
      if (r) return r;
    }
    return null;
  };
  return walk(me, 0) ?? [];
}

/** 島クエストの板の名前 → 口の行の種類（`screens/hobby/hobby4.ts` の `ROW_OF4` と同じ並び。判定の読み合わせだけ） */
const QUEST_BOARDS = [
  { tile: "travel", kind: "tripSlot" },
  { tile: "cook", kind: "stove" },
  { tile: "gourmet", kind: "editSlot" },
  { tile: "photo", kind: "landmark" },
];

/**
 * **島クエストの板（4種）を開いて読み、口の数と比べる**（B）。メニューのタイルから趣味の画面を開き、「島クエスト」の札で読む。
 * 開いていない趣味（タイルが無い・板が開かない）は読まない
 * @param {object} t 撮る回
 * @param {string} stage 段の名前（表に出す）
 * @return {Promise<void>}
 */
async function questCheck(t, stage) {
  const { page, server } = t;
  const tp = t.notes.textplay;
  for (const b of QUEST_BOARDS) {
    try {
      await op(t, ["menu"]);
      const has = await page.$(`${SEL.tile(b.tile)}:not([aria-disabled="true"]):not(:disabled)`);
      if (!has) {
        await page.evaluate((H) => window[H].menu(false), HOOK).catch(() => {});
        continue;
      }
      await has.click({ timeout: 4000 });
      const opened = await page.waitForSelector(SEL.sheet, { state: "visible", timeout: 4000 }).catch(() => null);
      if (!opened) continue;
      await op(t, ["tab", "島クエスト"]).catch(() => {});
      await sleep(900);
      const seen = await page.evaluate(() => {
        const num = (s) => (s == null ? null : Number((/(\d+)/.exec(s) ?? [])[1] ?? NaN));
        const box = document.querySelector(".hb5-quest");
        if (!box) return null;
        const nowEl = box.querySelector(".hb5-qnum b");
        const maxEl = box.querySelector(".hb5-qnum span");
        const meter = box.querySelector(".hb5-qmeter [role=progressbar]");
        return {
          title: box.querySelector(".hb5-qtitle")?.textContent.trim() ?? null,
          now: num(nowEl?.textContent),
          max: num(maxEl?.textContent),
          next: box.querySelector(".hb5-qnext-name")?.textContent.trim() ?? null,
          have: meter ? Number(meter.getAttribute("aria-valuenow")) : null,
          need: meter ? Number(meter.getAttribute("aria-valuemax")) : null,
          plots: [...box.querySelectorAll("[data-plot]")].map((x) => {
            const m = x.querySelector("[role=progressbar]");
            return { id: x.getAttribute("data-plot"), art: !!x.querySelector("img"), have: Number(m?.getAttribute("aria-valuenow")), need: Number(m?.getAttribute("aria-valuemax")) };
          }),
        };
      });
      if (seen && TEXT_BREAK === "quest" && seen.now !== null) seen.now += 1;
      const row = coopRowsOf(server.last()).find((r) => r.kind === b.kind) ?? null;
      const bad = !seen ? ["板に島クエストが出ない"] : row ? questBad(seen, row, server.last()?.coop?.plots ?? []) : [];
      tp.quests.push({ stage, board: seen?.title ?? b.tile, seen, row: row ? { now: row.now, max: row.max ?? null, next: row.next ?? null, have: row.have ?? null, need: row.need ?? null } : null, bad });
      if (bad.length) await shot(t, `quest-${b.tile}-${tp.quests.length}`).catch(() => {});
      await op(t, ["close"]).catch(() => {});
    } catch (e) {
      dbg("島クエストの板を読めない", String(e?.message ?? e).slice(0, 80));
      await reset(t).catch(() => {});
    }
  }
  await reset(t).catch(() => {});
}

/** 字のプレイの運転（A の3つの道と、美食家の料理の道） */
export const TEXT_ROUTES = {
  /* (1) 新しく始めた人が、第1話から第9話の終わりまで（PR では第4話の料理の手順まで。毎晩・手で起こしたときに第9話まで）。
     第4話の終わりで美食家を選ぶ。島には本番と同じく名所が1つ建っている（状態 `isle1`。第6話で展望台で撮る） */
  tutorial: { label: "チュートリアル第1話〜第9話の終わり（美食家を選ぶ）", goal: "c9", floor: "k77:n:cook:40", hobby: "美食家" },
  /* (1') 同じ。第4話の終わりで名所写真家を選ぶ（第5話で展望台で撮り、第6話で美食家の章の始まりのスフラキを受け取る。VS-14・VS-14-1） */
  "tutorial-photo": { label: "チュートリアル第1話〜第9話の終わり（名所写真家を選ぶ）", goal: "c9", floor: "k77:n:cook:40", hobby: "名所写真家" },
  /* (1'') 名所が1つも建っていない島で、名所写真家の撮る手順に来た人。撮る手順は名所が建つまで進まない（VS-14。U-11 のご回答 C）ので、
     帯の補足に、なぜ進まないかと進みの見どころが出れば合格（帯の字だけで「待つ」と分かる） */
  "photo-wait": { label: "名所が建っていない島で、撮る手順の待ちの補足が出るまで", waitHint: /名所を建てています.*建つと撮れます/ },
  /* (2) チュートリアルの途中でレシピを買い、左上の帯から物語を切り替えて、レシピを受け取るまで（オーナー 2026-12-20） */
  recipe: { label: "チュートリアル途中でレシピを買い、帯から物語を切り替えて受け取るまで", want: { kind: "recipe", name: "ほったらかしパン" } },
  /* (3) 旅先を買って受け取り、旅に出て荷物を受け取るまで */
  trip: { label: "旅先を買って受け取り、旅に出て荷物を受け取るまで", want: { kind: "trip", name: null } },
  /* (4) 美食家の料理をレシピ屋で買って受け取り、料理通りで食べるまで（2026-12-21。美食家 Lv1 で棚が空だった） */
  dish: { label: "美食家の料理をレシピ屋で買って受け取り、料理通りで食べるまで", want: { kind: "dish", name: null } },
  /* (5) 寄り道した人・前からの利用者（記録 #409）。`past` の手順を越えたら合格 */
  "side-eat": { label: "作った料理を先に売った人が、第3話の「食べる」を越えるまで", past: "k77:eat" },
  "side-media": { label: "素材を先に売った人が、第5話の「編集所に素材を入れる」を越えるまで", past: "k77:enqueue" },
  "side-coins": { label: "コインの足りない人が、第4話の「レシピを買う」を越えるまで", past: "k77:buyRecipe" },
  /* 先に、選び口でパンを選んで焼く（`bake`）。選び口がその選びを覚えたままだと、次に開いたときもパンで、手順が進まない（記録 #450） */
  "side-cook2": { label: "パンを1つ焼いてから、帯の名指す料理を作って、第6話の「料理を作る」を越えるまで", past: "k77:cook2", bake: "raisin-walnut-bread" },
  "side-pet": { label: "前からペットを飼っている人が、第7話を終えるまで", goal: "c7" },
  /* (6) 第7話を終えて第8話を待つ人（VS-3・VS-27）。待ちの帯の補足のとおりに帯を押すとデイリー依頼の画面が開き（`daily`）、1つ終えると
     島民レベルが届いて第8話が始まる。場面ごと（板の字が替わるたび）に撮る（`shots`） */
  chapter8: { label: "第7話を終えて、第8話が開くのを待つところから、第8話の終わりまで", goal: "c8", daily: true, shots: true },
  /* (7) 第8話を終えて第9話を待つ人（VS-27）。(6) と同じ */
  chapter9: { label: "第8話を終えて、第9話が開くのを待つところから、第9話の終わりまで", goal: "c9", daily: true, shots: true },
};

/**
 * コンロの前の選び口で、料理を選び替えて火にかける（寄り道の始まり。あとの手は、いつもの字だけのプレイ）
 * @param {object} t 撮る回の持ち物
 * @param {string} dish 料理の id
 */
async function bakeFirst(t, dish) {
  const { page } = t;
  await page.evaluate((H) => window[H].near("kitchen"), HOOK);
  await page.click('.w4-bub[aria-label="料理する"]:visible >> nth=0', { timeout: 15_000, force: true });
  await page.click(`.w4-pick [data-pick="${dish}"]`, { timeout: 8000 });
  await sleep(500);
  await page.click(".w4-pick .w4-go", { timeout: 5000 });
  await sleep(1500);
}

/**
 * **画面の字だけで進む通しのプレイ**（`op` の `textPlay <運転>`）。
 * @param {object} t 撮る回
 * @param {keyof typeof TEXT_ROUTES} route 運転
 */
async function textPlay(t, route) {
  const { page, server } = t;
  const R = TEXT_ROUTES[route];
  if (!R) throw new Missing(`字のプレイの運転「${route}」が無い`);
  const t0 = Date.now();
  const sec = () => Math.round((Date.now() - t0) / 1000);
  const tp = { route, goalLabel: `${R.label}${SAVE_FROM ? "・控えの続きから" : ""}`, steps: [], stalls: [], cut: [], quests: [], acts: [], moments: [], reached: false, lastBand: null, exceptions: {} };
  t.notes.textplay = tp;
  const maxMs = TUTORIAL.maxSec * 1000;
  const want = R.want ? { ...R.want, bought: false, story: null, followed: false, taken: false, sent: false, city: null, entered: false, ate: false } : null;
  tp.want = want;
  /* 行き方の場所の名前（画面の一覧から読む） */
  let places = [];
  const tries = new Map();
  /** 押しても進まなかった物語の板の、帯の鍵と進み（`storygold` を使い切って閉じたもの） */
  const shut = new Set();
  const tryOnce = (k, n = 1) => {
    const c = tries.get(k) ?? 0;
    if (c >= n) return false;
    tries.set(k, c + 1);
    return true;
  };
  /* 字が当たるか: 字の並び・末尾の動詞か、押せるものに出る行き方の場所の名前が帯にも出るか（「乗り場から旅に出る」と「乗り場から、はじめての旅に出る」） */
  /* 場所の名前で当てるのは帯の字（する事）だけ。補足の「乗り場にいます」（話す相手の居場所）で、乗り場の「旅に出る」を押さない */
  let bandText = "";
  /** いまの補足（「（場所）でできます」の場所で当てる） */
  let doHere = "";
  const hit = (label, txt) => {
    if (textHits(label, txt)) return true;
    const p = placeIn(label, places);
    /* 補足が「（場所）でできます」と、する場所を名指すときも当てる（第5話「2つ目の街へ旅に出る」／「乗り場でできます」で、
       乗り場の「乗り場から旅に出る」を押せず止まった。字だけのプレイの長い回 2026-12-22）。「（場所）にいます」は居場所なので当てない */
    return !!p && (bandText.includes(p) || doHere.includes(`${p}でできます`));
  };
  const full = new Map(); /* 帯の字 → 押して読めた補足の全文 */
  /** 場面を順に撮る（番号は帯と板で通し）。同じ場面は1回だけ */
  let shots = 0;
  const snapped = new Set();
  const snapOnce = async (k) => {
    if (snapped.has(k) || shots >= 120) return;
    snapped.add(k);
    await shot(t, `t${String(++shots).padStart(3, "0")}`).catch(() => {});
  };
  /** 補足が「ここを押すと」と言ったので押した帯（その帯の字の鍵） */
  let pressFor = "";
  let blind = 0;
  let lastKey = "";
  /** 乗り場の板で旅に出たときに覚えていた帯の鍵（板を閉じて、帯を読み直す） */
  let departed = "";
  /** 最後に読んだ帯 */
  let mem = null;
  let lastTitle = null;
  let sig = "";
  let idleFrom = Date.now();
  let waitMs = 0;
  let lastTick = Date.now();
  let anchor = null;
  /** 塔の上・店の席の時計の控え（`seatClock`） */
  let seatAt = null;
  /* 回数の手順（第4話の料理 10 回）の数も入れる。入れないと、1回ごとに同じ帯に戻るたびに「1回だけ試す」を使い切り、
     3回目の料理で台所へ行けなくなった（字だけのプレイ 2026-12-21 #1934） */
  const progress = (me) => JSON.stringify([me?.story?.step?.step ?? null, me?.story?.step?.progress?.n ?? null, me?.story?.done ?? [], (me?.story?.open ?? []).map((x) => x.step), me?.intro?.done ?? null, me?.coins ?? null]);
  const did = (what) => {
    tp.acts.push(`${sec()}秒 ${what}`);
    if (tp.acts.length > 400) tp.acts.shift();
    dbg(`${sec()}秒 ${what}`);
    blind = 0;
    return true;
  };
  const clickBand = async () => {
    await page.click(".st4-band", { timeout: 3000 }).catch(() => {});
    await sleep(900);
  };
  const walkAuto = async () => {
    const w0 = (await look(page)).where;
    await page.click(SEL.auto, { timeout: 3000 }).catch(() => {});
    await settle(page, 45_000);
    const w1 = (await look(page)).where;
    if (w0 && w1 && Math.hypot(w1.x - w0.x, w1.y - w0.y) > 24) idleFrom = Date.now();
  };
  const goTo = async (name) => {
    await op(t, ["tile", "route"]).catch(() => {});
    await page.waitForSelector(".rt5-place", { state: "visible", timeout: 5000 }).catch(() => {});
    if (!places.length) places = await page.$$eval(".rt5-place b", (bs) => bs.map((b) => b.textContent.trim())).catch(() => []);
    const ok = await pressText(page, SEL.sheet, "place", name);
    await sleep(900);
    if (!ok) {
      await reset(t).catch(() => {});
      return false;
    }
    if ((await look(page)).auto) await walkAuto();
    return true;
  };
  /* 一覧を先に1回読む（画面の字。行き方の一覧の名前） */
  await endTalk(t);
  await op(t, ["tile", "route"]).catch(() => {});
  await page.waitForSelector(".rt5-place", { state: "visible", timeout: 6000 }).catch(() => {});
  places = await page.$$eval(".rt5-place b", (bs) => bs.map((b) => b.textContent.trim())).catch(() => []);
  await reset(t).catch(() => {});
  tp.places = places.length;
  if (R.bake) await bakeFirst(t, R.bake);
  await questCheck(t, "はじめ");

  const goalHit = (me) => {
    if (R.waitHint) return !!tp.waitSeen;
    if (R.past) {
      const now = stepNow(me);
      if (now === R.past) tp.pastSeen = true;
      return !!tp.pastSeen && !!now && now !== R.past;
    }
    if (R.goal) {
      if ((me?.story?.done ?? []).includes(R.goal)) return true;
      if (!t.long && floorPassed(R.floor, stepNow(me), me?.story?.done)) return (tp.floorHit = true);
      return false;
    }
    if (route === "recipe") return !!want.story && (me?.story?.done ?? []).includes(want.story);
    if (route === "dish") return want.ate;
    return want.taken;
  };

  while (Date.now() - t0 < maxMs) {
    const me = server.last();
    const tick = Date.now();
    const g = progress(me);
    if (g !== sig) {
      sig = g;
      idleFrom = tick;
      /* 待ちの合計は進みごとに数え直す（日をまたぐ長い回は、合計だと待ちの上限を超えて止まりに数える） */
      waitMs = 0;
    }
    /* 買った物語の id（判定に使う。押すものの選びには使わない） */
    if (want && want.bought && !want.story) want.story = (me?.story?.items ?? []).find((x) => x.startsWith(`${want.kind}:`) && !(tp.items0 ?? []).includes(x)) ?? null;
    if (goalHit(me)) {
      tp.reached = true;
      break;
    }
    const s = await textLook(page);
    const w = await look(page);
    /* 島の画面を離れていたら（島の外へ出るボタン・リンクで別の面へ出た）、島に戻る。遊ぶ人もブラウザで戻る */
    if (w.url && w.url !== "/index.html" && w.url !== "/") {
      await reset(t).catch(() => {});
      tp.exceptions.back = (tp.exceptions.back ?? 0) + 1;
      did(`島の画面に戻る（${w.url ?? "?"} にいた）`);
      continue;
    }
    const key = s.band ? `${s.band.title}|${s.band.text}` : "";
    if (key !== lastKey && s.band) {
      lastKey = key;
      tp.lastBand = s.band.text;
      /* 口の手順は判定の控えだけ（表で、どの手順の帯かを読み合わせる） */
      tp.steps.push({ sec: sec(), title: s.band.title, text: s.band.text, hint: s.band.hint, cut: s.band.cut || undefined, step: stepNow(me) });
      if (R.waitHint && R.waitHint.test(`${s.band.text} ${s.band.hint ?? ""}`)) tp.waitSeen = true;
      dbg(`${sec()}秒 帯「${s.band.title ?? ""}／${s.band.text}／${s.band.hint ?? ""}」（口の手順 ${stepNow(me)}）`);
      await snapOnce(`band|${tp.steps.length}`);
      if (s.band.title && lastTitle && s.band.title !== lastTitle && /^第\d+話/.test(s.band.title) && s.band.title.slice(0, 3) !== lastTitle.slice(0, 3)) await questCheck(t, s.band.title.split(" ")[0]);
      const ch = /^第\d+話/.exec(s.band.title ?? "")?.[0];
      if (t.long && ch && !lastTitle?.startsWith(ch)) writeFileSync(join(OUT, `save-${route}-${ch.replace(/\D/g, "")}.json`), JSON.stringify(server.save()));
      if (s.band.title) lastTitle = s.band.title;
    }
    /* 待ち: 画面が待っていると示しているあいだは止まりに数えず、時計を進める */
    const waiting = !!w.wait || !!s.story?.wait || s.band?.text?.includes("また実るのを待つ");
    if (waiting) {
      waitMs += tick - lastTick;
      idleFrom = tick;
    }
    lastTick = tick;
    if (idleFrom === tick) anchor = w.where ?? anchor;
    ({ anchor, idleFrom } = moveClock({ anchor, idleFrom }, w.where, tick));
    const why = blind >= TEXT_BLIND ? `画面の字から押すものを選べない（${blind}回続いた）` : stallOf({ idleMs: tick - idleFrom, waitMs, stallSec: TUTORIAL.stallSec * 3, waitMaxSec: TUTORIAL.waitMaxSec }) ? "物語が進まない" : null;
    if (why) {
      const file = `stall-${tp.stalls.length + 1}`;
      await shot(t, file).catch(() => {});
      tp.stalls.push({ sec: sec(), why, band: s.band?.text ?? null, hint: s.band?.hint ?? null, title: s.band?.title ?? null, act: s.act, sheet: s.sheet?.title ?? null, file: `${t.name}-${file}.png` });
      break;
    }

    if (R.shots && (s.gain || s.story || s.sheet)) {
      /* 会話の字は1字ずつ出るので、出そろってから撮る */
      await sleep(s.story ? 1800 : 600);
      if (s.story) s.story.body = (await textLook(page)).story?.body ?? s.story.body;
      await snapOnce(s.gain ? `gain|${progress(me)}` : s.story ? `story|${s.story.body}|${s.story.gold.join("/")}` : `sheet|${s.sheet.title}`);
    }
    /* ---- 1. 祝いの札 */
    if (s.gain) {
      await page.evaluate(() => document.querySelector(".u4-gain button.u4-btn")?.click()).catch(() => {});
      await sleep(700);
      /* 祝いの札にさえぎられたメニューの項目は、もう一度押せる（祝いが2枚続くと、「島民レベル」を開く2回を使い切って止まった。
         新規からの回 2026-12-22 run 51046520487） */
      for (const k of [...tries.keys()]) if (k.startsWith("tile|")) tries.delete(k);
      did("祝いの札を閉じる");
      continue;
    }
    /* ---- 2. 物語の板（会話・思い出・押す・一覧） */
    if (s.story) {
      /* 一歩ごとの思い出・思い出の場面は、初めて出たときに題を控えて1枚撮る（`MOMENT_SHOTS=0` で撮らない） */
      if (s.story.moment && !tp.moments.some((m) => m.title === s.story.title)) {
        tp.moments.push({ sec: sec(), key: s.story.moment, title: s.story.title, over: !!s.sheet });
        if (process.env.MOMENT_SHOTS !== "0") {
          await sleep(700);
          await shot(t, `moment-${String(tp.moments.length).padStart(2, "0")}`).catch(() => {});
        }
      }
      if (s.story.follow.length) {
        /* 追う物語の一覧（帯を押すと出る）。買った品の名前の行を選ぶ */
        const name = want?.name;
        const row = name ? s.story.follow.find((f) => f.text.includes(name)) : null;
        const onRow = s.story.follow.find((f) => f.on);
        if (pressFor && pressFor === lastKey && onRow) {
          /* 補足「ここを押すと…」で帯を押して一覧が出た: いま帯に出している行を押す（その手順が始まる） */
          pressFor = "";
          await pressText(page, SEL.story, "follow", onRow.text);
          await sleep(900);
          did(`一覧で、帯の行「${onRow.text.slice(0, 30)}」を押す`);
        } else if (row && !row.on) {
          await pressText(page, SEL.story, "follow", row.text);
          want.followed = true;
          await sleep(900);
          did(`一覧で「${row.text}」を選ぶ`);
        } else if (row?.on) {
          want.followed = true;
          await page.keyboard.press("Escape");
          await sleep(500);
          did("一覧を閉じる（選んである）");
        } else {
          /* 帯の補足が切れていたら、一覧の「いま帯に出している行」で全文を読む */
          const on = s.story.follow.find((f) => f.on);
          if (on && s.band === null && lastKey) full.set(lastKey, on.text);
          await page.keyboard.press("Escape");
          await sleep(500);
          if (name && want.bought && !want.story) blind += 1;
          else did("一覧を閉じる");
        }
        continue;
      }
      if (s.story.choices) {
        const bs = await page.$$(SEL.storyChoice);
        await bs[Math.floor((tick - idleFrom) / 4000) % Math.max(1, bs.length)]?.click().catch(() => {});
        await sleep(t.pace ?? 900);
        did("3択を選ぶ");
        continue;
      }
      /* 同じ板の同じ字の金のボタンを、口の進みが変わらないまま押し続けない（品がそろっていない「小麦を2つそろえる」は、押すと
         「市場か売店で買ってから」と断るだけで板が残る。遊ぶ人と同じく、3回で板を閉じて帯の字に戻る。字だけのプレイ 2026-12-21 #1934） */
      if (s.story.gold.length && tryOnce(`storygold|${s.story.body}|${s.story.gold[0]}|${g}`, 3)) {
        await page.click(SEL.storyGo, { timeout: 3000 }).catch(() => {});
        await sleep(t.pace ?? 800);
        did(`物語の板「${s.story.gold[0]}」`);
        continue;
      }
      if (s.story.gold.length && !s.story.wait) {
        /* 押しても進まなかった板。決めるボタンがこの板を開き直すだけなら、同じ進みのあいだは押さない（下の `shut`） */
        shut.add(`${lastKey}|${g}`);
        await page.keyboard.press("Escape");
        await sleep(500);
        did(`物語の板「${s.story.gold[0]}」が進まないので閉じる`);
        continue;
      }
      if (s.story.wait) {
        /* 画面に出ている残り（「あと7時間14分」）だけ時計を進める。一晩の待ちを20秒ずつでは待ち切れない */
        await advance(t, leftMs(s.story.left) || 20_000);
        await sleep(t.clock ? 400 : 1000);
        continue;
      }
      /* 金のボタンが送っているあいだ（押せない）は、閉じずに待つ。遊ぶ人も、返事が来るまで待つ。前は閉じてしまい、
         続けて出た「レシピを受け取る」の板を閉じた（字だけの通しのプレイ 2026-12-21） */
      if (s.story.busy) {
        blind += 1;
        await sleep(600);
        continue;
      }
      await page.keyboard.press("Escape");
      await sleep(500);
      did("物語の板を閉じる");
      continue;
    }
    if (s.folk) {
      await page.keyboard.press("Escape");
      await sleep(400);
      continue;
    }
    /* 板を開いているあいだ帯は隠れる。遊ぶ人と同じく、最後に読んだ帯の字を覚えておいて使う */
    if (s.band) mem = { key, band: s.band };
    const band = s.band;
    const rb = s.band ?? mem?.band ?? null;
    const rk = s.band ? key : (mem?.key ?? "");
    const hint0 = rb ? (full.get(rk) ?? (rb.cut ? null : rb.hint)) : null;
    const text = rb ? `${notNear(rb.text)} ${hint0 ?? ""}` : "";
    bandText = notNear(rb?.text);
    doHere = hint0 ?? "";
    /* 中庭のコンロ（板は無い）: 火を見る・受け取る・片づけるは押す。火にかけるのは、帯が料理を求めているときだけ */
    if (!s.sheet && !s.story && !s.folk && w.stoves?.length) {
      const rows = await dishRows(page);
      const ask = /コンロ|料理|作る|焼|煮|ふるまう/.test(text);
      if (stoveWaits(s.band, w.stoves, rows.length > 0, ask)) {
        await sleep(500);
        continue;
      }
      const off = wrongDish(levelWaits(bandText) ? doHere : bandText, rows);
      if (off) {
        await shot(t, "stall-1").catch(() => {});
        tp.stalls.push({ sec: sec(), why: off, band: rb?.text ?? null, hint: rb?.hint ?? null, title: rb?.title ?? null, act: s.act, sheet: null, file: `${t.name}-stall-1.png` });
        break;
      }
      const lab = await cookMove(t, w.stoves, ask);
      if (lab) {
        did(`コンロ「${lab}」`);
        continue;
      }
    }
    /* ---- 3. 施設の板 */
    /* 島民レベルを待つあいだに、デイリー依頼のために開いた板（例外） */
    if (s.sheet && (t.long || R.daily) && t.dailyNow && levelWaits(bandText)) {
      const what = await dailyBoard(t, w);
      idleFrom = Date.now();
      if (what) did(`デイリーの板「${w.sheet}」: ${what}`);
      continue;
    }
    /* 料理通りの店の席・塔の上（島の中。板は開かない） */
    const seat = s.sheet ? null : await seatStep(t);
    if (seat) {
      if (want?.kind === "dish" && seat.p.phase) want.entered = true;
      if (want?.kind === "dish" && seat.kind === "leave" && !want.ate) {
        want.ate = true;
        did(`料理通りで「${want.name}」を食べ終える`);
      }
      if (seat.kind === "rest") tp.exceptions.rest = (tp.exceptions.rest ?? 0) + 1;
      seatAt = seatClock(seatAt, seat, g);
      if (seatAt.fresh) idleFrom = Date.now();
      did(seat.kind === "rest" ? "スタミナが足りないので休む場所で休む（例外）" : `${seat.p.place === "tower" ? "塔の上" : "料理通りの席"}: ${seat.kind}`);
      continue;
    }
    if (s.sheet) {
      const sh = s.sheet;
      const sk = `${rk}|${sh.title}|${g}`;
      /* 旅に出たら板を閉じて、帯を読み直す（遊ぶ人も、出発したら島に戻る）。板を開いているあいだ帯は隠れ、覚えた「旅に出る」の
         ままなので、次の手順（デイリーを開く）に替わっても受け取りと出発を繰り返して止まった（字だけの長い回 2026-12-22） */
      if (sh.title === "乗り場" && departed && departed === rk) {
        departed = "";
        await op(t, ["close"]).catch(() => {});
        await sleep(600);
        did("旅に出たので、乗り場の板を閉じる");
        continue;
      }
      const ps = await lookPlace(page);
      const pm = placeMove(ps);
      if (pm) {
        if (pm.kind === "rest") {
          tp.exceptions.rest = (tp.exceptions.rest ?? 0) + 1;
          await restNearby(t, ps.place);
          did("スタミナが足りないので休む場所で休む（例外）");
          continue;
        }
        if (pm.kind === "close") await op(t, ["close"]).catch(() => {});
        else await pressPlace(page, pm);
        await sleep(pm.kind === "toggle" || pm.kind === "wait" ? 300 : 900);
        did(`塔の画面: ${pm.kind}`);
        continue;
      }
      /* 行き方の一覧が開いている（ここで開いたものではない）: 閉じる */
      if (sh.places.length) {
        await reset(t).catch(() => {});
        continue;
      }
      /* 売店: 補足の「（…売店で買う…）」の品を、足りない数だけ買う */
      const lack = needsOf(hint0).filter((x) => x.have < x.n && x.at.includes("売店"));
      /* 買ったあとも板を閉じるまで帯は覚えた字（0/2）のままなので、同じ帯の字では1回だけ買う */
      if (sh.title === "売店" && lack.length && !tp.boughtAt?.has(`store|${rk}`) && tryOnce(`buy|${sk}`, 2)) {
        const tab = sh.tabs.find((x) => x.text.includes("買う"));
        if (tab && !tab.on) await pressText(page, SEL.sheet, "tab", tab.text);
        await sleep(500);
        try {
          for (const x of lack) await buyFood(t, x.name, x.n - x.have);
          (tp.boughtAt ??= new Set()).add(`store|${rk}`);
          did(`売店で ${lack.map((x) => `${x.name}×${x.n - x.have}`).join("・")} を買う`);
        } catch (e) {
          dbg("買えない", String(e.message).slice(0, 80));
        }
        continue;
      }
      /* レシピ屋で、決めた品を買う（買った品の物語を追う運転）。第4話の「レシピを1つ買う」は、並んでいる最初の品 */
      if (sh.title === "レシピ屋") {
        const shelfWord = want?.kind === "trip" ? "行き先" : want?.kind === "dish" ? "料理" : "レシピ";
        const cells = sh.cells.filter((c) => !c.off && (c.shelf ?? "").includes(shelfWord));
        const mine = shopPick(want, cells, text);
        /* 「レシピを1つ買う」は1つだけ。板を開いているあいだ帯は隠れて、覚えた帯の字（買う前の字）のままなので、
           買ったあとも字に当たり続けて棚を全部買っていた（字だけのプレイ 2026-12-21） */
        const tutorialBuy = !mine && !tp.boughtAt?.has(rk) && /レシピ屋でレシピを/.test(text) ? sh.cells.find((c) => !c.off && (c.shelf ?? "").includes("レシピ")) : null;
        const pick = mine ?? tutorialBuy;
        if (pick && tryOnce(`shop|${pick.label}|${g}`, 2)) {
          if (!pick.on) await pressText(page, SEL.sheet, "cell", pick.label);
          await sleep(600);
          const buy = await page.$(`:is(${SEL.sheet}) .pl4-pick .u4-btn:not(:disabled)`);
          if (buy) {
            if (mine && want) {
              tp.items0 = [...(server.last()?.story?.items ?? [])];
              want.name = want.name ?? pick.label.split(" ")[0];
              want.label = pick.label;
            }
            await buy.click();
            await sleep(1200);
            if (mine && want) want.bought = true;
            (tp.boughtAt ??= new Set()).add(rk);
            did(`レシピ屋で「${pick.label}」を買う`);
            continue;
          }
        }
      }
      /* 乗り場: 行き先を受け取ったあと、その街へ旅に出る・荷物が届いたら受け取る */
      /* 島の「荷物を受け取る」で入ると、そのまま荷物が開く（中でもう一度は押さない） */
      if (want?.kind === "trip" && want.sent && !want.taken && sh.buttons.some((b) => b.text.includes("持ち物に入れた"))) {
        want.taken = true;
        did("乗り場で旅の荷物を受け取る");
      }
      if (sh.title === "乗り場" && want?.kind === "trip" && want.story && (server.last()?.story?.done ?? []).includes(want.story)) {
        const take = sh.buttons.find((b) => !b.off && b.text.includes("受け取る"));
        if (take && want.sent) {
          await pressText(page, SEL.sheet, "button", take.text);
          await sleep(1500);
          want.taken = true;
          did("乗り場で旅の荷物を受け取る");
          continue;
        }
        if (!want.sent) {
          const city = sh.cells.find((c) => !c.off && c.label.includes(want.name));
          if (city && !city.on) {
            await pressText(page, SEL.sheet, "cell", city.label);
            await sleep(600);
            did(`乗り場で「${city.label}」を選ぶ`);
            continue;
          }
          /* 「出す」では当てない: 乗り場の「レシピ屋への道を出す」を出発と取り違え、旅に出ないまま待ち続けた（2026-12-24） */
          const go = sh.buttons.find((b) => !b.off && /出発/.test(b.text));
          /* 乗り物の並び（行き先の並びの外）で、まだ何も選んでいなければ、乗れる最初の1つを選ぶ */
          if (city?.on && !go) {
            const groups = new Map();
            for (const c of sh.cells) if (c.shelf !== city.shelf) groups.set(c.shelf, [...(groups.get(c.shelf) ?? []), c]);
            const ride = [...groups.values()].find((g) => !g.some((c) => c.on))?.find((c) => !c.off);
            if (ride && tryOnce(`ride|${ride.label}|${g}`, 2)) {
              await pressText(page, SEL.sheet, "cell", ride.label);
              await sleep(600);
              did(`乗り場で乗り物「${ride.label}」を選ぶ`);
              continue;
            }
          }
          if (city && go) {
            await pressText(page, SEL.sheet, "button", go.text);
            await sleep(1500);
            want.sent = true;
            did(`乗り場で「${want.name}」へ旅に出る`);
            continue;
          }
        }
        if (w.wait) {
          await advance(t, waitStep(w.wait));
          await sleep(t.clock ? 400 : 1000);
          continue;
        }
      }
      /* 島民レベルの選ぶ段: 帯に名前が出ている趣味を選ぶ */
      /* 1つ選んだら選び直さない（帯が2つの名前を出すと、2つ目へ選び直していた。遊ぶ人と同じく、先に読んだ方を選ぶ）。
         運転が決めた趣味（遊ぶ人が選ぶ。美食家か名所写真家）があれば、それを選ぶ */
      const none = !sh.picks.some((p) => p.on);
      const mine = R.hobby && none && /選/.test(text) ? sh.picks.find((p) => p.text.includes(R.hobby)) : null;
      const pk = none ? mine ?? sh.picks.find((p) => hit(p.text, text)) ?? (sh.picks.length && /選/.test(text) ? sh.picks[0] : null) : null;
      if (pk && tryOnce(`pick|${sk}`, 2)) {
        await pressText(page, SEL.sheet, "pick", pk.text);
        await sleep(800);
        did(`選ぶ段で「${pk.text}」`);
        continue;
      }
      /* 帯の1行にそのまま入っている名前のボタン（「迎えた子をなでる」の「なでる」）は、タブより先に押す。字の当たりは漢字・カタカナの
         重なりで見るので、ひらがなだけの「なでる」に当たらず、「迎える」のタブへ移っていた（控えからの回 2026-12-22 run 51046520487） */
      const same = sh.buttons.find((b) => !b.off && sh.title !== "売店" && sameWord(b.text, bandText));
      if (same && tryOnce(`same|${sk}|${same.text}`, 2)) {
        await pressText(page, SEL.sheet, "button", same.text);
        await sleep(1000);
        did(`板のボタン「${same.text}」`);
        continue;
      }
      /* タブ: 帯・補足の字に当たるタブ */
      const tab = sh.tabs.find((x) => !x.on && hit(x.text, text));
      if (tab && tryOnce(`tab|${sk}|${tab.text}`)) {
        await pressText(page, SEL.sheet, "tab", tab.text);
        await sleep(800);
        did(`タブ「${tab.text}」`);
        continue;
      }
      /* 選ぶ段で選んだ品の名前が入ったボタン（「美食家を始める」）を先に押す */
      const picked = sh.picks.find((p) => p.on);
      const startBtn = picked ? sh.buttons.find((b) => !b.off && b.text && b.text !== picked.text && b.text.includes(picked.text)) : null;
      if (startBtn && tryOnce(`start|${sk}|${startBtn.text}`, 2)) {
        await pressText(page, SEL.sheet, "button", startBtn.text);
        await sleep(1000);
        did(`板のボタン「${startBtn.text}」`);
        continue;
      }
      /* ボタン: 帯・補足の字に当たるボタン（閉じる・戻る・板の中のページ送りは除く。「前のレベル」は補足の「島民レベル」の字に当たるが、
         選ぶ段から離れるだけ。字だけのプレイ 2026-12-21 #1934） */
      /* 売店の「買う」は上の、補足の品の数だけ買う手でだけ押す。ここで字に当てると、買うたびにコインが変わって鍵が替わり、
         持っているコインが尽きるまで同じ品を買い続けた（字だけの通しのプレイ 2026-12-21） */
      const btn = sh.buttons.find((b) => !b.off && b.text && !/とじる|閉じる|戻る|もどる|物語を見る|^前の|^次の/.test(b.text) && !(sh.title === "売店" && /買う/.test(b.text)) && hit(b.text, text));
      if (btn && tryOnce(`btn|${sk}|${btn.text}`, 2)) {
        await pressText(page, SEL.sheet, "button", btn.text);
        await sleep(1000);
        did(`板のボタン「${btn.text}」`);
        continue;
      }
      /* 品を選んで決める手順（食べる・身に付ける・入れる・選ぶ）: 選んでいなければ最初の品を選ぶ */
      if (/食べ|持|連れ|入れ|選|着せ替え|売/.test(text) && sh.cells.length && !sh.cells.some((c) => c.on) && tryOnce(`cell|${sk}`, 2)) {
        const c = sh.cells.find((x) => !x.off);
        if (c) {
          await pressText(page, SEL.sheet, "cell", c.label);
          await sleep(800);
          did(`品「${c.label}」を選ぶ`);
          continue;
        }
      }
      /* 連れて歩く子を選ぶ（はじめは「ひとりで歩く」が選んである） */
      if (sh.title === "着せ替え" && /連れて歩く/.test(bandText)) {
        const kid = sh.cells.some((c) => c.on && /ひとりで歩く/.test(c.label)) ? sh.cells.find((c) => !c.on && !c.off) : null;
        if (kid && tryOnce(`kid|${sk}`, 2)) {
          await pressText(page, SEL.sheet, "cell", kid.label);
          await sleep(1200);
          did(`連れて歩く子「${kid.label}」を選ぶ`);
          continue;
        }
      }
      /* 届いた・できあがったものの「受け取る」は、いつ押しても先へ進む */
      /* 「コインを受け取った」（編集所の仕上がりの札）も同じ（押さないと札が残って止まった。字だけのプレイ 2026-12-21 #1934） */
      /* 「持ち物に入れた」（届いた旅の荷物の札）も同じ。デイリー依頼で旅を受け取ったあと、帯が乗り場を言わないと押さず、札が残って
         止まった（字だけの長い回 2026-12-22 run 50991862176） */
      const take = sh.buttons.find((b) => !b.off && /受け取(る|った)|持ち物に入れた/.test(b.text));
      if (take && tryOnce(`take|${sk}|${take.text}`, 2)) {
        await pressText(page, SEL.sheet, "button", take.text);
        await sleep(1200);
        did(`板の「${take.text}」`);
        continue;
      }
      /* 一番のボタンが押せず「〜を選んでね」と出ている: 選んでいない並び（行き先・乗り物…）の最初の品を選ぶ */
      if (sh.buttons.some((b) => b.off && /選ん/.test(b.text)) && hit(sh.title, text)) {
        const groups = new Map();
        for (const c of sh.cells) groups.set(c.shelf, [...(groups.get(c.shelf) ?? []), c]);
        const c = [...groups.values()].find((gr) => !gr.some((x) => x.on))?.find((x) => !x.off && !/準備中|まだ/.test(x.label));
        if (c && tryOnce(`choose|${sk}|${c.label}`, 2)) {
          await pressText(page, SEL.sheet, "cell", c.label);
          await sleep(700);
          did(`「選んでね」の板で「${c.label}」を選ぶ`);
          continue;
        }
      }
      /* 金のボタン（板の一番の操作）を2回まで */
      const golds = sh.buttons.filter((b) => !b.off && b.gold && b.text && !/とじる|閉じる|戻る|もどる|物語を見る|が足りません/.test(b.text));
      const gold = golds.find((b) => !b.sub) ?? golds[0];
      if (gold && hit(sh.title, text) && tryOnce(`gold|${sk}`, 2)) {
        await pressText(page, SEL.sheet, "button", gold.text);
        await sleep(1000);
        did(`板の「${gold.text}」`);
        if (/出発/.test(gold.text)) departed = rk;
        continue;
      }
      if (w.wait) {
        await advance(t, waitStep(w.wait));
        await sleep(t.clock ? 400 : 1000);
        continue;
      }
      /* 帯の求めることが、この板では済まない: 閉じる */
      dbg(`${sec()}秒 板「${sh.title}」で押すものが無いので閉じる（ボタン ${sh.buttons.map((b) => `${b.text}${b.off ? "×" : ""}`).join("／").slice(0, 120)}）`);
      await op(t, ["close"]).catch(() => {});
      blind += 1;
      continue;
    }
    if (s.menu) {
      await page.evaluate((H) => window[H].menu(false), HOOK).catch(() => {});
      await sleep(400);
      continue;
    }
    /* ---- 4. 島の上 */
    /* 旅の荷物・料理・編集を待つあいだ（帯は「待つあいだ、島で拾う」）: 1回は帯のとおり拾い、そのあとは残りの時間だけ時計を進める */
    if (/^待つあいだ/.test(bandText) && !tryOnce(`waitpick|${rk}`, 6)) {
      await advance(t, leftMs(text) || 20_000);
      did("待つあいだに拾ったので、残りの時間を待つ");
      await sleep(t.clock ? 400 : 1000);
      continue;
    }
    /* 「〈通り〉の店で、1皿食べる」: 帯の言う通りを歩いて、店が開くのを見つける（店は時刻で現れる。決定の記録 0150） */
    /* 帯が見えているときだけ。食べ終えた直後は帯が隠れるので、前に読んだ帯の字で動くと、もう食べたのに次の店を探しに行く
       （字だけのプレイ 2026-12-26。5分探して、店に入ったとたんに止まりと数えた） */
    if (band && /店で、1皿食べる/.test(bandText) && !dailyFits("dine", s.act) && !s.story && tryOnce(`eatery|${rk}`, 2)) {
      const e = t.G.district.EATS4.find((x) => bandText.includes(x.name));
      const found = await findEatery(t, e?.street ?? null);
      if (found) await page.click(SEL.act).catch(() => {});
      did(`${e?.name ?? "料理通り"}を歩いて、店を探す${found ? "（入る）" : "（見つからない）"}`);
      /* 店が開くのを待って歩くあいだは、止まりに数えない（探すのは1つの帯に2回まで） */
      idleFrom = Date.now();
      await sleep(1500);
      continue;
    }
    /* 運転の目的（決めた品を買う・旅に出る）: 帯の外の遊び。行き方で施設へ歩く */
    if (want && !want.bought && (route === "trip" ? /^第[3-9]話/.test(band?.title ?? "") : route === "dish" ? true : /レシピ屋でレシピを/.test(text))) {
      /* 歩いて着いたあとに戸口の決めるボタン（「レシピ屋に入る」）が出た: 押して入る（着く前に押した1回で入れなかったとき） */
      if (s.act && !s.actOff && /レシピ屋/.test(s.act) && tryOnce(`wantact|${g}|${Math.floor(sec() / 20)}`, 1)) {
        await page.click(SEL.act).catch(() => {});
        await sleep(1500);
        did(`戸口の「${s.act}」`);
        continue;
      }
      if (tryOnce(`wantshop|${g}`, 2) && (await goTo("レシピ屋"))) {
        const s1 = await look(page);
        if (s1.act && s1.act.includes("レシピ屋")) await page.click(SEL.act).catch(() => {});
        await sleep(1500);
        did("レシピ屋へ行く（買いに行く）");
        continue;
      }
    }
    if (want?.kind === "trip" && want.story && (me?.story?.done ?? []).includes(want.story) && !want.taken) {
      if (tryOnce(`station|${want.sent}|${g}|${Math.floor(sec() / 60)}`, 1) && (await goTo("乗り場"))) {
        const s1 = await look(page);
        if (s1.act && s1.act.includes("乗り場")) await page.click(SEL.act).catch(() => {});
        await sleep(1500);
        did("乗り場へ行く（旅に出る・受け取る）");
        continue;
      }
      if (want.sent) {
        await advance(t, 30_000);
        await sleep(t.clock ? 400 : 1000);
        idleFrom = Date.now();
        continue;
      }
    }
    /* 料理を受け取ったあと: 帯の最後の字（「料理を料理通りのお店に出す」）の料理を食べに、料理通りへ。着いたら店に入る */
    if (want?.kind === "dish" && want.story && (me?.story?.done ?? []).includes(want.story) && !want.ate) {
      if (dailyFits("dine", s.act) && !s.actOff && tryOnce(`dineract|${g}|${Math.floor(sec() / 20)}`, 1)) {
        await page.click(SEL.act).catch(() => {});
        await sleep(1500);
        did(`料理通りの「${s.act}」`);
        continue;
      }
      if (tryOnce(`diner|${want.entered}|${g}|${Math.floor(sec() / 60)}`, 1) && (await goTo("料理通り"))) {
        if (await findEatery(t)) await page.click(SEL.act).catch(() => {});
        idleFrom = Date.now();
        await sleep(1500);
        did("料理通りへ行き、開いている店を探して入る（受け取った料理を食べる）");
        continue;
      }
    }
    if (!band) {
      if (s.act && !s.actOff && want?.bought && tryOnce(`noband|${g}`, 2)) {
        await page.click(SEL.act).catch(() => {});
        did(`帯の無いときの決めるボタン「${s.act}」`);
        continue;
      }
      if (!bandCovered(s)) blind += 1;
      await sleep(700);
      continue;
    }
    /* 買った品の物語へ、帯を切り替える（帯に「ほか n つ ›」が出ていれば押して一覧から選ぶ） */
    if (want?.bought && want.name && !(band.title ?? "").includes(want.name) && !((want.kind === "trip" || want.kind === "dish") && want.story && (me?.story?.done ?? []).includes(want.story))) {
      if (band.more && tryOnce(`switch|${key}`, 3)) {
        await clickBand();
        did("帯を押して、追う物語の一覧を開く");
        continue;
      }
    }
    /* 補足が切れている: 帯を押して全文を読む（押して読めなければ、読めないまま記録する） */
    if (band.cut && !full.has(key)) {
      /* 箱が混んでいると帯の1押しが 3 秒で届かないことがある。3回押しても読めなければ、読めないと記録する */
      if (tryOnce(`cut|${key}`, 3)) {
        await clickBand();
        const s1 = await textLook(page);
        if (s1.band && !s1.band.cut) full.set(key, s1.band.hint);
        else if (s1.story?.follow?.length) {
          const on = s1.story.follow.find((f) => f.on);
          if (on && on.text.includes(band.hint?.replace(/…$/, "").slice(0, 6) ?? "")) full.set(key, on.text);
          await page.keyboard.press("Escape");
          await sleep(400);
        }
        if (!full.has(key) && !tryOnce(`cutleft|${key}`, 2)) tp.cut.push(band.hint ?? "");
        did("帯を押して補足の全文を読む");
        continue;
      }
    }
    /* 島民レベルを待つ（帯が「島民レベル n で、…」。`levelWaits`）: 長い回はデイリー依頼（例外）。PR の回は、最低の手順を過ぎていれば終える */
    if (levelWaits(band.text)) {
      /* 待つあいだに何をすればよいかが、画面の字で分かるか（VS-3・VU-43）。補足のとおり帯を押すと、デイリー依頼の画面が開く */
      if (R.daily && tryOnce("waitpress")) {
        await clickBand();
        const s1 = await textLook(page);
        const asks = waitAsks(hint0 ?? band.hint, await page.$$eval(".dl5-card:not(.is-done) .dl5-what", (l) => l.map((x) => { const c = x.cloneNode(true); c.querySelectorAll(".dl5-lack, button").forEach((y) => y.remove()); return c.textContent ?? ""; })).catch(() => []));
        if (R.shots) await snapOnce(`sheet|${s1.sheet?.title}`);
        if (!asks || s1.sheet?.title !== "デイリー依頼") {
          tp.stalls.push({ sec: sec(), why: "待ちの帯から、続きの開きかた（デイリー依頼）へ行けない", band: band.text, hint: band.hint ?? null, title: band.title ?? null, act: s.act, sheet: s1.sheet?.title ?? null, file: "" });
          break;
        }
        await op(t, ["close"]).catch(() => {});
        did("待ちの帯を押して、デイリー依頼の画面を開く");
        continue;
      }
      if (t.long || R.daily) {
        tp.exceptions.daily = (tp.exceptions.daily ?? 0) + 1;
        const what = await dailyRound(t, sec());
        idleFrom = Date.now();
        anchor = null;
        waitMs = 0;
        did(`島民レベルを待つあいだ、${what}（例外）`);
        continue;
      }
      if (R.goal && tp.floorHit) {
        tp.reached = true;
        break;
      }
    }
    /* 補足が「ここを押すと…できます」: 帯を押す（一覧が出たら、上で帯の行を押す） */
    if (/ここを押すと/.test(hint0 ?? "") && tryOnce(`press|${key}|${g}`, 3)) {
      pressFor = key;
      await clickBand();
      did("補足のとおり帯を押す");
      continue;
    }
    /* 補足がメニューのタイルを名指し */
    const tileName = menuNamed(hint0) ?? menuNamed(band.text);
    if (tileName && tryOnce(`tile|${key}|${g}`, 2)) {
      await op(t, ["menu"]).catch(() => {});
      const s1 = await textLook(page);
      const tile = (s1.menu ?? []).find((x) => x.text?.includes(tileName));
      if (tile) {
        await op(t, ["tile", tile.id]).catch(() => {});
        await sleep(1200);
        did(`メニューの「${tileName}」`);
      } else {
        await page.evaluate((H) => window[H].menu(false), HOOK).catch(() => {});
        blind += 1;
      }
      continue;
    }
    /* 話す手順（「（名前）と話す」）は、その人の名前の入った決めるボタンだけを押す。補足の「宿の台所にいます」は歩く先で、
       そこにある建物のボタン（「宿の台所で料理する」）を押す字ではない */
    const talkTo = /^(.+)と話す$/.exec(band.text ?? "")?.[1] ?? null;
    /* 押す手順（補足「…で「お皿を洗う」を6回押す」）は、その字の入った決めるボタンだけを押す。台所の前の「宿の台所で料理する」は
       「台所」の字に当たるが、押す字ではない（字だけのプレイ 2026-12-21。押すと台所の板に入って出る、を繰り返した） */
    const pressLabel = /「([^」]+)」を(?:\d+回)?押す/.exec(hint0 ?? "")?.[1] ?? null;
    const actOk = (!talkTo || !s.act || s.act.includes(talkTo)) && (!pressLabel || !s.act || s.act.includes(pressLabel));
    /* 決めるボタン: 帯・補足の字に当たるか、補足が「下のボタン」を指す */
    /* 押しても進まなかった物語の板（品がそろっていない「小麦を2つそろえる」）を開き直すだけの決めるボタンは、同じ進みのあいだ押さない */
    const reopen = s.act === band.text && shut.has(`${key}|${g}`);
    /* 島の外の面へ出るボタン（「作った料理へ」「配信へ」「歩いた国へ」）は、字が少し当たっただけでは押さない。帯の
       「宿のみんなに、料理をふるまう」の「料理」で「作った料理へ」を押し、スタンプ帳の面へ出て止まった（字だけのプレイ 2026-12-21 #1934） */
    const exit = /へ$/.test(s.act ?? "") && s.act !== band.text;
    /* 帯が名指す場所と別の場所のボタン（帯「料理通りの店へ行く」のときの「宿の台所で料理する」）は、「料理」の字が当たっても押さない
       （字だけのプレイ 2026-12-21 #1934。台所の板に入って出る、を繰り返した） */
    const bandPlace = placeIn(band.text, places);
    const actPlace = placeIn(s.act, places);
    const elsewhere = !!bandPlace && !!actPlace && !bandPlace.includes(actPlace) && !actPlace.includes(bandPlace) && s.act !== band.text;
    if (actOk && !reopen && !exit && !elsewhere && s.act && !s.actOff && (s.act === band.text || hit(s.act, text) || text.includes(`「${s.act}」`) || (/下のボタン/.test(hint0 ?? "") && tryOnce(`anywhere|${key}|${s.act}|${g}`, 3)))) {
      await page.click(SEL.act, { timeout: 3000 }).catch(() => {});
      await sleep(t.pace ?? 1000);
      did(`決めるボタン「${s.act}」`);
      continue;
    }
    /* 字に出る場所へ、行き方で歩く */
    const place = placeIn(text, places);
    if (place && tryOnce(`go|${key}|${place}|${g}`, 2)) {
      if (await goTo(place)) {
        did(`行き方で「${place}」へ歩く`);
        continue;
      }
    }
    /* 採集・印のところ: 「自動で歩く」で印へ（無ければ帯を押して印を引き直す） */
    if (/印|拾う|揺す|掘る|採集/.test(text)) {
      if (s.auto) {
        await walkAuto();
        did("印へ「自動で歩く」");
        continue;
      }
      if (tryOnce(`mark|${key}|${g}`, 2)) {
        await clickBand();
        did("帯を押して印を引き直す");
        continue;
      }
    }
    /* 話す相手のいる所（「◯◯にいます」が行き方の一覧に無い所。例: 宿）: 帯を押して道を引き、「自動で歩く」 */
    if (/にいます|へ行く|に入る|に寄る/.test(text)) {
      if (s.auto && tryOnce(`walk|${key}|${g}`, 6)) {
        await walkAuto();
        did("帯の行き先へ「自動で歩く」");
        continue;
      }
      if (tryOnce(`aim|${key}|${g}`, 2)) {
        await clickBand();
        did("帯を押して行き先を引き直す");
        continue;
      }
    }
    if (w.wait) {
      await advance(t, waitStep(w.wait));
      await sleep(t.clock ? 400 : 1000);
      continue;
    }
    /* 字に当たるものが無く、画面に「自動で歩く」が出ている: 遊ぶ人と同じく、それで印のところへ寄る */
    if (s.auto && tryOnce(`autoAny|${key}|${g}`, 4)) {
      await walkAuto();
      did("字に当たるボタンが無いので「自動で歩く」");
      continue;
    }
    /* 「自動で歩く」で歩いている途中（主人公が動いている）は、押すものが無くても選べないに数えない。遠い採集の場所から台所までは
       30回（約20秒）を超えて歩く（字だけのプレイ 2026-12-21 #1934）。動かないまま続けば、止まりの時計（`stallOf`）が止まりにする */
    if (tick - idleFrom < 3000) {
      await sleep(700);
      continue;
    }
    blind += 1;
    await sleep(700);
  }
  if (R.shots && tp.reached) {
    /* 話を終えた報酬の知らせと、そのあとの帯 */
    for (let i = 0; i < 4; i++) {
      await sleep(900);
      await snapOnce(`end|${i}`);
    }
  }
  if (!tp.reached && !tp.stalls.length) {
    await shot(t, "end").catch(() => {});
  }
  await questCheck(t, "おわり");
  tp.sec = sec();
  tp.end = stepNow(server.last());
  tp.acts = tp.acts.slice(-60);
  const why = judgeText(tp);
  if (why.length) t.reason = why[0];
}

/* ------------------------------------------------------------------ 表と一覧 */

/**
 * 表の列（端末×状態）。名指しを求める状態（`named`）は、その状態で回した行があるときだけ列にする
 * （受入の場面だけを回したときに、回していない状態の空の列を並べない）
 * @param {object[]} rows 行
 * @return {object[]} 列
 */
const COMBOS = (rows) =>
  ONLY_DEVICES.flatMap((d) =>
    ONLY_STATES.filter((s) => !s.named || rows.some((r) => r.device === d.id && r.state === s.id)).map((s) => ({ d, s, key: `${d.id}-${s.id}`, label: `${d.label}・${s.label}` })),
  );

/** 1つの升の字（表） */
function cell(r) {
  if (!r) return "−";
  const js = r.jsErrors ? `（JS ${r.jsErrors}）` : "";
  if (r.ok) return `○${js}`;
  if (r.missing) return `無い${js}`;
  return `×${js}`;
}

/** 物語の手順の名前（表に出す短い字） */
/** 物語の台本（`story/script.ts`）。手順の id を、画面の帯と同じ言葉にする */
let SCRIPT = null;
/** 章の手順の並び（`story/aim.ts` の `CHAPTER_STEPS`） */
let ORDER = {};

/** 手順の id を、帯の言葉と話数にする（例: `talk:bird.c1` → 第1話「案内鳥と話す」） */
function stepLabel(step) {
  if (!step) return "（終わり）";
  const sc = SCRIPT?.STEPS?.[step];
  const no = /[.:]c(\d)/.exec(step)?.[1];
  let a = null;
  if (sc?.kind === "talk") a = `${SCRIPT.NPCS?.[sc.who]?.name ?? sc.who}と話す`;
  else if (sc?.kind === "memory") a = "思い出を見る";
  else if (sc?.act) a = typeof sc.act === "string" ? sc.act : SCRIPT.guideAct(sc);
  else if (step === "choose") a = "つぎの趣味を選ぶ";
  if (!a) return step;
  return `${no ? `第${no}話` : ""}「${a}」`;
}

/** 全部の表（Actions の要約）。自己テストが、場面を絞った行でも落ちないことを見る */
/**
 * 字だけのプレイの表（帯の題・字・補足の並び、止まり、島クエストの板）。視聴者さんの名前は出ない（帯と板の字だけ）
 * @param {object[]} rows 行
 * @return {string[]} 行
 */
function textSummary(rows) {
  const L = [];
  const esc = (x) => String(x ?? "").replace(/\|/g, "／");
  for (const r of rows.filter((x) => x.notes?.textplay)) {
    const n = r.notes.textplay;
    const why = judgeText(n);
    L.push("");
    L.push(`## 字だけのプレイ（${n.goalLabel}）: ${why.length ? "**不合格**" : "合格"}（${n.sec ?? "?"}秒）`);
    for (const w of why) L.push(`- ${w}`);
    for (const s of n.stalls ?? []) L.push(`- 止まりの静止画: \`${s.file}\``);
    if (n.exceptions && Object.keys(n.exceptions).length) L.push(`- 字の外の手（例外）: ${Object.entries(n.exceptions).map(([k, v]) => `${k === "daily" ? "島民レベル待ちのデイリー" : k === "rest" ? "スタミナ切れで休む" : k === "back" ? "島の画面を離れたので戻る" : k} ${v}回`).join("・")}`);
    if (n.want) L.push(`- 買った品: ${n.want.label ?? "（買えていない）"}・帯の切り替え ${n.want.followed ? "した" : "していない"}${n.want.kind === "trip" ? `・旅に出る ${n.want.sent ? "した" : "していない"}・受け取る ${n.want.taken ? "した" : "していない"}` : ""}${n.want.kind === "dish" ? `・料理通りで入る ${n.want.entered ? "した" : "していない"}・食べる ${n.want.ate ? "した" : "していない"}` : ""}`);
    const qs = n.quests ?? [];
    if (qs.length) {
      L.push("");
      L.push("| 段 | 島クエストの板 | いま / 上限 | 次に増えるもの | 島の進みの帯 | 合わないところ |");
      L.push("| --- | --- | --- | --- | --- | --- |");
      for (const q of qs) L.push(`| ${esc(q.stage)} | ${esc(q.board)} | ${q.seen?.now ?? "?"} / ${q.seen?.max ?? "?"} | ${esc(q.seen?.next)} | ${q.seen?.need ? `${q.seen.have}/${q.seen.need}` : "—"} | ${q.bad?.length ? esc(q.bad.join("・")) : "—"} |`);
    }
    L.push("");
    L.push("| 秒 | 帯の題 | 帯の字 | 補足 |");
    L.push("| ---: | --- | --- | --- |");
    for (const s of (n.steps ?? []).slice(0, 150)) L.push(`| ${s.sec} | ${esc(s.title)} | ${esc(s.text)} | ${esc(s.hint)}${s.cut ? "（1行で切れている）" : ""} |`);
  }
  return L;
}

export function summarize(rows, meta) {
  const shots = rows.filter((r) => r.kind === "shot");
  const vids = rows.filter((r) => r.kind === "video");
  const n = (f) => shots.filter(f).length;
  const js = rows.filter((r) => r.kind !== "context").reduce((a, r) => a + (r.jsErrors || 0), 0);
  const combos = COMBOS(rows);
  const L = [];
  L.push(`# 島のくらしの受入の巡回（${meta.date}・${meta.sha}）`);
  L.push("");
  L.push(`- 静止画: 撮れた ${n((r) => r.ok)}・無い ${n((r) => r.missing)}・失敗 ${n((r) => !r.ok && !r.missing)}（${ONLY_SCENES.length} 場面 × ${combos.length} 通り）。JS エラー ${js} 件`);
  for (const w of retakes(rows)) L.push(`- **撮り直して撮れた**: ${w}`);
  L.push(`- 動画: ${vids.filter((v) => v.ok).length} / ${vids.length} 本`);
  for (const v of vids.filter((x) => x.scene === "tutorial")) {
    const tu = v.notes.tutorial;
    if (!tu) continue;
    const st = tu.stalls?.[0];
    L.push(`- チュートリアル（${combos.find((c) => c.key === `${v.device}-${v.state}`)?.label}）: ${st ? `**${stepLabel(st.step)} で最初に止まった**（${st.sec}秒）` : "止まらずに進んだ"}・手助けを入れて最後に着いた手順 ${stepLabel(tu.end)}・島民レベル ${tu.level}・導入クエスト ${tu.intro}`);
    const gm = tu.gainMiss ?? [];
    if (gm.length) L.push(`  - 祝いの札を押しても閉じなかった: ${gm.length} 回（最初 ${gm[0].sec}秒・${stepLabel(gm[0].step)}・${gm[0].err ?? "押しは通った"}${gm[0].top ? `・押した所の上は ${gm[0].top.hit ? "札のボタン" : gm[0].top.el}（ボタンの上端 ${gm[0].top.y}／画面の高さ ${gm[0].top.h}）` : ""}）`);
  }
  const fell = rows.filter((r) => r.notes?.fell);
  if (fell.length) L.push(`- **気づいたこと**: 板を閉じただけで表紙（全景）に戻された（${fell.map((r) => `${combos.find((c) => c.key === `${r.device}-${r.state}`)?.label ?? ""} ${r.label}`).join("、")}）`);
  for (const r of shots.filter((x) => x.notes?.cover)) {
    const c = r.notes.cover;
    L.push(
      `- ${r.label}（${combos.find((x) => x.key === `${r.device}-${r.state}`)?.label}）: ${c.bad.length ? `**最初の1枚と描いたあとが違う** — ${c.bad.join("／")}` : "最初の1枚と描いたあとが同じ島"}（違う升 ${c.diff}%・入れ替わりの途中 ${c.swapSeen ? `${c.swap}%（${c.swapSeen}こま）` : "撮れなかった"}・ずれ ${c.shift.join(", ")}px・名札 ${c.signs}枚・島の開き ${c.isle}）`,
    );
  }
  L.push(`- 一覧の1枚: \`contact.png\`。場面ごとの画は \`<端末>-<状態>-<場面>.png\``);
  /* 撮影の道具が作った見え方（本番の崩れと読まないための断り。2026-12-16 の受入の審査が、複製の住人と見本の歩く人を本番の崩れとして採点した） */
  const rl = meta.relay ?? { asked: 0, relayed: 0, failed: 0 };
  L.push(
    rl.asked
      ? `- **住人とほかの人は本番のキャラクターの絵**: 本番（${RELAY_ORIGIN}）の口から中継した（本番の絵で返した ${rl.relayed} / ${rl.asked} 回）。中継できなかった絵（${rl.failed} 回）の人は写さない（代わりの人形・箱型の人形は出さない）`
      : "- **住人とほかの人の絵は中継していない**（`CHAR_RELAY=off`、またはキャラクターの絵が1回も要らなかった）",
  );
  /* 中継しなかったとき（`CHAR_RELAY=off`）と、置き場を直に指す絵だけが、代わりの絵になる */
  if (meta.standIns) L.push(`- **住人は代わりの絵**: 中継しなかった視聴者さんのキャラクターの絵は、無地の人形（${STAND_INS}種）で写る（${meta.standIns}枚）。本番は視聴者さんのキャラクター`);
  const wk = walkerNotes(shots);
  L.push(
    `- **ほかの人のうち3人は撮影の台（\`?v4mock=1\`）の見本の歩く人**: 絵は名簿から選んだ本番のキャラクターの絵、連れているペットは撮った月の子（本番で歩いて見えるのは、ログインしているほかの人の姿）。` +
      (wk.shots ? `撮った画 ${wk.shots} 枚で、描き手に渡ったほかの人 のべ ${wk.shown} 人・うち箱型の人形 ${wk.dolls} 人・連れていたペット ${wk.pets || "なし"}` : "近景の画は撮っていない"),
  );
  L.push("");
  L.push(`| 場面 | ${combos.map((c) => c.label).join(" | ")} | 無い・失敗の理由 |`);
  L.push(`| --- | ${combos.map(() => ":---:").join(" | ")} | --- |`);
  for (const sc of ONLY_SCENES) {
    const rs = combos.map((c) => shots.find((r) => r.scene === sc.id && `${r.device}-${r.state}` === c.key));
    const why = [...new Set(rs.filter((r) => r && !r.ok && r.reason).map((r) => r.reason))].join(" / ");
    L.push(`| ${sc.label} | ${rs.map(cell).join(" | ")} | ${why.replace(/\|/g, "／")} |`);
  }
  /* 受入の資料の場面で測ったこと（地区をまたいだ直後の帯・料理の1品目の長さ） */
  const measured = shots.filter((r) => r.notes?.cross || r.notes?.cook);
  if (measured.length) {
    L.push("");
    L.push("## 受入の場面で測ったこと");
    L.push("");
    for (const r of measured) {
      const c = combos.find((x) => x.key === `${r.device}-${r.state}`)?.label ?? "";
      const x = r.notes.cross;
      if (x) L.push(`- ${c} ${r.label}: ${x.from} → ${x.to}（歩き始めて ${x.sec}秒）。帯に地区の名前 ${x.bandHasDistrict ? "**出た**" : "無し"}・知らせの帯 ${x.say ? (x.sayHasDistrict ? "**地区の名前が出た**" : "出ていた（地区の名前は無し）") : "無し"}`);
      const k = r.notes.cook;
      if (k) L.push(`- ${c} ${r.label}: 1品目（${k.dish ?? "?"}）の長さ ${k.firstDishSec ?? "?"}秒（調理中を見てから、できたを見るまで）・最初の合図 ${k.signalAtSec ?? "?"}秒・合図 ${k.signals} 回・足りない食材の帯「${k.band ?? "出ない"}」・撮れた ${k.shots.join("・") || "無し"}`);
    }
  }
  if (vids.length) {
    L.push("");
    L.push("## 動画");
    L.push("");
    L.push("| 動画 | 端末・状態 | 長さ | 結果 | 止まった所・メモ |");
    L.push("| --- | --- | ---: | :---: | --- |");
    for (const v of vids) {
      const c = combos.find((x) => x.key === `${v.device}-${v.state}`);
      const memo = [
        v.notes.walk ? v.notes.walk.map((w) => `${w.to}: ${w.districts.join("→")}（${w.sec}秒）`).join("、") : v.reason ?? "",
        v.notes.fell ?? "",
      ].filter(Boolean).join("。");
      L.push(`| ${v.label} | ${c?.label ?? ""} | ${Math.round((v.ms ?? 0) / 1000)}秒 | ${cell(v)} | ${memo.replace(/\|/g, "／")} |`);
    }
  }
  const plays = vids.filter((v) => v.play);
  if (plays.length) {
    L.push("");
    L.push("## 通しのプレイ（§36.6。止まりで赤）");
    L.push("");
    L.push("| 運転 | 端末・状態 | 判定 | 長さ | 落ちた理由・待った所 |");
    L.push("| --- | --- | :---: | ---: | --- |");
    for (const v of plays) {
      const c = combos.find((x) => x.key === `${v.device}-${v.state}`);
      const waited = Object.entries(v.notes.tutorial?.waits ?? {}).map(([k, w]) => `${stepLabel(k)} ${w.what} ${w.sec}秒`).join("、");
      const memo = [...v.play.why, waited ? `待った: ${waited}` : ""].filter(Boolean).join("。");
      L.push(`| ${v.label} | ${c?.label ?? ""} | ${v.play.pass ? "○" : "×"} | ${Math.round((v.ms ?? 0) / 1000)}秒 | ${memo.replace(/\|/g, "／")} |`);
    }
  }
  for (const v of vids.filter((x) => x.notes.tutorial)) {
    const tu = v.notes.tutorial;
    const c = combos.find((x) => x.key === `${v.device}-${v.state}`);
    L.push("");
    L.push(`## チュートリアルの進み（${c?.label}${v.scene === "tutorial" ? "" : `・${v.scene}`}）`);
    L.push("");
    const hb = Object.entries(tu.hobbies)
      .map(([id, h]) => `${HOBBIES.find((x) => x.id === id)?.name ?? id}（${h.sec}秒・島民レベル ${h.level}・${h.by}）`)
      .join("、");
    L.push(`- 解放された趣味: ${hb || "無し"}`);
    L.push(`- 終えた章: ${tu.done.length ? tu.done.join("・") : "無し"}`);
    L.push("");
    L.push("| 経過 | 手順 | 帯の字 | 島民レベル |");
    L.push("| ---: | --- | --- | ---: |");
    for (const s of tu.steps) L.push(`| ${s.sec}秒 | ${stepLabel(s.step)} \`${s.step}\`${s.assisted ? "（手助け）" : ""} | ${(s.band ?? "").replace(/\|/g, "／")} | ${s.level ?? ""} |`);
    for (const st of tu.stalls) {
      L.push(`| ${st.sec}秒 | **止まった: ${stepLabel(st.step)}** | ${(st.band ?? "").replace(/\|/g, "／")} | 決めるボタン「${st.act ?? "無し"}」・自動で歩く ${st.auto ? "有り" : "無し"}${st.apart != null ? `・相手まで ${st.apart}` : ""}${st.assist ? `・${st.assist}` : "・ここで打ち切り"} |`);
    }
  }
  const ctxs = rows.filter((r) => r.kind === "context");
  if (ctxs.length) {
    L.push("");
    L.push("## 口と資源");
    L.push("");
    L.push("| 端末・状態 | Ver.4 の口（me / act） | 断られた | 答えなかった口（404） | 資源の 404 |");
    L.push("| --- | ---: | --- | --- | ---: |");
    for (const c of ctxs) {
      const lab = combos.find((x) => x.key === `${c.device}-${c.state}`)?.label;
      const refused = Object.entries(c.api.refused).map(([k, v]) => `${k} ${v}`).join("・") || "無し";
      const other = Object.entries(c.api.other).map(([k, v]) => `${k} ${v}`).join("・") || "無し";
      L.push(`| ${lab} | ${c.api.me} / ${c.api.act} | ${refused} | ${other} | ${c.net404} |`);
    }
  }
  L.push(...textSummary(rows));
  return L.join("\n") + "\n";
}

/** PR に貼る5行＋表 */
export function prBody(rows, meta) {
  const shots = rows.filter((r) => r.kind === "shot");
  const vids = rows.filter((r) => r.kind === "video");
  const combos = COMBOS(rows);
  const js = rows.filter((r) => r.kind !== "context").reduce((a, r) => a + (r.jsErrors || 0), 0);
  const tut = vids.filter((v) => v.notes.tutorial);
  const stop = tut
    .map((v) => {
      const st = v.notes.tutorial.stalls?.[0];
      const tu = v.notes.tutorial;
      return `${combos.find((c) => c.key === `${v.device}-${v.state}`)?.label} 最初の詰まり ${st ? `${stepLabel(st.step)}（${st.sec}秒）` : "無し"}・手助けを入れて最後に着いた手順 ${stepLabel(tu.end)}`;
    })
    .join("・");
  const L = [];
  L.push("<!-- game-tour -->");
  L.push(`**島のくらしの受入の巡回**（\`${meta.sha}\`）`);
  L.push(`- 静止画: 撮れた ${shots.filter((r) => r.ok).length}・無い ${shots.filter((r) => r.missing).length}・失敗 ${shots.filter((r) => !r.ok && !r.missing).length}。JS エラー ${js} 件`);
  for (const w of [...shotFails(rows).map((x) => `失敗 ${x}`), ...retakes(rows).map((x) => `撮り直して撮れた ${x}`)]) L.push(`  - ${w}`);
  L.push(`- チュートリアルの止まった所: ${stop || "撮っていない"}`);
  L.push(`- 動画 ${vids.filter((v) => v.ok).length} 本と一覧の1枚（\`contact.png\`）は成果物 \`game-tour\`。場面ごとの表は run の要約`);
  L.push("");
  L.push("| 端末・状態 | 撮れた | 無い | 失敗 | JS エラー | チュートリアル |");
  L.push("| --- | ---: | ---: | ---: | ---: | --- |");
  for (const c of combos) {
    const rs = shots.filter((r) => `${r.device}-${r.state}` === c.key);
    const vs = vids.filter((r) => `${r.device}-${r.state}` === c.key);
    const tu = vs.find((v) => v.notes.tutorial)?.notes.tutorial;
    const js2 = [...rs, ...vs].reduce((a, r) => a + (r.jsErrors || 0), 0);
    const tt = tu ? (tu.stalls?.[0] ? `最初の詰まり ${stepLabel(tu.stalls[0].step)}` : `止まらず（${stepLabel(tu.end)}）`) : "−";
    L.push(`| ${c.label} | ${rs.filter((r) => r.ok).length} | ${rs.filter((r) => r.missing).length} | ${rs.filter((r) => !r.ok && !r.missing).length} | ${js2} | ${tt} |`);
  }
  return L.join("\n") + "\n";
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** 一覧の1枚（行＝場面、列＝端末×状態）。HTML を組んで、同じブラウザで撮る */
async function contactSheet(browser, rows, meta) {
  const combos = COMBOS(rows);
  const shots = rows.filter((r) => r.kind === "shot");
  const W = { phone: 128, pc: 256 };
  const th = combos.map((c) => `<th style="width:${W[c.d.id] ?? 200}px">${esc(c.label)}</th>`).join("");
  const body = ONLY_SCENES.map((sc) => {
    const tds = combos
      .map((c) => {
        const r = shots.find((x) => x.scene === sc.id && `${x.device}-${x.state}` === c.key);
        const w = W[c.d.id] ?? 200;
        if (r?.ok && r.files[0]) {
          const more = r.files.length > 1 ? `<i>+${r.files.length - 1}</i>` : "";
          return `<td><img src="${esc(r.files[0])}" style="width:${w}px">${more}${r.jsErrors ? `<em>JS ${r.jsErrors}</em>` : ""}</td>`;
        }
        /* その状態では回さない場面（`runsIn`。例: 5つの趣味の画面は、趣味が全部開いた人だけ）は、色を付けずに空ける */
        if (!r) return `<td><div class="off" style="width:${w}px">−</div></td>`;
        const tone = r.missing ? "miss" : "bad";
        const word = r.missing ? "無い" : "失敗";
        const img = r?.files?.[0] ? `<img src="${esc(r.files[0])}" style="width:${w}px;opacity:.45">` : "";
        return `<td><div class="${tone}" style="width:${w}px"><b>${word}</b><span>${esc(r?.reason ?? "")}</span></div>${img}</td>`;
      })
      .join("");
    return `<tr><th class="lab"><b>${esc(sc.label)}</b><small>${esc(sc.id)}</small></th>${tds}</tr>`;
  }).join("\n");
  const vids = rows.filter((r) => r.kind === "video");
  const vlist = vids
    .map((v) => `<li>${esc(v.files[0] ?? `${v.device}-${v.state}-${v.scene}`)}（${esc(v.label)}）: ${v.ok ? "撮れた" : "×"} ${esc(v.reason ?? "")}</li>`)
    .join("");
  const html = `<!doctype html><html lang="ja"><meta charset="utf-8"><style>
body{margin:16px;font:13px/1.4 "Noto Sans CJK JP","IPAGothic","IPAexGothic","Hiragino Sans",sans-serif;color:#222;background:#fff}
h1{font-size:20px;margin:0 0 4px} p.meta{margin:0 0 12px;color:#555}
table{border-collapse:collapse} th,td{border:1px solid #ddd;padding:4px;vertical-align:top;text-align:left}
thead th{background:#f3efe6;position:sticky;top:0} th.lab{width:170px;background:#faf8f3}
th.lab b{display:block;font-size:13px} th.lab small{color:#888;font-weight:normal}
td img{display:block;border:1px solid #ccc} td i,td em{font-size:11px;font-style:normal;color:#666;margin-right:6px}
td em{color:#b00020}
.miss,.bad{box-sizing:border-box;min-height:60px;padding:6px;border-radius:4px;font-size:11px}
.miss{background:#eee;color:#555}.bad{background:#fde7e9;color:#a00}.off{color:#bbb;text-align:center;font-size:14px}
.miss b,.bad b{display:block;font-size:14px}
ul{padding-left:18px}
</style><body><h1>島のくらし 受入の巡回 一覧</h1><p class="meta">${esc(meta.date)}・${esc(meta.sha)}・行＝場面 / 列＝端末と状態。灰色＝画面に無い・赤＝撮れなかった・−＝その状態では回さない</p>
<table><thead><tr><th class="lab">場面</th>${th}</tr></thead><tbody>${body}</tbody></table>
${vids.length ? `<h2 style="font-size:16px">動画</h2><ul>${vlist}</ul>` : ""}
</body></html>`;
  writeFileSync(join(OUT, "contact.html"), html);
  const ctx = await browser.newContext({ viewport: { width: 200 + combos.reduce((a, c) => a + (W[c.d.id] ?? 200) + 12, 0), height: 900 } });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(join(OUT, "contact.html")).href, { waitUntil: "load" });
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 60_000 }).catch(() => {});
  await page.screenshot({ path: join(OUT, "contact.png"), fullPage: true, timeout: 120_000 });
  await ctx.close();
}

/**
 * **巡回（通しのプレイではない回）のチュートリアルの止まり**（純粋な式）。1つでもあれば終了コード 1
 * @param {object[]} rows 撮った行
 * @return {string[]} 止まり（端末-状態-場面: 手順・秒）
 */
export function tourStalls(rows) {
  return rows
    .filter((r) => !r.play)
    .flatMap((r) => (r.notes?.tutorial?.stalls ?? []).map((x) => `${r.device}-${r.state}-${r.scene}: ${stepLabel(x.step)}（${x.sec}秒・決めるボタン「${x.act ?? "無し"}」）`));
}

const esc1 = (x) => String(x ?? "理由なし").replace(/[|\n]/g, " ");
/**
 * **失敗した静止画**（純粋な式）。1つでもあれば終了コード 1。前は表に出るだけで緑のまま、同じ2場面が何日も見過ごされた
 * （記録 #432）。「無い」（画面に無いタブ・ボタン）は受入の材料なので、これまでどおり表に出すだけ
 * @param {object[]} rows 撮った行
 * @return {string[]} 端末-状態-場面: 理由
 */
export function shotFails(rows) {
  return rows.filter((r) => r.kind === "shot" && !r.ok && !r.missing).map((r) => `${r.device}-${r.state}-${r.scene}: ${esc1(r.reason)}`);
}
/**
 * 撮り直して撮れた静止画（赤にはしない。続くなら、混んだ箱のせいではない）
 * @param {object[]} rows 撮った行
 * @return {string[]} 端末-状態-場面: はじめに撮れなかった理由
 */
export function retakes(rows) {
  return rows.filter((r) => r.kind === "shot" && r.ok && r.retried).map((r) => `${r.device}-${r.state}-${r.scene}: ${esc1(r.retried)}`);
}

/* ------------------------------------------------------------------ 本体 */

/** 前の回の出力を消す（この道具が出す形のファイルだけ） */
function cleanOut() {
  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) {
    if (/\.(png|webm)$/.test(f) || ["index.json", "summary.md", "pr.md", "contact.html", "flip.json"].includes(f)) rmSync(join(OUT, f));
  }
  /* 出力は git に入れない（置き場ごと無視させる。リポジトリの .gitignore は触らない） */
  writeFileSync(join(OUT, ".gitignore"), "*\n");
}

/**
 * 本体。`game_play.mjs`（通しのプレイ）は環境の字を決めてから、これを読んで呼ぶ。
 * 終了コード: 0＝回し切った／1＝通しのプレイ（`STRICT=1`）が止まった・目標に届かない・巡回のチュートリアルが止まった・静止画の失敗（撮り直しても撮れない・字の重なり）／2＝回せなかった
 */
export async function main() {
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(ORIGIN)) {
    blind(`ORIGIN が手元の配りではない（${ORIGIN || "未指定"}）。Ver.4 の撮影の入口（?v4mock=1）は 127.0.0.1 でだけ開く`);
  }
  try {
    const r = await fetch(`${ORIGIN}/index.html`);
    if (!r.ok) blind(`${ORIGIN}/index.html が ${r.status}`);
  } catch (e) {
    blind(`${ORIGIN} に届かない（${String(e).slice(0, 80)}）`);
  }
  const pw = await loadPw();
  const G = await loadGame();
  G.spots = { district: districtSpots(G) };
  cleanOut();
  let sha = "unknown";
  try {
    sha = execFileSync("git", ["rev-parse", "--short=12", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
  } catch {
    /* git の外 */
  }
  const meta = { date: new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC", sha: process.env.TOUR_SHA || sha, origin: ORIGIN };
  /* Actions では、ほかの道具（`gamemem.mjs`・`islewalk.mjs`）と同じく、入れた Chromium を名指しする */
  const exe = process.env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
  const browser = await pw.chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ["--no-sandbox", "--enable-unsafe-swiftshader"] });
  const rows = [];
  /* 切り替わりの全コマ（`game_flip.mjs`）。`FLIP=1` のときだけ（ふだんは `SIDE` で通しのプレイの仕事が回す） */
  const flips = [];
  /* 施設の入口の2度押し（`game_dbltap.mjs`。同じ回で回す） */
  const doors = [];
  const flipOn = !!process.env.FLIP && process.env.FLIP !== "0";
  const whole = !process.env.SCENES && !process.env.VIDEOS && !process.env.SCRIPT;
  if (whole && !flipOn) console.log(`game_tour: ${SIDE.map((x) => x.label).join("・")}は、通しのプレイ（game_play.mjs）の仕事で回す`);
  const t0 = Date.now();
  try {
    for (const dev of ONLY_DEVICES) {
      for (const state of ONLY_STATES) {
        console.log(`── ${dev.label}・${state.label}`);
        await runScenes(browser, pw, G, dev, state, rows);
        for (const v of ONLY_VIDEOS) {
          if (!runsIn(v, state) || (whole && sideVideo(dev, v))) continue;
          await runVideo(browser, pw, G, dev, state, v, rows);
        }
      }
    }
    if (flipOn) {
      console.log("── 切り替わりの全コマ");
      flips.push(...(await runFlips(browser, { G, makeServer, states: STATES, origin: ORIGIN, out: OUT })));
      console.log("── 施設の入口の2度押し");
      doors.push(...(await runDoubleTaps(browser, { G, makeServer, states: STATES, origin: ORIGIN })));
      doors.push(...(await runMashes(browser, { G, makeServer, states: STATES, origin: ORIGIN })));
    }
    meta.standIns = standInTally();
    meta.relay = relayTally();
    const index = {
      ...meta,
      sec: Math.round((Date.now() - t0) / 1000),
      devices: ONLY_DEVICES.map((d) => ({ id: d.id, label: d.label, viewport: d.ctx.viewport, dpr: d.dpr })),
      states: ONLY_STATES,
      scenes: ONLY_SCENES.map((s) => ({ id: s.id, label: s.label, ...(s.accept ? { accept: s.accept } : {}) })),
      videos: ONLY_VIDEOS.map((v) => ({ id: v.id, label: v.label })),
      rows,
    };
    /*
     * 集計は1つずつ作る。1つが落ちても、撮った画とほかの表は残す（場面を絞って回したとき、集計で落ちて表が1枚も
     * 残らなかった。2026-12-16 の引き継ぎ）。落ちた所は `game_tour:` の行に出す（ワークフローが要約に拾う）
     */
    const outs = [
      ["index.json", () => writeFileSync(join(OUT, "index.json"), JSON.stringify(index, null, 1))],
      ["summary.md", () => writeFileSync(join(OUT, "summary.md"), summarize(rows, meta) + (flips.length ? flipTable(flips) : ""))],
      ["pr.md", () => writeFileSync(join(OUT, "pr.md"), prBody(rows, meta))],
      ["contact.png", () => (rows.some((r) => r.kind === "shot") ? contactSheet(browser, rows, meta) : null)],
    ];
    for (const [file, make] of outs) {
      try {
        await make();
      } catch (e) {
        console.log(`game_tour: 集計の ${file} を作れない（${String(e?.stack ?? e).split("\n").slice(0, 4).map((x) => x.trim()).join(" / ").slice(0, 400)}）`);
      }
    }
  } finally {
    await browser.close();
  }
  const shots = rows.filter((r) => r.kind === "shot");
  console.log(`game_tour: 撮れた ${shots.filter((r) => r.ok).length}・無い ${shots.filter((r) => r.missing).length}・失敗 ${shots.filter((r) => !r.ok && !r.missing).length}（${Math.round((Date.now() - t0) / 1000)}秒）→ ${OUT}`);
  if (shots.length && shots.every((r) => r.reason === "島が起きない")) blind("どの端末でも島が起きなかった");
  const plays = rows.filter((r) => r.play);
  /* 島が1度も起きなかったら、止まりではなく「回せなかった」（2） */
  if (plays.length && plays.every((r) => !r.booted)) blind("通しのプレイで、どの運転でも島が起きなかった");
  if (plays.length) {
    const bad = plays.filter((r) => !r.play.pass);
    console.log(`game_play: 通しのプレイ ${plays.length - bad.length} / ${plays.length} 本が合格`);
    for (const r of bad) console.log(`game_play: 不合格 ${r.device}-${r.state}-${r.scene}: ${r.play.why.join(" / ")}`);
    if (TUTORIAL.strict && bad.length) process.exitCode = 1;
  }
  /* 巡回のチュートリアルが止まったら赤にする（前は表に出るだけで、check が緑のまま何度も見過ごした。手助けで先へ進めた止まりも数える） */
  const stuck = tourStalls(rows);
  for (const w of stuck) console.log(`game_tour: チュートリアルが止まった ${w}`);
  if (stuck.length) process.exitCode = 1;
  /* 静止画の失敗が1つでもあれば赤にする（撮り直して撮れたものは、名前だけ出す） */
  for (const w of retakes(rows)) console.log(`game_tour: 撮り直して撮れた ${w}`);
  const failed = shotFails(rows);
  for (const w of failed) console.log(`game_tour: 失敗 ${w}`);
  if (failed.length) process.exitCode = 1;
  /* 表紙が入れ替わったら赤にする（人が全部の画を見比べなくても分かるように） */
  const swapped = shots.filter((r) => r.scene.startsWith("cover") && !r.ok);
  for (const r of swapped) console.log(`game_tour: 表紙 ${r.device}（${r.scene}）: ${r.notes?.cover?.bad.join("／") || r.reason}`);
  if (swapped.length) process.exitCode = 1;
  /* 切り替わりの途中で島が空になった・見られなかったら赤にする（1.5 秒待った1枚だけを見て、本番の真っ黒を通した。記録 #431） */
  const blank = flips.filter((r) => r.why);
  for (const r of blank) console.log(`game_tour: 切り替わり ${r.label}・${r.name}: ${r.why}`);
  const slips = doors.filter((r) => r.why);
  for (const r of slips) console.log(`game_tour: 入口の2度押し・続けて押す ${r.door}（${r.gap}）: ${r.why}`);
  if (blank.length || slips.length) process.exitCode = 1;
}

/* 直に起こされたときだけ回す（`game_play.mjs` と自己テストは読むだけ） */
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
