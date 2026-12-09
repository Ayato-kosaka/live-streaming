/**
 * **遊ぶ島を、表紙の島として置く。**（`docs/island-game.md` G-10・G-80・G-83）
 *
 * いまの章に遊ぶ島の定義（`islands/index.ts`）があれば、表紙（`/`）と章の島（`/island/<章>`）は
 * この1枚になる。扉も重ねも出るボタンも無く、**島そのものが遊ぶ島。**
 *
 * ## 焼いた HTML に入るもの（最初の読み込み）
 *
 * - 降り立ったときのカメラで描いた**止まった1枚**（`site/public/game/poster/`。`tools/sprites/gameposter.mjs` が焼く）
 * - 街の9つの入口の**リンク**（`<a>`）。絵の家の上に、同じ物差しで重ねる。
 *   検索と読み上げにはここが入口の一覧になり、描き手が届く前に家を押した人はそのまま面へ行く
 *
 * 描き手（pixi）と絵は、島に触れてから取りにいく（`GameLive.tsx`）。
 *
 * ## 絵とリンクを、描き手と同じ場所に置く
 *
 * 描き手のカメラは「横幅に主人公が 5.6人ぶん」を段 `zoomStart` で寄せ、主人公の足元を
 * 横のまん中・縦の `FOOT` に置く（`layout.ts`）。CSS で同じ式を組む——1単位が何 px かを
 * 枠の大きさ（コンテナの単位）から出し（`--u`）、降り立つ点からの差を掛ける。
 * 物差しを変えたら絵を焼き直す。
 *
 * サーバーでもブラウザでも描ける（フックを持たない）。公開の前（`GAME_PUBLIC` が false）は
 * `GameGate.tsx` がブラウザで読み込む。
 */

import type { CSSProperties } from "react";
import { PLACES } from "@/components/island/layout";
import { FIGURE_W, houseArt } from "./art";
import { ACROSS, FOOT, PHONE_MAX, SPAN_H } from "./layout";
import { gameIslandOf } from "./islands";
import type { PosterDef } from "./islands/types";
import GameLive from "./GameLive";

type Folk = { icon: string; days: number; score?: number };

/** 家の上の札の背（ワールド単位。`scene.ts` の `hangSign`：字 15 の板＋吊りひも） */
const SIGN_H = 34;
/** 札の字1つの幅（ワールド単位）と、板の左右の余白 */
const SIGN_CH = 15;
const SIGN_PAD = 20;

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
  const { spawn } = def;
  const at = (p: PosterDef) => ({ x: p.x0 - spawn.x, y: p.y0 - spawn.y, w: p.w, h: p.h });
  const ph = at(def.poster.phone);
  const wd = at(def.poster.wide);
  const style = {
    "--span": +(FIGURE_W * ACROSS).toFixed(3),
    "--span-h": SPAN_H,
    "--z": def.zoomStart,
    "--foot": `${FOOT * 100}%`,
    "--p-x": ph.x,
    "--p-y": ph.y,
    "--p-w": ph.w,
    "--p-h": ph.h,
    "--w-x": wd.x,
    "--w-y": wd.y,
    "--w-w": wd.w,
    "--w-h": wd.h,
  } as CSSProperties;

  return (
    <GameLive island={def.key} folk={folk} cover={cover} style={style}>
      <picture className="gi-poster">
        <source media={`(min-width: ${PHONE_MAX}px)`} srcSet={def.poster.wide.src} />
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
      {/* 街の9つの入口。絵の家の上に重ねる（描き手が届いたら、押すのは描き手に譲る） */}
      <nav className="gi-doors" aria-label="島の入口">
        {PLACES.map((p) => {
          const h = def.town[p.id];
          if (!h) return null;
          const w = Math.max(houseArt(h.sprite, h.h).w, p.label.length * SIGN_CH + SIGN_PAD);
          const door = {
            "--dx": Math.round(h.x - w / 2 - spawn.x),
            "--dy": Math.round(h.y - h.h - SIGN_H - spawn.y),
            "--dw": Math.round(w),
            "--dh": Math.round(h.h + SIGN_H + 10),
          } as CSSProperties;
          return (
            <a key={p.id} className="gi-door" href={p.href} style={door}>
              <span className="sr-only">{p.label}</span>
            </a>
          );
        })}
      </nav>
      {sign && (
        <h1 className="isle-sign gi-sign">
          <b>{sign.name}</b>
          <i>{sign.note}</i>
        </h1>
      )}
    </GameLive>
  );
}
