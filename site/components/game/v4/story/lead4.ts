/**
 * **「いまの1つ」。**（帯の題と補足・目的地の印・メニューの印・決めるボタンの優先・島民レベルの「いまやること」が、同じ1つの答えを読む）
 *
 * 前は5か所が、物語の手順からそれぞれ行き先を作っていた（物語の層・メニューの印の表・島の画面の「いまやること」ほか）。
 * 食べる・図鑑・着せ替え・思い出の手順で「いまやること」がデイリー依頼を開き、名所の完成を待つあいだは展望の塔へ歩かせた
 * （2026-12-23 の総点検）。**画面は、手順の字から行き先を引かない。ここの答えを読む**（突き合わせは
 * `site/selftest/gamev4_lead_selftest.mjs`。手順の種類を足すと、下の `atOf` に書くまで型検査で落ちる）
 */

import type { View4 } from "../api4";
import { PLACES4, placeOf, type PlaceId4 } from "../district";
import type { XY } from "../../islands/types";
import { foodName4 } from "../screens/place/look4";
import { PLACE_BOARD4 } from "../signs4";
import type { Board4 } from "../slot4";
import { actOf, bandOf, bandStep, levelWait, stepKey, type Aim, type AimHere, type Here, type StepNow, type StoryNow } from "./aim";
import { withFollow } from "./follow";
import { hintOf } from "./hint";
import { stepOf } from "./items";
import { firstAsk, leadAimOf, leadKeyOf, leadsOf, subBandOf, todayOf, type Leads4 } from "./lead";
import { sayPoint4 } from "./named";
import { boardStepOf, needFoods, tripBack, withLack, type MenuAim } from "./now";
import { waitLeft } from "./left";
import { waitHint, type Who } from "./script";
import { DAILY_DONE_HINT, OVER_BAND, dailyDone, storyOver } from "./today";

/** どこで */
export type LeadAt4 =
  /** 話す人の前 */
  | { kind: "npc"; who: Who; at: XY }
  /** 採集のポイント（`gather` は拾う・揺するの別。鍵は口の `gather.points` と同じ） */
  | { kind: "gather"; gather: string; spot: number; at: XY }
  /** 施設 */
  | { kind: "place"; place: PlaceId4 }
  /** 布をかぶった名所の前（`plot` は予定地の id） */
  | { kind: "plot"; plot: string; at: XY }
  /** 名前の無い所（休む場所・料理通りの奥の店先） */
  | { kind: "point"; at: XY }
  /** 画面（メニューから開く。`tile` はメニューの中で印を付ける項目、`page` は島民レベルの開く頁） */
  | { kind: "board"; board: Board4; tile: MenuAim; page?: number }
  /** いまいる所で始める（思い出・受け取る。帯を押すと始まる） */
  | { kind: "here" }
  /** 待つ（いつまでか。分からなければ null） */
  | { kind: "wait"; until: number | null }
  /** 行き先が無い（帯は `sub` で理由を言う） */
  | { kind: "none" };

/** いまの1つ */
export type Lead4 = {
  /** 何をするか（帯の題と、その下の1行。題が空なら帯を出さない） */
  title: string;
  sub: string | null;
  /** 帯の右の数（「12/40」） */
  n: string | null;
  at: LeadAt4;
  /** 島に行き先を持たない板でする手順の、決めるボタンの字（無ければ出さない） */
  act: string | null;
  /** 物語の手順から来たものなら、いま進める手順（名所・旅・ペットの続きを指しているあいだは、その続きの手順） */
  step: StepNow | null;
  /** 帯の形: 採れるポイントが戻るのを待っている・採集の案内（1行に収める） */
  wait?: boolean;
  one?: boolean;
  /**
   * 島民レベルの画面の「いまやること」（VU-26。すること・対象の鍵・どこで）。帯が待つことを言っているあいだ（島民レベル・名所の
   * 完成）は、まだのデイリー依頼の1件。それも終えていれば、今日できること1つ。ほかは帯と同じ
   */
  todo: { text: string | null; key: string | null; at: LeadAt4 };
};

/**
 * 手順の補足（`hint.ts` の `hintOf`）に要るものを、くらしの欄から集める。
 * @param view くらし
 * @param now いま
 * @return 食材と街の名前・終えた章・待っている荷物の届く時刻
 */
export const hintOpt4 = (view: View4 | null | undefined, now: number): Parameters<typeof hintOf>[1] => ({
  name: (f) => foodName4(f, view?.travel?.names?.foods),
  now,
  done: view?.story?.done,
  city: (id) => view?.travel?.cities.find((c) => c.id === id)?.name ?? null,
  back: tripBack(view?.travel ?? null, now),
});

/** 物語が無いとき（帯は出さない。「いまやること」はデイリー依頼） */
const NO_LEAD4: Omit<Lead4, "todo"> = { title: "", sub: null, n: null, at: { kind: "board", board: "daily", tile: "daily" }, act: null, step: null };

/** 画面でする手順が開く画面（図鑑はクッキングの画面の札。VU-22。アプリの棚は売店の中） */
const SCREEN_AT4: Readonly<Record<string, LeadAt4>> = {
  "k77:eat": { kind: "board", board: "bag", tile: "bag" },
  choose: { kind: "board", board: "level", tile: "level" },
  "open:book": { kind: "board", board: "hobby:cook:book", tile: "cook" },
  "open:level": { kind: "board", board: "level", tile: "level" },
  "open:daily": { kind: "board", board: "daily", tile: "daily" },
  "open:buffs": { kind: "place", place: "store" },
  "wear:dish": { kind: "board", board: "wear", tile: "wear" },
  "wear:pet": { kind: "board", board: "wear", tile: "wear" },
};

/** 画面でする手順の行き先（表に無い手順は null） */
const screenAt = (step: string): LeadAt4 | null => (Object.hasOwn(SCREEN_AT4, step) ? SCREEN_AT4[step] : null);

/**
 * 画面を開く手順が開く画面（施設の中のものは、その施設の画面）。
 * @param step 手順の id
 * @return 画面（開く手順でなければ null）
 */
export function boardOfStep4(step: string): Board4 | null {
  const at = screenAt(step);
  return at?.kind === "board" ? at.board : at?.kind === "place" ? PLACE_BOARD4[at.place] : null;
}

/** 帯に進める手順が無いあいだにすること: まだのデイリー依頼の1件か、それも終えた・読み終えた人の、今日できること1つ */
function idle4(view: View4, now: number, over: boolean): Lead4["todo"] {
  if (!over && !dailyDone(view)) {
    const ask = firstAsk(view);
    return { text: ask?.what ?? null, key: ask?.key ?? null, at: NO_LEAD4.at };
  }
  const t = todayOf(view, now);
  return { text: t.act, key: t.key, at: "route" in t.go ? { kind: "place", place: t.go.route } : { kind: "board", board: t.go.board, tile: t.go.board === "hobby:cook:book" ? "cook" : t.go.board } };
}

/** 行き先を「どこで」にする */
function atOfAim(a: Aim): LeadAt4 {
  if (a.gather) return { kind: "gather", gather: a.gather.kind, spot: a.gather.spot, at: a.at };
  return typeof a.route === "string" && Object.hasOwn(PLACES4, a.route) ? { kind: "place", place: a.route as PlaceId4 } : { kind: "point", at: a.at };
}

/**
 * 手順1つの「どこで」。手順の種類を足したら、ここに書くまで型検査で落ちる。
 * @param st 手順
 * @param aim 島の上の行き先（無ければ null）
 * @param now いま
 * @return どこで
 */
function atOf(st: StepNow, aim: Aim | null, now: number): LeadAt4 {
  const s = stepOf(st.step);
  if (!s) return { kind: "none" };
  switch (s.kind) {
    case "talk":
    case "quiz":
      return aim ? { kind: "npc", who: s.who, at: aim.at } : { kind: "none" };
    case "go":
    case "guide":
      return screenAt(st.step) ?? (aim ? atOfAim(aim) : { kind: "none" });
    /* 台所で押すものは台所へ。どこでも押せるものは、いまいる所で */
    case "tap":
      return aim ? atOfAim(aim) : { kind: "here" };
    case "memory":
    case "reward":
      return { kind: "here" };
    /* 要る品の数を言っているあいだは、帯の補足が手に入れ方を言う（どれを先に採るかは決めない） */
    case "own":
      return st.needs?.length ? { kind: "none" } : { kind: "here" };
    case "wait":
      return waitLeft(st.until, now) ? { kind: "wait", until: st.until } : { kind: "here" };
    case "open":
    case "wear":
      return screenAt(st.step) ?? { kind: "none" };
    default:
      return s satisfies never;
  }
}

/** 帯の手順の代わりに指している、物語の続きの手順（布を外した名所・買った行き先・迎えた子の物語。無ければ null） */
const nextOf = (l: Leads4): StepNow | null => (l.veil?.kind === "step" ? l.veil.st : l.trip?.kind === "step" ? l.trip.st : l.pet);

/** 選ぶ段（候補の2つが並び、まだどちらも開いていない段）のレベル。いまの段を通り過ぎてから選ぶ人にも、選べる頁を開く */
function pickLevel(v: View4): number | undefined {
  const open = new Set(v.hobbies.filter((h) => h.open).map((h) => h.id));
  return v.levels?.find((r) => r.level <= v.resident.level && r.hobbies.length === 2 && r.hobbies.every((h) => !open.has(h)))?.level;
}

/**
 * **「いまの1つ」を作る。**（帯の答えが正。画面はどれもこれを読む）
 * 1. 始められる手順がある: その手順。ただし先にすること（材料を採る・おなかをすかせる・名所の布・旅の行き先・迎えた子）があればそれ
 * 2. 読み終えた・つぎの話を待っていて今日の依頼も終えた: 今日できること1つ（`today.ts` の `todayNext`）
 * 3. つぎの話・つぎの趣味が島民レベルを待っている: デイリー依頼（VU-43）
 * 「いまやること」（`todo`）は、名所の完成を待つあいだだけ帯と違い、いまできるほうを指す
 * @param view くらし（追う物語と、先にすることを足したもの）
 * @param here いまのようす
 * @param now 島の時計の、いま
 * @return いまの1つ
 */
export function leadOf4(view: View4 | null | undefined, here: Pick<AimHere, "district" | "points"> & { pos: Here["pos"] }, now: number): Lead4 {
  const story: StoryNow | null = view?.story ?? null;
  /* くらしが読めない（ログインしていない・まだ届かない）: 行き先は無い。メニューに目的地の印を付けない（ログインの「ここ」と競った） */
  if (!view) return { ...NO_LEAD4, at: { kind: "none" }, todo: { text: null, key: null, at: NO_LEAD4.at } };
  if (!story) return { ...NO_LEAD4, todo: idle4(view, now, false) };
  const own = bandStep(story);
  if (!own) {
    const over = storyOver(story);
    const title = over ? OVER_BAND : (bandOf(story)?.text ?? "");
    const todo = idle4(view, now, over);
    if (!over && !dailyDone(view)) return { ...NO_LEAD4, title, sub: levelWait(story) ? waitHint(story.left, todo.text ?? undefined) : null, todo };
    return { ...NO_LEAD4, title, sub: over ? todo.text : DAILY_DONE_HINT, at: todo.at, todo };
  }
  const opt = hintOpt4(view, now);
  const l = leadsOf(view, story, here.pos ? { x: here.pos[0], y: here.pos[1] } : null);
  const sub = subBandOf(view, story, l, opt);
  const step = nextOf(l) ?? own;
  const aim = leadAimOf(story, l, { ...here, need: needFoods(l.short) });
  const board = l.full ? null : boardStepOf(story);
  const base = bandOf(story);
  let at: LeadAt4;
  if (l.full) at = aim ? atOfAim(aim) : { kind: "none" };
  else if (board) at = atOf(own, null, now);
  else if (l.lead) at = aim ? atOfAim(aim) : { kind: "wait", until: null };
  else if (l.lmWait) at = { kind: "wait", until: null };
  else if (l.veil?.kind === "veil") at = { kind: "plot", plot: l.veil.id, at: l.veil.at };
  else if (l.trip?.kind === "shop") at = { kind: "place", place: "recipe" };
  else at = atOf(step, aim, now);
  if (own.step === "choose" && at.kind === "board") at = { ...at, page: pickLevel(view) };
  /* 採集の手順は、印の付いたポイントの食材で言う（立っている所が変わると、印といっしょに替わる） */
  const spot = step === own && !l.lead && !l.full && at.kind === "gather" ? at : null;
  const said = spot && sayPoint4(here.points.find((p) => p.kind === spot.gather && p.spot === spot.spot));
  const title = (said ? actOf({ ...own, ...said }) : (sub?.text ?? base?.text)) ?? "";
  const todo: Lead4["todo"] = l.lmWait && at.kind === "wait" ? idle4(view, now, false) : { text: title || null, key: said ? said.on : leadKeyOf(story, l), at };
  return { title, sub: sub ? sub.hint : hintOf(own, opt), n: sub ? (sub.n ?? null) : (base?.n ?? null), at, act: board?.act ?? null, step, wait: sub?.wait, one: sub?.one, todo };
}

/**
 * その物語を追っていたら、いまの1つはどれか（一覧で選んだ物語を、その場で始められるかを見る）。
 * @param view くらし
 * @param chapter 追う物語
 * @param here いまのようす
 * @param now いま
 * @return いまの1つ
 */
export function leadIf4(view: View4, chapter: string, here: Parameters<typeof leadOf4>[1], now: number): Lead4 {
  const story = withFollow(view.story ? { ...view.story, lack: undefined } : null, chapter);
  return leadOf4({ ...view, story: withLack(story, view, now) ?? undefined }, here, now);
}

/**
 * いまの1つの、島の上の行き先（島に行き先が無ければ null）。
 * @param at どこで
 * @return 行き方に渡すものと、着いたかを見る点
 */
export function leadWay4(at: LeadAt4): Aim | null {
  switch (at.kind) {
    case "npc":
    case "plot":
    case "point":
      return { route: at.at, at: at.at };
    case "gather":
      return { route: at.at, at: at.at, gather: { kind: at.gather, spot: at.spot } };
    case "place": {
      const p = placeOf(at.place);
      return p ? { route: at.place, at: p.at } : null;
    }
    case "board":
    case "here":
    case "wait":
    case "none":
      return null;
    default:
      return at satisfies never;
  }
}

/** いまの1つの、メニューの中で印を付ける項目（画面でするのでなければ null）。HUD のメニューのボタンの印も、これが在るときに付ける */
export const tileOf4 = (at: LeadAt4): MenuAim | null => (at.kind === "board" ? at.tile : null);

/**
 * **いまの1つを押したら、どうするか**（島民レベルの「いまやること」と、進める手順が無いときの帯）。
 * @param at どこで
 * @return 開く画面か、道を引く行き先。どちらも無ければ（その場で始める・待つ）、島へ戻って帯から
 */
export function goOf4(at: LeadAt4): { board: Board4 } | { route: Aim["route"] } | null {
  if (at.kind === "board") return { board: at.board };
  const to = leadWay4(at);
  return to && { route: to.route };
}

/**
 * **大きいボタンで物語の続きを頼まれたら、どうするか**（布を外した名所の「お話の続きを見る」）。押したら、必ず画面が動く。
 * 前は、つぎの手順が離れた所（広場の案内鳥）にあると足あとを引き直すだけで、押しても何も起きないように見えた（2026-12-24）。
 * @param at どこで
 * @return その場で始める・そこまで歩く・画面を開く・言う（待つ・先にすることがある。帯の題を1行で）
 */
export function pressOf4(at: LeadAt4): "begin" | "walk" | { board: Board4 } | "say" {
  if (at.kind === "here") return "begin";
  if (at.kind === "board") return { board: at.board };
  return leadWay4(at) ? "walk" : "say";
}

/** 同じ手順か（決めるボタン・帯の開きを、手順が替わったときだけ作り直す） */
export const leadKey4 = (l: Lead4): string => `${l.step ? stepKey(l.step) : ""}|${l.title}`;
