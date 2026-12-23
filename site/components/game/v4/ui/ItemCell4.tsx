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

import type { Pick4 } from "../quest4";
import { Count4, Stars4 } from "./state";
import { PickMark4 } from "./Target4";
import "./ui4.css";

/**
 * 名前の折れる所。360 の幅のマス（12px で6字）に入る長さまで、語のつなぎ目に幅の無い切れ目を入れる（「アクアパッ／ツァ」
 * 「すき／焼き」「ドーナ／ツ」のように語の途中で折れていた）。**名前を出す箱は `word-break: keep-all`**（切れ目のほかでは折らない）。
 * 品を足して6字より長い切れ端が残ると、`site/selftest/gamev4_names_selftest.mjs` が赤くなる
 */
const WORDS4 =
  /(の|風|・|これ|2000人|白い|浮かぶ|川に|揚げ|飲み屋|宇宙|アクア|いちご|オーディオ|オリーブ|くるみ|クッキー|クリスマス|クリーム|スパイスと|チーズ|チキン|チョコ|ティミ|テラス|トマト|ドリップ|はちみつ|ほったらかし|ミート|ミルクと|レーズン|白インゲン)(?=[ぁ-んァ-ヶ一-龠])(?![のとー])/g;
/**
 * 1行で流す所の名前（梯子の行など）。切れ目だけを入れ、「（」の前でも折れる。「（◯◯）」の中は折らない（この行はマスより広い）。
 * @param name 名前
 * @return 切れ目を入れた名前
 */
export const wrapName4 = (name: string): string => name.replace(/^[^（]+/, (s) => s.replace(WORDS4, "$1\u200b")).replace(/(.)（/g, "$1\u200b（");
/** 頼みの文（「レーズンくるみパンを1皿作る」）。名前の切れ目に足して、「から」「を」のあとで折れる（「受／け取る」と割れない） */
export const wrapAsk4 = (text: string): string => wrapName4(text).replace(/(から|を|の(?=動画|写真|荷物))(?=[^\u200b])/g, "$1\u200b");
/**
 * マスと帯の名前。「（」の前で必ず改める（2行目を「（」から始める）。箱は `white-space: pre-line`。
 * @param name 名前
 * @return 切れ目と改行を入れた名前
 */
export const brName4 = (name: string): string => name.replace(WORDS4, "$1\u200b").replace(/(.)（/, "$1\n（");

/**
 * 名前が2行に収まる幅（字の大きさの何倍か）。切れ目で分けた1かたまりずつ詰めて数える（全角1・半角の英数字0.6）。
 * @param name 名前
 * @return 幅
 */
export const nameEm4 = (name: string): number => {
  const long = (s: string) => [...s].reduce((a, c) => a + (/[\x20-\x7e]/.test(c) ? 0.6 : 1), 0);
  const lines = brName4(name).split("\n").map((l) => l.split("\u200b").map(long));
  const rows = (w: number) => {
    let n = 0;
    for (const parts of lines) {
      let left = 0;
      for (const p of parts) {
        if (p > left) (n++, (left = w));
        left -= p;
      }
    }
    return n;
  };
  let w = Math.max(...lines.flat());
  while (rows(w) > 2 && w < 24) w += 0.5;
  return w + 0.4;
};

export function ItemCell4({
  art,
  name,
  n = 0,
  star = 0,
  dim = false,
  shadow = false,
  selected,
  pick,
  onClick,
}: {
  art: string;
  name: string;
  n?: number;
  star?: number;
  dim?: boolean;
  shadow?: boolean;
  selected?: boolean;
  /** デイリー依頼の品・効く名所の印（`quest4.ts` の `pickOf4`。遊びの品を選ぶ所では必ず渡す） */
  pick?: Pick4 | null;
  onClick?: () => void;
}) {
  const cls = ["u4-cell", dim ? "is-dim" : "", shadow ? "is-shadow" : ""].filter(Boolean).join(" ");
  const cell = (
    <button type="button" className={cls} title={name} aria-label={`${name}${star > 0 ? ` 星${star}` : ""}${n > 1 ? ` ${n}こ` : ""}`} aria-pressed={selected} onClick={onClick}>
      <img src={art} alt="" width={64} height={64} loading="lazy" draggable={false} />
      <Stars4 n={star} />
      <Count4 n={n} />
    </button>
  );
  if (!pick) return cell;
  return (
    <span className="u4-cellbox">
      {cell}
      <PickMark4 p={pick} />
    </span>
  );
}
