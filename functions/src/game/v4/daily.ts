/**
 * 島のくらし Ver.4 の**任意のデイリー**（`docs/island-game-v4.md` 5.4 V-G02-1〜V-G02-9・
 * `docs/island-game-v4-migration.md` 1.7 VM-11・決定の記録 0126）。
 *
 * - その日の最初の取引（読み出しを含む）で、日付と本人の uid とそのときの状態だけから
 *   **決定的に**作り、同じ取引で `daily` を書き換える。前の日の依頼は残さない（V-G02-3）
 * - 依頼は、**対象を1つ名指しする**（この料理・この名所。V-G02-6）。種類だけの依頼は作らない
 * - 出すのは、そのときの状態で、その日のうちに達成できる対象だけ。作るとき・替えるとき・検査は、
 *   どれも同じ1つの判定 `canDo4` を使う（V-G02-5）。候補の無い種類は、その日は出さない
 * - 件数は K-05。出せる種類の数がそれより少なければ、種類の数まで（同じ種類を2件出さない。V-G02-8）。
 *   量の幅は K-07。採集は、その食材が同時に出る場所の数まで
 * - 直近に出した対象と、きのうと同じ対象しか無い種類は、後ろに回す（V-G02-6）
 * - 進みは、作ったあとの行動のうち、種類と対象の両方が合うものだけを、並びの上の1件に数える。
 *   報酬（K-06）は、達成した行動の取引の中で `engine.ts` の `credit` が付ける（V-G02-4）
 * - 引き直しは置かない。1つも進んでいない依頼が、材料を売るなどで達成できなくなったときだけ、
 *   読み出しのときに別の1件へ替える（V-G02-9）。始めた1回（コンロの1品・店の1食・撮影）は、終えるまで
 *   「終えられる」に数える（`playing4`。材料や席は、始めたときに使って手元から消えるため）
 * - 食事だけは、料理でなく**通り**を名指しする（V-G02-6・V-G02-9）。どの料理に会えるかは偶然で、料理を名指しすると、
 *   その日のうちに会えない人が多く出る。**依頼のために、店を増やさない・早めない・差し替えない**
 * - 名指しした対象は `on` に書き、`target` は前の版と同じ種類の別のまま残す（前の版へ戻しても進む。V-F01-6）
 *
 * 画面とサーバーを知らない純粋な関数だけを置く。
 */

import {bagEntries4, itemCount4} from "./bag";
import {type PointKind} from "./cooldown";
import {CHAPTER_ITEMS4, CITIES4} from "./content4";
import {ROLL_MS4} from "./coop";
import {planOf as cooking4, recipe4, starterRecipe} from "./cook";
import {day4, dayEnd4} from "./day";
import {DEED4, sourceOf4, type Deed4} from "./did";
import {GATHER_FOODS, outOf4, type GatherVerb} from "./gather";
import {
  castOf4,
  dishOf,
  firstEat4,
  meets4,
  owns4,
  planOf as eating4,
  streetOf,
  streetsOf4,
  type Street4,
} from "./gourmet";
import {K} from "./k.gen";
import {condOf, introSteps, mediaOf4, type World4} from "./level";
import {CARES4, careOpen4, type Care4} from "./pet";
import {
  landmarkPool4,
  landmarks4,
  photoLevel,
  planOf as shooting4,
  unveiledOf4,
} from "./photo";
import {stoveRow} from "./play";
import {rng, seedOf} from "./seed";
import {type DailyTask4, type Life4} from "./shape";
import {editReady4, editingFrom4, mediaFrom4} from "./studio";
import {tripReady4} from "./travel";

/** 依頼の型（V-G02-6。K-07 の鍵） */
export type DailyType = keyof typeof K["K-07"]["types"];

/** 依頼1件の中身（対象の鍵は `did.ts` の表と同じ） */
export type Ask4 = {
  type: DailyType;
  /** 対象の鍵（食事は通り `s:<飲食店街>` か、どの通りでもよい `s:any`） */
  on: string;
  /** 採集の動き（拾う・揺する・掘る） */
  verb?: GatherVerb;
  /** ペットの世話 */
  care?: Care4;
};

/** 依頼の種類（採集は「拾う」と「揺する・掘る」を別に数える） */
export type AskKind4 = PointKind | Exclude<DailyType, "gather">;

/** 種類の並び（出す順は日と人で混ぜる） */
export const ASK_KINDS4: readonly AskKind4[] =
  ["pick", "shake", "trip", "cook", "dine", "photo", "edit", "pet"];

/** 出した対象を後ろに回す日数と、控えておく数（V-G02-6） */
const REST_DAYS = 3;
const RECENT_MAX = 40;

/** 出すときに、待つだけの時間がこれより長い対象は後ろに回す（受け取るまで何もできない依頼を先に出さない） */
const LONG_WAIT_MS = 60 * 60_000;
/** 食事の通りは、入れる店がこの間に1軒も現れないなら後ろに回す（短く遊ぶ日に、待つだけで終わらない） */
const DINE_WAIT_MS = 30 * 60_000;
/**
 * 作って（替えて）から、この間は替えない。島の様子は口ごとに `ROLL_MS4` まで古いので、別の口で読むと、建った
 * ばかりの名所や開いたばかりの旅枠が「まだ無い」に見える。その食い違いが必ず消える長さ
 */
const SWAP_REST_MS = 2 * ROLL_MS4;

/* ------------------------------------------------------- 対象と候補 */

/**
 * 採集の種類（食材は、拾うか、揺する・掘るかのどちらか1つにだけ出る）。
 * @param {string} on `m:<食材>`
 * @return {object | null} 種類・食材・動き（島に無い食材は null）
 */
function foodOf(on: string):
  {kind: PointKind; food: string; verb: GatherVerb} | null {
  for (const kind of ["pick", "shake"] as const) {
    const f = GATHER_FOODS[kind].find((x) => `m:${x.food}` === on);
    if (f) return {kind, ...f};
  }
  return null;
}

/**
 * 依頼の種類。
 * @param {Ask4} a 依頼
 * @return {AskKind4} 種類
 */
export function kindOf4(a: Ask4): AskKind4 {
  if (a.type !== "gather") return a.type;
  return a.verb === "pick" ? "pick" : "shake";
}

/**
 * 書類に控える対象の字（ペットは、子と世話の組）。
 * @param {Ask4} a 依頼
 * @return {string} 字
 */
export function targetOf4(a: Ask4): string {
  return a.care ? `${a.on}:${a.care}` : a.on;
}

/** 食事の依頼の、どの通りでもよい名指し（書類の `street` は `any`） */
const ANY_STREET = "s:any";

/**
 * 店の料理の鍵 → その料理の通りの鍵。
 * @param {string} dish `o:<料理>`
 * @return {string | null} `s:<飲食店街>`（表に無い料理は null）
 */
export function streetKey4(dish: string): string | null {
  const d = dishOf(dish.slice(2));
  const st = d && streetOf(d);
  return st ? `s:${st.id}` : null;
}

/**
 * 書類の1件を、依頼として読む。食事は、通りの名指し（`street`）と、切り替えの日にもう出ている料理の名指し
 * （`on` の `o:<料理>`）を、どちらも通りの依頼として読む（進みと報酬は変えない）。
 * 種類だけの古い依頼（2026-12-23 より前。その日の終わりまで残る）は null。
 * @param {DailyTask4} t 書類の1件
 * @return {Ask4 | null} 依頼
 */
export function askOf4(
  t: Pick<DailyTask4, "type" | "on" | "street">,
): Ask4 | null {
  const {on} = t;
  const type = t.type as DailyType;
  if (type === "dine") {
    const st = t.street ? `s:${t.street}` : on ? streetKey4(on) : null;
    return st ? {type, on: st} : null;
  }
  if (!on) return null;
  if (type === "gather") {
    const f = foodOf(on);
    return f && {type, on, verb: f.verb};
  }
  if (type !== "pet") return {type, on};
  const i = on.lastIndexOf(":");
  const care = CARES4.find((c) => c === on.slice(i + 1));
  return care ? {type, on: on.slice(0, i), care} : null;
}

/**
 * **いま始めている1回の対象**（コンロの1品・店の1食・撮影）。材料と席は始めたときに使うので、途中の人の
 * 手元だけを見ると「もう終えられない」に見える。旅と編集の途中は、荷物と素材の届く時刻が持っている。
 * 食事は、入った店の通り（店が閉まっても、終えるまで続けられる。V-C04-6）
 * @param {Life4} s 書類
 * @return {Ask4[]} 対象
 */
function playing4(s: Life4): Ask4[] {
  const {gourmet, photo} = s.play ?? {};
  const cook = Object.values(stoveRow(s.play?.cook))
    .flatMap((p) => cooking4(p)?.recipe ?? []);
  return [
    ...cook.map((id): Ask4 => ({type: "cook", on: `d:${id}`})),
    ...(gourmet ? [{type: "dine" as const,
      on: streetKey4(`o:${eating4(gourmet).dish}`) ?? ANY_STREET}] : []),
    ...(photo ? [{type: "photo" as const,
      on: `l:${shooting4(photo).lm}`}] : []),
  ];
}

/**
 * **その依頼を、その日のうちに終えられるか**（V-G02-5 の表）。
 * @param {Ask4} a 依頼
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @param {number} end いつまでに終えるか（デイリーは、その日の終わり）
 * @param {boolean} keep もう出した依頼か。待てば終えられるなら（ふさがった旅枠が空く・減った元気が戻る）終えられると
 *   数える。出すときと同じに見ると、別の街へ旅に出すだけで依頼を引き直せた（V-G02-9）
 * @return {boolean} 終えられれば true
 */
export function canDo4(
  a: Ask4,
  s: Life4,
  world: World4,
  now: number,
  end = dayEnd4(now),
  keep = false,
): boolean {
  const id = a.on.slice(2);
  if (playing4(s).some((p) => p.type === a.type &&
    (p.on === a.on || a.on === ANY_STREET))) return true;
  switch (a.type) {
  case "gather":
    return foodOf(a.on) !== null;
  case "trip":
    return tripReady4(s, id, world.tripSlots ?? 1, now, keep) < end;
  case "cook": {
    /* 島で採れない材料（旅先の食材）だけは、いま手元に在ること */
    const r = s.recipes?.includes(id) ? recipe4(id) : null;
    return !!s.hobbies?.cook && !!r && Object.entries(r.uses).every(([f, n]) =>
      foodOf(`m:${f}`) !== null || itemCount4(s, world.island, `m:${f}`) >= n);
  }
  case "dine":
    return dineReady(s, world, id, now, end, keep);
  case "photo":
    return !!s.hobbies?.photo &&
      landmarkPool4(world, photoLevel(s), unveiledOf4(s, world))
        .some((x) => x.m.plot.id === id);
  case "edit":
    return editReady4(s, world, now, end).has(a.on);
  default:
    return !!a.care &&
      careOpen4(s, id, a.care, world.island, keep ? end - 1 : now);
  }
}

/**
 * **その通りの店で、終わりまでに1皿食べられるか**（V-G02-5）。出すときは、その通りの料理のレシピを2つ以上（章の料理の
 * 通りは、その1つでよい）持ち、入れる店があと K-07 の `dineMeets` 回より多く現れること。もう出した依頼は、あと1回
 * 会えればよい。時刻表を読むだけで、動かさない。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {string} street 飲食店街か `any`
 * @param {number} now いま
 * @param {number} end いつまで
 * @param {boolean} keep もう出した依頼か
 * @return {boolean} 食べられれば true
 */
function dineReady(
  s: Life4,
  world: World4,
  street: string,
  now: number,
  end: number,
  keep: boolean,
): boolean {
  if (!s.hobbies?.gourmet) return false;
  const all = streetsOf4(world.island);
  const list = street === "any" ? all : all.filter((x) => x.id === street);
  if (list.some((st) => firstEat4(s, world.island)?.street === st.id)) {
    return true;
  }
  const most = keep ? 1 : K["K-07"].dineMeets;
  let n = 0;
  for (const st of list) {
    if (!keep && street !== "any" && !richOf(s, st)) continue;
    n += meets4(s, world.island, world.eats, st, now, end, most);
  }
  return n >= most;
}

/**
 * その通り（`any` はどれか）に、入れる店が `DINE_WAIT_MS` のうちに現れるか。いま開いている店と、はじめの1軒も数える。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {string} street 飲食店街か `any`
 * @param {number} now いま
 * @return {boolean} 現れれば true
 */
function dineSoon(
  s: Life4,
  world: World4,
  street: string,
  now: number,
): boolean {
  const till = now + DINE_WAIT_MS;
  return streetsOf4(world.island).some((st) =>
    (street === "any" || st.id === street) &&
    (firstEat4(s, world.island)?.street === st.id ||
      meets4(s, world.island, world.eats, st, now, till, 1) > 0));
}

/**
 * その通りを名指しできるだけのレシピを持っているか（2つ以上。章が渡す料理は1つでよい）。
 * @param {Life4} s 書類
 * @param {Street4} st 飲食店街
 * @return {boolean} 持っていれば true
 */
function richOf(s: Life4, st: Street4): boolean {
  const own = castOf4(st).filter((d) => owns4(s, d.id));
  return own.length >= 2 || own.some((d) => !!CHAPTER_ITEMS4.dish[d.id]);
}

/**
 * 種類ごとの、対象の全部（出してよいかは見ない）。
 * @param {AskKind4} kind 種類
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @return {Ask4[]} 依頼
 */
function everyAsk(
  kind: AskKind4,
  s: Life4,
  world: World4,
): Ask4[] {
  const on = (type: DailyType, keys: readonly string[]): Ask4[] =>
    keys.map((key) => ({type, on: key}));
  switch (kind) {
  case "pick":
  case "shake":
    return GATHER_FOODS[kind]
      .map((f) => ({type: "gather", on: `m:${f.food}`, verb: f.verb}));
  case "trip":
    return on(kind, CITIES4.map((c) => `t:${c.id}`));
  case "cook":
    return on(kind, (s.recipes ?? []).map((id) => `d:${id}`));
  case "dine":
    return on(kind, streetsOf4(world.island).map((st) => `s:${st.id}`));
  case "photo":
    return on(kind, landmarks4().map((m) => `l:${m.plot.id}`));
  case "edit":
    return on(kind, mediaFrom4(s));
  default:
    return (s.pets ?? []).flatMap((id) =>
      CARES4.map((care) => ({type: kind, on: `p:${id}`, care})));
  }
}

/**
 * **種類ごとの、いま出してよい依頼**（空なら、その種類は出さない）。
 * @param {AskKind4} kind 種類
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @param {number} end いつまでに終えるか（デイリーは、その日の終わり）
 * @return {Ask4[]} 依頼
 */
export function asksOf4(
  kind: AskKind4,
  s: Life4,
  world: World4,
  now: number,
  end = dayEnd4(now),
): Ask4[] {
  const all = everyAsk(kind, s, world);
  if (kind === "edit") {
    const ready = editReady4(s, world, now, end);
    return all.filter((a) => ready.has(a.on));
  }
  const can = all.filter((a) => canDo4(a, s, world, now, end));
  /* 名指しできる通りが1つも無いときだけ、「料理通りのどこかの店」を候補にする（V-G02-5） */
  const some: Ask4 = {type: "dine", on: ANY_STREET};
  return kind === "dine" && !can.length && canDo4(some, s, world, now, end) ?
    [some] : can;
}

/** 導入クエストの手順 → 名指しする依頼の種類（遊びでない手順は無い） */
const STEP_KIND4: Readonly<Record<string, AskKind4>> = {
  pick: "pick", shake: "shake", dispatch: "trip", dispatch2: "trip",
  trip2city: "trip", receiveTrip: "trip", cook: "cook", cook2: "cook",
  enqueue: "edit", receiveEdit: "edit", petCare: "pet",
  dine: "dine", photo: "photo",
};

/** 手順の対象（売る・食べるは、デイリーには無い種類） */
export type StepAsk4 = Ask4 | {type: "sell" | "eat"; on: string};

/**
 * 手持ちを使う手順 → 使える品の鍵。売る手順に珍品（`r:`）は入れない: 売っても数えるが、1つだけの品を
 * こちらから名指しして売らせない（V-E04-2）
 */
const STEP_HELD4: Readonly<Record<string, RegExp>> = {
  sellShop: /^[mdvf]:/, sellMedia: /^[vf]:/, eat: /^d:/,
};

/** 画面が名指しに使う1欄（`view4` の `asks`） */
export type Asks4 = {
  /** 種類ごとの、いま終えられる対象の鍵（空なら、いまはできない） */
  can: Record<AskKind4, string[]>;
  /** 手順の行動（K-77 の `ev` と、`dine`・`photo`）ごとの、名指しする対象 */
  ev: Record<string, StepAsk4>;
};

/** 物語の手順の名指しで、旅と編集を待つ長さの上限（いちばん長い旅と、列いっぱいの編集より長い） */
const FAR_MS = 30 * 86_400_000;

/** K-77 に無い、対象を名指しする行動（第5・6・8話の撮る・食べると、物が無いときに先にすること） */
const MORE_EV: readonly string[] = ["dine", "photo"];

/**
 * **物語の手順で名指しする対象**（V-G02-5 と同じ候補から選ぶ。決定の記録 0126）。料理は、作った回数の少ないものを
 * 先に。旅の「2つ目の街」は、行ったことのない街。編集の受け取りは、編集所に入れてあるもの。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {string} ev 手順の行動（K-77 の `ev` と `MORE_EV`）
 * @param {Function} pool 種類ごとの候補
 * @return {StepAsk4 | null} 対象（対象の無い手順・いま何もできない手順は null）
 */
function stepAsk(
  s: Life4,
  world: World4,
  ev: string,
  pool: (kind: AskKind4) => readonly Ask4[],
): StepAsk4 | null {
  const held = STEP_HELD4[ev];
  if (held) {
    const [top] = bagEntries4(s, world.island)
      .filter(([k]) => held.test(k)).sort((a, b) => b[1] - a[1]);
    if (!top) return null;
    if (ev === "eat") {
      return {type: "eat", on: top[0].split(":").slice(0, 2).join(":")};
    }
    return {type: "sell", on: ev === "sellMedia" ? sourceOf4(top[0]) : top[0]};
  }
  const c = condOf(ev);
  const byChoice = mediaOf4(s, ev);
  const kind = c.kind === "count" ? (c.hobby === "cook" ? "cook" : undefined) :
    byChoice ? (byChoice === "gourmet" ? "dine" : "photo") : STEP_KIND4[ev];
  if (!kind) return null;
  const made = (a: Ask4) => Number(s.cooked?.[a.on.slice(2)]) || 0;
  const away = Object.values(s.trips ?? {}).map((t) => `t:${t.city}`);
  /* 編集所: 入れる手順は手もとの素材、受け取る手順は入れてある素材 */
  const room = editingFrom4(s);
  const media = ev === "receiveEdit" ? room :
    ev === "enqueue" ? mediaFrom4(s).filter((k) => !room.includes(k)) : [];
  const all = pool(kind).filter((a) =>
    ev === "cook2" ? a.on !== `d:${starterRecipe()?.id}` :
      ev === "trip2city" ? s.decks?.[a.on.slice(2)] === undefined :
        ev === "receiveTrip" ? !away.length || away.includes(a.on) :
          !media.length || media.includes(a.on));
  if (kind === "cook") all.sort((a, b) => made(a) - made(b));
  return all[0] ?? null;
}

/**
 * **いま名指しできるものの全部**（`view4` の `asks`）。画面は、帯・「いまやること」・島クエスト・選ぶ所の印を、
 * ここからだけ引く（候補を組み直さない）。候補は種類ごとに1度だけ数える。デイリーと違い、日をまたいで届く旅・仕上がる
 * 編集も入れる（物語の手順は、その日のうちに終えなくてよい。日の終わりで切ると、夜おそくに名指しが消える）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {number} now いま
 * @return {Asks4} 名指しできるもの
 */
export function asks4(s: Life4, world: World4, now: number): Asks4 {
  const all = Object.fromEntries(ASK_KINDS4.map((k) =>
    [k, asksOf4(k, s, world, now, now + FAR_MS)])) as
    Record<AskKind4, Ask4[]>;
  const can = Object.fromEntries(ASK_KINDS4.map((k) =>
    [k, [...new Set(all[k].map((a) => a.on))]])) as Asks4["can"];
  const ev: Asks4["ev"] = {};
  for (const name of [...introSteps().map((st) => st.ev), ...MORE_EV]) {
    const a = stepAsk(s, world, name, (k) => all[k]);
    if (a) ev[name] = a;
  }
  return {can, ev};
}

/* ------------------------------------------------------- 作る */

/** その日のデイリー（表1-8） */
export type Daily4 = NonNullable<Life4["daily"]>;

/**
 * 出せる種類を、日と人の乱数で混ぜて並べ、種類ごとに対象を1つ決める。
 * @param {object} o 書類・島・いま・乱数・出してよい種類
 * @return {Ask4[]} 依頼（先に出す順。1種類に1件）
 */
function lineUp(o: {
  s: Life4; world: World4; now: number; r: () => number;
  kinds: readonly AskKind4[];
}): Ask4[] {
  const {s, world, now, r} = o;
  const day = Date.parse(day4(now));
  const seen = new Map<string, number>();
  for (const x of s.daily?.recent ?? []) {
    const ago = (day - Date.parse(x.day)) / 86_400_000;
    seen.set(x.on, Math.min(ago, seen.get(x.on) ?? Infinity));
  }
  const ago = (a: Ask4) => seen.get(targetOf4(a)) ?? Infinity;
  /* 待つだけの時間が長い対象（帰りの遠い旅・列の長い編集）は、ほかに無いときだけ出す */
  const ready = editReady4(s, world, now, dayEnd4(now));
  const until = (a: Ask4) => a.type === "trip" ?
    tripReady4(s, a.on.slice(2), world.tripSlots ?? 1, now) :
    a.type === "edit" ? ready.get(a.on) ?? now : now;
  const long = (a: Ask4) => a.type === "dine" ?
    !dineSoon(s, world, a.on.slice(2), now) :
    LONG_WAIT_MS < until(a) - now;
  const rows = o.kinds.map((kind) => asksOf4(kind, s, world, now))
    .map((all) => all.some((a) => !long(a)) ? all.filter((a) => !long(a)) : all)
    .filter((all) => all.length > 0);
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  /* きのう（と、きょう）と同じ対象しか無い種類と、長く待つ対象しか無い種類は後ろ（件数は減らさない） */
  const stale = (all: Ask4[]) => all.every((a) => ago(a) <= 1 || long(a)) ?
    1 : 0;
  rows.sort((a, b) => stale(a) - stale(b));
  return rows.map((all) => {
    const oldest = Math.max(...all.map(ago));
    const fresh = all.filter((a) => ago(a) > REST_DAYS);
    const from = fresh.length ? fresh : all.filter((a) => ago(a) === oldest);
    return from[Math.floor(r() * from.length)];
  });
}

/**
 * 依頼を、書類の1件にする（量は K-07 の幅から。採集は、その食材が同時に出る場所の数まで）。食事の通りは `on` でなく
 * `street` に書く（前の画面と前の版の口が、`on` を料理の鍵として読まないように）。
 * @param {Ask4} a 依頼
 * @param {string} id 番号
 * @param {Function} r 乱数
 * @return {DailyTask4} 1件
 */
function taskOf(a: Ask4, id: string, r: () => number): DailyTask4 {
  const [lo, hi] = K["K-07"].types[a.type];
  const top = a.type === "gather" ?
    Math.min(hi, outOf4(kindOf4(a) as PointKind, a.on.slice(2))) : hi;
  const need = lo + Math.floor(r() * (Math.max(lo, top) - lo + 1));
  return {id, type: a.type, target: a.type === "gather" ? kindOf4(a) : null,
    ...(a.type === "dine" ? {street: a.on.slice(2)} : {on: targetOf4(a)}),
    need, n: 0, done: null, op: null};
}

/**
 * 出した対象を控えに足す（新しい順）。
 * @param {Daily4 | undefined} d 前のデイリー
 * @param {DailyTask4[]} tasks 出した依頼
 * @param {string} day 日
 * @return {Array<{on: string, day: string}>} 控え
 */
function noteRecent(
  d: Daily4 | undefined,
  tasks: readonly DailyTask4[],
  day: string,
): {on: string; day: string}[] {
  return [...tasks.flatMap((t) => {
    const a = askOf4(t);
    return a ? [{on: targetOf4(a), day}] : [];
  }), ...(d?.recent ?? [])]
    .slice(0, RECENT_MAX);
}

/**
 * **その日のデイリーを作る**（決定的。同じ日・同じ人・同じ状態なら同じ中身）。
 * @param {Life4} s 書類
 * @param {World4} world 島の様子
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {Daily4} デイリー
 */
export function makeDaily(
  s: Life4,
  world: World4,
  uid: string,
  now: number,
): Daily4 {
  const day = day4(now);
  const r = rng(seedOf(`${day}:${uid}`));
  const tasks = lineUp({s, world, now, r, kinds: ASK_KINDS4})
    .slice(0, K["K-05"]).map((a, i) => taskOf(a, `${day}-${i}`, r));
  return {day, at: now, tasks, recent: noteRecent(s.daily, tasks, day)};
}

/**
 * 今日のデイリーが無ければ作る（その日の最初の取引だけ。VM-11）。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {string} uid 本人
 * @param {number} now いま
 * @return {boolean} 作ったか
 */
export function ensureDaily(
  s: Life4,
  world: World4,
  uid: string,
  now: number,
): boolean {
  if (s.daily && s.daily.day === day4(now)) return false;
  s.daily = makeDaily(s, world, uid, now);
  return true;
}

/**
 * **達成できなくなった依頼を替える**（V-G02-9。読み出しのときだけ呼ぶ。操作の頭で替えると、押した操作と行き違う）。
 * 替えるのは、1つも進んでおらず、始めてもいない（`playing4`）依頼だけ。
 * 作ったばかりのあいだは替えない（`SWAP_REST_MS`）。まだ出していない種類か、同じ種類の別の対象の1件にする。候補が無ければ
 * そのまま残す。前の章の島を訪ねているあいだは替えない（帰れば終えられる。行き来で引き直せないように）。
 * @param {Life4} s 書類（書き換える）
 * @param {World4} world 島の様子
 * @param {string} uid 本人
 * @param {number} now いま
 */
export function swapDaily4(
  s: Life4,
  world: World4,
  uid: string,
  now: number,
): void {
  const d = s.daily;
  if (!d || d.day !== day4(now) || s.away) return;
  if (now - Math.max(d.at, d.swapped ?? 0) < SWAP_REST_MS) return;
  let next = d.tasks.length;
  for (const t of d.tasks) {
    next = Math.max(next, Number(t.id.slice(d.day.length + 1)) + 1 || 0);
  }
  d.tasks.forEach((t, i) => {
    const a = askOf4(t);
    if (!a || t.n > 0 || t.done !== null ||
      canDo4(a, s, world, now, dayEnd4(now), true)) return;
    const used = d.tasks.filter((x) => x !== d.tasks[i])
      .map((x) => askKindOf(x));
    const id = `${d.day}-${next}`;
    const r = rng(seedOf(`${id}:${uid}`));
    const [b] = lineUp({s, world, now, r,
      kinds: ASK_KINDS4.filter((k) => !used.includes(k))});
    if (!b) return;
    const row = taskOf(b, id, r);
    d.tasks[i] = row;
    d.recent = noteRecent(d, [row], d.day);
    d.swapped = now;
    next += 1;
  });
}

/**
 * 書類の1件の種類（種類だけの古い依頼も読む）。
 * @param {DailyTask4} t 1件
 * @return {string} 種類
 */
function askKindOf(t: Pick<DailyTask4, "type" | "target">): string {
  return t.type === "gather" ? t.target ?? "pick" : t.type;
}

/* ------------------------------------------------------- 数える */

/**
 * その行動が、その依頼の進みになるか（種類と対象の両方が合うとき。V-G02-4）。
 *
 * 対象の無い古い依頼と、対象を見せない前の画面（`byKind`）は、種類だけで数える。切り替えの日に、もう出ている依頼と、
 * 開いたままの画面で「料理を作る」としか見えない人の遊びを、無効にしないため。消す条件は V-F01-6 の表。
 * @param {DailyTask4} t 依頼
 * @param {Deed4} d 数える行動
 * @param {boolean} byKind 前の画面からの操作か（種類だけで数える）
 * @return {boolean} 進むなら true
 */
export function hitTask4(
  t: Pick<DailyTask4, "type" | "target" | "on" | "street">,
  d: Deed4,
  byKind = false,
): boolean {
  if (t.type !== DEED4[d.kind].daily) return false;
  const a = byKind ? null : askOf4(t);
  if (a?.type === "dine") {
    return a.on === ANY_STREET ||
      (d.on !== null && a.on === streetKey4(d.on));
  }
  if (a) return a.on === d.on && (a.care ?? null) === (d.care ?? null);
  return (t.target ?? null) === (d.spot ?? null);
}

/**
 * 数える行動を1つ、今日のデイリーの進みに数える（条件に合う、まだ終えていない依頼の並びの上の
 * 1件だけ）。その行動で終えた依頼を返す（報酬は呼ぶ側が同じ取引で付ける）。
 * @param {Life4} s 書類（書き換える）
 * @param {Deed4} d 数える行動
 * @param {string} op 操作の番号（終えた依頼に控える）
 * @param {number} now いま
 * @param {boolean} byKind 前の画面からの操作か（`hitTask4`）
 * @return {DailyTask4 | null} 終えた依頼
 */
export function dailyHit(
  s: Life4,
  d: Deed4,
  op: string,
  now: number,
  byKind = false,
): DailyTask4 | null {
  if (!s.daily || s.daily.day !== day4(now)) return null;
  const t = s.daily.tasks.find((x) => x.done === null &&
    hitTask4(x, d, byKind));
  if (!t) return null;
  t.n = Math.min(t.need, t.n + 1);
  if (t.n < t.need) return null;
  t.done = now;
  t.op = op;
  return t;
}

/**
 * **いま望む名所**（まだ終えていない撮影の依頼。V-G02-9）。撮影の側はこの値だけを受け取り、デイリーを知らない。
 * 食事の側は、依頼のことを何も受け取らない
 * （店を差し替えない。V-C04-3）。
 * @param {Life4} s 書類
 * @param {number} now いま
 * @return {string | null} `l:<名所>`
 */
export function wishOf4(s: Life4, now: number): string | null {
  if (!s.daily || s.daily.day !== day4(now)) return null;
  const t = s.daily.tasks.find((x) => x.type === "photo" && x.done === null);
  return t ? askOf4(t)?.on ?? null : null;
}
