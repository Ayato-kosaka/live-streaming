"use client";

/**
 * **おつかい鶏**（野鳥冒険。G-111・G-120）。島で開いたおつかい鶏の数だけ、同時におつかいに出せる（同時の枠は持たない。
 * 鶏2羽なら2件）。鶏ごとに1枚の札: 空いている（「おねがいする」）・出かけている（乗り物の帯と残り時間・時短）・
 * 帰ってきた（「おみやげを受け取る」）。口に送るのは「どの鶏に・どの長さ」だけ（`errand.start` の `hen`）。
 * 口の互換の欄（`Me.errand`）は読まない（鶏ごとの `Me.hens` が正）。
 *
 * 行ける冒険の長さは野鳥冒険のレベルで増える（G-111）。届かない長さも並べ、「野鳥冒険 Lv.N で行けます」と出す。
 * 待ち時間はレベルの時短つき（`errandMinutes`）。鶏は長さごとの乗り物（トラム・ミニバス・長距離バス。`rides.ts`）で出かけ、
 * 出発（乗り込んで走り去る）・留守（帯の上を行って帰ってくる）・帰着（停まって降りる）を動きで見せる。
 *
 * **持ち帰る材料の数・コインの幅は出さない**（decisions2 1-8）。出すのは長さの名前・かかる時間と、
 * 「なにを持って帰るかは、帰ってきてのお楽しみ」の1行。まだ来ていない鶏は、次の1羽だけ島クエストの帯を出す
 */

import { useEffect, useState } from "react";
import { ERRAND_TIERS, HENS, errandLevel, errandMinutes, findErrand, findRare, hobbyLevel, materialKey, questTotal, type ErrandJob, type MaterialId } from "@/content/game";
import { UI_ART, gameSize } from "./art";
import Skip from "./Skip";
import { FIRST_ERRAND } from "./tutorial";
import Icon from "@/components/ui/IconCore";
import { Panel } from "./Help";
import { Lock } from "./ShopSheet";
import { Bar, Coin, Go, Pic, useClock, type Play } from "./ui";
import { HELP, HEN_NAME, NAMES, TIER_MARK, itemOf, leftWord, minutesWord, tierName } from "./words";
import RideArt from "./Ride";
import { rideOf } from "./rides";

/** 出発の場面の長さ（ミリ秒。`ride.css` の rd-leave が終わるまで） */
const DEPART_MS = 2700;
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** 鶏の名前（はじめの鶏・2羽目の鶏…） */
const henName = (id: string) => HENS.find((h) => h.id === id)?.name ?? HEN_NAME;

/** 留守の帯（島 → 冒険の先 → 島）。半分までは行き、そのあとは帰り */
function Trip({ job, left }: { job: ErrandJob; left: number }) {
  const span = (findErrand(job.tier)?.minutes ?? 15) * 60_000;
  const done = Math.min(1, Math.max(0, 1 - left / span));
  const back = done > 0.5;
  /* 両端の丸（島・冒険の先）に重ならないよう、帯の 12%〜88% を行き来する */
  const at = 12 + (back ? (1 - done) * 2 : done * 2) * 76;
  return (
    <div className="rd-trip" aria-hidden="true">
      <div className="rd-track">
        <i className="rd-end is-home">
          <svg viewBox="0 0 14 14">
            <path d="M2 7 L7 2.5 L12 7 V12 H2 Z" fill="#d9614c" stroke="#6d4a2a" strokeWidth="1.2" strokeLinejoin="round" />
            <circle cx="7" cy="8.5" r="1.6" fill="#6d4a2a" />
          </svg>
        </i>
        <i className="rd-end is-far">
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
  );
}

export default function ErrandSheet({ p }: { p: Play }) {
  const t = useClock(p.now);
  const [haul, setHaul] = useState<{ cards: MaterialId[]; coins: number; rare?: string } | null>(null);
  /** 冒険の長さを選んでいる鶏 */
  const [pick, setPick] = useState<string | null>(null);
  /** いま出発した（出発の場面を出している）おつかいの長さ */
  const [leaving, setLeaving] = useState<string | null>(null);
  useEffect(() => {
    if (!leaving) return;
    const id = window.setTimeout(() => setLeaving(null), DEPART_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);
  const me = p.me;
  const level = hobbyLevel("errand", me.xp?.errand ?? 0);
  const hens = HENS.filter((h) => h.id in (me.hens ?? {}));
  const guide = p.step?.id === "errand";
  const firstIdle = hens.find((h) => !me.hens[h.id])?.id;

  if (haul) {
    /* 持ち帰ったもの。同じ素材はまとめて数で出す */
    const counts = new Map<MaterialId, number>();
    for (const c of haul.cards) counts.set(c, (counts.get(c) ?? 0) + 1);
    const rare = haul.rare ? findRare(haul.rare) : undefined;
    return (
      <Panel title={NAMES.errand} help={HELP.errand} onClose={p.close}>
        <div className="g-haul">
          <img className="g-bird" src={UI_ART.birdPerch} alt="" width={96} height={96} />
          <p className="g-lead">{rare ? "めずらしいものを見つけて帰ってきたよ！" : "おみやげを持って帰ってきたよ"}</p>
          {rare && (
            /* めずらしい品（G-99）。持ち帰った瞬間がいちばんうれしいので、素材より先に大きく出す */
            <div className="g-haul-rare">
              <span className="g-haul-rare-tag">めずらしい品</span>
              <img src={gameSize(rare.art)?.src ?? ""} alt="" width={88} height={88} />
              <b className="g-haul-rare-name">{rare.name}</b>
              <span className="g-haul-rare-sub">{NAMES.wear}で手に持てるよ</span>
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
            もどる
          </Go>
        </div>
      </Panel>
    );
  }

  if (pick && !me.hens[pick]) {
    return (
      <Panel title="どこへ行く？" help={HELP.errand} helpName={NAMES.errand} onClose={() => setPick(null)}>
        {/* めずらしい品（G-99）の手がかりを1つ。遠いほど出やすい。確率の数は出さない */}
        <p className="gp-lead">なにを持って帰るかは、帰ってきてのお楽しみ。遠くへ行くほど、めずらしい品に出会えるかも。</p>
        <ul className="g-list">
          {ERRAND_TIERS.map((tier) => {
            const need = errandLevel(tier.id);
            const open = level >= need;
            return (
              <li key={tier.id} className={open ? `g-row gp-tier-row is-${tier.id}` : `g-row gp-tier-row gp-locked is-${tier.id}`}>
                <span className="rd-row-pic">
                  <RideArt tier={tier.id} w={68} />
                  <i className="gp-tier">{TIER_MARK[tier.id]}</i>
                  {!open && <Lock />}
                </span>
                <div className="g-row-main">
                  <b className="g-name">{tier.name}</b>
                  {open ? (
                    <span className="g-sub gp-time">
                      {rideOf(tier.id).name}で
                      <span className="rd-when">
                        <Icon name="clock" size={15} />
                        {minutesWord(errandMinutes(tier.id, level))}
                      </span>
                    </span>
                  ) : (
                    <span className="gp-gate">
                      <span>野鳥冒険 Lv.{need} で行けます</span>
                    </span>
                  )}
                </div>
                {open && (
                  <Go
                    disabled={p.busy}
                    /* 案内は、はじめのジュエルで払いきれる、いちばん短いおつかいを指す */
                    guide={guide && tier.id === FIRST_ERRAND.id}
                    onClick={async () => {
                      const r = await p.act({ type: "errand.start", tier: tier.id, hen: pick });
                      if (r.ok) {
                        if (!reducedMotion()) setLeaving(tier.id);
                        setPick(null);
                        p.say(`野鳥が${rideOf(tier.id).name}で${tier.name}に出かけたよ`);
                      }
                    }}
                  >
                    おねがいする
                  </Go>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>
    );
  }

  /* まだ来ていない鶏は、次の1羽だけ島クエストの帯を出す（かまど・畑と同じ形） */
  const next = HENS.find((h) => !(h.id in (me.hens ?? {})));
  const nextQ = next && p.island ? questTotal(next, p.island) : null;
  return (
    <Panel title={NAMES.errand} help={HELP.errand} onClose={p.close}>
      {leaving && (
        <div className="rd-stage" data-phase="depart" aria-hidden="true">
          <i className="rd-stop" />
          <img className="rd-bird" src={UI_ART.birdPerch} alt="" width={44} height={44} />
          <div className="rd-car">
            <RideArt tier={leaving} rider w={132} />
          </div>
        </div>
      )}
      <ul className="g-list">
        {hens.map((h) => {
          const job = me.hens[h.id];
          if (!job) {
            return (
              <li key={h.id} className="g-row">
                <img className="g-bird-s" src={UI_ART.birdPerch} alt="" width={44} height={44} />
                <div className="g-row-main">
                  <b className="g-name">{h.name}</b>
                  <span className="g-sub">空いています</span>
                </div>
                <Go disabled={p.busy} guide={guide && h.id === firstIdle} onClick={() => setPick(h.id)}>
                  おねがいする
                </Go>
              </li>
            );
          }
          const left = job.endsAt - t;
          if (left > 0) {
            return (
              <li key={h.id} className="g-row is-busy gh-hen">
                <div className="g-row-main">
                  <b className="g-name">{h.name}</b>
                  <span className="g-sub">
                    {rideOf(job.tier).name}で{tierName(job.tier)}・{leftWord(left)}
                  </span>
                  <Trip job={job} left={left} />
                  <Skip p={p} job={h.id} left={left} first="すぐ帰ってきてもらう" />
                </div>
              </li>
            );
          }
          return (
            <li key={h.id} className="g-row is-done">
              <span className="rd-row-pic">
                <RideArt tier={job.tier} rider w={68} />
              </span>
              <div className="g-row-main">
                <b className="g-name">{h.name}</b>
                <span className="g-sub">{tierName(job.tier)}から帰ってきたよ</span>
              </div>
              <Go
                tone="gold"
                disabled={p.busy}
                onClick={async () => {
                  const r = await p.act({ type: "errand.collect", hen: h.id });
                  if (r.ok && r.got) setHaul({ cards: r.got.cards ?? [], coins: r.got.coins ?? 0, rare: r.got.rare });
                }}
              >
                受け取る
              </Go>
            </li>
          );
        })}
        {next && (
          <li className="g-row is-closed">
            <img className="g-bird-s is-dim" src={UI_ART.birdPerch} alt="" width={44} height={44} />
            <div className="g-row-main">
              <b className="g-name">{henName(next.id)}</b>
              {nextQ && (
                <>
                  <span className="g-sub">島のみんなで あと {Math.max(0, nextQ.need - nextQ.have).toLocaleString("ja-JP")} 集めると来ます</span>
                  <Bar have={nextQ.have} need={nextQ.need} />
                </>
              )}
            </div>
          </li>
        )}
      </ul>
    </Panel>
  );
}
