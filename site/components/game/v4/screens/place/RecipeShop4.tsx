"use client";

/**
 * **レシピ屋の画面。**（VU-60・VU-61・V-C03-7。全画面。レシピを買うのはこの画面だけ）
 *
 * - 上にレシピ屋のイラスト。並んでいるレシピを料理の絵の格子で（マスの下に値段）
 * - マスを押して選ぶと、画面の下に選んだレシピの帯が出て、そこの「買う」が一番の操作（VU-7）
 * - 並ぶ幅はクッキングのレベルで決まる（口の `cook.shelf`）。並ぶ前のレシピの数・レベルを字で出さない（VU-61）
 * - 買ったら知らせで「◯◯のレシピ」を返す（持ち物が変わらないので、島の画面の返事が拾わない）
 *
 * 口は確かめ台と同じ `{type: "recipe.buy", recipe}`。
 */

import { useState } from "react";
import { recipeStart } from "../../story/now";
import { recipeBySlug } from "@/content/recipes";
import { dishPic4 } from "../../pics";
import { ItemCell4 } from "../../ui/ItemCell4";
import { PickBar4, PlaceScreen4, Price4, useAct4, type PlaceProps4 } from "./facility4";
import { cookOf4 } from "./useStoves4";

const dishName = (id: string) => recipeBySlug(id)?.name ?? id;

export default function RecipeShop4({ view, busy, send, notice, onBack }: PlaceProps4) {
  const act = useAct4(send, notice);
  const c = cookOf4(view);
  const open = view.hobbies.some((h) => h.id === "cook" && h.open);
  /* 絵の引けない料理は格子に入れない（VU-10） */
  const shelf = (c?.shelf ?? []).filter((r) => !!dishPic4(r.id));
  /* 第4話「レシピを買う」の手順なら、買える最初のレシピを選んだ形で開く（一番の操作が「買う」。VU-43。`story/now.ts`） */
  const [pick, setPick] = useState<string | null>(() => recipeStart(view.story ?? null, shelf, view.coins));
  const sel = shelf.find((r) => r.id === pick) ?? null;

  const buy = async () => {
    if (!sel) return;
    const r = await act({ type: "recipe.buy", recipe: sel.id });
    if (r.ok) {
      notice({ text: "レシピを手に入れた", art: dishPic4(sel.id), tone: "done" });
      setPick(null);
    }
  };

  const main = sel ? (
    <PickBar4
      art={dishPic4(sel.id)}
      name={dishName(sel.id)}
      sub={<Price4 n={sel.price} />}
      action={
        <button type="button" className="u4-btn" disabled={busy || view.coins < sel.price} onClick={() => void buy()}>
          {view.coins < sel.price ? "コイン不足" : "買う"}
        </button>
      }
    />
  ) : null;

  return (
    <PlaceScreen4 place="recipe" title="レシピ屋" help="cook" coins={view.coins} onBack={onBack} main={main}>
      {!open ? (
        <p className="pl4-empty">島民レベルが上がると、レシピが買えるよ</p>
      ) : shelf.length ? (
        <>
          <h3 className="pl4-h">並んでいるレシピ</h3>
          <ul className="u4-grid" aria-label="並んでいるレシピ">
            {shelf.map((r) => (
              <li key={r.id} className="pl4-cell">
                <ItemCell4 art={dishPic4(r.id)!} name={`${dishName(r.id)} ${r.price}コイン`} selected={r.id === pick} onClick={() => setPick(r.id)} />
                <Price4 n={r.price} />
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="pl4-empty">いま並んでいるレシピは、ぜんぶ持っているよ。クッキングのレベルが上がると、新しいレシピが並ぶよ</p>
      )}
    </PlaceScreen4>
  );
}
