"use client";

/**
 * **島のみんな。** 島ぜんぶで受け取った料理の数で、かまどが開き、予定地に建物が建つ（G-36）。
 * 人の数・名前・順位は出さない。出すのは「あと何皿で何が起きるか」だけ。
 *
 * 予定地は、あやとが旅で実際に見た建物。見た日の配信と、その国の面へ出られる。
 */

import { Fragment, useEffect, useRef } from "react";
import { ERRAND_TIERS, PLOTS, STOVES, progressOf, questProgress, type Plot, type Unlock } from "@/content/game";
import { countryNameBySlug } from "@/content/countries";
import { travelHref } from "@/content/travelPath";
import { Bar, Sheet, type Play } from "./ui";

import { dishName } from "./words";

type Isle = Pick<Play, "island" | "close" | "leave">;

/** かまどの進み（どの料理でも、島の累計） */
function Progress({ p, u }: { p: Isle; u: Unlock }) {
  const cooks = p.island?.cooks ?? {};
  const open = !!p.island?.open[u.id] || !u.goal;
  if (open || !u.goal) return null;
  const have = progressOf(u, cooks);
  const need = u.goal.count;
  return (
    <>
      <span className="g-sub">料理 あと {Math.max(0, need - have).toLocaleString("ja-JP")}皿</span>
      <Bar have={have} need={need} />
    </>
  );
}

/**
 * 建設クエストの進み（条件ごと。料理はその料理の皿数、おつかいはその長さの回数）。
 * 島に置かれてからの数で建つ（`base`。G-35）。口が建てるのと同じ数え（`questProgress`）で出す
 */
function QuestProgress({ p, pl }: { p: Isle; pl: Plot }) {
  if (p.island?.open[pl.id]) return null;
  const rows = questProgress(pl, {
    cooks: p.island?.cooks ?? {},
    errands: p.island?.errands ?? {},
    base: p.island?.base,
  });
  return (
    <>
      {pl.needs.map((n, i) => {
        const { now, goal } = rows[i];
        const what = n.kind === "dish" ? dishName(n.slug) : `${ERRAND_TIERS.find((t) => t.id === n.tier)?.name ?? ""}へのおつかい`;
        const unit = n.kind === "dish" ? "皿" : "回";
        return (
          <Fragment key={i}>
            <span className="g-sub">
              {what} あと {Math.max(0, goal - now).toLocaleString("ja-JP")}
              {unit}
            </span>
            <Bar have={Math.min(now, goal)} need={goal} />
          </Fragment>
        );
      })}
    </>
  );
}

export default function IslandSheet({ p, focus }: { p: Isle; focus?: string }) {
  const total = Object.values(p.island?.cooks ?? {}).reduce((n, v) => n + v, 0);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (!focus) return;
    list.current?.querySelector(`[data-plot="${focus}"]`)?.scrollIntoView({ block: "center" });
  }, [focus]);
  const open = (u: { id: string; goal?: Unlock["goal"] }) => u.goal === null || !!p.island?.open[u.id];
  return (
    <Sheet title="島のみんな" onClose={p.close}>
      <p className="g-lead">島のみんなで作った料理 {total.toLocaleString("ja-JP")}皿</p>
      <h3 className="g-h3">建物の予定地</h3>
      <ul className="g-list" ref={list}>
        {PLOTS.map((pl: Plot) => {
          const country = countryNameBySlug(pl.country)?.name ?? "";
          const href = travelHref(pl.country);
          return (
            <li key={pl.id} data-plot={pl.id} className={focus === pl.id ? "g-row is-focus" : "g-row"}>
              <div className="g-row-main">
                <b className="g-name">
                  {pl.name}
                  {open(pl) && <span className="g-tag">建った</span>}
                </b>
                <QuestProgress p={p} pl={pl} />
                <span className="g-links">
                  <a className="g-link" href={`https://www.youtube.com/watch?v=${pl.seen.videoId}`} target="_blank" rel="noopener noreferrer">
                    見た日の配信
                  </a>
                  {country && (
                    <a
                      className="g-link"
                      href={href}
                      onClick={(e) => {
                        e.preventDefault();
                        p.leave(href);
                      }}
                    >
                      {country}のこと
                    </a>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      <h3 className="g-h3">かまど</h3>
      <ul className="g-list">
        {STOVES.map((s) => (
          <li key={s.id} className={open(s) ? "g-row" : "g-row is-closed"}>
            <div className="g-row-main">
              <b className="g-name">
                {s.name}
                {open(s) && <span className="g-tag">使える</span>}
              </b>
              <Progress p={p} u={s} />
            </div>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/**
 * **建った建物の板。** 島の上の建物を押すと、そこまで歩いて開く（G-37）。
 * 名前と、記事があれば「記事を読む」だけ。記事がまだ無い建物にはリンクを置かない
 * （`Plot.article`。値は運営が記事を書いた日に入れる）
 */
export function LandmarkSheet({ id, close, leave }: { id: string; close: () => void; leave: (href: string) => void }) {
  const pl = PLOTS.find((x) => x.id === id);
  if (!pl) return null;
  const country = countryNameBySlug(pl.country)?.name ?? "";
  const article = pl.article;
  return (
    <Sheet title={pl.name} onClose={close}>
      {country && <p className="g-lead">{country}で見た建物</p>}
      <span className="g-links g-landmark">
        {article && (
          <a
            className="g-link"
            href={article}
            onClick={(e) => {
              e.preventDefault();
              leave(article);
            }}
          >
            記事を読む
          </a>
        )}
        <a className="g-link" href={`https://www.youtube.com/watch?v=${pl.seen.videoId}`} target="_blank" rel="noopener noreferrer">
          見た日の配信
        </a>
      </span>
    </Sheet>
  );
}
