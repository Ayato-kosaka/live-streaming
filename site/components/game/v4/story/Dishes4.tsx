/**
 * **皿洗いの絵**（第4話「お皿を洗う」）。左の流しに汚れた皿、右の水切りに洗った皿。押すたびに1枚ずつきれいになって移る。
 * 白い板のボタンを6回押すだけだった（レビュー 2026-12-23・記録 #425）。色は紙と木の色だけを使う
 */
import "./dishes4.css";

/** 皿1枚（横から見た形） */
const Plate = ({ x, y, dirty = false }: { x: number; y: number; dirty?: boolean }) => (
  <g transform={`translate(${x} ${y})`}>
    <ellipse cx="0" cy="5" rx="40" ry="10" fill="#c9b491" />
    <ellipse cx="0" cy="0" rx="40" ry="10" fill="#fffdf6" stroke="#8a5a24" strokeWidth="2.5" />
    <ellipse cx="0" cy="-1" rx="25" ry="5.5" fill="#f1e6cf" />
    {dirty ? (
      <g fill="#c8562f">
        <ellipse cx="-9" cy="-2" rx="9" ry="2.8" />
        <ellipse cx="9" cy="1" rx="7" ry="2.2" />
        <circle cx="27" cy="-1" r="2.2" />
      </g>
    ) : null}
  </g>
);

/**
 * @param n 洗い終えた枚数
 * @param all 皿の枚数
 */
export default function Dishes4({ n, all }: { n: number; all: number }) {
  const left = Math.max(0, all - n);
  return (
    <svg className="st4-dishes" viewBox="0 0 300 132" role="img" aria-label={`洗ったお皿 ${n}枚、のこり${left}枚`}>
      {/* 流し台 */}
      <rect x="6" y="104" width="288" height="24" rx="10" fill="#d99a4e" stroke="#8a5a24" strokeWidth="2.5" />
      <rect x="6" y="104" width="288" height="8" rx="4" fill="#efbd78" />
      {/* 蛇口と水 */}
      <path d="M22 104V40q0-22 22-22h16q12 0 12 12v6" fill="none" stroke="#8a5a24" strokeWidth="13" strokeLinecap="round" />
      <path d="M22 104V40q0-22 22-22h16q12 0 12 12v6" fill="none" stroke="#cfdbe2" strokeWidth="8" strokeLinecap="round" />
      {left > 0 ? <path className="st4-dishes-water" d="M72 42v52" stroke="#8fd0ec" strokeWidth="7" strokeLinecap="round" /> : null}
      {/* 汚れた皿の山 */}
      {Array.from({ length: left }, (_, i) => (
        <Plate key={i} x={100} y={97 - i * 11} dirty={i === left - 1} />
      ))}
      {/* 洗った皿の山（いちばん上が、いま洗った1枚） */}
      {Array.from({ length: n }, (_, i) => (
        <g key={i} className={i === n - 1 ? "st4-dishes-new" : undefined}>
          <Plate x={226} y={97 - i * 11} />
        </g>
      ))}
      {n > 0 ? (
        <g key={n} className="st4-dishes-shine" fill="#ffd35c" stroke="#b9791c" strokeWidth="1.6" strokeLinejoin="round">
          <path d={`M276 ${88 - n * 11}l3.6 8.4 8.4 3.6-8.4 3.6-3.6 8.4-3.6-8.4-8.4-3.6 8.4-3.6z`} />
          <path d={`M180 ${74 - n * 9}l2.4 5.6 5.6 2.4-5.6 2.4-2.4 5.6-2.4-5.6-5.6-2.4 5.6-2.4z`} />
        </g>
      ) : null}
      {/* 泡 */}
      {left > 0 ? (
        <g fill="#fff" stroke="#9fc9dc" strokeWidth="1.8">
          <circle cx="62" cy="98" r="8" />
          <circle cx="75" cy="101" r="6" />
          <circle cx="50" cy="101" r="5" />
          <circle cx="140" cy="100" r="6" />
        </g>
      ) : null}
    </svg>
  );
}
