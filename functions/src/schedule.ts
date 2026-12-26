import {logger} from "firebase-functions";
import type {Firestore} from "firebase-admin/firestore";

/**
 * これからの配信（決定の記録 0146）。**いま配信しているか・予約枠・机から
 * 入れた休みや時刻を、1つの口で返す。** 口の表は `docs/island-api.md` 19章。
 *
 * ## 持ち主
 *
 * | 何 | どこ |
 * | --- | --- |
 * | 配信中・予約枠・直前の配信 | YouTube。ここは引いた控え（`island/onAir`） |
 * | 休み・移動の日・いつもと違う時刻 | あやとの机。`island/streamPlans` |
 * | 前もって決まっている回 | 焼き込み（`site/content/streamPlans.ts`） |
 *
 * どれを勝たせるかは画面（`site/lib/schedule.ts`）が1か所で決める。
 * **ここは混ぜない**——混ぜた答えを返すと、画面が焼き込みと突き合わせられない。
 *
 * ## YouTube の1日の枠を食いすぎない
 *
 * 一覧を引くのは1回1単位。配信の前後（21〜3時）は4分、ほかは10分より
 * 詰めて引かないので、人が何人来ても1日400単位ほどで止まる（枠は10,000。
 * 残りはチャットの読み取りが使う。`liveChat.ts`）。
 */

/** 1日ぶんの予定。**入っていない日は「いつもどおり」**（行を作らない） */
export type PlanRow = {
  kind: "live" | "rest" | "move";
  /** 始まる時刻（日本時間の `HH:MM`）。空なら「決まっていない」 */
  at: string;
  title: string;
  note: string;
};

/** 画面に返す1行 */
export type Plan = PlanRow & {date: string};

/** 配信の枠1つ。時刻は ISO のまま（日本時間に直すのは画面） */
export type Air = {id: string; title: string; at: string};
export type Last = Air & {endedAt: string};

/** YouTube を引いた控え */
type OnAir = {
  checkedAt: number;
  live: Air | null;
  booked: Air[];
  last: Last | null;
};

/** `liveBroadcasts.list` の1件から、ここで読む欄だけ */
export type Broadcast = {
  id?: string | null;
  snippet?: {
    title?: string | null;
    scheduledStartTime?: string | null;
    actualStartTime?: string | null;
    actualEndTime?: string | null;
  } | null;
  status?: {
    privacyStatus?: string | null;
    lifeCycleStatus?: string | null;
  } | null;
};

/** YouTube の引きかた。試すときに差し替えられるよう、外から渡す */
export type AskYouTube = (
  by: {status: "active" | "upcoming"} | {id: string},
) => Promise<Broadcast[]>;

export type ScheduleDeps = {db: Firestore; now: number; ask: AskYouTube};

type Answer = {code: number; json: Record<string, unknown>};

const MIN = 60_000;
const DAY = 86400_000;
/** 机から入れておける日の数。1年ぶんより多くは要らない */
export const PLANS_MAX = 60;
/** 引いた答えをこれより長く「いま」と言わない */
export const STALE_MS = 20 * MIN;
/** YouTube を待つ長さ。**人の画面を待たせない**（遅ければ前の控えを返す） */
const WAIT_MS = 4000;
/** ほかの箱が引いている最中は重ねて引かない */
const CLAIM_MS = 15_000;

const jst = (now: number): Date => new Date(now + 9 * 3600_000);
const jstDate = (now: number): string => jst(now).toISOString().slice(0, 10);

/**
 * 次に YouTube を引くまで空ける長さ。配信の前後だけ詰める。
 * @param {number} now いま
 * @return {number} ミリ秒
 */
export function gapMs(now: number): number {
  const h = jst(now).getUTCHours();
  return h >= 21 || h < 3 ? 4 * MIN : 10 * MIN;
}

const isPublic = (b: Broadcast): boolean =>
  !!b.id && b.status?.privacyStatus === "public";

const ms = (iso: string | null | undefined): number =>
  iso ? Date.parse(iso) : NaN;

const title = (b: Broadcast): string => (b.snippet?.title ?? "").slice(0, 100);

/**
 * 配信中の1本。**公開のものだけ**（限定公開の試しを、島に出さない）。
 * @param {Broadcast[]} rows `active` の一覧
 * @return {Air | null} 無ければ null
 */
export function liveOf(rows: Broadcast[]): Air | null {
  const b = rows.find((x) =>
    isPublic(x) && x.status?.lifeCycleStatus === "live");
  if (!b) return null;
  return {
    id: String(b.id),
    title: title(b),
    at: b.snippet?.actualStartTime ?? b.snippet?.scheduledStartTime ?? "",
  };
}

/**
 * 予約枠。**公開のものだけ。** YouTube が作り置く「いつもの枠」は予定時刻が
 * 1970年なので、過ぎすぎたものと、先すぎるものを落とす。
 * @param {Broadcast[]} rows `upcoming` の一覧
 * @param {number} now いま
 * @return {Air[]} 早い順
 */
export function bookedOf(rows: Broadcast[], now: number): Air[] {
  return rows
    .filter(isPublic)
    .map((b) => ({
      id: String(b.id),
      title: title(b),
      at: b.snippet?.scheduledStartTime ?? "",
    }))
    .filter((a) => ms(a.at) > now - 3 * 3600_000 && ms(a.at) < now + 30 * DAY)
    .sort((a, b) => ms(a.at) - ms(b.at))
    .slice(0, 10);
}

/**
 * 終わった1本。公開のまま残っていれば「さっきの配信」になる。
 * @param {Broadcast | undefined} b 引き直した1件
 * @return {Last | null} 公開でなければ null
 */
export function lastOf(b: Broadcast | undefined): Last | null {
  if (!b || !isPublic(b)) return null;
  return {
    id: String(b.id),
    title: title(b),
    at: b.snippet?.actualStartTime ?? "",
    endedAt: b.snippet?.actualEndTime ?? "",
  };
}

const airDoc = (db: Firestore) => db.collection("island").doc("onAir");
const planDoc = (db: Firestore) => db.collection("island").doc("streamPlans");

/** 同じ箱の中で重なった要求は、1回の引きにまとめる */
let asking: Promise<OnAir> | null = null;

/**
 * YouTube を引き直して控えを書く。
 * @param {ScheduleDeps} deps 置き場・時計・引きかた
 * @param {OnAir | null} prev 前の控え
 * @return {Promise<OnAir>} 新しい控え
 */
async function refresh(deps: ScheduleDeps, prev: OnAir | null): Promise<OnAir> {
  const {db, now, ask} = deps;
  await airDoc(db).set({askedAt: now}, {merge: true});
  const [active, upcoming] = await Promise.all([
    ask({status: "active"}),
    ask({status: "upcoming"}),
  ]);
  const live = liveOf(active);
  let last = prev?.last ?? null;
  if (prev?.live && prev.live.id !== live?.id) {
    last = lastOf((await ask({id: prev.live.id}))[0]);
  }
  const fresh = {
    checkedAt: now, live, booked: bookedOf(upcoming, now), last,
  };
  await airDoc(db).set({...fresh, askedAt: now});
  return fresh;
}

/**
 * いまの控え。古ければ引き直す。**引けなければ前の控えのまま返す。**
 * @param {ScheduleDeps} deps 置き場・時計・引きかた
 * @return {Promise<OnAir | null>} 一度も引けていなければ null
 */
async function onAir(deps: ScheduleDeps): Promise<OnAir | null> {
  const snap = await airDoc(deps.db).get();
  const d = snap.data() as (OnAir & {askedAt?: number}) | undefined;
  const prev = d?.checkedAt ? d : null;
  if (prev && deps.now - prev.checkedAt < gapMs(deps.now)) return prev;
  if (!asking && deps.now - (d?.askedAt ?? 0) < CLAIM_MS) return prev;
  asking ??= refresh(deps, prev).finally(() => (asking = null));
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, no) => {
    timer = setTimeout(() => no(new Error("slow")), WAIT_MS);
  });
  try {
    return await Promise.race([asking, late]);
  } catch (e) {
    logger.warn("配信の予定を YouTube から引けませんでした", {
      why: e instanceof Error ? e.message : String(e),
    });
    return prev;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * 机のぶん。日付の早い順。過ぎた日は返さない。
 * @param {Record<string, PlanRow> | undefined} rows 書類の `rows`
 * @param {number} now いま
 * @return {Plan[]} 画面に返す形
 */
export function plansOf(
  rows: Record<string, PlanRow> | undefined, now: number,
): Plan[] {
  /* 夜の配信は日をまたぐので、きのうの行までは返す */
  const from = jstDate(now - DAY);
  return Object.entries(rows ?? {})
    .filter(([date]) => date >= from)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, r]) => ({
      date, kind: r.kind, at: r.at, title: r.title, note: r.note,
    }));
}

/**
 * `GET /schedule`。
 * @param {ScheduleDeps} deps 置き場・時計・引きかた
 * @return {Promise<Answer>} 答え
 */
export async function readSchedule(deps: ScheduleDeps): Promise<Answer> {
  const [air, plans] = await Promise.all([
    onAir(deps), planDoc(deps.db).get(),
  ]);
  /* **古い答えで「いま配信中」と言わない。** 引けていないことだけ伝えて、
     時刻の言いかたは画面に任せる */
  const known = !!air && deps.now - air.checkedAt < STALE_MS;
  return {
    code: 200,
    json: {
      known,
      live: known ? air.live : null,
      booked: known ? air.booked : [],
      last: known ? air.last : null,
      plans: plansOf(plans.data()?.rows, deps.now),
    },
  };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * 暦に在る日で、きのう〜400日先か。
 * @param {string} date `YYYY-MM-DD`
 * @param {number} now いま
 * @return {boolean} 受けてよい日か
 */
export function goodDate(date: string, now: number): boolean {
  if (!DATE.test(date)) return false;
  const t = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(t)) return false;
  if (new Date(t).toISOString().slice(0, 10) !== date) return false;
  return date >= jstDate(now - DAY) && date <= jstDate(now + 400 * DAY);
}

/**
 * 机から届いた中身を、1日ぶんの行にする。
 * 読みかたをここに置くのは、`islandApi.ts` に題を読む行が在ると、
 * 「`POST /me` がチャンネルの名前を中身から読んでいないか」の見張り
 * （`me_channel_selftest.mjs`）が見分けられなくなるため。
 * @param {Record<string, unknown>} body 届いた中身
 * @param {Function} clean 制御文字を落として長さを切る関数
 * @return {PlanRow} 確かめる前の行（形は `writePlan` が見る）
 */
export function planOf(
  body: Record<string, unknown>, clean: (v: unknown, max: number) => string,
): PlanRow {
  return {
    kind: clean(body.kind, 8) as PlanRow["kind"],
    at: clean(body.at, 5),
    title: clean(body.title, 30),
    note: clean(body.note, 60),
  };
}

/**
 * 1日ぶんを入れる・消す（あやとだけ。**確かめるのは呼ぶ側**）。
 * 過ぎた日は、ついでに掃く。
 * @param {Pick<ScheduleDeps, "db" | "now">} deps 置き場と時計
 * @param {string} date その日
 * @param {PlanRow | null} row 入れる行。null なら消す
 * @return {Promise<Answer>} 入れたあとの一覧
 */
export async function writePlan(
  deps: Pick<ScheduleDeps, "db" | "now">, date: string, row: PlanRow | null,
): Promise<Answer> {
  if (!goodDate(date, deps.now)) return {code: 400, json: {error: "bad date"}};
  if (row && (!["live", "rest", "move"].includes(row.kind) ||
      (row.at !== "" && !TIME.test(row.at)) ||
      (row.kind === "rest" && row.at !== ""))) {
    return {code: 400, json: {error: "bad input"}};
  }
  const ref = planDoc(deps.db);
  return deps.db.runTransaction(async (tx) => {
    const cur = (await tx.get(ref)).data()?.rows as
      Record<string, PlanRow> | undefined;
    const from = jstDate(deps.now - DAY);
    const rows = Object.fromEntries(
      Object.entries(cur ?? {}).filter(([d]) => d >= from && d !== date),
    );
    if (row) {
      if (Object.keys(rows).length >= PLANS_MAX) {
        return {code: 409, json: {error: "いっぱいです"}};
      }
      rows[date] = row;
    }
    tx.set(ref, {rows, updatedAt: deps.now});
    return {code: 200, json: {plans: plansOf(rows, deps.now)}};
  });
}
