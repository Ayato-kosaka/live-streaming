"use client";

/**
 * **旅に発つ短い場面。**（決まりと寸法は `scene.ts`、いつ出して消すかは `useDepart.tsx`、動きは `depart.css`）
 *
 * 乗り場から、選んだ乗り物で街へ。バスは止まった所に描き、島の乗り場・道・街を横へ流す（カメラが乗り物を追う）。
 * 街に着いたら、買ったものを荷物で送り、白い光のあとに島へ戻る。絵は、島に着くまでの場面（`../arrive/`）と乗り場の画面の物を使う。
 */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { AYATO_ASPECT, AYATO_SRC } from "@/lib/ayatoArt";
import { charImg } from "@/lib/charImg";
import { artOf, LEGS } from "../arrive/legs";
import type { Rider } from "../arrive/hero";
import { rideArt4 } from "../screens/place/look4";
import { placeArt4 } from "../screens/table4";
import { InnerBack4 } from "../ui/inner4";
import { useReading4 } from "../ui/layer4";
import type { Ride4 } from "../api4";
import { CARS } from "./scene";
import { Modal4 } from "../ui/modal4";
import "./depart.css";

/** 出かける先 */
export type Leave = { city: string; name: string; ride: Ride4; rideName: string };

/** 絵の中の描かれている範囲だけを枠に合わせて置く（余白のある絵でも、頭と足の位置がそろう） */
function Figure({ who, className }: { who: Rider | null; className: string }) {
  const [bad, setBad] = useState(false);
  const me = bad ? null : who;
  const [x, y, w, h, ar] = me?.box ?? [0, 0, 1, 1, AYATO_ASPECT];
  /* 枠は「描かれている範囲」の形。絵はその外の余白のぶんだけ大きく置く */
  const box = { "--fig": (w * ar) / h } as CSSProperties;
  return (
    <span className={className} style={box} data-self={me ? undefined : "ayato"}>
      <img
        key={me ? me.id : "ayato"}
        src={me ? charImg(me.id, 256) : AYATO_SRC}
        alt=""
        draggable={false}
        style={{ left: `${(-x / w) * 100}%`, top: `${(-y / h) * 100}%`, width: `${100 / w}%`, height: `${100 / h}%` }}
        /* 代わりの絵も読めないときは、割れた印を出さずに空けておく（VU-91） */
        onError={(e) => {
          e.currentTarget.style.visibility = "hidden";
          setBad(true);
        }}
      />
    </span>
  );
}

type Props = {
  to: Leave;
  /** 本人の姿（無ければあやと） */
  who: Rider | null;
  /** 消えていくところ */
  out: boolean;
  /** 動かない1枚にする */
  still: boolean;
  onSkip: () => void;
};

export default function Depart4({ to, who, out, still, onSkip }: Props) {
  const skip = useRef<HTMLButtonElement>(null);
  useReading4(!out);
  useEffect(() => skip.current?.focus({ preventScroll: true }), []);
  const car = CARS[to.ride];
  const art = car ? rideArt4(to.ride) : null;
  const leg = LEGS.find((l) => l.id === to.city);
  const stop = placeArt4("busstop");
  return createPortal(
    <div
      className="dp"
      data-out={out ? "1" : undefined}
      data-still={still ? "1" : undefined}
      data-ride={to.ride}
      data-depart={to.city}
      role="dialog"
      aria-modal="true"
      aria-label={`${to.name}へ出発`}
      onClick={onSkip}
    >
      <Modal4 />
      {/* 消え始めたら戻るの段を先に返す（下で乗り場の板が閉じる） */}
      {out ? null : <InnerBack4 onClose={onSkip} />}
      <div className="dp-stage" aria-hidden="true">
        <div className="dp-sky" />
        <div className="dp-far" />
        <div className="dp-field" />
        <div className="dp-world">
          {stop ? <img className="dp-stop" src={stop} alt="" onError={(e) => (e.currentTarget.style.visibility = "hidden")} /> : null}
          <i className="dp-fir" style={{ "--x": 0.86 } as CSSProperties} />
          <i className="dp-fir is-s" style={{ "--x": 1.12 } as CSSProperties} />
          <i className="dp-fir" style={{ "--x": 1.42 } as CSSProperties} />
          <i className="dp-fir is-s" style={{ "--x": 1.66 } as CSSProperties} />
          <span className="dp-city" style={{ backgroundImage: `url(${artOf(to.city)})` }} />
        </div>
        <div className="dp-road">
          <i />
        </div>
        {car && art ? (
          <div className="dp-car" style={{ "--wide": car.wide, "--tall": car.tall } as CSSProperties}>
            <span className="dp-under" />
            <span className="dp-puff" />
            <span className="dp-puff" />
            <span className="dp-puff" />
            <div className="dp-body">
              <img className="dp-car-art" src={art} alt="" draggable={false} onError={(e) => (e.currentTarget.style.visibility = "hidden")} style={{ clipPath: `inset(0 0 ${car.under}% 0)` }} />
              <span className="dp-seat" style={{ left: `${car.seat.x}%`, bottom: `${100 - car.seat.sill}%`, "--w": car.seat.w, "--up": car.seat.up } as CSSProperties}>
                <Figure who={who} className="dp-rider" />
              </span>
            </div>
            {car.wheels.x.map((x) => (
              <i key={x} className="dp-wheel" style={{ left: `${x}%`, top: `${car.wheels.y}%`, width: `${car.wheels.d}%` }} />
            ))}
          </div>
        ) : (
          <div className="dp-walk">
            <span className="dp-shade" />
            <Figure who={who} className="dp-walker" />
          </div>
        )}
        <div className="dp-near">
          <b />
          <b />
          <b />
          <b />
        </div>
      </div>
      <div className="dp-card" role="status">
        <small>
          {leg ? `${leg.country}・` : ""}
          {to.rideName}で
        </small>
        <b>{to.name}へ</b>
        <span className="dp-says">
          <span className="dp-say is-go">いってきます！</span>
          <span className="dp-say is-there">買ったものは、荷物で島へ</span>
        </span>
      </div>
      <button ref={skip} type="button" className="dp-skip">
        スキップ
      </button>
      <div className="dp-white" aria-hidden="true" />
    </div>,
    document.body,
  );
}
