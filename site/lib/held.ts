/**
 * 持たせた料理を、キャラクターの絵に重ねる決まり。**重ね方はここの1か所。**
 *
 * 決まりは `docs/island-character.md` C-12〜C-14、理由は決定の記録 0057。
 * 島・図鑑・`/me`・カード・配信のアラート（Expo の `app/alertbox`）が、
 * みんなここを読む。アラートからも読むので、**`@/` の道を使わない**
 * （Expo では `@/` が別の場所を指す。`../content/*` だけを相対で読む）。
 *
 * ## 位置の決まり（C-13）
 *
 * 値は**キャラクターの絵の枠**（透明なふちも含めた、絵1枚ぶん）に対する割合。
 *
 *   - `x`・`y` … 料理の**中心**。左上が (0, 0)、右下が (1, 1)
 *   - `s`      … 料理を収める**正方形の一辺**。枠の**短いほう**の辺に対して
 *
 * 料理の絵は、その正方形の中に `contain` で置く（縦横比を変えない）。
 * 幅（128 / 256 / 640 / 縮める前）が違っても、枠の比は同じなので同じ所に乗る。
 *
 * ## 体の大きさは変えない
 *
 * 置き方（`content/characterBox.ts` の `charPlace`・`charFit`、カードの
 * `opaqueBox`）は**体だけ**で決める。料理を持ったら体が縮む、を起こさない。
 * アラートだけは字と重ねないために、体と料理を合わせた範囲で箱に収める（`heldUnion`）。
 *
 * ## Ver.4 の着せ替え（手に持つ品と、連れて歩く子。VU-36・V-A06-1・V-C09-4）
 *
 * 料理のほかに、外食・名所の写真・珍品も手に持つ（`carryOf`）。位置と大きさの決まりは料理と同じ
 * （`heldRect`・`containIn`・`WEAR_RANGE`）。連れて歩く子は、体の足もとの横に、持ち主の足の前へ少し重ねて立たせる（`petBox`）。
 * どちらを描くか（Ver.4 の写しか、いまの版の持つ料理か）は、名簿の1人ごとに `wearOf` が決める。
 */
import { GAME_RECIPES, WEAR_RANGE, WEAR_TILT, findPet, type Wear } from "../content/game";

import { heldRect, containIn, heldUnion, turnCss, type Held, type Rect, type Turn } from "./heldBox";
export { heldRect, containIn, heldUnion, turnCss };
export type { Held, Rect, Turn };

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;

const within = (v: unknown, r: readonly [number, number]): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= r[0] && v <= r[1];

/** くらしで作れる料理（`GAME_RECIPES`）の slug。料理の絵は、この料理にだけ描いてある */
const DISHES = new Set<string>();
for (const g of GAME_RECIPES) {
  DISHES.add(g.slug);
}

/**
 * 料理の絵の URL。**料理の絵を引くのはここだけ。** 無ければ null（描かない）。
 *
 * 絵は島のくらしの料理の絵（`/game/dish/<slug>.webp`。`/game/art.json` に並ぶ。#1635）。
 * くらしの板・島の上・持たせる見本と同じ1枚なので、作った皿と持っている皿が同じに見える。
 *
 * 道は `/` から始まる同じ置き場の道。島の画面もアラート（同じ置き場に出る）も、
 * そのまま読める。
 */
export function dishSrc(slug: string): string | null {
  return DISHES.has(slug) ? `/game/dish/${slug}.webp` : null;
}

/**
 * 口から来た値を、重ねてよい形に直す。**少しでもおかしければ null（重ねない）。**
 *
 * 受けるのは `{dish | slug, x, y, s}`（`/state` の `held`・アラートの名簿は `dish`、
 * 書類の `wearing.dish` は `slug`）。幅（`WEAR_RANGE`）の外・絵の無い料理は重ねない
 * ——**丸めて端に寄せると、本人が決めた位置と違う絵が出る。**
 */
export function heldOf(raw: unknown): Held | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const dish = typeof o.dish === "string" ? o.dish : typeof o.slug === "string" ? o.slug : "";
  if (!SLUG.test(dish) || !dishSrc(dish)) return null;
  if (!within(o.x, WEAR_RANGE.x) || !within(o.y, WEAR_RANGE.y) || !within(o.s, WEAR_RANGE.s)) return null;
  return { dish, x: o.x, y: o.y, s: o.s };
}

/* ====================================================================
   Ver.4 の着せ替え（手に持つ品と、連れて歩く子。VU-36・V-A06-1・V-C09-4）
   ==================================================================== */

/**
 * 手に持つ品の絵と位置（料理・外食・名所の写真・珍品）。位置と大きさは料理と同じ決まり（C-13）。
 * `photo` は外食と名所の写真（白い縁の1枚として持つ。縁の幅は `PHOTO_EDGE`）。
 */
export type Carry = { src: string; photo: boolean; x: number; y: number; s: number } & Turn;

/** 珍品の絵の鍵（`content/game.ts` の `RARE_ITEMS`・Ver.4 で足した珍品の `art`）。絵は `/game/item/<鍵>.webp` */
const RARE_ART = /^rare-[a-z0-9][a-z0-9-]{0,63}$/;
/** 写真の道。同じ置き場の絵だけ（`//` で始まる外の道・`..`・問い合わせの字は通さない） */
const PHOTO_PATH = /^\/[A-Za-z0-9_-][A-Za-z0-9._/-]{0,199}\.(?:webp|png|jpe?g)$/;

/**
 * Ver.4 の料理の絵。いまの料理は `dishSrc`、Ver.4 で足した料理も同じ置き場（`/game/dish/<id>.webp`。
 * `/game/art.json` の料理の行と同じ形。自己テストが目録と突き合わせる）。
 */
export function dish4Src(id: string): string | null {
  return dishSrc(id) ?? (SLUG.test(id) ? `/game/dish/${id}.webp` : null);
}

/** 珍品の絵（絵の鍵 `rare-<id>` → `/game/item/rare-<id>.webp`。目録 `/game/art.json` と同じ形） */
export function rareSrc(art: string): string | null {
  return RARE_ART.test(art) ? `/game/item/${art}.webp` : null;
}

/**
 * 口から来た Ver.4 の品（`{hold: {kind, …}, x, y, s, r?, f?}`。`functions/src/islandCharacter.ts` の `wear4Of`）を、
 * 重ねてよい形に直す。**少しでもおかしければ null（重ねない）。** 幅（`WEAR_RANGE`）の外も重ねない。
 */
export function carryOf(raw: unknown): Carry | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const h = o.hold && typeof o.hold === "object" ? (o.hold as Record<string, unknown>) : null;
  if (!h) return null;
  let src: string | null = null;
  let photo = false;
  if (h.kind === "dish" && typeof h.recipe === "string") src = dish4Src(h.recipe);
  if (h.kind === "rare" && typeof h.art === "string") src = rareSrc(h.art);
  if (h.kind === "media" && typeof h.photo === "string" && PHOTO_PATH.test(h.photo) && !h.photo.split("/").includes("..")) {
    src = h.photo;
    photo = true;
  }
  if (!src) return null;
  if (!within(o.x, WEAR_RANGE.x) || !within(o.y, WEAR_RANGE.y) || !within(o.s, WEAR_RANGE.s)) return null;
  /* 向き（`r` 度・`f` 反転。#1979）。**無い品は欄ごと足さない**（前からの品の形も絵も変えない） */
  if (o.r !== undefined && !within(o.r, WEAR_TILT)) return null;
  if (o.f !== undefined && typeof o.f !== "boolean") return null;
  return { src, photo, x: o.x, y: o.y, s: o.s, ...turnOf(o as Turn) };
}

/** 向きの欄だけを抜き出す（傾けず返さないなら、空） */
export const turnOf = (t: Turn | null | undefined): Turn => ({ ...(t?.r ? { r: t.r } : {}), ...(t?.f ? { f: true } : {}) });

/**
 * 島を歩く姿（描き手 `components/game/scene.ts`）に渡す、**料理のほかの手に持つ品**（珍品・外食・名所の写真）。
 * 絵の道と写真かどうかは `carryOf` の答えのまま（アラート・着せ替えの見本と同じ1枚）。写真は描き手が白い縁の1枚にする
 * （縁の幅は `PHOTO_EDGE`・`PHOTO_EDGE_BOTTOM`。アラートと同じ）。料理は今までどおり `Wear.dish` で渡す
 */
export type WearItem = { src: string; photo: boolean };

/** 島に立つ人（住人・ほかの人）の手に持つ絵。料理は `dish` から引き、料理のほかの品は絵の道 `src` と写真か */
export type HeldArt = Held & { src?: string; photo?: boolean };

/** 描き手に渡す着せ替え（料理と連れて歩く子に、料理のほかの品を足したもの） */
export type Wear4 = Wear & { item?: WearItem | null };

/** いまの版の持つ料理（`heldOf` を通したもの）を、手に持つ品の形にする（描き方は前と同じ1枚） */
export function carryOfHeld(h: Held | null): Carry | null {
  const src = h ? dishSrc(h.dish) : null;
  return h && src ? { src, photo: false, x: h.x, y: h.y, s: h.s } : null;
}

/** 写真の白い縁の幅（品の正方形の一辺に対する割合）。下の縁だけ `PHOTO_EDGE_BOTTOM`（手に持つ写真の1枚に見せる） */
export const PHOTO_EDGE = 0.07;
export const PHOTO_EDGE_BOTTOM = 0.2;

/**
 * 連れて歩く子の絵（`content/game.ts` の `PETS` の `art`。`pet-<名>` → `/game/pet/<名>.webp`）。
 * 迎えられる子でなければ null（描かない）。
 */
export function petSrc(id: unknown): string | null {
  const def = typeof id === "string" ? findPet(id) : undefined;
  return def && /^pet-[a-z0-9][a-z0-9-]*$/.test(def.art) ? `/game/pet/${def.art.slice(4)}.webp` : null;
}

/** 子の背は、体の背（測った外接矩形の高さ）の 0.4。島の近景と同じ割合（`scene.ts` の `PET_H` 24 ÷ `AVATAR_H` 60） */
export const PET_SHARE = 0.4;
/**
 * 子の絵を、体の外接矩形の中へ食い込ませる割合（子の絵の幅に対して）。子は持ち主の足の**前**に少し重なって並ぶ。
 * 子を足すと箱に収める範囲が横に広がり、そのぶん体が縮む。0.65 は、子の顔を持ち主の足に隠させずに、
 * 体の縮みを2割未満に収める数（`ayato` の絵と城主のピポで体の背が子の無い人の 83%。0.25・体の外に並べると 61%）
 */
export const PET_TUCK = 0.65;

/** 子の絵の縦横比（幅÷高さ）。読めないうちの代わりの数（いまの子の絵は 0.76〜1.48） */
const PET_AR_FALLBACK = 1;

/** 子を立たせる側と、その子の絵の縦横比（幅÷高さ。絵を読んで測った数） */
export type PetAt = { side: "left" | "right"; ar: number };

/**
 * 子を立たせる側。品を右に持つ人（`x` が 0.5 以上）と何も持たない人は左、左に持つ人は右（品と子を重ねない）。
 * 子の絵は右向きなので、左に立てばそのまま持ち主を向き、右に立つときは左右を返す。
 */
export function petSide(carry: { x: number } | null): "left" | "right" {
  return carry && carry.x < 0.5 ? "right" : "left";
}

/**
 * 子の枠（絵の枠に対する割合 `[左, 上, 幅, 高さ]`）。**体の足もと**（体の外接矩形の下の辺）に下の辺をそろえ、
 * 体の横から `PET_TUCK` だけ食い込ませる。枠は子の絵の縦横比そのまま（余白の無い枠。余白のぶん体を縮めない）。
 * @param body 描かれた体の範囲（枠に対する割合）
 * @param ar 絵の枠の縦横比（幅÷高さ）
 * @param petAr 子の絵の縦横比（幅÷高さ）
 */
export function petBox(
  body: readonly [number, number, number, number],
  ar: number,
  side: "left" | "right",
  petAr: number,
): [number, number, number, number] {
  const a = ar > 0 && Number.isFinite(ar) ? ar : 1;
  const pa = petAr > 0 && Number.isFinite(petAr) ? petAr : PET_AR_FALLBACK;
  const h = PET_SHARE * body[3];
  /* 高さの割合 h の pa 倍の長さを、幅の割合へ（枠の幅 = 高さ × a） */
  const w = (h * pa) / a;
  const y = body[1] + body[3] - h;
  const x = side === "left" ? body[0] - w * (1 - PET_TUCK) : body[0] + body[2] - w * PET_TUCK;
  return [x, y, w, h];
}

/**
 * 体・手に持つ品・子を合わせた範囲（枠に対する割合）。**アラートの箱に収めるときだけ使う**（品も子も箱からはみ出さない。C-13）。
 * 品だけなら `heldUnion` と同じ答え（料理だけの人の置き方を1px も変えない）。何も無ければ体のまま。
 */
export function wearUnion(
  body: readonly [number, number, number, number],
  ar: number,
  carry: ({ x: number; y: number; s: number } & Turn) | null,
  pet: PetAt | null,
): [number, number, number, number] {
  const u = carry ? heldUnion(body, { dish: "", x: carry.x, y: carry.y, s: carry.s, r: carry.r }, ar) : ([...body] as [number, number, number, number]);
  if (!pet) return u;
  const p = petBox(body, ar, pet.side, pet.ar);
  const x0 = Math.min(u[0], p[0]);
  const y0 = Math.min(u[1], p[1]);
  const x1 = Math.max(u[0] + u[2], p[0] + p[2]);
  const y1 = Math.max(u[1] + u[3], p[1] + p[3]);
  return [x0, y0, x1 - x0, y1 - y0];
}

/** 名簿の1人に重ねるもの（手に持つ品と、連れて歩く子の絵） */
export type Wearing = { carry: Carry | null; pet: string | null };

/**
 * 名簿の1人（`GET /alertbox/{k}/characters` の `held`・`wear4`）から、重ねるものを決める。
 * - **Ver.4 が写した人**（`wear4` がある）は、Ver.4 の品と子。Ver.4 で外したら何も持たない（古い料理に戻さない）
 * - まだ写していない人は、いまの版の持つ料理（`held`。R55）。子はいない
 * - どちらも、形の崩れたもの・絵の無いものは重ねない
 */
export function wearOf(c: { held?: unknown; wear4?: unknown }): Wearing {
  const w = c.wear4;
  if (w && typeof w === "object") {
    const o = w as Record<string, unknown>;
    return { carry: carryOf(o.item), pet: petSrc(o.pet) };
  }
  return { carry: carryOfHeld(heldOf(c.held)), pet: null };
}

/**
 * 島の `/state` の `held`・`wear4` から、住人ごとに手に持つ絵と連れて歩く子を決める（V-A03-1・決定の記録 0139）。
 * 1人ごとの決め方はアラートと同じ `wearOf`（Ver.4 で外した人は、古い料理に戻さない）
 */
export function wornOf(s: { held?: Record<string, unknown> | null; wear4?: Record<string, unknown> | null }): { held: Map<string, HeldArt>; pets: Map<string, string> } {
  const held = new Map<string, HeldArt>();
  const pets = new Map<string, string>();
  for (const id of new Set([...Object.keys(s.held ?? {}), ...Object.keys(s.wear4 ?? {})])) {
    const wear4 = s.wear4?.[id] as { pet?: unknown } | undefined;
    const w = wearOf({ held: s.held?.[id], wear4 });
    if (w.carry) held.set(id, { dish: "", ...w.carry });
    if (w.pet) pets.set(id, String(wear4?.pet));
  }
  return { held, pets };
}
