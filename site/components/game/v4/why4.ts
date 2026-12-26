/**
 * **断りの1行。**（どの操作が、なぜ断られたかを、遊ぶ人の言葉で言う。字を持つのはこの1枚だけ）
 *
 * 操作の名前は必ず渡す。「もう無い」は、市場では売り場から下がった話、飲食店では店が替わった話になる。前は字の表が
 * 画面ごとに8つに割れ、操作の名前を渡さずに引けたので、受け取りの断りが「その品は、もう売り切れました。」と出た
 * （2026-12-23 の総点検）。
 *
 * - 操作の名前と理由の綴りは口の表（`functions/src/game/v4/why4.ts`）が正。ここは型だけを読む
 * - どの操作でも意味が同じ理由は `SAME4` に1度だけ書く。理由を口の表に足すと、ここに字を書くまで型検査が通らない
 * - 操作によって意味が変わる理由は `Said4` に名前を並べ、`BY_OP4` に**操作ごとの字**を書く。口の表で、操作にその理由を
 *   足すと、その操作の字を書くまで型検査が通らない（ほかの操作の話が出ない）
 * - 字は遊ぶ人の言葉だけ（VU-8）
 */

import type { OPS4, Op4 } from "../../../../functions/src/game/v4/why4";
import type { Why4 } from "./api4";
import { STORY_WHY } from "./story/script";

export type { Op4 };

/** 操作によって意味が変わる理由（どの操作にも使える字が書けない） */
type Said4 =
  | "already" | "full" | "gone" | "no-item" | "no-pet" | "no-play" | "no-target"
  | "not-dex" | "not-done" | "not-now" | "not-yet" | "owned";

/** その操作が返しうる理由のうち、操作ごとの字が要るもの */
type SaidOf<O extends Op4> = Extract<(typeof OPS4)[O][number], Said4>;

/** どの操作でも意味が同じ理由 */
const SAME4 = {
  signin: "ログインが切れました。ログインしなおすと、続きから遊べます。",
  closed: "いまは遊べません。少し待ってから開き直してください。",
  maintenance: "いまは島の手入れ中です。少し待ってから開き直してください。",
  quota: "うまくいきませんでした。少し待ってから、もう一度押してください。",
  "bad-request": "うまくいきませんでした。もう一度押してください。",
  /* 届いて済んだのに、返事だけが消えていることがある。「届きませんでした」と言い切らない（`lost4.ts`） */
  down: "電波が弱いようです。つながったら、届いたかを確かめます。",
  /* くらしを読めていない（押す物はまだ出ていない。つながったら自分で読み直す） */
  unread: "島を読み込めません。つながったら、続きを出します。",
  sending: "いま送っています。少し待ってね。",
  locked: "まだ始めていない趣味です。",
  stamina: "スタミナが足りません。",
  "stamina-guard": "うまくいきませんでした。もう一度押してください。",
  coins: "コインが足りません。",
  jewels: "ジュエルが足りません。",
  /* 旅歩き */
  level: "旅歩きのレベルが上がると行けます。",
  "not-owned": "まだ持っていません。",
  "no-trip": "その荷物は、もう受け取っています。",
  /* 時間短縮 */
  ticket: "広告を最後まで見られませんでした。もう一度どうぞ。",
  "ad-limit": "いまは、これ以上早められません。少し待ってね。",
  "ad-off": "いまは広告を出せません。",
  /* クッキング・レシピ屋 */
  "no-material": "材料が足りません。",
  "no-recipe": "そのレシピを、まだ持っていません。",
  stove: "そのコンロは、まだ使えません。",
  early: "少し早かったみたい。もう一度どうぞ。",
  "bad-play": "うまくいきませんでした。もう一度どうぞ。",
  story: "それは、お話の中で手に入ります。",
  /* 飲食店・展望の塔・名所 */
  "no-landmark": "まだ、遠くに何も見えません。",
  "no-chance": "灯りがともると、また撮れます。",
  "not-built": "島に名所が建つと、できるようになります。",
  /* ペットの家・着せ替え */
  energy: "元気が足りません。少し休ませてあげてね。",
  cap: "いまは、これ以上迎えられません。",
  "not-food": "その料理は、ご飯にできません。",
  "no-art": "その品は、まだ手に持てません。",
  /* 売店・市場 */
  active: "同じ効き目が続いています。",
  "sold-out": "その品は、もう売り切れました。",
  "listing-limit": "いまは売りに出せる数がいっぱいです。売れるか取り下げると、また出せます。",
  "claim-first": "先に「出している物」で、売れた分と売れ残りを受け取ってください。",
  /* ショート編集所 */
  "queue-full": "いまはこれ以上入れられません。仕上がってから、また入れてね。",
  "no-done": "仕上がったショートは、まだありません。",
  started: "作り始めたものは、もどせません。",
  /* 物語（字は台本の `STORY_WHY`。台本は何も読み込まない決まりなので、こちらから引く） */
  wrong: STORY_WHY.wrong,
  "not-worn": STORY_WHY["not-worn"],
} satisfies Record<Exclude<Why4, Said4>, string>;

/** もう終わっている1回に、続きを送った（コンロ・飲食店・撮影） */
const POT = { "no-play": "そのコンロは空いています。" };
const TABLE = { "no-play": "このお店の問題は、もう終わっています。店の前から、もう一度入ってね。" };
const LENS = { "no-play": "この影は、もう撮り終わっています。ほかの影を選んでみてください。" };
/** 買うと中身の物語が始まる品（レシピ・行き先・料理） */
const SHELF = { owned: "それは、もう持っています。", "not-yet": "その品は、まだ棚に並んでいません。開き直してね。" };
/** 縮めるものが、もう終わっている */
const OVER = { "no-target": "もう終わっています。開き直してね。" };
const NO_PET = { "no-pet": "その子はいません。" };

/** 操作ごとの字 */
const BY_OP4 = {
  gather: { "not-now": "まだ戻っていないみたい。少し待ってね。" },
  choose: { "not-now": "つぎの趣味は、もう選んであります。" },
  "trip.go": { full: "いまは待てる荷物がいっぱいです。受け取ってから、次の旅に出てね。" },
  "trip.take": { "not-yet": "その荷物は、まだ届いていません。" },
  "boost.jewel": OVER,
  "boost.ad": { ...OVER, "not-done": "広告が終わってから、もう一度押してください。" },
  "cook.start": POT,
  "cook.show": POT,
  "cook.step": POT,
  "cook.end": { ...POT, "not-done": "まだできあがっていません。" },
  "recipe.buy": SHELF,
  "shelf.trip": SHELF,
  "shelf.dish": SHELF,
  "landmark.unveil": { already: "布は、もう外してあります。" },
  "dish.eat": { full: "おなかがいっぱい。島で揺するか掘ると、おなかがすくよ。", "no-item": "その料理は、もう持っていません。" },
  "shop.sell": { "no-item": "その品は、もう持っていません。" },
  "buff.use": { "no-item": "そのアプリは、もう持っていません。" },
  "gourmet.enter": { gone: "そのお店は、いま閉まりました。ほかの灯りを探してみてね。" },
  "gourmet.peek": { gone: "そのお店は、いま閉まりました。ほかの灯りを探してみてね。" },
  "gourmet.call": { "no-item": "なに食べよは、もう使い終わっています。", "not-now": "この通りには、もう灯りのともる店があります。" },
  "gourmet.answer": TABLE,
  "gourmet.finish": { ...TABLE, "not-done": "まだ、答えていない問題があります。" },
  "photo.start": { "no-target": "その影は、霧の奥へ消えてしまいました。" },
  "photo.shoot": LENS,
  "photo.finish": { ...LENS, "not-done": "まだ、撮り終わっていません。" },
  "market.list": { "no-item": "その品は、もう持っていません。" },
  /* 売れたか期限が過ぎて、売り場から下がっている（コインか品が待っている） */
  "market.cancel": { already: "もう取り下げてあります。", gone: "その品は、もう売り場から下がっています。受け取ってね。" },
  "market.claim": { already: "売れた分は、もう受け取っています。" },
  "pet.adopt": { already: "もう迎えています。" },
  "pet.care": { ...NO_PET, "not-now": "まだできません。少ししてから、もう一度ね。" },
  "pet.feed": { ...NO_PET, full: "おなかがいっぱいです。", "no-item": "その料理は、もう持っていません。", "not-dex": "作ったことのある料理だけ、ご飯にできます。" },
  "wear.set": { "no-pet": "いっしょに暮らしている子だけ、連れて歩けます。", "not-dex": "図鑑に載せたものか、いま持っているものだけ、手に持てます。" },
  "rest.start": { full: "スタミナは、もういっぱいです。" },
  "rest.stop": { "not-now": "いまは、休んでいません。" },
  "edit.add": { "no-item": "その素材は、もう持っていません。" },
  "story.step": { "not-now": STORY_WHY["not-now"], "not-yet": STORY_WHY["not-yet"], "no-item": STORY_WHY["no-item"] },
} satisfies { [O in Op4 as [SaidOf<O>] extends [never] ? never : O]: Record<SaidOf<O>, string> };

/**
 * 1つの操作の断りの字を全部（理由 → 1行）。
 * @param op 操作
 * @return 表
 */
export const whyLines4 = (op: Op4): Readonly<Record<string, string>> => ({ ...SAME4, ...(BY_OP4 as Partial<Record<Op4, Record<string, string>>>)[op] });

/**
 * くらしを読めなかったときの1行（操作でないので、操作ごとの字は無い）。
 * @param why 断りの理由
 * @return 遊ぶ人に出す1行
 */
export const whyLoad4 = (why: string): string => (SAME4 as Readonly<Record<string, string>>)[why] ?? SAME4["bad-request"];

/**
 * 断りの1行。
 * @param op 断られた操作
 * @param why 断りの理由（開いたままの前の画面が、まだ知らない理由を受け取ることもある。そのときも、いつもの1行を返す）
 * @return 遊ぶ人に出す1行
 */
export const why4 = (op: Op4, why: Why4): string => whyLines4(op)[why] ?? SAME4["bad-request"];
