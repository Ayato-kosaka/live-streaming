/**
 * **Ver.4 の島で、ほかの人が歩いて見える**ための取り決め。（#1713。いまの G-102〜G-104 を Ver.4 の島で読む。
 * 読み方は移行の文書 表8-13）
 *
 * 書き方・読み方・間・人数は、いまの版の道具（`../walkers.ts` の `startWalk`・`restWalk`）をそのまま使う。
 * ここが決めるのは2つだけ。
 *
 * - **印の置き場の島の名前**（`WALK_ISLAND4`）。いまの版の島（`balkans`）と分ける。Ver.4 の島は店と宿の置き場が
 *   いまの島と違うので、同じ置き場に書くと、いまの版の島を歩く人の画面に、Ver.4 の島の座標で人が立つ（切り替えまで、
 *   テスターではない人の島を1画素も変えない）。名前は仮で、決めるのは切り替えの決定の記録（V-X07-6）。
 *   ルール（`firestore.rules` の `gameWalk/{island}`）は島の名前を英小文字 1〜20 字で受けるので、ルールは直さない
 * - **書く印**（`walkMark4`）。書くのは描いたキャラクターの姿で歩く人だけ（G-102）。手に持つのは料理（`dish`）と、
 *   料理のほかの品（珍品・外食・名所の写真。`item`。2026-12-20 まで印に欄が無く、ほかの人の画面では手が空だった。
 *   ルールの `gameWalk` の `item`・`photo`）。連れたペット（V-A03-1）は、島に絵の在る子だけを
 *   種類の ID で載せる（ルールの `gameWalk` の `pet`。英小文字・数字・ハイフンの30字まで。読み方は表8-15）
 */

import type { Carry, Turn, Wear4 } from "@/lib/held";

/** Ver.4 の島の印の置き場（`gameWalk/{WALK_ISLAND4}/walkers/{uid}`）。仮の名前（V-X07-6） */
export const WALK_ISLAND4 = "balkansvfour";

/** 品の向き（傾き・左右の反転。#1979）。傾けず返さないなら欄を足さない */
const turn = (w: Turn): Turn => ({ ...(w.r ? { r: w.r } : {}), ...(w.f ? { f: true } : {}) });

/**
 * 書く印の絵と手に持つもの・連れているペット（書かない人は null）。
 * @param look いまの姿（描いたキャラクターなら `{kind: "char", id}`）
 * @param wear 描き手に渡している着せ替え（料理か料理のほかの品と、連れて歩くペットを印に載せる。`wearOf4` が島に絵の在るものだけに
 *   してある）
 * @return 印の絵と手に持つ品と、連れているペット
 */
export function walkMark4(
  look: { kind: string; id?: string },
  wear: Wear4 | null,
): { icon: string; wear: Wear4 | null; pet: string | null } | null {
  if (look.kind !== "char" || !look.id) return null;
  return {
    icon: look.id,
    wear: wear?.dish
      ? { dish: wear.dish, x: wear.x, y: wear.y, s: wear.s, ...turn(wear) }
      : wear?.item
        ? { dish: null, item: { src: wear.item.src, photo: wear.item.photo }, x: wear.x, y: wear.y, s: wear.s, ...turn(wear) }
        : null,
    pet: wear?.pet ?? null,
  };
}

/** 着せ替えの欄（口の `book.wear`。ここで読む欄だけ） */
export type WearIn4 = {
  pet?: string | null;
  x: number;
  y: number;
  s: number;
  /** 品の向き（傾きの度・左右の反転）。前からの答えには無い */
  r?: number;
  f?: boolean;
  /** 手に持つ絵（口の `Hold4`。料理 `{kind: "dish", recipe}`・珍品 `{kind: "rare", art}`・外食と名所 `{kind: "media", photo, …}`） */
  hold?: { kind: string; recipe?: string; art?: string; photo?: string } | null;
};

/**
 * **描き手へ渡す着せ替え**（手に持つ品と、連れて歩くペット。V-A02-1）。ペットは迎えた子の絵が島に在るときだけ
 * 足元について歩かせる。料理は今までどおり `dish`（島に絵の在る料理だけ）。料理のほかの品（珍品・外食・名所の写真）は
 * `item` に、アラート・着せ替えの見本と同じ関数（`lib/held.ts` の `carryOf`。`ok.carry`）で決めた絵の道を渡す（2026-12-20 まで
 * 料理のほかの品を捨てていて、着せ替えで持たせても島を歩く姿の手に出なかった）。
 * 歩いた距離は数えない・送らない（満腹度は時間でだけ減る。V-C08-6）。
 * @param w 口の着せ替え（無ければ null）
 * @param ok 島に絵があるか（ペットの id・料理の slug）と、料理のほかの品の絵を決める関数（島の画面は `lib/held.ts` の
 *   `carryOf` を渡す。このファイルは型のほかを import しない〈見張りが1枚で組み立てて読む〉ので、受け取って使う）
 * @return 描き手の着せ替え
 */
export function wearOf4(
  w: WearIn4 | null | undefined,
  ok: { pet: (id: string) => boolean; dish: (slug: string) => boolean; carry?: (raw: unknown) => Carry | null },
): Wear4 | null {
  if (!w) return null;
  const recipe = w.hold?.kind === "dish" ? (w.hold.recipe ?? null) : null;
  const other = w.hold && w.hold.kind !== "dish" && ok.carry ? ok.carry({ hold: w.hold, x: w.x, y: w.y, s: w.s }) : null;
  return {
    dish: recipe && ok.dish(recipe) ? recipe : null,
    item: other ? { src: other.src, photo: other.photo } : null,
    x: w.x,
    y: w.y,
    s: w.s,
    ...turn(w),
    pet: w.pet && ok.pet(w.pet) ? w.pet : null,
  };
}
