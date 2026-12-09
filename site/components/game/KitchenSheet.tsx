"use client";

/**
 * **かまどの広場。** 8口を1枚に並べ、使える口ごとに「作る・待つ・受け取る」。
 * まだ使えない口は、みんなであと何皿作ると使えるかだけを出す（G-36: 使えるようになるのは島で共有）。
 * 見出しの右に「？」（`words.ts` の `HELP.kitchen`）。
 *
 * 何を作るかを選ぶと、口に送るのは「どの口で・どの料理を」だけ。
 * 材料が減る・できあがる時刻は口が決める（G-90）。ここは答えの `me` を映すだけ。
 */

import { useState } from "react";
import { GAME_RECIPES, STOVES, cookMinutes, dishKey, findRecipe, masteryStars, materialKey, metricCount, recipeOrder, type MaterialId } from "@/content/game";
import { materialArt, stoveArt } from "./art";
import { Panel } from "./Help";
import Skip from "./Skip";
import { Bar, Go, Pic, Stars, useClock, type Play } from "./ui";
import { STARTER_DISH } from "./tutorial";
import { HELP, NAMES, dishImg, dishLocal, dishName, haveWord, leftWord, materialName, minutesWord } from "./words";

/** 料理1品に要るものと、いま持っている数 */
/** `plain` … 足りない材料を赤にしない（レシピ屋。材料が無くてもレシピは買えるので、赤は買う条件に読める。レビュー r5 words） */
export function Needs({ p, slug, plain }: { p: Play; slug: string; plain?: boolean }) {
  const r = findRecipe(slug);
  if (!r) return null;
  const rows: { key: string; img: string; name: string; need: number }[] = [
    ...Object.entries(r.uses).map(([m, n]) => ({
      key: materialKey(m as MaterialId),
      img: materialArt(m as MaterialId),
      name: materialName(m as MaterialId),
      need: n ?? 0,
    })),
    ...Object.entries(r.dishes ?? {}).map(([d, n]) => ({ key: dishKey(d), img: dishImg(d), name: dishName(d), need: n })),
  ];
  return (
    <span className="g-needs">
      {rows.map((x) => {
        const have = p.me.bag[x.key] ?? 0;
        return (
          <span key={x.key} className={plain || have >= x.need ? "g-need" : "g-need is-short"}>
            <Pic src={x.img} size={28} />
            {/* 「小麦 2こ使う（持っている 4）」の1行（「小麦 4／2」を 11px で積むと、どちらが持っている数か分からなかった。r4） */}
            <span className="g-need-txt">
              <span className="g-need-nm">{x.name}</span> <b>{x.need}こ</b>使う<small>（{haveWord(have)}）</small>
            </span>
          </span>
        );
      })}
    </span>
  );
}

export function canCook(p: Play, slug: string): boolean {
  const r = findRecipe(slug);
  if (!r) return false;
  for (const [m, n] of Object.entries(r.uses)) if ((p.me.bag[materialKey(m as MaterialId)] ?? 0) < (n ?? 0)) return false;
  for (const [d, n] of Object.entries(r.dishes ?? {})) if ((p.me.bag[dishKey(d)] ?? 0) < n) return false;
  return true;
}

export default function KitchenSheet({ p }: { p: Play }) {
  const t = useClock(p.now);
  const [pick, setPick] = useState<string | null>(null);
  const me = p.me;

  /* 案内の「かまどで、パンを焼いてみよう」は料理の名前を帯に入れない（スマホで切れた。レビュー r5 words）。
     行き先のパネルで、はじめの1品と、最初の空いたかまどを光らせる */
  const guideCook = p.step?.id === "cook";
  const firstIdle = STOVES.find((s) => s.id in me.stoves && !me.stoves[s.id])?.id;

  if (pick) {
    /* 並びはレシピ屋と同じ（`recipeOrder`）。かまどを替えても、料理の位置が変わらない */
    const mine = recipeOrder()
      .filter((slug) => me.recipes.includes(slug))
      .map((slug) => findRecipe(slug))
      .filter((r) => !!r);
    /*
     * 見出しにかまどの名前を入れない（「パプリカ焼き台で作る → チョコチーズケーキ」と読めてしまう。どのかまどでも
     * 全部の料理が作れる）。かまどの名前は一覧の行と帯にだけ出す
     */
    return (
      <Panel title="なにを作る？" help={HELP.kitchen} helpName={NAMES.kitchen} onClose={() => setPick(null)}>
        <ul className="g-list">
          {mine.map((r) => {
            const ok = canCook(p, r.slug);
            return (
              <li key={r.slug} className="g-row">
                <Pic src={dishImg(r.slug)} size={44} />
                <div className="g-row-main">
                  <b className="g-name">{dishName(r.slug)}</b>
                  {dishLocal(r.slug) && <span className="g-local">{dishLocal(r.slug)}</span>}
                  <span className="g-sub gp-cook-sub">
                    {minutesWord(cookMinutes(r.slug, me.cooked[r.slug] ?? 0))}
                    {(me.cooked[r.slug] ?? 0) > 0 && <Stars n={masteryStars(me.cooked[r.slug] ?? 0)} />}
                  </span>
                  <Needs p={p} slug={r.slug} />
                </div>
                <Go
                  disabled={!ok || p.busy}
                  guide={guideCook && r.slug === STARTER_DISH}
                  onClick={async () => {
                    const res = await p.act({ type: "cook.start", stove: pick, slug: r.slug });
                    if (res.ok) {
                      p.say(`${dishName(r.slug)}を作りはじめたよ`);
                      setPick(null);
                    }
                  }}
                >
                  作る
                </Go>
              </li>
            );
          })}
        </ul>
        {mine.length < GAME_RECIPES.length && (
          <p className="g-note">
            レシピ屋でレシピを買うと、作れる料理がふえます。
            {/* 行き方だけ（板を開くワープは置かない。G-128） */}
            {p.guideTo && (
              <button className="g-link" onClick={() => p.guideTo!("recipe")}>
                行き方
              </button>
            )}
          </p>
        )}
      </Panel>
    );
  }

  /* まだ使えないかまどは、次に開く1台だけ数と帯を出し、その先は1行にまとめる（レビュー r2 words。
     5行の「あと◯皿」が並ぶと、いま使えるかまどが埋もれる） */
  const closed = STOVES.filter((s) => !(s.id in me.stoves));
  const later = closed.length - 1;
  return (
    <Panel title={NAMES.kitchen} help={HELP.kitchen} onClose={p.close}>
      <ul className="g-list">
        {STOVES.map((s) => {
          const open = s.id in me.stoves;
          const job = me.stoves[s.id] ?? null;
          const vessel = stoveArt(s.id, open).src;
          if (!open && s.id !== closed[0]?.id) return null;
          if (!open) {
            const have = s.goal ? metricCount(s.goal.metric, p.island?.cooks ?? {}) : 0;
            const need = s.goal?.count ?? 0;
            return (
              <li key={s.id} className="g-row is-closed">
                {/* 閉じた口の絵は布をかけてある。影にしない（何のかまどかが見える） */}
                <Pic src={vessel} size={40} />
                <div className="g-row-main">
                  <b className="g-name">{s.name}</b>
                  <span className="g-sub">みんなで あと {Math.max(0, need - have).toLocaleString("ja-JP")}皿作ると使えます</span>
                  <Bar have={have} need={need} />
                </div>
              </li>
            );
          }
          if (!job) {
            return (
              <li key={s.id} className="g-row">
                <Pic src={vessel} size={40} />
                <div className="g-row-main">
                  <b className="g-name">{s.name}</b>
                  <span className="g-sub">空いています</span>
                </div>
                <Go disabled={p.busy} guide={guideCook && s.id === firstIdle} onClick={() => setPick(s.id)}>
                  作る
                </Go>
              </li>
            );
          }
          const left = job.endsAt - t;
          return (
            <li key={s.id} className={left <= 0 ? "g-row is-done" : "g-row is-busy"}>
              <Pic src={dishImg(job.slug)} size={44} />
              <div className="g-row-main">
                <b className="g-name">{dishName(job.slug)}</b>
                <span className="g-sub">
                  {s.name}・{leftWord(left)}
                </span>
                {left > 0 && <Skip p={p} job={s.id} left={left} first="すぐ仕上げる" />}
              </div>
              {left <= 0 && (
                <Go
                  tone="gold"
                  disabled={p.busy}
                  onClick={async () => {
                    const res = await p.act({ type: "cook.collect", stove: s.id });
                    if (res.ok) {
                      p.say(`${dishName(job.slug)}ができたよ`);
                      if (p.step?.id === "cook-take") p.close();
                    }
                  }}
                >
                  受け取る
                </Go>
              )}
            </li>
          );
        })}
        {later > 0 && (
          <li className="g-row is-closed">
            <div className="g-row-main">
              <span className="g-sub">ほかに{later}台。もっと先で使えるようになります</span>
            </div>
          </li>
        )}
      </ul>
    </Panel>
  );
}
