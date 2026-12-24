/**
 * **用事: 物語の外から頼まれた1つを、終わるまで案内する。**（VU-43-2・記録 #437）
 *
 * 「行き方」を押した人に、着くまで・数がそろうまで、同じ1つを指し続ける。前は、押した先へ道を1本引くだけだった:
 *
 * - 「トマトを3こ拾う」の道は1こ拾うと消え、残りの2こは、またデイリー依頼の画面を開いて押し直していた
 * - 歩いているあいだも、左上の帯は物語の手順のままで、どちらをしているのか分からなかった
 * - 着いた施設の前に物語の相手がいると、決めるボタンが「話す」になり、頼まれた施設に入れなかった
 *
 * ここは、用事から「いま指す所」と「帯に出す字」を引く純粋な式だけ。道を引くのは `Isle4.tsx`、帯を描くのは `story/Layer4.tsx`。
 * 用事のあいだ、物語の層は道に手を出さない（`host4.ts` の `yields4`）。終わると、帯も道も物語に戻る。
 */

import type { View4 } from "./api4";
import { eatOf4, placeOf } from "./district";
import { veiledOf4 } from "./built4";
import { now4 } from "./clock4";
import { askGoal4, askWait4, lackLine4, type Goal4 } from "./goal4";
import { nameOfKey4 } from "./name4";
import { SAY4, shortName4 } from "./say4";
import { foodName4 } from "./screens/place/look4";
import { cookOf4 } from "./screens/place/useStoves4";
import { dailyLook4 } from "./screens/table4";
import { leadBand, leadHint } from "./story/now";

/** 用事1つ */
export type Errand4 = {
  /** 行き先 */
  goal: Goal4;
  /** デイリー依頼から来たなら、その依頼の id（達成するまで続ける） */
  ask?: string;
};

/** 用事の、いま */
export type ErrandNow4 = {
  /** いま指す所 */
  goal: Goal4;
  /** 着いても終わらない（数がそろうまで、次の採れる所へ続ける） */
  stay: boolean;
  /** 始めた途中（火にかけている）。施設の画面を閉じて島に出ても終わらない */
  mid?: boolean;
  /** 帯の題・字・進み・補足 */
  title: string;
  text: string;
  n: string | null;
  hint: string | null;
  /** 採集なら、いま要る食材と、あといくつ（`errandBand4`） */
  short?: readonly [string, number];
};

/** 持っている数 */
const have = (view: View4 | null, food: string) => view?.bag?.items.find((x) => x.key === `m:${food}`)?.n ?? 0;

/** 行き先だけの用事の字（「レシピ屋へ行く」） */
function goText(goal: Goal4): string {
  if (goal.place === "rest") return "ひと休みする";
  if (goal.place === "gather") return "採集の場所へ行く";
  if (goal.place.startsWith("plot:")) return `${shortName4(nameOfKey4(`l:${goal.place.slice(5)}`, "名所"))}の布を外す`;
  return `${eatOf4(goal.place)?.name ?? placeOf(goal.place)?.name ?? "目的地"}へ行く`;
}

/** 食材1つを採る字（島に出ているポイントの動き。決めるボタンと同じ言い方） */
function pickText(view: View4 | null, food: string): string {
  const verb = view?.gather?.points?.find((p) => p.food === food)?.verb ?? "pick";
  return SAY4[verb]({ name: foodName4(food, view?.travel?.names?.foods) });
}

/**
 * 用事の、いま。
 * @param e 用事
 * @param view くらし
 * @return 指す所と帯の字（済んだ・依頼が替わったなら null）
 */
export function errandNow4(e: Errand4, view: View4 | null): ErrandNow4 | null {
  if (e.ask) {
    const t = view?.daily?.tasks.find((x) => x.id === e.ask);
    if (!view || !t || t.done) return null;
    const look = dailyLook4(t);
    const go = askGoal4(view, look);
    if (!go) return null;
    return {
      goal: go.goal,
      stay: go.goal.place === "gather",
      mid: t.type === "cook" && !!cookOf4(view)?.row.some((x) => x.play && !x.play.done && !x.play.failed && `d:${x.play.recipe}` === t.on),
      title: "デイリー依頼",
      text: look.what,
      n: t.need > 1 ? `${t.n}/${t.need}` : null,
      ...(go.goal.place === "gather" && go.goal.foods?.length ? { short: go.lack ? ([go.lack.food, go.lack.n] as const) : ([go.goal.foods[0], t.need - t.n] as const) } : {}),
      hint: go.lack ? lackLine4(foodName4(go.lack.food, view.travel?.names?.foods), go.lack.n) : askWait4(view, t, now4())?.ready ? "受け取れます" : null,
    };
  }
  /* 布を外したら、名所への用事は終わり */
  if (view && e.goal.place.startsWith("plot:") && !veiledOf4(view).includes(e.goal.place.slice(5))) return null;
  const { want, then } = e.goal;
  if (!want) return { goal: e.goal, stay: false, title: "行き方", text: goText(e.goal), n: null, hint: null };
  const short = Object.entries(want).filter(([f, n]) => have(view, f) < n);
  if (!short.length) return then ? { goal: { place: then }, stay: false, title: "行き方", text: goText({ place: then }), n: null, hint: "材料がそろいました" } : null;
  const [food, n] = short[0];
  return {
    goal: { place: "gather", foods: short.map(([f]) => f) },
    stay: true,
    title: "行き方",
    text: pickText(view, food),
    n: `${have(view, food)}/${n}`,
    short: [food, n - have(view, food)],
    hint: short.length > 1 ? `ほかに、${short.slice(1).map(([f]) => foodName4(f, view?.travel?.names?.foods)).join("・")}` : null,
  };
}

/**
 * **帯に出す用事。** 要る食材が島に1つも実っていなくて、道が別の食材を指しているあいだは、その食材を言う（採ると、空いた所に実る。
 * V-D01-3。物語の帯の `leadBand`・`leadHint` と同じ言い方）。前は「あまいものを拾う」のまま、足あとも決めるボタンもスパイスを指した。
 * @param job 用事の、いま
 * @param view くらし
 * @param aimed いまの的
 * @return 帯に出す用事
 */
export function errandBand4(job: ErrandNow4 | null, view: View4 | null, aimed: Aimed4 | null): ErrandNow4 | null {
  const p = job?.short && aimed?.spot ? view?.gather?.points?.find((x) => `g:${x.id}` === aimed.spot) : null;
  if (!job?.short || !p || job.goal.foods?.includes(p.food)) return job;
  const [food, n] = job.short;
  const name = (f: string) => foodName4(f, view?.travel?.names?.foods);
  const lead = { food: p.food, verb: p.verb, need: food, any: true };
  return { ...job, text: leadBand(lead, name), n: null, hint: leadHint(lead, { short: [[food, n]] }, name) };
}

/** いま引いている的（採集なら、そのポイントの遊び場の鍵） */
export type Aimed4 = { place: string; spot: string | null; at: readonly [number, number] };

/**
 * いまの的のままでよいか。採集は、そのポイントがまだ在り、まだ要る食材なら動かさない（1こ拾うたびに、歩いている先が替わらない）。
 * @param m いまの的
 * @param goal いま指す所
 * @param points 出ているポイント
 * @return そのままでよいか
 */
export function holds4(m: Aimed4 | null, goal: Goal4, points: readonly { id: string; food: string }[]): boolean {
  if (!m || m.place !== goal.place) return false;
  if (goal.place !== "gather") return true;
  const p = points.find((x) => `g:${x.id}` === m.spot);
  if (!p) return false;
  /* 要る食材が1つも出ていなくて、ほかのポイントを指しているあいだも、そのまま（採ると、空いた所に実る） */
  return !goal.foods || goal.foods.includes(p.food) || !points.some((x) => goal.foods!.includes(x.food));
}
