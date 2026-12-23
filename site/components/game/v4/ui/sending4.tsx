"use client";

/**
 * **送っているあいだの見せ方。**（VU-91）押したことがすぐ分かり、待っている理由が分かる。
 *
 * 操作の答えは、電波が弱いと最長で40秒近く来ない（`api4.ts` の 12秒×3回）。前は、押したボタンが薄くなるだけで、コインが
 * 足りない「押せない」と見分けがつかず、壊れたと思って閉じる・連打するしかなかった。
 *
 * | 送り始めてから | 見せるもの |
 * | --- | --- |
 * | すぐ | 押したボタンに `aria-busy`（薄くしない。押せないボタンと分ける） |
 * | 0.4秒 | 押したボタンの字が「送っています…」になる（狭いボタンは点3つ） |
 * | 2秒 | 画面の上に「つながりを待っています…」 |
 * | 5秒 | 同じ所の字が「電波が弱いようです…」になる |
 * | 端末が切れていると言う | 何も送っていなくても、同じ所に「電波が切れています」（つながるまで） |
 *
 * 口を呼ぶ側（`Isle4.tsx` の `send` と板の口）が `beginSend4` を1回呼び、答えが来たら返した関数で終える。押したボタンは、
 * 窓で聞いた最後の押下から見つけるので、施設の画面ごとに書き足すものは無い。画面が自分から送るもの（物語の一言・休む・
 * 読み出し）では呼ばない（着いたら進む物語の手順では呼ぶ。待っている理由が、画面のどこにも出なくなるため）。
 */

import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useOffline4 } from "./net4";
import "./sending4.css";

/** ボタンの字が替わるまで・「つながりを待っています」まで・「電波が弱い」まで（ミリ秒） */
const LABEL_MS = 400;
const WAIT_MS = 2000;
const WEAK_MS = 5000;
/** 押してから送り始めるまでが、これより空いていれば、そのボタンが送ったとみなさない */
const PRESS_MS = 1500;
/** この幅より狭いボタンは字が入らないので、点3つにする */
const NARROW = 128;
/** この背より高いもの（品のカード）は、中身を隠さず上に重ねる */
const TALL = 84;

let pressed: { el: HTMLElement; at: number } | null = null;
if (typeof window !== "undefined") {
  const note = (e: Event) => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>("button") : null;
    if (el) pressed = { el, at: performance.now() };
  };
  window.addEventListener("pointerup", note, true);
  window.addEventListener("click", note, true);
}

type Line = "" | "wait" | "weak";
/** 送っている途中の操作（送り始めた時刻） */
const going = new Set<{ at: number }>();
const subs = new Set<() => void>();
let line: Line = "";
function tellLine() {
  const oldest = Math.min(...[...going].map((g) => g.at));
  const t = performance.now() - oldest;
  const next: Line = t >= WEAK_MS ? "weak" : t >= WAIT_MS ? "wait" : "";
  if (next === line) return;
  line = next;
  subs.forEach((f) => f());
}

/**
 * 送り始めた。
 * @return 答えが来た・届かなかったときに呼ぶ
 */
export function beginSend4(): () => void {
  const me = { at: performance.now() };
  going.add(me);
  const p = pressed && me.at - pressed.at < PRESS_MS ? pressed.el : null;
  pressed = null;
  /* 島の決めるボタンは、自分で送っている姿を持つ（歩いて離れると、同じボタンが別の遊び場のものになる） */
  const el = p && !p.hasAttribute("data-own-busy") ? p : null;
  el?.setAttribute("aria-busy", "true");
  const timers = [
    window.setTimeout(() => {
      if (!el?.isConnected) return;
      const cs = getComputedStyle(el);
      el.style.setProperty("--sd4-ink", cs.color);
      if (cs.position === "static") el.setAttribute("data-sending-rel", "");
      el.setAttribute("data-sending", el.offsetHeight > TALL ? "over" : el.offsetWidth < NARROW ? "dots" : "text");
    }, LABEL_MS),
    window.setTimeout(tellLine, WAIT_MS + 10),
    window.setTimeout(tellLine, WEAK_MS + 10),
  ];
  return () => {
    if (!going.delete(me)) return;
    timers.forEach((t) => window.clearTimeout(t));
    if (el) {
      for (const k of ["aria-busy", "data-sending", "data-sending-rel"]) el.removeAttribute(k);
      el.style.removeProperty("--sd4-ink");
    }
    tellLine();
  };
}

/**
 * 画面の上の1行（島に1つ。板の上にも出す）。
 * @param at いま見えているもの。島の上ではスタミナの段の下、全画面の板では見出しの行の下、下から上がる板・メニューでは画面の
 *   いちばん上に出す（帯・見出し・「もどる」をふさがない。物語の板のあいだは `sending4.css` がいちばん上へ上げる）
 */
export function Sending4({ at }: { at: "isle" | "full" | "over" }) {
  const now = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    () => line,
    () => "" as Line,
  );
  const off = useOffline4();
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="sd4" data-at={at} role="status" aria-live="polite">
      {now ? (
        <p>
          <i aria-hidden="true" />
          {now === "weak" ? "電波が弱いようです…" : "つながりを待っています…"}
        </p>
      ) : off ? (
        <p data-off="">電波が切れています</p>
      ) : null}
    </div>,
    document.body,
  );
}
