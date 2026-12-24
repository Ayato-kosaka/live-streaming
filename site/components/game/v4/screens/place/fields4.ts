/**
 * **飲食店・塔・ペットの家・ショート編集所の画面が読む、口の欄の形と、時刻の言い方。**（VU-60・VU-61）
 *
 * 口（`functions/src/game/v4/*.ts` の `*View`）が返す欄の形を、画面の側で1か所に書く。値は口が返した数を
 * そのまま使い、ここで数え直さない（判定・星・時刻はサーバー。V-X08-1）。確かめ台（`*Bench.tsx`）の型は読まない
 * （遊ぶ人の画面は確かめ台を import しない。VU-12）。
 *
 * - 美食家: `gourmet.ts` の `GourmetView4`（正しい項目は、答えて判定が済んだ問いの分だけ届く。V-C05-11）
 * - 名所写真家: `photo.ts` の `PhotoView4`（撮っている名所は、撮れるまで届かない。V-C06-2）
 * - ペット: `pet.ts` の `PetView4`
 * - ショート編集所: `studio.ts` の `EditView4`（素材の絵は `media`。持ち物と図鑑と同じ参照。V-H03-1）
 */

import type { View4 } from "../../api4";
import type { PhotoCam, PhotoLook } from "../../photoCam";
import type { Shade4 } from "../../world/photo/geo";

/* ================================================================ 美食家（飲食店） */

/** 店と料理 */
export type Dish4 = {
  id: string;
  name: string;
  shop: string;
  city: string;
  date: string;
  v: string;
  photo: string;
  card: boolean;
  rarity: "common" | "uncommon" | "rare";
};

/** 持っている料理1つ（口の `gourmet.dishes`。どの通りの店で食べられるかと、いまの様子） */
export type OwnDish4 = {
  id: string;
  name: string;
  photo: string;
  street: string;
  streetName: string;
  eaten: boolean;
  /** いま出ている席（出ていなければ null） */
  seat: number | null;
  /** 席がどれも使ったあとなら、次に空く時刻 */
  backAt: number | null;
};

/** 1問（口は字だけを返す） */
/** 問い1つ。`pick` は当てはまる項目の数（1つを選ぶか、ぜんぶ選ぶか。前の口は返さない） */
export type Ask4 = { i: number; kind: "A" | "B"; q: string; hint: string; opts: string[]; pick?: number };

export type Eatery4View = {
  open: boolean;
  canPay: boolean;
  /** 1問の時計（秒。K-34。はじめての1軒は 0 で、数えない。V-C05-12） */
  sec: number;
  streets: {
    id: string;
    name: string;
    seats: { seat: number; free: boolean; backAt: number | null; dish: Dish4 | null; /** 島のどこに開いているか（`shop:<店>`・`cart:<置き場>`。V-C04-11） */ at: string | null }[];
  }[];
  /** 持っている料理（前の口は返さない） */
  dishes?: OwnDish4[];
  play: {
    id: string;
    dish: Dish4 & { intro: string; memory: string };
    /** 入った所（席の `at` と同じ形） */
    at: string;
    total: number;
    steps: { i: number; pts: number; picked: number[]; right: number[] }[];
    next: Ask4 | null;
  } | null;
};

/** 食事を終えた結果（`got.dined`） */
export type Dined4 = { dish: string; star: number; first: boolean; item: string };

export const eateryOf = (v: View4) => (v as View4 & { gourmet?: Eatery4View }).gourmet;

/* ================================================================ 名所写真家（塔） */

export type Tower4View = {
  open: boolean;
  canPay: boolean;
  /** 島に建った名所があるか（無ければ、遠くに何も見えない） */
  ready: boolean;
  /** いま撮れる名所の数（本人が布を外して物語を終えた名所のうち、習熟度で開いたもの。`photo.ts` の `photoView`）。0 なら、のぞいても断られる */
  pool?: number;
  /** まだ撮れない、建った名所の布の様子（`photo.ts` の `veilsOf4`。布を外すと物語。決定の記録 0092・V-F01-1） */
  veils?: { id: string; state: "veil" | "story" }[];
  /** 霧の中に漂う影（撮っている影は入っていない。何の名所かは言わない。`photo.ts` の `ShadeView4`） */
  shades?: Shade4[];
  /** `backs` は使った機会が戻る時刻（早い順）、`everyMs` は1つが戻るまでの長さ */
  chances: { free: number; size: number; nextAt: number | null; backs?: number[]; everyMs?: number };
  /** オーディオガイドの残り（機会が途切れない回数） */
  guide: number;
  playsLeft: number;
  /** 図鑑に載った名所の数（0 なら、まだ1枚も撮れていない人） */
  dex?: number;
  look: PhotoLook;
  play: {
    id: string;
    size: number;
    /** 選んだ影（影を選べる前に始めた1回には無い） */
    shade?: Shade4 | null;
    total: number;
    cam: PhotoCam;
    shots: { i: number; t: number; star: number | null }[];
  } | null;
};

/** 撮れた結果（`got.photo`） */
export type Shot4 = {
  star: number;
  first: boolean;
  landmark: { id: string; name: string; date: string; memory: string; photo: string; card: boolean; rarity?: "common" | "uncommon" | "rare" } | null;
  /** 撮れた光と、その名所でこれまでに撮った光（`photo.ts` の `LIGHTS4`） */
  light?: string;
  lights?: string[];
};

export const towerOf = (v: View4) => (v as View4 & { photo?: Tower4View }).photo;

/* ================================================================ ペット（ペットの家） */

/** ご飯のほかの世話（V-C08-1 の5つ） */
export type Care4 = "pet" | "bath" | "play" | "trick" | "walk";

export type PetOne4 = {
  id: string;
  name: string;
  art: string | null;
  bond: number;
  energy: { v: number; max: number; nextAt: number | null };
  full: { v: number; max: number; low: boolean; lowAt: number | null; room: boolean };
  cares: { kind: Care4; at: number | null; cost: number }[];
  tricks: { learned: string[]; next: { id: string; n: number; need: number } | null };
};

export type PetHouse4View = {
  open: boolean;
  cap: number;
  have: number;
  /** 次に飼える数が増えるペットのレベル（もう増えなければ null） */
  capAt?: number | null;
  /** 次に迎えるコイン（いまは迎えられなければ null） */
  price: number | null;
  shop: { id: string; name: string; from: string; art: string; adopted: boolean }[];
  pets: PetOne4[];
  dishes: { key: string; dish: string; star: number; n: number }[];
  trickNames: { id: string; name: string }[];
};

export const petHouseOf = (v: View4) => (v as View4 & { pet?: PetHouse4View }).pet;

/* ================================================================ ショート編集所 */

/** 素材の絵の参照（`bookview.ts` の `MediaRef4`） */
export type MediaRef4 = { photo: string; card: boolean; v: string; date: string; mark: "video" | "camera" };

/** 素材1つ */
export type Line4 = { key: string; kind: "video" | "photo"; name: string; star: number; media?: MediaRef4 | null };

/** ショートの案の付箋の特典（`studio.ts` の `EditView4` の `tip`。V-A06-4） */
export type Fusen4View = {
  /** 今日、特典の付いた付箋の数（1日 `perDay` 回まで） */
  today: number;
  perDay: number;
  /** 編集所が空のときに貼って、取っておいてある1回があるか */
  held: boolean;
  /** 特典で仕上がって、まだ受け取っていない分 */
  swept: { at: number; n: number } | null;
};

export type EditRoom4View = {
  /** 列に入れておける数と、いま入っている数 */
  cap: number;
  used: number;
  lanes: number;
  busy: (Line4 & { lane: number; startedAt: number; endsAt: number })[];
  queue: (Line4 & { n: number })[];
  lastAt: number | null;
  done: { n: number; coins: number; items: (Line4 & { n: number; coins: number })[] };
  media: (Line4 & { n: number })[];
  tip: Fusen4View;
};

export const editRoomOf = (v: View4) => (v as View4 & { edit?: EditRoom4View }).edit;

/* ================================================================ 時刻の言い方 */

/**
 * 時刻を「14:05」に（日本時間）。
 * @param at 時刻（ミリ秒）
 * @return 字
 */
export function clock4(at: number): string {
  const d = new Date(at + 9 * 3600_000);
  return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/**
 * 残りの時間を「あと12分」「あと1時間20分」に（1分に満たなければ「もうすぐ」）。
 * @param ms 残り（ミリ秒）
 * @return 字
 */
export function left4(ms: number): string {
  const m = Math.ceil(Math.max(0, ms) / 60_000);
  if (ms <= 0 || m < 1) return "もうすぐ";
  if (m < 60) return `あと${m}分`;
  const h = Math.floor(m / 60);
  return m % 60 ? `あと${h}時間${m % 60}分` : `あと${h}時間`;
}
