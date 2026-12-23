/**
 * **手順の補足の1行**（帯の字の下・準備中の行・追う物語の一覧に出す。`docs/island-game-v4-screens.md` VU-66）。
 *
 * 帯の字（台本の `act`・「（名前）と話す」）だけでは、どこで・何を・いくつが分からない手順があった（「売店に寄る」と
 * 出て売店で小麦を買っても進まず、何をすればよいか分からない。オーナー 2026-12-20。記録 #398）。
 * 帯の字と補足を合わせて、どの手順も「どこで・何を・いくつ」が読めるようにする（`docs/island-standards.md` §36.19）。
 * 補足は**幅 360 のスマホで1行に入る長さ**（全角 `HINT_EM` 字ぶん）にする。入らないと、いちばん要る終わりが「…」で切れるか折れる
 * 字は遊ぶ人に向けた案内だけにし、仕組みの言葉（物語・手順・サーバー）を出さない（§6）。
 *
 * React も `@/` も読まない（自己テスト `site/selftest/story_follow_selftest.mjs` がその場で読む）。
 */

import { EATS4, PLACES4 } from "../district";
import { SPOT_ACT4, eatAct4 } from "../signs4";
import { LOOK_IN, aimOf, type StepNow } from "./aim";
import { stepOf } from "./items";
import { waitLeft } from "./left";
import type { Who } from "./script";

/**
 * どこでもできる手順の補足（帯と、帯を押して出る一覧の行）。帯を押すと始まる（`aim.ts` の `bandStarts`）。前は「どこでも、下のボタンから
 * できます」と言っていたが、下のボタンは遊び場の前では遊び場の、住人のそばでは「話す」のものになり、言ったとおりにならなかった
 * （字だけの通しのプレイ 2026-12-21。宿の台所の前で「レシピを受け取る」を読むと、下のボタンは「宿の台所で料理する」）
 */
export const ANYWHERE = "ここを押すと、";
/** 続き（何が起きるかを言う。前の「どこでもできます」は、何が起きるかを言っていなかった） */
const HERE = { memory: "思い出がひらきます", reward: "受け取れます", other: "始められます" } as const;

/** 図鑑・レシピ屋の準備中の行の、どこでもできる手順の補足（その行の「物語を見る」で島に戻ると、左上の案内から始められる） */
export const ANYWHERE_BOOK = "「物語を見る」で島に戻り、左上の案内を押すとできます";

/**
 * 画面を開く手順の補足（どこにいても必ず開ける入口）。「どこでも、下のボタンから」は、遊び場（宿の台所など）の前では
 * 下のボタンが遊び場のボタンになり、言ったとおりにならなかった（字だけの通しのプレイ 2026-12-21。第3話「図鑑を開く」を
 * 台所の前で読むと、下のボタンは「宿の台所で料理する」）。メニューの印（`now.ts` の `menuAim`）と同じ入口を言う
 */
export const OPEN_AT: Readonly<Record<string, string>> = {
  "open:book": "メニューの「クッキング」の図鑑から",
  "open:level": "メニューの「島民レベル」から",
  "open:daily": "メニューの「デイリー依頼」から",
  "open:buffs": "売店に入ると開けます",
};

/** 帯の補足の1行の長さ（全角の字の数。半角は 0.6）。幅 360 で、帯の字の箱は約 210px・補足は 12px */
export const HINT_EM = 17;

/** 食材の手に入れ方の字（口の `needs[].at`） */
export const NEED_AT: Readonly<Record<string, string>> = {
  store: "売店で買う",
  pick: "拾う",
  shake: "揺する",
  dig: "掘る",
  trip: "旅で持ち帰る",
  market: "市場で買う",
};

/**
 * 場所の表の施設の前に立っていない人の、居場所の名前。案内鳥は物語の行き先としては乗り場の組だが、立っているのは島に降り立つ
 * 広場の入口（`district.ts` の `GUIDE_AT`）で、「乗り場にいます」と言うと、乗り場へ行ってもいなかった（2026-12-23）
 */
const STANDS: Readonly<Partial<Record<Who, string>>> = { bird: "広場の入口", kitten: "料理通りの奥の店先" };

/**
 * 話す人がいる場所の名前（`STANDS`、無ければ場所の表の `npc` から引く）。
 * @param who 話す人
 * @return 場所の名前（決まらなければ null）
 */
export function whereOf(who: Who): string | null {
  const own = STANDS[who];
  if (own) return own;
  const p = Object.values(PLACES4).find((x) => x.npc && Object.hasOwn(x.npc, who));
  return p ? p.name : null;
}

/** 要る食材1つの、画面に出す形（絵と数の並び。`ok` はそろった） */
export type NeedCell = { food: string; name: string; have: number; n: number; ok: boolean };
/** 要る食材の並びと、足りないものの手に入れ方（同じ手に入れ方は1行にまとめる） */
export type NeedRows = { cells: NeedCell[]; how: { names: string[]; at: string }[] };

/**
 * 食材1つの手に入れ方の字（「売店で買う・拾う」）。旅でしか採れない食材は、ほかの人が市場に出していることがあるので、市場も
 * 添える。その街へまだ行けない人には、市場を先に、旅は行けるようになる道（旅歩きのレベル・レシピ屋で行き先を買う）を言う
 * （「旅で持ち帰る」だけでは、行けない街を探して乗り場の鍵で止まった）。
 * @param x 口の `needs` の1つ
 * @param city 街の名前
 * @return 字
 */
function needHow(x: NonNullable<StepNow["needs"]>[number], city?: (id: string) => string | null): string {
  if (!x.at.includes("trip")) return x.at.map((a) => NEED_AT[a] ?? a).join("・");
  const c = (x.city ? city?.(x.city) : null) ?? null;
  const away = x.level
    ? `旅歩きのレベル${x.level}で行ける${c ?? "街"}への旅で持ち帰る`
    : x.trip === "shelf"
      ? `レシピ屋で${c ?? "街"}の行き先を買って、旅で持ち帰る`
      : x.trip === "story"
        ? `${c ?? "街"}のお話のあと、旅で持ち帰る`
        : x.trip
          ? `お話が進むと行ける${c ?? "街"}への旅で持ち帰る`
          : null;
  return away ? `${NEED_AT.market}・${away}` : `${c ? `${c}への` : ""}${NEED_AT.trip}・${NEED_AT.market}`;
}

/**
 * **要る食材の並びと、足りないものの手に入れ方。** 足りないものが先。前は「トマト 0/1（売店で買う・拾う）、スパイス 0/2（売店で
 * 買う・拾う）…」を1つの文でつなぎ、スマホで9行の字の塊になって、何が足りないのか探せなかった（2026-12-22 の点検）。
 * @param needs 口の `needs`
 * @param name 食材の名前
 * @param city 街の名前
 * @return 並び（要る食材が無ければ null）
 */
export function needRows(needs: StepNow["needs"], name: (food: string) => string, city?: (id: string) => string | null): NeedRows | null {
  if (!needs?.length) return null;
  const rows = [...needs].sort((a, b) => Number(a.have >= a.n) - Number(b.have >= b.n));
  const how: NeedRows["how"] = [];
  for (const x of rows) {
    if (x.have >= x.n) continue;
    const at = needHow(x, city);
    const same = how.find((h) => h.at === at);
    if (same) same.names.push(name(x.food));
    else how.push({ names: [name(x.food)], at });
  }
  return { cells: rows.map((x) => ({ food: x.food, name: name(x.food), have: Math.min(x.have, x.n), n: x.n, ok: x.have >= x.n })), how };
}

/**
 * 同じものの1行（帯の補足。「トマト 0/1・スパイス 0/2（売店で買う・拾う）、白インゲン豆 0/1（…）」）。そろったものは言わない
 * （全部そろったときだけ「そろった」）。
 * @param needs 口の `needs`
 * @param name 食材の名前
 * @param city 街の名前
 * @return 字（要る食材が無ければ null）
 */
export function needsLine(needs: StepNow["needs"], name: (food: string) => string, city?: (id: string) => string | null): string | null {
  const r = needRows(needs, name, city);
  if (!r) return null;
  const count = (names: readonly string[]) =>
    r.cells.filter((c) => names.includes(c.name)).map((c) => `${c.name} ${c.have}/${c.n}`).join("・");
  if (!r.how.length) return `${count(r.cells.map((c) => c.name))}（そろった）`;
  return r.how.map((h) => `${count(h.names)}（${h.at}）`).join("、");
}

/**
 * **手順の補足。** 帯の字に足りない「どこで・いくつ」を1行で。
 * - 話す・3択: その人がいる場所
 * - 歩く: 印のところまで行けば続きが始まること（市場は、中を見ること）
 * - 思い出・受け取る・品をそろえる（数が来ていないとき）: どこでも、帯を押せばできること（図鑑の行は `book`）
 * - 押す: 押す場所と回数
 * - 待つ: 残りの時間（待つあいだも遊べること）
 * - 品をそろえる: 要る食材ごとの数と手に入れ方（`needsLine`）
 * - 導入クエストの行動: 行動の場所（食べる・趣味を選ぶはメニューの板）
 * @param st 手順
 * @param opt 食材の名前・いま・終えた章（選ばなかった趣味の場所を決める）・待っている荷物が届く時刻（`now.ts` の `tripBack`）
 * @return 字（足すことが無ければ null）
 */
export function hintOf(
  st: StepNow,
  opt: { name: (food: string) => string; now: number; done?: readonly string[]; city?: (id: string) => string | null; book?: boolean; back?: number | null },
): string | null {
  const s = stepOf(st.step);
  if (!s) return null;
  const anywhere = opt.book ? ANYWHERE_BOOK : `${ANYWHERE}${s.kind === "memory" || s.kind === "reward" ? HERE[s.kind] : HERE.other}`;
  switch (s.kind) {
    case "talk":
    case "quiz": {
      const w = whereOf(s.who);
      return w ? `${w}にいます` : null;
    }
    case "go":
      /* 着いたら済む（建物でも、入らなくてよい）。市場だけは、決めるボタンで中を見る（`aim.ts` の `LOOK_IN`） */
      return LOOK_IN.has(st.step) ? `印の所で「${SPOT_ACT4[st.step.slice("go:".length)]}」を押す` : "印のところで、続きが始まります";
    case "memory":
    case "reward":
      return anywhere;
    case "tap": {
      const at = aimOf(st, { district: null, points: [] }) ? "宿の台所で" : "どこでも";
      return s.taps > 1 ? `${at}「${s.label}」を${s.taps}回押す` : `${at}「${s.label}」を押す`;
    }
    case "wait": {
      const left = waitLeft(st.until, opt.now);
      return left ? `${left}。島で遊んで待てます` : anywhere;
    }
    case "own":
      return needsLine(st.needs, opt.name, opt.city) ?? anywhere;
    case "open":
      return OPEN_AT[st.step] ?? anywhere;
    case "wear":
      return "メニューの「着せ替え」から";
    case "guide": {
      /* 導入クエストの行動: 行動の場所（食べる・趣味を選ぶは板でする） */
      if (st.step === "k77:eat") return "メニューの「持ち物」から";
      /* 待つあいだ: 帯の1行には、残りの時間（`now.ts` の `withLack`）が先に入る。足すと右で切れる（390 の画面）ので、何も足さない */
      if (st.step === "k77:lack:wait" || st.step === "k77:lack:rest") return null;
      /* 荷物が届くまでは、残り時間（VU-66）。届いたら、下で乗り場を言う */
      if (st.step === "k77:receiveTrip") {
        const left = waitLeft(opt.back ?? null, opt.now);
        if (left) return `${left}。島で遊んで待てます`;
      }
      if (st.step === "choose") return "メニューの「島民レベル」から";
      const a = aimOf(st, { district: null, points: [] }, opt.done ?? []);
      if (st.step === "k77:pick" || st.step === "k77:shake" || (a && typeof a.route !== "string")) return "印のところでできます";
      const p = a && typeof a.route === "string" ? (PLACES4 as Record<string, { name: string } | undefined>)[a.route] : undefined;
      /* 料理通りは、空いている店の前で「ティラナの店に入る」を押して食べる（#1934。「料理通りでできます」だけでは、決めるボタンと
         つながらなかった。字は決めるボタンと同じ1本 `eatAct4`） */
      if (p && a?.route === "diner") return `${p.name}で「${eatAct4(EATS4.find((e) => e.district === PLACES4.diner.district)?.name ?? p.name)}」を押す`;
      if (p) return `${p.name}でできます`;
      return /^k77:media\d$/.test(st.step) ? `${PLACES4.diner.name}か${PLACES4.tower.name}でできます` : null;
    }
    default:
      return null;
  }
}

/**
 * 手順の字と補足をつないだ1行（準備中の行・追う物語の一覧）。
 * @param act 手順の字
 * @param hint 補足
 * @return 字
 */
export function withHint(act: string, hint: string | null): string {
  return hint ? `${act}（${hint}）` : act;
}
