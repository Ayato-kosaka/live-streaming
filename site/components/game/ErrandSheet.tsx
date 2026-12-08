"use client";

/**
 * **小鳥のおつかい。** 同時に1つ。選ぶのは長さだけで、行き先は選ばない（`ERRAND_TIERS`）。
 * 持ち帰るものは口が決める。ここは帰ってきたあとに、受け取ったものを並べるだけ。
 */

import { useState } from "react";
import { ERRAND_TIERS, materialKey, type MaterialId } from "@/content/game";
import { UI_ART } from "./art";
import Skip from "./Skip";
import { FIRST_ERRAND } from "./tutorial";
import { Coin, Go, Pic, Sheet, useClock, type Play } from "./ui";
import { itemOf, leftWord, minutesWord, tierName } from "./words";

export default function ErrandSheet({ p }: { p: Play }) {
  const t = useClock(p.now);
  const [haul, setHaul] = useState<{ cards: MaterialId[]; coins: number } | null>(null);
  const job = p.me.errand;

  let body;
  if (haul) {
    /* 持ち帰ったもの。同じ素材はまとめて数で出す */
    const counts = new Map<MaterialId, number>();
    for (const c of haul.cards) counts.set(c, (counts.get(c) ?? 0) + 1);
    body = (
      <div className="g-haul">
        <img className="g-bird" src={UI_ART.birdPerch} alt="" width={96} height={96} />
        <p className="g-lead">おみやげを持って帰ってきたよ</p>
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
          また頼む
        </Go>
      </div>
    );
  } else if (!job) {
    body = (
      <ul className="g-list">
        {ERRAND_TIERS.map((tier) => (
          <li key={tier.id} className="g-row">
            <img className="g-bird-s" src={UI_ART.birdPerch} alt="" width={44} height={44} />
            <div className="g-row-main">
              <b className="g-name">{tier.name}</b>
              <span className="g-sub">
                {minutesWord(tier.minutes)}・素材 {tier.cards}つ・コイン {tier.coins[0]}〜{tier.coins[1]}
              </span>
            </div>
            <Go
              disabled={p.busy}
              /* 案内は、はじめのジュエルで払いきれる、いちばん短いおつかいを指す */
              guide={p.step?.id === "errand" && tier.id === FIRST_ERRAND.id}
              onClick={async () => {
                const r = await p.act({ type: "errand.start", tier: tier.id });
                if (r.ok) p.say(`小鳥が${tier.name}へ飛んでいったよ`);
              }}
            >
              頼む
            </Go>
          </li>
        ))}
      </ul>
    );
  } else {
    const left = job.endsAt - t;
    body =
      left > 0 ? (
        <div className="g-away">
          <img className="g-bird" src={UI_ART.birdFly} alt="" width={96} height={96} />
          <p className="g-lead">{tierName(job.tier)}へ おつかい中</p>
          <p className="g-time">{leftWord(left)}</p>
          <Skip p={p} job="errand" left={left} first="すぐ帰ってきてもらう" />
        </div>
      ) : (
        <div className="g-away">
          <img className="g-bird" src={UI_ART.birdPerch} alt="" width={96} height={96} />
          <p className="g-lead">{tierName(job.tier)}から帰ってきたよ</p>
          <Go
            tone="gold"
            disabled={p.busy}
            onClick={async () => {
              const r = await p.act({ type: "errand.collect" });
              if (r.ok && r.got) setHaul({ cards: r.got.cards ?? [], coins: r.got.coins ?? 0 });
            }}
          >
            受け取る
          </Go>
        </div>
      );
  }

  return (
    <Sheet title="小鳥のおつかい" onClose={p.close}>
      {body}
    </Sheet>
  );
}
