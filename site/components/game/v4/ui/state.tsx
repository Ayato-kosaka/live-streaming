/**
 * **状態の部品5つ。**（VU-3。全画面で置き場所をそろえる。画面ごとに描き直さない）
 *
 * | 部品 | 置き場所 | 使い方 |
 * | --- | --- | --- |
 * | `Count4` | マスの右下 | `<Count4 n={3} />`。**1 と 0 は出さない**（1つなら数を見せない） |
 * | `Stars4` | マスの左下 | `<Stars4 n={2} />`。0 は出さない。カードの中で字に並べるときは `inline` |
 * | `Meter4` | 進みを見せる所 | `<Meter4 n={12} need={40} />`。帯と分数をいつも組で出す |
 * | `LockMark4` | 絵の右下（丸い札） | まだ使えない・まだ始めていないもの。`<LockMark4 size={26} />` |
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
        {now.toLocaleString("ja-JP")} / {need.toLocaleString("ja-JP")}
      </b>
    </div>
  );
}

/**
 * 錠の札（白い丸に錠）。まだ使えないものの絵に重ねる。絵は消さず、線が読める濃さで残す（黒く塗りつぶすと、何が待っているのか
 * 分からなかった）。
 * @param size 丸の直径（px）
 */
export function LockMark4({ size = 26 }: { size?: number }) {
  return (
    <span className="u4-lock" style={{ width: size, height: size }} aria-hidden="true">
      <svg viewBox="0 0 24 24" width={Math.round(size * 0.62)} height={Math.round(size * 0.62)}>
        <path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
      </svg>
    </span>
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
