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
 * - **書く印**（`walkMark4`）。書くのは描いたキャラクターの姿で歩く人だけ（G-102）。手に持つのは料理だけ
 *   （印の欄はルールが決めていて、料理のほかの品と連れたペットの欄は無い）
 */

import type { Wear } from "@/content/game";

/** Ver.4 の島の印の置き場（`gameWalk/{WALK_ISLAND4}/walkers/{uid}`）。仮の名前（V-X07-6） */
export const WALK_ISLAND4 = "balkansvfour";

/**
 * 書く印の絵と手に持つもの（書かない人は null）。
 * @param look いまの姿（描いたキャラクターなら `{kind: "char", id}`）
 * @param wear 描き手に渡している着せ替え（料理だけを印に載せる）
 * @return 印の絵と手に持つ料理
 */
export function walkMark4(look: { kind: string; id?: string }, wear: Wear | null): { icon: string; wear: Wear | null } | null {
  if (look.kind !== "char" || !look.id) return null;
  return { icon: look.id, wear: wear?.dish ? { dish: wear.dish, x: wear.x, y: wear.y, s: wear.s } : null };
}

/** 着せ替えの欄（口の `book.wear`。ここで読む欄だけ） */
export type WearIn4 = {
  pet?: string | null;
  x: number;
  y: number;
  s: number;
  hold?: { kind: string; recipe?: string } | null;
};

/**
 * **描き手へ渡す着せ替え**（手に持つ料理と、連れて歩くペット。V-A02-1）。ペットは迎えた子の絵が島に在るときだけ
 * 足元について歩かせる。料理のほかの品（珍品・名所の写真・外食の料理）は、描き手が料理の絵しか手に持てないので渡さない。
 * 歩いた距離は数えない・送らない（満腹度は時間でだけ減る。V-C08-6）。
 * @param w 口の着せ替え（無ければ null）
 * @param ok 島に絵があるか（ペットの id・料理の slug）
 * @return 描き手の着せ替え
 */
export function wearOf4(w: WearIn4 | null | undefined, ok: { pet: (id: string) => boolean; dish: (slug: string) => boolean }): Wear | null {
  if (!w) return null;
  const recipe = w.hold?.kind === "dish" ? (w.hold.recipe ?? null) : null;
  return {
    dish: recipe && ok.dish(recipe) ? recipe : null,
    x: w.x,
    y: w.y,
    s: w.s,
    pet: w.pet && ok.pet(w.pet) ? w.pet : null,
  };
}
