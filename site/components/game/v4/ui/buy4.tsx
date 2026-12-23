/**
 * **値段のある決めるボタン。**（コイン・ジュエル）
 *
 * 足りないときの字を画面ごとに書いていて、売店・市場・レシピ屋は「コイン不足」、ペットの家は灰色の「迎える」だけ、ジュエルは
 * 灰色になるだけだった。値段と持っている数をここに渡すと、足りないときは「コインが足りません・あと◯」に自分で替わる。
 * 買う操作（`functions/src/game/v4/` の `*.buy`・`pet.adopt`・`shelf.*`・`boost.jewel`）を出すボタンは、全部これを使う
 * （`site/selftest/gamev4_buy_selftest.mjs` の足 `use`）。
 */
import type { ReactNode } from "react";
import "./ui4.css";

export type Cur4 = "coin" | "jewel";
const SHORT: Record<Cur4, string> = { coin: "コインが足りません", jewel: "ジュエルが足りません" };

/**
 * @param price いまの選びの値段（数を選ぶ品は、数を掛けたあと）
 * @param have 持っている数
 * @param cur 何で払うか
 * @param label 押せるときの字
 * @param say 押せるときの読み上げの字（字だけで足りるときは要らない）
 * @param busy ほかの操作を送っている
 * @param shut 値段のほかの訳で、いまは買えない（訳は帯の1行が言う）
 * @param sub 二番目の操作
 */
export function Buy4({ price, have, cur, label, say, busy, shut = false, sub = false, focus = false, onBuy }: { price: number; have: number; cur: Cur4; label: ReactNode; say?: string; busy: boolean; shut?: boolean; sub?: boolean; focus?: boolean; onBuy: () => void }) {
  const lack = shut ? 0 : Math.max(0, price - have);
  return (
    <button type="button" className={sub ? "u4-btn is-sub" : "u4-btn"} data-spend4="" data-lack={lack ? cur : undefined} aria-label={lack ? undefined : say} disabled={busy || shut || lack > 0} onClick={onBuy} autoFocus={focus}>
      {lack ? (
        <span className="u4-lack">
          {SHORT[cur]}
          <small>あと{lack.toLocaleString("ja-JP")}</small>
        </span>
      ) : (
        label
      )}
    </button>
  );
}
