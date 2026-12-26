"use client";

/**
 * **表紙の島の枠。** 止まった1枚と入口の札（`GameIsland.tsx` が焼く）の上に、HUD（島を歩く・メニュー・
 * 島の地図・今日の島・島をながめる）と押す面を最初から置いておき、島に触れたときに描き手と板の束
 * （`PlayLayer.tsx`。Ver.4 の島を描く人だけ、分かれ道 `PlayPick.tsx` が `v4/Isle4.tsx` を足して取る）を取りにいく（G-83）。
 *
 * ## 段（全景と近景）の持ち主はここ（interaction.md 1章）
 *
 * - `want` は頼んだ段（描き手へ渡す）、`view` は描き手が動き始めた段（`data-view`。HUD の出し入れは CSS だけ）。
 *   いつも全景で始め、段を覚えない
 * - 眠り（描き手がまだ来ていない）で「島を歩く」が押されたら、起こして `want` を持ち、描き手が描けたら動きつきで
 *   近景へ降りる。引きで遊びの場所を押しても何も起きない（降りるのは「島を歩く」だけ。G-129）
 * - 全景の解（`farLayout`）は、描画の前の `<script>` が1回、起きたあと（と枠が変わったとき・全景へ戻り始めたとき・
 *   案内の行き先が替わったとき）にここが**実測の HUD の箱で**解き直して、札の CSS と描き手の `setFar` に同じものを渡す
 *
 * ## 最初の読み込みに乗るのはここまで
 *
 * pixi・絵の表・板・口は、**触れるまで1バイトも取りにいかない**。解き直しの関数も `<script>` が残したもの
 * （`window.__giFar`）を使い、`farLayout.ts` を import しない（あちらは島の定義と料理の表を連れてくる）。
 * マウスのある広い画面（PC）は、画面が落ち着いたら待たずに描き手を取りにいく（触れる前から住人が歩いている）。
 *
 * ## 全景はページの一部、近景は全画面（G-80）
 *
 * 全景の押す面は `touch-action: manipulation`（払い・ピンチはページのまま）。全景はキーを取らない（押す面は焦点を持たない）。
 * **近景（島を歩く）は島の枠を画面いっぱいにし、ページを止める**（オーナーの指摘 2026-12-09。ジョイスティックを
 * 動かしたらページが動いてしまう・全画面のほうが楽しめる）。止めるのは、縦の送り・引っ張って読み直す・ピンチの拡大・
 * 字の選択。枠は `data-full` で `position: fixed` になり、元の場所には同じ高さの空き（`.gi-hold`）を残す
 * （下の面が詰まって、戻ったときに読んでいた所がずれないように）。島をながめるで全景に戻ると、止めたものを全部外し、
 * 送りの位置を入る前に戻す。
 */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from "react";
import { rememberVisit } from "@/components/today/visit";
import { GAME_PAUSED } from "@/content/game";
import { useAuth, useOwner } from "@/lib/auth";
import { hrefOf } from "@/content/kinds";
import { UI } from "@/content/voice";
import { doorBack, doorHome, holdBack, replaceUrl, rootBack } from "./backStack";
import { pausedFor } from "./pause";
import { holdFrames } from "./hold";
import { mayPrebuild, resumeWalk } from "./begin";
import { takeEarlyWalk } from "./early";
import { checkStale, renew } from "@/lib/fresh";
import Fallen from "@/components/fresh/Fallen";
import Guard from "./v4/Guard";
import { openSound } from "./v4/sound/tap";
import { usePress4 } from "./v4/ui/press4";
import Ride from "./v4/arrive/Ride";
import { useRide } from "./v4/arrive/useRide";
import type { FarBoot, FarOut, Hud, HudKey } from "./farLayout";
import type { Rect } from "./islands/types";
import type { PlayEls } from "./PlayLayer";
import type { Mode } from "./scene";
import { shutOthers } from "./v4/ui/inert4";

/* 歩く画面の束（取りにいって落ちたときの取り直しは、サイトの全部の束と同じ `@/lib/fresh` の `steadyAll`）。分かれ道（`PlayPick.tsx`）が、いまの版の遊ぶ層と Ver.4 の島のどちらかを描く（切り替えの目印1つで決まる） */
const PlayLayer = dynamic(() => import("./PlayPick"), { ssr: false });

type Folk = { icon: string; days: number; score?: number };

/** HUD の実測を 1.6 の表と同じとみなす差（px。7.3 の受け入れと同じ） */
const HUD_SLACK = 2;

/**
 * 要素の箱を、枠の左上からの px で。**offset の連なりで測る**（ロゴの入りの動きの transform に引きずられない）。
 * 出していない（display:none の）要素は null。近景で隠している（visibility:hidden）要素は箱のまま測る
 */
function boxOf(e: HTMLElement, root: HTMLElement): Rect | null {
  if (!e.getClientRects().length) return null;
  let x = 0;
  let y = 0;
  for (let n: HTMLElement | null = e; n; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  for (let n: HTMLElement | null = root; n; n = n.offsetParent as HTMLElement | null) {
    x -= n.offsetLeft;
    y -= n.offsetTop;
  }
  return [x, y, x + e.offsetWidth, y + e.offsetHeight];
}

/** HUD の箱の実測（interaction.md 1.6）。ロゴの箱は、章の島の面では章の名前の札 */
function measure(fr: HTMLElement, chapter: boolean): Hud {
  const ui = fr.parentElement?.querySelector<HTMLElement>(":scope > .hero-ui") ?? null;
  const pick: [HudKey, HTMLElement | null][] = [
    ["logo", chapter ? fr.querySelector<HTMLElement>(".gi-sign") : (ui?.querySelector<HTMLElement>(".hero-logo") ?? null)],
    ["say", chapter ? null : (ui?.querySelector<HTMLElement>(".hero-say") ?? null)],
    ["menu", fr.querySelector<HTMLElement>(".gm-watch")],
    ["islandMap", fr.querySelector<HTMLElement>(".gi-atlas")],
    /* 表紙の「島を歩く」は「今夜の配信」の箱の中に座る（`components/home/Tonight.tsx`） */
    chapter
      ? ["walk", fr.querySelector<HTMLElement>(".gi-walk")]
      : ["tonight", fr.parentElement?.querySelector<HTMLElement>(":scope > .hero-tn") ?? null],
  ];
  const hud: Hud = {};
  for (const [k, e] of pick) {
    const b = e ? boxOf(e, fr) : null;
    if (b && b[2] > b[0] && b[3] > b[1]) hud[k] = b;
  }
  return hud;
}

/** 解いた CSS を `#gi-far`（`GameIsland` が枠の直後に置いた）へ。無ければ作る（ブラウザで描いた面） */
function writeFar(css: string) {
  let st = document.getElementById("gi-far");
  if (!st) {
    st = document.createElement("style");
    st.id = "gi-far";
    document.head.appendChild(st);
  }
  if (st.textContent !== css) st.textContent = css;
}

/**
 * 段が替わったあとの焦点を当てる。出てくる側の道具は、`visibility` を 0.25s 遅らせて戻す（1.1 の「終わりの 150ms で出す」）
 * ので、描き手の動きが短いとまだ隠れていて焦点を受けない。そのときは戻りしだい（transitionend か 0.45s）当て直す。
 * 待つあいだに人が別の所へ焦点を移していたら、奪わない
 */
function focusSoon(el: HTMLElement | null) {
  if (!el) return;
  const before = document.activeElement;
  el.focus({ preventScroll: true });
  if (document.activeElement === el) return;
  const t = window.setTimeout(done, 450);
  function done() {
    window.clearTimeout(t);
    el!.removeEventListener("transitionend", done);
    if (document.activeElement === before || document.activeElement === document.body) el!.focus({ preventScroll: true });
  }
  el.addEventListener("transitionend", done);
}

/*
 * ---- HUD の絵（島を歩く・メニュー）。島を歩くの靴はメニューのアイコンと同じ画風の絵（`walk.webp`）、ほかはインラインの SVG ----
 * どちらも HUD の紙の色（クリーム）と縁の茶にそろえ、陰（下半分を少し濃く）・光（左上の白いすじ）・縁取りを持つ。
 * 押したときの沈みは CSS（`gameisle.css`）。1枚のページに同じ id の束を2つ置かないよう、塗りの id は頭に `gi-` を付ける
 */

/**
 * 島を歩く: 雪の丸い札（地の丸は `gameisle.css` の `.gi-walk-pic`）の上に、メニューのアイコンと同じ画風の靴
 * （`site/public/game/ui/menu4/walk.webp`）。靴は足踏みする（オーナー 2026-12-09「ブーツのアイコンが動いていたり」。記録 #362）
 */
function WalkArt() {
  return (
    <span className="gi-walk-art gi-walk-pic" aria-hidden="true">
      <img src="/game/ui/menu4/walk.webp" alt="" width={40} height={40} draggable={false} />
    </span>
  );
}

/**
 * 島のくらしを止めているあいだの札: 雪の丸い札の上に、金のリボンを掛けたプレゼントの箱（冬の市の島の「準備中」）。
 * 縁・陰・光は島を歩くのブーツと同じ。動かさない（押して遊べる見た目にしない）
 */
function PausedArt() {
  return (
    <svg className="gi-walk-art" viewBox="0 0 48 48" width={44} height={44} aria-hidden="true">
      <defs>
        <radialGradient id="gi-pause-snow" cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#e3f1fb" />
          <stop offset="1" stopColor="#bcd9ee" />
        </radialGradient>
        <linearGradient id="gi-pause-box" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2645a" />
          <stop offset="0.55" stopColor="#c7443b" />
          <stop offset="1" stopColor="#9c2f29" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="21.5" fill="url(#gi-pause-snow)" stroke="#a86115" strokeWidth="2.5" />
      <ellipse cx="24.5" cy="38.6" rx="13" ry="2.4" fill="#7fa6c4" opacity="0.55" />
      {/* 箱と蓋 */}
      <rect x="13.4" y="22.6" width="21.6" height="14.6" rx="2" fill="url(#gi-pause-box)" stroke="#5b3a15" strokeWidth="2.2" strokeLinejoin="round" />
      <rect x="11.4" y="17.6" width="25.6" height="6.4" rx="2" fill="#e8705f" stroke="#5b3a15" strokeWidth="2.2" strokeLinejoin="round" />
      {/* 金のリボン（縦）と結び目 */}
      <path d="M22.2 18.6h4v17.6h-4z" fill="#ffc93d" />
      <path d="M22.2 18.6v17.6M26.2 18.6v17.6" stroke="#a86115" strokeWidth="1.1" />
      <path
        d="M24.2 17.6C21.4 12.4 15.6 12.2 16.4 15.6 17 18 21.2 18.2 24.2 17.6ZM24.2 17.6C27 12.4 32.8 12.2 32 15.6 31.4 18 27.2 18.2 24.2 17.6Z"
        fill="#ffd34d"
        stroke="#a86115"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <circle cx="24.2" cy="17.4" r="1.9" fill="#ffc93d" stroke="#a86115" strokeWidth="1.4" />
      {/* 蓋の光と、きらめき */}
      <path d="M14.6 20h6" stroke="#ffd2c4" strokeWidth="1.5" strokeLinecap="round" opacity="0.85" />
      <path d="M37.6 9.4l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z" fill="#ffe58a" stroke="#c98a1d" strokeWidth="0.8" strokeLinejoin="round" />
      {/* 光 */}
      <path d="M10.5 12.5A17 17 0 0 1 20 6.6" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.9" />
    </svg>
  );
}

/** ほかの島へ: 海の丸の上に島が2つ並び、あいだを小舟が渡る（島を歩くの靴と同じ縁・陰・光） */
function AtlasArt() {
  return (
    <svg className="gi-atlas-art" viewBox="0 0 48 48" width={44} height={44} aria-hidden="true">
      <defs>
        <radialGradient id="gi-atlas-sea" cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#e9f7ff" />
          <stop offset="0.55" stopColor="#a9d7ef" />
          <stop offset="1" stopColor="#6fb0d6" />
        </radialGradient>
        <linearGradient id="gi-atlas-land" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#e6f0f4" />
          <stop offset="1" stopColor="#c7d9e2" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="21.5" fill="url(#gi-atlas-sea)" stroke="#a86115" strokeWidth="2.5" />
      {/* 波 */}
      <path d="M9 30.5c1.6-1.2 3.2-1.2 4.8 0M33 36.5c1.6-1.2 3.2-1.2 4.8 0" stroke="#e9f7ff" strokeWidth="1.5" strokeLinecap="round" fill="none" />
      {/* 奥の島（小さい・雪の木） */}
      <ellipse cx="33.5" cy="19.2" rx="8.6" ry="4.6" fill="#e6cf95" stroke="#5b3a15" strokeWidth="1.8" />
      <ellipse cx="33.5" cy="18" rx="6.6" ry="3.2" fill="url(#gi-atlas-land)" />
      <path d="M33.8 9.6l3.2 6.4h-6.4Z" fill="#4f8a52" stroke="#2f5a33" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M33.8 9.6l1.4 2.8h-2.8Z" fill="#ffffff" />
      {/* 手前の島（大きい・家の屋根） */}
      <ellipse cx="17" cy="29.4" rx="11" ry="6" fill="#e6cf95" stroke="#5b3a15" strokeWidth="2" />
      <ellipse cx="17" cy="27.9" rx="8.6" ry="4.3" fill="url(#gi-atlas-land)" />
      <path d="M12.6 27.4v-4.6l3.6-3 3.6 3v4.6Z" fill="#f6e3bf" stroke="#5b3a15" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M11.4 23.3l4.8-4.2 4.8 4.2" fill="none" stroke="#c8412f" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* 島をつなぐ航路と小舟 */}
      <path d="M26.6 26.6c2.4-.6 3.8-2 4.6-3.8" stroke="#ffffff" strokeWidth="1.4" strokeDasharray="1.6 1.8" strokeLinecap="round" fill="none" />
      <path d="M27 36.2h9.4l-1.8 2.6h-5.8Z" fill="#b8763a" stroke="#5b3a15" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M31.4 36.2v-6.4l4 5.2Z" fill="#fff8ea" stroke="#5b3a15" strokeWidth="1.2" strokeLinejoin="round" />
      {/* 光 */}
      <path d="M10.5 12.5A17 17 0 0 1 20 6.6" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.9" />
    </svg>
  );
}

/**
 * 島をながめる: 時計と同じ金の側と厚み・落ち影の丸に、海と雪の島の小さい地図（島の形・北の山・川・黄色い広場の
 * ツリー・赤い屋根）。島の形と川は島の定義から（`GameIsland` の `lookMap`）。自分の点は HTML の点（`.gi-look-dot`）。
 * 外形だけを塗った丸は目玉に見えた（r4 の指摘）ので、島の中身を描いて「島の地図」と読ませる
 */
export type LookMap = {
  /** 世界→絵（viewBox 0 0 56 60）: u = ox + (x − x0)·k、v = oy + (y − y0)·k */
  k: number;
  x0: number;
  y0: number;
  ox: number;
  oy: number;
  /** 島の外形（絵の単位の path） */
  island: string;
  /** 島の重心（雪の面を内へ縮める中心） */
  c: [number, number];
  river: string | null;
  mountain: string | null;
  /** 山の頂（絵の単位） */
  peaks: [number, number][];
  square: [number, number] | null;
  roofs: [number, number][];
  /** 雪の上の林（絵の単位） */
  firs: [number, number][];
};

function LookArt({ map }: { map: LookMap }) {
  const [cx, cy] = map.c;
  return (
    <svg className="gi-look-art" viewBox="0 0 56 60" aria-hidden="true">
      <defs>
        <linearGradient id="gi-look-gold" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#fff0a8" />
          <stop offset="0.35" stopColor="#f6cc4e" />
          <stop offset="0.75" stopColor="#e0a52c" />
          <stop offset="1" stopColor="#c0841c" />
        </linearGradient>
        <radialGradient id="gi-look-sea" cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#d6f1ff" />
          <stop offset="0.55" stopColor="#7cc3e6" />
          <stop offset="1" stopColor="#3f93c2" />
        </radialGradient>
        <linearGradient id="gi-look-snow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#eef5f8" />
          <stop offset="1" stopColor="#cfdfe8" />
        </linearGradient>
        <linearGradient id="gi-look-rock" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c9d3dc" />
          <stop offset="1" stopColor="#8d9aa8" />
        </linearGradient>
      </defs>
      {/* 厚み（押すと前の面がここまで沈む）。時計と同じ */}
      <circle className="gi-look-side" cx="28" cy="31.5" r="26" fill="#a86115" />
      <g className="gi-look-front">
        {/* 金の側 → 海 */}
        <circle cx="28" cy="28" r="26.2" fill="url(#gi-look-gold)" stroke="#5b3a15" strokeWidth="2.6" />
        <circle cx="28" cy="28" r="21.2" fill="url(#gi-look-sea)" stroke="#6b3f17" strokeWidth="1.4" />
        {/* 波 */}
        <path d="M11.5 36.5c1.5-1.1 3-1.1 4.5 0M39.5 41.5c1.5-1.1 3-1.1 4.5 0M40.5 15.5c1.3-.9 2.6-.9 3.9 0" stroke="#e9f7ff" strokeWidth="1.3" strokeLinecap="round" fill="none" />
        {/* 島: 砂浜の縁 → 雪の面 */}
        <path d={map.island} fill="#e6cf95" stroke="#5b3a15" strokeWidth="1.6" strokeLinejoin="round" />
        <path d={map.island} fill="url(#gi-look-snow)" transform={`translate(${cx} ${cy}) scale(0.84) translate(${-cx} ${-cy})`} />
        {/* 北の山（灰の岩に雪の頂） */}
        {map.mountain && <path d={map.mountain} fill="url(#gi-look-rock)" stroke="#5b3a15" strokeWidth="0.9" strokeLinejoin="round" />}
        {map.peaks.map(([x, y], i) => (
          <g key={i}>
            <path d={`M${x - 3} ${y + 3.4}L${x} ${y - 1.6}L${x + 3} ${y + 3.4}Z`} fill="#9aa8b6" stroke="#5b3a15" strokeWidth="0.9" strokeLinejoin="round" />
            <path d={`M${x - 1.2} ${y + 0.4}L${x} ${y - 1.6}L${x + 1.2} ${y + 0.4}Z`} fill="#ffffff" />
          </g>
        ))}
        {/* 林 */}
        {map.firs.map(([x, y], i) => (
          <path key={i} d={`M${x} ${y - 3}L${x + 1.6} ${y + 0.6}H${x - 1.6}Z`} fill="#4f8a52" stroke="#2f5a33" strokeWidth="0.6" strokeLinejoin="round" />
        ))}
        {/* 川 */}
        {map.river && (
          <>
            <path d={map.river} fill="none" stroke="#3f93c2" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            <path d={map.river} fill="none" stroke="#a9dcf5" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {/* 町の赤い屋根 */}
        {map.roofs.map(([x, y], i) => (
          <g key={i}>
            <rect x={x - 1.6} y={y - 2} width="3.2" height="2.4" fill="#f6e3bf" stroke="#5b3a15" strokeWidth="0.6" />
            <path d={`M${x - 2.3} ${y - 1.8}L${x} ${y - 4}L${x + 2.3} ${y - 1.8}Z`} fill="#c8412f" stroke="#5b3a15" strokeWidth="0.6" strokeLinejoin="round" />
          </g>
        ))}
        {/* 黄色い広場とツリー */}
        {map.square && (
          <g>
            <ellipse cx={map.square[0]} cy={map.square[1] + 0.6} rx="3.6" ry="2.1" fill="#f2c94c" stroke="#a86115" strokeWidth="0.8" />
            <path d={`M${map.square[0]} ${map.square[1] - 4.6}L${map.square[0] + 2.2} ${map.square[1] + 0.4}H${map.square[0] - 2.2}Z`} fill="#3f7d48" stroke="#24502c" strokeWidth="0.7" strokeLinejoin="round" />
            <circle cx={map.square[0]} cy={map.square[1] - 4.8} r="0.9" fill="#ffd34d" />
          </g>
        )}
        {/* 光 */}
        <path d="M8.4 19.6A21 21 0 0 1 19.4 7.6" stroke="#fffbe0" strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.95" />
        <path d="M11.6 24.4A17 17 0 0 1 17.6 14.6" stroke="#ffffff" strokeWidth="1.4" strokeLinecap="round" fill="none" opacity="0.7" />
      </g>
    </svg>
  );
}

/** メニュー: 金の側と木の縁の懐中時計（竜頭に雪）。ハートピアの時計のメニュー（0053 決定4）を、冬の島の色で */
function WatchArt() {
  return (
    <svg className="gm-art" viewBox="0 -8.5 56 68.5" aria-hidden="true">
      <defs>
        <linearGradient id="gi-watch-gold" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#fff0a8" />
          <stop offset="0.35" stopColor="#f6cc4e" />
          <stop offset="0.75" stopColor="#e0a52c" />
          <stop offset="1" stopColor="#c0841c" />
        </linearGradient>
        <linearGradient id="gi-watch-wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c58a52" />
          <stop offset="1" stopColor="#8e5730" />
        </linearGradient>
        <radialGradient id="gi-watch-dial" cx="40%" cy="35%" r="70%">
          <stop offset="0" stopColor="#fffdf4" />
          <stop offset="1" stopColor="#f6e6c2" />
        </radialGradient>
      </defs>
      {/* 厚み（押すと前の面がここまで沈む） */}
      <circle className="gm-art-side" cx="28" cy="31.5" r="26" fill="#a86115" />
      <g className="gm-art-front">
        {/* 吊り輪と竜頭。輪の上に雪（HUD の箱の上の余白 8px に収める） */}
        <circle cx="28" cy="-2.2" r="3.3" fill="none" stroke="#5b3a15" strokeWidth="4.8" />
        <circle cx="28" cy="-2.2" r="3.3" fill="none" stroke="url(#gi-watch-gold)" strokeWidth="2.2" />
        <rect x="23.2" y="-0.4" width="9.6" height="5" rx="1.8" fill="url(#gi-watch-gold)" stroke="#5b3a15" strokeWidth="1.8" />
        <path d="M25.8 1.1v2M28 1.1v2M30.2 1.1v2" stroke="#b57c1d" strokeWidth="1" strokeLinecap="round" />
        <path
          d="M23.8 -5.2C23.8 -6.9 25.5 -7.7 26.6 -6.9 27.4 -8.1 29.5 -8.1 30.1 -6.8 31.6 -7.2 32.7 -6 32.1 -4.9 31.2 -4.2 29.9 -4.8 28.9 -4.4 27.7 -3.9 26.3 -4.4 25.5 -4.8 24.6 -4.2 23.8 -4.5 23.8 -5.2Z"
          fill="#ffffff"
          stroke="#9bb8d2"
          strokeWidth="1"
          strokeLinejoin="round"
        />
        {/* 金の側 → 木の縁 → 文字盤 */}
        <circle cx="28" cy="28" r="26.2" fill="url(#gi-watch-gold)" stroke="#5b3a15" strokeWidth="2.6" />
        <circle cx="28" cy="28" r="20.6" fill="url(#gi-watch-wood)" stroke="#6b3f17" strokeWidth="1.4" />
        <circle cx="28" cy="28" r="16.6" fill="url(#gi-watch-dial)" stroke="#6b3f17" strokeWidth="1.4" />
        <g stroke="#7a4a1c" strokeLinecap="round">
          <path d="M28 13.6v3.4M28 39v3.4M13.6 28h3.4M39 28h3.4" strokeWidth="2.2" />
          <path d="M35.2 15.5l-.9 1.5M40.5 20.8l-1.5.9M40.5 35.2l-1.5-.9M35.2 40.5l-.9-1.5M20.8 40.5l.9-1.5M15.5 35.2l1.5-.9M15.5 20.8l1.5.9M20.8 15.5l.9 1.5" strokeWidth="1.3" />
        </g>
        {/* 針（10時10分） */}
        <path d="M28 28L20.6 23.4" stroke="#3d2a12" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M28 28L36.6 20.2" stroke="#3d2a12" strokeWidth="2" strokeLinecap="round" />
        <circle cx="28" cy="28" r="2.6" fill="#f2b33a" stroke="#5b3a15" strokeWidth="1.3" />
        {/* 光 */}
        <path d="M8.4 19.6A21 21 0 0 1 19.4 7.6" stroke="#fffbe0" strokeWidth="2.6" strokeLinecap="round" fill="none" opacity="0.95" />
        <path d="M18.4 22.4A11 11 0 0 1 23.6 16.4" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.8" />
      </g>
    </svg>
  );
}

export default function GameLive({
  island,
  folk,
  cover,
  box,
  look,
  children,
}: {
  island: string;
  folk: Folk[];
  /** 表紙のときだけ「今日の島」を置き、「島に降りた」を書き留める */
  cover: boolean;
  /** 島の外形（ワールド単位。`IslandDef.far.box`）。焼いた解が同じ島のものかを見分ける */
  box: Rect;
  /** 島をながめるボタンの中の小さい地図（島の定義から。`GameIsland` の `lookMap`）。自分の点もこの写しで置く */
  look: LookMap;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const stickBase = useRef<HTMLDivElement>(null);
  const stickKnob = useRef<HTMLDivElement>(null);
  const menuSlot = useRef<HTMLDivElement>(null);
  const watch = useRef<HTMLButtonElement>(null);
  const walkBtn = useRef<HTMLButtonElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  /** 描き手を呼んだか（呼んだら外さない） */
  const [woke, setWoke] = useState(false);
  /** 描き手が描き終わったか（止まった1枚を下げる） */
  const [live, setLive] = useState(false);

  /** 頼んだ段（描き手へ渡す）。いつも全景で始め、覚えない */
  const [want, setWant] = useState<Mode>("far");
  /** 描き手が動き始めた段（`data-view`）。HUD の出し入れはこれだけを見る */
  const [view, setView] = useState<Mode>("far");
  const viewRef = useRef(view);
  viewRef.current = view;
  /** 近景へ降ろす遊び場の鍵（戻るで帰ってきた扉の前）。降りきったら消す */
  const [pendingAt, setPendingAt] = useState<string | null>(null);
  /** 全景の解（`farLayout`） */
  const [far, setFar] = useState<FarOut | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  /** メニューのタイルに新しいもの（時計の赤い点） */
  const [fresh, setFresh] = useState(false);
  /** 住人と話している（HUD を隠す） */
  const [talk, setTalk] = useState(false);
  /** 案内の行き先（`tutorial.ts` の at）。時計の輪・全景の札の輪に使う */
  const [guide, setGuide] = useState<string | null>(null);
  /** 段が替わったときだけ読み上げる1行 */
  const [said, setSaid] = useState("");
  /** 押したボタンで段を替えたときだけ、終わりで焦点を移す（読み込みや描き手の都合では焦点を動かさない） */
  const focusNext = useRef<"surface" | "walk" | null>(null);
  /** 島をながめる。歩きながら、もう片方の指でも押せる（VU-90） */
  const lookPress = usePress4(() => {
    /* 物語の札・会話が出ているあいだは、島を離れない */
    if (document.querySelector(".st4-isle")) return;
    focusNext.current = "walk";
    setWant("far");
  });
  /** `<script>` が残した解く関数と数（無ければ束を取りにいく） */
  const fns = useRef<FarBoot | null>(null);
  const chapter = !cover;

  /*
   * **島のくらしを止めているか**（`content/game.ts` の `GAME_PAUSED`。緊急停止 2026-12-13）。止めているあいだは、どの道からも
   * 描き手（`PlayPick` から先。いまの版・Ver.4 とも）を起こさず、束も取りにいかない。押す・起こす・先読みの度に読む。
   * **あやと（ログインしたオーナー）と手元の配りだけは開く**（`pause.ts`。決定の記録 0089）。オーナーかどうかは画面が出てから
   * 分かるので、`open` が変わったら下の道（戻るの扉・`?walk=1`・先読み・広い画面の自動起動）を読み直す
   */
  const open = !pausedFor(useOwner());
  const openRef = useRef(open);
  openRef.current = open;
  const paused = useCallback(() => !openRef.current, []);
  const wake = useCallback(() => {
    if (!paused()) setWoke(true);
  }, [paused]);
  /**
   * 「島を歩く」の箱に、止めているあいだの札を出すか（焼いた HTML は旗のまま。あやとと手元の配りだけ、画面が出てから島を歩くに戻す）
   */
  const [pausedView, setPausedView] = useState(GAME_PAUSED);
  useEffect(() => setPausedView(!open), [open]);

  /*
   * ---- 押してから歩く画面が出るまで（第5周レビュー bugs 2・決定の記録 0109） ----
   * 近景を頼んだのに、まだ描き手が動き始めていないあいだが「じゅんび中」。押した瞬間にボタンを進みの輪と字に替えて
   * 二度押しを止め、島に着くまでの場面（`v4/arrive/Arrive.tsx`。バスで島へ向かう）を出す。
   * いつ出して、いつ消すかは `v4/arrive/useRide.ts`
   */
  const busy = want === "near" && view !== "near";
  useEffect(() => {
    if (busy) setSaid(UI.walkBusy);
  }, [busy]);
  const auth = useAuth();
  const ride = useRide({ busy, live, uid: auth.user === undefined ? undefined : (auth.user?.uid ?? null), token: auth.token });
  /* 場面の「トップへ戻る」で戻ったら、場面が消えたところで、押した札へ目当てを戻す（表紙のままで `view` は動かない） */
  const rideBack = useRef(false);
  const riding = ride !== null;
  useEffect(() => {
    if (riding || !rideBack.current) return;
    rideBack.current = false;
    frame.current?.querySelector<HTMLElement>(".gi-walk")?.focus({ preventScroll: true });
  }, [riding]);

  /*
   * 戻るで歩く画面の扉の段へ帰ってきた（扉からページへ出て、端末の戻るで戻った）なら、表紙を経ずに扉の前へ降りる
   * （第5周レビュー bugs 3。`backStack.ts` の `markDoor`）。紹介の面の「あやと島へ」（`/?walk=1`）も、ここで直接歩く画面を起こす
   */
  useEffect(() => {
    /* 止めているあいだは、戻るの扉の印も `?walk=1` も読まない（古い履歴や紹介の面のリンクから降りない） */
    if (paused()) return rootBack();
    /* 歩いている途中で落ちた・読み直された: 表紙に戻さず、同じ所から続ける（`begin.ts`。0108） */
    if (resumeWalk()) {
      setWoke(true);
      setWant("near");
      return;
    }
    /* 端末の戻るで扉の段へ帰ってきたか、扉から出たあと、ページの「島にもどる」・看板の島の印で帰ってきた */
    const at = doorBack() ?? doorHome();
    if (at) {
      setWoke(true);
      setPendingAt(at);
      setWant("near");
      return;
    }
    const u = new URL(window.location.href);
    /* 表紙から始める。読み直しで残った近景・板の段は、履歴から下ろす（戻るが空振りしない） */
    if (u.searchParams.get("walk") !== "1") return rootBack();
    u.searchParams.delete("walk");
    /* 道から外す（読み直しで、もう一度歩く画面を起こさない）。Next.js の印は落とさない（落とすと、板を × で閉じたときに
       ページが読み直されて表紙へ戻る。`backStack.ts` の `replaceUrl`） */
    replaceUrl(u.pathname + u.search + u.hash);
    setWoke(true);
    focusNext.current = "surface";
    setWant("near");
  }, [open, paused]);

  /* 束が届く前に押されていたら、いま押されたのと同じに島へ降りる（`early.ts`） */
  useEffect(() => {
    if (takeEarlyWalk() && !paused()) walkBtn.current?.click();
  }, [paused]);

  /*
   * 表紙を見ているあいだ、手の空いた時間に、歩く画面の束（描き手と板）と最初の一画面ぶんの絵を先読みする（`warm.ts`）。
   * マウスのある広い画面は、もう描き手を起こしにいくので要らない。回線を節約している端末では取りにいかない
   */
  const wokeRef = useRef(woke);
  wokeRef.current = woke;
  useEffect(() => {
    if (wokeRef.current || paused()) return;
    let idle = 0;
    let stop: (() => void) | null = null;
    let alive = true;
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    const run = () => {
      if (wokeRef.current) return;
      import("./warm").then((m) => {
        if (!alive || wokeRef.current || !m.mayWarm()) return;
        /* 束と絵がそろったら、描き手を起こして歩く画面を作りはじめる（マウスのある広い画面が、読み込みのあとにやっているのと同じ）。
           作るのは割れ目ごとに主導権を返す仕事（`slice.ts`）なので、ページを送る指は止まらない。
           押してから作ると 6 秒近く待つが、先に作っておけば、押したあとは近景へ寄るだけになる */
        const bundle = import("./PlayPick");
        const art = new Promise<void>((ok) => {
          stop = m.warmArt(m.firstArtSrcs(island), ok);
        });
        void Promise.all([bundle, art])
          .then(() => {
            /* 記憶の少ない端末（`tier.ts`）は、束と絵を取っておくだけにして、作るのは押されてから */
            if (!alive || wokeRef.current || !mayPrebuild()) return;
            idle = ric ? ric(wake, { timeout: 2500 }) : window.setTimeout(wake, 600);
          })
          /* 先読みが落ちても何もしない（押したときに取り直す。`lib/fresh.ts`） */
          .catch(() => {});
      }).catch(() => {});
    };
    /* 先読みは約 2MB（絵 1.9MB と描き手の束）。**表紙の最初の1画面の代金に入れない**ため、読み込みが終わってすぐではなく、
       人が表紙に触れた（指を置く・動かす・送る）ときか、表紙を見て12秒たったときに始める。
       表紙を見ただけで離れる人に、2MB を運ばせない。触れた人は「島を歩く」を押すまでに
       数秒あるので、先読みの役目（押したあとの待ち）はほぼ残る */
    let started = false;
    let timer = 0;
    const evs = ["pointerdown", "touchstart", "scroll", "keydown", "mousemove"] as const;
    const off = () => {
      for (const e of evs) window.removeEventListener(e, touch);
    };
    function touch() {
      if (started) return;
      started = true;
      off();
      window.clearTimeout(timer);
      idle = ric ? ric(run, { timeout: 1500 }) : window.setTimeout(run, 300);
    }
    const go = () => {
      for (const e of evs) window.addEventListener(e, touch, { passive: true });
      timer = window.setTimeout(touch, 12000);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      alive = false;
      window.removeEventListener("load", go);
      off();
      window.clearTimeout(timer);
      if (cic) cic(idle);
      else window.clearTimeout(idle);
      stop?.();
    };
    /* 起きたら止めない（取りかけの絵は描き手がそのまま使う）。島が替わったときだけやり直す */
  }, [island, wake, open, paused]);

  /* 枠の中が送られたら 0 に戻す（`overflow: clip` を持たない端末。`gameisle.css` の `.gi-frame`） */
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const back = () => {
      if (el.scrollLeft) el.scrollLeft = 0;
      if (el.scrollTop) el.scrollTop = 0;
    };
    back();
    el.addEventListener("scroll", back, { passive: true });
    return () => el.removeEventListener("scroll", back);
  }, []);
  /* キーボードで動いているあいだだけ、島の面の焦点の輪を見せる（`gameisle.css` の `.gi-surface:focus-visible`） */
  useEffect(() => {
    const html = document.documentElement;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab") html.setAttribute("data-gi-keys", "1");
    };
    const press = () => html.removeAttribute("data-gi-keys");
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", press, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      window.removeEventListener("pointerdown", press, true);
      press();
    };
  }, []);

  /*
   * ---- 全景を解く（interaction.md 2.4） ----
   * 枠は描画の前の `<script>` と同じく `getBoundingClientRect` で測る（端数まで同じにする。86svh は 725.84px のように割れる）。
   * HUD の実測が 1.6 の表と 2px 以内なら、表の箱で解く。`<script>` と同じ入力になり、起きたときに札が1つも動かない
   * （実測の offset は整数に丸まるので、そのまま渡すと 0.2px の差で候補の選びが替わることがある）
   */
  const solve = useCallback(() => {
    const f = fns.current;
    const fr = frame.current;
    if (!f || !fr) return;
    const r = fr.getBoundingClientRect();
    const W = r.width;
    const H = r.height;
    if (!W || !H) return;
    const t = f.F(f.I, W, H).hud;
    for (const k of f.X.drop) delete t[k];
    const m = measure(fr, chapter);
    /* 表との差が HUD_SLACK までの箱は、表の値で解く（最初の1枚と同じ答えにする）。1つだけ違う面で、ほかの箱の端数まで効かせない */
    for (const k of Object.keys(m) as HudKey[]) if (t[k] && m[k]!.every((v, i) => Math.abs(v - t[k]![i]) <= HUD_SLACK)) m[k] = t[k];
    /* 引きでは遊びの場所の札を出さない（G-129）。案内の行き先も札にしない */
    const out = f.F(f.I, W, H, m, null);
    writeFar(f.C(out, W, H, f.I, f.X.posters));
    setFar(out);
  }, [chapter]);

  useEffect(() => {
    const g = (window as unknown as { __giFar?: FarBoot }).__giFar;
    const same = !!g && g.I.box.every((v, i) => Math.abs(v - box[i]) < 0.5);
    if (same) {
      fns.current = g!;
      solve();
      return;
    }
    /* ブラウザで描いた面（`GameGate`・面の移り）は `<script>` が走らない。解く束をあとから取る */
    let alive = true;
    Promise.all([import("./farLayout"), import("./islands/cover")]).then(([m, isl]) => {
      const def = isl.coverIslandOf(island);
      if (!alive || !def) return;
      fns.current = {
        F: m.farLayout,
        C: m.farCss,
        I: m.farIn(def),
        X: { posters: m.posterBoxes(def.poster), drop: chapter ? ["say", "tonight"] : ["walk"] },
      };
      solve();
    }).catch(() => {
      /* 解く束が届かない。配り直しで消えていたのなら新しい画面へ（表紙が出たばかりで、失うものは無い） */
      void checkStale(0).then((old) => {
        if (old && alive) renew();
      });
    });
    return () => {
      alive = false;
    };
  }, [island, box, chapter, solve]);

  /* 枠の大きさが替わったら、rAF で1回にまとめて解き直す */
  useEffect(() => {
    const el = frame.current!;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(solve);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [solve]);

  /* 案内の行き先が替わったら（ふちの札・輪） */
  useEffect(() => {
    solve();
  }, [guide, solve]);

  const onMode = useCallback(
    (m: Mode, phase: "start" | "end") => {
      if (phase === "start") {
        setView(m);
        setWant(m);
        if (m === "far") solve();
        return;
      }
      if (m === "near") setPendingAt(null);
      setSaid(m === "near" ? UI.nowNear : UI.nowFar);
      const to = focusNext.current;
      focusNext.current = null;
      if (to === "surface" && m === "near") focusSoon(surface.current);
      else if (to === "walk" && m === "far") focusSoon(walkBtn.current);
    },
    [solve],
  );
  /*
   * 近景に降りているあいだ、端末の「戻る」の段を1つ持つ（戻るで全景へ。ページの外へは出ない）。
   * 板とメニューの段はこの上に重なるので、板を開いているときの戻るは板だけを閉じる（`backStack.ts`）。
   * 全景には段を持たない（全景で戻るは、ふつうにページを離れる）。「島をながめる」で全景へ戻ったときは、
   * 段を手放して履歴を自分で戻す
   */
  const nearView = view === "near";
  /* 引きではメニューを出さない（G-129）。引きへ戻り始めたら、開いていたパネルも閉じる */
  useEffect(() => {
    if (!nearView) setMenuOpen(false);
  }, [nearView]);
  useEffect(() => {
    if (!nearView) return;
    return holdBack(() => {
      focusNext.current = "walk";
      setWant("far");
    }, "near");
  }, [nearView]);
  /*
   * 近景は全画面で、ページを止める（G-80）。`<html>` に印（`gi-lock`）を付けて送りと引っ張りを止め、
   * iOS の拡大の身ぶり（gesturestart）と2本指の動きを止める。字の選択と払いは枠の CSS（`[data-full]`）が止める。
   * 戻ったら全部外し、送りの位置を入る前に戻す
   */
  const full = view === "near";
  useEffect(() => {
    if (!full) return;
    const de = document.documentElement;
    const y = window.scrollY;
    de.classList.add("gi-lock");
    const no = (e: Event) => e.preventDefault();
    const two = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    document.addEventListener("gesturestart", no, { passive: false });
    document.addEventListener("touchmove", two, { passive: false });
    /* 枠の外の表紙（見出しの帯・下の章）は隠れている。Tab と読み上げが、見えないリンクへ抜けない */
    const open = frame.current ? shutOthers(frame.current) : null;
    return () => {
      open?.();
      de.classList.remove("gi-lock");
      document.removeEventListener("gesturestart", no);
      document.removeEventListener("touchmove", two);
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
    };
  }, [full]);

  /** 主人公の足元を、島をながめるボタンの小さい地図の点へ（React を通さない） */
  const onMove = useCallback(
    (x: number, y: number) => {
      const d = dot.current;
      if (!d) return;
      /* 絵の単位（viewBox 0 0 56 60。幅が丸の 56）から、丸の箱の % へ */
      d.style.left = `${((look.ox + (x - look.x0) * look.k) / 56) * 100}%`;
      d.style.top = `${((look.oy + (y - look.y0) * look.k) / 56) * 100}%`;
      d.hidden = false;
    },
    [look],
  );

  /* 表紙のときは、ここが「島に降りた」を書き留める（`components/isle/IsleStage.tsx` と同じ。読むのは「今日の島」） */
  useEffect(() => {
    if (cover) rememberVisit();
  }, [cover]);

  /* マウスのある広い画面は、画面が落ち着いたら待たずに島を動かす */
  useEffect(() => {
    if (paused() || !window.matchMedia("(min-width: 640px) and (hover: hover) and (pointer: fine)").matches || !mayPrebuild()) return;
    let idle = 0;
    const go = () => {
      const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      idle = ric ? ric(wake, { timeout: 2500 }) : window.setTimeout(wake, 600);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      window.removeEventListener("load", go);
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (cic) cic(idle);
      else window.clearTimeout(idle);
    };
  }, [wake, open, paused]);

  /*
   * 押す面。触れたら描き手を呼ぶ。引きで遊びの場所を押しても降りない（ワープを置かない。G-128・G-129）。
   * 近景で押した所へ歩くのは、描き手が自分で見る
   */
  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    wake();
  };
  /*
   * 描き手が描けるまでに全景で押された所（最初の1回だけ）。描けたら同じ所を押したことにして、区画なら板、店ならお知らせを返す
   * （表紙の絵を押して何も起きない、を残さない。G-155・記録 #372）。指で送った・引いたは押したに数えない（click だけ）
   */
  const [firstTap, setFirstTap] = useState<{ x: number; y: number; t: number } | null>(null);
  const onTap = (e: MouseEvent<HTMLDivElement>) => {
    if (live || near || firstTap || e.button > 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    setFirstTap({ x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() });
  };

  const onReady = useCallback(() => setLive(true), []);

  const [els, setEls] = useState<PlayEls | null>(null);
  useEffect(() => {
    if (!woke || els) return;
    setEls({
      host: host.current!,
      surface: surface.current!,
      keys: surface.current!,
      stickBase: stickBase.current!,
      stickKnob: stickKnob.current!,
      menuSlot: menuSlot.current!,
      watch: watch.current!,
    });
  }, [woke, els]);

  const guideMenu = !!guide && guide.startsWith("menu:") && !menuOpen;
  const near = view === "near";

  return (
    <>
    {/* 近景で枠が画面いっぱいに出ているあいだ、元の場所に同じ高さを残す（下の面を詰めない） */}
    {full && <div className="gi-hold" data-cover={cover ? "1" : undefined} aria-hidden="true" />}
    <div
      className="gi-frame"
      data-cover={cover ? "1" : undefined}
      ref={frame}
      data-live={live ? "1" : undefined}
      data-view={view}
      data-ride={ride && !ride.out ? "1" : undefined}
      data-full={full ? "1" : undefined}
      data-talk={talk ? "1" : undefined}
    >
      <div className="gi-world" ref={host} />
      {/* 止まった1枚と、入口の札（`GameIsland.tsx` が焼く） */}
      {children}

      {/* 島を歩く（全景の下のまん中）。眠りで押されたら起こして、描けたら近景へ。
          **止めているあいだは同じ箱に「大型アップデート準備中」の札**を置き、押すと遊び方の面へ行くだけ（`GAME_PAUSED`）。
          箱が同じなので、全景の入口の札の解は1つも動かない */}
      {pausedView ? (
        <Link
          className="gi-walk is-paused"
          href={hrefOf("/play")}
          prefetch={false}
          aria-label={`${UI.pausedNote}遊び方を見る`}
          title={UI.pausedNote}
        >
          <PausedArt />
          <span className="gi-walk-cap">
            <span className="gi-pause-top">{UI.pausedTop}</span>
            <span className="gi-pause-cap">{UI.pausedCap}</span>
          </span>
        </Link>
      ) : (
      <button
        type="button"
        className={busy ? "gi-walk is-busy" : "gi-walk"}
        data-to="walk"
        ref={walkBtn}
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        onPointerDown={() => {
          holdFrames(250);
        }}
        onClick={() => {
          holdFrames(250);
          /* じゅんび中は押しても何もしない（二度押しで段の頼みが重ならないように） */
          if (busy) return;
          /* 音は、人が押した操作の中でしか開けられない */
          openSound();
          focusNext.current = "surface";
          /* 先に押した所より、いま頼んだ「島を歩く」。表紙で押した建物の板やページが、島に着いてから開かない */
          setFirstTap(null);
          /* 押した見た目（ボタンの輪と字）を先に描く。描き手を起こす（歩く画面を組み立てる）のは、その1フレームが描かれたあと。
             同じ押下の中で起こすと、組み立ての分だけ押した見た目が遅れる（#944） */
          setWant("near");
          /* 開いたまま配り直されていたら、降りる前に新しい版へ替える（降りてから落ちるより先に。0113） */
          void checkStale().then((old) => {
            if (old && viewRef.current !== "near") renew(true);
          });
          if (wokeRef.current) return;
          let called = false;
          const go = () => {
            if (called) return;
            called = true;
            wake();
          };
          requestAnimationFrame(() => requestAnimationFrame(go));
          /* 裏のタブなどで rAF が来なくても起こす */
          window.setTimeout(go, 120);
        }}
      >
        {busy ? <span className="gi-walk-ring" aria-hidden="true" /> : <WalkArt />}
        <span className="gi-walk-cap">{busy ? UI.walkBusy : UI.walk}</span>
      </button>
      )}

      {/* 島に着くまでの場面（バスで島へ向かう）。画面いっぱいに、HUD の上へ出す */}
      {ride && (
        <Ride
          view={ride}
          live={live}
          frame={frame}
          onBack={() => {
            setWant("far");
            rideBack.current = true;
          }}
        />
      )}

      {/* 島をながめる（近景の左上。メニューと左右対称）。丸の中は島の小さい地図と自分の点 */}
      <button
        type="button"
        className="gi-look"
        {...lookPress}
      >
        <span className="gi-look-face" aria-hidden="true">
          <LookArt map={look} />
          <span className="gi-look-dot" ref={dot} hidden />
        </span>
        <span className="gi-look-cap">{UI.lookAround}</span>
      </button>

      <div
        className="gi-surface"
        ref={surface}
        tabIndex={near ? 0 : -1}
        role={near ? "application" : undefined}
        aria-label={near ? "島" : undefined}
        aria-hidden={near ? undefined : true}
        onPointerDown={onDown}
        onClick={onTap}
        onPointerMove={(e) => e.pointerType === "mouse" && wake()}
        onFocus={wake}
      />

      {/* ジョイスティック（近景だけ）。**いつも同じ場所に見えていて、ここだけが指を取る** */}
      <div className="gi-stick" ref={stickBase} aria-hidden onPointerDown={wake}>
        <div className="gi-knob" ref={stickKnob} />
      </div>

      {/*
        メニュー（時計。interaction.md 3.1）。パネルは遊ぶ層が `.gm-slot` に出す。**引きでは出さない**（G-129）。
        要素は残して隠す（遊ぶ層が時計の要素を持っている）
      */}
      <div className="gm" hidden={!near} data-open={menuOpen ? "true" : "false"} data-fresh={fresh ? "true" : "false"}>
        <button
          type="button"
          className={guideMenu ? "gm-watch is-guide" : "gm-watch"}
          ref={watch}
          aria-expanded={menuOpen}
          aria-controls="gm-panel"
          onClick={() => {
            wake();
            setMenuOpen((o) => !o);
          }}
        >
          <span className="gm-face" aria-hidden="true">
            <WatchArt />
          </span>
          <span className="gm-cap">{UI.menu}</span>
          <span className="gm-dot" aria-hidden="true" />
        </button>
        <div className="gm-slot" ref={menuSlot} />
      </div>

      {/* 島の連なり（ほかの島）へ。島の移動は全景だけ */}
      <Link className="gi-atlas" href="/island" prefetch={false} aria-label={`${UI.atlasCap}（${UI.atlas}）`}>
        <span className="gi-atlas-btn">
          <AtlasArt />
        </span>
        <span className="gi-atlas-cap" aria-hidden="true">
          {UI.atlasCap}
        </span>
      </Link>


      {/* 段が替わったときだけ読み上げる（画面には出さない） */}
      <p className="sr-only" role="status">
        {said}
      </p>

      {/* 止めているあいだは、何かの道で起きても描き手を置かない（束を取りにいかない） */}
      {woke && els && !pausedView && (
        /* 歩く画面が描けなかったとき（束を取り直しても落ちた・描画の例外）に、ページごと真っ白にしない。島の絵の上に
           「ひらきなおす」を出す（2026-12-19・決定の記録 0113）。表紙を見ているあいだに先に作りはじめて落ちたのなら、
           表紙はそのまま使えるので何も出さず、「島を歩く」を押したときに出す */
        <Guard name="島" fallen={want === "near" || near ? <Fallen walk /> : null}>
        <PlayLayer
          island={island}
          els={els}
          folk={folk}
          firstTap={firstTap}
          onReady={onReady}
          mode={want}
          pendingAt={pendingAt}
          onMode={onMode}
          far={far}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          onFresh={setFresh}
          onTalk={setTalk}
          onMove={onMove}
          cover={cover}
          onGuide={setGuide}
        />
        </Guard>
      )}
    </div>
    </>
  );
}
