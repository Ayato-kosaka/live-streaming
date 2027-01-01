/**
 * **「ゲームの仕様」のページ（`/me/game-rules`）の表の中身。**（V-X04-1。決定の記録 0132。画面は `Rules4.tsx`）
 *
 * 面を「章 → 表 → 行 → 欄」の値として組む。画面はこの値を並べるだけで、表の形はどれも同じになる。
 *
 * ## 数を1つも書かない
 *
 * 数は、K の写し（`k4.gen.ts`）と、サーバーの表と関数の写し（`book4.gen.ts`）から読む（`docs/README.md` D-7・決定の記録 0062）。
 * 字の中に数が要るときも、写しの値を差し込む。合計（確率が 100% になるか）は、面が行の値を足して出す。
 *
 * ## 遊ぶ人の言葉で
 *
 * 見出し・欄の名前・品の名前は日本語で、K の番号と欄の英語の名前は出さない（控えにだけ出す）。自己テスト
 * `functions/selftest/game_v4_pages_selftest.mjs` が、組み上がった字の全部を見る。
 *
 * 画面の部品も絵も読み込まない（自己テストがこの1枚を Node で読む）。絵は鍵（`Pic4`）で渡し、`Rules4.tsx` が引く。
 */

import type { Feature4 } from "./api4";
import { BOOK4, type Book4, type Rarity4 } from "./book4.gen";
import { K4, type K4Row } from "./k4.gen";
import { layout4, levelCap4, levelCoins4, levelFloor4, loose4, needAt4, RULES4_CHAPTERS, type Loose4 } from "./rules4";

/* ============================================================ 形 */

/** 品の絵の鍵 */
export type Pic4 = { k: "food" | "dish" | "meal" | "rare" | "pet" | "ride" | "mark" | "app"; id: string };
/** 品1つ（絵と名前と数） */
export type Item4 = { t: string; pic?: Pic4; n?: number };
/** 欄1つ: 字・数（前後の字つき）・割合・時間（秒）・品・品の並び・機能の並び・無し */
export type Cell4 =
  | null
  | string
  | { n: number; u?: string; pre?: string }
  | { p: number }
  | { sec: number }
  /** `brief` は、スマホの幅でだけ名前の下に出す（右へ送らないと見えない欄の要点） */
  | { item: Item4; sub?: string; brief?: string[] }
  | { items: Item4[] }
  | { features: Feature4[] };
/** 欄の見出し（`u` は単位。`left` は左寄せの欄。`fit` は品の並びの欄。スマホでは、1列目の隣に全部見える幅に収める） */
export type Col4 = { t: string; u?: string; left?: boolean; fit?: boolean };
export type Table4 = {
  id: string;
  title: string;
  /** 近道に出す短い名前（無ければ見出しから「の一覧」を取った字） */
  short?: string;
  /** 表の前の1〜2文 */
  note?: string;
  cols: Col4[];
  rows: Cell4[][];
  /** 割合を足して出す（`cols`: 欄ごとに下へ・`rows`: 行ごとに右へ） */
  sum?: "cols" | "rows";
  /** 畳んで置く（いつもは見ない、こまかい表） */
  fold?: boolean;
  /** はじめに出す行の数（長い一覧だけ。残りは押すと出る） */
  first?: number;
  /** 「決まり → 値」の表（1列目は文、2列目が答え） */
  facts?: true;
  /** 品の一覧（早見表の下の近道に、確率の表と並べて出す） */
  list?: true;
};
/** 目立たせる1枚（いま動いているか など） */
export type State4 = { t: string; on: boolean; why: string };
export type Chapter4 = { id: string; title: string; claim: string; states: State4[]; tables: Table4[] };
/** 早見表の1行（`to` は飛ぶ先の表。`off` は、いま止めているもの） */
export type Quick4 = { t: string; v: string; to: string; off?: boolean };
/** 表への近道のまとまり1つ */
export type Jump4 = { t: string; to: { id: string; t: string }[] };
export type Page4 = { quick: Quick4[]; jumps: Jump4[]; chapters: Chapter4[]; loose: Loose4[]; slips: string[] };

/* ============================================================ 言葉 */

const RARITY_NAME4: Readonly<Record<Rarity4, string>> = { common: "普通", uncommon: "やや珍しい", rare: "珍しい" };
const RARITIES: readonly Rarity4[] = ["common", "uncommon", "rare"];
const HOBBY: Readonly<Record<string, string>> = { travel: "旅歩き", cook: "クッキング", gourmet: "美食家", photo: "名所写真家", pet: "ペット" };
const VERB: Readonly<Record<string, string>> = { pick: "拾う", shake: "揺する", dig: "掘る" };
const CARE: Readonly<Record<string, string>> = { pet: "なでる", feed: "ご飯", bath: "お風呂", play: "遊ぶ", trick: "芸の練習", walk: "散歩" };
/** デイリーと島クエストが数える遊び */
const PLAY: Readonly<Record<string, string>> = {
  gather: "採集する", trip: "旅の荷物を受け取る", cook: "料理を作る", dine: "お店で食べる", photo: "名所を撮る", shot: "名所を撮る",
  edit: "編集を受け取る", pet: "ペットの世話をする",
};
/** デイリーが、遊びごとに名前で頼むもの（`functions/src/game/v4/daily.ts` の `everyAsk`・`canDo4`） */
const ASK: Readonly<Record<string, string>> = {
  gather: "島で採れる食材", trip: "行ける行き先", cook: "覚えていて、材料をそろえられる料理", dine: "料理の通りの店（どの料理でもよい）",
  photo: "いま撮れる名所", edit: "今日のうちに仕上がる写真か動画", pet: "いっしょに暮らす子と、その日できる世話",
};
const SLOT: Readonly<Record<string, string>> = { tripSlot: "旅の枠", stove: "コンロ", editSlot: "編集の枠" };
/** 知らない鍵は、そのまま出さずに目に付く字にする（自己テストが落ちる） */
const say = (map: Readonly<Record<string, string>>, key: string): string => map[key] ?? "（名前がまだ無い）";

const NUM = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 2 });
const PCT = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 1 });
const FINE = new Intl.NumberFormat("ja-JP", { maximumFractionDigits: 3 });
const num = (n: number) => NUM.format(n);
/** 割合の字（端数があれば小数1けた。合計が合わないときだけ、`fine` でこまかく出す） */
export const pct4 = (p: number, fine = false): string => `${(fine ? FINE : PCT).format(p * 100)}%`;
/** 秒を「8時間」「3分43秒」の字に */
function time4(sec: number): string {
  const s = Math.round(sec * 100) / 100;
  if (s < 60) return `${num(s)}秒`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s - h * 3600) / 60);
  const r = Math.round(s - h * 3600 - m * 60);
  return [h ? `${h}時間` : "", m ? `${m}分` : "", r ? `${r}秒` : ""].join("");
}
/** 区切りの点の並び（「2・3・4」） */
const dots = (xs: readonly (string | number)[]) => xs.map((x) => (typeof x === "number" ? num(x) : x)).join("・");

const L = (t: string): Col4 => ({ t, left: true });
const R = (t: string, u?: string): Col4 => ({ t, u });
/** 「決まり → 値」の2列の表 */
const facts = (id: string, title: string, rows: [string, Cell4][], more: { note?: string; fold?: boolean } = {}): Table4 =>
  ({ id, title, ...more, facts: true, cols: [L("決まり"), R("値")], rows: rows.map(([t, v]) => [t, v]) });

type Nums = Readonly<Record<string, number>>;

/* ============================================================ 組む */

/**
 * 面の全部を組む。
 * @param k K の写し（既定は `k4.gen.ts`）
 * @param b 一覧の写し（既定は `book4.gen.ts`）
 * @return 早見表・章・まだ表にしていない数・並べ損ね
 */
export function page4(k: Readonly<Record<string, K4Row>> = K4, b: Book4 = BOOK4): Page4 {
  const v = <T>(id: string): T => k[id]?.value as unknown as T;
  const n = (id: string): number => v<number>(id);
  const stars = Array.from({ length: n("K-53") }, (_, i) => i + 1);
  const starCols = () => stars.map((s) => R(`星${s}`));
  const lvs = Array.from({ length: v<{ cap: number }>("K-51").cap }, (_, i) => i + 1);
  const caps = v<{ capByLevel: readonly (readonly [number, number])[] }>("K-52").capByLevel;
  const last = <T,>(xs: readonly T[]): T => xs[xs.length - 1];
  const lv = (x: number): Cell4 => ({ n: x, pre: "Lv" });

  const daily = v<{ types: Record<string, readonly [number, number]>; maxMin: number; totalMaxMin: number; dineMeets: number }>("K-07");
  const pay = v<Nums>("K-06");
  const count = n("K-05");
  const skip = v<Nums>("K-65");
  const use = v<Nums>("K-12");
  const stageLv = v<Nums>("K-03");
  const starMult = v<readonly number[]>("K-54");

  /* ---------------------------------------- 1 島民レベルとデイリー */
  const levelTop = levelCap4(k) ?? b.staminaMax.length;
  const opensAt = (at: number): string[] => Object.entries(stageLv).filter(([, x]) => x === at).map(([s]) =>
    (s === "choice" ? "美食家か名所写真家（選んだほう）" : s === "remaining" ? "美食家か名所写真家（残りのほう）" : say(HOBBY, s)));
  const level: Table4[] = [
    {
      id: "level", title: "島民レベルの表", first: 10,
      note: levelCap4(k) === null ? `上限はありません。ここにはレベル${levelTop}までを出しています。` : undefined,
      cols: [L("島民レベル"), R("次のレベルまで", "経験値"), R("ここまでの合計", "経験値"), R("上がったとき", "コイン"), R("スタミナの上限")],
      rows: Array.from({ length: levelTop }, (_, i) => i + 1).map((at): Cell4[] =>
        [lv(at), at === levelCap4(k) ? null : { n: needAt4(at, k) }, { n: levelFloor4(at, k) }, at === 1 ? null : { n: levelCoins4(at, k) },
          b.staminaMax[at - 1] === undefined ? null : { n: b.staminaMax[at - 1] }]),
    },
    {
      id: "opens", title: "新しくできるようになること",
      cols: [L("島民レベル"), L("始められる趣味"), L("使えるようになる場所と画面")],
      rows: [...new Set(Object.values(stageLv))].sort((x, y) => x - y).map((at) =>
        [lv(at), dots(opensAt(at)), { features: b.features.filter((f) => stageLv[f.stage] === at).map((f) => f.id) }]),
    },
    facts("daily", "デイリーの報酬", [
      ["1日の件数", { n: count, u: "件まで" }],
      ["1件の島民経験値", { n: pay.xp }],
      ["1件のコイン", { n: pay.coins, u: "コイン" }],
      [`${num(count)}件そろった日に、ぜんぶ終えたときの島民経験値`, { n: pay.xp * count }],
      [`${num(count)}件そろった日に、ぜんぶ終えたときのコイン`, { n: pay.coins * count, u: "コイン" }],
      ["新しくなる時刻（日本時間）", { n: v<Nums>("K-76").hourJst, u: "時" }],
      ["1件にかかる時間の上限", { sec: daily.maxMin * 60 }],
      ["1日分にかかる時間の上限", { sec: daily.totalMaxMin * 60 }],
      ["外食を頼むのは、その日のうちに入れる店が現れる数が", { n: daily.dineMeets, u: "軒以上のとき" }],
    ], { note: "できる遊びが少ないうちは、件数が減ります。かかる時間は、どの依頼もこの上限に収まるように決めてあります。" }),
    {
      id: "daily-kinds", title: "デイリーで頼まれること",
      note: "どの依頼も、品や場所の名前で出ます（「チキンクリームシチューを作る」など）。採集の数は、その食材が同時に採れる数までです。拾う食材と、揺する・掘る食材は、別の依頼として出ます。",
      cols: [L("頼まれること"), L("名前で出るもの"), R("少ない日", "回"), R("多い日", "回")],
      rows: Object.entries(daily.types).map(([t, [lo, hi]]) => [say(PLAY, t), say(ASK, t), { n: lo }, { n: hi }]),
    },
    facts("daily-rules", "名前で出る依頼の決まり", [
      ["進むのは", "頼まれた品や場所と、同じものだけ"],
      ["選ばれるのは", "いまの持ち物と島で、その日のうちに終えられるものだけ"],
      ["きのうと同じもの", "ほかに選べるものがあれば、出ない"],
      ["材料を売るなどで、終えられなくなったとき", "まだ進めていない依頼だけ、画面を開いたときに別の依頼に替わる"],
      ["自分で引き直すこと", "できない"],
      ["「道を出す」を押したあと", "依頼を終えるまで、次に行く所へ案内が続く"],
    ]),
  ];

  /* ---------------------------------------- 2 趣味のレベルと星 */
  const m51 = v<{ cum: readonly number[]; cap: number }>("K-51");
  const haul = v<{ citySizeStep: number; levelBonus: readonly number[] }>("K-22");
  const cut = v<Nums>("K-44");
  const eatMult = v<{ perIngredient: number; starMult: readonly number[] }>("K-14");
  const mastery: Table4[] = [
    {
      id: "mastery", title: "趣味のレベルの表",
      cols: [L("趣味のレベル"), R("次のレベルまで", "経験値"), R("ここまでの合計", "経験値"), R("星の上限")],
      rows: lvs.map((x) => [lv(x), x < m51.cap ? { n: m51.cum[x] - m51.cum[x - 1] } : null, { n: m51.cum[x - 1] }, { n: capOf(caps, x), pre: "星" }]),
    },
    {
      id: "gains", title: "趣味のレベルで良くなること",
      note: `編集の時間は、美食家のレベルが1つ上がるごとに${pct4(cut.cutPerLevel)}、いちばん多くて${pct4(cut.cutMax)}短くなります。`,
      cols: [L("趣味のレベル"), R("旅歩き", "増える食材"), R("クッキング", "合図を押せる時間"), R("美食家", "編集1本の時間"), R("ペット", "芸1つを覚えるまで")],
      rows: lvs.map((x, i) => [lv(x), { n: haul.levelBonus[i], u: "つ" }, { sec: b.grace[i] }, { sec: b.editMin[i] * 60 }, { n: b.trickNeed[i], u: "回" }]),
    },
    {
      id: "stars", title: "星の効き目",
      note: "売値と編集の報酬は、星1の値段にこの倍率を掛けます。",
      cols: [L("星"), R("売値・報酬の倍率"), R("食べたときの戻りの倍率")],
      rows: stars.map((s) => [`星${s}`, { n: starMult[s - 1], u: "倍" }, { n: eatMult.starMult[s - 1], u: "倍" }]),
    },
    {
      id: "xp", title: "1回でもらえる趣味の経験値",
      note: `はじめて図鑑に載ったときは、さらに${num(n("K-55"))}もらえます。旅歩きは乗り物、ペットは世話で決まります（それぞれの章）。`,
      cols: [L("趣味"), ...starCols()],
      rows: ([["cook", "K-32"], ["gourmet", "K-38"], ["photo", "K-41"]] as const).map(([h, id]) => {
        const x = v<Nums>(id);
        return [say(HOBBY, h), ...stars.map((s): Cell4 => ({ n: x.base + x.perStar * (s - 1) }))];
      }),
    },
  ];

  /* ---------------------------------------- 3 島クエスト */
  const side = v<{ parallel: number; like: number } | undefined>("K-85");
  const stoves = v<{ byTier: readonly number[] }>("K-70").byTier;
  const likes = b.landmarks.some((m) => m.likes.length);
  const slotName = (p: Book4["projects"][number]) => `${say(SLOT, p.kind)} ${num(p.kind === "stove" ? stoves[p.tier - 1] ?? p.tier : p.tier)}${p.kind === "stove" ? "台" : "つ"}`;
  const coop: Table4[] = [
    {
      id: "plots", title: "名所が建つまでの量", first: 8,
      note: `上から順に始まります。${side ? `同時に${num(side.parallel)}軒まで進み、1軒が建つと次の1軒が始まります。` : "前の名所が建つと、次が始まります。"}量は、島の1人あたりの点です。遊び1回で入る点は「名所に入る点」の表に在ります。${side ? "始まるときに、この量に人数を掛け、進んでいるほかの名所の残り（いちばん多いもの）を足した点で決まります。" : ""}人数の数え方は「設備が増えるまでの量」と同じです。`,
      list: true,
      cols: [L("名所と見た国"), R("1人あたりの量", "点"), ...(likes ? [L("よく進む遊び")] : [])],
      rows: b.landmarks.map((m) => [{ item: { t: m.name, pic: { k: "mark", id: m.id } }, sub: m.country }, { n: m.need },
        ...(likes ? [{ items: m.likes.map((t) => ({ t })) }] : [])]),
    },
    {
      id: "points", title: "名所に入る点（遊び1回）",
      note: side ? `その名所の「よく進む遊び」なら、${num(side.like)}倍入ります。` : undefined,
      cols: [L("遊び"), R("入る点")],
      rows: Object.entries(b.weights).map(([t, x]) => [say(PLAY, t), { n: x }]),
    },
    {
      id: "slots", title: "設備が増えるまでの量",
      note: `人数は、直近${num(b.activeDays)}日に島で遊んだ人の数です。その設備の計画が始まったときに決まります。途中で人が減ると、残りの量が軽くなります。増えても重くなりません。`,
      cols: [L("増えるもの"), L("みんなですること"), ...b.people.map((p) => R(`${p}人のとき`, "回"))],
      rows: b.projects.map((p) => [slotName(p), say(PLAY, p.count), ...p.need.map((x): Cell4 => ({ n: x }))]),
    },
    facts("slots-start", "はじめから在る数と、人数の効き方", [
      ["旅の枠", { n: Math.min(...b.projects.filter((p) => p.kind === "tripSlot").map((p) => p.tier)) - 1, u: "つ" }],
      ["コンロ", { n: stoves[0], u: "台" }],
      ["編集の枠", { n: v<{ initial: number }>("K-43").initial, u: "つ" }],
      ["人数が倍になったとき、要る量は", { n: 2 ** v<{ alpha: number }>("K-59").alpha, u: "倍" }],
    ], { fold: true }),
  ];

  /* ---------------------------------------- 4 採集とスタミナ */
  const spots = v<Nums>("K-08");
  const cool = v<Nums>("K-09");
  const take = v<Nums>("K-10");
  const perPoint = v<Nums>("K-13").secPerPoint;
  const maxOf = n("K-11");
  const spotTable = (kind: "pick" | "shake", id: string, title: string, short: string): Table4 => {
    const verbs = new Set(b.gather.filter((g) => g.kind === kind).map((g) => g.verb)).size;
    const rows = b.gather.filter((g) => g.kind === kind);
    const all = rows.reduce((a, g) => a + g.points, 0);
    const places = rows.reduce((a, g) => a + g.spots, 0);
    return { id, title, short, sum: "cols",
      note: `${num(places)}か所のうち、同時に採れるのは${num(all)}か所です。出やすさは、その${num(all)}か所のうちの割合です。採ったあとも、同じ食材の場所にまた出ます。`,
      cols: [L("食材"), R("出やすさ"), R("同時に採れる数", "か所"), R("場所の数", "か所")],
      rows: rows.map((g) => [{ item: { t: g.name, pic: { k: "food", id: g.food } }, sub: verbs > 1 ? say(VERB, g.verb) : undefined }, { p: g.points / all }, { n: g.points }, { n: g.spots }]) };
  };
  const gather: Table4[] = [
    {
      id: "foods", title: "食材の一覧", first: 8, list: true,
      note: "売店で売ると「売る値段」になり、買うと「買う値段」です。買う値段の無い食材は、売店に並びません。",
      cols: [L("食材"), R("売る値段", "コイン"), R("買う値段", "コイン"), R("使う料理", "品"), L("島で採る"), { ...L("旅で手に入る行き先"), fit: true }],
      rows: b.foods.map((f) => [{ item: { t: f.name, pic: { k: "food", id: f.id } } },
        { n: f.sell }, f.buy === null ? null : { n: f.buy }, { n: f.dishes },
        dots(f.gather.map((g) => say(VERB, g))) || null, { items: f.cities.map((t) => ({ t })) }]),
    },
    spotTable("pick", "pick", "拾う食材の出やすさ", "拾う食材"),
    spotTable("shake", "shake", "揺する・掘る食材の出やすさ", "揺する・掘る食材"),
    {
      id: "spots", title: "採れる場所の決まり",
      note: "料理を覚えている途中は、拾う食材を待たずに採れる決まりが在ります（「料理を覚えている途中の決まり」の表）。",
      cols: [L("決まり"), R("拾う"), R("揺する・掘る")],
      rows: [
        ["場所の数", { n: spots.pickSpots, u: "か所" }, { n: spots.shakeSpots, u: "か所" }],
        ["同時に採れる場所", { n: Math.round(spots.pickSpots * spots.activeShare), u: "か所" }, { n: Math.round(spots.shakeSpots * spots.activeShare), u: "か所" }],
        ["1回で採れる数", { n: take.perPick, u: "つ" }, { n: take.perShake, u: "つ" }],
        ["食材の種類", { n: take.pickKinds, u: "種類" }, { n: take.shakeKinds, u: "種類" }],
        ["また採れるまで", { sec: cool.pickMin * 60 }, { sec: cool.shakeMin * 60 }],
      ],
    },
    {
      id: "stamina-use", title: "スタミナを使う行動",
      cols: [L("行動"), R("使うスタミナ")],
      rows: ([["拾う", use.pick], ["揺する・掘る", use.shake], ["お店で食べる", use.dine], ["名所を撮る", use.photo]] as const).map(([t, x]) => [t, { n: x }]),
    },
    facts("stamina", "スタミナの上限と戻り", [
      ["はじめの上限", { n: maxOf }],
      ["島民レベルが1つ上がるごとに増える上限", { n: v<Nums>("K-74").perLevel }],
      ["増える上限のいちばん多い分", { n: v<Nums>("K-74").maxBonus }],
      ["何もしないで1戻るまで", { sec: perPoint }],
      ["何もしないで空から満タンまで（はじめの上限）", { sec: perPoint * maxOf }],
      ["休む場所で1戻るまで", { sec: b.rest.point }],
      ["休む場所で空から満タンまで（はじめの上限）", { sec: b.rest.full }],
      ["料理を食べて戻る量（星1・材料1つにつき）", { n: eatMult.perIngredient }],
    ], { note: "休む場所では、何もしないときの戻りに、休んだ分の戻りが足されます。" }),
  ];

  /* ---------------------------------------- 5 旅歩き */
  const rare = v<Nums>("K-24");
  const rareMult = v<Nums>("K-20").spelieveRareMult;
  const rareCoin = v<{ buyback: Nums }>("K-57").buyback.rare;
  const spelieve = b.apps.find((a) => a.on === "trip")?.name ?? "";
  const deckFoods = [...new Map(b.cities.flatMap((c) => c.cards.map((x) => [x.id, x.name] as const)))];
  /** 買ってもすぐには使えない品の、表の前の1文 */
  const buyNote = (what: string, then: string) => `${what}を買うと物語が始まり、終えると${then}。`;
  const travel: Table4[] = [
    {
      id: "rides", title: "乗り物の一覧", list: true,
      note: "旅歩きのレベルが上がると、持ち帰る食材が増えます（「趣味のレベルで良くなること」の表）。",
      cols: [L("乗り物"), R("使えるレベル"), R("届くまで"), R("食材", "つ"), R("コイン"), R("旅歩きの経験値")],
      rows: b.rides.map((r) => [{ item: { t: r.name, pic: { k: "ride", id: r.id } } }, lv(r.level), { sec: r.min * 60 }, { n: r.items }, { n: r.coins },
        { n: v<Nums>("K-26")[r.id] }]),
    },
    {
      id: "cities", title: "行き先の一覧", list: true,
      note: buyNote("行き先", "旅に行けます"),
      cols: [L("行き先"), R("行けるレベル"), R("値段", "コイン"), L("ここだけの食材")],
      rows: b.cities.map((c) => [{ item: { t: c.name }, sub: c.given ? `${c.given}でもらう` : undefined }, lv(c.level), c.price === null ? null : { n: c.price }, c.only ? { item: { t: c.only } } : null]),
    },
    {
      id: "rare-rate", title: "珍品が当たる確率（旅1回）", short: "珍品が当たる", sum: "rows",
      note: `アプリの「${spelieve}」を使うと、確率が${num(rareMult)}倍になります。その行き先の珍品がぜんぶ図鑑に載っていて、手元にもあるあいだは、当たりません。`,
      cols: [L("乗り物"), R("当たる"), R("当たらない")],
      rows: b.rides.flatMap((r) => ([["", 1], [`＋${spelieve}`, rareMult]] as const).map(([t, x]): Cell4[] =>
        [`${r.name}${t}`, { p: Math.min(1, rare[r.id] * x) }, { p: 1 - Math.min(1, rare[r.id] * x) }])),
    },
    {
      id: "rares", title: "珍品の一覧", list: true,
      note: `図鑑に無い品が、上から順に当たります。ぜんぶ図鑑に載ったら、売って手元に無い品がまた当たります。売店に売ると、どれも${num(rareCoin)}コインです。旅で見つけた品は、売っても図鑑と着せ替えに残ります。`,
      cols: [L("珍品"), L("行き先"), R("当たる順")],
      rows: b.cities.flatMap((c) => c.rares.map((x, i): Cell4[] => [{ item: { t: x.name, pic: { k: "rare", id: x.id } } }, c.name, { n: i + 1, u: "番目" }])),
    },
    {
      id: "cards", title: "荷物に入る食材の出やすさ", short: "旅の荷物の食材", sum: "cols", first: 8,
      note: `同じ行き先の荷物は、食材${num(b.deck)}個ごとに、ちょうどこの割合になるように配られます。`,
      cols: [L("食材"), ...b.cities.map((c) => R(c.name))],
      rows: deckFoods.map(([id, t]) => [{ item: { t, pic: { k: "food", id } } }, ...b.cities.map((c): Cell4 => {
        const x = c.cards.find((y) => y.id === id);
        return x ? { p: x.share } : null;
      })]),
    },
    facts("travel-more", "旅歩きのこまかい決まり", [
      ["はじめての旅が届くまで（どの乗り物でも）", { sec: v<Nums>("K-83").min * 60 }],
      ["後の行き先ほど増える荷物の割合", haul.citySizeStep ? { p: haul.citySizeStep } : "変わらない"],
    ], { fold: true }),
  ];

  /* ---------------------------------------- 6 料理 */
  const teach = v<Record<string, number>>("K-84");
  const net = v<Nums>("K-80");
  /* はじめの「料理を◯回」の手順を終えるまで（回数は手順の字から取る） */
  const learn = v<readonly { ev: string; label: string }[]>("K-77").find((s) => s.ev.startsWith("n:cook:"))?.label;
  const cook: Table4[] = [
    {
      id: "recipes", title: "料理とレシピの一覧", first: 8, list: true,
      note: `レシピは、クッキングのレベルと、材料が採れる行き先のレベルの両方に届くとレシピ屋に並びます。もらうレシピには、レベルの決まりがありません。${buyNote("レシピ", "作れます")}`,
      cols: [L("料理"), { ...L("材料"), fit: true }, R("クッキング", "並ぶレベル"), R("旅歩き", "並ぶレベル"), R("レシピ", "コイン")],
      rows: b.dishes.map((d) => [{ item: { t: d.name, pic: { k: "dish", id: d.id } }, sub: d.given ? `${d.given}でもらう` : d.after ? `${d.after}のあとに並ぶ` : undefined,
        brief: d.level === null || d.price === null ? undefined : [`クッキングLv${d.level}`, `${num(d.price)}コイン`] },
        { items: d.uses.map((u) => ({ t: u.name, n: u.n, pic: { k: "food", id: u.id } })) },
        d.level === null ? null : lv(d.level), d.travel === null ? null : lv(d.travel), d.price === null ? null : { n: d.price }]),
    },
    {
      id: "dish-price", title: "料理の売値", first: 8, list: true,
      note: `売店に売ったときの値段です。材料を売った値段の合計の${num(v<Nums>("K-56").factor)}倍に、星の倍率を掛けます。`,
      cols: [{ ...L("料理"), u: "値段はコイン" }, ...starCols()],
      rows: b.dishes.map((d) => [{ item: { t: d.name, pic: { k: "dish", id: d.id } } }, ...d.sell.map((x): Cell4 => ({ n: x }))]),
    },
    {
      id: "dish-eat", fold: true, title: "料理を食べたときに戻るスタミナ", first: 8,
      cols: [L("料理"), ...starCols(), L("ペットのご飯")],
      rows: b.dishes.map((d) => [{ item: { t: d.name, pic: { k: "dish", id: d.id } } }, ...d.eat.map((x): Cell4 => ({ n: x })), d.pet ? "あげられる" : null]),
    },
    {
      id: "cook-stars", title: "料理の星が出る確率", short: "料理の星", sum: "rows",
      note: "失敗せずにできあがったときの確率です。レベルの上限より上の星は、上限の星に含めて数えています。",
      cols: [{ ...L("クッキング"), u: "レベル" }, ...starCols()],
      rows: b.cookStars.map((d, i) => [lv(i + 1), ...d.map((p): Cell4 => ({ p }))]),
    },
    {
      id: "cook-time", title: "1品ができるまで",
      cols: [L("レシピのレベル"), R("できるまで"), R("合図", "回")],
      rows: b.tiers.map((t) => [lv(t.level), { sec: t.sec }, { n: t.signals }]),
    },
    facts("cook-miss", "合図を逃したとき", [
      ["合図が出ているあいだに押せないと", "失敗して、料理はできない"],
      ["コンロに入れた材料", b.calm ? "戻らない" : "戻らない（料理を覚えている途中は、戻る）"],
      ["クッキングの経験値", "付かない"],
    ], { note: "合図を押せる時間は、「趣味のレベルで良くなること」の表に在ります。" }),
    facts("cook-learn", "料理を覚えている途中の決まり", [
      ["合図が出るまで", { sec: teach.signalSec }],
      ...(b.calm ? [["合図は", "押すまで消えない（失敗しない）"] as [string, Cell4]] : []),
      ["次の品からの、1品ができるまで", { sec: teach.againSec }],
      ...(teach.graceTimes === undefined ? [] : [["合図を押せる時間", { n: teach.graceTimes, u: "倍" }] as [string, Cell4]]),
      ...(b.calm ? [] : [["合図を逃して失敗しても", "コンロに入れた材料は戻る"] as [string, Cell4]]),
      ["拾う食材は", "どの種類も、1か所はいつでも採れる"],
      ["材料をもらえるのは", { n: teach.treatEvery, u: "品ごと" }],
      ["そのときもらえる材料", { n: teach.treatDishes, u: "品ぶん" }],
    ], { fold: true, note: learn ? `料理を覚えている途中とは、はじめの手順の「${learn}」を終えるまでのことです。` : undefined }),
    facts("cook-more", "料理のこまかい決まり", [
      ["島を離れたとき、合図の何秒前で待つか", { sec: net.holdMs / 1000 }],
      ["通信の遅れを待つ時間", { sec: net.netMs / 1000 }],
      ["合図が早く届いてもよい幅", { sec: net.earlyMs / 1000 }],
    ], { fold: true }),
  ];

  /* ---------------------------------------- 7 美食家 */
  const quiz = v<Nums>("K-34");
  const full = quiz.questions * quiz.correct;
  const k35 = v<{ perQuestion: string; starAt: readonly number[] }>("K-35");
  const eat = v<{ slotMin: Nums; lateRate: Nums; phaseMin: Nums; openMin: readonly [number, number]; soonMin: number; litSec: number; scentSec: number;
    holdSec: number; graceSec: number; maxOpen: number; gapSec: number; shopRate: number }>("K-15");
  const round = v<{ cards: Record<string, Nums>; unlockLv: Nums; stayPerLevelSec: number; stayMaxSec: number }>("K-37");
  const stock = v<Nums>("K-36");
  const gourmet: Table4[] = [
    {
      id: "meals", title: "お店の料理の一覧", first: 8, list: true,
      note: buyNote("お店の料理", "その料理の店に入れます"),
      cols: [L("料理と街"), R("値段", "コイン"), R("レシピ屋に並ぶレベル"), L("珍しさ"), L("店")],
      rows: b.meals.map((m) => [{ item: { t: m.name, pic: { k: "meal", id: m.id } }, sub: m.given ? `${m.city}・${m.given}でもらう` : m.city },
        m.price === null ? null : { n: m.price }, lv(m.level), RARITY_NAME4[m.rarity], m.shop]),
    },
    ...b.streets.map((s): Table4 => ({
      id: `street-${s.id}`, title: `${s.name}に現れる店の割合`, short: `現れる店（${s.name.replace(/の通り$/, "")}）`, sum: "cols",
      note: "レシピを持っているかや、美食家のレベルでは変わりません。だれが来ても、同じ時刻に同じ店が開いています。",
      cols: [L("料理"), R("現れる割合")],
      rows: b.meals.filter((m) => m.street === s.id).map((m) => [{ item: { t: m.name, pic: { k: "meal", id: m.id } }, sub: RARITY_NAME4[m.rarity] },
        { p: b.meet[m.id] ?? 0 }]),
    })),
    {
      id: "eat-pace", title: "通りごとの、店の現れ方",
      note: "ひと回りの中に、その通りの料理が必ず1度は現れます。",
      cols: [L("通り"), R("1軒が現れる間隔"), R("ずれの上限", "間隔の倍"), R("始まりのずれ"), ...RARITIES.map((r) => R(RARITY_NAME4[r], "軒"))],
      rows: b.streets.map((s) => [s.name, { sec: eat.slotMin[s.id] * 60 }, { n: eat.lateRate[s.id] }, { sec: eat.phaseMin[s.id] * 60 },
        ...RARITIES.map((r): Cell4 => ({ n: round.cards[s.id][r] }))]),
    },
    facts("eat-rule", "店が開いて閉まるまでの決まり", [
      ["入れるのは", "その料理のレシピを持っていて、その店の通りに居る人。1軒に入れるのは、現れるごとに1回"],
      ["レシピを持っていない料理の店は", "同じように現れる。窓からのぞけるが、入れない"],
      ["店が開いている長さは（短いとき）", { sec: eat.openMin[0] * 60 }],
      ["店が開いている長さは（長いとき）", { sec: eat.openMin[1] * 60 }],
      ["開く前に火を入れて、煙が立つ長さ", { sec: eat.litSec }],
      ["近いうちに開くと、島の人が話しはじめるのは", { sec: eat.soonMin * 60 }],
      ["閉まったあとに匂いが残る長さ", { sec: eat.scentSec }],
      ["前に人が居るとき、戸を押さえて待つ長さ", { sec: eat.holdSec }],
      ["通信の遅れを待つ時間", { sec: eat.graceSec }],
      ["1つの通りで同時に開く数", { n: eat.maxOpen, u: "軒まで" }],
      ["同じ場所で、次の店が開くまでの間", { sec: eat.gapSec }],
      ["屋台でなく、その料理の店で開く割合", { p: eat.shopRate }],
      ["珍しい店が長く待つ長さ（レシピ屋に並ぶレベルから1つ上がるごと）", { sec: round.stayPerLevelSec }],
      ["珍しい店が長く待つ長さの上限", { sec: round.stayMaxSec }],
    ]),
    {
      id: "quiz-star", title: "クイズの点と星",
      note: `満点は${full}点です。レベルの上限より上の星は付きません。`,
      cols: [L("星"), R("要る点")],
      rows: stars.map((s) => [`星${s}`, { n: k35.starAt[s - 1], u: "点以上" }]),
    },
    facts("quiz", "クイズの決まり", [
      ["問題の数", { n: quiz.questions, u: "問" }],
      ["1問の選択肢", { n: quiz.choices, u: "つ" }],
      ["1問の正しい選択肢", { n: quiz.correct, u: "つ" }],
      ["1問の時間", { sec: quiz.secPerQuestion }],
      ["1問の点", k35.perQuestion],
      ["お店に出すのに要る問題の数", { n: stock.minStock, u: "問以上" }],
      ["続けて出さない直近の問題", { n: stock.avoidRecent, u: "問" }],
    ]),
  ];

  /* ---------------------------------------- 8 名所写真家 */
  const shoot = v<Nums>("K-16");
  const cam = v<Nums>("K-40");
  const markWeight = v<{ weights: Nums }>("K-39").weights;
  const tech = v<{ skillSdMs: number; hitMax: number; frame: Nums; swing: number; hitR: number; jitter: number; freezeMs: number; netMs: number; minRate: number;
    far?: { hit: number; high: number; speed: number } }>("K-79");
  /** 何回か撮って、いちばんよい1枚の割合 */
  const best = (s: Book4["shots"][number], times: number): number[] => {
    let acc = 0;
    let was = 0;
    return [s.miss, ...s.stars].map((p) => {
      acc += p;
      const x = acc ** times;
      const out = x - was;
      was = x;
      return out;
    });
  };
  const shotTable = (id: string, title: string, times: number, note: string, fold = false): Table4 => ({
    id, title, short: `写真の星（${num(times)}枚）`, note, fold, sum: "rows", cols: [{ ...L("名所写真家"), u: "レベル" }, R("ぶれた"), ...starCols()],
    rows: b.shots.map((s, i) => [lv(i + 1), ...best(s, times).map((p): Cell4 => ({ p }))]),
  });
  const photo: Table4[] = [
    {
      id: "photo-open", title: "名所を撮れるようになるまで",
      cols: [L("順番"), L("すること")],
      rows: ["島のみんなで、名所を建てる（島クエスト）", "建った名所の布を外す（名所写真家を始める前でもできる）", "その名所の物語を終える（同じく、始める前でもできる）", "名所写真家を始めて、レベルが、下の表の「撮れるレベル」に届く"]
        .map((t, i) => [`${i + 1}つ目`, t]),
    },
    {
      id: "marks", title: "名所の一覧と、撮れる名所の出やすさ", short: "撮れる名所", sum: "cols", first: 8, list: true,
      note: `霧の中の影1つが、その名所である確率です。名所がぜんぶ建って、ぜんぶ撮れるようになったときの数を出しています。撮れる名所が少ないうちは、その中で${RARITIES.map((r) => `${RARITY_NAME4[r]}${num(markWeight[r])}`).join("・")}の割合で出ます。`,
      cols: [L("名所"), R("出やすさ"), R("撮れるレベル"), L("珍しさ")],
      rows: b.landmarks.map((m) => [{ item: { t: m.name, pic: { k: "mark", id: m.id } } }, { p: m.share }, lv(m.level), RARITY_NAME4[m.rarity]]),
    },
    shotTable("shot-best", `${b.shotsPerTurn}枚撮って、いちばんよい1枚の星の確率`, b.shotsPerTurn, `1回の機会で${b.shotsPerTurn}枚撮り、いちばんよい1枚が残ります。${b.shotsPerTurn}枚ともぶれると、写真も経験値も付かず、使ったスタミナ${num(use.photo)}と撮影の機会1回は戻りません。レベルの上限より上の星は、上限の星に含めて数えています。`),
    shotTable("shot", "1枚の写真の星の確率", 1, "ふつうの腕前で押したときの確率です。", true),
    facts("shade", "霧の中の影の決まり", [
      ["いちどに出る影", { n: shoot.count, u: "つ" }],
      ["撮る影は", "自分で選ぶ（どの名所かは、撮れたあとに分かる）"],
      ["影が替わるのは", "その影を撮り終えたとき（待っても、開き直しても替わらない）"],
      ["影ごとの光は", "朝・雪・夕やけ・夜・昼（場所ごとに決まっていて、撮った写真も同じ光になる）"],
      ["デイリーで名前が出た名所は", "影のどれか1つが、必ずその名所になる（どの影かは分からない）"],
    ]),
    facts("photo-more", "撮影のこまかい決まり", [
      ["ためておける機会", { n: shoot.count, u: "回" }],
      ["機会が1つ戻るまで", { sec: shoot.recoverMin * 60 }],
      ["レベルが1つ上がるごとに撮れるようになる名所", `${num(v<Nums>("K-39").unlockLvStep)}軒ずつ（Lv${last(lvs)}で残りぜんぶ）`],
      ["新しい名所ほど出やすくなる割合", v<Nums>("K-39").newerWeightBonus ? { p: v<Nums>("K-39").newerWeightBonus } : "変わらない"],
      ["カメラの揺れの速さ（はじめ）", { n: cam.cameraSpeed, u: "倍" }],
      ["レベルが1つ上がるごとに、下がる揺れの速さ", { n: cam.cameraSpeed * cam.cameraSlowPerLevel, u: "倍ずつ" }],
      ["揺れの速さの下限（これより遅くならない）", { n: cam.cameraSpeed * tech.minRate, u: "倍" }],
      ["撮れる確率の上限（1枚）", { p: tech.hitMax }],
      ["続けて押せない時間", { sec: tech.freezeMs / 1000 }],
      ["ふつうの腕前のずれ", { sec: tech.skillSdMs / 1000 }],
      ["写す枠の横幅（画面に対して）", { p: tech.frame.w }],
      ["写す枠の縦幅（画面に対して）", { p: tech.frame.h }],
      ["カメラの揺れの大きさ（枠に対して）", { p: tech.swing }],
      ["手ぶれの大きさ（枠に対して）", { p: tech.jitter }],
      ["撮れたことになる距離（枠の半分に対して）", { p: tech.hitR }],
      ["通信の遅れを待つ時間", { sec: tech.netMs / 1000 }],
      ...(tech.far ? [
        ["沖の影は、撮れる確率が下がる（手前は上がる）", { p: tech.far.hit }],
        ["沖の影は、高い星が出やすい（手前は出にくい）", { p: tech.far.high }],
        ["沖の影は、カメラが速く揺れる（手前は遅い）", { p: tech.far.speed }],
      ] as [string, Cell4][] : []),
    ], { fold: true }),
  ];

  /* ---------------------------------------- 9 ペット */
  const order = v<{ byOrder: readonly number[] }>("K-47").byOrder;
  const atLevel = v<{ atLevel: readonly number[] }>("K-48").atLevel;
  const gap = v<Nums>("K-18");
  const care = v<{ intimacy: Nums; xp: Nums }>("K-49");
  const energy = v<Nums>("K-17");
  const belly = v<Nums>("K-72");
  /** ご飯をあげられるおなか（1皿ぶんの空きが在るとき） */
  const hungry = belly.max - belly.perDish;
  const pet: Table4[] = [
    {
      id: "pets", title: "ペットの一覧", list: true,
      cols: [L("ペット"), L("もとになった場面")],
      rows: b.pets.map((p) => [{ item: { t: p.name, pic: { k: "pet", id: p.art } } }, p.from]),
    },
    {
      id: "adopt", title: "迎える値段と、飼える数",
      note: "値段は、どの子かではなく、何匹目かで決まります。迎えると物語が始まり、終えると島に来ます。",
      cols: [L("何匹目"), R("値段", "コイン"), R("要るペットのレベル")],
      rows: order.map((x, i) => [`${i + 1}匹目`, { n: x }, atLevel[i] === undefined ? null : lv(atLevel[i])]),
    },
    {
      id: "cares", title: "世話の一覧",
      note: `「${CARE.feed}」にあげられるのは、自分で作ったことのある料理だけです。`,
      cols: [L("世話"), R("またできるまで"), R("使う元気"), R("仲よし度"), R("ペットの経験値")],
      rows: b.cares.map((c) => [say(CARE, c.id), gap[c.id] === undefined ? `おなかが${num(hungry)}以下のとき` : { sec: gap[c.id] * 60 }, { n: c.energy }, { n: care.intimacy[c.id] }, { n: care.xp[c.id] }]),
    },
    {
      id: "tricks", fold: true, title: "覚える芸",
      note: `「${CARE.trick}」か「${CARE.play}」を重ねると、上から順に1つずつ覚えます。どちらも1回と数えます。`,
      cols: [L("順番"), L("芸")],
      rows: b.tricks.map((t, i) => [`${i + 1}つ目`, t]),
    },
    facts("pet-more", "元気とおなか", [
      ["元気の上限", { n: energy.max }],
      ["元気が1戻るまで", { sec: energy.secPerPoint }],
      ["おなかの上限", { n: belly.max }],
      ["1時間に減るおなか", { n: belly.lossPerHour }],
      ["ご飯1皿で戻るおなか", { n: belly.perDish }],
      ["ご飯をあげられるおなか", { n: hungry, u: "以下" }],
      ["機嫌が下がるおなか", { n: belly.moodLine, u: "未満" }],
      ["機嫌が下がったときの、仲よし度と経験値", { n: belly.growthMult, u: "倍" }],
    ]),
  ];

  /* ---------------------------------------- 10 ショート編集所 */
  const mult = v<{ base: Nums; rarityMult: Nums }>("K-45").rarityMult;
  const kindName = { video: "動画", photo: "写真" } as const;
  const mediaTable = (id: string, title: string, key: "edit" | "direct", note: string): Table4 => ({
    id, title, note, fold: key === "direct", cols: [{ ...L("素材と珍しさ"), u: "値段はコイン" }, ...starCols()],
    rows: b.media.map((m) => [{ item: { t: kindName[m.kind] }, sub: RARITY_NAME4[m.rarity] }, ...m[key].map((x): Cell4 => ({ n: x }))]),
  });
  const studio: Table4[] = [
    mediaTable("edit", "編集1本の報酬", "edit", `動画はお店で料理を食べたとき、写真は名所を撮ったときに手に入ります。珍しさの倍率は、${RARITIES.map((r) => `${RARITY_NAME4[r]}${num(mult[r])}倍`).join("・")}です。`),
    mediaTable("direct", "編集しないで売店に売る値段", "direct", `編集の報酬の${pct4(v<Nums>("K-46").directShare)}です。`),
    facts("studio-more", "編集所の枠", [
      ["はじめに同時に編集できる数", { n: v<{ initial: number }>("K-43").initial, u: "本" }],
      ["いちばん多いとき（島クエストで増える）", { n: Math.max(...v<{ tiers: readonly number[] }>("K-43").tiers), u: "本" }],
      ["待たせておける素材", { n: n("K-42"), u: "本" }],
    ]),
  ];

  /* ---------------------------------------- 11 お店・市場・アプリ */
  const k57 = v<{ buyback: Nums; sale: Nums }>("K-57");
  const k33 = v<{ byTier: readonly number[]; trip: readonly number[]; dish: Nums }>("K-33");
  const mk = v<{ tiers: readonly number[]; slots: number; fee: number; expiryHours: number }>("K-58");
  const effect = (on: string): string => (on === "trip" ? `次の旅の珍品の確率が${num(rareMult)}倍` : on === "eat" ? "静かな通りで、次の店がすぐ火を入れる" : "撮っても、撮影の機会が減らない");
  const waitMax = Math.max(...b.waits.map((w) => w.min));
  const shop: Table4[] = [
    {
      id: "store", title: "売店の食材と珍品の値段",
      cols: [L("品"), R("売る値段", "コイン"), R("買う値段", "コイン")],
      rows: Object.entries(k57.buyback).map(([t, x]) => [t === "basic" ? "島で採れる食材" : t === "regional" ? "旅でだけ手に入る食材" : t === "rare" ? "珍品（どれも同じ）" : say({}, t), { n: x },
        k57.sale[t] === undefined ? "売っていない" : { n: k57.sale[t] }]),
    },
    {
      id: "apps", title: "アプリの棚", list: true,
      cols: [L("アプリ"), R("値段", "コイン"), R("効く回数", "回"), L("効き目")],
      rows: b.apps.map((a) => [{ item: { t: a.name, pic: { k: "app", id: a.id } }, sub: `${say(HOBBY, a.hobby)}に効く` }, { n: a.price }, { n: a.uses }, effect(a.on)]),
    },
    {
      id: "after-buy", title: "買ってから使えるまで",
      note: `どれも、コインを払うとその品の物語が始まり、終えるまでは使えません。レシピの物語には、${time4(waitMax * 60)}待つ所が在るものもあります（「物語の中で待つ時間」の表）。`,
      cols: [L("買うもの"), L("物語を終えると")],
      rows: [["レシピ", "台所で作れる"], ["行き先", "旅に行ける"], ["お店の料理", "その料理の店に入れる"], ["ペット", "島に来る"]],
    },
    {
      id: "recipe-shop", title: "レシピ屋の値段の決まり方",
      cols: [L("買うもの"), L("値段を決めるもの"), R("値段", "コイン")],
      rows: [
        ...k33.byTier.map((x, i): Cell4[] => ["レシピ", `クッキングのLv${i + 1}`, { n: x }]),
        ...b.cities.filter((c) => c.price !== null).map((c): Cell4[] => ["行き先", c.name, { n: c.price! }]),
        ...RARITIES.map((x): Cell4[] => ["お店の料理", RARITY_NAME4[x], { n: k33.dish[x] }]),
      ],
      fold: true,
    },
    facts("market-more", "市場の決まり", [
      ["出せる品", dots(b.market.kinds)],
      ["付けられる値段（売店に売る値段の）", `${dots(mk.tiers)}倍`],
      ["売れたときの手数料", `${pct4(mk.fee)}（端数は切り捨て。最低${num(b.market.feeMin)}コイン）`],
      ["同時に出せる数", { n: mk.slots, u: "口" }],
      ["1口に入れる個数", `${dots(b.market.lots)}個`],
      ["1回に買える個数", { n: b.market.buyMax, u: "個まで" }],
      ["売れないとき、戻るまで", { sec: mk.expiryHours * 3600 }],
      ["受け取らずにためておける出品", { n: b.market.unclaimed, u: "口" }],
    ], { note: "手数料は、1口で売れた合計に掛かります。市場で買った品は、図鑑に載らず、趣味の経験値にもなりません。料理・素材・珍品は、手元にあるあいだだけ、着せ替えで手に持てます。" }),
  ];

  /* ---------------------------------------- 12 時間短縮 */
  const fast = (t: string, min: number): Cell4[] => {
    const jewels = Math.ceil(min / skip.jewelMin);
    return [t, { sec: min * 60 }, { n: jewels }, { n: jewels * b.jewel.yen, pre: "¥" }, { n: Math.ceil(min / skip.adMin) }];
  };
  const perDay = v<Nums>("K-73").perDay;
  const tips = [1, 5, 10, 30, 100].map((x) => x * b.jewel.yen);
  const boost: Table4[] = [
    {
      id: "fast", title: "すぐ終えるのに要る数",
      note: `はじめから待たずに終えるときの数です。待って残り時間が減ると、要る数も減ります。広告は1日${skip.adPerDay}回までなので、それより多い所は広告だけでは終わりません。編集の行のレベルは、美食家のレベルです。`,
      cols: [L("待つもの"), R("待つ時間"), R("ジュエル", "個"), R("投げ銭にすると"), R("広告なら", "回")],
      rows: [
        ...b.rides.map((r) => fast(`${r.name}の旅`, r.min)),
        fast(`編集（Lv${lvs[0]}）`, b.editMin[0]),
        fast(`編集（Lv${last(lvs)}）`, last(b.editMin)),
      ],
    },
    {
      id: "tips", title: "投げ銭で付くジュエル",
      note: `¥${num(b.jewel.yen)}に満たない分には付きません。上限はありません。残り時間がこの表より長いあいだは、その数では使えません。`,
      cols: [L("島の投げ銭"), R("付くジュエル", "個"), R("終えられる残り時間", "まで")],
      rows: tips.map((y) => [{ n: y, pre: "¥" }, { n: Math.floor(y / b.jewel.yen) }, { sec: Math.floor(y / b.jewel.yen) * skip.jewelMin * 60 }]),
    },
    facts("jewel", "ジュエルの決まり", [
      ["1つで終えられる残り時間", `${time4(skip.jewelMin * 60)}まで`],
      ["使い方", "残り時間をぜんぶ終える数を、まとめて使う（途中までは早められない）"],
      ["数が足りないとき", "使えない（残り時間が減って、数が足りると使える）"],
      ["余った分", "消える（ほかの旅や、次の編集には回らない）"],
      ["1つ付く投げ銭", { n: b.jewel.yen, pre: "¥" }],
      ["付く投げ銭", "配信中に、メッセージが配信に出た島の投げ銭だけ"],
      ["付かない投げ銭", "スパチャ・Doneru"],
      ["消えるまで", { n: b.jewel.days, u: "日" }],
      ["人に渡せるか", "渡せない"],
    ]),
    facts("ads", "広告の決まり", [
      ["1回で早まる時間", { sec: skip.adMin * 60 }],
      ["残り時間より長く早まる分", "編集では次の1本へ回る。旅では消える"],
      ["1日に見られる回数", { n: skip.adPerDay, u: "回" }],
      ["1回に見る時間", { sec: b.ad.waitSec }],
    ]),
    facts("note", "付箋の特典", [
      ["もらい方", "ショートについての付箋を貼る"],
      ["効き目", "編集所に入っている素材が、ぜんぶ仕上がる"],
      ["1人1日の回数", { n: perDay, u: "回" }],
      ["付くだけの中身", `${num(b.tip.letters)}字以上で、場面と見せ場など${num(b.tip.parts)}つのこと`],
      ["編集所が空のとき・ひとことだけのとき", "付かない。その日の1回は残る"],
    ]),
  ];
  const states: State4[] = [
    b.jewel.live ?
      { t: "投げ銭と同時に付くジュエル", on: true, why: "ログインして、配信中に島の投げ銭をすると、その場で付きます。" } :
      { t: "投げ銭と同時に付くジュエル", on: false, why: "Stripe への問い合わせの答えを待っています。それまでは、投げ銭をしてもジュエルは付きません。" },
    b.ad.live ?
      { t: "広告", on: true, why: "旅と編集の画面に出ています。" } :
      { t: "広告", on: false, why: "本物の広告をまだ入れていないので、遊ぶ人の画面には出ていません。" },
  ];

  /* ---------------------------------------- 13 物語とはじめの配りもの */
  const intro = v<readonly { stage: number; ev: string; xp: number; label: string }[]>("K-77");
  const stageOrder = Object.values(stageLv);
  const gift = v<{ pick: number; shake: number; coins: number }>("K-66");
  const story: Table4[] = [
    {
      id: "chapters", title: "物語の一覧", list: true,
      cols: [L("話"), R("開く島民レベル"), R("終えたとき", "経験値"), R("終えたとき", "コイン")],
      rows: b.chapters.map((c) => [{ item: { t: c.title } }, lv(c.level), c.xp === null ? null : { n: c.xp }, c.coins === null ? null : { n: c.coins }]),
    },
    {
      id: "intro", title: "はじめのうちの手順と経験値", first: 10,
      note: `ぜんぶ終えると、島民経験値が合わせて${num(intro.reduce((a, x) => a + x.xp, 0))}もらえます。`,
      cols: [L("手順"), R("島民レベル"), R("島民経験値")],
      rows: intro.map((s) => [s.label, stageOrder[s.stage - 1] === undefined ? null : lv(stageOrder[s.stage - 1]), { n: s.xp }]),
    },
    facts("gift", "はじめの配りもの", [
      ["コイン", { n: gift.coins, u: "コイン" }],
      ["レシピ", b.starter?.name ?? null],
      ["そのレシピの、拾う材料", gift.pick ? { n: gift.pick, u: "つ" } : "なし"],
      ["そのレシピの、揺する・掘る材料", gift.shake ? { n: gift.shake, u: "つ" } : "なし"],
    ]),
    {
      id: "waits", fold: true, title: "物語の中で待つ時間",
      note: "レシピを買ってから作れるようになるまでに、この時間を待ちます。載っていないレシピは、待たずに終えられます。",
      cols: [L("物語"), R("待つ時間")],
      rows: b.waits.map((w, i) => {
        const same = b.waits.filter((x) => x.title === w.title).length > 1;
        const nth = b.waits.slice(0, i + 1).filter((x) => x.title === w.title).length;
        return [same ? `${w.title}（${nth}回目）` : w.title, { sec: w.min * 60 }];
      }),
    },
  ];

  /* ---------------------------------------- 14 運営の目安 */
  const line = v<Nums>("K-64");
  const ops: Table4[] = [
    facts("lines", "待ち時間の合格線（試算で見る）", [
      ["遊ぶ時間のうち、待つだけの時間（ふつうの人）", { p: line.idleMax }],
      ["遊ぶ時間のうち、待つだけの時間（短く遊ぶ人）", { p: line.idleMaxShort }],
      ["続けて待つ時間", { sec: line.stretchMaxSec }],
      ["素材を持って編集所を待つ時間", { sec: line.mediaWaitMaxSec }],
      ["編集が仕上がるまで", { sec: line.editDoneMaxHours * 3600 }],
    ], { note: "どれも、この値より短いのが合格です。" }),
    facts("brake", "機械の連打の歯止め", [["1日に始められる遊び", { n: n("K-63"), u: "回" }]], { note: "人の手では届かない回数です。" }),
  ];

  const tables: Readonly<Record<string, Table4[]>> = { level, mastery, coop, gather, travel, cook, gourmet, photo, pet, studio, shop, boost, story, ops };
  const lay = layout4(k);
  /* 近道は表から組む（表を足したら、近道にも出る） */
  const all = RULES4_CHAPTERS.flatMap((c) => tables[c.id] ?? []);
  const jump = (t: string, xs: Table4[]): Jump4 => ({ t, to: xs.map((x) => ({ id: x.id, t: x.short ?? x.title.replace(/の一覧$/, "") })) });
  const dishSec = b.tiers.map((t) => t.sec);
  return {
    /* 動いている数を先に、止めているものは最後に */
    quick: [
      { t: "旅の時間", v: b.rides.map((r) => time4(r.min * 60)).join("・"), to: "rides" },
      { t: "編集1本の時間", v: `${time4(b.editMin[0] * 60)}（最短${time4(Math.min(...b.editMin) * 60)}）`, to: "gains" },
      { t: "料理1品の時間", v: new Set(dishSec).size > 1 ? `${time4(dishSec[0])}〜${time4(last(dishSec))}` : time4(dishSec[0]), to: "cook-time" },
      { t: "スタミナの上限", v: `${num(maxOf)}（最大${num(Math.max(...b.staminaMax))}）`, to: "stamina" },
      { t: "スタミナが1戻るまで", v: time4(perPoint), to: "stamina" },
      { t: "休む場所でスタミナが1戻るまで", v: time4(b.rest.point), to: "stamina" },
      { t: "デイリー", v: `1日${num(count)}件まで（品や場所の名前で出る）`, to: "daily" },
      ...(side ? [{ t: "同時に進む名所", v: `${num(side.parallel)}軒`, to: "plots" }] : []),
      { t: "デイリー1件の報酬", v: `経験値${num(pay.xp)}・${num(pay.coins)}コイン`, to: "daily" },
      { t: "趣味のレベルごとの星の上限", v: caps.map(([at, s]) => `Lv${at}で星${s}`).join("・"), to: "mastery" },
      { t: "売値の倍率（星1から順に）", v: starMult.map((x) => `${num(x)}倍`).join("・"), to: "stars" },
      { t: `付箋の特典（1日${num(perDay)}回）`, v: "編集がぜんぶ終わる", to: "note" },
      { t: "ジュエル1つで終えられる残り時間", v: `${time4(skip.jewelMin * 60)}まで`, to: "jewel" },
      { t: "ジュエルが消えるまで", v: `${num(b.jewel.days)}日`, to: "jewel" },
      { t: "ジュエルが1つ付く投げ銭", v: `¥${num(b.jewel.yen)}`, to: "tips", off: !b.jewel.live },
      { t: `広告1回で早まる時間（1日${num(skip.adPerDay)}回）`, v: time4(skip.adMin * 60), to: "ads", off: !b.ad.live },
    ],
    jumps: [jump("確率の表", all.filter((t) => t.sum)), jump("一覧", all.filter((t) => t.list))],
    chapters: RULES4_CHAPTERS.map((c) => ({ id: c.id, title: c.title, claim: c.claim, states: c.id === "boost" ? states : [], tables: tables[c.id] ?? [] })),
    loose: loose4(k),
    slips: [...lay.ghosts.map((g) => `${g} は写しに無い`), ...lay.twice.map((t) => `${t} を複数の章に載せている`)],
  };
}

/** 習熟度 `lv` の星の上限（K-52 の段） */
function capOf(steps: readonly (readonly [number, number])[], lv: number): number {
  let out = 1;
  for (const [at, c] of steps) if (lv >= at) out = c;
  return out;
}

/* ============================================================ 足す・字にする */

/** 割合の欄を足した合計（`cols` は欄ごと、`rows` は行ごと。割合の無い欄は null） */
export function sums4(t: Table4): (number | null)[] {
  const p = (c: Cell4): number | null => (c && typeof c === "object" && "p" in c ? c.p : null);
  const add = (xs: Cell4[]): number | null => {
    const got = xs.map(p).filter((x): x is number => x !== null);
    return got.length ? got.reduce((a, x) => a + x, 0) : null;
  };
  if (t.sum === "rows") return t.rows.map(add);
  if (t.sum === "cols") return t.cols.map((_, i) => add(t.rows.map((r) => r[i])));
  return [];
}

/** 欄の字（自己テストと読み上げ用。画面は `Rules4.tsx` が絵と段組みを付ける） */
export function text4(c: Cell4): string {
  if (c === null) return "—";
  if (typeof c === "string") return c;
  if ("n" in c) return `${c.pre ?? ""}${num(c.n)}${c.u ?? ""}`;
  if ("p" in c) return pct4(c.p);
  if ("sec" in c) return time4(c.sec);
  if ("item" in c) return [c.item.t, c.sub, ...(c.brief ?? [])].filter(Boolean).join(" ");
  if ("items" in c) return c.items.map((x) => (x.n === undefined ? x.t : `${x.t}×${num(x.n)}`)).join("・") || "—";
  return c.features.length ? `${c.features.length}つ` : "—";
}
