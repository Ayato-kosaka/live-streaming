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

import { PLACES } from "@/components/island/layout";
import { UI } from "@/content/voice";
import { farBoot, farCss, farIn, farLayout, posterBoxes, type FarBootX, type FarIn, type Hud, type HudKey } from "./farLayout";
import { gameIslandOf } from "./islands";
import type { IslandDef, Rect } from "./islands/types";
import GameLive from "./GameLive";

type Folk = { icon: string; days: number; score?: number };

/** JS の無い読み手に出す既定の枠（interaction.md 1.11。iPhone 390×844 と PC 1280×800 の島の枠） */
const BASE_PHONE: [number, number] = [390, 726];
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

/** 島の外形（砂浜のいちばん外）を、島をながめるボタンの小さい地図の線にする（ワールド単位） */
function outline(def: IslandDef): string {
  const { cx, cy, squash, radii } = def.shore;
  const n = radii.length;
  let d = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    d += `${i ? "L" : "M"}${Math.round(cx + Math.sin(a) * radii[i])} ${Math.round(cy - Math.cos(a) * radii[i] * squash)}`;
  }
  return `${d}Z`;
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
  const def = gameIslandOf(island);
  if (!def) return null;
  const inp = farIn(def);
  /* 章の島の面には看板の一言の板と今日の島が無い（ロゴの箱に章の名前の札が座る） */
  const drop: HudKey[] = cover ? [] : ["say", "today"];
  const x: FarBootX = { posters: posterBoxes(def.poster), drop };
  const base = `${solved(inp, BASE_PHONE[0], BASE_PHONE[1], x)}@media (min-width:640px){${solved(inp, BASE_WIDE[0], BASE_WIDE[1], x)}}`;
  const box: Rect = def.far.box;

  return (
    <>
      {/* JS の無い読み手の既定（390×726・1280×688 の解）。下の `#gi-far` があとに書かれて勝つ */}
      <style dangerouslySetInnerHTML={{ __html: base }} />
      <GameLive island={def.key} folk={folk} cover={cover} box={box} minimap={outline(def)}>
        <picture className="gi-poster">
          {/* 431px からは島ぜんぶの1枚（431〜639 の縦長の窓も、スマホの1枚では覆えない） */}
          <source media="(min-width: 431px)" srcSet={def.poster.wide.src} />
          <img
            src={def.poster.phone.src}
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
              <a key={p.id} className="gi-door" data-door={p.id} href={p.href}>
                <span className="gi-plate">{p.label}</span>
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
    </>
  );
}
