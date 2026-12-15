/**
 * **状態の部品4つ。**（VU-3。全画面で置き場所をそろえる。画面ごとに描き直さない）
 *
 * | 部品 | 置き場所 | 使い方 |
 * | --- | --- | --- |
 * | `Count4` | マスの右下 | `<Count4 n={3} />`。**1 と 0 は出さない**（1つなら数を見せない） |
 * | `Stars4` | マスの左下 | `<Stars4 n={2} />`。0 は出さない。カードの中で字に並べるときは `inline` |
 * | `Meter4` | 進みを見せる所 | `<Meter4 n={12} need={40} />`。帯と分数をいつも組で出す |
 * | `Done4` | `Meter4` と同じ位置 | 済んだら帯の代わりに置く（緑。字は「達成」） |
 *
 * マスの右下・左下は、親が `position: relative` の箱（`ItemCell4` など）のとき。色は `ui4.css` の役割の5色だけ。
 */

import "./ui4.css";

const STAR = "M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8l-5.8 3.3 1.4-6.4L2.7 9.3l6.5-.7z";

/**
 * 数（右下）。1 と 0 は出さない。
 * @param n 数
 */
export function Count4({ n }: { n: number }) {
  if (!(n > 1)) return null;
  return (
    <span className="u4-count" aria-label={`${n}こ`}>
      {n > 999 ? "999+" : n}
    </span>
  );
}

/**
 * 品質の星（左下）。0 は出さない。
 * @param n 星の数
 * @param size 1つの大きさ（px）
 * @param inline マスの左下に置かず、字の並びに置く
 */
export function Stars4({ n, size = 14, inline = false }: { n: number; size?: number; inline?: boolean }) {
  if (!(n > 0)) return null;
  return (
    <span className={inline ? "u4-stars is-inline" : "u4-stars"} role="img" aria-label={`星${n}`}>
      {Array.from({ length: n }, (_, i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
          <path d={STAR} fill="#ffcf4d" stroke="#a86115" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      ))}
    </span>
  );
}

/**
 * 進み（帯と分数）。`need` が 0 以下なら帯は満ちた形。
 * @param n いま
 * @param need 要る数
 * @param label 読み上げの名前（無ければ分数だけ）
 */
export function Meter4({ n, need, label }: { n: number; need: number; label?: string }) {
  const now = Math.max(0, Math.min(n, need));
  const pct = need > 0 ? Math.round((now / need) * 100) : 100;
  return (
    <div className="u4-meter" role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={now} aria-label={label}>
      <span className="u4-meter-bar" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </span>
      <b className="u4-meter-n">
        {now} / {need}
      </b>
    </div>
  );
}

/**
 * 済みの印（`Meter4` と同じ位置に置く）。
 * @param label 字（既定は「達成」）
 */
export function Done4({ label = "達成" }: { label?: string }) {
  return (
    <span className="u4-done">
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </span>
  );
}
