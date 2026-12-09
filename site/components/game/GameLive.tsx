"use client";

/**
 * **表紙の島の枠。** 止まった1枚と入口の札（`GameIsland.tsx` が焼く）の上に、HUD（島を歩く・メニュー・
 * 島の地図・今日の島・島をながめる）と押す面を最初から置いておき、島に触れたときに描き手と板の束
 * （`PlayLayer.tsx`）を取りにいく（G-83）。
 *
 * ## 段（全景と近景）の持ち主はここ（interaction.md 1章）
 *
 * - `want` は頼んだ段（描き手へ渡す）、`view` は描き手が動き始めた段（`data-view`。HUD の出し入れは CSS だけ）。
 *   いつも全景で始め、段を覚えない
 * - 眠り（描き手がまだ来ていない）で「島を歩く」や遊びの場所が押されたら、起こして `want` と `pendingAt` を持ち、
 *   描き手が描けたら動きつきで近景へ降りる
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
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Today from "@/components/today/Today";
import { rememberVisit } from "@/components/today/visit";
import { PLACE_LABEL, UI } from "@/content/voice";
import { doorBack, holdBack } from "./backStack";
import { posterOf } from "./local";
import type { FarBoot, FarOut, Hud, HudKey } from "./farLayout";
import type { Rect } from "./islands/types";
import type { PlayEls } from "./PlayLayer";
import type { Mode } from "./scene";

const PlayLayer = dynamic(() => import("./PlayLayer"), { ssr: false });

type Folk = { icon: string; days: number; score?: number };

/** 押した（指が動かずに離れた）とみなす、動きと時間の上限。描き手（`scene.ts`）と同じ */
const TAP_SLOP = 10;
const TAP_MS = 450;
/** 眠りの全景で遊びの場所・予定地・ツリーを押したとみなす、いちばん小さい当たり（px） */
const TAP_MIN = 48;
/** HUD の実測を 1.6 の表と同じとみなす差（px。7.3 の受け入れと同じ） */
const HUD_SLACK = 2;

type PlaceId = keyof typeof PLACE_LABEL;
/** 全景の札の id（`PLACE_LABEL` の鍵）を、描き手・案内の遊び場の id に（きせかえ小屋だけ名前が違う） */
/* 遊び場の id は `tutorial.ts` の `WARDROBE_AT` と同じ。表紙の束を軽くするため、ここでは字で持つ */
const spotOfPlace = (id: string) => (id === "wear" ? "wardrobe" : id);
const placeOfSpot = (id: string | null) => (id === "wardrobe" ? "wear" : id);
const isPlace = (id: string | null): id is PlaceId => !!id && Object.prototype.hasOwnProperty.call(PLACE_LABEL, id);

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
    ["today", fr.querySelector<HTMLElement>(".gi-today")],
    ["menu", fr.querySelector<HTMLElement>(".gm-watch")],
    ["islandMap", fr.querySelector<HTMLElement>(".gi-atlas")],
    ["walk", fr.querySelector<HTMLElement>(".gi-walk")],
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
 * ---- HUD の2つの絵（島を歩く・メニュー）。インラインの SVG で描く（絵文字・既製のアイコンを使わない） ----
 * どちらも HUD の紙の色（クリーム）と縁の茶にそろえ、陰（下半分を少し濃く）・光（左上の白いすじ）・縁取りを持つ。
 * 押したときの沈みは CSS（`gameisle.css`）。1枚のページに同じ id の束を2つ置かないよう、塗りの id は頭に `gi-` を付ける
 */

/** 島を歩く: 雪の上の足あとと、毛皮の縁のついた冬のブーツ（丸い雪の札の上） */
function WalkArt() {
  return (
    <svg className="gi-walk-art" viewBox="0 0 48 48" width={44} height={44} aria-hidden="true">
      <defs>
        <radialGradient id="gi-walk-snow" cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#e3f1fb" />
          <stop offset="1" stopColor="#bcd9ee" />
        </radialGradient>
        <linearGradient id="gi-walk-boot" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d79a55" />
          <stop offset="0.55" stopColor="#b8763a" />
          <stop offset="1" stopColor="#8f5524" />
        </linearGradient>
      </defs>
      <circle cx="24" cy="24" r="21.5" fill="url(#gi-walk-snow)" stroke="#a86115" strokeWidth="2.5" />
      {/* 雪の上の足あと（ブーツのうしろへ続く） */}
      <g fill="#8fb6d3">
        <ellipse cx="8.6" cy="22.5" rx="2.3" ry="3.4" transform="rotate(-28 8.6 22.5)" />
        <ellipse cx="11.6" cy="31.4" rx="2.3" ry="3.4" transform="rotate(-18 11.6 31.4)" />
      </g>
      <g fill="#b7d2e6">
        <circle cx="10.6" cy="18.6" r="1" />
        <circle cx="13.6" cy="27.4" r="1" />
      </g>
      {/* ブーツ: 影 → 底 → 革 → 毛皮の縁 */}
      <ellipse cx="29" cy="39.2" rx="12.5" ry="2.4" fill="#7fa6c4" opacity="0.55" />
      <path
        d="M17.6 15.2H29.2V25.1C33.8 25.4 39.6 28 40 32.8V34.9H17.2Z"
        fill="url(#gi-walk-boot)"
        stroke="#5b3a15"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <rect x="15.8" y="33.6" width="25.8" height="4.8" rx="2.4" fill="#5e3b1a" stroke="#4a2d10" strokeWidth="1.6" />
      <path d="M20.4 19.5V31" stroke="#f3cf9c" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
      <path d="M24.4 21.6l4.2 1.1M24.4 25l5.2 1.2" stroke="#f6dcae" strokeWidth="1.5" strokeLinecap="round" />
      <path
        d="M15.4 15.4C14.9 11.7 17.4 9.7 19.9 10.6 21.4 8.6 24.5 8.6 26 10.4 28.5 9.1 31.6 10.6 31.1 14.1 31.6 16.9 29.1 17.9 27.1 17.1 25.6 18.6 22 18.6 20.5 17.3 18.5 18.5 15.7 17.9 15.4 15.4Z"
        fill="#fff8ea"
        stroke="#5b3a15"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path d="M18.6 13.2c.8-.9 2-1.2 3-.8M24.2 12.2c.9-.6 2-.7 2.9-.2" stroke="#e7d2ad" strokeWidth="1.3" strokeLinecap="round" fill="none" />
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
  const [poster, setPoster] = useState<"phone" | "wide" | null>(null);
  /** 枠の大きさ（今日の島の置き場を決める。焼いた HTML は幅を知らないので、測るまでは出さない） */
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  const press = useRef<{ id: number; x: number; y: number; t: number } | null>(null);

  /** 頼んだ段（描き手へ渡す）。いつも全景で始め、覚えない */
  const [want, setWant] = useState<Mode>("far");
  /** 描き手が動き始めた段（`data-view`）。HUD の出し入れはこれだけを見る */
  const [view, setView] = useState<Mode>("far");
  /** 近景へ降ろす遊び場の鍵（眠りで押された・全景の札・描き手の onFarPick）。降りきったら消す */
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
  const guideRef = useRef<string | null>(null);
  guideRef.current = guide;
  /** 段が替わったときだけ読み上げる1行 */
  const [said, setSaid] = useState("");
  /** 押したボタンで段を替えたときだけ、終わりで焦点を移す（読み込みや描き手の都合では焦点を動かさない） */
  const focusNext = useRef<"surface" | "walk" | null>(null);
  /** `<script>` が残した解く関数と数（無ければ束を取りにいく） */
  const fns = useRef<FarBoot | null>(null);
  const chapter = !cover;

  const wake = useCallback(() => setWoke(true), []);

  /*
   * ---- 押してから歩く画面が出るまで（第5周レビュー bugs 2） ----
   * 近景を頼んだのに、まだ描き手が動き始めていないあいだが「じゅんび中」。押した瞬間にボタンを進みの輪と字に替えて
   * 二度押しを止め、0.5 秒を超えたら島の絵の上に暗転の幕を出す（押せたことが分かるように。待ちが長い端末だけに出す）
   */
  const busy = want === "near" && view !== "near";
  const [dim, setDim] = useState(false);
  useEffect(() => {
    if (!busy) {
      setDim(false);
      return;
    }
    setSaid(UI.walkBusy);
    const t = window.setTimeout(() => setDim(true), 500);
    return () => window.clearTimeout(t);
  }, [busy]);

  /*
   * 戻るで歩く画面の扉の段へ帰ってきた（扉からページへ出て、端末の戻るで戻った）なら、表紙を経ずに扉の前へ降りる
   * （第5周レビュー bugs 3。`backStack.ts` の `markDoor`）。紹介の面の「あやと島へ」（`/?walk=1`）も、ここで直接歩く画面を起こす
   */
  useEffect(() => {
    const at = doorBack();
    if (at) {
      setWoke(true);
      setPendingAt(at);
      setWant("near");
      return;
    }
    const u = new URL(window.location.href);
    if (u.searchParams.get("walk") !== "1") return;
    u.searchParams.delete("walk");
    /* Next.js の印（__NA）を外して渡すと、Next.js が自分の道も書き換える（読み直しで、もう一度歩く画面を起こさない） */
    const st: Record<string, unknown> = { ...((window.history.state as Record<string, unknown> | null) ?? {}) };
    delete st.__NA;
    window.history.replaceState(st, "", u.pathname + u.search + u.hash);
    setWoke(true);
    focusNext.current = "surface";
    setWant("near");
  }, []);

  /*
   * 表紙を見ているあいだ、手の空いた時間に、歩く画面の束（描き手と板）と最初の一画面ぶんの絵を先読みする（`warm.ts`）。
   * マウスのある広い画面は、もう描き手を起こしにいくので要らない。回線を節約している端末では取りにいかない
   */
  const wokeRef = useRef(woke);
  wokeRef.current = woke;
  useEffect(() => {
    if (wokeRef.current) return;
    let idle = 0;
    let stop: (() => void) | null = null;
    let alive = true;
    const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    const run = () => {
      if (wokeRef.current) return;
      import("./warm").then((m) => {
        if (!alive || wokeRef.current || !m.mayWarm()) return;
        void import("./PlayLayer");
        stop = m.warmArt(m.firstArtSrcs(island));
      });
    };
    const go = () => {
      idle = ric ? ric(run, { timeout: 4000 }) : window.setTimeout(run, 1500);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      alive = false;
      window.removeEventListener("load", go);
      if (cic) cic(idle);
      else window.clearTimeout(idle);
      stop?.();
    };
    /* 起きたら止めない（取りかけの絵は描き手がそのまま使う）。島が替わったときだけやり直す */
  }, [island]);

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
    const keys = Object.keys(t) as HudKey[];
    const same =
      keys.length === Object.keys(m).length && keys.every((k) => !!m[k] && m[k]!.every((v, i) => Math.abs(v - t[k]![i]) <= HUD_SLACK));
    const g = guideRef.current;
    const out = f.F(f.I, W, H, same ? t : m, isPlace(placeOfSpot(g)) ? (placeOfSpot(g) as PlaceId) : null);
    writeFar(f.C(out, W, H, f.I, f.X.posters));
    setFar(out);
    setSize((o) => (o && o.W === W && o.H === H ? o : { W, H }));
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
    Promise.all([import("./farLayout"), import("./islands")]).then(([m, isl]) => {
      const def = isl.gameIslandOf(island);
      if (!alive || !def) return;
      fns.current = {
        F: m.farLayout,
        C: m.farCss,
        I: m.farIn(def),
        X: { posters: m.posterBoxes(def.poster), drop: chapter ? ["say", "today"] : [] },
      };
      solve();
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
    return () => {
      de.classList.remove("gi-lock");
      document.removeEventListener("gesturestart", no);
      document.removeEventListener("touchmove", two);
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo(0, y);
    };
  }, [full]);

  /** 近景へ、その場所の前に降りる（全景の遊びの場所の札・描き手の onFarPick・眠りで押した所） */
  const pick = useCallback(
    (spot: string) => {
      wake();
      focusNext.current = "surface";
      /* 全景の札の id は PLACE_LABEL の鍵（きせかえ小屋は "wear"）。描き手と案内の遊び場の id は "wardrobe" */
      setPendingAt(spotOfPlace(spot));
      setWant("near");
    },
    [wake],
  );
  const onFarPick = useCallback((spot: string) => pick(spot), [pick]);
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

  /* 最初の1枚を作る道具（`tools/sprites/gameposter.mjs`）だけが使う。本番の面では開かない（`local.ts`） */
  useEffect(() => {
    const p = posterOf();
    if (p) {
      setPoster(p);
      setWoke(true);
    }
  }, []);

  /* マウスのある広い画面は、画面が落ち着いたら待たずに島を動かす */
  useEffect(() => {
    if (!window.matchMedia("(min-width: 640px) and (hover: hover) and (pointer: fine)").matches) return;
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
  }, [wake]);

  /*
   * 押す面。触れたら描き手を呼ぶ。描き手が届く前の全景で「押した」（指が動かずに離れた）なら、
   * 遊びの場所・予定地・ツリーの絵の上かを見て、そこへ降りる（1.2。地面や家の絵なら何もしない）。
   * 届いたあとは描き手が自分で見る（`onFarPick`）
   */
  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    wake();
    if (live || view !== "far") return;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onUp = (e: PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (live || view !== "far" || !p || p.id !== e.pointerId) return;
    if (performance.now() - p.t > TAP_MS || Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP) return;
    const f = fns.current;
    const fr = frame.current;
    if (!f || !far || !fr) return;
    const r = fr.getBoundingClientRect();
    const tx = e.clientX - r.left;
    const ty = e.clientY - r.top;
    const W = r.width;
    const H = r.height;
    const order = ["play", "plot", "tree"];
    for (const kind of order) {
      for (const o of f.I.others) {
        if (o.kind !== kind || o.id.startsWith("reserved:") || (kind === "play" && !o.label)) continue;
        const a = o.art;
        let x0 = (a[0] - far.cx) * far.s + W / 2;
        let x1 = (a[2] - far.cx) * far.s + W / 2;
        let y0 = (a[1] - far.cy) * far.s + H / 2;
        let y1 = (a[3] - far.cy) * far.s + H / 2;
        const ex = Math.max(0, (TAP_MIN - (x1 - x0)) / 2);
        const ey = Math.max(0, (TAP_MIN - (y1 - y0)) / 2);
        x0 -= ex;
        x1 += ex;
        y0 -= ey;
        y1 += ey;
        if (tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1) {
          pick(o.id);
          return;
        }
      }
    }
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

  const phone = size ? size.W < 640 : null;
  /* 今日の島: スマホは下の帯、広い枠は左の列。低い広い枠（縦 640 未満）はメニューの中（decisions 4-6） */
  const todayPlace = cover && size ? (phone ? "bar" : size.H >= 640 ? "corner" : null) : null;
  const places = far ? far.plates.filter((p) => p.kind !== "door") : [];
  const guideMenu = !!guide && guide.startsWith("menu:") && !menuOpen;
  const near = view === "near";

  return (
    <>
    {/* 近景で枠が画面いっぱいに出ているあいだ、元の場所に同じ高さを残す（下の面を詰めない） */}
    {full && <div className="gi-hold" aria-hidden="true" />}
    <div
      className="gi-frame"
      ref={frame}
      data-live={live ? "1" : undefined}
      data-poster={poster ?? undefined}
      data-view={view}
      data-full={full ? "1" : undefined}
      data-talk={talk ? "1" : undefined}
    >
      <div className="gi-world" ref={host} />
      {/* 止まった1枚と、入口の札（`GameIsland.tsx` が焼く） */}
      {children}

      {/* 遊びの場所の小さい札（案内の行き先1つだけ。引きで名前を出すのは看板の軒＋これまで。island-design 3章4）。押すと近景でその前に降りる */}
      <div className="gi-places">
        {places.map((p) =>
          isPlace(p.id) ? (
            <button
              key={p.id}
              type="button"
              className={`gi-place${p.kind === "edge" ? " is-edge" : ""}${guide === spotOfPlace(p.id) ? " is-guide" : ""}`}
              data-place={p.id}
              data-side={p.kind === "edge" ? (size && p.rect[0] > size.W / 2 ? "r" : "l") : undefined}
              style={{ transform: `translate(${p.rect[0]}px, ${p.rect[1]}px)`, width: p.rect[2] - p.rect[0] }}
              onClick={() => pick(p.id)}
            >
              {p.kind === "edge" && (
                /* 画面の外を指す印は、札の外の丸い玉に塗りの三角（字の並びに「く」と読める線を混ぜない） */
                <svg className="gi-place-arrow" viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
                  <circle cx="8" cy="8" r="8" fill="currentColor" />
                  <path d="M10.2 4.2v7.6L4.4 8z" fill="#fff" />
                </svg>
              )}
              {PLACE_LABEL[p.id]}
              {/* 立て札のしっぽ: 絵の真上の既定の位置（lead = lift 4 + 札の半分 12）に置けた札だけ、真下の絵を指す */}
              {p.kind === "place" && p.lead <= 17 && <i className="gi-tail" aria-hidden="true" />}
            </button>
          ) : null,
        )}
      </div>

      {/* 島を歩く（全景の下のまん中）。眠りで押されたら起こして、描けたら近景へ */}
      <button
        type="button"
        className={busy ? "gi-walk is-busy" : "gi-walk"}
        ref={walkBtn}
        aria-busy={busy || undefined}
        aria-disabled={busy || undefined}
        onClick={() => {
          /* じゅんび中は押しても何もしない（二度押しで段の頼みが重ならないように） */
          if (busy) return;
          wake();
          focusNext.current = "surface";
          setWant("near");
        }}
      >
        {busy ? <span className="gi-walk-ring" aria-hidden="true" /> : <WalkArt />}
        <span className="gi-walk-cap">{busy ? UI.walkBusy : UI.walk}</span>
      </button>

      {/* 0.5 秒を超えて待つときだけ、島の絵の上に暗転の幕。HUD（じゅんび中のボタン・時計）は幕の上に残る。字は読み上げの1行が持つ */}
      <div className="gi-veil" data-on={dim ? "1" : undefined} aria-hidden="true">
        <span className="gi-veil-ring" />
      </div>

      {/* 島をながめる（近景の左上。メニューと左右対称）。丸の中は島の小さい地図と自分の点 */}
      <button
        type="button"
        className="gi-look"
        onClick={() => {
          focusNext.current = "walk";
          setWant("far");
        }}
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
        onPointerUp={onUp}
        onPointerCancel={() => (press.current = null)}
        onPointerMove={(e) => e.pointerType === "mouse" && wake()}
        onFocus={wake}
      />

      {/* ジョイスティック（近景だけ）。**いつも同じ場所に見えていて、ここだけが指を取る** */}
      <div className="gi-stick" ref={stickBase} aria-hidden onPointerDown={wake}>
        <div className="gi-knob" ref={stickKnob} />
      </div>

      {/*
        メニュー（時計。interaction.md 3.1）。眠りでも押せる。パネルは遊ぶ層が `.gm-slot` に出す
      */}
      <div className="gm" data-open={menuOpen ? "true" : "false"} data-fresh={fresh ? "true" : "false"}>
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
      <Link className="gi-atlas" href="/island" prefetch={false} aria-label={UI.atlas}>
        <span className="gi-atlas-btn">
          <AtlasArt />
        </span>
        <span className="gi-atlas-cap" aria-hidden="true">
          {UI.atlasCap}
        </span>
      </Link>

      {/* 今日の島（表紙だけ）。箱は焼いた HTML から在り、中身は測ってから出す（`app/css/today.css`） */}
      {cover && <div className="gi-today">{todayPlace && <Today place={todayPlace} />}</div>}

      {/* 段が替わったときだけ読み上げる（画面には出さない） */}
      <p className="sr-only" role="status">
        {said}
      </p>

      {woke && els && (
        <PlayLayer
          island={island}
          els={els}
          folk={folk}
          firstTap={null}
          poster={poster}
          onReady={onReady}
          mode={want}
          pendingAt={pendingAt}
          onMode={onMode}
          onFarPick={onFarPick}
          far={far}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          onFresh={setFresh}
          onTalk={setTalk}
          onMove={onMove}
          cover={cover}
          onGuide={setGuide}
        />
      )}
    </div>
    </>
  );
}
