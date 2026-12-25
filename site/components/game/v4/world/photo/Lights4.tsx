/**
 * **名所ごとの、撮った光。**（V-C06-2）朝・雪・夕やけ・夜・昼の5つの丸。撮った光は色つき、まだの光は点線の丸。
 * 撮れたときの名前の下と、図鑑の詳しい板で使う
 */

import { GLOWS4, LIGHTS4, type Light4 } from "./geo";

const ART: Record<Light4, { bg: string; mark: React.ReactNode }> = {
  morning: { bg: "#ffd9e2", mark: <path d="M4 19h16M7.5 19a4.5 4.5 0 0 1 9 0M12 8v3M5.5 11.5l1.8 1.8M18.5 11.5l-1.8 1.8" stroke="#c2556f" /> },
  snow: { bg: "#b9cbe4", mark: <path d="M12 5v14M6 8.5l12 7M18 8.5l-12 7" stroke="#fff" /> },
  sunset: { bg: "#ff9b5a", mark: <path d="M4 16.5h16M7 16.5a5 5 0 0 1 10 0M7.5 19.5h9" stroke="#fff6cf" /> },
  night: { bg: "#34438f", mark: <path d="M16.5 14.8A6.5 6.5 0 0 1 9.2 6.5a6.3 6.3 0 1 0 7.3 8.3z" fill="#ffe9a0" stroke="#ffe9a0" /> },
  day: { bg: "#7fd0f7", mark: <path d="M12 9a3 3 0 1 0 .01 0M12 4.5V6M12 18v1.5M4.5 12H6M18 12h1.5M6.7 6.7l1 1M16.3 16.3l1 1M17.3 6.7l-1 1M7.7 16.3l-1 1" fill="#ffe36b" stroke="#fff6cf" /> },
};

/**
 * @param had 撮った光
 * @param now いま撮れた光（大きく見せる）
 */
export function Lights4({ had, now, size = 30, off = "rgba(255, 255, 255, 0.75)" }: { had: readonly string[]; now?: string; size?: number; off?: string }) {
  const names = LIGHTS4.filter((l) => had.includes(l)).map((l) => GLOWS4[l].name);
  return (
    <span role="img" aria-label={`撮った光: ${names.join("・")}`} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      {LIGHTS4.map((l) => {
        const on = had.includes(l);
        const d = l === now ? size * 1.3 : size;
        return (
          <svg key={l} viewBox="0 0 24 24" width={d} height={d} aria-hidden="true" data-light={l} data-on={on ? "" : undefined}>
            <circle cx="12" cy="12" r="10.8" fill={on ? ART[l].bg : "rgba(60, 45, 30, 0.25)"} stroke={on ? "#fff" : off} strokeWidth="1.6" strokeDasharray={on ? undefined : "3 2.6"} />
            {on ? (
              <g fill="none" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                {ART[l].mark}
              </g>
            ) : null}
          </svg>
        );
      })}
    </span>
  );
}
