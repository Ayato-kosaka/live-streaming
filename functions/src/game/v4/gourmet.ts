/**
 * 島のくらし Ver.4 の**美食家**（`docs/island-game-v4.md` 12章
 * V-C04-1〜V-C04-10・V-C05-1〜V-C05-11、16章 V-C10-2 の美食家の行・18章 V-E01-4。段6。#1767）。
 *
 * ## 1回の流れ（V-X08-2: 始める・段ごとに送る・終える の3つの操作。どれも1操作1取引）
 *
 * 1. **入る**（`enterShop`）: 飲食店街の「空きあり」の席を1つ選ぶ。入店は無料で、コイン・食材を使わない。
 *    スタミナを K-12 の `dine` だけ使い、その席を使ったことにする（V-C04-5）。
 *    `stamina.ts` の `beginPaid` で**新しい1回のときだけ1度払う**。終えていない1回があれば、
 *    どの席を押しても同じ1回の続きになる（V-X08-4）
 * 2. **答える**（`answerQ`）: 1問ずつ、選んだ項目の番号だけを送る。判定はここ（V-C05-11）。判定の済んだ問いは
 *    `play.ts` の `stepPlay` が保ち、同じ問いの2度目は前の判定を返すだけ（V-C04-6・V-X08-4）
 * 3. **終える**（`finishMeal`）: 合計の点から星を決め（K-35。習熟度の星の上限 K-52 で頭打ち）、動画素材
 *    `v:<料理>:<星>` を1つ・図鑑の外食 `o:<料理>` と最高品質・美食家の経験値（K-38。初めての料理は K-55 を足す）を
 *    同じ取引で付ける（V-C04-7・V-C04-9・VM-10）。全部まちがえても星1（V-C05-4）
 *
 * ## 正しい項目はサーバーだけが持つ（V-C05-11・V-X08-1）
 *
 * 問いと選択肢の並び・正しい項目は、入ったときにサーバーの種（`Ctx4.seed`）で決めて `play.gourmet.plan` に置く
 * （表1-7。画面に返さない）。画面に返すのは、いま出す問いの字と選択肢の字だけ（`gourmetView`）。
 * 正しい項目の番号は、**その問いを答えて判定したあとにだけ**返す（「先に渡さない」。答え合わせの見せ方のため）。
 * 在庫は `quiz.gen.ts`（島の画面の写し `quizStock.ts` から、道具 `functions/tools/v4quiz.mjs` で
 * 写したもの）。
 *
 * ## 空席と出会い（V-C04-2〜V-C04-4・V-C04-10）
 *
 * - 空席は本人だけのもの（`local.{島}.seats`。飲食店街 → 席の番号の順に、使った時刻）。1席ずつ K-15 の分のあとに戻る
 * - 席に出る店と料理は、**その席が戻った時刻・本人・席**の種で、いまの習熟度で出会える料理から K-37 の重みで引く。
 *   開き直しても変わらない。まだ戻っていない席は「準備中」と戻る時刻だけを返し、何が出るかは返さない
 * - **受け取って、まだ食べていない料理は、空いた席に先に出す**（`freshDishes4`）。珍しい料理（重み 1）は、レシピ屋で買って
 *   物語を終えても抽選で外れつづけ、「買ったのにどこにも出ない」になっていた（利用者の付箋 2026-12-22）
 * - **席に1度出た料理は、その席を使うまで変えない**（`seatDish`・`holdSeats4`。決めた料理を書類に席ごとに持つ）。前は
 *   空いた席だけを相手に毎回引き直していたので、片方の席に入ると、もう片方の席の店が別の料理に入れ替わった
 * - 引く料理は在庫が K-36 の下限に届いたものだけ（V-C05-8）。出る料理を時刻・天候で変えない（V-C04-10）
 * - **席が島のどこに開くか**（`at`。その料理の店か、街のあちこちの屋台の置き場。V-C04-11・`seatPlaces4`）も口が決める。
 *   どの店が開いているかを画面が先に言わず、歩いて見つける形にするため、席の数・料理・戻る時間は変えずに、出る所だけを散らす
 * - なに食べよ（`buff.ts`。段11）が効いているあいだは、入った席を「戻る時間ぶん前に使った」と書く。席はすぐ空き、
 *   戻った時刻（入った時刻）の種で次の店が出る（V-D04-4）。習熟度で出会える料理の外は出さない（V-D04-6）
 *
 * 数値の試算（`tools/game/v4sim/sim.mjs` の `doDine`・`dishPool`・`quizStar`）と同じ式。突き合わせは
 * `functions/selftest/game_v4_gourmet_selftest.mjs` の SIM-1〜SIM-3。
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {addItem4, localOf} from "./bag";
import {firstDex} from "./book";
import {spendBuff} from "./buff";
import {CHAPTERS4} from "./chapter";
import {recoverMs, slotWait} from "./cooldown";
import {day4} from "./day";
import {K} from "./k.gen";
import {itemDone4, storyId4} from "./items";
import {dexBonus, gainHobbyXp, hobbyLevel4} from "./mastery";
import {endPlay, stepPlay, type StepOut} from "./play";
import {
  QUIZ_DISHES4,
  QUIZ_STOCK4,
  type QuizDish4,
  type QuizQ4,
} from "./quiz.gen";
import {beginPaid, canPay, staminaCost} from "./stamina";
import {rng, seedOf} from "./seed";
import {type Life4, type Local4, type Play4} from "./shape";
import {type WhyOf4} from "./why4";

/* ======================================================= 店と料理の表 */

/** 希少度（K-37 の鍵） */
export type Rarity4 = "common" | "uncommon" | "rare";
export const RARITIES4: readonly Rarity4[] = ["common", "uncommon", "rare"];

/**
 * 飲食店街（V-D05-2。章の島の地区ごとに1つ。数は K-15 の `streets`）。`island` はその通りの在る章の島で、
 * 無ければ最初の章の島（`chapter.ts` の `CHAPTERS4` の頭。バルカン）。前の章の通りは次の章の島に出さない
 * （V-G04-4。`streetsOf4`）
 */
export type Street4 = {
  id: string;
  name: string;
  cities: readonly string[];
  island?: string;
};

/**
 * **飲食店街と、そこに入る街**（暫定の表。島の地区の配置の段〈14段目〉で地区の名前と組みを決め直す）。
 *
 * 章（バルカン）で回った街を、旅の順に K-15 の数（3）に分けた: アルバニア・北マケドニア・ブルガリアとルーマニア。
 * 在庫の料理（`quiz.gen.ts`）は、`city` でどれか1つの通りに入る（入らない料理は自己テストが落とす）
 */
export const STREETS4: readonly Street4[] = [
  {id: "s1", name: "ティラナの通り", cities: ["ティラナ"]},
  {id: "s2", name: "スコピエの通り", cities: ["スコピエ"]},
  {id: "s3", name: "ソフィアとブカレストの通り", cities: ["ソフィア", "ブカレスト"]},
];

/**
 * **店と料理の希少度**（暫定の表。V-C04-3・V-C04-4・V-E02-1）。
 *
 * 各通りに珍しい店を1つ、残りを普通とやや珍しいに半分ずつ（普通を多めに）置いた（試算の仮の中身の割合
 * 普通3・やや珍しい2・珍しい1 に寄せた）。どれを珍しくするかは**食べた日付と関係なく**、料理の id の種
 * （`seed.ts` の `seedOf`）の順で決めた。新しい店を古い店の上位互換にしないため（V-E02-3 に倣う）。
 * 料理を足すときは、この表に1行足す（無い料理は店に出ない。自己テストが落とす）
 *
 * **例外: スフラキは普通。** 美食家の章の始まりに章が渡す料理（`content4.ts` の `CHAPTER_ITEMS4.dish`）で、
 * 美食家を開いたばかりの習熟度1（K-37 の `unlockLv` で普通だけ）で席に出ないと、最初の食事に進めない。
 * 種の順ではやや珍しいだったので、同じ通りの普通（ミートボールのスープ）と入れ替えた（通りごとの数は変えない。
 * V-D06-5・決定の記録 0094）
 */
export const RARITY4: Readonly<Record<string, Rarity4>> = {
  "qofte": "uncommon",
  "sufllaqe": "common",
  "byrek": "rare",
  "leca-chorba": "common",
  "bakery": "common",
  "kebapi": "uncommon",
  "doner": "uncommon",
  "tavche": "rare",
  "sarmale": "common",
  "papanasi": "common",
  "mekitsa": "uncommon",
  "banitsa": "uncommon",
  "musaka": "rare",
};

/**
 * **その章の島の飲食店街**（V-G04-4。前の章の島の店は、その島を訪ねたときだけ出る）。
 * @param {string} island 章の島
 * @return {Street4[]} 飲食店街
 */
export function streetsOf4(island: string): Street4[] {
  const first = CHAPTERS4[0]?.id;
  return STREETS4.filter((st) => (st.island ?? first) === island);
}

/**
 * 料理を引く。
 * @param {string} id 料理
 * @param {QuizDish4[]} dishes 店と料理の一覧
 * @return {QuizDish4 | null} 料理
 */
export function dishOf(
  id: string,
  dishes: readonly QuizDish4[] = QUIZ_DISHES4,
): QuizDish4 | null {
  return dishes.find((d) => d.id === id) ?? null;
}

/**
 * 料理の入る飲食店街。
 * @param {QuizDish4} d 料理
 * @return {Street4 | null} 飲食店街
 */
export function streetOf(d: QuizDish4): Street4 | null {
  return STREETS4.find((s) => s.cities.includes(d.city)) ?? null;
}

/* ======================================================= 習熟度と星 */

/**
 * 美食家の習熟度（K-51 の表で読む。趣味の習熟度の部品 `mastery.ts` の1本）。
 * @param {Life4} s 書類
 * @return {number} レベル
 */
export function gourmetLevel(s: Life4): number {
  return hobbyLevel4(s, "gourmet");
}

/**
 * 星の上限（K-52。K-53 を超えない。V-E01-4）。
 * @param {number} lv 習熟度
 * @return {number} 上限
 */
export function starCapOf(lv: number): number {
  let cap = 1;
  for (const [at, c] of K["K-52"].capByLevel) if (lv >= at) cap = c;
  return Math.min(cap, K["K-53"]);
}

/**
 * **合計の点から星**（K-35。試算の `quizStar` と同じ区切り）。区切りは K-34 の満点（問題の数 × 正しい項目の数）
 * のときの値で、満点が違う1回は比で読む。いちばん低くて星1（V-C05-4）。習熟度の上限で頭打ち（V-C05-3）。
 * @param {number} pts 合計の点
 * @param {number} max その1回の満点
 * @param {number} lv 始めたときの習熟度
 * @return {number} 星
 */
export function quizStar4(pts: number, max: number, lv: number): number {
  const z = K["K-34"];
  const full = z.questions * z.correct;
  const scale = full > 0 && max > 0 ? max / full : 1;
  let star = 1;
  K["K-35"].starAt.forEach((at, i) => {
    if (pts >= at * scale - 1e-9) star = i + 1;
  });
  return Math.max(1, Math.min(star, starCapOf(lv)));
}

/**
 * 食事1回の美食家の経験値（K-38。図鑑に初めて載った料理は K-55 を足す。V-C04-9・V-C10-4）。
 * @param {number} star 星
 * @param {boolean} first 初めて記録した料理か
 * @return {number} 経験値
 */
export function dineXp(star: number, first: boolean): number {
  const x = K["K-38"];
  return x.base + x.perStar * (star - 1) + (first ? dexBonus() : 0);
}

/**
 * **編集所の1本の処理時間**（ms。K-44。美食家の習熟度で短くなる。V-B08-5・V-F03-1 の個人の能力）。
 * 試算の `editSec` と同じ式。編集所の段（8段目）は、1本を枠に入れたときの値をこの関数で読む。
 * @param {number} lv 美食家の習熟度（開いていない人は 1）
 * @return {number} 時間
 */
export function editMs4(lv: number): number {
  const e = K["K-44"];
  const cut = Math.min(e.cutMax, e.cutPerLevel * (Math.max(1, lv) - 1));
  return e.baseMin * 60_000 * (1 - cut);
}

/* ======================================================= 在庫 */

/** 視聴者さんを指す字（ハンドル・チャンネルの id。試作の `auditQuestion` と同じ見分け） */
const WHO = /@|UC[\w-]{20,}/;

/**
 * 出してよい問題か（V-C05-6・V-C05-7 の機械の検査: 根拠が在る・正しい項目と誤りの項目が K-34 の数だけ在る・
 * 選択肢が重ならない・ヒントが在る・視聴者さんを指す字が無い。試作の `auditQuestion` が通すものと同じ）。
 * @param {QuizQ4} q 問題
 * @return {boolean} 出してよいか
 */
export function usable(q: QuizQ4): boolean {
  const z = K["K-34"];
  const all = [...q.right, ...q.wrong];
  return q.src.length > 0 && q.src.every((x) => !!x.file && !!x.sec) &&
    q.right.length >= Math.max(1, z.correct) &&
    q.wrong.length >= Math.max(1, z.choices - z.correct) &&
    new Set(all).size === all.length && q.hint.trim().length > 0 &&
    ![q.q, q.hint, ...all].some((x) => WHO.test(x));
}

/** `usable` の答え（問題ごとに1回だけ調べる。在庫は配ったあと変わらない） */
const FIT = new WeakMap<QuizQ4, boolean>();

/**
 * 出してよい問題か（`usable` を問題ごとに1回だけ）。席の料理は操作のたびに読むので、前は毎回、在庫の全問の字を
 * 調べ直していた（2026-12-23。自己テストが 80 秒から 300 秒に延びて分かった）。
 * @param {QuizQ4} q 問題
 * @return {boolean} 出してよいか
 */
function fit(q: QuizQ4): boolean {
  let v = FIT.get(q);
  if (v === undefined) FIT.set(q, v = usable(q));
  return v;
}

/**
 * その料理の、出してよい問題。
 * @param {string} dish 料理
 * @param {QuizQ4[]} stock 在庫
 * @return {QuizQ4[]} 問題
 */
export function stockOf4(
  dish: string,
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
): QuizQ4[] {
  return stock.filter((q) => q.dish === dish && fit(q));
}

/**
 * 店に出してよい料理か（V-C05-8: 出してよい問題が K-36 の下限以上）。
 * @param {string} dish 料理
 * @param {QuizQ4[]} stock 在庫
 * @return {boolean} 出してよいか
 */
export function servable(
  dish: string,
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
): boolean {
  return stockOf4(dish, stock).length >= K["K-36"].minStock;
}

/* ======================================================= 出会い（K-37） */

/**
 * 出会いやすさの重み（K-37。試算の `dishPool` と同じ式）。まだ出会えない希少度は 0。
 * @param {Rarity4} rarity 希少度
 * @param {number} lv 美食家の習熟度
 * @return {number} 重み
 */
export function weightOf(rarity: Rarity4, lv: number): number {
  const g = K["K-37"];
  if (lv < g.unlockLv[rarity]) return 0;
  return g.weights[rarity] *
    (rarity === "rare" ? 1 + g.rarePerLevel * (lv - g.unlockLv.rare) : 1);
}

/** 引く対象1つ */
export type Pool4 = {d: QuizDish4; w: number};

/**
 * その飲食店街で、いまの習熟度で出会える店と料理と、その重み（V-C04-3・V-C04-4・V-C05-8）。
 * 時刻と天候は受け取らない（V-C04-10）。
 * @param {Street4} street 飲食店街
 * @param {number} lv 美食家の習熟度
 * @param {QuizDish4[]} dishes 店と料理の一覧
 * @param {QuizQ4[]} stock 在庫
 * @param {Set<string> | null} owned 持っている料理（null なら絞らない）
 * @return {Pool4[]} 引く対象
 */
export function poolOf(
  street: Street4,
  lv: number,
  dishes: readonly QuizDish4[] = QUIZ_DISHES4,
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
  owned: ReadonlySet<string> | null = null,
): Pool4[] {
  const out: Pool4[] = [];
  for (const d of dishes) {
    const r = RARITY4[d.id];
    if (!r || !street.cities.includes(d.city)) continue;
    /* 飲食店街に出るのは、レシピ屋で買って物語を終えた料理と、章が渡した料理だけ（V-C04-7。決定の記録 0092・0094） */
    if (owned && !owned.has(d.id)) continue;
    if (!servable(d.id, stock)) continue;
    const w = weightOf(r, lv);
    if (w > 0) out.push({d, w});
  }
  return out;
}

/**
 * **持っている料理**（レシピ屋で買って、物語 `dish:<料理>` を終えた料理。章が渡す料理〈スフラキ〉は、渡す手順が
 * 同じ終えた記録を書く。V-C04-7。決定の記録 0092・0094）。
 * @param {Life4} s 書類
 * @return {Set<string>} 料理
 */
export function ownedDishes4(s: Life4): Set<string> {
  return new Set(QUIZ_DISHES4.map((d) => d.id)
    .filter((id) => itemDone4(s, storyId4("dish", id))));
}

/**
 * **受け取って、まだ食べていない料理**（図鑑の外食 `o:<料理>` が無いもの）。その街の通りの空いた席に先に出す。
 * いま食べている1回の料理は入れない（入れると、その料理の席に入ったとたん、もう片方の席がその料理に替わる）。
 * @param {Life4} s 書類
 * @return {Set<string>} 料理
 */
export function freshDishes4(s: Life4): Set<string> {
  const eating = s.play?.gourmet ? planOf(s.play.gourmet).dish : "";
  return new Set([...ownedDishes4(s)]
    .filter((id) => id !== eating && !s.dex?.[`o:${id}`]));
}

/**
 * 重みで1つ選ぶ（試算の `pick` と同じ: 0 以上 1 未満の x を重みの合計に掛け、並びの頭から引いていく）。
 * @param {number[]} ws 重み
 * @param {number} x 0 以上 1 未満
 * @return {number} 選んだ番号
 */
export function pickIndex(ws: readonly number[], x: number): number {
  const tot = ws.reduce((a, w) => a + w, 0);
  let y = x * tot;
  for (let i = 0; i < ws.length; i++) {
    if (y < ws[i]) return i;
    y -= ws[i];
  }
  return ws.length - 1;
}

/* ======================================================= 空席（K-15） */

/**
 * 1席が戻るまでの時間（ms。K-15）。
 * @return {number} 時間
 */
export function seatMs(): number {
  return recoverMs("seat");
}

/**
 * 飲食店街ごとの席の数（K-15）。
 * @return {number} 数
 */
export function seatCount(): number {
  return K["K-15"].seatsPerStreet;
}

/**
 * 飲食店街の席ごとの、使った時刻（席の番号の順。使っていない席は 0）。
 * @param {Local4 | undefined} l 人×島の待ち
 * @param {string} street 飲食店街
 * @return {number[]} 時刻
 */
export function seatTimes(l: Local4 | undefined, street: string): number[] {
  const raw = l?.seats?.[street];
  const out: number[] = [];
  for (let i = 0; i < seatCount(); i++) {
    const t = Array.isArray(raw) ? raw[i] : undefined;
    out.push(typeof t === "number" && Number.isFinite(t) ? t : 0);
  }
  return out;
}

/**
 * 飲食店街の席ごとの、もう決まっている料理（席の番号の順。決まっていない席・使った席は空の字）。
 * @param {Local4 | undefined} l 人×島の待ち
 * @param {string} street 飲食店街
 * @return {string[]} 料理の id
 */
export function heldDishes(l: Local4 | undefined, street: string): string[] {
  const raw = l?.seatDish?.[street];
  return Array.from({length: seatCount()}, (_, i) => {
    const id = Array.isArray(raw) ? raw[i] : undefined;
    return typeof id === "string" ? id : "";
  });
}

/**
 * 席が戻った時刻（使っていない席は 0）。席に出る料理を引く種に入れる。
 * @param {number} usedAt 使った時刻
 * @return {number} 戻った時刻
 */
export function backAtOf(usedAt: number): number {
  return usedAt > 0 ? usedAt + seatMs() : 0;
}

/**
 * **席に出る店と料理**（V-C04-3）。その席が戻った時刻・本人・席から決まる種で引く（開き直しても変わらない）。
 * 出会える料理が無ければ null（準備中）。
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {Street4} street 飲食店街
 * @param {number} seat 席の番号
 * @param {number} backAt 席が戻った時刻
 * @param {number} lv 美食家の習熟度
 * @param {Set<string> | null} owned 持っている料理（null なら絞らない）
 * @return {QuizDish4 | null} 料理
 */
export function seatDish(
  island: string,
  uid: string,
  street: Street4,
  seat: number,
  backAt: number,
  lv: number,
  owned: ReadonlySet<string> | null = null,
): QuizDish4 | null {
  const pool = poolOf(street, lv, QUIZ_DISHES4, QUIZ_STOCK4, owned);
  return drawSeat(pool, island, uid, street, seat, backAt, new Set());
}

/**
 * 席1つの料理を引く。最初の数で重みから引き（`seatDish` と同じ）、その料理が `taken`（同じ通りで先に出ている料理）に
 * 在れば、同じ種の次の数で、`taken` に無い料理から引き直す。`taken` に無い料理が1つも無いときだけ、最初の料理のまま。
 * @param {Pool4[]} pool 引く対象
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {Street4} street 飲食店街
 * @param {number} seat 席の番号
 * @param {number} backAt 席が戻った時刻
 * @param {Set<string>} taken 同じ通りで先に出ている料理
 * @return {QuizDish4 | null} 料理
 */
function drawSeat(
  pool: readonly Pool4[],
  island: string,
  uid: string,
  street: Street4,
  seat: number,
  backAt: number,
  taken: ReadonlySet<string>,
): QuizDish4 | null {
  if (!pool.length) return null;
  const key = `gourmet:${island}:${uid}:${street.id}:${seat}:${backAt}`;
  const r = rng(seedOf(key));
  const first = pool[pickIndex(pool.map((p) => p.w), r())].d;
  if (!taken.has(first.id)) return first;
  const rest = pool.filter((p) => !taken.has(p.d.id));
  if (!rest.length) return first;
  return rest[pickIndex(rest.map((p) => p.w), r())].d;
}

/**
 * **飲食店街の席ごとの店と料理**（V-C04-3・K-15）。同じ通りの空いた席に、同じ料理を並べない（2席に同じ店が
 * 2枚並ぶと、選べるのが1つに見える）。空いた席を戻った時刻の早い順（同じなら席の番号の順）に引き、先の席に出た料理と
 * 重なった席だけ引き直す（重ならない席の料理は `seatDish` と同じ）。使っている席（戻る前）は null。
 *
 * **もう決まっている席（`held`）は、その料理のまま**動かさない（ほかの席に入った・席が戻った・レベルが上がった、で
 * 店を入れ替えない）。引き直すのは次の3つのときだけ:
 * - その料理が、もう出せない（在庫から外した。V-C05-9）
 * - 同じ通りの、先に決まった席と同じ料理で、ほかに出せる料理が増えた（1品しか持たないときに2席に並んだもの）
 * - 受け取って、まだ食べていない料理（`fresh`）が、どの空いた席にも出ていない（受け取った料理はかならず出す）
 *
 * 画面（`gourmetView`）と入る（`enterShop`）は、どちらも `seatsNow4` からここを読むので、画面に出た料理で入れる。
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {Street4} street 飲食店街
 * @param {number[]} times 席ごとの使った時刻（`seatTimes`）
 * @param {number} lv 美食家の習熟度
 * @param {number} now いま
 * @param {Set<string> | null} owned 持っている料理（null なら絞らない）
 * @param {Set<string> | null} fresh まだ食べていない料理（`freshDishes4`。空いた席に先に出す）
 * @param {string[]} held 席ごとの、もう決まっている料理（`heldDishes`）
 * @param {Set<string> | null} want 頼まれている料理（デイリーなど。`fresh` の次に、空いた席に先に出す）
 * @return {(QuizDish4 | null)[]} 席の番号の順の料理
 */
export function streetDishes(
  island: string,
  uid: string,
  street: Street4,
  times: readonly number[],
  lv: number,
  now: number,
  owned: ReadonlySet<string> | null = null,
  fresh: ReadonlySet<string> | null = null,
  held: readonly string[] = [],
  want: ReadonlySet<string> | null = null,
): (QuizDish4 | null)[] {
  const pool = poolOf(street, lv, QUIZ_DISHES4, QUIZ_STOCK4, owned);
  const ms = seatMs();
  const out: (QuizDish4 | null)[] = times.map(() => null);
  const taken = new Set<string>();
  const order = times
    .map((t, seat) => ({seat, t, back: backAtOf(t)}))
    .filter((o) => slotWait(o.t, ms, now) <= 0)
    .sort((a, b) => a.back - b.back || a.seat - b.seat);
  const put = (seat: number, d: QuizDish4 | null): void => {
    out[seat] = d;
    if (d) taken.add(d.id);
  };
  for (const o of order) {
    const d = pool.find((x) => x.d.id === held[o.seat])?.d;
    if (!d) continue;
    if (taken.has(d.id) && pool.some((x) => !taken.has(x.d.id))) continue;
    put(o.seat, d);
  }
  /* 先に出す料理: まだ食べていない料理 → 頼まれている料理。どこにも出ていないものだけを引く */
  const lines = [fresh, want].map((ids) =>
    pool.filter((x) => ids?.has(x.d.id)));
  const left = (news: readonly Pool4[]): boolean =>
    news.some((x) => !taken.has(x.d.id));
  for (const o of order) {
    if (out[o.seat]) continue;
    const first = lines.find(left) ?? pool;
    put(o.seat, drawSeat(first, island, uid, street, o.seat, o.back, taken));
  }
  /* 先に出す料理がまだどこにも出ていなければ、そうでない料理の席を1つずつ替えて出す */
  for (const o of order) {
    const d = out[o.seat];
    const news = lines.find(left);
    if (!d || !news || fresh?.has(d.id) || want?.has(d.id)) continue;
    put(o.seat, drawSeat(news, island, uid, street, o.seat, o.back, taken));
  }
  return out;
}

/**
 * **いま、その通りの席に出ている店と料理**（書類から。画面・入る・決めた料理を書く `holdSeats4` が同じこれを読む）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {Street4} street 飲食店街
 * @param {number} now いま
 * @param {Set<string> | null} want 頼まれている料理（`streetDishes` の `want`）
 * @return {(QuizDish4 | null)[]} 席の番号の順の料理（使っている席は null）
 */
export function seatsNow4(
  s: Life4,
  island: string,
  uid: string,
  street: Street4,
  now: number,
  want: ReadonlySet<string> | null = null,
): (QuizDish4 | null)[] {
  const l = s.local?.[island];
  return streetDishes(island, uid, street, seatTimes(l, street.id),
    gourmetLevel(s), now, ownedDishes4(s), freshDishes4(s),
    heldDishes(l, street.id), want);
}

/**
 * **空いた席に出ている料理を、書類に決める**（`local.{島}.seatDish`。取引の頭で、操作が書類を動かす前に呼ぶ）。
 * 席に出た料理は、その席を使うまでこれを読む。欄の無い書類（前からの人）は、いま見えている料理がそのまま入る。
 * @param {Life4} s 書類（変わったときだけ書き換える）
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {boolean} 書いたか
 */
export function holdSeats4(
  s: Life4,
  island: string,
  uid: string,
  now: number,
): boolean {
  if (!s.hobbies?.gourmet) return false;
  let moved = false;
  for (const st of streetsOf4(island)) {
    const ids = seatsNow4(s, island, uid, st, now).map((d) => d?.id ?? "");
    const had = heldDishes(s.local?.[island], st.id);
    if (ids.every((id, i) => id === had[i])) continue;
    const l = localOf(s, island);
    l.seatDish = {...l.seatDish, [st.id]: ids};
    moved = true;
  }
  return moved;
}

/* ============================================= どこに開くか（V-C04-11・V-D05-10） */

/**
 * **料理 → 島に建つ店**（V-D05-10 の表21-1。どの料理も自分の店を1つ持つ）。画面の置き場の表
 * （`site/components/game/v4/district.ts` の `SHOPS4`）と同じ id で、自己テストが突き合わせる
 */
export const SHOP_OF4: Readonly<Record<string, string>> = {
  "sufllaqe": "sufllaqe",
  "byrek": "byrek",
  "qofte": "gjelltore",
  "kebapi": "kosmos",
  "tavche": "kosmos",
  "bakery": "panpan",
  "doner": "doner",
  "leca-chorba": "chorba",
  "sarmale": "cafe",
  "banitsa": "banitsa",
  "mekitsa": "mekitsa",
  "papanasi": "papanasi",
  "musaka": "musaka",
};

/**
 * **屋台の置き場**（飲食店街の外。通りごとに2つ以上）。`back` は通りの奥・坂の上・橋のたもとで、珍しい料理だけが出る。
 * 画面の表（`district.ts` の `CARTS4`）と同じ id
 */
export const CARTS4: readonly {id: string; street: string; back?: true}[] = [
  {id: "ring-1", street: "s1"},
  {id: "ring-2", street: "s1", back: true},
  {id: "old-1", street: "s2"},
  {id: "old-2", street: "s2"},
  {id: "old-3", street: "s2", back: true},
  {id: "new-1", street: "s3"},
  {id: "new-2", street: "s3"},
  {id: "new-3", street: "s3"},
  {id: "new-4", street: "s3"},
  {id: "new-5", street: "s3", back: true},
];

/** 店に出る割合（残りは屋台。店3回に屋台1回） */
const SHOP_RATE = 0.75;

/** 席の出る所を決めるのに要ること */
export type PlaceIn4 = {
  island: string;
  uid: string;
  street: string;
  /** ゲームの日（`day4`）。替わると、屋台は別の置き場に移る */
  day: string;
  /** 席の番号の順の、出ている料理（使っている席は null） */
  dishes: readonly (string | null)[];
  /** 席の番号の順の、席が戻った時刻 */
  backs: readonly number[];
  /** 食べたことがあるか */
  eaten: (dish: string) => boolean;
  /** まだ1度も店で食べていない（はじめての1軒は、かならず着く道に面した店） */
  first: boolean;
  /** いま入っている・さっき使った店（閉まっているので、そこには開かない） */
  busy: ReadonlySet<string>;
};

/**
 * **席が島のどこに開くか**（V-C04-11。`shop:<店>` か `cart:<置き場>`）。開き直しても変わらない（種は席が戻った時刻・本人・
 * 席・日）。画面は、いま見えている店を動かさない（口が替えても、離れるまで元の所に置く）。
 *
 * 1. はじめて食べる料理は、その料理の店
 * 2. 同じ店に2席が重なるなら、はじめて食べる料理（どちらでもなければ、先に戻った席）が店、もう1つは屋台
 * 3. ほかは、店3回に屋台1回。珍しい料理の屋台は「奥」、それ以外の屋台は手前
 * @param {PlaceIn4} a 席の様子
 * @return {(string | null)[]} 席の番号の順の、出る所
 */
export function placeSeats4(a: PlaceIn4): (string | null)[] {
  const out: (string | null)[] = a.dishes.map(() => null);
  const taken = new Set<string>();
  const order = a.dishes
    .map((dish, seat) => ({dish, seat, back: a.backs[seat] ?? 0}))
    .filter((o): o is {dish: string; seat: number; back: number} => !!o.dish)
    .sort((x, y) => Number(a.eaten(x.dish)) - Number(a.eaten(y.dish)) ||
      x.back - y.back || x.seat - y.seat);
  for (const o of order) {
    const shop = `shop:${SHOP_OF4[o.dish] ?? o.dish}`;
    const key = `eat-at:${a.island}:${a.uid}:${a.street}:${o.seat}:${o.back}`;
    const free = !taken.has(shop) && !a.busy.has(shop);
    const atShop = free && (!a.eaten(o.dish) || rng(seedOf(key))() < SHOP_RATE);
    if (!atShop) {
      const rare = RARITY4[o.dish] === "rare";
      const all = CARTS4.filter((c) => c.street === a.street &&
        !taken.has(`cart:${c.id}`));
      const fit = all.filter((c) => !!c.back === rare);
      /* はじめての人の2席目は、いつも広場のまん中の屋台（店のすぐそば） */
      const list = a.first ? all.filter((c) => !c.back) : fit;
      const r = a.first ? 0 : rng(seedOf(`${key}:${a.day}`))();
      const c = list[Math.floor(r * list.length)] ?? all[0];
      if (c) {
        out[o.seat] = `cart:${c.id}`;
        taken.add(`cart:${c.id}`);
        continue;
      }
    }
    out[o.seat] = shop;
    taken.add(shop);
  }
  return out;
}

/**
 * **その通りの席が、いまどこに開いているか**（書類から。画面と「入る」が同じこれを読む）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {Street4} street 飲食店街
 * @param {number} now いま
 * @param {(QuizDish4 | null)[]} dishes 席に出ている料理（`seatsNow4`）
 * @return {(string | null)[]} 席の番号の順の、出る所
 */
export function placesNow4(
  s: Life4,
  island: string,
  uid: string,
  street: Street4,
  now: number,
  dishes: readonly (QuizDish4 | null)[],
): (string | null)[] {
  const times = seatTimes(s.local?.[island], street.id);
  const busy = new Set<string>();
  const p = s.play?.gourmet;
  if (p) busy.add(playAt4(p));
  /* 持っている料理が1つだけの通りで、もう片方の席を使ったばかりなら、その店はいま閉まっている（食べ終えた店の前で、
     灯りが落ちてすぐ同じ店が開かない） */
  const own = ownedDishes4(s);
  const here = QUIZ_DISHES4.filter((d) => own.has(d.id) &&
    street.cities.includes(d.city));
  if (here.length === 1 && times.some((t) => slotWait(t, seatMs(), now) > 0)) {
    busy.add(`shop:${SHOP_OF4[here[0].id]}`);
  }
  return placeSeats4({
    island,
    uid,
    street: street.id,
    day: day4(now),
    dishes: dishes.map((d) => d?.id ?? null),
    backs: times.map(backAtOf),
    eaten: (id) => !!s.dex?.[`o:${id}`],
    first: !p && firstMeal4(s),
    busy,
  });
}

/**
 * 入る所の字が、その通りのその料理の出る所か（画面は、見えている店を動かさないので、口の答えと違う所から入ることがある）。
 * @param {string} at 出る所
 * @param {Street4} street 飲食店街
 * @param {string} dish 料理
 * @return {boolean} 出てよい所なら true
 */
export function placeFits4(at: string, street: Street4, dish: string): boolean {
  return at === `shop:${SHOP_OF4[dish]}` ||
    CARTS4.some((c) => c.street === street.id && at === `cart:${c.id}`);
}

/**
 * いま食べている1回の店（前の版で始めた1回は、所を持たないので、その料理の店）。
 * @param {Play4} p 1回
 * @return {string} 出る所
 */
export function playAt4(p: Play4): string {
  const plan = planOf(p);
  return plan.at || `shop:${SHOP_OF4[plan.dish] ?? plan.dish}`;
}

/* ======================================================= 出題（V-C05-1・5） */

/** 1問の選択肢（`ok` は**画面に返さない**） */
export type Opt4 = {t: string; ok: boolean};

/** 出題1つ（`play.gourmet.plan.qs`） */
export type PlanQ4 = {qid: string; kind: "A" | "B"; q: string; hint: string;
  opts: Opt4[]};

/** 1回の中身（`play.gourmet.plan`） */
export type GourmetPlan = {
  dish: string;
  street: string;
  seat: number;
  /** 始めたときの習熟度（星の上限はこの値で読む） */
  lv: number;
  /** 入った所（`shop:<店>`・`cart:<置き場>`。離れて戻った人が、同じ店の席にもどれる） */
  at?: string;
  /** はじめての1軒（易しい問い・時間を数えない。V-C05-12） */
  easy?: true;
  qs: PlanQ4[];
};

/**
 * 並びをかき混ぜた写し（試作の `run.ts` の `shuffle` と同じ。引く順は種で決まる）。
 * @param {T[]} xs 並び
 * @param {Function} r 乱数
 * @return {T[]} 写し
 */
export function shuffle4<T>(xs: readonly T[], r: () => number): T[] {
  const out = xs.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * 配信そのもの（議事録・配信の事実）を根拠に持つ問題か。無ければ、ガイドや島の中身の説明を聞く問題。
 * @param {QuizQ4} q 問題
 * @return {boolean} 配信の問題か
 */
export const fromStream4 = (q: QuizQ4): boolean =>
  q.src.some((x) => x.file.startsWith("streams/"));

/**
 * 配信の問題を前へ（それぞれの中の並びは変えない）。店に入って思い出すのは、配信で起きたことと本人の言葉。
 * ガイドの説明を聞く問題は、配信の問題が足りないときだけ、うしろに出す。
 * @param {QuizQ4[]} qs 問題
 * @return {QuizQ4[]} 並べ直した問題
 */
const streamFirst = (qs: QuizQ4[]): QuizQ4[] =>
  [...qs.filter(fromStream4), ...qs.filter((q) => !fromStream4(q))];

/** はじめての1軒の問い（選択肢の数と、正しい項目の数） */
const EASY4 = {choices: 3, correct: 1} as const;

/** はじめての1軒の問い1つ。`id` は在庫の問い（正誤は在庫に在る事実だけを使う）、`ok` は正しい項目、`no` はちがう項目 */
export type FirstQ4 = {id: string; q: string; hint: string; ok: string;
  no: readonly [string, string]};

/**
 * **はじめての1軒の問い**（V-C05-12）。物語で受け取る最初の料理は、目の前の皿を見れば（値段は皿の大きさと世間の
 * 相場で）答えられる3問を、1つを選ぶ文で持つ。在庫の問いは「ぜんぶ選ぶ」ための文で、その回の雑談を聞く問い
 * （翌日の予定・宿の友達）もあり、配信を見ていない人には答えようがなかった。表に無い料理は、在庫の料理の問い
 * （A）だけから出す
 */
export const FIRST_MEAL4: Readonly<Record<string, readonly FirstQ4[]>> = {
  sufllaqe: [
    {id: "sufllaqe-a1", q: "包みから、はみ出しているのは？",
      hint: "黄色くて、細長い。包みの中には、レタスとチキンも入っていました。",
      ok: "フライドポテト", no: ["ご飯", "えび"]},
    {id: "sufllaqe-a2", q: "たっぷりかかった白いソースは、何のソース？",
      hint: "牛乳から作る、白くてすこしすっぱいもの。",
      ok: "ヨーグルト", no: ["しょうゆ", "チョコレート"]},
    {id: "sufllaqe-b3", q: "この大きさで、いくらぐらいだった？",
      hint: "日本のファストフードと、同じぐらいの値段でした。",
      ok: "540円ぐらい", no: ["50円ぐらい", "5400円ぐらい"]},
  ],
};

/**
 * **出す問題と選択肢の並びを決める**（試作の `quiz.ts` の `quizPlan` と同じ決まり）。
 * 本人がその料理で直近に解いた問題（K-36 `avoidRecent`）を避け、足りなければ古く解いたものから足す。
 * A と B が両方在れば両方を1問以上入れる。選択肢は正しい項目から K-34 `correct` 個・誤りの項目から残りを引いて混ぜる。
 * どちらの種類も配信の問題を先に引き、出す順も配信の問題が先。
 * @param {number} seed サーバーの種
 * @param {string} dish 料理
 * @param {string[]} recent その料理で直近に解いた問題（古い順）
 * @param {QuizQ4[]} stock 在庫
 * @param {boolean} easy はじめての1軒か（V-C05-12）。皿を見れば分かる問い（`FIRST_MEAL4`。無い料理は在庫の
 *   1番から、料理の問いだけ）にし、どの問いも、選択肢は3つ・正しい項目は1つにする
 * @return {PlanQ4[]} 出題
 */
export function makePlan(
  seed: number,
  dish: string,
  recent: readonly string[],
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
  easy = false,
): PlanQ4[] {
  const z = easy ? {...K["K-34"], ...EASY4} : K["K-34"];
  const avoidN = K["K-36"].avoidRecent;
  const r = rng(seed);
  const all = stockOf4(dish, stock);
  const first = easy ? FIRST_MEAL4[dish] : undefined;
  if (first && first.every((f) => all.some((q) => q.id === f.id))) {
    return first.map((f) => ({qid: f.id,
      kind: all.find((q) => q.id === f.id)?.kind ?? "A",
      q: f.q, hint: f.hint,
      opts: shuffle4([{t: f.ok, ok: true},
        ...f.no.map((t) => ({t, ok: false}))], r)}));
  }
  /* 表に無い料理は、皿そのものの問い（A）だけから。足りなければ、在庫の全部から */
  const dishOnly = easy ? all.filter((q) => q.kind === "A") : all;
  const pool = dishOnly.length >= z.questions ? dishOnly : all;
  const avoid = new Set(avoidN > 0 ? recent.slice(-avoidN) : []);
  const fresh = streamFirst(shuffle4(pool.filter((q) => !avoid.has(q.id)), r));
  const stale = pool.filter((q) => avoid.has(q.id))
    .sort((a, b) => recent.lastIndexOf(a.id) - recent.lastIndexOf(b.id));
  const order = [...fresh, ...stale];
  const n = Math.min(z.questions, order.length);
  const picked: QuizQ4[] = [];
  const plate = easy ? pool.find((q) => q.id === `${dish}-a1`) : undefined;
  if (plate) picked.push(plate);
  if (n >= 2) {
    for (const kind of ["A", "B"] as const) {
      if (picked.some((x) => x.kind === kind)) continue;
      const q = fresh.find((x) => x.kind === kind && !picked.includes(x));
      if (q) picked.push(q);
    }
  }
  for (const q of order) {
    if (picked.length < n && !picked.includes(q)) picked.push(q);
  }
  const rest = streamFirst(shuffle4(picked.filter((q) => q !== plate), r));
  return [...(plate ? [plate] : []), ...rest].map((q) => {
    const nr = Math.min(Math.max(1, z.correct), q.right.length);
    const nw = Math.min(Math.max(1, z.choices - nr), q.wrong.length);
    const opts: Opt4[] = [
      ...(easy ? q.right : shuffle4(q.right, r)).slice(0, nr)
        .map((t) => ({t, ok: true})),
      ...shuffle4(q.wrong, r).slice(0, nw).map((t) => ({t, ok: false})),
    ];
    return {qid: q.id, kind: q.kind, q: q.q, hint: q.hint,
      opts: shuffle4(opts, r)};
  });
}

/**
 * その料理で直近に解いた問題（古い順）。
 * @param {Life4} s 書類
 * @param {string} dish 料理
 * @return {string[]} 問題の id
 */
export function recentOf(s: Life4, dish: string): string[] {
  const xs = s.quizRecent?.[dish];
  return Array.isArray(xs) ? xs.filter((x) => typeof x === "string") : [];
}

/**
 * 1回の中身を読む（形の違うものは空の中身）。
 * @param {Play4 | undefined} p 1回
 * @return {GourmetPlan} 中身
 */
export function planOf(p: Play4 | undefined): GourmetPlan {
  const plan = (p?.plan ?? {}) as Partial<GourmetPlan>;
  return {
    dish: String(plan.dish ?? ""),
    street: String(plan.street ?? ""),
    seat: Number(plan.seat) || 0,
    lv: Number(plan.lv) || 1,
    ...(typeof plan.at === "string" ? {at: plan.at} : {}),
    ...(plan.easy ? {easy: true as const} : {}),
    qs: Array.isArray(plan.qs) ? plan.qs : [],
  };
}

/**
 * まだ1度も店で食べ終えていないか（図鑑の外食が空）。
 * @param {Life4} s 書類
 * @return {boolean} はじめての1軒なら true
 */
export const firstMeal4 = (s: Life4): boolean =>
  !Object.keys(s.dex ?? {}).some((k) => k.startsWith("o:"));

/* ======================================================= 入る */

/** 入る要求（本文） */
export type EnterReq = {street: string; seat: number; dish?: string;
  /** 入った所（`seats[].at`。無ければ口が決めた所） */
  at?: string};

/**
 * **空きのある店に入る**（V-C04-5）。終えていない1回があれば、その続き（`resumed`。払わない・席を使わない）。
 * 新しい1回は、1日に始めた回数（K-63）→ スタミナが足りるか → 席が空いているか → 押した料理がいまも出ているか
 * の順に見て、出題を決め、席を使い、最後にスタミナを1度払う（`beginPaid`）。断るときは何も変えない。
 * @param {Life4} s 書類（書き換える）
 * @param {EnterReq} req 本文
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {number} now いま
 * @param {number} seed サーバーの種（出題を決める。画面に返さない）
 * @param {string} op 操作の番号（1回の番号にする）
 * @param {QuizQ4[]} stock 在庫
 * @return {{play: Play4, resumed: boolean} | {why: string}} 1回か、断る理由
 */
export function enterShop(
  s: Life4,
  req: EnterReq,
  island: string,
  uid: string,
  now: number,
  seed: number,
  op: string,
  stock: readonly QuizQ4[] = QUIZ_STOCK4,
): {play: Play4; resumed: boolean} | {why: WhyOf4<"gourmet.enter">} {
  const street = streetsOf4(island).find((x) => x.id === req.street);
  if (!street || !Number.isInteger(req.seat) || req.seat < 0 ||
    req.seat >= seatCount()) {
    return {why: "bad-request"};
  }
  return beginPaid<"gone" | "seat">(s, "gourmet", "dine", now, () => {
    const times = seatTimes(s.local?.[island], street.id);
    if (slotWait(times[req.seat], seatMs(), now) > 0) return {why: "seat"};
    const lv = gourmetLevel(s);
    const seen = seatsNow4(s, island, uid, street, now);
    const d = seen[req.seat];
    if (!d) return {why: "seat"};
    if (req.dish !== undefined && req.dish !== d.id) return {why: "gone"};
    const easy = firstMeal4(s);
    const qs = makePlan(seed >>> 0, d.id, recentOf(s, d.id), stock,
      easy);
    if (!qs.length) return {why: "seat"};
    const at = req.at && placeFits4(req.at, street, d.id) ? req.at :
      placesNow4(s, island, uid, street, now, seen)[req.seat] ?? undefined;
    const l = localOf(s, island);
    /* なに食べよ（V-D04-4）が効いていれば、使った席はすぐ戻り、戻った時刻（いま）の種で次の店が出る */
    times[req.seat] = spendBuff(s, "nanitabeyo") ? now - seatMs() : now;
    l.seats = {...l.seats, [street.id]: times};
    /* 残りの席は、いま見えている料理のまま持つ。使った席は空け、戻ったときに引く */
    l.seatDish = {...l.seatDish, [street.id]:
      seen.map((x, i) => (i === req.seat ? "" : x?.id ?? ""))};
    const plan: GourmetPlan = {dish: d.id, street: street.id, seat: req.seat,
      lv, ...(at ? {at} : {}), ...(easy ? {easy: true as const} : {}), qs};
    return {id: op, seed: seed >>> 0, plan,
      paid: {street: street.id, seat: req.seat}};
  });
}

/* ======================================================= 答える */

/**
 * 選んだ項目の番号を読む（重ならない整数で、選択肢の数の中）。形が違えば null。
 * @param {unknown} input 入力
 * @param {number} n 選択肢の数
 * @return {number[] | null} 番号
 */
export function parsePicked(input: unknown, n: number): number[] | null {
  if (!Array.isArray(input) || input.length > n) return null;
  const seen = new Set<number>();
  for (const x of input) {
    if (!Number.isInteger(x) || x < 0 || x >= n || seen.has(x)) return null;
    seen.add(x);
  }
  return [...seen];
}

/**
 * **1問の段階の点**（K-35: 選んだ正しい項目 +1・選んだ誤りの項目 −1。0 より下げず、正しい項目の数より上げない。
 * V-C05-3。試作の `questionPts` と同じ）。
 * @param {Opt4[]} opts 選択肢
 * @param {number[]} picked 選んだ番号
 * @return {number} 点
 */
export function questionPts(
  opts: readonly {ok: boolean}[],
  picked: readonly number[],
): number {
  let right = 0;
  let wrong = 0;
  for (const i of picked) {
    if (opts[i]?.ok) right++;
    else wrong++;
  }
  const max = opts.filter((o) => o.ok).length;
  return Math.min(max, Math.max(0, right - wrong));
}

/**
 * **1問に答える**（段を1つ送る）。判定の済んだ問いは前の判定を返すだけ。問いは順に1つずつ。
 * @param {Life4} s 書類（書き換える）
 * @param {number} i 問いの番号
 * @param {unknown} picked 選んだ番号
 * @param {number} now いま
 * @return {StepOut} 結果
 */
export function answerQ(
  s: Life4,
  i: number,
  picked: unknown,
  now: number,
): StepOut {
  const total = planOf(s.play?.gourmet).qs.length;
  return stepPlay(s, "gourmet", i, picked, now, total, (plan, j, input) => {
    const q = planOf({plan} as Play4).qs[j];
    if (!q) return null;
    const pk = parsePicked(input, q.opts.length);
    return pk ? String(questionPts(q.opts, pk)) : null;
  });
}

/* ======================================================= 終える */

/** 食事を終えた結果（`got.dined`） */
export type Dined4 = {
  dish: string;
  star: number;
  pts: number;
  max: number;
  /** 入った美食家の経験値 */
  xp: number;
  /** 図鑑に初めて載った */
  first: boolean;
  /** 手に入れた動画素材の鍵（`v:<料理>:<星>`） */
  item: string;
};

/**
 * **食事を終える**（VM-10）。全部の問いが判定済みのときだけ。星・動画素材・図鑑と最高品質・経験値・
 * 直近に解いた問題を同じ取引で付け、1回を外す。
 * @param {Life4} s 書類（書き換える）
 * @param {string} island 章の島
 * @param {number} now いま
 * @return {Dined4 | {why: string}} 結果か、断る理由
 */
export function finishMeal(
  s: Life4,
  island: string,
  now: number,
): Dined4 | {why: WhyOf4<"gourmet.finish">} {
  const p = s.play?.gourmet;
  if (!p) return {why: "no-play"};
  const plan = planOf(p);
  if (!plan.qs.length || p.steps.length < plan.qs.length) {
    return {why: "not-done"};
  }
  const pts = p.steps.reduce((a, st) => a + (Number(st.judge) || 0), 0);
  const max = plan.qs.reduce((a, q) =>
    a + q.opts.filter((o) => o.ok).length, 0);
  const star = quizStar4(pts, max, plan.lv);
  endPlay(s, "gourmet");
  const item = `v:${plan.dish}:${star}`;
  addItem4(s, island, item, 1, now);
  const key = `o:${plan.dish}`;
  /* 図鑑と最高品質の入口は `book.ts` の1本（段10） */
  const first = firstDex(s, key, now, star);
  /* 経験値の入口は趣味の習熟度の部品の1本（`mastery.ts`。段4） */
  const xp = gainHobbyXp(s, "gourmet", dineXp(star, first)).xp;
  const avoidN = K["K-36"].avoidRecent;
  const seen = [...recentOf(s, plan.dish), ...plan.qs.map((q) => q.qid)];
  s.quizRecent = {...s.quizRecent,
    [plan.dish]: avoidN > 0 ? seen.slice(-avoidN) : []};
  return {dish: plan.dish, star, pts, max, xp, first, item};
}

/* ======================================================= 画面に返す形 */

/** 画面に返す店と料理（出典つき。V-C04-8） */
export type DishView4 = {
  id: string;
  name: string;
  shop: string;
  city: string;
  date: string;
  v: string;
  photo: string;
  card: boolean;
  rarity: Rarity4;
};

/** 画面に返す席 */
export type SeatView4 = {
  seat: number;
  /** 空きあり（入れる）か */
  free: boolean;
  /** 準備中の席が戻る時刻（空きなら null） */
  backAt: number | null;
  /** 空きの席に出ている店と料理（準備中なら null。何が出るかは戻ってから出す） */
  dish: DishView4 | null;
  /** 島のどこに開いているか（`shop:<店>`・`cart:<置き場>`。準備中なら null。V-C04-11） */
  at: string | null;
};

/**
 * 持っている料理1つ（レシピ屋で買って受け取った料理と、章が渡した料理）。どの通りの店で食べられるかと、いまの様子。
 * 画面は「あなたの料理」の一覧に出す（席の抽選だけだと、持っている料理がいまどこで食べられるのかが分からない）
 */
export type OwnDish4 = {
  id: string;
  name: string;
  /** 店の名前 */
  shop: string;
  photo: string;
  /** 出る飲食店街（`STREETS4` の id と名前） */
  street: string;
  streetName: string;
  /** 食べたことがある（図鑑の外食に載っている） */
  eaten: boolean;
  /** いま出ている席（出ていなければ null） */
  seat: number | null;
  /** 出ていないとき、その通りで次に席が空く時刻（空いているのに出ていないなら null） */
  backAt: number | null;
};

/** 画面に返す1回（正しい項目は、判定の済んだ問いの分だけ） */
export type PlayView4 = {
  id: string;
  startedAt: number;
  dish: DishView4 & {intro: string; memory: string};
  /** 入った所（`SeatView4` の `at` と同じ形） */
  at: string;
  total: number;
  steps: {i: number; pts: number; picked: number[]; right: number[]}[];
  /** いま出す問い（全部答えたら null）。`pick` は、当てはまる項目の数（1つか、ぜんぶ選ぶかを画面が言うため） */
  next: {i: number; kind: "A" | "B"; q: string; hint: string;
    opts: string[]; pick: number} | null;
};

/** 画面に返す美食家の欄 */
export type GourmetView4 = {
  open: boolean;
  level: number;
  /** 星の上限 */
  cap: number;
  /** 入店で使うスタミナ（K-12） */
  cost: number;
  canPay: boolean;
  /** 編集所の1本の処理時間（分。K-44。いまの習熟度で） */
  editMin: number;
  /** 1問の制限時間（秒。K-34。画面が数える）。はじめての1軒は 0（数えない。V-C05-12） */
  sec: number;
  streets: {id: string; name: string; seats: SeatView4[]}[];
  /** 持っている料理（通りの順。`OwnDish4`） */
  dishes: OwnDish4[];
  play: PlayView4 | null;
};

/**
 * 画面に返す店と料理。
 * @param {QuizDish4} d 料理
 * @return {DishView4} 形
 */
function dishView(d: QuizDish4): DishView4 {
  return {id: d.id, name: d.name, shop: d.shop, city: d.city, date: d.date,
    v: d.v, photo: d.photo, card: d.card, rarity: RARITY4[d.id] ?? "common"};
}

/**
 * 画面に返す1回。
 * @param {Play4} p 1回
 * @return {PlayView4 | null} 形
 */
function playView(p: Play4): PlayView4 | null {
  const plan = planOf(p);
  const d = dishOf(plan.dish);
  if (!d) return null;
  const i = p.steps.length;
  const q = plan.qs[i];
  return {
    id: p.id,
    startedAt: p.startedAt,
    dish: {...dishView(d), intro: d.intro, memory: d.memory},
    at: playAt4(p),
    total: plan.qs.length,
    steps: p.steps.map((st) => {
      const opts = plan.qs[st.i]?.opts ?? [];
      return {
        i: st.i,
        pts: Number(st.judge) || 0,
        picked: Array.isArray(st.input) ? (st.input as number[]) : [],
        right: opts.flatMap((o, j) => (o.ok ? [j] : [])),
      };
    }),
    next: q ? {i, kind: q.kind, q: q.q, hint: q.hint,
      opts: q.opts.map((o) => o.t),
      pick: q.opts.filter((o) => o.ok).length} : null,
  };
}

/**
 * **画面に返す美食家の欄**（正しい項目・種・まだ戻っていない席に出る料理は返さない）。
 * @param {Life4} s 書類
 * @param {string} island 章の島
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {GourmetView4} 形
 */
export function gourmetView(
  s: Life4,
  island: string,
  uid: string,
  now: number,
): GourmetView4 {
  const lv = gourmetLevel(s);
  const open = !!s.hobbies?.gourmet;
  const ms = seatMs();
  const l = s.local?.[island];
  const p = s.play?.gourmet;
  const owned = ownedDishes4(s);
  const streets = open ? streetsOf4(island).map((st) => {
    const times = seatTimes(l, st.id);
    const ds = seatsNow4(s, island, uid, st, now);
    const ats = placesNow4(s, island, uid, st, now, ds);
    return {
      id: st.id,
      name: st.name,
      seats: times.map((t, seat) => {
        const wait = slotWait(t, ms, now);
        if (wait > 0) {
          return {seat, free: false, backAt: t + ms, dish: null, at: null};
        }
        const d = ds[seat];
        return {seat, free: !!d, backAt: null, dish: d ? dishView(d) : null,
          at: d ? ats[seat] : null};
      }),
    };
  }) : [];
  return {
    open,
    level: lv,
    cap: starCapOf(lv),
    cost: staminaCost("dine"),
    canPay: canPay(s, "dine", now),
    editMin: editMs4(lv) / 60_000,
    sec: (p ? planOf(p).easy : firstMeal4(s)) ? 0 : K["K-34"].secPerQuestion,
    streets,
    dishes: streets.flatMap((st) => ownIn(s, st, owned)),
    play: p ? playView(p) : null,
  };
}

/**
 * その通りに出る、持っている料理（`OwnDish4`）。
 * @param {Life4} s 書類
 * @param {object} st 画面に返す通り
 * @param {Set<string>} owned 持っている料理
 * @return {OwnDish4[]} 料理の表の順
 */
function ownIn(
  s: Life4,
  st: {id: string; name: string; seats: SeatView4[]},
  owned: ReadonlySet<string>,
): OwnDish4[] {
  const backs = st.seats.flatMap((x) => (x.backAt ? [x.backAt] : []));
  return QUIZ_DISHES4
    .filter((d) => owned.has(d.id) && streetOf(d)?.id === st.id &&
      servable(d.id))
    .map((d) => {
      const at = st.seats.find((x) => x.free && x.dish?.id === d.id);
      const free = st.seats.some((x) => x.free);
      return {id: d.id, name: d.name, shop: d.shop, photo: d.photo,
        street: st.id, streetName: st.name, eaten: !!s.dex?.[`o:${d.id}`],
        seat: at ? at.seat : null,
        backAt: at || free || !backs.length ? null : Math.min(...backs)};
    });
}
