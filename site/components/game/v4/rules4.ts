/**
 * **運営の定数のページ（`/me/game-rules`）の、Ver.4 の章立てと式。**（V-X04-1。画面は `Rules4.tsx`）
 *
 * ## 数を書き写さない
 *
 * K の値は正本 `tools/game/v4sim/k.mjs` の写し（`k4.gen.ts`。`node functions/tools/v4k.mjs --write` が書く）を
 * その場で読む。ここが持つのは**章ごとの K の番号の並び**だけで、値は1つも持たない。
 * 章に載せていない K は、最後の「そのほかの K」に出る（K を足しても面から消えない）。
 *
 * ## 式もその場で回す
 *
 * K から組む表（島民レベルの表・趣味のレベルの表・クッキングの合図）は、式を回して組む。
 * 島民レベルの式はサーバー（`functions/src/game/v4/level.ts` の `needAt`・`levelFloor`・`levelCoins`）と同じ形で、
 * 自己テスト `functions/selftest/game_v4_pages_selftest.mjs` の V-X04-1 が、両方を Lv1〜60 で突き合わせる。
 * 星の上限とクッキングの式は、試作の部品（`k.ts` の `starCap`・`cook.ts`）をそのまま呼ぶ。
 */

import { K4, type K4Row } from "./k4.gen";

/** 章1つ（番号の並びは、読む順） */
export type Rules4Chapter = { id: string; title: string; claim: string; ks: readonly string[] };

/**
 * 章立て（V-X03-1 の遊び方の章の順に、運営が見る切り替えと試算の章を足した）。
 * `ks` は K の番号だけ。値は `K4` から読む
 */
export const RULES4_CHAPTERS: readonly Rules4Chapter[] = [
  {
    id: "level",
    title: "島民レベルとデイリー",
    claim: "島民レベルは島民経験値の累計から読むたびに決まり、趣味を開く。経験値の入口は導入クエストとデイリー。",
    ks: ["K-78", "K-02", "K-03", "K-77", "K-05", "K-06", "K-07", "K-76"],
  },
  {
    id: "mastery",
    title: "趣味のレベルと品質",
    claim: "5つの趣味は同じ表で上がり、レベルで星の上限が上がる。星は値打ちの倍率になる。",
    ks: ["K-51", "K-52", "K-53", "K-54", "K-55"],
  },
  {
    id: "gather",
    title: "基本採集とスタミナ",
    claim: "採集のポイントは場所ごとに戻り、力の要る行動がスタミナを使う。スタミナは食べる・休む・時間で戻る。",
    ks: ["K-08", "K-09", "K-10", "K-11", "K-74", "K-12", "K-13", "K-14", "K-75"],
  },
  {
    id: "travel",
    title: "旅歩き",
    claim: "都市と乗り物を選んで出かけ、届いた荷物を受け取る。乗り物の段が時間と持ち帰りを決める。",
    ks: ["K-21", "K-22", "K-23", "K-24", "K-25", "K-26"],
  },
  {
    id: "cook",
    title: "クッキング",
    claim: "島のコンロで作り、合図に1回押す。星は習熟度で決まる出方で引く。",
    ks: ["K-68", "K-69", "K-70", "K-71", "K-80", "K-32", "K-33"],
  },
  {
    id: "gourmet",
    title: "美食家",
    claim: "街で開いている店を見つけて入り、クイズの点で星が決まる。店の出会いやすさは希少度とレベルで決まる。",
    ks: ["K-15", "K-34", "K-35", "K-36", "K-37", "K-38"],
  },
  {
    id: "photo",
    title: "名所写真家",
    claim: "塔から見える影を1つ選び、3回撮って、いちばん良い1枚を残す。",
    ks: ["K-16", "K-39", "K-40", "K-79", "K-41"],
  },
  {
    id: "pet",
    title: "ペット",
    claim: "迎える値段と飼える数・世話ごとの間隔と親密度・満腹度。",
    ks: ["K-47", "K-48", "K-17", "K-18", "K-49", "K-50", "K-72"],
  },
  {
    id: "studio",
    title: "ショート編集所",
    claim: "素材を予約の列に入れ、同時処理枠で編集してコインに換える。",
    ks: ["K-42", "K-43", "K-44", "K-45", "K-46", "K-73"],
  },
  {
    id: "economy",
    title: "売店・市場・アプリ",
    claim: "売店の買い取りと販売・市場の値段の段と手数料・アプリの値段と効き目。",
    ks: ["K-56", "K-57", "K-58", "K-19", "K-20"],
  },
  {
    id: "coop",
    title: "共同クエスト",
    claim: "名所は4軒ずつ並んで建ち、遊びの対象ごとに点が入る。旅枠・コンロ・編集の枠は、島の全員の数えで開く。",
    ks: ["K-59", "K-60", "K-85"],
  },
  {
    id: "boost",
    title: "時間短縮と1日の上限",
    claim: "時間短縮はジュエルと広告で旅と編集にだけ効く。",
    ks: ["K-65", "K-63"],
  },
  {
    id: "switch",
    title: "切り替え",
    claim: "いまの版から Ver.4 へ移すときの読み替えと、はじめの配りもの。",
    ks: ["K-66", "K-61", "K-62", "K-67"],
  },
  {
    id: "sim",
    title: "試算の合格線",
    claim: "待ち時間の試算が満たす線（数値の仕様 BAL の判定に使う）。",
    ks: ["K-64"],
  },
];

/** 章に組んだ結果（章・そのほか・並べ損ね） */
export type Rules4Layout = {
  chapters: { ch: Rules4Chapter; rows: [string, K4Row][] }[];
  /** 章に載せていない K（番号の順） */
  rest: [string, K4Row][];
  /** 章に載せたのに写しに無い番号（外した K を章に残している） */
  ghosts: string[];
  /** 2つ以上の章に載せた番号 */
  twice: string[];
};

/**
 * 写しの K を章に組む。
 * @param k K の写し（既定は `k4.gen.ts`）
 * @param chapters 章立て
 * @return 章ごとの行と、そのほかと、並べ損ね
 */
export function layout4(k: Readonly<Record<string, K4Row>> = K4, chapters: readonly Rules4Chapter[] = RULES4_CHAPTERS): Rules4Layout {
  const seen = new Map<string, number>();
  for (const ch of chapters) for (const id of ch.ks) seen.set(id, (seen.get(id) ?? 0) + 1);
  return {
    chapters: chapters.map((ch) => ({ ch, rows: ch.ks.filter((id) => k[id]).map((id): [string, K4Row] => [id, k[id]]) })),
    rest: Object.keys(k).filter((id) => !seen.has(id)).map((id): [string, K4Row] => [id, k[id]]),
    ghosts: [...seen.keys()].filter((id) => !k[id]),
    twice: [...seen].filter(([, n]) => n > 1).map(([id]) => id),
  };
}

/* ------------------------------------------------------------ 島民レベルの式（level.ts と同じ形） */

type Need = { need: readonly number[]; growAfter: number; cap: number | null };
type Coin = { base: number; perLevel: number };

const need78 = () => K4["K-78"].value as unknown as Need;
const coin02 = () => K4["K-02"].value as unknown as Coin;

/**
 * レベル `lv` から次のレベルに要る島民経験値（K-78。表の先は `growAfter` ずつ伸ばす）。
 * @param lv いまのレベル
 * @return 要る量
 */
export function needAt4(lv: number): number {
  const { need, growAfter } = need78();
  const i = Math.max(0, Math.floor(lv) - 1);
  if (i < need.length) return need[i];
  return need[need.length - 1] + growAfter * (i - need.length + 1);
}

/**
 * そのレベルの頭の累計（レベル1は 0）。
 * @param lv レベル
 * @return 累計
 */
export function levelFloor4(lv: number): number {
  let at = 0;
  for (let i = 1; i < lv; i++) at += needAt4(i);
  return at;
}

/**
 * レベル `lv` に上がったときのコイン（K-02）。
 * @param lv 上がった先のレベル
 * @return コイン
 */
export function levelCoins4(lv: number): number {
  const { base, perLevel } = coin02();
  return base + perLevel * lv;
}

/** 島民レベルの上限（K-78 の `cap`。null なら置かない） */
export const levelCap4 = (): number | null => {
  const cap = need78().cap;
  return typeof cap === "number" && cap >= 1 ? cap : null;
};

/**
 * 趣味を開く島民レベル（K-03。段の名前 → レベル）を、レベルの順に。
 * @return [段の名前, レベル] の並び
 */
export function opensAt4(): [string, number][] {
  const v = K4["K-03"].value as unknown as Record<string, number>;
  return Object.entries(v).sort((a, b) => a[1] - b[1]);
}

/** 趣味のレベルの必要経験値（K-51: 累計の表と上限） */
export const mastery4 = () => K4["K-51"].value as unknown as { cum: readonly number[]; cap: number };
