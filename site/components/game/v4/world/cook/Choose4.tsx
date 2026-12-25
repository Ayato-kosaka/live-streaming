"use client";

/**
 * **コンロの前の選び口。**（VU-104 の段2）並びは `pick.ts`、口の見た目は `Pick4.tsx`。ここは、料理1つずつの字・絵・印と、材料の列、
 * 決めるボタンの字を持つ（`Layer.tsx` が、押した台の番号ごとに1つ置く）
 */

import type { View4 } from "../../api4";
import { placeOf } from "../../district";
import { dishPic4, foodPic4 } from "../../pics";
import { pickOf4 } from "../../quest4";
import type { BoughtRow4 } from "../../screens/place/bought4";
import { dishName4, foodName4 } from "../../screens/place/look4";
import { PickMark4 } from "../../ui/Target4";
import { Pick4, type PickItem4 } from "../Pick4";
import type { Dish4 } from "./pick";

type Props = {
  view: View4;
  list: { items: Dish4[]; first: string };
  /** 買って、受け取っていないレシピ（決めるボタンは、その物語を追う形にする） */
  bought: readonly BoughtRow4[];
  /** 選んでいる料理（まだなら null） */
  sel: string | null;
  onSelect: (id: string) => void;
  /** 決めた（火にかける・材料の所へ行く） */
  onDish: (d: Dish4) => void;
  onClose: () => void;
};

export function Choose4({ view, list, bought, sel, onSelect, onDish, onClose }: Props) {
  const names = view.travel?.names?.foods;
  const of = (id: string) => list.items.find((x) => x.id === id);
  const first = sel && of(sel) ? sel : list.first;
  const cur = of(first);
  const items: PickItem4[] = list.items.map((d) => ({
    id: d.id,
    art: dishPic4(d.id) ?? undefined,
    label: dishName4(d.id),
    /* 料理の名前は、いつも字で出す（絵だけだと、足りないものを読んだときに、どの料理の話かが消える） */
    line: [dishName4(d.id), d.soon ?? (d.lack && d.lack.goal.place !== "gather" ? `${foodName4(d.lack.food, names)}は、旅先で手に入ります` : d.say)].filter(Boolean).join(" — "),
    dim: !d.can,
    mark: <PickMark4 p={pickOf4(view, "cook", `d:${d.id}`)} />,
  }));
  return (
    <>
      {cur?.need.length ? (
        <ul className="ck-need" aria-label={`${dishName4(cur.id)}の材料`}>
          {cur.need.map((x) => {
            const lack = x.n - x.have;
            const art = foodPic4(x.food);
            return (
              <li key={x.food} data-short={lack > 0 ? "" : undefined} aria-label={`${foodName4(x.food, names)} ${lack > 0 ? `あと${lack}こ` : `${x.n}こ`}`}>
                {art ? <img src={art} alt="" width={27} height={27} draggable={false} /> : null}
                <b>{lack > 0 ? `あと${lack}こ` : `×${x.n}`}</b>
              </li>
            );
          })}
        </ul>
      ) : null}
      <Pick4
        title="作る料理をえらぶ"
        items={items}
        first={first}
        onSelect={onSelect}
        act={(id) => {
          const d = of(id);
          if (!d) return null;
          if (d.can) return "火にかける";
          if (d.soon) return bought.find((b) => b.id === id)?.go.word ?? null;
          if (!d.lack) return null;
          if (d.lack.goal.place !== "gather") return `${placeOf(d.lack.goal.place)?.name ?? "乗り場"}へ行く`;
          return !d.lead ? null : d.lead.any ? "食材を採りに行く" : `${foodName4(d.lead.food, names)}を${d.lead.verb}`;
        }}
        to={(id) => {
          const d = of(id);
          return d && !d.can ? (d.lack?.goal.place ?? null) : null;
        }}
        onPick={(id) => {
          const d = of(id);
          /* 買って、まだ受け取っていない料理: その物語を追う形にして閉じる（左上の札が次にすることを出す） */
          if (d?.soon) bought.find((b) => b.id === id)?.go.run();
          else if (d) onDish(d);
        }}
        onClose={onClose}
      />
    </>
  );
}
