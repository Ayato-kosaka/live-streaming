import Icon from "@/components/ui/Icon";
import { hasDays } from "@/content/guidebook/heading";
import type { Guidebook } from "@/content/guidebook/types";

/**
 * 要約の4枚。**1枚に、絵・札の名前・答えの字・ひとこと**。押すと詳しい窓か、お金の表へ。
 * 置き場は街で2つ（目次のすぐ下の `HeadSum`・基本情報の頭の `Basics`）で、どちらも同じこの部品を呼ぶ
 */
export function SumCards({ g }: { g: Guidebook }) {
  return (
    <ul className="gb-sum">
      {g.basics.summary.map((s) => (
        <li key={s.id}>
          <a href={s.to}>
            <Icon name={s.icon} size={28} />
            <span className="gb-sum-l">{s.label}</span>
            <b>{s.value}</b>
            <i>{s.lead}</i>
          </a>
        </li>
      ))}
    </ul>
  );
}

/**
 * 頭の要約（`docs/adr/0129`・`docs/guide-design.md` ★6）。**目次のすぐ下に、行き方・何日いる？・お金・治安の4枚。**
 *
 * 検索から来た人が先に知りたい4つの答えが、面の 62〜70% の深さか窓の中に在った（2026-12-24 に5街を 390px で測った）。
 * 基本情報の頭に在った4枚を**写さずに移した**ので、同じ話は2回出ない。見出しも説明の文も置かない。
 * 「何日いる？」の窓（`days`）を材料に持たない街では、何も出さない（前の4枚が基本情報の頭のまま）
 */
export default function HeadSum({ g }: { g: Guidebook }) {
  if (!hasDays(g)) return null;
  return (
    <nav className="gb-headsum" aria-label={g.basics.summary.map((s) => s.label.replace(/？$/, "")).join("・")} data-gb="sum">
      <SumCards g={g} />
    </nav>
  );
}
