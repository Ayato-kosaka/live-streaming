"use client";

/**
 * **レシピ屋の画面。**（VU-60・VU-61・V-C03-7・V-C02-2・V-C04-7・決定の記録 0092。全画面。中身を買うのはこの画面だけ）
 *
 * - 上にレシピ屋のイラスト。棚は3つ（クッキングのレシピ・旅歩きの行き先・美食家の料理）。閉じた趣味の棚は出さない
 * - マスを押して選ぶと、画面の下に選んだ品の帯が出て、そこの「買う」が一番の操作（VU-7）
 * - 並ぶ幅はそれぞれの趣味のレベルで決まる（口の `cook.shelf`・`shelf`）。並ぶ前の品の数・レベルを字で出さない（VU-61）
 * - 買うと、その品の物語が始まる（上の帯に出る。VS-3）。知らせは、買った品と、次にすること・その場所（VU-68）
 * - 買って、まだ受け取っていないレシピ・行き先は、棚の下に「準備中」の行で出し、次にすることを1行添える（VU-61 の注。
 *   `story/bought.ts`。棚から消えたまま何も出さないと、買ったものが消えたように見えた。利用者の付箋 2026-12-20）
 *
 * 口は確かめ台と同じ `{type: "recipe.buy", recipe}`・`{type: "shelf.trip", city}`・`{type: "shelf.dish", dish}`。
 */

import { useState } from "react";
import { recipeStart, tripStart } from "../../story/now";
import { boughtOf } from "../../story/bought";
import { writeFollow } from "../../story/follow";
import { recipeBySlug } from "@/content/recipes";
import { dishPic4 } from "../../pics";
import { ItemCell4 } from "../../ui/ItemCell4";
import { Bought4, PickBar4, PlaceScreen4, Price4, useAct4, type PlaceProps4 } from "./facility4";
import { cityArt4, foodName4 } from "./look4";
import { cookOf4 } from "./useStoves4";

const dishName = (id: string) => recipeBySlug(id)?.name ?? id;

type Kind = "recipe" | "trip" | "dish";
type Row = { kind: Kind; id: string; name: string; art: string; price: number };

/** 棚の見出し（趣味の名前と、並ぶもの） */
const SHELVES: readonly { kind: Kind; hobby: string; title: string; more: string }[] = [
  { kind: "recipe", hobby: "cook", title: "クッキングのレシピ", more: "クッキングのレベルが上がると、新しいレシピが並ぶよ" },
  { kind: "trip", hobby: "travel", title: "旅歩きの行き先", more: "旅歩きのレベルが上がると、新しい行き先が並ぶよ" },
  { kind: "dish", hobby: "gourmet", title: "美食家の料理", more: "美食家のレベルが上がると、新しい料理が並ぶよ" },
];

export default function RecipeShop4({ view, busy, send, notice, onBack }: PlaceProps4) {
  const act = useAct4(send, notice);
  const c = cookOf4(view);
  const isOpen = (h: string) => view.hobbies.some((x) => x.id === h && x.open);
  /* 絵の引けない品は格子に入れない（VU-10） */
  const recipes = (c?.shelf ?? []).filter((r) => !!dishPic4(r.id));
  const rows: Record<Kind, Row[]> = {
    recipe: recipes.map((r) => ({ kind: "recipe", id: r.id, name: dishName(r.id), art: dishPic4(r.id)!, price: r.price })),
    trip: (view.shelf?.travel ?? []).flatMap((x) => {
      const art = cityArt4(x.id);
      return art ? [{ kind: "trip" as const, id: x.id, name: x.name, art, price: x.price }] : [];
    }),
    /* 美食家の料理は、配信で食べた料理の写真（口の `photo`）。料理の記録の絵を持たない料理が多く、絵で絞ると棚が
       空になっていた（2026-12-21 の指摘: 美食家 Lv1 で1品も並ばない） */
    dish: (view.shelf?.gourmet ?? []).flatMap((x) => {
      const art = x.photo ?? dishPic4(x.id);
      return art ? [{ kind: "dish" as const, id: x.id, name: x.name, art, price: x.price }] : [];
    }),
  };
  /* 第4話「レシピを買う」の手順なら、買える最初のレシピを選んだ形で開く（一番の操作が「買う」。VU-43。`story/now.ts`）。
     第5話「2つ目の街へ旅に出す」で行ける街が1つなら、買える最初の行き先を選んだ形で開く（`tripStart`） */
  const [pick, setPick] = useState<{ kind: Kind; id: string } | null>(() => {
    const id = recipeStart(view.story ?? null, recipes, view.coins);
    const trip = id ? null : tripStart(view.story ?? null, view.travel, rows.trip, view.coins);
    if (trip) return { kind: "trip", id: trip };
    return id ? { kind: "recipe", id } : null;
  });
  const sel = pick ? rows[pick.kind].find((r) => r.id === pick.id) ?? null : null;
  /* 買って、まだ受け取っていないもの（準備中の行。料理の名前と絵は口の `gourmetBought`） */
  const now = Date.now();
  const cityName = (id: string) => view.travel?.cities.find((x) => x.id === id)?.name ?? null;
  const names = { name: (f: string) => foodName4(f, view.travel?.names?.foods), city: cityName };
  const bought: Record<Kind, { id: string; art: string | null; name: string; line: string | null }[]> = {
    recipe: boughtOf(view.story, "recipe", now, names).map((b) => ({ ...b, art: dishPic4(b.id), name: dishName(b.id) })),
    trip: boughtOf(view.story, "trip", now, names).flatMap((b) => {
      const name = cityName(b.id);
      return name ? [{ ...b, art: cityArt4(b.id), name }] : [];
    }),
    dish: boughtOf(view.story, "dish", now, names).flatMap((b) => {
      const d = view.shelf?.gourmetBought?.find((x) => x.id === b.id);
      return d ? [{ ...b, art: d.photo, name: d.name }] : [];
    }),
  };
  const shelves = SHELVES.filter((s) => isOpen(s.hobby));

  const buy = async () => {
    if (!sel) return;
    const body =
      sel.kind === "recipe"
        ? { type: "recipe.buy", recipe: sel.id }
        : sel.kind === "trip"
          ? { type: "shelf.trip", city: sel.id }
          : { type: "shelf.dish", dish: sel.id };
    const r = await act(body);
    if (r.ok) {
      /* 買った直後に、次にすることと、どこですることかを言う（棚から消えるだけだと、買ったものの行き先が分からない。VU-68） */
      const b = boughtOf(r.me?.story, sel.kind, Date.now(), names).find((x) => x.id === sel.id);
      notice({
        text: b?.line ? `${sel.name}を買った。つぎは「${b.line}」${b.hint && !b.hint.startsWith("「") ? `（${b.hint}）` : ""}` : `${sel.name}の物語が始まった`,
        art: sel.art,
        tone: "done",
        ms: 4000,
      });
      setPick(null);
    }
  };

  const main = sel ? (
    <PickBar4
      art={sel.art}
      name={sel.name}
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
      {!shelves.length ? (
        <p className="pl4-empty">島民レベルが上がると、レシピが買えるよ</p>
      ) : (
        shelves.map((s) => (
          <div key={s.kind} className="pl4-shelf" data-shelf={s.kind}>
            <h3 className="pl4-h">{s.title}</h3>
            {rows[s.kind].length ? (
              <ul className="u4-grid" aria-label={s.title}>
                {rows[s.kind].map((r) => (
                  <li key={r.id} className="pl4-cell">
                    <ItemCell4
                      art={r.art}
                      name={`${r.name} ${r.price}コイン`}
                      selected={pick?.kind === r.kind && pick.id === r.id}
                      onClick={() => setPick({ kind: r.kind, id: r.id })}
                    />
                    <Price4 n={r.price} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="pl4-empty">いま並んでいるものは、ぜんぶ持っているよ。{s.more}</p>
            )}
            {/* 「物語を見る」は追う物語にして島に戻る（左上の札がその物語の次にすることを出す。VU-66） */}
            <Bought4 rows={bought[s.kind]} label={`${s.title}（準備中）`} onStory={(story) => (writeFollow(story), onBack())} />
          </div>
        ))
      )}
    </PlaceScreen4>
  );
}
