import Icon from "@/components/ui/IconCore";
import Phrase from "@/components/ui/Phrase";
import { TIP_GAINS, TIP_GAINS_HEAD } from "@/content/tip";
import { TipGuide } from "./TipFrame";

/**
 * 「あやと島から投げ銭すると」（決定の記録 0050。字は #1469 の受け入れ 2回目であやとが書いた文面）。
 * 入力の紙の下（「内容を確認する」の帯のあと）で、**案内鳥がしゃべる**。
 *
 * 吹き出しは紙の頭のひとことと**同じ部品**（`TipGuide`。名札「あやと島案内鳥」）。新しい吹き出しを作らない。
 * 並びと字は `content/tip.ts` の `TIP_GAINS`（1行目の裏づけは `docs/island-money.md` 1章）。
 * 押せるものは置かない（押せないので平ら）。印は色だけで言わない（チェックの形）。
 */
export default function TipGains() {
  return (
    <section className="tip-gains" aria-labelledby="tip-gains-h">
      <TipGuide>
        <h2 id="tip-gains-h" className="tip-gains-h">
          {TIP_GAINS_HEAD}
        </h2>
        <ul>
          {TIP_GAINS.map((g) => (
            <li key={g.head.join("")}>
              <Icon name="check" size={16} className="tip-gains-mark" />
              <span>
                <b>
                  <Phrase parts={[...g.head]} />
                </b>
                {g.body ? (
                  <small>
                    <Phrase parts={[...g.body]} />
                  </small>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      </TipGuide>
    </section>
  );
}
