/**
 * **島のゲーム機能を、表紙の島として置く。**（`docs/island-game.md` G-10・G-80・G-82・G-83）
 *
 * いまの章に島の定義（`islands/index.ts`）があれば、表紙（`/`）と章の島（`/island/<章>`）は
 * この1枚になる。扉も重ねも出るボタンも無く、**島そのものが遊べる島。**
 *
 * ## 最初の画は全景（interaction.md 1.11）
 *
 * 焼いた HTML に入るもの:
 * - 全景のカメラで描いた**止まった1枚**（`site/public/game/poster/`。`tools/sprites/gameposter.mjs` が焼く）
 * - 街の9つの入口の**リンク**（`<a>`）と、見える**札**（G-84・1.12）。検索と読み上げにはここが入口の一覧になり、
 *   描き手が届く前でも、届いたあとでも、家と札を押した人はそのまま面へ行く
 * - 全景の解の CSS（札と1枚の置き場）。JS の無い読み手には 390×726 と 1280×688 の解を既定で出し、
 *   JS のある読み手には、枠の直後の小さな `<script>`（`farBoot`）が描画の前に枠を測って解き直す
 *   （前例: `site/app/layout.tsx` の `HANDOFF_SCRIPT`）。札と1枚がずれて出て、あとで跳ねることが無い
 *
 * 描き手（pixi）と絵は、島に触れてから取りにいく（`GameLive.tsx`）。
 *
 * サーバーでもブラウザでも描ける（フックを持たない）。公開の前（`GAME_PUBLIC` が false）は
 * `GameGate.tsx` がブラウザで読み込む（そのときは `<script>` が走らないので、`GameLive` が解く）。
 */

import "@/app/css/gameisle.css";
import { PLACES } from "@/components/island/layout";
import { UI } from "@/content/voice";
import { farBoot, farCss, farIn, farLayout, posterBoxes, type FarBootX, type FarIn, type Hud, type HudKey } from "./farLayout";
import { COVER_ART } from "./cover.gen";
import { EARLY_WALK } from "./early";
import { coverIslandOf, posterSrc } from "./islands/cover";
import type { IslandDef } from "./islands/types";
import GameLive, { type LookMap } from "./GameLive";

type Folk = { icon: string; days: number; score?: number };

/** JS の無い読み手に出す既定の枠（interaction.md 1.11。iPhone 390×844 と PC 1280×800 の島の枠） */
const BASE_PHONE: [number, number] = [390, 800];
const BASE_WIDE: [number, number] = [1280, 688];

/** 1.6 の表の箱で解いて、CSS の字にする（この面に無い箱は除く） */
function solved(inp: FarIn, W: number, H: number, x: FarBootX): string {
  let hud: Hud | null = null;
  if (x.drop.length) {
    hud = { ...farLayout(inp, W, H).hud };
    for (const k of x.drop) delete hud[k];
  }
  return farCss(farLayout(inp, W, H, hud), W, H, inp, x.posters);
}

/**
 * 島をながめるボタンの小さい地図（`GameLive` の `LookArt`）。島の外形（砂浜のいちばん外）・北の山・川・広場・
 * 入口の家の屋根を、絵の単位（viewBox 0 0 56 60。海の丸は中心 28,28・半径 21）に写す。
 * 外形だけを塗ると楕円の目玉に見えた（r4）ので、中身を島の定義から描く
 */
function lookMap(def: IslandDef): LookMap {
  const { cx, cy, squash, radii } = def.shore;
  const n = radii.length;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.sin(a) * radii[i], cy - Math.cos(a) * radii[i] * squash]);
  }
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  /* 海の丸（半径 21）の中に、まわりへ海が少し見える大きさで（幅 37・背 25 の箱） */
  const k = Math.min(37 / (x1 - x0), 25 / (y1 - y0));
  const ox = 28 - ((x1 - x0) * k) / 2;
  const oy = 29 - ((y1 - y0) * k) / 2;
  const u = (x: number) => Math.round((ox + (x - x0) * k) * 10) / 10;
  const v = (y: number) => Math.round((oy + (y - y0) * k) * 10) / 10;
  const path = (p: readonly (readonly [number, number] | readonly number[])[], close: boolean) =>
    p.map((q, i) => `${i ? "L" : "M"}${u(q[0])} ${v(q[1])}`).join("") + (close ? "Z" : "");
  const mountain = def.hills.find((h) => h.blocks && h.kind.includes("snow")) ?? null;
  /* 山の頂は、山の多角形の上のふちから3つ（左・まん中・右）を選ぶ */
  const peaks: [number, number][] = [];
  if (mountain) {
    const top = [...mountain.poly].sort((a, b) => a[1] - b[1]).slice(0, 6).sort((a, b) => a[0] - b[0]);
    for (const q of [top[0], top[Math.floor(top.length / 2)], top[top.length - 1]]) if (q) peaks.push([u(q[0]), v(q[1]) + 1.2]);
  }
  const roofs: [number, number][] = [];
  for (const p of PLACES) {
    const h = def.town[p.id];
    if (h && p.sign) roofs.push([u(h.x), v(h.y)]);
  }
  /* 雪の上の林（モミ）。島の箱の中の割合で、川（西寄り）と町（まん中）を避けた所に */
  const firs: [number, number][] = [
    [0.1, 0.48],
    [0.14, 0.66],
    [0.84, 0.4],
    [0.9, 0.6],
    [0.72, 0.84],
    [0.56, 0.88],
  ].map(([fx, fy]) => [u(x0 + (x1 - x0) * fx), v(y0 + (y1 - y0) * fy)]);
  return {
    k,
    firs,
    x0,
    y0,
    ox,
    oy,
    island: path(pts, true),
    c: [u(cx), v(cy)],
    river: def.river ? path(def.river.points.map((q) => [q.x, q.y]), false) : null,
    mountain: mountain ? path(mountain.poly, true) : null,
    peaks,
    square: def.centerpiece ? [u(def.centerpiece.x), v(def.centerpiece.y)] : [u(def.square.x), v(def.square.y)],
    roofs,
  };
}

export default function GameIsland({
  island,
  folk,
  cover = false,
  sign,
}: {
  island: string;
  folk: Folk[];
  cover?: boolean;
  /** 章の島の面では、島の名前の札がこの面の見出し（h1）になる（`IsleStage.tsx` と同じ） */
  sign?: { name: string; note: string };
}) {
  /* 焼くのは、描き手が描く版と同じ島（Ver.4）。名札・カメラ・止まった1枚・小さい地図がぜんぶここから出る */
  const def = coverIslandOf(island);
  if (!def) return null;
  const inp = farIn(def);
  /* 章の島の面には看板の一言の板と今日の島が無い（ロゴの箱に章の名前の札が座る） */
  const drop: HudKey[] = cover ? ["walk"] : ["say", "today", "tonight"];
  const x: FarBootX = { posters: posterBoxes(def.poster), drop };
  /* 絵が届く前の下地（島ぜんぶを縮めた、にじんだ1枚。字の中に入れて運ぶので、いちばんはじめから出る。遅い回線では、絵が上から
     少しずつ届くあいだ、画面の下半分が海の色だけだった。記録 #425） */
  const blur = `.gi-poster img{background:url(${COVER_ART.blur.phone}) 0 0/100% 100% no-repeat}@media(min-width:431px){.gi-poster img{background-image:url(${COVER_ART.blur.wide})}}`;
  const base = `${blur}${solved(inp, BASE_PHONE[0], BASE_PHONE[1], x)}@media (min-width:640px){${solved(inp, BASE_WIDE[0], BASE_WIDE[1], x)}}`;

  return (
    <>
      {/* JS の無い読み手の既定（390×800・1280×688 の解）。下の `#gi-far` があとに書かれて勝つ */}
      <style dangerouslySetInnerHTML={{ __html: base }} />
      <GameLive island={def.key} folk={folk} cover={cover} box={def.far.box} look={lookMap(def)}>
        <picture className="gi-poster">
          {/* 431px からは島ぜんぶの1枚（431〜639 の縦長の窓も、スマホの1枚では覆えない） */}
          <source media="(min-width: 431px)" srcSet={posterSrc(def.poster.wide.src)} />
          <img
            src={posterSrc(def.poster.phone.src)}
            alt=""
            width={Math.round(def.poster.phone.w * def.poster.phone.res)}
            height={Math.round(def.poster.phone.h * def.poster.phone.res)}
            fetchPriority="high"
            decoding="async"
            draggable={false}
          />
        </picture>
        {/*
          街の9つの入口（R-20 の順）。家の絵の箱が透明の押せる面、子の札が見える名前。
          どちらを押しても同じリンク。近景では束ごと隠す（HTML には残る）
        */}
        <nav className="gi-doors" aria-label={UI.doors}>
          {PLACES.map((p) =>
            def.town[p.id] ? (
              /* 札を出すのは看板の軒だけ（island-design 3章4・6章「引きでも名前を出すのは看板の6つまで」）。
                 看板の無い軒は家の絵が押せる面のまま、名前は読み上げに残す */
              <a key={p.id} className="gi-door" data-door={p.id} data-sign={p.sign ? "1" : undefined} href={p.href} aria-label={p.label}>
                <span className="gi-plate" aria-hidden="true">
                  {p.label}
                  <i className="gi-tail" />
                </span>
              </a>
            ) : null,
          )}
        </nav>
        {sign && (
          <h1 className="isle-sign gi-sign">
            <b>{sign.name}</b>
            <i>{sign.note}</i>
          </h1>
        )}
      </GameLive>
      {/* 描画の前に枠を測って解いた CSS の置き場（`farBoot` と `GameLive` が書く） */}
      <style id="gi-far" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: "" }} />
      <script dangerouslySetInnerHTML={{ __html: farBoot(inp, x) }} />
      {/* 束が届く前に押された「島を歩く」を覚えておく（`GameLive.tsx` が、動き出したら降りる） */}
      <script dangerouslySetInnerHTML={{ __html: EARLY_WALK }} />
    </>
  );
}
