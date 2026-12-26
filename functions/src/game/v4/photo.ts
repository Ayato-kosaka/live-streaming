/**
 * 島のくらし Ver.4 の**名所写真家**（`docs/island-game-v4.md` 13章
 * V-C06-1〜V-C06-13・V-C07-1〜V-C07-5、9章 V-D04-3、18章 V-E01-3〜V-E01-4。
 * 段7。#1768）。
 *
 * ## 1回の流れ（V-X08-2: 始める・段ごとに送る・終える の3つの操作。どれも1操作1取引）
 *
 * 1. **始める**（`startPhoto`）: 展望台で撮影の機会を1つ使い、スタミナを K-12 の `photo` だけ
 *    払う（V-C07-2）。`stamina.ts` の `beginPaid` で**新しい1回のときだけ1度払う**。
 *    終えていない1回があれば、その続き（V-C06-13）。
 *    島に名所が1つも建っていなければ始めない（何も使わない。V-C06-2・U-11 C）。
 *    空いた機会が無ければ始めない（V-C07-3。画面は、手すりのランタンが消えた姿で見せる）。
 *    撮る対象は、遊ぶ人が選んだ影（下の「影」）が湧いたときに引いてあり、ここでは引かない
 * 2. **撮る**（`shootPhoto`）: 3回（V-C06-3）、押した時刻だけを送る。判定はここ（V-X08-1）。
 *    判定の済んだ回は `play.ts` の `stepPlay` が保ち、同じ回の2度目は前の判定を返すだけ
 * 3. **終える**（`finishPhoto`）: 3回のいちばん良い星で写真素材 `f:<名所>:<星>` を1枚・
 *    図鑑の名所 `l:<名所>` と最高品質・経験値（K-41。初めての名所は K-55 を足す）を
 *    同じ取引で付け、何の名所かを明かす（V-C06-4・V-C06-10・V-C06-12）。
 *    3回とも外れなら、何も付けず、正体も明かさない。撮った影は去り、同じ枠に次の影が湧く
 *
 * ## 霧の中の影（V-C06-2。決定の記録 0135）
 *
 * 影は、いつも K-16 の `count` 個だけ漂う（残りの機会の数とは別）。枠の番号ごとに「何の名所か」と
 * 「その枠で何回目の影か」を `local.{島}.shade` に置く。引き直すのは、撮り終えたときと、置いてある名所が
 * 撮れなくなったときだけ。待つ・開き直す・登り直す・習熟度が上がる、では変わらない。
 * まだ `shade` の無い人の影は、本人・島・枠から決まる（`shadesOf4`。読むだけの口が書類を書かなくてよい）。
 * 画面に返すのは、大きさ・形・きらめき・漂う場所だけで、名所の id・名前・候補・希少度・種は返さない（`shadeView`）
 *
 * ## 判定は「押した時刻」と「枠が対象の真ん中を通る時刻」のずれで決める（K-40）
 *
 * 手ぶれするカメラの枠は、決まった時刻に**必ず対象の真ん中を通る**通り道を、
 * ゆっくり向きを変えながら振れる（`camAt`。画面の `site/components/game/v4/photoCam.ts` が
 * 同じ式で描く）。押した時刻 t と、いちばん近い「通り過ぎ」の時刻 τ のずれ δ = |t − τ| で、
 * その回の成否と星を決める。
 *
 * - **当たりの幅**（片側）は `σ × Φ⁻¹((1 + p) / 2)`。p は K-40 の1回の当たり
 *   （`hitBase + hitPerLevel × (Lv − 1)`。上限 `hitMax`）。σ は「ふつうの腕前」の
 *   押す時刻のずれ（数値の仕様 表3-14 の1行目 492ms）
 * - **星の段**は、K-40 の `starDist` を `highPerLevel × (Lv − 1)` だけ高い星へ寄せた
 *   分布の「星 k 以上」の割合 S_k で、`σ × Φ⁻¹((1 + p × S_k) / 2)`。ずれが小さいほど高い星
 * - こう決めると、ふつうの腕前の人の当たりと星の割合が、数値の試算
 *   （`tools/game/v4sim/sim.mjs` の `shotStar`）と同じになる（自己テスト SIM-1）。
 *   習熟度が上がると幅が広がり、枠の動きも遅くなる（`cameraSlowPerLevel`。V-C06-6）。
 *   当たりの縁の「枠と対象の離れ」は、どのレベルでも `hitR`（枠の半分の 0.9）
 * - 星は始めたときの習熟度の上限（K-52）で頭打ち（V-C06-5）。
 *   難しさは名所によらない（V-C06-7）
 * - **選んだ影の遠さ**（沖 +1・まん中 0・手前 −1。`farOf4`）で、当たりの割合・高い星の付きやすさ・枠の速さが
 *   変わる（K-79 の `far`）。手前は当てやすく、沖は当てにくいが高い星が付きやすい。まん中は上の式のまま
 *
 * 通り道の値・判定の幅・始めたときの習熟度は、始めたときに `play.photo.plan` に置く
 * （表1-7。V-X08-4）。画面に返すのは通り道の値だけで、**判定の幅と撮る対象の名所は返さない**
 * （返すのは影の見え方だけ。V-C06-2）。
 *
 * ## 撮る対象（K-39）
 *
 * 島で建った名所（島の書類の `open`。`serve.ts` の `readWorld` が `built` に入れる）を、
 * 建つ順（`plotOrder`）の番号 i で並べ、`1 + floor(i / unlockLvStep)` 以上の習熟度で開く
 * （V-C06-6）。重みは希少度ごとの `weights` × `(1 + newerWeightBonus × i)`。
 * 希少度は名所の段の表（`LANDMARK_RARITY4`。試算の仮の中身と同じ並び）。
 *
 * ## 撮影の機会（K-16。V-C07-1）
 *
 * 機会は K-16 の `count` 個で、使った機会は1つずつ `recoverMin` 分のあとに戻る
 * （`cooldown.ts` の `shot`）。置き場は `local.{島}.shots`（機会の番号 → 使った時刻）。
 * なにこれオーディオガイド（`buff.ts`。段11）が効いていれば、機会を使っても減らない
 * （回数を1つ減らす。V-D04-3・V-C07-5）。効いていても、空いた機会が1つは要る
 * （試算の `doPhoto` と同じ）。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 * 試作の台で確かめた通り道と判定の値（押す時刻のずれ・枠・振れ幅など）は K-79
 * （2026-12-13 に、この本に置いていた値を、値を変えずに K に移した）。
 */

import {plotOrder, type Plot} from "../rules.gen";
import {addItem4, localOf} from "./bag";
import {firstDex} from "./book";
import {audioGuideLeft, spendBuff} from "./buff";
import {mapState, recoverMs, sizeOf, takeFromMap} from "./cooldown";
import {pickIndex, type Rarity4} from "./gourmet";
import {K} from "./k.gen";
import {type World4} from "./level";
import {itemDone4, itemStarted4, storyId4} from "./items";
import {dexBonus, gainHobbyXp, hobbyLevel4} from "./mastery";
import {endPlay, playsLeft, stepPlay, type StepOut} from "./play";
import {starCap} from "./quality";
import {beginPaid, canPay, staminaCost} from "./stamina";
import {rng, seedOf} from "./seed";
import {type Life4, type Play4, type Shade4} from "./shape";
import {type WhyOf4} from "./why4";

/** 1回の機会で撮る回数（V-C06-3） */
export const SHOTS4 = 3;

/* ======================================================= 名所の表 */

/**
 * **名所の希少度**（暫定の表。K-39 の鍵。V-C06-9・V-E02-1）。
 *
 * 建つ順の番号 i（`plotOrder`）の i % 8 番目を読む。並びは数値の試算の仮の中身
 * （`tools/game/v4sim/content.mjs` の `LANDMARKS`）と同じで、
 * 共同クエストの名所8つ（K-60）の分だけ決めて、9つ目からは同じ並びを繰り返す。
 * 新しいほど珍しい並びにしない（6つ目は普通・8つ目が珍しい。V-C06-9「上位互換にしない」）。
 * 名所ごとの決め直しは、共同クエストの段（#1774）か図鑑の段（#1771）で行う
 */
export const LANDMARK_RARITY4: readonly Rarity4[] = [
  "common", "common", "uncommon", "common", "uncommon", "common", "uncommon",
  "rare",
];

/**
 * **あやと島カードの写真がある名所**（V-C06-11。`site/public/travel/` の写真。カードのある名所だけ）。
 * 無い名所は、建った姿の絵（`/game/lo/plot/<id>-built.webp`）に、カード風の枠とカメラの印を付けて見せる
 */
export const PHOTO_CARD4: Readonly<Record<string, string>> = {
  "white-stairs": "/travel/albania/tirana/stairs-480.webp",
  "river-galleon": "/travel/north-macedonia/skopje/ship-480.webp",
  "statue-bridge": "/travel/north-macedonia/skopje/bridge-480.webp",
  "hill-fortress": "/travel/north-macedonia/skopje/fortress-480.webp",
  "canyon-boathouse": "/travel/north-macedonia/skopje/matka-480.webp",
  "terrace-cafe": "/travel/north-macedonia/skopje/terrace-480.webp",
};

/** 撮れる名所1つ（建つ順の番号と希少度つき） */
export type Landmark4 = {plot: Plot; order: number; rarity: Rarity4};

/**
 * 撮れる名所の一覧（建った姿の絵のある予定地を、建つ順に）。
 * @return {Landmark4[]} 名所
 */
export function landmarks4(): readonly Landmark4[] {
  if (!LANDMARKS4) {
    LANDMARKS4 = plotOrder().map((plot, order) => ({plot, order,
      rarity: LANDMARK_RARITY4[order % LANDMARK_RARITY4.length]}));
  }
  return LANDMARKS4;
}

/**
 * 名所の一覧の控え。予定地の表は動かないので1回だけ組む（`shelf.ts` の `dishTable4` と同じ）。前は名所を1つ引くたびに
 * 予定地を並べ直していて、画面ぜんぶ（`view4`）の1回で 700回を越え、読み出しも操作もそのぶん待たせていた
 */
let LANDMARKS4: readonly Landmark4[] | null = null;

/**
 * 名所を引く。撮れない名所なら null。
 * @param {string} id 名所
 * @return {Landmark4 | null} 名所
 */
export function landmarkOf(id: string): Landmark4 | null {
  return landmarks4().find((m) => m.plot.id === id) ?? null;
}

/**
 * 島で建った名所（`serve.ts` の `readWorld` が `built` に入れる。無ければ建った数だけ建つ順の頭から）。
 * @param {World4} world 島の様子
 * @return {Landmark4[]} 建った名所（建つ順）
 */
export function builtOf(world: World4): Landmark4[] {
  const all = landmarks4();
  const ids = (world as World4 & {built?: unknown}).built;
  if (Array.isArray(ids)) {
    const set = new Set(ids.map(String));
    return all.filter((m) => set.has(m.plot.id));
  }
  return all.slice(0, Math.max(0, Math.floor(Number(world.landmarks) || 0)));
}

/**
 * **布を外して、物語を終えた名所**（撮れる名所。V-F01-1。決定の記録 0092）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @return {Set<string>} 名所の予定地の id
 */
export function unveiledOf4(s: Life4, world: World4): Set<string> {
  return new Set(builtOf(world).map((m) => m.plot.id)
    .filter((id) => itemDone4(s, storyId4("landmark", id))));
}

/** 建った名所1つの布の様子（`veil`: 布をかぶっている・`story`: 布を外して物語のあいだ） */
export type Veil4 = {id: string; state: "veil" | "story"};

/**
 * **まだ撮れない、建った名所の布の様子**（本人ごと。建った名所は布をかぶって立ち、布を外すと物語が始まる。
 * V-F01-1）。物語を終えた名所（撮れる名所）は返さない（撮っているあいだに、撮れる名所の id を口から
 * 返さない。LK-1）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @return {Veil4[]} 建つ順
 */
export function veilsOf4(s: Life4, world: World4): Veil4[] {
  const out: Veil4[] = [];
  for (const m of builtOf(world)) {
    const S = storyId4("landmark", m.plot.id);
    if (itemDone4(s, S)) continue;
    out.push({id: m.plot.id, state: itemStarted4(s, S) ? "story" : "veil"});
  }
  return out;
}

/**
 * その名所が開く習熟度（K-39 の `unlockLvStep`。K-51 の上限で頭打ちにして、どの名所もいつかは開く）。
 * @param {number} order 建つ順の番号
 * @return {number} レベル
 */
export function unlockLv(order: number): number {
  const step = Math.max(1, K["K-39"].unlockLvStep);
  return Math.min(K["K-51"].cap, 1 + Math.floor(order / step));
}

/** 名所の物語を終えても、まだ撮れない訳（`start`: 名所写真家を始めていない・`level`: 習熟度が届いていない） */
export type ShotLater4 = "start" | "level";

/**
 * **その名所の物語を終えたら、もう撮れるか**（撮れるなら null）。布と物語は名所写真家を始める前からできるので、
 * 終えたときに「撮れるようになった」と言ってよいかを、画面はここから読む（V-F01-1・決定の記録 0142）。
 * @param {Life4} s 書類
 * @param {string} id 名所の予定地の id
 * @return {ShotLater4 | null} まだ撮れない訳
 */
export function shotLater4(s: Life4, id: string): ShotLater4 | null {
  if (!s.hobbies?.photo) return "start";
  const m = landmarks4().find((x) => x.plot.id === id);
  return m && photoLevel(s) < unlockLv(m.order) ? "level" : null;
}

/**
 * **撮る対象の候補と重み**（K-39。試算の `landmarkPool` と同じ式）。
 * @param {World4} world 島の様子
 * @param {number} lv 名所写真家の習熟度
 * @param {Set<string> | null} owned 布を外して物語を終えた名所（null なら絞らない）
 * @return {{m: Landmark4, w: number}[]} 候補と重み
 */
export function landmarkPool4(
  world: World4,
  lv: number,
  owned: ReadonlySet<string> | null = null,
): {m: Landmark4; w: number}[] {
  const L = K["K-39"];
  return builtOf(world)
    /* 撮れるのは、布を外して物語を終えた名所だけ（V-F01-1。決定の記録 0092） */
    .filter((m) => !owned || owned.has(m.plot.id))
    .filter((m) => lv >= unlockLv(m.order))
    .map((m) => ({m, w: L.weights[m.rarity] *
      (1 + L.newerWeightBonus * m.order)}));
}

/* ======================================================= 霧の中の影（V-C06-2） */

/** 影の形の型。`any` は、どの型でもない影 */
export type Form4 =
  "tower" | "bridge" | "dome" | "castle" | "stairs" | "ship" | "any";

/**
 * 建った姿の、形の型と背の高さ（1 低い・2 ふつう・3 高い）。希少度とは関係なく、絵の姿だけで決める
 * （大きい影ほど珍しい、にすると、いつもいちばん大きい影を押すだけになる）。無い名所は「どの型でもない・ふつう」
 */
const BUILD4: Readonly<Record<string, readonly [Form4, 1 | 2 | 3]>> = {
  "white-stairs": ["stairs", 3],
  "river-galleon": ["ship", 2],
  "queue-diner": ["any", 1],
  "statue-bridge": ["bridge", 1],
  "city-arch": ["bridge", 3],
  "hill-fortress": ["castle", 2],
  "canyon-boathouse": ["any", 2],
  "terrace-cafe": ["any", 2],
  "honey-fair": ["any", 1],
  "spice-market": ["any", 1],
  "mountain-cookie-stand": ["any", 1],
  "yogurt-shop": ["any", 2],
  "xmas-market-theatre": ["any", 2],
  "mineral-baths": ["dome", 1],
  "column-theatre": ["dome", 3],
  "xmas-market-big": ["tower", 3],
  "oldtown-terrace": ["any", 1],
  "drip-coffee": ["any", 2],
  "light-bookstore": ["dome", 3],
  "ferris-wheel": ["dome", 3],
  "space-capsule": ["dome", 2],
  "sarmale-diner": ["any", 1],
  "cobble-street": ["any", 2],
};
const buildOf = (id: string): readonly [Form4, 1 | 2 | 3] =>
  BUILD4[id] ?? ["any", 2];

/** 影が漂う場所（景色の 0〜1。`y` は 0 が沖・1 が手前）。どの2つも重ならない間をあけて置く */
const BERTHS4: readonly (readonly [number, number])[] = [
  [0.16, 0.5], [0.84, 0.72], [0.44, 0.05], [0.78, 0.05], [0.46, 0.97],
];
/** 選んだ影の遠さ（手前・まん中・沖） */
export type Far4 = -1 | 0 | 1;
/** 場所ごとの遠さ（`BERTHS4` の順） */
const FAR4: readonly Far4[] = [0, 0, 1, 1, -1];
/**
 * その枠の影の遠さ（場所で決まり、何の名所かによらない。V-C06-7）。
 * @param {number} i 枠の番号
 * @return {Far4} 遠さ
 */
export const farOf4 = (i: number): Far4 => FAR4[i % FAR4.length] ?? 0;
/** 影がまとう光（朝・雪・夕やけ・夜・昼）。撮れた1枚の空と海も、同じ光になる */
export type Light4 = "morning" | "snow" | "sunset" | "night" | "day";
export const LIGHTS4: readonly Light4[] =
  ["morning", "snow", "sunset", "night", "day"];
/**
 * その枠の影の光（`BERTHS4` の順。場所で決まる。V-C06-2）。沖は夕やけと夜、まん中は朝と雪、手前は昼。名所が1つしか
 * 無い島でも、どの影を選ぶかで、残る1枚が変わる
 * @param {number} i 枠の番号
 * @return {Light4} 光
 */
export const lightOf4 = (i: number): Light4 =>
  LIGHTS4[i % LIGHTS4.length] ?? "day";
/**
 * その名所を、もう撮った光（`LIGHTS4` の順）。
 * @param {Life4} s 書類
 * @param {string} lm 名所
 * @return {Light4[]} 光
 */
export function shotLights4(s: Life4, lm: string): Light4[] {
  const had = s.lights?.[lm];
  return LIGHTS4.filter((x) => Array.isArray(had) && had.includes(x));
}
/** 場所のゆらぎ（0〜1 の幅の、まん中からの片側） */
const BERTH_DX = 0.05;
const BERTH_DY = 0.05;

/** 画面に返す影1つ。何の名所かは言わない */
export type ShadeView4 = {
  /** 枠の番号（`photo.start` の `shade`） */
  i: number;
  /** その枠で何回目の影か（替わったことを、画面が知るため） */
  n: number;
  /** 影の大きさ（1〜3） */
  size: number;
  form: Form4;
  /** きらめき（0〜2） */
  kira: number;
  /** 漂う場所（景色の 0〜1） */
  x: number;
  y: number;
  /** 遠さ（手前は当てやすく、沖は高い星が付きやすい。影ごとの光で見せる） */
  far: Far4;
  /** まとう光（場所で決まる） */
  light: Light4;
  /**
   * この光では、もう撮った（撮れる名所が1つだけの島でだけ付ける。2つ以上あるときに付けると、どの名所かの手がかりになる）
   */
  had?: true;
};

type Pool4 = readonly {m: Landmark4; w: number}[];

/**
 * 重みで名所を1つ引く。
 * @param {Pool4} pool 候補と重み（1つはある）
 * @param {number} seed 種
 * @return {string} 名所
 */
function drawShade(pool: Pool4, seed: number): string {
  return pool[pickIndex(pool.map((x) => x.w), rng(seed >>> 0)())].m.plot.id;
}

/**
 * **いま漂っている影**（枠の番号の順。書類は変えない）。置いてある影はそのまま、まだ無い枠と、置いてある名所が
 * 撮れなくなった枠だけを、本人・島・枠・何回目か から引く。読むときも、撮り始めて書くときも、これを通る。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {string} uid 本人
 * @param {Pool4} pool いま撮れる名所と重み
 * @param {string | null} wish 望む名所（`l:<名所>`。撮影の依頼の名所。撮れる名所なら、影のどれか1つが必ず
 *   それになる。V-G02-9）
 * @return {Shade4[]} 影（撮れる名所が無ければ空）
 */
export function shadesOf4(
  s: Life4,
  world: World4,
  uid: string,
  pool: Pool4,
  wish: string | null = null,
): Shade4[] {
  if (!pool.length) return [];
  const had = s.local?.[world.island]?.shade ?? {};
  const can = new Set(pool.map((x) => x.m.plot.id));
  const row = Array.from({length: sizeOf("shot")}, (_, i) => {
    const cur = had[String(i)];
    const n = Math.max(0, Math.floor(Number(cur?.n) || 0));
    if (cur && can.has(String(cur.lm))) return {lm: String(cur.lm), n};
    const key = `shade|${uid}|${world.island}|${i}|${n}`;
    return {lm: drawShade(pool, seedOf(key)), n};
  });
  const want = pool.find((x) => `l:${x.m.plot.id}` === wish)?.m.plot.id;
  if (want && !row.some((x) => x.lm === want)) {
    /* 依頼の名所が漂っていなければ、1つがそれに替わる（どの枠かは名所で決まり、撮り損ねても次もそこに出る） */
    const i = seedOf(`wish|${uid}|${world.island}|${want}`) % row.length;
    row[i] = {lm: want, n: row[i].n + 1};
  }
  return row;
}

/**
 * **影の見え方。** 撮れる名所が1つしか無い型は、型から正体が分かってしまうので、型の決まらない影
 * （`any`。画面が、崩れた形を何通りか描き分ける）で返す。別の型の形で返さない（城に見えて階段が出ると、うそになる）。
 * 大きさも、霧の具合で1段ずれることがある。だから手がかりは「たぶん」までで、答えにはならない。
 * @param {Shade4} x 影
 * @param {number} i 枠の番号
 * @param {Pool4} pool いま撮れる名所
 * @param {string} uid 本人
 * @param {Life4 | null} s 書類（もう撮った光の印に読む）
 * @return {ShadeView4} 見え方
 */
export function shadeView(
  x: Shade4,
  i: number,
  pool: Pool4,
  uid: string,
  s: Life4 | null = null,
): ShadeView4 {
  /* 名所を種に混ぜない（混ぜると、同じ名所の影がいつも同じ見え方になる） */
  const r = rng(seedOf(`look|${uid}|${i}|${x.n}`));
  const [form, tall] = buildOf(x.lm);
  const alike = pool.filter((p) => buildOf(p.m.plot.id)[0] === form).length;
  const [sr, kr, xr, yr] = [r(), r(), r(), r()];
  const drift = sr < 0.2 ? -1 : sr < 0.4 ? 1 : 0;
  const rare = landmarkOf(x.lm)?.rarity ?? "common";
  const [bx, by] = BERTHS4[i % BERTHS4.length];
  return {
    i,
    n: x.n,
    size: Math.min(3, Math.max(1, tall + drift)),
    /* 撮れる名所が1つだけなら、形を隠しても何も守れない（どの影もその名所）。その形で見せる */
    form: alike > 1 || pool.length === 1 ? form : "any",
    kira: rare === "rare" ? 2 : rare === "uncommon" && kr < 0.5 ? 1 : 0,
    x: Math.round((bx + (xr * 2 - 1) * BERTH_DX) * 1000) / 1000,
    y: Math.round(Math.min(1, Math.max(0,
      by + (yr * 2 - 1) * BERTH_DY)) * 1000) / 1000,
    far: farOf4(i),
    light: lightOf4(i),
    ...(s && pool.length === 1 && shotLights4(s, x.lm).includes(lightOf4(i)) ?
      {had: true as const} : {}),
  };
}

/* ======================================================= 判定の幅（K-40） */

/**
 * 標準正規分布の逆関数（Acklam の式。相対の誤差 1.2e-9 まで）。
 * @param {number} p 0 より大きく 1 より小さい割合
 * @return {number} z
 */
export function normInv(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687,
    138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866,
    66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838,
    -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996,
    3.754408661907416];
  const lo = 0.02425;
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  if (p < lo || p > 1 - lo) {
    const q = Math.sqrt(-2 * Math.log(p < lo ? p : 1 - p));
    const x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q +
      c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    return p < lo ? x : -x;
  }
  const q = p - 0.5;
  const r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r +
    a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) *
    r + 1);
}

/**
 * 1回の当たりの割合（K-40。試算の `shotStar` の p。ふつうの腕前のとき）。
 * @param {number} lv 名所写真家の習熟度
 * @param {Far4} far 選んだ影の遠さ
 * @return {number} 割合
 */
export function hitRate(lv: number, far: Far4 = 0): number {
  const c = K["K-40"];
  return Math.min(K["K-79"].hitMax,
    (c.hitBase + c.hitPerLevel * (Math.max(1, lv) - 1)) *
      (1 - K["K-79"].far.hit * far));
}

/**
 * 当たったときの星の分布（K-40 の `starDist` を、習熟度で高い星へ寄せる。試算の `shotStar` と同じ）。
 * @param {number} lv 名所写真家の習熟度
 * @return {number[]} 星1〜星5 の割合
 */
export function starDist4(lv: number): number[] {
  const c = K["K-40"];
  const d = c.starDist.slice();
  const up = c.highPerLevel * (Math.max(1, lv) - 1);
  d[3] += up;
  d[4] += up;
  d[0] -= 2 * up;
  return d;
}

/**
 * カメラの速さ（K-40: Lv1 の `cameraSpeed` を、習熟度が1つ上がるごとに `cameraSlowPerLevel` ずつ遅くする。
 * Lv1 の速さの `minRate` より遅くしない。試作の `camSpeed` と同じ）。
 * @param {number} lv 名所写真家の習熟度
 * @param {Far4} far 選んだ影の遠さ（沖ほど、同じ手ぶれが大きく見える）
 * @return {number} 速さ（通り道の時間 ÷ 遊んでいる時間）
 */
export function camSpeed4(lv: number, far: Far4 = 0): number {
  const c = K["K-40"];
  const way = 1 + K["K-79"].far.speed * far;
  return c.cameraSpeed * way * Math.max(K["K-79"].minRate,
    1 - c.cameraSlowPerLevel * (Math.max(1, lv) - 1));
}

/** 判定の幅（ms。`bands[k-1]` は「星 k 以上」の片側の幅。`bands[0]` が当たりの幅） */
export type Widths4 = {bands: number[]};

/**
 * **判定の幅**（K-40 と、ふつうの腕前のずれ `skillSdMs` から）。
 * @param {number} lv 名所写真家の習熟度
 * @param {Far4} far 選んだ影の遠さ（「星 k 以上」の割合を 1 − high × 遠さ 乗する。沖ほど高い星へ寄る）
 * @return {Widths4} 幅
 */
export function widths4(lv: number, far: Far4 = 0): Widths4 {
  const p = hitRate(lv, far);
  const up = 1 - K["K-79"].far.high * far;
  const d = starDist4(lv);
  const sd = K["K-79"].skillSdMs;
  const bands: number[] = [];
  let tail = 1;
  for (let k = 0; k < d.length; k++) {
    bands.push(sd * normInv((1 + p * Math.pow(Math.max(0, tail), up)) / 2));
    tail -= d[k];
  }
  return {bands};
}

/* ======================================================= カメラの通り道 */

/**
 * 通り道の値（始めたときにサーバーの種で決め、画面にもそのまま返す。判定の幅は入れない）。
 *
 * 通り道の時間 s = t ÷ 1000 × `speed`（t は遊んでいる時間の ms）。枠の真ん中は
 * `target + swing × sin(π (s − first) ÷ period) × (cos θ, sin θ) × frame`
 * に細かい手ぶれを足した点で、
 * θ = `theta0 + spin × s`。s = first + k × period（k = 0, 1, 2, …）で必ず対象の真ん中を通る。
 */
export type Cam4 = {
  speed: number;
  period: number;
  first: number;
  theta0: number;
  spin: number;
  target: {x: number; y: number};
  /** 細かい手ぶれ（x と y の振動数・位相） */
  jit: {fx: number; fy: number; px: number; py: number};
};

/**
 * 通り過ぎの周期（通り道の時間）。当たりの縁（ずれ = 当たりの幅）で、枠と対象の離れがちょうど `hitR` になる長さ。
 * @param {number} lv 名所写真家の習熟度
 * @param {Far4} far 選んだ影の遠さ
 * @return {number} 周期
 */
export function periodOf(lv: number, far: Far4 = 0): number {
  const half = widths4(lv, far).bands[0] / 1000 * camSpeed4(lv, far);
  return Math.PI * half /
    Math.asin(Math.min(1, K["K-79"].hitR / (2 * K["K-79"].swing)));
}

/**
 * 通り道を決める。
 * @param {Function} r 乱数
 * @param {number} lv 名所写真家の習熟度
 * @param {Far4} far 選んだ影の遠さ
 * @return {Cam4} 通り道
 */
export function makeCam(r: () => number, lv: number, far: Far4 = 0): Cam4 {
  const period = periodOf(lv, far);
  return {
    speed: camSpeed4(lv, far),
    period,
    first: period * (0.45 + 0.45 * r()),
    theta0: r() * Math.PI * 2,
    spin: (r() < 0.5 ? -1 : 1) * Math.PI * 2 * (0.07 + 0.04 * r()),
    target: {x: 0.38 + r() * 0.24, y: 0.42 + r() * 0.16},
    jit: {fx: 2.9 * (0.9 + r() * 0.2), fy: 3.4 * (0.9 + r() * 0.2),
      px: r() * Math.PI * 2, py: r() * Math.PI * 2},
  };
}

/**
 * 枠の真ん中（見える範囲の 0〜1。画面の `photoCam.ts` の `camAt` と同じ式。自己テスト CAM が突き合わせる）。
 * @param {Cam4} c 通り道
 * @param {number} t 遊んでいる時間（ms）
 * @return {{x: number, y: number}} 枠の真ん中
 */
export function camAt(c: Cam4, t: number): {x: number; y: number} {
  const s = t / 1000 * c.speed;
  const F = K["K-79"].frame;
  const m = K["K-79"].swing * Math.sin(Math.PI * (s - c.first) / c.period);
  const th = c.theta0 + c.spin * s;
  const j = K["K-79"].jitter;
  return {
    x: c.target.x + (m * Math.cos(th) +
      j * Math.sin(2 * Math.PI * c.jit.fx * s + c.jit.px)) * F.w,
    y: c.target.y + (m * Math.sin(th) +
      j * Math.sin(2 * Math.PI * c.jit.fy * s + c.jit.py)) * F.h,
  };
}

/**
 * 押した時刻にいちばん近い「通り過ぎ」の時刻（遊んでいる時間の ms）。
 * @param {Cam4} c 通り道
 * @param {number} t 押した時刻（ms）
 * @return {number} 通り過ぎの時刻（ms）
 */
export function passAt(c: Cam4, t: number): number {
  const s = t / 1000 * c.speed;
  const k = Math.max(0, Math.round((s - c.first) / c.period));
  return (c.first + k * c.period) / c.speed * 1000;
}

/**
 * **1回の判定**（星。外れは 0）。始めたときの習熟度の上限で頭打ち。
 * @param {Widths4} w 判定の幅
 * @param {number} cap 星の上限
 * @param {number} dt 押した時刻と通り過ぎのずれ（ms）
 * @return {number} 星（外れは 0）
 */
export function shotStar4(w: Widths4, cap: number, dt: number): number {
  const d = Math.abs(dt);
  let star = 0;
  for (let k = 0; k < w.bands.length; k++) if (d <= w.bands[k]) star = k + 1;
  return Math.min(star, cap);
}

/* ======================================================= 1回の中身 */

/** `play.photo.plan` の形（表1-7。`lm` と `w` は画面に返さない） */
export type PhotoPlan = {
  /** 撮る対象の名所（返さない） */
  lm: string;
  /** 影の大きさ（1〜3） */
  size: number;
  /** 選んだ影の見え方（影を選べる前に始めた1回には無い） */
  shade: ShadeView4 | null;
  /** 始めたときの名所写真家の習熟度 */
  lv: number;
  /** 星の上限（K-52） */
  cap: number;
  cam: Cam4;
  /** 判定の幅（返さない） */
  w: Widths4;
};

/**
 * 1回の中身を読む（形が崩れていても投げない）。
 * @param {Play4} p 1回
 * @return {PhotoPlan} 中身
 */
export function planOf(p: Play4): PhotoPlan {
  const x = p.plan as Partial<PhotoPlan>;
  const bands = x.w?.bands;
  return {
    lm: String(x.lm ?? ""),
    size: Number(x.size) || 1,
    shade: x.shade ?? null,
    lv: Number(x.lv) || 1,
    cap: Number(x.cap) || 1,
    cam: x.cam as Cam4,
    w: {bands: Array.isArray(bands) ? bands.map(Number) : []},
  };
}

/* ======================================================= 始める */

/**
 * 名所写真家の習熟度。
 * @param {Life4} s 書類
 * @return {number} レベル
 */
export function photoLevel(s: Life4): number {
  return hobbyLevel4(s, "photo");
}

/**
 * 撮影の機会の置き場（機会の番号 → 使った時刻）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @return {Record<string, number>} 置き場
 */
function shotsOf(s: Life4, island: string): Record<string, number> {
  const m = s.local?.[island]?.shots;
  return m && typeof m === "object" ? m : {};
}

/**
 * 次の撮影の機会が戻る時刻（全部使えるなら null）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {number} now いま
 * @return {number | null} 時刻
 */
export function shotsNextAt4(s: Life4, island: string, now: number):
  number | null {
  return mapState(shotsOf(s, island), sizeOf("shot"), recoverMs("shot"), now)
    .nextAt;
}

/**
 * **撮影を始める**（V-C06-2・V-C07-2・V-D04-3）。終えていない1回があれば、その続き（何も使わない）。
 * 新しい1回は、名所 → 1日に始めた回数（K-63）→ スタミナ → 選んだ影 → 空いた機会 の順に見て、機会を使い、
 * 最後にスタミナを1度払う（`beginPaid`）。断るときは何も変えない。漂っている影は、ここで書類に置く
 * （次に読むときも同じ影になる）。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @param {number} seed サーバーの種（通り道を決める。画面に返さない）
 * @param {string} op 操作の番号（1回の番号にする）
 * @param {string} uid 本人
 * @param {number | null} shade 選んだ影の枠の番号（影を選べる前の画面は送らない。null なら依頼の名所の影、
 *   無ければいちばん先の枠）
 * @param {string | null} wish 望む名所（`l:<名所>`。撮れる名所なら、漂う影のどれか1つが必ずそれになる。V-G02-9）
 * @return {{play: Play4, resumed: boolean} | {why: string}} 1回か、断る理由
 */
export function startPhoto(
  s: Life4,
  world: World4,
  now: number,
  seed: number,
  op: string,
  uid = "",
  shade: number | null = null,
  wish: string | null = null,
): {play: Play4; resumed: boolean} | {why: WhyOf4<"photo.start">} {
  if (!s.play?.photo && !builtOf(world).length) return {why: "no-landmark"};
  type Why = "no-chance" | "no-landmark" | "no-target";
  return beginPaid<Why>(s, "photo", "photo", now, () => {
    const lv = photoLevel(s);
    const pool = landmarkPool4(world, lv, unveiledOf4(s, world));
    if (!pool.length) return {why: "no-landmark"};
    const shades = shadesOf4(s, world, uid, pool, wish);
    const asked = shades.findIndex((x) => `l:${x.lm}` === wish);
    const at = shade ?? Math.max(0, asked);
    const mine = shades[at];
    if (!mine) return {why: "no-target"};
    const ms = recoverMs("shot");
    const size = sizeOf("shot");
    if (mapState(shotsOf(s, world.island), size, ms, now).free <= 0) {
      return {why: "no-chance"};
    }
    const cam = makeCam(rng(seed >>> 0), lv, farOf4(at));
    /* なにこれオーディオガイド（V-D04-3）が効いていれば、機会は減らない */
    let chance = "guide";
    const l = localOf(s, world.island);
    l.shade = Object.fromEntries(shades.map((x, i) => [String(i), x]));
    if (!spendBuff(s, "nanikore")) {
      const shots = {...shotsOf(s, world.island)};
      chance = takeFromMap(shots, size, ms, now) ?? "";
      l.shots = shots;
    }
    const look = shadeView(mine, at, pool, uid);
    const plan: PhotoPlan = {lm: mine.lm, size: look.size, shade: look, lv,
      cap: starCap(lv), cam, w: widths4(lv, look.far)};
    return {id: op, seed: seed >>> 0, plan, paid: {chance}};
  });
}

/* ======================================================= 撮る */

/**
 * 押した時刻を読む（0 以上の整数 ms）。形が違えば null。
 * @param {unknown} t 押した時刻
 * @return {number | null} ms
 */
export function parseShotT(t: unknown): number | null {
  return typeof t === "number" && Number.isInteger(t) && t >= 0 &&
    t <= 86_400_000 ? t : null;
}

/**
 * **1回撮る**（V-C06-3・V-C06-5）。押した時刻の言い分は、前の回から `freezeMs` 以上あとで、始めてからの時間 +
 * `netMs` 以内のときだけ受ける。判定の済んだ回の2度目は、前の判定を返すだけ。
 * @param {Life4} s 書類（書き換える）
 * @param {number} i 回の番号（0 から）
 * @param {number} t 押した時刻（遊んでいる時間の ms）
 * @param {number} now いま
 * @return {StepOut} 結果（判定は外れが `miss`、当たりは星の字）
 */
export function shootPhoto(
  s: Life4,
  i: number,
  t: number,
  now: number,
): StepOut {
  const p = s.play?.photo;
  if (!p) return {why: "no-play"};
  if (i === p.steps.length) {
    const prev = p.steps.length ?
      Number((p.steps[p.steps.length - 1].input as {t?: unknown})?.t) : null;
    if (prev !== null && !(t >= prev + K["K-79"].freezeMs)) {
      return {why: "bad-request"};
    }
    if (t > now - p.startedAt + K["K-79"].netMs) return {why: "bad-request"};
  }
  return stepPlay(s, "photo", i, {t}, now, SHOTS4, (plan, _i, input) => {
    const pl = planOf({...p, plan});
    if (!pl.cam || pl.w.bands.length < 1) return null;
    const tt = (input as {t: number}).t;
    const star = shotStar4(pl.w, pl.cap, tt - passAt(pl.cam, tt));
    return star > 0 ? String(star) : "miss";
  });
}

/* ======================================================= 終える */

/** 明かす名所（撮れたときだけ。V-C06-4） */
export type LandmarkView4 = {
  id: string;
  name: string;
  country: string;
  /** 見た日（`YYYY-MM-DD`） */
  date: string;
  videoId: string;
  /** 映った時刻（秒） */
  t: number;
  memory: string;
  article: string;
  /** 写真（あやと島カードの写真か、建った姿の絵） */
  photo: string;
  /** `photo` があやと島カードの写真か */
  card: boolean;
  rarity: Rarity4;
};

/**
 * 明かす名所の形。
 * @param {Landmark4} m 名所
 * @return {LandmarkView4} 形
 */
export function landmarkView(m: Landmark4): LandmarkView4 {
  const card = PHOTO_CARD4[m.plot.id];
  return {id: m.plot.id, name: m.plot.name, country: m.plot.country,
    date: m.plot.seen.date, videoId: m.plot.seen.videoId,
    t: Number(m.plot.seen.t) || 0, memory: m.plot.memory,
    article: m.plot.article,
    photo: card ?? `/game/lo/plot/${m.plot.id}-built.webp`, card: !!card,
    rarity: m.rarity};
}

/** 撮れた結果 */
export type Shot4 = {
  /** いちばん良い星（3回とも外れなら 0） */
  star: number;
  /** 持ち物の鍵（撮れなければ null） */
  item: string | null;
  xp: number;
  first: boolean;
  /** 明かす名所（撮れなければ null） */
  landmark: LandmarkView4 | null;
  /** 撮れた光と、その名所でこれまでに撮った光（今回の分を入れる）。影を選べる前に始めた1回と、外れには無い */
  light?: Light4;
  lights?: Light4[];
};

/**
 * 写真素材の鍵（表1-4: `f:<名所>:<星>`）。
 * @param {string} lm 名所
 * @param {number} star 星
 * @return {string} 鍵
 */
export function photoKey(lm: string, star: number): string {
  return `f:${lm}:${star}`;
}

/**
 * 経験値（K-41: `base + perStar × (星 − 1)`。初めての名所は K-55 を足す。試算の `doPhoto` と同じ）。
 * @param {number} star 星
 * @param {boolean} first 初めての名所か
 * @return {number} 経験値
 */
export function photoXp(star: number, first: boolean): number {
  const x = K["K-41"];
  return x.base + x.perStar * (star - 1) + (first ? dexBonus() : 0);
}

/**
 * 撮った影の枠に、次の影を湧かせる。影を1度も書いていない書類（影を選べる前に始めた1回）には何もしない。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {number} i 枠の番号
 * @param {number} seed サーバーの種
 */
function nextShade(s: Life4, world: World4, i: number, seed: number): void {
  const l = localOf(s, world.island);
  const cur = l.shade?.[String(i)];
  if (!cur) return;
  const pool = landmarkPool4(world, photoLevel(s), unveiledOf4(s, world));
  l.shade = {...l.shade, [String(i)]: {
    lm: pool.length ? drawShade(pool, seed ^ 0x5bd1e995) : cur.lm,
    n: (Number(cur.n) || 0) + 1}};
}

/**
 * **撮影を終える**（V-C06-4・V-C06-10・V-C06-12）。3回撮っていなければ断る。撮れても外れても、撮った影は去り、
 * 同じ枠に次の影が湧く（V-C06-2）。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @param {number} seed サーバーの種（次の影を引く。画面に返さない）
 * @return {Shot4 | {why: string}} 結果か、断る理由
 */
export function finishPhoto(
  s: Life4,
  world: World4,
  now: number,
  seed: number,
): Shot4 | {why: WhyOf4<"photo.finish">} {
  const island = world.island;
  const p = s.play?.photo;
  if (!p) return {why: "no-play"};
  if (p.steps.length < SHOTS4) return {why: "not-done"};
  const plan = planOf(p);
  const star = Math.min(plan.cap,
    Math.max(0, ...p.steps.map((x) => Number(x.judge) || 0)));
  endPlay(s, "photo");
  nextShade(s, world, plan.shade?.i ?? 0, seed);
  const m = landmarkOf(plan.lm);
  if (star <= 0 || !m) {
    return {star: 0, item: null, xp: 0, first: false, landmark: null};
  }
  const item = photoKey(m.plot.id, star);
  addItem4(s, island, item, 1, now);
  const key = `l:${m.plot.id}`;
  /* 図鑑と最高品質の入口は `book.ts` の1本（段10） */
  const first = firstDex(s, key, now, star);
  /* 経験値の入口は趣味の習熟度の部品の1本（`mastery.ts`。段4） */
  const xp = gainHobbyXp(s, "photo", photoXp(star, first)).xp;
  /* 選んだ影の光を、名所ごとに1度ずつ残す（V-C06-2） */
  const light = plan.shade ? lightOf4(plan.shade.i) : undefined;
  if (light && !shotLights4(s, m.plot.id).includes(light)) {
    s.lights = {...s.lights, [m.plot.id]:
      [...shotLights4(s, m.plot.id), light]};
  }
  return {star, item, xp, first, landmark: landmarkView(m),
    ...(light ? {light, lights: shotLights4(s, m.plot.id)} : {})};
}

/* ======================================================= 画面に返す形 */

/** 画面に返す1回（撮る対象の名所・判定の幅・種は返さない） */
export type PhotoPlayView4 = {
  id: string;
  startedAt: number;
  /** 影の大きさ（1〜3） */
  size: number;
  /** 選んだ影の見え方（影を選べる前に始めた1回には無い） */
  shade: ShadeView4 | null;
  /** 撮る回数 */
  total: number;
  cam: Cam4;
  /** 撮った回（`star` は外れなら null） */
  shots: {i: number; t: number; star: number | null}[];
};

/** 画面に返す名所写真家の欄 */
export type PhotoView4 = {
  open: boolean;
  level: number;
  /** 星の上限 */
  cap: number;
  /** 撮影で使うスタミナ（K-12） */
  cost: number;
  canPay: boolean;
  /** 島に名所が建っているか（建っていなければ展望台で撮れない。V-C06-2） */
  ready: boolean;
  /** いまの習熟度で撮れる名所の数 */
  pool: number;
  /** 建った名所の布の様子（本人ごと。布を外すと物語が始まる。V-F01-1） */
  veils: Veil4[];
  /**
   * 霧の中の影（V-C06-2。撮っている影は除く。撮れる名所が無ければ空）。何の名所かは返さない
   */
  shades: ShadeView4[];
  /**
   * 撮影の機会（V-C07-1）。`backs` は使った機会がそれぞれ戻る時刻（早い順）、`everyMs` は1つが戻るまでの長さ
   * （消えたランタンが、戻る時間をかけて明るくなる。V-C07-3）
   */
  chances: {free: number; size: number; nextAt: number | null;
    backs: number[]; everyMs: number};
  /** なにこれオーディオガイドの残りの回数（効いていなければ 0） */
  guide: number;
  /** その日にあと何回始められるか（K-63） */
  playsLeft: number;
  /** 見た目の決まり（枠の大きさ・振れ幅・撮ったあとの間） */
  look: {frame: {w: number; h: number}; swing: number; jitter: number;
    freezeMs: number};
  /** 図鑑に載った名所の数 */
  dex: number;
  play: PhotoPlayView4 | null;
};

/**
 * 画面に返す1回。
 * @param {Play4} p 1回
 * @return {PhotoPlayView4} 形
 */
function playView(p: Play4): PhotoPlayView4 {
  const plan = planOf(p);
  return {
    id: p.id,
    startedAt: p.startedAt,
    size: plan.size,
    shade: plan.shade,
    total: SHOTS4,
    cam: plan.cam,
    shots: p.steps.map((x) => ({i: x.i,
      t: Number((x.input as {t?: unknown})?.t) || 0,
      star: Number(x.judge) > 0 ? Number(x.judge) : null})),
  };
}

/**
 * **画面に返す名所写真家の欄**（影と撮っている名所の正体・判定の幅・種は返さない）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @param {string} uid 本人
 * @param {string | null} wish 望む名所（`l:<名所>`。`startPhoto` と同じもの）
 * @return {PhotoView4} 形
 */
export function photoView(
  s: Life4,
  world: World4,
  now: number,
  uid = "",
  wish: string | null = null,
): PhotoView4 {
  const lv = photoLevel(s);
  const ms = recoverMs("shot");
  const used = shotsOf(s, world.island);
  const st = mapState(used, sizeOf("shot"), ms, now);
  const p = s.play?.photo;
  const pool = landmarkPool4(world, lv, unveiledOf4(s, world));
  const busy = p ? planOf(p).shade?.i ?? -1 : -1;
  return {
    open: !!s.hobbies?.photo,
    level: lv,
    cap: starCap(lv),
    cost: staminaCost("photo"),
    canPay: canPay(s, "photo", now),
    ready: builtOf(world).length > 0,
    pool: pool.length,
    veils: veilsOf4(s, world),
    shades: s.hobbies?.photo ? shadesOf4(s, world, uid, pool, wish)
      .map((x, i): ShadeView4 => shadeView(x, i, pool, uid, s))
      .filter((x) => x.i !== busy) : [],
    chances: {free: st.free, size: sizeOf("shot"), nextAt: st.nextAt,
      backs: Array.from({length: sizeOf("shot")},
        (_, i) => (Number(used[String(i)]) || 0) + ms)
        .filter((t) => t > now).sort((a, b) => a - b),
      everyMs: ms},
    guide: audioGuideLeft(s),
    playsLeft: playsLeft(s, now),
    look: {frame: {...K["K-79"].frame}, swing: K["K-79"].swing,
      jitter: K["K-79"].jitter, freezeMs: K["K-79"].freezeMs},
    dex: Object.keys(s.dex ?? {}).filter((k) => k.startsWith("l:")).length,
    play: p ? playView(p) : null,
  };
}
