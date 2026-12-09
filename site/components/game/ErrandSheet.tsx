"use client";

/**
 * **小鳥のおつかい。** 同時に1つ。選ぶのは冒険の長さ（小冒険・中冒険・大冒険。`ERRAND_TIERS`）だけ。
 * 持ち帰るものは口が決める。ここは帰ってきたあとに、受け取ったものを並べるだけ。
 *
 * **持ち帰る材料の数・コインの幅は出さない**（decisions2 1-8。仕様の数）。出すのは長さの名前・かかる時間と、
 * 「なにを持って帰るかは、帰ってきてのお楽しみ」の1行。見出しの右に「？」（`HELP.errand`）。
 */

import { useState } from "react";
import { ERRAND_TIERS, findRare, materialKey, type MaterialId } from "@/content/game";
import { UI_ART, gameSize } from "./art";
import Skip from "./Skip";
import { FIRST_ERRAND } from "./tutorial";
import Icon from "@/components/ui/IconCore";
import { Panel } from "./Help";
import { Coin, Go, Pic, useClock, type Play } from "./ui";
import { HELP, NAMES, TIER_MARK, itemOf, leftWord, minutesWord, tierName } from "./words";


export default function ErrandSheet({ p }: { p: Play }) {
  const t = useClock(p.now);
  const [haul, setHaul] = useState<{ cards: MaterialId[]; coins: number; rare?: string } | null>(null);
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
            <span className="g-haul-rare-sub">きせかえ小屋で身に付けられるよ</span>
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
      <p className="gp-lead">なにを持って帰るかは、帰ってきてのお楽しみ。</p>
      <ul className="g-list">
        {ERRAND_TIERS.map((tier) => (
          <li key={tier.id} className={`g-row gp-tier-row is-${tier.id}`}>
            <span className="gp-need-pic is-big">
              <img src={UI_ART.birdPerch} alt="" width={48} height={48} />
              <i className="gp-tier">{TIER_MARK[tier.id]}</i>
            </span>
            <div className="g-row-main">
              <b className="g-name">{tier.name}</b>
              <span className="g-sub gp-time">
                <Icon name="clock" size={15} />
                {minutesWord(tier.minutes)}
              </span>
            </div>
            <Go
              disabled={p.busy}
              /* 案内は、はじめのジュエルで払いきれる、いちばん短いおつかいを指す */
              guide={p.step?.id === "errand" && tier.id === FIRST_ERRAND.id}
              onClick={async () => {
                const r = await p.act({ type: "errand.start", tier: tier.id });
                if (r.ok) p.say(`小鳥が${tier.name}に出かけたよ`);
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
    body =
      left > 0 ? (
        <div className="g-away">
          <img className="g-bird" src={UI_ART.birdFly} alt="" width={96} height={96} />
          <p className="g-lead">{tierName(job.tier)}に出かけているよ</p>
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
              if (r.ok && r.got) setHaul({ cards: r.got.cards ?? [], coins: r.got.coins ?? 0, rare: r.got.rare });
            }}
          >
            受け取る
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
