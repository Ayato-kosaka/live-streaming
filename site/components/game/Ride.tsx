"use client";

/**
 * **おつかいの乗り物の絵（板の中）。** 絵の目録に鍵（`rides.ts` の `key`）の絵が届いていればそれを、
 * 届くまでは形の分かる簡単な描き（SVG）を出す。動きは `ride.css`（出発・留守・帰着）。
 *
 * 描きは右向き（前が右）。出発は右へ走り去り、帰着は左から来て停まる。
 * 字・ロゴは描かない（実在の会社に寄せない）。
 */

import { hasGameArt, gameSize, UI_ART } from "./art";
import { hex, rideOf } from "./rides";
import "./ride.css";

export default function RideArt({ tier, rider, w = 120 }: { tier: string; rider?: boolean; w?: number }) {
  const r = rideOf(tier);
  if (hasGameArt(r.key)) {
    const src = gameSize(r.key)?.src ?? "";
    return <img className="rd-img" src={src} alt="" width={w} height={Math.round(w * 0.55)} />;
  }
  const body = hex(r.body);
  const trim = hex(r.trim);
  const glass = "#cfe8f2";
  const dark = "#33302b";
  return (
    <svg className={`rd-svg is-${r.key}`} viewBox="0 0 120 66" width={w} height={Math.round((w * 66) / 120)} aria-hidden="true">
      {/* 小さな煙（後ろの排気口から。トラムは出さない） */}
      {r.key !== "errand-tram" && (
        <g className="rd-smoke">
          <circle cx="6" cy="50" r="4" />
          <circle cx="4" cy="46" r="5" />
          <circle cx="2" cy="42" r="6" />
        </g>
      )}
      <g className="rd-body">
        {r.key === "errand-tram" && (
          <>
            {/* 屋根の上の集電の腕 */}
            <path d="M58 13 L50 4 L70 4" fill="none" stroke={dark} strokeWidth="2" strokeLinejoin="round" />
            <rect x="6" y="13" width="108" height="38" rx="7" fill={body} stroke={dark} strokeWidth="2" />
            <rect x="6" y="38" width="108" height="6" fill={trim} />
            {[14, 32, 50, 68, 86].map((x) => (
              <rect key={x} x={x} y="19" width="13" height="13" rx="2.5" fill={glass} stroke={dark} strokeWidth="1.4" />
            ))}
            <path d="M103 19 h6 a2 2 0 0 1 2 2 v11 h-8 z" fill={glass} stroke={dark} strokeWidth="1.4" />
            <circle cx="111" cy="46" r="2" fill="#fff6c8" />
          </>
        )}
        {r.key === "errand-minibus" && (
          <>
            <path d="M22 51 V20 a6 6 0 0 1 6 -6 H82 L98 30 H100 a4 4 0 0 1 4 4 V51 Z" fill={body} stroke={dark} strokeWidth="2" strokeLinejoin="round" />
            <rect x="22" y="38" width="82" height="5" fill={trim} />
            {[28, 46, 64].map((x) => (
              <rect key={x} x={x} y="19" width="14" height="13" rx="2.5" fill={glass} stroke={dark} strokeWidth="1.4" />
            ))}
            <path d="M82 19 L94 30 H82 Z" fill={glass} stroke={dark} strokeWidth="1.4" strokeLinejoin="round" />
            <circle cx="101" cy="45" r="2" fill="#fff6c8" />
          </>
        )}
        {r.key === "errand-coach" && (
          <>
            <path d="M4 51 V16 a7 7 0 0 1 7 -7 H104 a10 10 0 0 1 10 10 V51 Z" fill={body} stroke={dark} strokeWidth="2" strokeLinejoin="round" />
            <path d="M4 40 H114 V45 H4 Z" fill={trim} />
            <rect x="10" y="15" width="84" height="15" rx="3" fill={glass} stroke={dark} strokeWidth="1.4" />
            {[31, 52, 73].map((x) => (
              <path key={x} d={`M${x} 15 V30`} stroke={dark} strokeWidth="1.2" />
            ))}
            <path d="M99 15 h7 a5 5 0 0 1 5 5 v14 h-12 z" fill={glass} stroke={dark} strokeWidth="1.4" />
            <circle cx="111" cy="46" r="2" fill="#fff6c8" />
          </>
        )}
        {/* 窓から顔を出す小鳥（乗っているあいだだけ） */}
        {rider && (
          <image className="rd-rider" href={UI_ART.birdPerch} x={r.key === "errand-coach" ? 76 : r.key === "errand-minibus" ? 64 : 68} y="14" width="18" height="18" />
        )}
      </g>
      {/* 車輪（車体と別に回る） */}
      {(r.key === "errand-tram" ? [22, 36, 84, 98] : r.key === "errand-minibus" ? [36, 88] : [22, 40, 96]).map((x) => (
        <g key={x} className="rd-wheel" style={{ transformOrigin: `${x}px 53px` }}>
          <circle cx={x} cy="53" r={r.key === "errand-tram" ? 5 : 7} fill={dark} />
          <circle cx={x} cy="53" r={r.key === "errand-tram" ? 2 : 3} fill="#9a958c" />
          <path d={`M${x - 2} 53 h4`} stroke="#e8e3d8" strokeWidth="1.2" />
        </g>
      ))}
    </svg>
  );
}
