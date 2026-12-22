/**
 * **品のマス。**（VU-31・VU-3・VU-10。持ち物・図鑑・着せ替えの格子で同じものを使う）
 *
 * 使い方:
 *
 * ```tsx
 * <ul className="u4-grid">
 *   <li><ItemCell4 art={src} name="トマト" n={3} star={0} onClick={() => pick(key)} /></li>
 * </ul>
 * ```
 *
 * - マスは平ら（紙の型）。イラストがマスの約7割・星は左下・数は右下（1は出さない）
 * - 名前はマスの中に字で出さず、読み上げと `title`（PC で指を乗せたとき）に渡す（格子は絵が主役。名前は押したあとの詳しい板で
 *   見せる）。**値段を見て選ぶ店の格子だけ、マスの下に名前を置く**（`screens/place/facility4.tsx` の `CellName4`。VU-60）
 * - 絵が無い品は出さない（VU-10。呼ぶ側が品の表から絵を引けない品を格子に入れない）。読み込み中も同じ大きさの枠
 * - `dim`: 色を落とす（まだ開いていない）・`shadow`: 影絵（まだ手に入れていない。図鑑）・`selected`: 選んでいる
 */

import { Count4, Stars4 } from "./state";
import "./ui4.css";

/**
 * 名前を「（」の前で改める（「スフラキ（豚の串焼き）」が「スフラキ（…」で切れないように、2行目を「（」から始める）。
 * 片仮名の長い名前は、語のつなぎ目に幅の無い切れ目を入れる（「チキンク／リームシチュー」のように語の途中で折れない）。
 * 名前を出す箱は `white-space: pre-line`。
 * @param name 名前
 */
export const brName4 = (name: string): string => name.replace(/(.)（/, "$1\n（").replace(WORDS4, "$1\u200b");
const WORDS4 = /(これ|の|風|チキン|クリーム|チョコ|チーズ|オリーブ|オーディオ|トマト|ミートボール)(?=[ぁ-んァ-ヶ一-龠])/g;

export function ItemCell4({
  art,
  name,
  n = 0,
  star = 0,
  dim = false,
  shadow = false,
  selected,
  onClick,
}: {
  art: string;
  name: string;
  n?: number;
  star?: number;
  dim?: boolean;
  shadow?: boolean;
  selected?: boolean;
  onClick?: () => void;
}) {
  const cls = ["u4-cell", dim ? "is-dim" : "", shadow ? "is-shadow" : ""].filter(Boolean).join(" ");
  return (
    <button type="button" className={cls} title={name} aria-label={n > 1 ? `${name} ${n}こ` : name} aria-pressed={selected} onClick={onClick}>
      <img src={art} alt="" width={64} height={64} loading="lazy" draggable={false} />
      <Stars4 n={star} />
      <Count4 n={n} />
    </button>
  );
}
