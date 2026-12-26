/**
 * **物語の手順に、対象の名前を入れる。**（物語の仕様 VS-12-1・決定の記録 0126）
 *
 * 帯は「料理を作る」ではなく「暗殺者のパスタを作る」と言う。どれを名指しするかは口が決める（`view.asks.ev`。デイリーと同じ
 * 候補から選ぶので、名指しどおりに遊べば必ず進む）。画面は候補を組み直さない。採集だけは、印が指すポイントの食材を言う
 * （帯と印が同じ1つを指す。VU-43）。
 *
 * 名前は手順の `say`（文）と `on`（対象の鍵）に入れ、帯・一覧・「いまやること」は `aim.ts` の `actOf` から同じ字を読む。
 * 島の画面が、`now.ts` の `withLack` のあとに1回だけ通す。
 */

import type { Ask4, View4 } from "../api4";
import { askText4 } from "../name4";
import { BARE4, type Do4 } from "../say4";
import { pointFor, type StepNow, type StoryNow } from "./aim";
import { stepOf } from "./items";
import { cookOf4 } from "../world/cook/useStoves4";
import { needFoods, shoots, shortNow } from "./now";

/** 手順の行動 → 口の名指しの鍵（同じ名前でないものだけ） */
const EV_OF: Readonly<Record<string, string>> = { "lack:sell": "sellShop", "play:photo": "photo", "play:dispatch": "dispatch2" };

/**
 * 採集の手順の名指し（印の付いたポイントの食材を、その食材の動きで言う。揺するか掘るかは食材で違う）。
 * @param p 印の付いたポイント
 * @return 文と、対象の鍵（食材の分からないポイントは null）
 */
export function sayPoint4(p: { food?: string; verb?: string } | null | undefined): { say: string; on: string } | null {
  const verb = p?.verb as Ask4["verb"];
  if (!p?.food || !verb) return null;
  const on = `m:${p.food}`;
  const say = askText4({ type: "gather", on, verb }, { short: true, as: verb });
  return say ? { say, on } : null;
}

/** 手順1つの名指し（文と、対象の鍵） */
function sayOf(st: StepNow, story: StoryNow, view: View4): { say: string; on?: string } | null {
  const s = stepOf(st.step);
  if (s?.kind !== "guide" || typeof s.act === "string") return null;
  const ev = st.step.startsWith("k77:") ? st.step.slice("k77:".length) : st.step;
  /* 選んだ趣味・残りの趣味の手順は、食べるか撮るかが人で違う */
  const fork = ev === "media1" || ev === "media2" || ev === "lack:dine";
  const as: Do4 = fork ? (shoots(st, story.done) ? "photo" : "dine") : s.act.do;
  let ask: Ask4 | null = null;
  if (as === "pick" || as === "shake") {
    /* 立っている所が分かれば、`lead4.ts` が、印と同じいちばん近いポイントの食材で言い直す */
    const said = sayPoint4(pointFor(st, { points: view.gather?.points ?? [] }, needFoods(shortNow(view, cookOf4(view)))));
    if (said) return said;
  } else if (as === "dish") {
    /* コンロの上の、できあがった料理 */
    const done = (cookOf4(view)?.row ?? []).find((r) => r.play && !r.play.failed && (r.play.done || !r.play.next));
    ask = done?.play ? { type: "cook", on: `d:${done.play.recipe}` } : null;
  } else {
    const evs = view.asks?.ev ?? {};
    /* 台本が料理を名指す手順（第3話の、教わったばかりのパスタ）は、その料理を言う。口の名指しは作った回数の少ない順なので、題が
       「暗殺者のパスタ」の話で帯だけ「レーズンくるみパンを作る」と言い、選び口（`now.ts` の `stepDish`）はパスタで開いた（記録 #450） */
    const own = as === "cook" && s.dish && cookOf4(view)?.recipes?.some((r) => r.id === s.dish) ? s.dish : null;
    /* 料理の回数の手順は、本番の回数が変わっても鍵が合うように、頭で引く */
    const key = fork ? as : ev.startsWith("n:cook:") ? Object.keys(evs).find((k) => k.startsWith("n:cook:")) : (EV_OF[ev] ?? ev);
    ask = own ? { type: "cook", on: `d:${own}` } : ((key ? evs[key] : null) ?? null);
  }
  const text = ask ? askText4(ask, { short: true, as: as === "pet" ? undefined : as }) : null;
  return text && ask ? { say: text, on: ask.on } : { say: BARE4[as] };
}

/**
 * 物語の欄の手順の全部（帯の手順・始まっている章の手順・先にすること）に、対象の名前を入れる。
 * @param story 物語の欄（`withFollow` と `withLack` を当てたあと）
 * @param view くらし
 * @return 名前の入った物語の欄（入れるものが無ければそのまま）
 */
export function withNames<S extends StoryNow>(story: S | null, view: View4 | null | undefined): S | null {
  if (!story || !view) return story;
  let any = false;
  /* 同じ手順は、帯・一覧で同じ1つのまま */
  const seen = new Map<StepNow, StepNow>();
  const put = <T extends StepNow | null>(st: T): T => {
    if (!st) return st;
    const had = seen.get(st);
    if (had) return had as T;
    const n = sayOf(st, story, view);
    const out = n ? { ...st, ...n } : st;
    any ||= !!n;
    seen.set(st, out);
    return out as T;
  };
  const step = put(story.step);
  const open = story.open.map(put);
  const lack = story.lack ? { ...story.lack, st: put(story.lack.st) } : story.lack;
  return any ? { ...story, step, open, lack } : story;
}
