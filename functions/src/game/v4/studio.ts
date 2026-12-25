/**
 * 島のくらし Ver.4 の**ショート編集所**（`docs/island-game-v4.md` 14章 V-B08-1〜V-B08-10・
 * V-F03-1・V-F03-2、23章 V-A06-4。段8。#1769）。
 *
 * 動画素材（`v:`）と写真素材（`f:`）を同じ予約の列（`edit.queue`）で受け、空いた同時処理枠
 * （`edit.lanes`）へ自動で移し、時間がたつとコインに換える。趣味にしない（経験値と習熟度を持たない）。
 * 本物のショートの仕組み（`docs/shorts.md`・`tools/shorts/`）とは名前も置き場も分ける。
 *
 * - **時刻だけを持ち、読むときに計算する**（V-B08-4・いまの G-91）。枠ごとに品の鍵・始めた時刻・終わる
 *   時刻だけを書く。取引の頭（`settleEdit`）で、終わる時刻を過ぎた枠をできた分（`edit.done`）へ移し、
 *   **その終わる時刻に**列の先頭を同じ枠へ入れる（ログアウト中も進む。読んだ時刻から始め直さない）
 * - 1本の時間は K-44（`gourmet.ts` の `editMs4`）。**枠に入ったときの美食家のレベル**で決め、処理の
 *   あいだに上がっても書き直さない（V-B08-5）。経験値は操作の中でしか増えず、取引の頭はその前に回るので、
 *   頭で枠に入れた品は、枠に入った時刻のレベルで決まる
 * - 列に入れておける数は K-42（列で待つ分と、枠で処理中の分の合計。数値の試算の `enqueue` と同じ）。
 *   同時処理枠の数は島の様子（`World4.editLanes`。K-43 の初めの数と、共同クエストで開いた `lane-<n>`）
 * - 列に入れた素材は持ち物から出る。始まる前なら列から外して戻せる。始まったものは取り消さない（V-B08-8）
 * - できた分は、受け取るまで失われない。まとめて受け取る（V-B08-6）。報酬は K-45 × 星（K-54）× 希少度
 *   （`shop.ts` の `editReward4`。V-B08-7）。直接売る値は、その K-46 倍（`mediaPrice`）
 * - **進める分（`edit.boost`）**: 時間短縮（K-65）は「編集を何分進めるか」だけを持つ（いまの G-50）。
 *   処理中の枠のうち早く終わるものから、残りの時間を縮める。縮めきった品はその時刻にできあがり、続く品が
 *   同じ枠に入って残りを受ける。処理中の枠が無ければ、次に枠へ入るまで残す。進めても報酬は変えない（V-B08-9）
 * - **付せんの特典（ぜんぶ仕上げる）**（V-A06-4・決定の記録 0111・0138）: 付せんの口が、貼れたその取引で
 *   `postEdit4` を使う（`tip4.ts`）。**そのとき編集中と順番待ちの素材の全部**ができあがる。
 *   1日 K-73 の `perDay` 回まで。**何も入っていなければ特典は付かず、その日の1回も減らない**
 *   （取り置かない。0138）。特典を付けた日と回数は `edit.tip`、特典で仕上がって受け取っていない本数は
 *   `edit.swept`。0138 の前の版が書いた印（`edit.tips.<日>`）と、取り置いた1回（`edit.sweep`。
 *   貼った日）は、いまも取引の頭で読む: 持っている人の1回は消さず、次に入れた素材の全部に使う
 *   （日をまたいでも消えない）。過ぎた日の印は消す
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。数は K（`k.gen.ts`）からだけ読む。
 */

import {addItem4, bagEntries4, itemCount4, takeItem4} from "./bag";
import {mediaRef4, type MediaRef4} from "./bookview";
import {day4} from "./day";
import {sourceOf4} from "./did";
import {editMs4, gourmetLevel} from "./gourmet";
import {K} from "./k.gen";
import {type World4} from "./level";
import {editReward4, mediaPrice, parseMediaKey} from "./shop";
import {isStar} from "./quality";
import {isObj, type ItemKey4, type Life4} from "./shape";
import {type WhyOf4} from "./why4";

/** 枠1つの処理中（品の鍵・始めた時刻・終わる時刻だけ） */
export type Lane4 = {key: ItemKey4; startedAt: number; endsAt: number};
/** 書類の `edit`（表1-3） */
export type Edit4 = Life4["edit"];

/** 同時処理枠の id の頭（島の書類の `open` の施設 id `lane-<n>` と同じ） */
export const LANE_PREFIX = "lane-";

/**
 * 同時処理枠の id。
 * @param {number} n 何番目（1から）
 * @return {string} `lane-<n>`
 */
export function laneId(n: number): string {
  return `${LANE_PREFIX}${n}`;
}

/**
 * 同時処理枠の数の上限（K-43 の段のいちばん上）。
 * @return {number} 数
 */
export function maxLanes(): number {
  const k = K["K-43"];
  return Math.max(k.initial, ...k.tiers);
}

/**
 * 島で開いている同時処理枠の数（V-B08-3・V-F03-1）。K-43 の初めの数ははじめから在り、そこから先は
 * 島の書類の `open` に `lane-<n>` が書かれたもの（共同クエストの段が書く）。
 * @param {Readonly<Record<string, unknown>> | null | undefined} open 島の `open`
 * @return {number} 枠の数
 */
export function editLanesOf(
  open: Readonly<Record<string, unknown>> | null | undefined,
): number {
  const got = new Set<number>();
  for (let i = 1; i <= K["K-43"].initial; i++) got.add(i);
  for (const id of Object.keys(open ?? {})) {
    const m = /^lane-(\d{1,3})$/.exec(id);
    if (m) got.add(Number(m[1]));
  }
  return Math.min(got.size, maxLanes());
}

/**
 * 島の様子から、使える同時処理枠の数（無ければ K-43 の初めの数）。
 * @param {World4} world 島の様子
 * @return {number} 枠の数
 */
export function lanesOf(world: World4): number {
  const n = Number(world.editLanes);
  return Number.isInteger(n) && n > 0 ?
    Math.min(n, maxLanes()) : K["K-43"].initial;
}

/**
 * 素材の鍵か（動画素材 `v:<料理>:<星>`・写真素材 `f:<名所>:<星>`。在庫に在るかは見ない）。
 * @param {string} key 鍵
 * @return {boolean} 形が合うか
 */
export function isMediaKey4(key: string): boolean {
  const m = /^[vf]:[a-z0-9-]{1,60}:(\d{1,2})$/.exec(key);
  return !!m && isStar(Number(m[1]));
}

/**
 * **`end` までに仕上げて受け取れる素材と、その時刻**（デイリーの編集の依頼。V-G02-5）。編集所に入れてある
 * 素材の全部と、いま手元から1本入れたときの素材。書類の写しを `end` の直前まで本物と同じ `settleEdit` で進めて
 * 見る。1本足したときに仕上がる時刻はどの素材でも同じなので、写しは素材の数によらず2回まで（前は素材ごとに書類の
 * 全部を写していて、素材を多く持つ人の返事が4倍遅かった）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @param {number} end 時刻
 * @return {Map<string, number>} 元の鍵（`o:<お店の料理>`・`l:<名所>`）→ 仕上がる時刻
 */
export function editReady4(
  s: Life4,
  world: World4,
  now: number,
  end: number,
): Map<string, number> {
  const out = new Map<string, number>();
  if (!s.hobbies?.gourmet && !s.hobbies?.photo) return out;
  const lanes = lanesOf(world);
  const copy = () => JSON.parse(JSON.stringify(s)) as Life4;
  const doneOf = (t: Life4) => {
    settleEdit(t, lanes, end - 1);
    return editOf(t).done;
  };
  const note = (from: string, at: number) =>
    out.set(from, Math.min(at, out.get(from) ?? Infinity));
  for (const x of doneOf(copy())) {
    /* 品の表から消えた素材は、画面に出ないので名指ししない */
    if (parseMediaKey(x.key)) note(sourceOf4(x.key), x.at);
  }
  const held = bagEntries4(s, s.island).map(([k]) => k)
    .filter((k) => isMediaKey4(k) && parseMediaKey(k));
  if (!held.length) return out;
  const t = copy();
  if ("why" in addEdit(t, [[held[0], 1]], lanes, now)) return out;
  const n = (list: readonly {key: string}[]) =>
    list.filter((x) => x.key === held[0]).length;
  const before = n(editOf(s).done) + n(editOf(s).queue) +
    n(busyLanes(editOf(s)).map(([, l]) => l));
  /* 列は先に入れた順なので、足した1本は、同じ鍵の最後に仕上がる */
  const mine = doneOf(t).filter((x) => x.key === held[0]);
  if (mine.length <= before) return out;
  const at = Math.max(...mine.map((x) => x.at));
  for (const key of held) note(sourceOf4(key), at);
  return out;
}

/**
 * 手元と編集所に在る素材の、元の料理と名所（重ねない）。
 * @param {Life4} s 書類
 * @return {string[]} 元の鍵
 */
export function mediaFrom4(s: Life4): string[] {
  const held = bagEntries4(s, s.island)
    .map(([k]) => k).filter(isMediaKey4).map(sourceOf4);
  return [...new Set([...held, ...editingFrom4(s)])];
}

/**
 * 編集所に入れてある素材の、元の料理と名所（仕上がったもの・編集中・順番待ちの順。重ねない）。
 * @param {Life4} s 書類
 * @return {string[]} 元の鍵
 */
export function editingFrom4(s: Life4): string[] {
  const e = editOf(s);
  const keys = [...e.done.map((x) => x.key),
    ...busyLanes(e).map(([, l]) => l.key), ...e.queue.map((x) => x.key)];
  return [...new Set(keys.filter(isMediaKey4).map(sourceOf4))];
}

/**
 * 1本の報酬（V-B08-7）。在庫から外した料理・名所の品も、鍵の種類と星から普通の希少度で付ける
 * （入れた素材を失わせない）。
 * @param {string} key 素材の鍵
 * @return {number} コイン
 */
export function rewardOf(key: string): number {
  const v = parseMediaKey(key);
  if (v) return editReward4(v.kind, v.star, v.rarity);
  if (!isMediaKey4(key)) return 0;
  const star = Number(key.slice(key.lastIndexOf(":") + 1));
  return editReward4(key.startsWith("v:") ? "video" : "photo", star, "common");
}

/**
 * 書類の `edit` を読む（無い欄は空で）。書類は書き換えない。
 * @param {Life4} s 書類
 * @return {Edit4} 写し
 */
function editOf(s: Life4): Edit4 {
  const e = isObj(s.edit) ? s.edit : {} as Partial<Edit4>;
  return {
    ...e,
    queue: Array.isArray(e.queue) ? [...e.queue] : [],
    lanes: isObj(e.lanes) ? {...e.lanes} : {},
    done: Array.isArray(e.done) ? [...e.done] : [],
  } as Edit4;
}

/**
 * 処理中の枠（終わる時刻の早い順。同じなら枠の番号の順）。
 * @param {Edit4} e 編集所
 * @return {Array<[string, Lane4]>} 枠の id と処理中
 */
export function busyLanes(e: Edit4): [string, Lane4][] {
  return Object.entries(e.lanes)
    .filter(([, l]) => isObj(l) && typeof l.endsAt === "number")
    .sort((a, b) => a[1].endsAt - b[1].endsAt ||
      laneNo(a[0]) - laneNo(b[0]));
}

/**
 * 枠の番号。
 * @param {string} id 枠の id
 * @return {number} 番号（読めなければ大きな数）
 */
function laneNo(id: string): number {
  const n = Number(id.slice(LANE_PREFIX.length));
  return Number.isInteger(n) ? n : 1e9;
}

/**
 * 列の先頭を、その枠に入れる（列が空なら枠を空ける）。
 * @param {Edit4} e 編集所（書き換える）
 * @param {string} id 枠の id
 * @param {number} at 入る時刻
 * @param {number} ms 1本の時間
 */
function fill(e: Edit4, id: string, at: number, ms: number): void {
  const next = e.queue.shift();
  if (next) e.lanes[id] = {key: next.key, startedAt: at, endsAt: at + ms};
  else delete e.lanes[id];
}

/**
 * 処理中の1本が `at` に仕上がって枠を出たあと、列の先頭を1本だけ入れる（V-G04-4）。**処理中の数が枠の数に
 * 届いていれば入れない**（前の章から持ち越した、番号が枠の数を超える枠の分も数える）。入れる枠は、出た枠が
 * 枠の数の中ならその枠、外なら空いている枠の番号の小さいもの。同じ島のあいだは、処理中がどれも枠の中なので、
 * 出た枠にそのまま入れる（前と同じ答え）。
 * @param {Edit4} e 編集所（書き換える。出た枠は消してから呼ぶ）
 * @param {string} id 出た枠の id
 * @param {number} lanes 枠の数
 * @param {number} at 入る時刻
 * @param {number} ms 1本の時間
 */
function refill(
  e: Edit4,
  id: string,
  lanes: number,
  at: number,
  ms: number,
): void {
  if (busyLanes(e).length >= lanes) return;
  let to: string | null = laneNo(id) <= lanes ? id : null;
  for (let n = 1; !to && n <= lanes; n++) {
    if (!e.lanes[laneId(n)]) to = laneId(n);
  }
  if (to) fill(e, to, at, ms);
}

/**
 * 0138 の前の版が書いた付せんの印を、特典（ぜんぶ仕上げる1回）に換える（V-A06-4・K-73）。使うのは `useSweep`。
 * 取っておけるのは1回分だけ。過ぎた日の印は消す。いまの版は印を書かない（`postEdit4`）。
 * @param {Edit4} e 編集所（書き換える）
 * @param {number} now いま
 */
function takeTips(e: Edit4, now: number): void {
  if (!isObj(e.tips)) {
    if (e.tips !== undefined) delete e.tips;
    return;
  }
  const t = K["K-73"];
  const today = day4(now);
  const tips: Record<string, number> = {...e.tips};
  for (const day of Object.keys(tips).sort()) {
    const posted = Math.max(0, Math.floor(Number(tips[day]) || 0));
    const had = e.tip && e.tip.day === day ? e.tip.n : 0;
    const closed = !!e.tip && day < e.tip.day;
    const give = closed ? 0 : Math.max(0, Math.min(posted, t.perDay) - had);
    if (give > 0) {
      e.sweep = day;
      e.tip = {day, n: had + give};
    }
    if (day < today) delete tips[day];
  }
  if (Object.keys(tips).length) e.tips = tips;
  else delete e.tips;
}

/**
 * 付せんの特典を使う: 編集中と順番待ちの全部を、いまできた分へ移す（報酬は変えない。V-B08-9）。
 * 何も入っていなければ使わずに残す。
 * @param {Edit4} e 編集所（書き換える）
 * @param {number} now いま
 */
function useSweep(e: Edit4, now: number): void {
  if (!e.sweep) return;
  const lanes = busyLanes(e);
  const n = lanes.length + e.queue.length;
  if (!n) return;
  for (const [, l] of lanes) e.done.push({key: l.key, at: now});
  for (const q of e.queue) e.done.push({key: q.key, at: now});
  e.lanes = {};
  e.queue = [];
  e.swept = {at: now, n: (e.swept?.n ?? 0) + n};
  delete e.sweep;
}

/**
 * 進める分を、処理中の枠に当てる（早く終わる枠から）。いまの時刻より前に戻さない。
 * @param {Edit4} e 編集所（書き換える）
 * @param {number} lanes 枠の数
 * @param {number} now いま
 * @param {number} ms 1本の時間
 */
function useBoost(e: Edit4, lanes: number, now: number, ms: number): void {
  for (let guard = 0; guard < 10_000; guard++) {
    const left = Number(e.boost) || 0;
    const first = busyLanes(e)[0];
    if (left <= 0 || !first) break;
    const [id, l] = first;
    const rest = Math.max(0, l.endsAt - now);
    if (left >= rest) {
      e.done.push({key: l.key, at: now});
      e.boost = left - rest;
      delete e.lanes[id];
      refill(e, id, lanes, now, ms);
    } else {
      e.lanes[id] = {...l, endsAt: l.endsAt - left};
      e.boost = 0;
    }
  }
  if (e.boost !== undefined && !(Number(e.boost) > 0)) delete e.boost;
}

/**
 * **取引の頭の片付け**（部品の `settle`）。終わる時刻を過ぎた枠を、時刻の順に、できた分へ移して列の先頭を
 * その時刻に入れる（ログアウト中も進む）。空いた枠に列の先頭を入れ、付せんの印を特典に換えて使い、
 * 進める分を当てる。書類が変わったら true。
 * @param {Life4} s 書類（書き換える）
 * @param {number} lanes 枠の数
 * @param {number} now いま
 * @return {boolean} 変えたか
 */
export function settleEdit(s: Life4, lanes: number, now: number): boolean {
  const before = JSON.stringify(s.edit ?? null);
  const e = editOf(s);
  const ms = editMs4(gourmetLevel(s));
  for (let guard = 0; guard < 10_000; guard++) {
    const first = busyLanes(e)[0];
    if (!first || first[1].endsAt > now) break;
    const [id, l] = first;
    e.done.push({key: l.key, at: l.endsAt});
    delete e.lanes[id];
    refill(e, id, lanes, l.endsAt, ms);
  }
  for (let n = 1; n <= lanes && e.queue.length; n++) {
    if (busyLanes(e).length >= lanes) break;
    if (!e.lanes[laneId(n)]) fill(e, laneId(n), now, ms);
  }
  takeTips(e, now);
  useSweep(e, now);
  useBoost(e, lanes, now, ms);
  if (JSON.stringify(e) === before) return false;
  s.edit = e;
  return true;
}

/** 付せんの特典が付かない訳（編集所が空／きょうの分は済んだ） */
export type TipMiss4 = "empty" | "used";

/**
 * **付せんを貼れたその場で、特典を使う**（V-A06-4・決定の記録 0138。付せんの口 `tip4.ts` だけが呼ぶ）。
 * 書類の写しを取引の頭と同じ `settleEdit` でいまに進めてから、編集中と順番待ちの全部を仕上げる。
 * **何も入っていなければ何も変えず `empty`**（その日の1回は残る）。きょうの分が済んでいれば `used`。
 * @param {Life4} s 書類（書き換えない）
 * @param {number} lanes 枠の数
 * @param {number} now 貼った時刻
 * @return {{edit: Edit4, n: number} | {miss: TipMiss4}} 書く `edit` と本数か、付かない訳
 *   （操作の断りの `why` とは別の欄。貼ることは断っていない）
 */
export function postEdit4(
  s: Life4,
  lanes: number,
  now: number,
): {edit: Edit4; n: number} | {miss: TipMiss4} {
  const t = structuredClone(s);
  settleEdit(t, lanes, now);
  const e = editOf(t);
  const day = day4(now);
  const had = e.tip && e.tip.day === day ? e.tip.n : 0;
  if (had >= K["K-73"].perDay) return {miss: "used"};
  const n = used(e);
  if (!n) return {miss: "empty"};
  e.tip = {day, n: had + 1};
  e.sweep = day;
  useSweep(e, now);
  return {edit: e, n};
}

/**
 * 列と枠に入っている数（K-42 で数える分）。
 * @param {Edit4} e 編集所
 * @return {number} 数
 */
function used(e: Edit4): number {
  const k = shownEdit4(e);
  return k.queue.length + busyLanes(k).length;
}

/**
 * **列に入れる**（V-B08-2・V-B08-8）。素材を持ち物から出して列の後ろに足し、空いた枠へすぐ入れる。
 * どれか1つでも足りない・素材でない・K-42 を超えるなら、何も変えずに断る。
 * @param {Life4} s 書類（書き換える）
 * @param {Array<[string, number]>} items 素材の鍵と数（並びの順に入れる）
 * @param {number} lanes 枠の数
 * @param {number} now いま
 * @return {{n: number} | {why: string}} 入れた数か、断る理由
 */
export function addEdit(
  s: Life4,
  items: readonly [string, number][],
  lanes: number,
  now: number,
): {n: number} | {why: WhyOf4<"edit.add">} {
  const need: Record<string, number> = {};
  for (const [key, n] of items) {
    if (!isMediaKey4(key) || !parseMediaKey(key)) return {why: "bad-request"};
    need[key] = (need[key] ?? 0) + n;
  }
  for (const [key, n] of Object.entries(need)) {
    if (itemCount4(s, s.island, key) < n) return {why: "no-item"};
  }
  settleEdit(s, lanes, now);
  const e = editOf(s);
  const total = Object.values(need).reduce((a, b) => a + b, 0);
  if (used(e) + total > K["K-42"]) return {why: "queue-full"};
  for (const [key, n] of items) {
    takeItem4(s, s.island, key, n);
    for (let i = 0; i < n; i++) e.queue.push({key, at: now});
  }
  s.edit = e;
  settleEdit(s, lanes, now);
  return {n: total};
}

/**
 * **列から外して持ち物に戻す**（V-B08-8）。まだ始まっていない分だけ（列の後ろから）。
 * 待っている数が足りなければ、何も変えずに `started`（始まったものは取り消さない）。
 * @param {Life4} s 書類（書き換える）
 * @param {string} key 素材の鍵
 * @param {number} n 数
 * @param {number} now いま
 * @return {{n: number} | {why: string}} 戻した数か、断る理由
 */
export function backEdit(
  s: Life4,
  key: string,
  n: number,
  now: number,
): {n: number} | {why: WhyOf4<"edit.back">} {
  const e = editOf(s);
  const at: number[] = [];
  for (let i = e.queue.length - 1; i >= 0 && at.length < n; i--) {
    if (e.queue[i].key === key) at.push(i);
  }
  if (at.length < n) return {why: "started"};
  for (const i of at) e.queue.splice(i, 1);
  s.edit = e;
  addItem4(s, s.island, key, n, now);
  return {n};
}

/** 受け取った分（`got.edit`） */
export type Taken4 = {
  n: number;
  coins: number;
  items: {key: string; n: number; coins: number}[];
};

/**
 * **まとめて受け取る**（V-B08-6・V-B08-7）。できた分を全部コインに換える。無ければ `no-done`。
 * @param {Life4} s 書類（書き換える）
 * @return {Taken4 | {why: string}} 受け取った分か、断る理由
 */
export function takeEdit(s: Life4): Taken4 | {why: WhyOf4<"edit.take">} {
  const e = editOf(s);
  if (!e.done.length) return {why: "no-done"};
  const by = new Map<string, {n: number; coins: number}>();
  let coins = 0;
  for (const d of e.done) {
    const c = rewardOf(d.key);
    coins += c;
    const cur = by.get(d.key) ?? {n: 0, coins: 0};
    by.set(d.key, {n: cur.n + 1, coins: cur.coins + c});
  }
  const n = e.done.length;
  e.done = [];
  delete e.swept;
  s.edit = e;
  s.coins = (Number(s.coins) || 0) + coins;
  return {n, coins,
    items: [...by].map(([key, v]) => ({key, n: v.n, coins: v.coins}))};
}

/**
 * **進める**（時間短縮の入口。V-B08-9・V-D06-6）。進める分に足して当てる。報酬は変えない。
 * @param {Life4} s 書類（書き換える）
 * @param {number} ms 進める時間
 * @param {number} lanes 枠の数
 * @param {number} now いま
 */
export function boostEdit(
  s: Life4,
  ms: number,
  lanes: number,
  now: number,
): void {
  if (!(ms > 0)) return;
  settleEdit(s, lanes, now);
  const e = editOf(s);
  e.boost = (Number(e.boost) || 0) + ms;
  s.edit = e;
  settleEdit(s, lanes, now);
}

/* ======================================================= 画面に返す形 */

/**
 * 素材1つの見え方。`media` は素材の絵の参照（写真の道・配信。持ち物と図鑑と同じ `mediaRef4` の1本。
 * V-H03-1）。編集所の画面が、編集中・待ち・できた分・持っている素材を絵で並べる（VU-60）。
 * 在庫から外した品は null
 */
export type MediaLine4 = {
  key: string;
  kind: "video" | "photo";
  name: string;
  star: number;
  media: MediaRef4 | null;
};

/**
 * 素材の見え方（在庫から外した品は、鍵の名前の部分）。
 * @param {string} key 鍵
 * @return {MediaLine4} 見え方
 */
function lineOf(key: string): MediaLine4 {
  const v = parseMediaKey(key);
  const star = Number(key.slice(key.lastIndexOf(":") + 1)) || 1;
  const media = mediaRef4(key);
  return v ? {key, kind: v.kind, name: v.name, star: v.star, media} :
    {key, kind: key.startsWith("v:") ? "video" : "photo",
      name: key.split(":")[1] ?? key, star, media};
}

/**
 * 編集所のうち、画面に返す分（品の表から消えた素材は、書類に残して返さない。番号の字がそのまま出ていた）。
 * @param {Edit4} e 編集所
 * @return {Edit4} 返す分
 */
function shownEdit4(e: Edit4): Edit4 {
  const known = (x: {key: string}) => parseMediaKey(x.key) !== null;
  return {...e, queue: e.queue.filter(known), done: e.done.filter(known),
    lanes: Object.fromEntries(Object.entries(e.lanes)
      .filter(([, l]) => known(l)))};
}

/** 画面に返す編集所の欄 */
export type EditView4 = {
  /** 同時処理枠の数（K-43）と上限 */
  lanes: number;
  maxLanes: number;
  /** 列に入れておける数（K-42）と、いま入っている数 */
  cap: number;
  used: number;
  /** 1本の時間（分。いまの美食家のレベル）と基礎の時間（K-44） */
  min: number;
  baseMin: number;
  gourmetLv: number;
  /** 処理中（枠の番号の順） */
  busy: (MediaLine4 & {lane: number; startedAt: number; endsAt: number})[];
  /** 列で待っている分（同じ鍵の続きはまとめる。先頭から） */
  queue: (MediaLine4 & {n: number})[];
  /** 列が全部できあがる時刻の見込み（無ければ null） */
  lastAt: number | null;
  /** できた分 */
  done: {n: number; coins: number; items: (MediaLine4 & {n: number;
    coins: number})[]};
  /** 持ち物の素材（入れたときの報酬と、売店で売った値） */
  media: (MediaLine4 & {n: number; coins: number; direct: number})[];
  /** 進める分の残り（分） */
  boostMin: number;
  /**
   * 付せんの特典（今日付いた回数・1日の回数・まだ使っていない1回があるか・特典で仕上がって受け取っていない
   * 分の時刻と本数）
   */
  tip: {today: number; perDay: number; held: boolean;
    swept: {at: number; n: number} | null};
};

/**
 * 列が全部できあがる時刻の見込み（いまのレベルの時間で。試算の `editDrainSec` と同じ数え方）。
 * 列の品は、処理中の数が枠の数より少ないときだけ入る（`refill`）ので、枠の数ぶんの入口は「空いている枠
 * （いま）と処理中の終わる時刻」のうち遅いほうから枠の数だけ（持ち越した枠が多いあいだは、それが出るまで
 * 待つ。V-G04-4）。同じ島のあいだは、枠ごとの終わる時刻（空いていればいま）と同じ。
 * @param {Edit4} e 編集所
 * @param {number} lanes 枠の数
 * @param {number} now いま
 * @param {number} ms 1本の時間
 * @return {number | null} 時刻
 */
export function lastAtOf(
  e: Edit4,
  lanes: number,
  now: number,
  ms: number,
): number | null {
  const busy = busyLanes(e);
  if (!busy.length && !e.queue.length) return null;
  const all = busy.map(([, l]) => Math.max(l.endsAt, now));
  for (let n = busy.length; n < lanes; n++) all.push(now);
  all.sort((a, b) => a - b);
  const ends = all.slice(Math.max(0, all.length - lanes));
  const last = all.length ? Math.max(...all) : now;
  for (let i = 0; i < e.queue.length; i++) {
    let j = 0;
    for (let x = 1; x < ends.length; x++) if (ends[x] < ends[j]) j = x;
    ends[j] = Math.max(ends[j], now) + ms;
  }
  return Math.max(last, ...ends);
}

/**
 * 画面に返す形（読むだけ。取引の頭の片付けのあとに呼ぶ）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @return {EditView4} 形
 */
export function editView(s: Life4, world: World4, now: number): EditView4 {
  const e = shownEdit4(editOf(s));
  const lanes = lanesOf(world);
  const lv = gourmetLevel(s);
  const ms = editMs4(lv);
  const queue: EditView4["queue"] = [];
  for (const q of e.queue) {
    const last = queue[queue.length - 1];
    if (last && last.key === q.key) last.n += 1;
    else queue.push({...lineOf(q.key), n: 1});
  }
  const by = new Map<string, number>();
  for (const d of e.done) by.set(d.key, (by.get(d.key) ?? 0) + 1);
  const items = [...by].map(([key, n]) => ({...lineOf(key), n,
    coins: rewardOf(key) * n}));
  const media: EditView4["media"] = [];
  for (const [key, n] of bagEntries4(s, s.island)) {
    if (!isMediaKey4(key) || !parseMediaKey(key)) continue;
    media.push({...lineOf(key), n, coins: rewardOf(key),
      direct: mediaPrice(key) ?? 0});
  }
  media.sort((a, b) => b.kind.localeCompare(a.kind) ||
    a.name.localeCompare(b.name) || b.star - a.star);
  const t = K["K-73"];
  return {
    lanes,
    maxLanes: maxLanes(),
    cap: K["K-42"],
    used: used(e),
    min: ms / 60_000,
    baseMin: K["K-44"].baseMin,
    gourmetLv: lv,
    busy: busyLanes(e)
      .map(([id, l]) => ({...lineOf(l.key), lane: laneNo(id),
        startedAt: l.startedAt, endsAt: l.endsAt}))
      .sort((a, b) => a.lane - b.lane),
    queue,
    lastAt: lastAtOf(e, lanes, now, ms),
    done: {n: e.done.length,
      coins: items.reduce((a, x) => a + x.coins, 0), items},
    media,
    boostMin: (Number(e.boost) || 0) / 60_000,
    tip: {today: e.tip && e.tip.day === day4(now) ? e.tip.n : 0,
      perDay: t.perDay, held: !!e.sweep,
      swept: e.swept ? {at: e.swept.at, n: e.swept.n} : null},
  };
}
