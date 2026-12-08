/**
 * **最初の一周の案内（G-86）。** いまどこまで来たかを、口の答え（`Me`）と、
 * この端末が覚えている2つ（図鑑を開いた・レシピ屋をのぞいた）から毎回出し直す。
 *
 * 段を数で持たない。**「まだやっていない、いちばん前のこと」**を毎回探すので、
 * 途中で閉じても、別の端末で続きをしても、やったことは飛ばされる。
 *
 *   パンを焼く → すぐ焼ける（はじめの1回）→ 受け取る → 持たせる（キャラクターを持っている人だけ）
 *   → 小鳥におつかい → すぐ戻る（はじめの1回）→ 受け取る → 図鑑 → レシピ屋
 *
 * 字は案内鳥のことば。**仕組みは説明しない。次にすることだけ**（§6）。
 */

import { GAME_RECIPES, type Me } from "@/content/game";

export type Step = {
  id: "cook" | "cook-skip" | "cook-take" | "wear" | "errand" | "errand-skip" | "errand-take" | "book" | "shop";
  say: string;
  /** 島のどこを指すか（遊び場の id）。メニューのボタンを指すときは `menu:<名前>` */
  at: string;
};

const STARTER = GAME_RECIPES.find((r) => r.starter)!.slug;
const SEEN_KEY = "island-game:seen";

type Seen = { book?: true; shop?: true; wore?: true };

export function readSeen(): Seen {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as Seen;
  } catch {
    return {};
  }
}

export function markSeen(k: keyof Seen) {
  try {
    const s = readSeen();
    if (s[k]) return;
    s[k] = true;
    localStorage.setItem(SEEN_KEY, JSON.stringify(s));
  } catch {
    /* 覚えられない端末では、毎回案内が出るだけ */
  }
}

/**
 * いまの段。全部すんでいたら `null`。
 * `canWear` は「持たせる」が出ている人か（描いたキャラクターを持っている人だけ。G-28・決定の記録 0051）。
 * 出ていない人に「手に持ってみよう」を出すと、押す先が無いまま案内が止まる
 */
export function stepOf(me: Me, seen: Seen, now: number, canWear = true): Step | null {
  const bread = me.stoves["stove-1"];
  const cooked = Object.values(me.cooked).some((n) => n > 0);
  if (!cooked) {
    if (!bread) return { id: "cook", say: "かまどの広場で、パンを焼いてみよう", at: "kitchen" };
    if (bread.endsAt > now && me.tutorial.cook) return { id: "cook-skip", say: "はじめの1回は、すぐ焼きあがるよ", at: "kitchen" };
    if (bread.endsAt <= now) return { id: "cook-take", say: "焼けたよ。かまどから受け取ろう", at: "kitchen" };
    /* 時短を使ったあとで、まだ焼けていない（別の端末で使った、など）。待つだけ */
    return null;
  }
  if (canWear && !me.wear.dish && !seen.wore) return { id: "wear", say: "焼きたてを、手に持ってみよう", at: "menu:wear" };
  if (me.tutorial.errand) {
    if (!me.errand) return { id: "errand", say: "小鳥に、おつかいを頼んでみよう", at: "errand" };
    if (me.errand.endsAt > now) return { id: "errand-skip", say: "はじめの1回は、すぐ戻ってくるよ", at: "errand" };
  }
  /* 案内が終わる前に帰ってきた小鳥だけ、受け取りを促す（そのあとは島の吹き出しに任せる） */
  if (me.errand && me.errand.endsAt <= now && !(seen.book && seen.shop)) {
    return { id: "errand-take", say: "小鳥が帰ってきた。おみやげを受け取ろう", at: "errand" };
  }
  if (!seen.book) return { id: "book", say: "図鑑をひらいてみよう", at: "menu:book" };
  if (!seen.shop) return { id: "shop", say: "レシピ屋で、次に作るものを探そう", at: "recipe" };
  return null;
}

export const STARTER_DISH = STARTER;
