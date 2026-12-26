/**
 * **これからの配信。** 「今夜はあるか・何時からか」と、予定表の行を1か所で決める（決定の記録 0146・`docs/spec/model.md` M-36）。
 *
 * | 何を見るか | 持ち主 | 強さ |
 * | --- | --- | --- |
 * | いま配信しているか・予約枠 | YouTube（`GET /island-api/schedule`） | いちばん強い |
 * | 休み・移動の日・時刻 | 机（同じ口の `plans`） | 2番め |
 * | 前もって決まっている回 | `content/streamPlans.ts` | 3番め |
 * | 何も無い日 | 夜10時ごろ | — |
 *
 * どこにいるかは滞在の表（`content/stays.ts`）、特別な企画の日は面から渡す（`lib/scheduleEvents.ts`）。**ここは持たない。**
 *
 * ## 分からないことを言わない
 *
 * - 配信中かは時計で決めない。YouTube が「配信中」と言ったときだけ言う
 * - 口が落ちているあいだは、決まっている時刻だけを言い、「始まった」も「終わった」も言わない
 * - 時刻が動く旅（`looseStart`）のあいだは、決まっていない時刻を言わない
 *
 * 引くのは `lib/useSchedule.ts`（画面の部品だけ）。ここは面（サーバ側）からも読むので、React を持ち込まない
 *
 * ## 夜の境目は朝5時
 *
 * 22時に始まって日をまたぐので、0〜5時は前の日の夜のうち。
 */
import { STREAM_PLANS, type PlanKind, type StreamPlan } from "@/content/streamPlans";
import { looseStartNow } from "@/content/chapters";
import { STAYS, type Stay } from "@/content/stays";
import { stayCard, stayHere } from "@/lib/stayHere";

const MIN = 60_000;
const DAY = 86400_000;
/** いつもの時刻 */
export const USUAL_AT = "22:00";
/** 夜の境目（日本時間） */
const TURN_H = 5;
/** 時刻を過ぎても始まらないとき、「まもなく」と言ってよい長さ */
const SOON_MIN = 60;

export type Air = { id: string; title: string; at: string };
export type Last = Air & { endedAt: string };
/** 口（`GET /schedule`）の返事 */
export type Sched = { known: boolean; live: Air | null; booked: Air[]; last: Last | null; plans: StreamPlan[] };

/** 日本時間の、その瞬間が属する夜（`YYYY-MM-DD`） */
export const nightOf = (now: Date | number): string => new Date(+now + (9 - TURN_H) * 3600_000).toISOString().slice(0, 10);
/** 日本時間の、暦の日（`YYYY-MM-DD`）。0〜5時は `nightOf` と1日ちがう */
export const jstDay = (now: Date | number): string => new Date(+now + 9 * 3600_000).toISOString().slice(0, 10);
/** その夜の時刻（`HH:MM`）→ 瞬間。5時より前は日をまたいだ先 */
export function startOf(date: string, at: string): number {
  const [h, m] = at.split(":").map(Number);
  return Date.parse(`${date}T00:00:00Z`) + ((h < TURN_H ? h + 24 : h) - 9) * 3600_000 + m * MIN;
}
export const dayAfter = (date: string, n: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** 瞬間 → その夜の `HH:MM`（日本時間） */
const hhmm = (t: number): string => new Date(t + 9 * 3600_000).toISOString().slice(11, 16);

/** `22:00` →「夜10時」、`20:30` →「夜8時半」、`17:30` →「夕方5時半」。人が言うとおりに読む */
export function clockWord(at: string): string {
  const [h, m] = at.split(":").map(Number);
  const part = h < 5 ? "深夜" : h < 11 ? "朝" : h < 16 ? "昼" : h < 19 ? "夕方" : "夜";
  const hour = h === 12 ? 12 : h % 12;
  return `${part}${hour}時${m === 30 ? "半" : m ? `${m}分` : ""}`;
}

/** 1つの夜の中身。**重ねる規則はここだけ** */
export type Night = {
  date: string;
  kind: PlanKind;
  /** 決まっている時刻。無ければ言わない */
  at: string | null;
  /** `at` が「いつも」の時刻（＝「ごろ」を付ける） */
  usual: boolean;
  title: string;
  note: string;
  /** 予約枠の動画 */
  video: string | null;
};

export function nightPlan(date: string, api: Sched | null, baked: readonly StreamPlan[] = STREAM_PLANS): Night {
  const b = baked.find((p) => p.date === date);
  const d = api?.plans.find((p) => p.date === date);
  const p = d ?? b;
  /* 時刻だけを机で直した日も、もとの題（「年越し配信」）は残す */
  const title = d?.title || (d && d.kind && d.kind !== "live" ? "" : b?.title) || "";
  const note = d ? d.note || "" : b?.note || "";
  const booked = api?.booked.find((a) => a.at && nightOf(Date.parse(a.at)) === date);
  if (booked) {
    return { date, kind: "live", at: hhmm(Date.parse(booked.at)), usual: false, title, note: p?.kind === "rest" ? "" : note, video: booked.id };
  }
  const kind = p?.kind ?? "live";
  if (kind === "rest") return { date, kind, at: null, usual: false, title, note, video: null };
  if (p?.at) return { date, kind, at: p.at, usual: false, title, note, video: null };
  /* 移動の日と、時刻が動く旅のあいだは、決まるまで時刻を言わない */
  if (kind === "move" || looseStartNow(new Date(startOf(date, USUAL_AT)))) return { date, kind, at: null, usual: false, title, note, video: null };
  return { date, kind, at: USUAL_AT, usual: true, title, note, video: null };
}

/** 「夜10時ごろ」「夜8時半」 */
export const timeWord = (n: Pick<Night, "at" | "usual">): string => (n.at ? `${clockWord(n.at)}${n.usual ? "ごろ" : ""}` : "");

/* ------------------------------------------------------------------ 今夜 */

export type TonightState = "idle" | "live" | "before" | "soon" | "after" | "rest" | "move" | "free";
export type Tonight = {
  state: TonightState;
  night: Night | null;
  /** 始まるまでの分。`before` で、時刻のある日だけ */
  mins: number | null;
  /** 直に開ける動画（配信中・予約枠・さっきの配信） */
  video: string | null;
  /** `after`・`rest` のときの、つぎに配信のある夜 */
  next: Night | null;
};

const nextLive = (date: string, api: Sched | null, baked: readonly StreamPlan[]): Night | null => {
  for (let i = 1; i <= 14; i++) {
    const n = nightPlan(dayAfter(date, i), api, baked);
    if (n.kind !== "rest") return n;
  }
  return null;
};

export function tonight(now: Date, api: Sched | null, baked: readonly StreamPlan[] = STREAM_PLANS): Tonight {
  const date = nightOf(now);
  const night = nightPlan(date, api, baked);
  const base = { night, mins: null, video: night.video, next: null };
  if (api?.known && api.live) return { ...base, state: "live", video: api.live.id };
  /* 今夜の分が終わっている（昼の配信を終えて、夜にもう1本ある日は、夜の分を案内する） */
  const done = !!api?.known && !!api.last?.at && nightOf(Date.parse(api.last.at)) === date;
  const start = night.at ? startOf(date, night.at) : null;
  if (done && (start === null || +now >= start - 30 * MIN)) {
    return { ...base, state: "after", video: api!.last!.id, next: nextLive(date, api, baked) };
  }
  if (night.kind === "rest") return { ...base, state: "rest", next: nextLive(date, api, baked) };
  if (start === null) return { ...base, state: night.kind === "move" ? "move" : "free" };
  const mins = Math.ceil((start - +now) / MIN);
  if (mins > 0) return { ...base, state: "before", mins };
  if (api?.known && mins > -SOON_MIN) return { ...base, state: "soon" };
  /* ここから先は、始まったのか・休んだのかを知らない。時刻だけを言う */
  return { ...base, state: "before" };
}

/* ------------------------------------------------------------------ 予定表 */

/** 日を持つ企画・定例の回（面から渡す。`lib/scheduleEvents.ts`） */
export type SchedEvent = { date: string; until?: string; title: string; href: string };

export type Row = {
  /** 1日なら同じ日 */
  from: string;
  to: string;
  kind: PlanKind;
  today: boolean;
  time: string;
  /** いつもの時刻より30分以上、早い・遅い。予定表で気づいてもらう印になる */
  shift: "early" | "late" | null;
  title: string;
  /** 配信する所（「ギリシャ・アテネ」）。その日に着くなら `arrive` */
  place: string;
  arrive: boolean;
  note: string;
  href: string | null;
};

/** いつもの時刻と、どれだけちがうか */
const shiftOf = (n: Night): Row["shift"] => {
  if (!n.at) return null;
  const gap = (startOf(n.date, n.at) - startOf(n.date, USUAL_AT)) / MIN;
  return gap <= -30 ? "early" : gap >= 30 ? "late" : null;
};

/** その日にいる所。滞在の表から */
const placeOn = (date: string, stays: readonly Stay[]): string => stayHere(new Date(startOf(date, "12:00")), stays)?.place ?? "";

/** 近い日は1日ずつ、ここから先は特別な日だけ */
export const NEAR = 8;
const FAR = 60;

export function agenda(
  now: Date,
  api: Sched | null,
  events: readonly SchedEvent[] = [],
  baked: readonly StreamPlan[] = STREAM_PLANS,
  stays: readonly Stay[] = STAYS,
): Row[] {
  const today = nightOf(now);
  const rows: Row[] = [];
  for (let i = 0; i < FAR; i++) {
    const date = dayAfter(today, i);
    const n = nightPlan(date, api, baked);
    const ev = events.find((e) => e.date === date || (i === 0 && e.date < date && !!e.until && date <= e.until));
    const came = stays.filter((s) => s.from === date);
    const place = came.length ? stayCard(came[came.length - 1]).place : placeOn(date, stays);
    /* 今夜の行は、きのうから居る所でも「着く日」と言わない */
    const arrive = came.length > 0;
    const special = !n.usual || !!ev || arrive || !!n.title;
    /* 時刻の動く旅では毎日「時刻なし」になる。それは特別ではない */
    const odd = special && !(n.kind === "live" && !n.at && !ev && !arrive && !n.title);
    if (i >= NEAR && !odd) continue;
    const far = i >= NEAR && n.usual;
    /* 先の日の居場所は、着く日だけ言う（滞在の行はまだ足していないことがある） */
    const where = i < NEAR || arrive ? place : "";
    const row: Row = {
      from: date,
      to: date,
      kind: n.kind,
      today: i === 0,
      /* 先の日の「いつもの時刻」は言わない。約束に読める */
      time: far ? "" : timeWord(n),
      shift: shiftOf(n),
      title: n.title || ev?.title || "",
      place: where,
      arrive,
      note: n.note,
      href: ev?.href ?? null,
    };
    const p = rows[rows.length - 1];
    if (p && !p.today && !odd && p.kind === "live" && !p.title && !p.arrive && !p.note && !p.href && p.time === row.time && p.place === place && dayAfter(p.to, 1) === date) {
      p.to = date;
      continue;
    }
    rows.push(row);
  }
  return rows;
}

/* ------------------------------------------------------------------ 返事の形 */

const okPlan = (p: unknown): p is StreamPlan => !!p && typeof p === "object" && /^\d{4}-\d{2}-\d{2}$/.test(String((p as StreamPlan).date));

/** 返事の形が崩れていても、画面を落とさない */
export function shapeOf(j: unknown): Sched {
  const o = (j ?? {}) as Partial<Sched>;
  const known = o.known === true;
  return {
    known,
    live: known && o.live?.id ? o.live : null,
    booked: known && Array.isArray(o.booked) ? o.booked.filter((a) => a?.id && !Number.isNaN(Date.parse(a.at))) : [],
    last: known && o.last?.id ? o.last : null,
    plans: Array.isArray(o.plans) ? o.plans.filter(okPlan) : [],
  };
}
