"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { Fragment, useEffect, useState } from "react";
import { BUILT_AT, daysUntil } from "@/lib/nightly";
import { phaseOf, upNext, type Ahead, type StayCard, type UpNext } from "@/lib/leadPlan";
import { guidesForStay, type GuideSpan } from "@/lib/guideDay";
import Icon from "@/components/ui/IconCore";
import Wrote from "@/components/ui/Wrote";
import Phrase from "@/components/ui/Phrase";

/**
 * その国の案内の面。**面（サーバ側）で `guidesOf` から引いて渡す**（島の札と同じ表・同じ式）。
 * `from`〜`to` は、滞在の期間を案内の `from` で切ったあと（`spec.ts` の `guidesOf`）
 */
export type GuideItem = GuideSpan & {
  href: string;
  name: string;
  /** 街の名前（「ドゥブロヴニク」）。国の案内なら札の字 */
  town: string;
  /** 国（滞在の行の `country`）と、その滞在の着いた日。**どの滞在の案内か**を取り違えない */
  country: string;
  stay: string;
  lead: string;
  /** 国の絵。**面で描いて渡す**——`Icon.tsx` の 257 種を部品から名前で引くと、174KB がまるごと束に入る */
  art: ReactNode;
};

/**
 * 表紙の「これから」。上から ［いまここ］→［つぎ］→ 日にちの決まった回（#1276）。
 *
 * ## 滞在の表から引く。企画の表から引かない
 *
 * 前は告知の札の表（いまは無い `content/plans.ts`）のいちばん近い1件を出していた。国を移る日も企画の行
 * （「ブルガリア・ソフィアへ移動」）だったので、**着いたあとも題が「へ移動」、印が「進行中」**で、
 * 下に「企画を、ぜんぶ見る」が出ていた。あやと（2026-11-18）:「ソフィアに**いる**、は欲しい。
 * **へ移動**は変。移動はもうしちゃってる」「企画をぜんぶ見る、は要らない」。
 *
 * いまは居場所を滞在の表（`content/stays.ts`）から引く（`docs/spec/model.md` 6章「引きかた」・
 * M-32）。3段目は企画の表と、日を持つお題（定例の配信の回）から（`lib/leadPlan.ts` の `upNext`）。
 *
 * ## ［いまここ］は日付で消えない
 *
 * つぎの行が始まった日に入れ替わる（M-22）。だからこの段が0件になる日は無い。
 *
 * ## 日付の判定は、画面が出てから
 *
 * 静的書き出しなので、最初の1枚は**焼いた日**（`BUILT_AT`）で出す。ここで `new Date()` を
 * 呼ぶと、焼いた HTML とブラウザの最初の描画が別の国を指して水あわせが落ちる。
 * 画面が出たら今日で引き直し、1分ごとに数え直す（開いたまま0時をまたぐ人がいる）。
 *
 * ## 案内の面は、島の札と同じ表から引く
 *
 * 行き先は `components/isle/spec.ts` の `guidesOf`（面で引いて渡す）。島の札（`guideOf`）と同じ表で、写しを持たない。
 *
 * ## 1つの滞在が、案内をいくつも持てる（街を移る国）
 *
 * - 札1枚に案内が1本で、その案内が**滞在の初日から**当たるなら、**札ごと押せる**（いままでの形）
 * - それ以外は、札（題・「◯月◯日から」・ひとこと）は押せない板にして、**下に街ごとの行**を並べる。
 *   行は街の名前・「◯月◯日から」・行き先が分かる字・→。`<a>` は入れ子にしない
 * - ［いまここ］は**終わった案内を出さない**。［つぎ］は、その滞在の案内を**日付に関係なく全部**出す
 *   （着く日の正午で1本選ぶと、あとから始まる街が札に付かなかった）
 */
export default function NextUp({ guides, guideLabel, townLabel }: { guides: GuideItem[]; guideLabel: string; townLabel: string }) {
  const [view, setView] = useState<UpNext>(() => upNext(BUILT_AT));
  /** 今日。**画面が出るまでは `null`**——日数（「あと3日」）は、今日を知ってから出す */
  const [today, setToday] = useState<Date | null>(null);

  useEffect(() => {
    const read = () => {
      const now = new Date();
      setToday(now);
      setView(upNext(now));
    };
    read();
    const id = setInterval(read, 60_000);
    return () => clearInterval(id);
  }, []);

  const { here, next, plans, later } = view;
  /* **ガイドを持つ先の滞在だけ並べる。** 滞在の行は国を移るたびに増えるので、
     ぜんぶ出すと「これから」が旅程表になる。ここに出す値打ちがあるのは、
     **押す先がある**もの（＝ガイドの出来ている滞在）だけ（決定の記録 0101） */
  const ahead = later
    .map((s) => ({ stay: s, guides: guidesForStay(guides, s, "next", today ?? BUILT_AT) }))
    .filter((x) => x.guides.length > 0);
  const [lead, ...rest] = plans;
  return (
    <section className="nextup">
      {here && (
        <StayBlock
          stay={here}
          role="here"
          guides={guidesForStay(guides, here, "here", today ?? BUILT_AT)}
          label={guideLabel}
          townLabel={townLabel}
          today={today}
        />
      )}
      {next && (
        <>
          <p className="nextup-eyebrow nextup-eyebrow2">つぎ</p>
          <StayBlock
            stay={next}
            role="next"
            guides={guidesForStay(guides, next, "next", today ?? BUILT_AT)}
            label={guideLabel}
          townLabel={townLabel}
            today={today}
            small
          />
        </>
      )}
      {ahead.map((x) => (
        <Fragment key={`${x.stay.country}-${x.stay.from}`}>
          <p className="nextup-eyebrow nextup-eyebrow2">そのあと</p>
          <StayBlock
            stay={x.stay}
            role="next"
            guides={x.guides}
            label={guideLabel}
            townLabel={townLabel}
            today={today}
            small
          />
        </Fragment>
      ))}
      {lead && (
        <>
          <p className="nextup-eyebrow nextup-eyebrow2">日にちの決まった回</p>
          <PlanBlock plan={lead} today={today} />
          {rest.length > 0 && (
            <div className="nextup-rest">
              <span>ほかにも</span>
              {rest.map((p) => (
                <Link key={p.id} href={p.href} prefetch={false}>
                  {p.title}
                  {/* 時刻を持つ回は、ここでも言う。**いつもと違うから持っている**ので、
                      日付だけ出すと、いちばん知りたいことが落ちる（決定の記録 0100） */}
                  <i>{p.at ? `${md(p.date)} ${p.at}から` : md(p.date)}</i>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** 札の題を、折ってよい所で切ったもの。［つぎ］は「◯◯へ」 */
function titleParts(stay: StayCard, role: "here" | "next"): string[] {
  const parts = stay.place === stay.countryName ? [stay.place] : [`${stay.countryName}・`, stay.place.slice(stay.countryName.length + 1)];
  if (role === "next") parts[parts.length - 1] += "へ";
  return parts;
}

/** 「2026-11-21」→「11月21日」 */
const md = (d: string) => `${Number(d.slice(5, 7))}月${Number(d.slice(8, 10))}日`;

/**
 * 滞在1行の札。［いまここ］は「ルーマニア／11月21日から」、［つぎ］は「ルーマニアへ／11月21日から」。
 *
 * 案内の面があれば、札ごとその面へ。**無ければ押せない板**にする（押した先の無い札を建てない）。
 */
function StayBlock({
  stay,
  role,
  guides,
  label,
  townLabel,
  today,
  small,
}: {
  stay: StayCard;
  role: "here" | "next";
  guides: GuideItem[];
  label: string;
  townLabel: string;
  today: Date | null;
  small?: boolean;
}) {
  const days = role === "next" && today ? daysUntil(stay.from, today) : null;
  /* 案内が1本で、滞在の初日から当たるなら、札ごと押せる。それ以外は札を押せない板にして、下に街ごとの行 */
  const guide = guides.length === 1 && guides[0].from === stay.from ? guides[0] : null;
  const towns = guide ? [] : guides;
  const inner = (
    <>
      <span className="nextup-count">
        {role === "here" ? (
          /* 「あと<b>3</b>日」と同じ組み。4文字を大きい字で並べると、札の幅（3文字ぶん）で折れる */
          <>
            いま<b>ここ</b>
          </>
        ) : days === null ? (
          /* 今日を知るまでは日付だけ。いつ読んでも本当（`docs/island-misses.md` #143） */
          <b>{shortDate(stay.from)}</b>
        ) : days <= 0 ? (
          <b>今日</b>
        ) : (
          <>
            あと<b>{days}</b>日
          </>
        )}
      </span>
      <span className="nextup-body">
        {/* 折ってよい所は「・」のあとだけ。ひと続きにすると 390px で「ソフ／ィア」と街の名前の中で折れた */}
        <b className="nextup-title">
          <Phrase parts={titleParts(stay, role)} />
        </b>
        <i className="nextup-when">{md(stay.from)}から</i>
        {/* ひとことは滞在の行が持つ（`note`）。無ければ案内の面の1行 */}
        <Wrote t={stay.note ?? guide?.lead} className="nextup-note" />
      </span>
      {guide && (
        <span className="nextup-go" aria-hidden>
          {guide.art}
          {label}
          <Icon name="right" size={14} />
        </span>
      )}
    </>
  );
  const cls = `nextup-card nextup-stay is-${role}${small ? " is-small" : ""}${guide ? "" : " is-still"}`;
  /* 国の案内の面は地図と写真を抱えているので、先読みしない（前の `Card` と同じ理由。
     この札は島の1画面目に出るので、島に降りただけの人が払う） */
  if (guide)
    return (
      <Link className={cls} href={guide.href} prefetch={false} data-stay={stay.country} data-role={role}>
        {inner}
      </Link>
    );
  /* 街ごとの行は、札の中（題・日付の下）に置く。札の外に出すと、街が別の予定に見える。行き先が街ごとに違うので、
     札ではなく行が押せる（`<a>` を入れ子にしない） */
  return (
    <div className={cls} data-stay={stay.country} data-role={role}>
      {inner}
      {towns.length > 0 && (
        <ul className="nextup-towns">
          {towns.map((g) => (
            <li key={g.href}>
              <Link className="nextup-town" href={g.href} prefetch={false} data-town={g.href}>
                <span className="nextup-town-head">
                  {/* 街の名前の中で折れない（390px で「ドゥブロヴ／ニク」と割れた形を作らない） */}
                  <b className="nextup-town-name">
                    <Phrase parts={[g.town]} />
                  </b>
                  <i className="nextup-when">{md(g.from)}から</i>
                </span>
                <span className="nextup-go" aria-hidden>
                  {g.art}
                  {townLabel}
                  <Icon name="right" size={14} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 「9/11」。数え直す前に出しておく、日付だけの表示。 */
function shortDate(date?: string) {
  if (!date) return "";
  const [, m, d] = date.split("-");
  return `${Number(m)}/${Number(d)}`;
}

/**
 * 日にちの決まった回の札。
 *
 * **「進行中」と言わない**（あやと 2026-11-18）。何日かにまたがる回が始まっていれば「開催中」。
 * 終わった回はここに来ない（`lib/leadPlan.ts` の `upNext` は行ってきたものを返さない）。
 */
function PlanBlock({ plan, today }: { plan: Ahead; today: Date | null }) {
  const days = today ? daysUntil(plan.date, today) : null;
  const phase = today ? phaseOf(plan, today) : null;
  return (
    <Link className="nextup-card is-small" href={plan.href} prefetch={false} data-plan={plan.id}>
      <span className="nextup-count">
        {days === null || phase === null ? (
          <b>{shortDate(plan.date)}</b>
        ) : phase === "during" && (plan.until || days < 0) ? (
          <b>開催中</b>
        ) : days <= 0 ? (
          <b>今日</b>
        ) : (
          <>
            あと<b>{days}</b>日
          </>
        )}
      </span>
      <span className="nextup-body">
        <b className="nextup-title">{plan.title}</b>
        {/* **時刻は、持っている回だけ言う**（決定の記録 0100）。いつもは22時なので、
            ふだんは日付だけ。いつもと違う回にだけ `at` が入る */}
        <i className="nextup-when">
          {plan.until ? `${md(plan.date)}から${md(plan.until)}まで` : md(plan.date)}
          {plan.at ? ` ${plan.at}から` : ""}
        </i>
        <Wrote t={plan.note} className="nextup-note" />
      </span>
      <span className="nextup-go" aria-hidden>
        くわしく見る
        <Icon name="right" size={14} />
      </span>
    </Link>
  );
}
