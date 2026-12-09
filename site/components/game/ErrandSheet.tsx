"use client";

/**
 * **小鳥のおつかい。** 同時に1つ。選ぶのは冒険の長さ（小冒険・中冒険・大冒険。`ERRAND_TIERS`）だけ。
 * 小鳥は長さごとの乗り物（トラム・ミニバス・長距離バス。`rides.ts`）で出かける。出発（乗り込んで走り去る）・
 * 留守（帯の上を行って帰ってくる）・帰着（停まって降りる）を動きで見せる（`Ride.tsx`・`ride.css`）。
 * 持ち帰るものは口が決める。ここは帰ってきたあとに、受け取ったものを並べるだけ。
 *
 * **持ち帰る材料の数・コインの幅は出さない**（decisions2 1-8。仕様の数）。出すのは長さの名前・かかる時間と、
 * 「なにを持って帰るかは、帰ってきてのお楽しみ」の1行。見出しの右に「？」（`HELP.errand`）。
 */

import { useEffect, useState } from "react";
import { ERRAND_TIERS, findRare, materialKey, type MaterialId } from "@/content/game";
import { UI_ART, gameSize } from "./art";
import Skip from "./Skip";
import { FIRST_ERRAND } from "./tutorial";
import Icon from "@/components/ui/IconCore";
import { Panel } from "./Help";
import { Coin, Go, Pic, useClock, type Play } from "./ui";
import { HELP, NAMES, TIER_MARK, itemOf, leftWord, minutesWord, tierName } from "./words";
import RideArt from "./Ride";
import { rideOf } from "./rides";

/** 出発の場面の長さ（ミリ秒。`ride.css` の rd-leave が終わるまで） */
const DEPART_MS = 2700;
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;


export default function ErrandSheet({ p }: { p: Play }) {
  const t = useClock(p.now);
  const [haul, setHaul] = useState<{ cards: MaterialId[]; coins: number; rare?: string } | null>(null);
  /** いま出発した（出発の場面を出している）おつかいの長さ */
  const [leaving, setLeaving] = useState<string | null>(null);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => setLeaving(null), DEPART_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);
  const job = p.me.errand;

  let body;
  if (haul) {
    /* 持ち帰ったもの。同じ素材はまとめて数で出す */
    const counts = new Map<MaterialId, number>();
    for (const c of haul.cards) counts.set(c, (counts.get(c) ?? 0) + 1);
    const rare = haul.rare ? findRare(haul.rare) : undefined;
    body = (
      <div className="g-haul">
        <img className="g-bird" src={UI_ART.birdPerch} alt="" width={96} height={96} />
        <p className="g-lead">{rare ? "めずらしいものを見つけて帰ってきたよ！" : "おみやげを持って帰ってきたよ"}</p>
        {rare && (
          /* めずらしい品（G-99）。持ち帰った瞬間がいちばんうれしいので、素材より先に大きく出す */
          <div className="g-haul-rare">
            <span className="g-haul-rare-tag">めずらしい品</span>
            <img src={gameSize(rare.art)?.src ?? ""} alt="" width={88} height={88} />
            <b className="g-haul-rare-name">{rare.name}</b>
            <span className="g-haul-rare-sub">{NAMES.wear}で身に付けられるよ</span>
          </div>
        )}
        <ul className="g-grid">
          {[...counts].map(([id, n]) => {
            const it = itemOf(materialKey(id));
            return (
              <li key={id} className="g-cell">
                <Pic src={it.img} size={40} />
                <span className="g-cell-name">{it.name}</span>
                <b className="g-count">×{n}</b>
              </li>
            );
          })}
          <li className="g-cell">
            <Coin n={haul.coins} size={26} />
          </li>
        </ul>
        <Go tone="main" onClick={() => setHaul(null)}>
          もう一度おねがいする
        </Go>
      </div>
    );
  } else if (!job) {
    body = (
      <>
      {/* めずらしい品（G-99）の手がかりを1つ。遠いほど出やすい（RARE_CHANCE は 大＞中＞小）。確率の数は出さない */}
      <p className="gp-lead">なにを持って帰るかは、帰ってきてのお楽しみ。遠くへ行くほど、めずらしい品に出会えるかも。</p>
      <ul className="g-list">
        {ERRAND_TIERS.map((tier) => (
          <li key={tier.id} className={`g-row gp-tier-row is-${tier.id}`}>
            <span className="rd-row-pic">
              <RideArt tier={tier.id} w={68} />
              <i className="gp-tier">{TIER_MARK[tier.id]}</i>
            </span>
            <div className="g-row-main">
              <b className="g-name">{tier.name}</b>
              <span className="g-sub gp-time">
                {rideOf(tier.id).name}で
                <span className="rd-when">
                  <Icon name="clock" size={15} />
                  {minutesWord(tier.minutes)}
                </span>
              </span>
            </div>
            <Go
              disabled={p.busy}
              /* 案内は、はじめのジュエルで払いきれる、いちばん短いおつかいを指す */
              guide={p.step?.id === "errand" && tier.id === FIRST_ERRAND.id}
              onClick={async () => {
                const r = await p.act({ type: "errand.start", tier: tier.id });
                if (r.ok) {
                  if (!reducedMotion()) setLeaving(tier.id);
                  p.say(`小鳥が${rideOf(tier.id).name}で${tier.name}に出かけたよ`);
                }
              }}
            >
              おねがいする
            </Go>
          </li>
        ))}
      </ul>
      </>
    );
  } else {
    const left = job.endsAt - t;
    const ride = rideOf(job.tier);
    const span = (ERRAND_TIERS.find((x) => x.id === job.tier)?.minutes ?? 15) * 60_000;
    /* 行って帰ってくる: 半分までは行き（右向き）、そのあとは帰り（左向き） */
    const done = Math.min(1, Math.max(0, 1 - left / span));
    const back = done > 0.5;
    /* 両端の丸（島・冒険の先）に重ならないよう、帯の 12%〜88% を行き来する */
    const at = 12 + (back ? (1 - done) * 2 : done * 2) * 76;
    body =
      left > 0 ? (
        <div className="g-away">
          {leaving === job.tier ? (
            <div className="rd-stage" data-phase="depart" aria-hidden="true">
              <i className="rd-stop" />
              <img className="rd-bird" src={UI_ART.birdPerch} alt="" width={44} height={44} />
              <div className="rd-car">
                <RideArt tier={job.tier} rider w={132} />
              </div>
            </div>
          ) : (
            <div className="rd-trip" aria-hidden="true">
              <div className="rd-track">
                <i className="rd-end is-home">
                  {/* 島（小鳥の家） */}
                  <svg viewBox="0 0 14 14">
                    <path d="M2 7 L7 2.5 L12 7 V12 H2 Z" fill="#d9614c" stroke="#6d4a2a" strokeWidth="1.2" strokeLinejoin="round" />
                    <circle cx="7" cy="8.5" r="1.6" fill="#6d4a2a" />
                  </svg>
                </i>
                <i className="rd-end is-far">
                  {/* 冒険の先（山） */}
                  <svg viewBox="0 0 14 14">
                    <path d="M1.5 12 L5.5 5 L8 8.5 L9.8 6 L12.5 12 Z" fill="#5f9a6a" stroke="#3f5f43" strokeWidth="1.1" strokeLinejoin="round" />
                    <path d="M5.5 5 L4.4 7 L6.6 7 Z" fill="#fffdf6" />
                  </svg>
                </i>
                <div className={back ? "rd-mini is-back" : "rd-mini"} style={{ left: `${at}%` }}>
                  <RideArt tier={job.tier} rider w={64} />
                </div>
              </div>
            </div>
          )}
          <p className="g-lead">
            {ride.name}で、{tierName(job.tier)}に出かけているよ
          </p>
          <p className="g-time">{leftWord(left)}</p>
          <Skip p={p} job="errand" left={left} first="すぐ帰ってきてもらう" />
        </div>
      ) : (
        <div className="g-away">
          <div className="rd-stage" data-phase="arrive" aria-hidden="true">
            <i className="rd-stop" />
            <span className="rd-say">ただいま！</span>
            <img className="rd-bird" src={UI_ART.birdPerch} alt="" width={44} height={44} />
            <div className="rd-car">
              <RideArt tier={job.tier} rider w={132} />
            </div>
          </div>
          <p className="g-lead">
            {ride.name}で、{tierName(job.tier)}から帰ってきたよ
          </p>
          <Go
            tone="gold"
            disabled={p.busy}
            onClick={async () => {
              const r = await p.act({ type: "errand.collect" });
              if (r.ok && r.got) setHaul({ cards: r.got.cards ?? [], coins: r.got.coins ?? 0, rare: r.got.rare });
            }}
          >
            おみやげを受け取る
          </Go>
        </div>
      );
  }

  return (
    <Panel title={NAMES.errand} help={HELP.errand} onClose={p.close}>
      {body}
    </Panel>
  );
}
