import Icon from "@/components/ui/IconCore";
import { TIP_GAINS } from "@/content/tip";

/**
 * 「ここから届けると」（決定の記録 0049）。入力の紙の下（「内容を確認する」の帯のあと）に、短い並びで出す。
 *
 * 並びと字は `content/tip.ts` の `TIP_GAINS`（額の数字の正は `docs/island-money.md` 1章）。
 * ほかの投げ銭の場所の名前は出さない。押せるものは置かない（押せないので平ら）。
 */
export default function TipGains() {
  return (
    <section className="tip-gains" aria-labelledby="tip-gains-h">
      <h2 id="tip-gains-h">ここから届けると</h2>
      <ul>
        {TIP_GAINS.map((g) => (
          <li key={g.head}>
            <Icon name="check" size={16} className="tip-gains-mark" />
            <span>
              <b>{g.head}</b>
              {g.body ? <small>{g.body}</small> : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
