/**
 * 島の投げ銭を、1時間ごとに Stripe と突き合わせる（決定の記録 0023）。
 *
 * **知らせ（Webhook）だけに頼らない。** 知らせは、宛先の設定違い・署名の鍵の
 * 入れ替え・Stripe 側の止まり・こちらの置き場の長い止まり（3日を超える）で
 * 届かないことがある。届かなければ、払った人のお金の記録がどこにも入らない。
 * だから Stripe の側から「払い終わったもの」を数え直して、記録と1件ずつ合わせる。
 *
 * - **Stripe で払い終わっているのに、記録が無い** → 知らせと同じ1本
 *   （`recordPaid`）で書く。アラートもチャットも鳴らさない（「知らせない」の札）。
 *   豚には1回だけ足す
 * - **記録が無いが、払ってから `RECONCILE_GRACE_MS` より新しい** → 触らない。
 *   知らせと画面の確かめに任せる（先に照合が書くと、その1件のアラートが
 *   鳴らなくなる）
 * - **額・本番かどうか・返金の状態が食い違う** → 直さない。札に残して issue に
 *   映す（どちらが正しいかは人が見る）
 * - **島の印はあるのに欄が欠けていて書けない・書くのがしくじった** → 札に残して
 *   issue に映す
 *
 * **鍵は本番とテストの両方を回す**（決定の記録 0029）。本番の鍵に替えたあとも、
 * 試しの人のテストの支払いを同じ形で突き合わせる。どちらの鍵も、その鍵で見える
 * Session だけを引く（本番の鍵にテストの Session は見えない）。
 *
 * 結果は `islandFundHealth/tipReconcile` の札1枚（毎回まるごと置き換える）。
 * `python/tip_watch.py`（GitHub Actions）がそれを読んで、issue を1本だけ開け閉めする。
 * **新しい表も、管理画面も作らない。** 未解決は issue の一覧で見る。
 *
 * ## 札とログに出すもの
 *
 * **数と、Stripe の ID の頭（`HEAD` 字）だけ。** 名前・メッセージ・uid・チャンネル・
 * 額は1文字も書かない（札は issue に写る。issue は公開）。
 */

import {logger} from "firebase-functions";
import * as admin from "firebase-admin";
import Stripe from "stripe";
import {
  TIP_SRC,
  TipDeps,
  TipMode,
  recordPaid,
  stripeOf,
  tipKeys,
} from "./tip";

if (admin.apps.length === 0) admin.initializeApp();
const db = admin.firestore();

/** 島で受けた投げ銭（`tip.ts` と同じ置き場）。 */
const SITE_TIPS = db.collection("islandSiteTips");
/** 照合の札。`islandFundHealth` の毎晩の札の隣（`docs/island-db.md`）。 */
const HEALTH = db.collection("islandFundHealth").doc("tipReconcile");

const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * 何日ぶん遡るか（Session を作った日で数える）。Session は作ってから24時間で
 * 切れるので、払った日もこの窓に入る。毎時回すので、届かなかった1件は
 * 最初の1〜2回で拾える。窓は「直ったことを issue から消す」長さでもある。
 */
export const RECONCILE_DAYS = 7;
/**
 * 払ってからこの長さのあいだは、記録が無くても触らない（ms）。
 * 知らせはふだん1秒で来るが、こちらが 5xx を返した回は Stripe が時間をおいて
 * 送り直してくる。そのあいだに照合が先に書くと、**その1件はアラートもチャットも
 * 鳴らないまま**になる（照合は知らせないので）。
 */
export const RECONCILE_GRACE_MS = 30 * 60 * 1000;
/** 1回に引く Session の数（Stripe の上限）。 */
const PAGE = 100;
/** 引くページの上限。**超えたら札に「引き切れていない」と書く**（黙って切らない）。 */
const MAX_PAGES = 20;
/** 札に残す ID の頭の長さ（`cs_live_` か `cs_test_` と、その先の数字）。 */
export const HEAD = 16;
/** 札に並べる ID の数の上限。数そのものは別の欄に全部持つ。 */
const LIST_MAX = 20;

/** 食い違い・書けなかったものの1件。**ID の頭と、何が、だけ。** */
export type Finding = {id: string; what: string};

/** 照合の札（`islandFundHealth/tipReconcile`）。 */
export type ReconcileReport = {
  /** 照合した時刻（ISO8601） */
  checkedAt: string;
  /** 窓の中を全部見られたか */
  ok: boolean;
  /** 見られなかった理由。`no-key`・`stripe`・`truncated`。見られたら空 */
  why: string;
  /** 本番の鍵（`sk_live_`・`rk_live_`）でも照合したか。テストの鍵だけなら false */
  livemode: boolean;
  /** 照合した鍵の種類（`live`・`test`。この順） */
  modes: TipMode[];
  windowDays: number;
  /** 窓の中の、島の払い終わった Session の数 */
  sessions: number;
  /** 記録が無いが新しすぎて触らなかった数 */
  fresh: number;
  /** この回に照合が書いた数 */
  recoveredNow: number;
  /** 窓の中で、照合が書いた（＝知らせが届かなかった）数と ID の頭 */
  recoveredCount: number;
  recovered: string[];
  /** 額・本番かどうか・返金の状態が食い違う数と中身 */
  mismatchedCount: number;
  mismatched: Finding[];
  /** 書けなかった数と中身（`fields` 欄が欠けている・`write` 書くのがしくじった） */
  unfixableCount: number;
  unfixable: Finding[];
};

const head = (id: string): string => id.slice(0, HEAD);

/**
 * Stripe から見た返金・払い戻し請求の有無（支払いを展開した Session から）。
 * **全額の返金だけを返金と読む**（知らせの側と同じ。一部の返金は払った額が残る）。
 * @param {Stripe.Checkout.Session} s Session
 * @return {boolean} 返金か払い戻し請求があれば true
 */
const troubledOf = (s: Stripe.Checkout.Session): boolean => {
  const pi = s.payment_intent;
  const c = pi && typeof pi === "object" ? pi.latest_charge : null;
  if (!c || typeof c !== "object") return false;
  return c.refunded === true || c.disputed === true;
};

/**
 * 払い終わった時刻（ms）。支払い（charge）の時刻、無ければ Session を作った時刻。
 * @param {Stripe.Checkout.Session} s Session
 * @return {number} ms
 */
const paidAtOf = (s: Stripe.Checkout.Session): number => {
  const pi = s.payment_intent;
  const c = pi && typeof pi === "object" ? pi.latest_charge : null;
  const at = c && typeof c === "object" ? Number(c.created) * 1000 : NaN;
  return Number.isInteger(at) && at > 0 ? at : Number(s.created) * 1000;
};

/**
 * 記録と Stripe の食い違いを1つずつ言う。**直さない。**
 * @param {Record<string, unknown>} rec 記録（`islandSiteTips` の中身）
 * @param {Stripe.Checkout.Session} s Session
 * @return {string[]} 食い違った欄（`amount`・`livemode`・`status`）
 */
const differences = (
  rec: Record<string, unknown>,
  s: Stripe.Checkout.Session,
): string[] => {
  const out: string[] = [];
  if (Number(rec.amount) !== Number(s.amount_total)) out.push("amount");
  if ((rec.livemode === true) !== (s.livemode === true)) out.push("livemode");
  const st = String(rec.status ?? "");
  const known = st === "paid" || st === "refunded" || st === "disputed";
  if (!known || (st !== "paid") !== troubledOf(s)) out.push("status");
  return out;
};

/**
 * 1時間に1回の照合。**書くのは `recordPaid` だけ**（知らせない札つき）。
 *
 * 札を書けなかったときだけ投げる（定期実行のログに残り、札が古くなるので
 * `python/tip_watch.py` が「照合が止まっている」と issue に出す）。
 * @param {object} deps `clean`（字を整える道具）と、確かめ用の `now`
 * @return {Promise<ReconcileReport>} 札に書いたもの
 */
export async function reconcileTips(deps: {
  clean: TipDeps["clean"];
  now?: number;
}): Promise<ReconcileReport> {
  const now = deps.now ?? Date.now();
  const keys = tipKeys();
  const modes = (["live", "test"] as const).filter((m) => !!keys[m]);
  const report: ReconcileReport = {
    checkedAt: new Date(now).toISOString(),
    ok: false,
    why: "",
    livemode: !!keys.live,
    modes: [...modes],
    windowDays: RECONCILE_DAYS,
    sessions: 0,
    fresh: 0,
    recoveredNow: 0,
    recoveredCount: 0,
    recovered: [],
    mismatchedCount: 0,
    mismatched: [],
    unfixableCount: 0,
    unfixable: [],
  };
  const done = async (): Promise<ReconcileReport> => {
    report.recovered = report.recovered.sort().slice(0, LIST_MAX);
    report.mismatched = report.mismatched
      .sort((a, b) => a.id.localeCompare(b.id)).slice(0, LIST_MAX);
    report.unfixable = report.unfixable
      .sort((a, b) => a.id.localeCompare(b.id)).slice(0, LIST_MAX);
    /* 出すのは数だけ。ID も額も出さない。 */
    logger.info(
      `tip reconcile: ${report.ok ? "ok" : `partial ${report.why}`} ` +
        `sessions=${report.sessions} fresh=${report.fresh} ` +
        `recovered=${report.recoveredNow}/${report.recoveredCount} ` +
        `mismatched=${report.mismatchedCount} ` +
        `unfixable=${report.unfixableCount}`,
    );
    await HEALTH.set(report);
    return report;
  };

  if (!modes.length) {
    report.why = "no-key";
    return done();
  }

  /* ---- Stripe の、島の払い終わった Session を窓の中ぶん全部（鍵ごと） ----
     **片方の鍵がしくじっても、もう片方は見る**（札は ok にしない）。 */
  const paid: Stripe.Checkout.Session[] = [];
  const whys: string[] = [];
  for (const m of modes) {
    const stripe = stripeOf(String(keys[m]?.key));
    const mine: Stripe.Checkout.Session[] = [];
    try {
      let after: string | undefined;
      for (let page = 0; ; page += 1) {
        if (page >= MAX_PAGES) {
          whys.push("truncated");
          break;
        }
        const r = await stripe.checkout.sessions.list({
          created: {gte: Math.floor((now - RECONCILE_DAYS * DAY_MS) / 1000)},
          status: "complete",
          limit: PAGE,
          /* 返金・払い戻し請求と、払い終わった時刻を読むため。
             手数料（`balance_transaction`）は、書くときだけ `recordPaid` が引く。 */
          expand: ["data.payment_intent.latest_charge"],
          ...(after ? {starting_after: after} : {}),
        });
        for (const s of r.data) {
          /* **この口が作ったものだけ**（ダッシュボードの支払いリンクなどは数えない）。 */
          if ((s.metadata ?? {}).src !== TIP_SRC) continue;
          if (s.payment_status !== "paid") continue;
          mine.push(s);
        }
        if (!r.has_more || !r.data.length) break;
        after = r.data[r.data.length - 1].id;
      }
    } catch (e) {
      logger.warn(`tip reconcile: stripe failed (${m})`,
        String((e as {type?: unknown} | null)?.type ?? ""));
      whys.push("stripe");
      continue;
    }
    paid.push(...mine);
  }
  report.sessions = paid.length;

  /* ---- 記録を引く（100件ずつ） ---- */
  const recs = new Map<string, Record<string, unknown>>();
  for (let i = 0; i < paid.length; i += 100) {
    const refs = paid.slice(i, i + 100).map((s) => SITE_TIPS.doc(s.id));
    if (!refs.length) continue;
    const snaps = await db.getAll(...refs);
    for (const d of snaps) {
      if (d.exists) recs.set(d.id, (d.data() ?? {}) as Record<string, unknown>);
    }
  }

  /* ---- 1件ずつ合わせる ---- */
  for (const s of paid) {
    const id = String(s.id);
    const rec = recs.get(id);
    if (rec) {
      if (rec.via === "reconcile") report.recovered.push(head(id));
      const diff = differences(rec, s);
      if (diff.length) {
        report.mismatched.push({id: head(id), what: diff.join(",")});
      }
      continue;
    }
    if (now - paidAtOf(s) < RECONCILE_GRACE_MS) {
      report.fresh += 1;
      continue;
    }
    try {
      const r = await recordPaid(s, {
        livemode: s.livemode === true,
        paidAt: null,
        via: "reconcile",
        notify: false,
        clean: deps.clean,
      });
      if (r.outcome === "written") {
        report.recoveredNow += 1;
        report.recovered.push(head(id));
      } else if (r.outcome === "not-ours") {
        report.unfixable.push({id: head(id), what: "fields"});
      }
      /* `already` は、引いたあとで知らせが先に書いた（取引の中で負けた）。 */
    } catch (e) {
      logger.warn("tip reconcile: not written",
        String((e as {code?: unknown} | null)?.code ?? "")
          .replace(/[^A-Za-z0-9_-]/g, "").slice(0, 30));
      report.unfixable.push({id: head(id), what: "write"});
    }
  }
  report.recoveredCount = report.recovered.length;
  report.mismatchedCount = report.mismatched.length;
  report.unfixableCount = report.unfixable.length;
  /* 理由は1つだけ札に出す。届かなかった（`stripe`）を、引き切れなかった（`truncated`）より先に。 */
  report.ok = !whys.length;
  report.why = whys.includes("stripe") ? "stripe" : whys[0] ?? "";
  return done();
}
