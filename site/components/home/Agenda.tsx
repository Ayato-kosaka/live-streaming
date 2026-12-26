"use client";

import Link from "next/link";
import { useMemo } from "react";
import { BUILT_AT } from "@/lib/builtAt";
import Icon from "@/components/ui/IconCore";
import { agenda, type Row, type SchedEvent } from "@/lib/schedule";
import { useSchedule } from "@/lib/useSchedule";

const WD = "日月火水木金土";
const wd = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const day = (d: string) => Number(d.slice(8, 10));
const month = (d: string) => Number(d.slice(5, 7));
const md = (d: string) => `${month(d)}月${day(d)}日`;

/** 行の大きい字と、その下の小さい字 */
function lines(r: Row): { main: string; sub: string } {
  const from = r.place ? `${r.place}${r.arrive ? "に着く日" : "から"}` : "";
  if (r.kind === "rest") return { main: "お休み", sub: r.note };
  if (r.kind === "move")
    return { main: r.time ? `移動の日　${r.time}から` : "移動の日", sub: r.note || (r.time ? from : "始まる時刻は、決まったらここに出ます") };
  if (r.title) return { main: r.title, sub: [r.time && `${r.time}から`, r.place, r.note].filter(Boolean).join("　") };
  if (r.arrive) return { main: from, sub: [r.time && `${r.time}から配信`, r.note].filter(Boolean).join("　") };
  return { main: r.time ? `${r.time}から` : "旅のとちゅうで配信", sub: [r.place, r.note].filter(Boolean).join("　") };
}

/**
 * **これからの配信の予定表。** 表紙と「どんな配信？」の2面で、同じ1枚を出す（決定の記録 0146）。
 *
 * 近い8日は毎日、その先は特別な日だけ。ふつうの日が続けば1行にまとめる。行の決めかたは `lib/schedule.ts` の `agenda`。
 * 最初の描画は焼いた日、画面が出てから今日で引き直す
 */
export default function Agenda({ events, max }: { events: SchedEvent[]; max?: number }) {
  const { now, api } = useSchedule();
  const rows = useMemo(() => agenda(now ?? BUILT_AT, api, events), [now, api, events]);
  const show = max ? rows.slice(0, max) : rows;
  return (
    <div className="ag">
      <ol className="ag-list">
        {show.map((r) => {
          const { main, sub } = lines(r);
          const one = r.from === r.to;
          const big = !!r.title || r.arrive || !!r.shift || r.kind !== "live";
          const inner = (
            <>
              <span className="ag-day" data-wd={one ? wd(r.from) : undefined}>
                <i>{month(r.from)}月</i>
                <b className={one ? undefined : "is-run"}>{one ? day(r.from) : `${day(r.from)}–${day(r.to)}`}</b>
                <em>{one ? WD[wd(r.from)] : `${WD[wd(r.from)]}–${WD[wd(r.to)]}`}</em>
                <span className="sr-only">{one ? md(r.from) : `${md(r.from)}から${md(r.to)}`}</span>
              </span>
              <span className="ag-text">
                {((r.today && now) || r.shift) && (
                  <span className="ag-marks">
                    {r.today && now && <span className="ag-now">今夜</span>}
                    {r.shift && <span className="ag-shift">{r.shift === "early" ? "いつもより早い" : "いつもより遅い"}</span>}
                  </span>
                )}
                <b>{main}</b>
                {sub && <i>{sub}</i>}
              </span>
              {r.href && <Icon name="right" size={16} className="ag-go" />}
            </>
          );
          const cls = `ag-row is-${r.kind}${r.today && now ? " is-today" : ""}${big ? " is-big" : ""}${r.kind === "live" && r.title ? " is-fes" : r.arrive ? " is-arrive" : ""}`;
          return (
            <li key={r.from}>
              {r.href ? (
                <Link className={cls} href={r.href} prefetch={false}>
                  {inner}
                </Link>
              ) : (
                <div className={cls}>{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
      <p className="ag-foot">時刻は日本時間です。変わったときは、ここに出します。</p>
      {max && rows.length > max && (
        <Link className="ag-all" href="/streams#schedule" prefetch={false}>
          このあとの予定も見る
          <Icon name="right" size={14} />
        </Link>
      )}
    </div>
  );
}
