"use client";

/**
 * **レシピ屋の画面。**（VU-60・VU-61・V-C03-7・V-C02-2・V-C04-7・決定の記録 0092。全画面。中身を買うのはこの画面だけ）
 *
 * - 上にレシピ屋のイラスト。棚は3つ（クッキングのレシピ・旅歩きの行き先・美食家の料理）。閉じた趣味の棚は出さない
 * - マスを押して選ぶと、画面の下に選んだ品の帯が出て、そこの「買う」が一番の操作（VU-7）
 * - 並ぶ幅はそれぞれの趣味のレベルで決まる（口の `cook.shelf`・`shelf`）。並ぶ前の品の数・レベルを字で出さない（VU-61）
 * - 買うと、その品の物語が始まる（上の帯に出る。VS-3）。知らせは「◯◯の物語が始まった」
 * - 買って、まだ受け取っていないレシピ・行き先・料理は、画面のいちばん上の「買ったもの」に「準備中」の行で出し、次にすることを
 *   1行添える（VU-61 の注。`story/bought.ts`。棚から消えたまま何も出さないと、買ったものが消えたように見えた。利用者の付箋
 *   2026-12-20）。前は棚ごとの格子の下に出していて、美食家の料理は画面のいちばん下になり、見つからなかった（同 2026-12-22）
 * - 買った直後は、画面の下の帯が買った品と「つぎは…」に替わり、「物語を見る」が一番の操作になる。受け取ってまだ食べていない
 *   料理も「買ったもの」に残し、どの通りの店で食べられるかと、そこへの道を出す
 * - 選んだ品の帯に、買うとお話が始まり、終わるとどこで使えるかを1行添える。レシピは材料の絵と数も出し、
 *   行き先をまだ持っていない街でしか採れない材料は、そう言う（買ってすぐ作れると思って買い、「準備中」と出てから知ることに
 *   なっていた。通しのプレイ 2026-12-22）
 * - 美食家の料理のうち、通りの店をのぞいて出会ったものには「見かけた料理」の印を付け、棚の先頭に並べる（V-C04-13。「あの店に入りたい」
 *   と思って来た人が、探さずに見つけられる）
 * - 棚が空のときは、全部買ったのか、これから並ぶのかを分けて言う（材料の街へまだ行けないレシピは並ばないので、買っていないのに
 *   空のことがある）
 *
 * 口は確かめ台と同じ `{type: "recipe.buy", recipe}`・`{type: "shelf.trip", city}`・`{type: "shelf.dish", dish}`。
 */

import { useState } from "react";
import { recipeStart, tripStart } from "../../story/now";
import { now4 } from "../../clock4";
import { dishPic4, foodPic4, mediaPic4 } from "../../pics";
import { ItemCell4 } from "../../ui/ItemCell4";
import { eateryOf } from "./fields4";
import { EATS4, PLACES4, type PlaceId4 } from "../../district";
import type { HobbyRow4 } from "../hobby/hobby4";
import { CellName4, Phrases4, PickBar4, PlaceScreen4, Price4, useAct4, type PlaceNow4 } from "./facility4";
import { BoughtList4, boughtRows4, type BoughtRow4 } from "./bought4";
import { cityArt4, foodName4, dishName4 } from "./look4";
import { cookOf4 } from "../../world/cook/useStoves4";
import { TERMS4 } from "../../terms4";
import { GuideTo4 } from "../../ui/guide4";
import { openOf4 } from "../../places4";
import type { Hobby4, View4 } from "../../api4";
import { Buy4 } from "../../ui/buy4";
import { RareMark4 } from "../../ui/item4";


type Kind = "recipe" | "trip" | "dish";
type Row = { kind: Kind; id: string; name: string; art: string; price: number; where: string[]; rarity?: string; /** 通りの店で見かけた料理 */ met?: boolean; uses?: Record<string, number>; away?: Record<string, string> };

/** 棚の見出し（趣味の名前と、並ぶもの） */
const SHELVES: readonly { kind: Kind; hobby: Hobby4; title: string; use: PlaceId4; more: string }[] = [
  { kind: "recipe", hobby: "cook", title: "クッキングのレシピ", use: "kitchen", more: "クッキングや旅歩きのレベルが上がるか、お話が進むと、新しいレシピが並ぶよ" },
  { kind: "trip", hobby: "travel", title: "旅歩きの行き先", use: "busstop", more: "旅歩きのレベルが上がるか、お話が進むと、新しい行き先が並ぶよ" },
  { kind: "dish", hobby: "gourmet", title: "美食家の料理", use: "diner", more: "美食家のレベルが上がるか、お話が進むと、新しい料理が並ぶよ" },
];

/** 趣味の画面の「増えるもの」のうち、この棚に並ぶ種類 */
const GAIN_OF: Record<Kind, string> = { recipe: "recipe", trip: "city", dish: "dish" };

/** 棚の品の使い所の1行（料理は、出る通りの名前） */
const whereOf = (kind: Kind, street?: string): string =>
  kind === "recipe" ? `${PLACES4.kitchen.name}で作れるよ` : kind === "trip" ? `${PLACES4.busstop.name}から旅に出られるよ` : `${street || PLACES4.diner.name}で食べられるよ`;
/** 買う前の1行（買っても、お話を終えるまでは使えない。句の並び） */
const buyLine = (kind: Kind, street?: string): string[] => ["お話のあと、", whereOf(kind, street)];

/** 通りの店で見かけた料理の印 */
const Met4 = () => <span className="pl4-met">見かけた</span>;

/** 棚の趣味のうち、いちばん早く始められるもの（口の `places`。前の口なら最初の趣味） */
const lockedFirst = (view: View4): Hobby4 => {
  const o = openOf4(view, "recipe");
  return o.open === false ? o.hobby : "cook";
};

export default function RecipeShop4({ view, busy, send, notice, onBack, onRoute }: PlaceNow4) {
  const act = useAct4(send, notice);
  const c = cookOf4(view);
  const isOpen = (h: string) => view.hobbies.some((x) => x.id === h && x.open);
  /* 絵の引けない品は格子に入れない（VU-10） */
  const recipes = (c?.shelf ?? []).filter((r) => !!dishPic4(r.id));
  const rows: Record<Kind, Row[]> = {
    recipe: recipes.map((r) => ({ kind: "recipe", id: r.id, name: dishName4(r.id), art: dishPic4(r.id)!, price: r.price, where: buyLine("recipe"), uses: r.uses, away: r.away })),
    trip: (view.shelf?.travel ?? []).flatMap((x) => {
      const art = cityArt4(x.id);
      return art ? [{ kind: "trip" as const, id: x.id, name: x.name, art, price: x.price, where: buyLine("trip") }] : [];
    }),
    /* 美食家の料理は、配信で食べた料理の写真（口の `photo`）。料理の記録の絵を持たない料理が多く、絵で絞ると棚が
       空になっていた（2026-12-21 の指摘: 美食家 Lv1 で1品も並ばない） */
    dish: (view.shelf?.gourmet ?? []).flatMap((x) => {
      const art = mediaPic4(x.photo) ?? dishPic4(x.id);
      return art ? [{ kind: "dish" as const, id: x.id, name: x.name, art, price: x.price, rarity: x.rarity, met: x.met, where: buyLine("dish", x.street) }] : [];
    }).sort((a, b) => Number(!!b.met) - Number(!!a.met)),
  };
  /* 第4話「レシピを買う」の手順なら、買える最初のレシピを選んだ形で開く（一番の操作が「買う」。VU-43。`story/now.ts`）。
     第5話「2つ目の街へ旅に出る」で行ける街が1つなら、買える最初の行き先を選んだ形で開く（`tripStart`） */
  const [pick, setPick] = useState<{ kind: Kind; id: string } | null>(() => {
    const id = recipeStart(view.story ?? null, recipes, view.coins);
    const trip = id ? null : tripStart(view.story ?? null, view.travel, rows.trip, view.coins);
    if (trip) return { kind: "trip", id: trip };
    return id ? { kind: "recipe", id } : null;
  });
  /** いま買った品（買った直後の帯。別の品を選ぶと消える） */
  const [got, setGot] = useState<Row | null>(null);
  const sel = pick ? rows[pick.kind].find((r) => r.id === pick.id) ?? null : null;
  /* 買って、まだ受け取っていないもの（準備中の行） */
  const now = now4();
  const foodName = (f: string) => foodName4(f, view.travel?.names?.foods);
  const foodHave = (f: string) => view.bag?.items.find((x) => x.key === `m:${f}`)?.n ?? 0;
  const bought: Record<Kind, BoughtRow4[]> = { recipe: boughtRows4(view, "recipe", now, onBack), trip: boughtRows4(view, "trip", now, onBack), dish: boughtRows4(view, "dish", now, onBack) };
  /* 受け取って、まだ食べていない料理（飲食店の画面を開かなくても、受け取った料理と食べられる通りがここで分かる） */
  const ready = (eateryOf(view)?.dishes ?? []).filter((d) => !d.eaten).map((d) => {
    const door = EATS4.find((e) => e.street === d.street)?.doors[0].id;
    return {
      id: d.id,
      art: mediaPic4(d.photo),
      name: d.name,
      line: null,
      tag: "受け取った",
      hint: whereOf("dish", d.streetName),
      needs: null,
      go: { word: TERMS4.route, run: () => onRoute({ place: door ?? "diner" }) },
    };
  });
  const shelves = SHELVES.filter((s) => isOpen(s.hobby));
  const road = { view, onRoute, onHome: onBack };
  /** その棚に、これから並ぶものがあるか（趣味の画面の「増えるもの」の在りか。古い口は在りかを返さないので、あるとみる） */
  const willCome = (s: (typeof SHELVES)[number]): boolean => {
    const row = view.hobbies.find((x) => x.id === s.hobby) as HobbyRow4 | undefined;
    const all = (row?.ladder ?? []).flatMap((x) => x.gains).filter((g) => g.kind === GAIN_OF[s.kind]) as { where?: string }[];
    return !all.length || all.some((g) => !g.where || g.where === "wait" || g.where === "later");
  };
  /** どの棚も、全部買った */
  const full = shelves.length > 0 && shelves.every((s) => !rows[s.kind].length && !willCome(s));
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
      notice({ text: `${sel.name}の物語が始まった`, art: sel.art, tone: "done" });
      setGot(sel);
      setPick(null);
    }
  };

  const gotRow = got && !sel ? bought[got.kind].find((b) => b.id === got.id) ?? null : null;
  /* いま買った品は下の帯が出しているので、「買ったもの」に同じ行を重ねない（同じ絵・名前・ボタンが1つの画面に2組並んだ） */
  const boughtRows = (k: Kind) => bought[k].filter((b) => !(gotRow && got?.kind === k && b.id === got.id));
  const mine = shelves.some((s) => boughtRows(s.kind).length) || ready.length > 0;
  /** 旅でしか採れない材料のうち、街へまだ行けないもの（食材と街の名前） */
  const away = Object.entries(sel?.away ?? {});
  const main = sel ? (
    <PickBar4
      below
      art={sel.art}
      name={sel.name}
      star={null}
      have={null}
      price={sel.price}
      sub={
        <>
          <RareMark4 rarity={sel.rarity} />
          {sel.met ? <Met4 /> : null}
          {sel.uses && Object.keys(sel.uses).length ? (
            <span className="pl4-uses" aria-label="材料">
              {Object.entries(sel.uses).map(([f, n]) => (
                <span key={f} className={foodHave(f) >= n ? "is-ok" : undefined} aria-label={`${foodName(f)} ${n}つのうち ${foodHave(f)}`} title={foodName(f)}>
                  {foodPic4(f) ? <img src={foodPic4(f)!} alt="" width={22} height={22} draggable={false} /> : foodName(f)}
                  {foodHave(f)}/{n}
                </span>
              ))}
            </span>
          ) : null}
          {away.map(([f, c]) => (
            <span key={f} className="pl4-away">
              <Phrases4 parts={[`${foodName(f)}は、`, "市場か、", `${c}に行けると`, "手に入るよ"]} />
            </span>
          ))}
          <span className="pl4-when">
            <Phrases4 parts={sel.where} />
          </span>
        </>
      }
      action={
        <Buy4 price={sel.price} have={view.coins} cur="coin" label="買う" busy={busy} onBuy={() => void buy()} />
      }
    />
  ) : got && gotRow ? (
    <PickBar4
      below
      art={got.art}
      name={got.name}
      star={null}
      have={null}
      sub={
        <>
          <span className="pl4-got">
            <Phrases4 parts={["買った！", gotRow.soon]} />
          </span>
          {gotRow.line ? (
            <span>
              <Phrases4 parts={["この物語は", `「${gotRow.line}」から`]} />
            </span>
          ) : null}
          {gotRow.hint ? <span className="pl4-bought-hint">{gotRow.hint}</span> : null}
        </>
      }
      action={
        <button type="button" className="u4-btn" data-story={gotRow.story} onClick={gotRow.go.run}>
          {gotRow.go.word}
        </button>
      }
    />
  ) : null;

  return (
    <PlaceScreen4 place="recipe" title="レシピ屋" help="recipe" coins={view.coins} onBack={onBack} main={main} but={{ moment: true }}>
      {!shelves.length ? (
        <GuideTo4 g={{ why: "locked", hobby: lockedFirst(view) }} {...road} />
      ) : (
        <>
          {/* 全部買った人には、棚ごとに同じ字を並べず、1つにまとめて祝い、使える所への道を出す */}
          {full ? (
            <GuideTo4
              g={{ why: "full", line: "レシピ屋の品を、ぜんぶ買ったよ！ 宿の台所で、作ってみよう", go: { to: "kitchen" } }}
              art={<img src="/tip/pipo-cheer.webp" alt="" width={104} height={104} draggable={false} />}
              {...road}
            />
          ) : null}
          {(full ? [] : shelves).map((s) => (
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
                      onClick={() => (setGot(null), setPick({ kind: r.kind, id: r.id }))}
                    />
                    <CellName4 name={r.name} />
                    <RareMark4 rarity={r.rarity} />
                    {r.met ? <Met4 /> : null}
                    <Price4 n={r.price} />
                  </li>
                ))}
              </ul>
            ) : (
              <GuideTo4 g={willCome(s) ? { why: "empty", line: `いま買えるものは、ないよ。${s.more}`, go: { to: s.use } } : { why: "full", line: "ぜんぶ買ったよ", go: { to: s.use } }} soft {...road} />
            )}
          </div>
          ))}
          {/* 買ったものは、売り物の下。上に並べると、進んだ人ほど売り物が画面の外へ下がっていった（2026-12-23） */}
          {mine ? (
            <section className="pl4-mine" aria-label="買ったもの">
              <h3 className="pl4-h">買ったもの</h3>
              {shelves.map((s) => (
                <BoughtList4 key={s.kind} rows={boughtRows(s.kind)} label={`${s.title}（準備中）`} />
              ))}
              {ready.length ? (
                <details className="pl4-fold" open={ready.length <= 2}>
                  <summary>
                    受け取った料理
                    <small>{ready.length}品</small>
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                      <path d="M5 9l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </summary>
                  <BoughtList4 rows={ready} label="受け取った料理" />
                </details>
              ) : null}
            </section>
          ) : null}
        </>
      )}
    </PlaceScreen4>
  );
}
