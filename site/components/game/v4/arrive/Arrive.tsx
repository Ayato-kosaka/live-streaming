"use client";

/**
 * **「島を歩く」を押してから島に着くまでの場面。**（決定の記録 0109・`docs/island-game-v4-screens.md` VU-68〜VU-70）
 *
 * 雪のバルカンを、あやとと本人を窓に乗せたバスが走る。山・街・林・道が別々の速さで流れ、旅した街が順に通る。
 * 着いたら、バスの窓へ寄りながら夜が明けて、島が現れる。
 *
 * ## 止まらないための作り
 *
 * このあいだ、同じページの主の処理は島を組み立てていて、何百ミリ秒も空かないことがある。だから
 * - **動きは全部 `arrive.css` の `transform` と `opacity` だけ**（合成の側で動き、主の処理が詰まっても続く）。
 *   JS で1コマずつ動かさない。街の順・一言の入れ替えも、CSS の遅れ（`animation-delay`）で決めておく
 * - 絵が届く前でも、空・雪・道・バスの形は CSS の色で在る
 * - 端末の設定が「動きを減らす」か、前に落ちた端末（`guard.ts` の段 1 から）は、動かない1枚と進みの帯だけ
 *
 * 進みの帯は本当の進み（`p`。`GameLive` が束・描き手・絵の届きから出す）に合わせ、間は少しずつ進む。
 */

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { useLayer4 } from "../ui/layer4";
import { AYATO_ASPECT, AYATO_SRC } from "@/lib/ayatoArt";
import { charImg } from "@/lib/charImg";
import { UI } from "@/content/voice";
import { artOf, BIRD_SRC, dayOf, rideOf, turnNext, turnNow } from "./legs";
import { seatOf, type Rider } from "./hero";
import "./arrive.css";

/** 街1つが窓の外に居る長さ（秒）。1周は街の数だけ（`arrive.css` の `ar-pass`・`ar-word` の割合と組） */
const LEG_S = 7;
/** 最初の街は、もう見えているところから始める（秒） */
const LEAD_S = 3.1;
/** バスの窓の横 ÷ 縦（`arrive.css` の `.ar-window` と組） */
const WINDOW_AR = 1.25;

type Props = {
  /** 本当の進み（0〜1） */
  p: number;
  /** 着いた（島が現れる動きに入る） */
  out: boolean;
  /** 動かない1枚にする（段 1 から） */
  still: boolean;
  /** 弱い端末（こまの数を落とし、雪を降らせない） */
  weak: boolean;
  /** 本人の姿（無ければあやと） */
  hero: Rider | null;
  /** 長くかかっている（戻り口を出す） */
  late: boolean;
  onRetry: () => void;
  onBack: () => void;
};

/** 窓の中の1人 */
function Sit({ who, cx, share, onBad }: { who: Rider | null; cx: number; share: number; onBad?: () => void }) {
  const s = seatOf(who?.box ?? [0, 0, 1, 1, AYATO_ASPECT], WINDOW_AR, cx, share);
  return (
    <span className="ar-hero">
      <img
        src={who ? charImg(who.id, 256) : AYATO_SRC}
        alt=""
        draggable={false}
        style={{ left: `${s.left}%`, top: `${s.top}%`, width: `${s.width}%`, height: `${s.height}%` }}
        /* 代わりの絵も読めないときは、割れた印を出さずに空けておく（VU-91） */
        onError={(e) => {
          e.currentTarget.style.visibility = "hidden";
          onBad?.();
        }}
      />
    </span>
  );
}

/** 乗っている人。描いたキャラクターを持つ人は、あやとと並んで乗る。絵が読めなければ、あやとだけ */
function Riders({ who }: { who: Rider | null }) {
  const [bad, setBad] = useState(false);
  if (!who || bad) return <Sit who={null} cx={0.5} share={0.9} />;
  return (
    <>
      <Sit who={null} cx={0.29} share={0.58} />
      <Sit who={who} cx={0.7} share={0.6} onBad={() => setBad(true)} />
    </>
  );
}

export default function Arrive({ p, out, still, weak, hero, late, onRetry, onBack }: Props) {
  const [ride] = useState(() => rideOf(turnNow()));
  const [who] = useState(hero);
  /* 島が現れ始めるまでは、物語の会話も、思い出の1枚も始めない（場面の裏で始まっていた） */
  useLayer4(out ? null : "arrive");
  /** 街の絵は、はじめは2つだけ読む（残りは先へ進んでから。ひと目で終わる待ちに6枚を運ばせない） */
  const [upto, setUpto] = useState(2);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    turnNext();
    if (still) return;
    const t = window.setInterval(() => setUpto((n) => Math.min(n + 1, ride.length)), LEG_S * 600);
    return () => window.clearInterval(t);
  }, [still, ride.length]);
  useEffect(() => {
    if (late) first.current?.focus({ preventScroll: true });
  }, [late]);

  const legs = still ? ride.slice(0, 1) : ride;
  const cycle = { "--cycle": `${LEG_S * ride.length}s` } as CSSProperties;
  const at = (i: number) => ({ "--at": `${(i * LEG_S - LEAD_S).toFixed(1)}s` }) as CSSProperties;

  return (
    <div className="ar" data-out={out ? "1" : undefined} data-still={still ? "1" : undefined} data-weak={weak ? "1" : undefined} style={cycle}>
      <div className="ar-stage" aria-hidden="true">
        <div className="ar-sky" />
        <div className="ar-day" style={{ opacity: Math.max(0, Math.min(1, (p - 0.25) / 0.75)) }} />
        <div className="ar-sun" />
        <div className="ar-far">
          <i />
          <i />
        </div>
        {legs.map(({ leg }, i) =>
          i < upto ? (
            <div key={leg.id} className="ar-city" style={{ ...at(i), backgroundImage: `url(${artOf(leg.id)})` }} />
          ) : null,
        )}
        <div className="ar-field" />
        <div className="ar-mid">
          <i />
          <i />
        </div>
        <div className="ar-road">
          <i />
        </div>

        <div className="ar-bus">
          <span className="ar-shade" />
          <span className="ar-puff" />
          <span className="ar-puff" />
          <span className="ar-puff" />
          <div className="ar-bob">
            <span className="ar-shape" />
            <div className="ar-window">
              <span className="ar-seat" />
              <span className="ar-seat" />
              <Riders who={who} />
              <span className="ar-glass" />
            </div>
            <span className="ar-body" />
          </div>
          <span className="ar-wheel is-rear" />
          <span className="ar-wheel is-front" />
        </div>
        <div className="ar-bird">
          <span style={{ backgroundImage: `url(${BIRD_SRC})` }} />
        </div>
        <div className="ar-near">
          <i>
            <b />
            <b />
            <b />
            <u />
          </i>
          <i>
            <b />
            <b />
            <b />
            <u />
          </i>
        </div>
        <div className="ar-snow" />
      </div>

      <div className="ar-words" aria-hidden="true">
        {legs.map(({ leg, word }, i) => (
          <div key={leg.id} className="ar-word" style={at(i)}>
            <span className="ar-word-date">
              {dayOf(word.date)}
              <i />
              {leg.country}
            </span>
            <b className="ar-word-city">{leg.city}</b>
            <span className="ar-word-say">
              「
              {word.text.split("|").map((s, k) => (
                <Fragment key={k}>
                  {k > 0 && <wbr />}
                  {s}
                </Fragment>
              ))}
              」
            </span>
          </div>
        ))}
      </div>

      <div className="ar-low">
        {late && (
          <div className="ar-late" data-layer="arrive" role="alertdialog" aria-label={UI.arriveLate}>
            <p>{UI.arriveLate}</p>
            <button type="button" className="is-main" ref={first} onClick={onRetry}>
              {UI.arriveRetry}
            </button>
            <button type="button" onClick={onBack}>
              {UI.arriveBack}
            </button>
          </div>
        )}
        <div className="ar-route" aria-hidden="true">
          <span className="ar-route-line" />
          <span className="ar-route-run" style={{ transform: `translateX(${(p >= 1 ? 88 : Math.max(0.03, p) * 78).toFixed(1)}%)` }}>
            <span className="ar-route-creep">
              <span className="ar-route-bus" />
            </span>
          </span>
          <span className="ar-route-isle" />
        </div>
        {!late && (
          <p className="ar-cap" aria-hidden="true">
            {UI.arriveCap}
          </p>
        )}
      </div>
      <div className="ar-flash" aria-hidden="true" />
    </div>
  );
}
