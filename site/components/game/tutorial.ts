/**
 * **最初の一周の案内（G-86）。** いまどこまで来たかを、口の答え（`Me`）と、
 * この端末が覚えている4つ（図鑑を開いた・レシピ屋をのぞいた・手に持った・建設クエストを開いた）から毎回出し直す。
 *
 * 段を数で持たない。**「まだやっていない、いちばん前のこと」**を毎回探すので、
 * 途中で閉じても、別の端末で続きをしても、やったことは飛ばされる。
 *
 *   パンを焼く → ジュエルですぐ焼ける（はじめに配ったジュエル）→ 受け取る
 *   → きせかえ小屋で手に持つ（描いたキャラクターを持っている人だけ）
 *   → 小鳥に小冒険 → のこりのジュエルですぐ帰る → 受け取る
 *   → （ジュエルが残っていれば、使い切るまで「すすめる」）→ 料理図鑑 → レシピ屋をのぞく
 *   → 建設クエストで、島に置かれた建物に焼いたパンをとどける（とどけられる建物とパンがあれば。無ければ一覧を見るだけ）
 *   → 次の目当てを1つ: 市場の注文に料理をとどけて、お礼のコインをためる（市場を開いたら、締めの1行を出して終わり）
 *
 * **帯に料理や建物の名前を入れない**（レビュー r5 words）。スマホの帯は本文 174px・2行で、
 * 「ほったらかしパン」を入れると切れた。はじめの1品は「パン」と呼び、行き先のパネルで光らせる（`guide`）
 *
 * ## 案内のあとに、目当てを残す（レビュー第1周）
 *
 * 前は「レシピ屋で、次に作る料理をさがそう」で開くと、手元のコインでは何も買えずに行き止まりになり、
 * 最後の「建設クエストも見てみてね」で「とどける」を一度も教えないまま帯が消えた。
 * あつ森のたぬきちのように、案内の終わりに「次にやること」を必ず1つ渡す。
 *
 * ## はじめに配ったジュエルは、案内のうちに使い切る（オーナーの指摘 2026-12-08 22:35・運営の決定 1-6・3-5）
 *
 * 余らせると「何に使うものか分からない石」が手元に残る。だから案内は、ジュエルが残っているあいだ
 * 「すすめる」の段を出し続ける。パンが先に焼けてしまった人は、小鳥のおつかいで使う。
 * おつかいの段は小冒険（いちばん短いもの）を指すが、ほかの長さを選んだ人にも、のこりのジュエルで
 * 払いきれるようになった時点で「すすめる」を出す（口は残りを全部終わらせる形でしか時短しないので、
 * 払いきれないあいだは、ほかの案内へ進む。ただし「おしまい」の段は、使い切るまで出さない）。使い切ったら、ひとりでに次へ進む。
 * 投げ銭で多く持っている人（はじめに配る数より多い）には、使い切りの段を出さない（案内が終わらなくなる）。
 *
 * `me.tutorial.cook` / `.errand` は「その用事をまだ一度も受け取っていない」（時短の残りではない）。
 *
 * 字は案内鳥のことば（日本語の手引き 6-5）。**仕組みは説明しない。次にすることだけ**（§6）。
 */

import { ERRAND_TIERS, GAME_RECIPES, dishKey, jewelsToFinish, type Me } from "@/content/game";
import { storeKey } from "./local";
import { NAMES } from "./words";

export type Step = {
  id: "cook" | "cook-skip" | "cook-take" | "wear" | "errand" | "errand-skip" | "errand-take" | "book" | "shop" | "deliver" | "quest" | "goal";
  say: string;
  /** 島のどこを指すか（遊び場の id）。メニューのタイルを指すときは `menu:<タイルの id>` */
  at: string;
};

const STARTER = GAME_RECIPES.find((r) => r.starter)!.slug;
/** 案内が指すおつかい（いちばん短いもの。小冒険） */
export const FIRST_ERRAND = [...ERRAND_TIERS].sort((a, b) => a.minutes - b.minutes)[0];
/**
 * きせかえ小屋の遊び場の鍵（決定 1-7）。描き手（`scene.ts`）が近づいた・着いた・全景で押したを
 * この鍵で返し、島の定義（`islands/*.ts` の `wardrobe`）が置き場を持つ
 */
export const WARDROBE_AT = "wardrobe";
/**
 * 残り `left` を、**はじめのジュエルの残りだけで**終わらせられるか（口の `tutorialSkip` と同じ見方。投げ銭のジュエルを
 * 案内で使いこませない。決定の記録 0054・4-6・5-5）
 */
const canPay = (me: Me, left: number) => {
  const cost = jewelsToFinish(left);
  return me.jewels.debt === 0 && me.jewels.starter >= cost && me.jewels.n >= cost;
};
/** はじめに配ったジュエルが、まだ残っているか（`Me.jewels.starter`。投げ銭のジュエルは案内で使い切らせない） */
const starterLeft = (me: Me) => me.jewels.debt === 0 && me.jewels.starter > 0;
const SEEN_KEY = "island-game:seen";

type Seen = { book?: true; shop?: true; wore?: true; quest?: true; gave?: true; market?: true };
export type SeenKey = keyof Seen;

/** 案内でパンをとどける先（島に置かれた、まだ建っていない建物のうち、はじめの1品を条件に持つもの） */
/** `plot` は行き先の予定地の id（メニューから開いたとき、建物図鑑をその建物の建設クエストで開く） */
export type GiveTo = { name: string; dish: string; plot?: string } | null;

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
 * `canWear` は「手に持つ」ができる人か（描いたキャラクターを持っていて、島にきせかえ小屋がある。G-28・決定 1-7）。
 * できない人に「手に持ってみよう」を出すと、押す先が無いまま案内が止まる
 */
export function stepOf(me: Me, seen: Seen, now: number, canWear = true, giveTo: GiveTo = null): Step | null {
  /* 最初のパンは、どのかまどで焼いてもよい（2口目はすぐ開き、広場では同じ「作る」が並ぶ）。
     はじめの1品のかまどを先に見て、無ければいちばん早く焼けるもの */
  const jobs = Object.values(me.stoves)
    .filter((j): j is NonNullable<typeof j> => !!j)
    .sort((a, b) => a.endsAt - b.endsAt);
  const bread = jobs.find((j) => j.slug === STARTER) ?? jobs[0];
  const cooked = Object.values(me.cooked).some((n) => n > 0);
  if (!cooked) {
    if (!bread) return { id: "cook", say: "かまどで、パンを焼いてみよう", at: "kitchen" };
    if (bread.endsAt > now && me.tutorial.cook && canPay(me, bread.endsAt - now))
      return { id: "cook-skip", say: "ジュエルで、すぐ仕上げよう", at: "kitchen" };
    if (bread.endsAt <= now) return { id: "cook-take", say: "焼けたよ。かまどから受け取ろう", at: "kitchen" };
    /* ジュエルで払いきれない（ほかで使った、など）。焼けるのを待つだけ */
    return null;
  }
  if (canWear && !me.wear.dish && !seen.wore)
    return { id: "wear", say: `${NAMES.wear}で、パンを手に持とう`, at: WARDROBE_AT };
  const errand = me.errand;
  const errandTake: Step = { id: "errand-take", say: "小鳥が帰ってきたよ。受け取ろう", at: "errand" };
  if (me.tutorial.errand) {
    if (!errand) return { id: "errand", say: `小鳥に、${FIRST_ERRAND.name}をたのもう`, at: "errand" };
    if (errand.endsAt > now && canPay(me, errand.endsAt - now))
      return { id: "errand-skip", say: "ジュエルで、すぐ帰ってもらおう", at: "errand" };
    if (errand.endsAt <= now) return errandTake;
  }
  /* はじめのジュエルが残っていれば、使い切るまで「すすめる」（案内が終わる前だけ） */
  if (!seen.quest && starterLeft(me)) {
    if (errand && errand.endsAt > now && canPay(me, errand.endsAt - now))
      return { id: "errand-skip", say: "ジュエルで、すぐ帰ってもらおう", at: "errand" };
    if (jobs.some((j) => j.endsAt > now && canPay(me, j.endsAt - now)))
      return { id: "cook-skip", say: "ジュエルで、すぐ焼きあげよう", at: "kitchen" };
    if (errand && errand.endsAt <= now) return errandTake;
    if (!errand) return { id: "errand", say: `もういちど、小鳥に${FIRST_ERRAND.name}をたのもう`, at: "errand" };
    /* 小鳥が長い冒険に出ていて、まだ払いきれない。払いきれるようになるまで、ほかの案内へ進む */
  }
  /* 案内が終わる前に帰ってきた小鳥だけ、受け取りを促す（そのあとは島の吹き出しに任せる） */
  if (errand && errand.endsAt <= now && !(seen.book && seen.shop)) return errandTake;
  if (!seen.book) return { id: "book", say: "メニューの料理図鑑を開いてみよう", at: "menu:book" };
  if (!seen.shop) return { id: "shop", say: "レシピ屋をのぞいてみよう", at: "recipe" };
  /* はじめのジュエルが残っているうちは「おしまい」を言わない。長い用事がまだ払いきれないだけなら、
     払いきれるようになるまで帯を出さずに待つ（そのときが来たら、上の「すすめる」が出る） */
  if (!seen.quest && starterLeft(me) && (errand || jobs.some((j) => j.endsAt > now))) return null;
  /* 「とどける」を1回やってみる（とどけられる建物があり、その料理を持っているとき） */
  if (!seen.gave && giveTo && (me.bag[dishKey(giveTo.dish)] ?? 0) > 0)
    /* 帯はスマホで2行。建物と料理の名前は帯に入れず、板の中で「とどける」を光らせる（レビュー r2 bugs・r5 words。
       「建物図鑑でほったらかしパンを…」で切れ、図鑑にとどけるようにも読めた）。2行に入るかは
       selftest/tutorial_words_selftest.mjs が 390 幅に描いて測る */
    return { id: "deliver", say: "工事中の建物に、パンをとどけよう", at: "menu:island" };
  if (!seen.quest) return { id: "quest", say: `メニューの${NAMES.quest}を開いてみよう`, at: "menu:island" };
  /* 次の目当てを1つ（コインのため方）。市場を開いたら終わり */
  if (!seen.market)
    return { id: "goal", say: "市場の注文に、料理をとどけよう", at: "market" };
  return null;
}

/**
 * 案内の締めの1行（市場を開いたとき、1回だけ。日本語の手引き 6-5 の10。前は市場を開いた時点で黙って終わった。
 * レビュー r5 words）。案内鳥の声で、次の目当て（注文でコインをためる）を残す
 */
export const GUIDE_END = "これで、ひととおりおしまい。注文でコインをためよう";

export const STARTER_DISH = STARTER;
