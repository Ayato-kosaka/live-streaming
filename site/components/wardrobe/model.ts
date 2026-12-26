/**
 * **着せ替えの中身を、くらしの口の答え（`View4`）から読む。**（VU-34〜VU-36。画面と口を知らない関数だけ）
 *
 * | 関数 | 返すもの | 元 |
 * | --- | --- | --- |
 * | `holdsOf` | 手に持てる品（図鑑に載った料理・外食・名所の写真・珍品と、買って手元に在る品）。新しい順 | `book.parts` と `book.hand` の `wear: true` の項目（`functions/src/game/v4/bookview.ts`） |
 * | `kindsOf` | 品の種類（料理・外食・名所・珍品）のうち、品のあるもの。絞り込みの札 | 品の鍵の頭 |
 * | `petsOf` | 迎えた子（なかよし度・おなか） | `pet.pets`（`functions/src/game/v4/pet.ts` の `petView`） |
 * | `wearNowOf` | いま付けている品・子・位置と大きさ | `book.wear` |
 * | `carryAt` | 見本とアラートに重ねる品の形（`lib/held.ts` の `carryOf` を通す。アラートと同じ1本） | |
 *
 * - 位置と大きさの幅は `WEAR_RANGE` の1か所（`content/game.ts`）。ここで別の数を持たない
 * - 品の絵の道はアラートと同じ関数（`dish4Src`・`rareSrc`・写真の道）で引く。見本とアラートで別の絵を出さない
 */

import { WEAR_DEFAULT, WEAR_RANGE, WEAR_TILT, findPet, findRare } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { carryOf, dish4Src, petSrc, rareSrc, type Carry } from "@/lib/held";
import type { View4 } from "@/components/game/v4/api4";
import { whyLines4 } from "@/components/game/v4/why4";

/** 手に持つ絵（`bookview.ts` の `Hold4`） */
export type Hold = { kind: "dish"; recipe: string } | { kind: "media"; photo: string } | { kind: "rare"; art: string };

/** 手に持てる品の1つ */
export type HoldOne = {
  /** 図鑑の鍵（`d:`・`o:`・`l:`・`r:`） */
  key: string;
  name: string;
  /** 格子に出す絵（アラートと同じ絵） */
  pic: string;
  hold: Hold;
  /** 写真（白い縁の1枚にして持つ） */
  photo: boolean;
  /** 買っただけの品（図鑑に載っていない。手元から無くなると外れる。V-A02-3） */
  bought: boolean;
};

/** 迎えた子の1匹 */
export type PetOne = {
  id: string;
  name: string;
  src: string;
  bond: number;
  full: { v: number; max: number; low: boolean };
};

/** いまの着せ替え（品の鍵・子の id・品の位置と大きさ・傾き `r`〈度〉と左右の反転 `f`） */
export type WearNow = { item: string | null; pet: string | null; x: number; y: number; s: number; r: number; f: boolean };

/** 口の答えのうち、ここが読む欄（`View4` に型の無い欄） */
type BookItem = { key: string | null; at: number | null; name?: string; art?: { photo?: unknown }; wear?: true; items?: BookItem[] };
type Shape = View4 & {
  /** `hand` は、図鑑に載っていないが手元に在って手に持てる品（前の口は返さない） */
  book?: { parts?: { items?: BookItem[] }[]; hand?: Omit<BookItem, "items">[]; wear?: Partial<WearNow> | null };
  pet?: { pets?: { id: string; name?: string; bond?: number; full?: { v?: number; max?: number; low?: boolean } }[] };
};

const idOf = (key: string) => key.slice(key.indexOf(":") + 1);

/** 品の鍵から、手に持つ絵（サーバーの `holdArt4` と同じ分け方） */
function holdOf(it: BookItem & { key: string }): Hold | null {
  const head = it.key.slice(0, it.key.indexOf(":"));
  const id = idOf(it.key);
  if (head === "d") return { kind: "dish", recipe: id };
  if (head === "r") return { kind: "rare", art: findRare(id)?.art ?? `rare-${id}` };
  const photo = it.art?.photo;
  return typeof photo === "string" ? { kind: "media", photo } : null;
}

/** 絵の道（`carryOf` と同じ関数。読めない品は null で、並べない。VU-10） */
function picOf(h: Hold): string | null {
  if (h.kind === "dish") return dish4Src(h.recipe);
  if (h.kind === "rare") return rareSrc(h.art);
  return carryOf({ hold: h, x: 0.5, y: 0.5, s: 0.3 })?.src ?? null;
}

/** 品の名前（料理は料理の記録から。ほかは口の名前） */
function nameOf(it: BookItem & { key: string }): string {
  if (it.key.startsWith("d:")) return recipeBySlug(idOf(it.key))?.name ?? it.name ?? idOf(it.key);
  return it.name ?? idOf(it.key);
}

/**
 * 手に持てる品（図鑑に自分で載せたか、買って手元に在って、手に持つ絵を持つもの。V-A02-2）。新しく載った・手に入れた順。
 * @param view 口の答え
 */
export function holdsOf(view: View4 | null): HoldOne[] {
  const book = (view as Shape | null)?.book;
  const got: (HoldOne & { at: number })[] = [];
  const seen = new Set<string>();
  const walk = (xs: BookItem[] | undefined, bought = false) => {
    for (const it of xs ?? []) {
      if (it.key && it.wear && !seen.has(it.key)) {
        const one = it as BookItem & { key: string };
        const hold = holdOf(one);
        const pic = hold ? picOf(hold) : null;
        if (hold && pic) {
          seen.add(it.key);
          got.push({ key: it.key, name: nameOf(one), pic, hold, photo: hold.kind === "media", bought, at: it.at ?? 0 });
        }
      }
      walk(it.items);
    }
  };
  for (const p of book?.parts ?? []) walk(p.items);
  walk(book?.hand, true);
  return got.sort((a, b) => b.at - a.at).map(({ at: _at, ...rest }) => rest);
}

/** 手に持てる品の種類（鍵の頭 → 絞り込みの字）。並びもこの順 */
export const HOLD_KINDS = { d: "料理", o: "外食", l: "名所", r: "珍品" } as const;
export type HoldKind = keyof typeof HOLD_KINDS;

/** 品の鍵の種類 */
export const kindOf = (key: string): string => key.slice(0, key.indexOf(":"));

/**
 * 絞り込みに並べる種類（品が1つも無い種類は出さない。押して空になる札を作らない）。
 * @param holds 手に持てる品
 */
export function kindsOf(holds: readonly { key: string }[]): HoldKind[] {
  const has = new Set(holds.map((h) => kindOf(h.key)));
  return (Object.keys(HOLD_KINDS) as HoldKind[]).filter((k) => has.has(k));
}

/**
 * 迎えた子（絵の在る子だけ）。
 * @param view 口の答え
 */
export function petsOf(view: View4 | null): PetOne[] {
  const pets = (view as Shape | null)?.pet?.pets ?? [];
  const out: PetOne[] = [];
  for (const p of pets) {
    const src = petSrc(p.id);
    if (!src) continue;
    const max = Number(p.full?.max) || 0;
    out.push({
      id: p.id,
      name: p.name ?? findPet(p.id)?.name ?? p.id,
      src,
      bond: Math.max(0, Math.floor(Number(p.bond) || 0)),
      full: { v: Math.max(0, Math.floor(Number(p.full?.v) || 0)), max, low: !!p.full?.low },
    });
  }
  return out;
}

/** 幅（`WEAR_RANGE`）の中へ入れる */
export function clampWear(k: "x" | "y" | "s", v: number): number {
  const [lo, hi] = WEAR_RANGE[k];
  const n = Number.isFinite(v) ? v : lo;
  return Math.round(Math.min(hi, Math.max(lo, n)) * 1000) / 1000;
}

/**
 * いまの着せ替え。口が返さなければ、何も付けていない形（位置と大きさは既定）。
 * @param view 口の答え
 */
/** 傾きを幅（`WEAR_TILT`）の中の整数の度にする */
export const clampTilt = (v: number): number => Math.round(Math.min(WEAR_TILT[1], Math.max(WEAR_TILT[0], Number.isFinite(v) ? v : 0))) || 0;
export function wearNowOf(view: View4 | null): WearNow {
  const w = (view as Shape | null)?.book?.wear ?? null;
  return {
    item: typeof w?.item === "string" ? w.item : null,
    pet: typeof w?.pet === "string" ? w.pet : null,
    x: clampWear("x", typeof w?.x === "number" ? w.x : WEAR_DEFAULT.x),
    y: clampWear("y", typeof w?.y === "number" ? w.y : WEAR_DEFAULT.y),
    s: clampWear("s", typeof w?.s === "number" ? w.s : WEAR_DEFAULT.s),
    r: clampTilt(typeof w?.r === "number" ? w.r : 0),
    f: w?.f === true,
  };
}

/**
 * 見本とアラートに重ねる品（`carryOf` を通す。幅の外・読めない絵は null）。
 * @param one 品
 * @param w 位置と大きさ
 */
export function carryAt(one: HoldOne | null, w: WearNow): Carry | null {
  return one ? carryOf({ hold: one.hold, x: w.x, y: w.y, s: w.s, r: w.r, f: w.f }) : null;
}

/** 2つの着せ替えが同じか（送るかどうか） */
export const sameWear = (a: WearNow, b: WearNow) => a.item === b.item && a.pet === b.pet && a.x === b.x && a.y === b.y && a.s === b.s && a.r === b.r && a.f === b.f;

/**
 * **付けていた品が手元から無くなっていて断られたとき、もう1度だけ送る形。** 着せ替えを開いたまま、別の端末で品を手放すと、
 * 次に選んだ子にまで古い品が付いて送られ、子も付かずに断られた。選んだのが品でなければ、品は口の答えに合わせて、子だけを送り直す。
 * @param why 断りの理由
 * @param w 送った着せ替え
 * @param before その前に送った着せ替え
 * @param back 口の答えのいまの着せ替え
 * @return 送り直す着せ替え（送り直すことが無ければ null）
 */
export function againWear(why: string, w: WearNow, before: WearNow, back: WearNow): WearNow | null {
  if (why !== "not-dex" || w.item !== before.item || w.item === back.item || w.pet === back.pet) return null;
  return { ...back, pet: w.pet };
}

/** 断られたときの一言（着せ替えの操作の断り。字は島の断りの表 `why4.ts` の1枚） */
export const WEAR_WHY: Readonly<Record<string, string>> = whyLines4("wear.set");
