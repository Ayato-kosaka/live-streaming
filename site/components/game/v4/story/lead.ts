/**
 * **帯の手順の代わりに、先に指す1つ**（採集・満腹・名所の待ち・布・旅・迎えた子）と、その帯の字。島の帯（`Layer4.tsx`）・
 * 「いまやること」（`Level4.tsx`・`Isle4.tsx`）が、ここの同じ答えを読む。前は帯の側だけが字を組み、島民レベルの画面の
 * 「いまやること」は、何をするのかを1字も言わずに歩き出していた（VU-26・VU-43）。
 *
 * どう決めるかは `now.ts` の関数、名前は `named.ts`。ここは、くらしの欄から順に当てるだけ。
 */

import type { View4 } from "../api4";
import { askText4, nameOfKey4 } from "../name4";
import { shortName4 } from "../say4";
import { petHouseOf, towerOf } from "../screens/place/fields4";
import { cookOf4 } from "../screens/place/useStoves4";
import { dailyLook4 } from "../screens/table4";
import { actOf, aimOf, bandOf, bandStep, type Aim, type Here, type StepNow, type StoryNow } from "./aim";
import { hintOf } from "./hint";
import {
  boardStepOf, eatFull, FULL_HINT, gatherLead, LANDMARK_WAIT, landmarkBand, landmarkWait, leadBand, leadHint, menuAim, nearestPoint, needFoods, petLead, pointDist, reachable, shortNow,
  TRIP_HINT, tripAim, tripBand, tripLead, VEIL_HINT, veilAim, veilBand, veilLead,
} from "./now";
import { dailyDone, storyOver, todayNext, type Today4 } from "./today";

/** 名所の名前（1行で言う形） */
const siteName = (id: string): string => shortName4(nameOfKey4(`l:${id}`, "名所"));

/**
 * 帯の手順の代わりに指すもの（どれも無ければ、帯の手順のまま）。
 * @param view くらし
 * @param story 物語の欄（名前と、物が無いときの先にすることを足したもの）
 * @param pos 主人公のいる所
 * @return 足りない食材・採る所・満腹か・布・名所の待ち・旅・迎えた子
 */
export function leadsOf(view: View4 | null | undefined, story: StoryNow | null, pos: { x: number; y: number } | null) {
  /*
   * いまの手順の料理の材料が足りない（第3話のパスタ・第4話の料理の課題（回数は K-77））: 足りない食材の採集の場所を指す
   * （物語の手順で売店の品を買わせない）。ポイントは、いま採れるもの（元気が足りないあいだは揺する・掘るを数えない）のうち、
   * いま立っている所にいちばん近いもの（宿から測ると、行ったり来たりになる）
   */
  const reach = reachable(view?.gather);
  const short = view ? shortNow(view, cookOf4(view)) : null;
  const lead0 = gatherLead(short, reach, pos ? (p) => pointDist(p, pos.x, pos.y) : undefined);
  const lead = lead0 && pos && lead0.points.length > 1 ? { ...lead0, points: [nearestPoint(lead0.points, pos.x, pos.y)] } : lead0;
  /* 食べる手順で元気が満タン（食べる操作は断られる。V-D03-6）: 元気を使う採集（揺する・掘る）を指す */
  const full = eatFull(story, view?.stamina);
  /* 撮る手順で、撮れる名所が0（本人がまだ布を外して物語を終えていない）: 布をかぶった名所か、布を外した名所の物語の続きを指す */
  const veil = veilLead(story, view ? towerOf(view) : null);
  /* 名所が1つも建っていない島で撮る手順を待つあいだ（VS-14）。帯は待つことを言い、展望台を指さない */
  const lmWait = landmarkWait(story, view ? towerOf(view) : null);
  /* 2つ目の街へ旅に出る手順で、行ける街が1つ（ほかの街はレシピ屋で買って物語を終えると行ける）: レシピ屋か、買った行き先の物語の続き */
  const trip = tripLead(story, view?.travel ?? null);
  /* なでる手順で、迎えた子がまだ家に来ていない: その子の物語の続き */
  const pet = petLead(story, view ? petHouseOf(view) : null);
  return { reach, short, lead, full, veil, lmWait, trip, pet };
}
export type Leads4 = ReturnType<typeof leadsOf>;

/** 代わりに出す帯（字・補足・進み・待つ形か） */
export type SubBand = { text: string; hint: string | null; n?: string | null; wait?: boolean; one?: boolean };

/**
 * 帯の手順の代わりに出す字と補足。補足にも、どこで・何を・いくつを出す（#1934。§36.19）。物語の続きの手順を指すときは、その手順の補足。
 * @param view くらし
 * @param story 物語の欄
 * @param l `leadsOf` の答え
 * @param opt 補足に要るもの（食材の名前・いま・終えた章）
 * @return 帯（帯の手順のままなら null）
 */
export function subBandOf(view: View4 | null | undefined, story: StoryNow | null, l: Leads4, opt: Parameters<typeof hintOf>[1]): SubBand | null {
  if (!story) return null;
  if (l.lead) return { text: leadBand(l.lead, opt.name), hint: leadHint(l.lead, l.short, opt.name), n: bandOf(story)?.n ?? null, wait: !l.lead.verb, one: true };
  if (l.full) {
    const p = (view?.gather?.points ?? []).find((x) => x.kind === "shake");
    return { text: p?.food ? `${opt.name(p.food)}を${p.verb === "dig" ? "掘って" : "揺すって"}、おなかをすかせる` : "おなかがすくまで、島を歩く", hint: FULL_HINT };
  }
  /* 待つのは、建設中のうち、いちばん早く建つ名所（進みの割合が大きいもの） */
  if (l.lmWait) return { text: landmarkBand([...(view?.coop?.plots ?? [])].sort((a, b) => b.have / b.need - a.have / a.need).map((p) => siteName(p.id))[0] ?? null), hint: LANDMARK_WAIT };
  if (l.veil) return { text: veilBand(l.veil, siteName), hint: l.veil.kind === "step" ? hintOf(l.veil.st, opt) : VEIL_HINT };
  if (l.trip) return { text: tripBand(l.trip), hint: l.trip.kind === "step" ? hintOf(l.trip.st, opt) : TRIP_HINT };
  if (l.pet) return { text: actOf(l.pet) ?? "", hint: hintOf(l.pet, opt) };
  /* 物が無くて先にすることを指しているあいだは、足りないものを先に言う（VU-67） */
  if (story.lack) return { text: actOf(story.lack.st) ?? "", hint: [story.lack.why, hintOf(story.lack.st, opt)].filter(Boolean).join("。") };
  return null;
}

/**
 * いま帯が指している対象の鍵（「いまやること」に絵を添える。人と話す・場所へ行く手順は、対象が無いので null）。
 * @param story 物語の欄
 * @param l `leadsOf` の答え
 * @return 鍵
 */
export function leadKeyOf(story: StoryNow | null, l: Leads4): string | null {
  const step = (st: StepNow | null | undefined) => st?.on ?? null;
  if (!story) return null;
  if (l.lead) return `m:${l.lead.food}`;
  if (l.full || l.lmWait) return null;
  if (l.veil) return l.veil.kind === "veil" ? `l:${l.veil.id}` : step(l.veil.st);
  if (l.trip) return l.trip.kind === "step" ? step(l.trip.st) : null;
  return step(l.pet ?? story.lack?.st ?? bandStep(story));
}

/**
 * **帯・印・「いまやること」の行き先**（同じ1つを指す。VU-43）。
 * - 板でする手順（食べる）は島に行き先を持たない（`now.ts` の `BOARD_STEP`。台所へ印を引くと、台所の画面に食べるが無く止まった）
 * - 手順の料理の材料が足りないあいだは、足りない食材の採集ポイントへ引く（また実るのを待つあいだは引かない）
 * - 食べる手順で満タンのあいだは、揺する・掘るのポイントへ引く
 * @param story 物語の欄
 * @param l `leadsOf` の答え
 * @param here いまのようす
 * @return 行き先（無ければ null）
 */
export function leadAimOf(story: StoryNow | null, l: Leads4, here: Pick<Here, "district" | "points" | "need">): Aim | null {
  if (!story) return null;
  const gatherTo = (kind: string, points: Here["points"]): Aim | null =>
    aimOf({ ...(bandStep(story) ?? { chapter: "", until: null }), step: `k77:${kind}` }, { ...here, points }, story.done);
  if (l.full) return gatherTo("shake", here.points.filter((p) => p.kind === "shake"));
  if (boardStepOf(story)) return null;
  if (l.lead) return l.lead.points.length ? gatherTo(l.lead.points[0].kind, l.lead.points) : null;
  if (l.lmWait) return null;
  if (l.veil) return veilAim(l.veil, here, story.done);
  if (l.trip) return tripAim(l.trip, here, story.done);
  return aimOf(l.pet ?? bandStep(story), here, story.done);
}

/** まだ終えていないデイリー依頼の最初の1件（文と対象の鍵。無ければ null） */
export function firstAsk(view: View4 | null | undefined): { what: string; key: string | null } | null {
  const t = (view?.daily?.tasks ?? []).find((x) => !x.done);
  return t ? dailyLook4(t) : null;
}

/**
 * **進める物語が無いとき、今日できること1つ**（どれにするかは `today.ts` の `todayNext`）を、対象の名前で言う。帯の補足と「いまやること」が
 * 同じ1つを読む。名前が引けないもの（できた動画・買えるレシピ・図鑑）は `today.ts` の字のまま
 * @param view くらし
 * @param now いま
 * @return 1つと、対象の鍵
 */
export function todayOf(view: View4 | null | undefined, now: number): Today4 & { key: string | null } {
  const t = todayNext(view, now);
  const named = (on: string | undefined, type: string, as: "home" | "dish") => {
    const text = on ? askText4({ type, on }, { short: true, as }) : null;
    return text ? { ...t, act: text, key: on! } : { ...t, key: null };
  };
  if ("board" in t.go) {
    const ask = t.go.board === "daily" ? firstAsk(view) : null;
    return ask ? { ...t, act: ask.what, key: ask.key } : { ...t, key: null };
  }
  if (t.go.route === "busstop") return named(view?.travel?.trips.filter((x) => x.city && (x.ready || x.endsAt <= now)).map((x) => `t:${x.city}`)[0], "trip", "home");
  if (t.go.route === "kitchen") return named(((view && cookOf4(view))?.row ?? []).filter((r) => r.play && !r.play.failed && (r.play.done || !r.play.next)).map((r) => `d:${r.play!.recipe}`)[0], "cook", "dish");
  return { ...t, key: null };
}

/** 「いまやること」（字・対象の鍵・行き先・開く板。行き先も板も無ければ、島に戻って帯から始める） */
export type Now4 = { text: string | null; key: string | null; aim: { route: Aim["route"] } | null; board: "bag" | "wear" | Extract<Today4["go"], { board: string }>["board"] | null };

/**
 * **島民レベルの画面の「いまやること」。** 島の帯と同じ1つ。物語が待っているあいだ（島民レベル・名所の完成）は、終えていない
 * デイリー依頼の最初の1件（VU-26・VU-43）。依頼も終えた・物語を読み終えたなら、今日できること1つ（`todayOf`）。
 * @param view くらし（物語に名前を入れたあと）
 * @param at 主人公のいる所と地区
 * @param opt 補足に要るもの（`hintOf` に渡す）
 * @return すること
 */
export function nowOf(view: View4, at: { pos: { x: number; y: number } | null; district: Here["district"] }, opt: Parameters<typeof hintOf>[1]): Now4 {
  const story = view.story ?? null;
  const l = leadsOf(view, story, at.pos);
  if (story && bandStep(story) && !l.lmWait) {
    const text = subBandOf(view, story, l, opt)?.text ?? bandOf(story)?.text ?? null;
    const aim = leadAimOf(story, l, { district: at.district, points: view.gather?.points ?? [], need: needFoods(l.short) });
    const m = aim ? null : menuAim(story, l.full);
    return { text, key: leadKeyOf(story, l), aim, board: m === "bag" || m === "wear" || m === "daily" ? m : null };
  }
  if (storyOver(story) || dailyDone(view)) {
    const t = todayOf(view, opt.now);
    return { text: t.act, key: t.key, ...("route" in t.go ? { aim: { route: t.go.route }, board: null } : { aim: null, board: t.go.board }) };
  }
  const look = firstAsk(view);
  return { text: look?.what ?? null, key: look?.key ?? null, aim: null, board: "daily" };
}
