/**
 * **最初の一周の案内（G-86）。** いまどこまで来たかを、口の答え（`Me`）と、
 * この端末が覚えている2つ（図鑑を開いた・レシピ屋をのぞいた）から毎回出し直す。
 *
 * 段を数で持たない。**「まだやっていない、いちばん前のこと」**を毎回探すので、
 * 途中で閉じても、別の端末で続きをしても、やったことは飛ばされる。
 *
 *   パンを焼く → ジュエルですぐ焼ける（はじめに配ったジュエル）→ 受け取る
 *   → 持たせる（描いたキャラクターを持っている人だけ）
 *   → 小鳥にいちばん近いおつかい → ジュエルですぐ戻る → 受け取る → 図鑑 → レシピ屋
 *
 * 案内の時短は、はじめに配ったジュエル（`SKIP.starterJewels`）で払う（別の出どころは無い。0051 決定5）。
 * おつかいは**いちばん短いもの**を指す。長いもの（とおくの国）は、はじめのジュエルでは払いきれない。
 * `me.tutorial.cook` / `.errand` は「その用事をまだ一度も受け取っていない」（時短の残りではない）。
 * 払いきれないとき（ほかで使った・足りない）は、時短の段を出さずに待つ。
 *
 * 字は案内鳥のことば。**仕組みは説明しない。次にすることだけ**（§6）。
 */

import { ERRAND_TIERS, GAME_RECIPES, jewelsToFinish, type Me } from "@/content/game";
import { storeKey } from "./local";

export type Step = {
  id: "cook" | "cook-skip" | "cook-take" | "wear" | "errand" | "errand-skip" | "errand-take" | "book" | "shop";
  say: string;
  /** 島のどこを指すか（遊び場の id）。メニューのボタンを指すときは `menu:<名前>` */
  at: string;
};

const STARTER = GAME_RECIPES.find((r) => r.starter)!.slug;
/** 案内が指すおつかい（いちばん短いもの） */
export const FIRST_ERRAND = [...ERRAND_TIERS].sort((a, b) => a.minutes - b.minutes)[0];
/**
 * 残り `left` を、**はじめのジュエルの残りだけで**終わらせられるか（口の `tutorialSkip` と同じ見方。投げ銭のジュエルを
 * 案内で使いこませない。決定の記録 0054・4-6・5-5）
 */
const canPay = (me: Me, left: number) => {
  const cost = jewelsToFinish(left);
  return me.jewels.debt === 0 && me.jewels.starter >= cost && me.jewels.n >= cost;
};
const SEEN_KEY = "island-game:seen";

type Seen = { book?: true; shop?: true; wore?: true };

export function readSeen(): Seen {
  try {
    return JSON.parse(localStorage.getItem(storeKey(SEEN_KEY)) ?? "{}") as Seen;
  } catch {
    return {};
  }
}

export function markSeen(k: keyof Seen) {
  try {
    const s = readSeen();
    if (s[k]) return;
    s[k] = true;
    localStorage.setItem(storeKey(SEEN_KEY), JSON.stringify(s));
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
  /* 最初のパンは、どのかまどで焼いてもよい（2口目はすぐ開き、広場では同じ「作る」が並ぶ）。
     はじめの1品のかまどを先に見て、無ければいちばん早く焼けるもの */
  const jobs = Object.values(me.stoves)
    .filter((j): j is NonNullable<typeof j> => !!j)
    .sort((a, b) => a.endsAt - b.endsAt);
  const bread = jobs.find((j) => j.slug === STARTER) ?? jobs[0];
  const cooked = Object.values(me.cooked).some((n) => n > 0);
  if (!cooked) {
    if (!bread) return { id: "cook", say: "かまどの広場で、パンを焼いてみよう", at: "kitchen" };
    if (bread.endsAt > now && me.tutorial.cook && canPay(me, bread.endsAt - now))
      return { id: "cook-skip", say: "ジュエルを使うと、すぐ焼きあがるよ", at: "kitchen" };
    if (bread.endsAt <= now) return { id: "cook-take", say: "焼けたよ。かまどから受け取ろう", at: "kitchen" };
    /* ジュエルで払いきれない（ほかで使った、など）。焼けるのを待つだけ */
    return null;
  }
  if (canWear && !me.wear.dish && !seen.wore) return { id: "wear", say: "焼きたてを、手に持ってみよう", at: "menu:wear" };
  if (me.tutorial.errand) {
    if (!me.errand) return { id: "errand", say: `小鳥に、${FIRST_ERRAND.name}へのおつかいを頼んでみよう`, at: "errand" };
    if (me.errand.endsAt > now && canPay(me, me.errand.endsAt - now))
      return { id: "errand-skip", say: "ジュエルを使うと、すぐ戻ってくるよ", at: "errand" };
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
