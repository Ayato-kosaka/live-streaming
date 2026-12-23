"use client";

/**
 * **画面の上の1行の置き場。1つだけ。**（VU-101）電波・案内鳥の「初めての1行」・思い出の小さい写真・コインの +N・知らせを、ここに
 * 上から順に積む。同時に出ても、重ならない。
 *
 * 前は5つがそれぞれ 8・10・14・96・158・174px と自分の置き場を持ち、同時に出ると重なり、横向きの持ち物では案内鳥の1行が題・
 * 「？」・「×」にかかっていた。
 *
 * | いま前にあるもの | 置き場 |
 * | --- | --- |
 * | 島の上（何も重なっていない） | 帯とスタミナの下（島の枠の中） |
 * | 板（全画面・メニュー・持ち物…） | 板の外の上に空きがあればそこ → 板の頭の、題と「×」のあいだが空いていればそこ → 板の頭のすぐ下。題・「？」・「×」にはかけない |
 * | 会話・思い出の1枚（HUD が消えている） | 画面のいちばん上 |
 * | 島をながめている（板なし） | 出さない（入口の名札に重なる。島へ戻れば出る） |
 *
 * `<Lines4 />` は島に1つ（`Isle4.tsx`）。出す側は `<Line4 from="…">` で包むだけで、自分の置き場を持たない。
 */

import { useCallback, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useStage4, type Front4 } from "./layer4";
import "./line4.css";

/** 積む順（上から） */
const ORDER = ["net", "tip", "chip", "purse", "notice"] as const;
export type Line4From = (typeof ORDER)[number];

const slots = new Map<Line4From, HTMLElement>();
const subs = new Set<() => void>();
const put = (from: Line4From, el: HTMLElement | null) => {
  if (el) slots.set(from, el);
  else slots.delete(from);
  subs.forEach((f) => f());
};

/**
 * どこに積むか（無ければ、いまは出さない）。
 * @param s いま前に出ているもの
 */
export function linesAt4(s: Pick<Front4, "board" | "card" | "far" | "may">): "board" | "isle" | "top" | null {
  if (s.board || s.card) return "board";
  if (s.far) return null;
  return s.may.hud ? "isle" : "top";
}

/** 板の頭に描かれているもの（題の字・ボタン・コインの札）の左右の端 */
function marksOf(head: Element): [number, number][] {
  const out: [number, number][] = [];
  for (const e of head.querySelectorAll("*")) {
    if (e.firstElementChild && !e.matches("button, a")) continue;
    let r = e.getBoundingClientRect();
    if (e.textContent && !e.matches("button, a")) {
      const t = document.createRange();
      t.selectNodeContents(e);
      r = t.getBoundingClientRect();
    } else if (!e.matches("button, a, img, svg, canvas")) continue;
    if (r.width) out.push([r.left, r.right]);
  }
  return out;
}

/** 板の外の上の空きに入るか、頭の空きに入るか、頭の下か（画面の上からの px。安全域を除く） */
function topOf(line: HTMLElement, box: Element, full: boolean): number {
  const head = box.querySelector(":scope > header");
  /* 札には頭が無い（画面のまん中に出る）。いちばん上に置く */
  if (!head) return 8;
  const safe = parseFloat(getComputedStyle(line).borderTopWidth) || 0;
  /* 積んだ1つずつの下の間（`line4.css` の 6px）は、最後の1つの分を引く */
  const tall = line.offsetHeight - safe - 6;
  const room = box.getBoundingClientRect().top - safe;
  if (!full && room >= tall + 8) return Math.min(8, Math.floor((room - tall) / 2));
  const h = head.getBoundingClientRect();
  const l = line.getBoundingClientRect();
  const half = Math.max(0, ...[...line.querySelectorAll<HTMLElement>(".l4-in > *")].map((e) => e.offsetWidth)) / 2 + 8;
  const mid = (l.left + l.right) / 2;
  if (tall <= h.height && marksOf(head).every(([a, b]) => b < mid - half || a > mid + half)) return Math.round(h.top - safe + (h.height - tall) / 2);
  return Math.max(8, Math.round(h.bottom - safe) + 6);
}

/** 置き場（島に1つ） */
export function Lines4() {
  const s = useStage4();
  const at = linesAt4(s);
  const line = useRef<HTMLDivElement | null>(null);
  const box = s.card ?? s.board?.box ?? null;
  const full = s.board?.kind === "full";
  useLayoutEffect(() => {
    const el = line.current;
    if (!el || at !== "board" || !box) return;
    const set = () => el.style.setProperty("--l4-top", `${topOf(el, box, full)}px`);
    set();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(set);
    for (const x of [el, box, box.querySelector(":scope > header")]) if (x) ro?.observe(x);
    /* 1行の字が替わって幅だけが伸びたとき（「送っています」→「電波が切れています」）。置き場の背は同じなので、上の見張りは鳴らない */
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(set);
    mo?.observe(el, { childList: true, subtree: true, characterData: true });
    /* 板が上がってくる途中は、頭がまだ下にある */
    box.addEventListener("animationend", set);
    window.addEventListener("resize", set);
    return () => {
      ro?.disconnect();
      mo?.disconnect();
      box.removeEventListener("animationend", set);
      window.removeEventListener("resize", set);
    };
  }, [at, box, full]);
  if (typeof document === "undefined" || !at) return null;
  const node = (
    <div className="l4" data-at={at} ref={line}>
      {ORDER.map((k) => (
        <Slot key={k} from={k} />
      ))}
    </div>
  );
  /* 島の上では枠の中（帯の下の端 `--st4-band-low` を読む）。何か重なったら、その上に出す */
  return at === "isle" ? node : createPortal(node, document.body);
}

function Slot({ from }: { from: Line4From }) {
  const ref = useCallback((el: HTMLDivElement | null) => put(from, el), [from]);
  return <div className="l4-in" data-line={from} ref={ref} />;
}

/**
 * 上の1行を1つ出す。
 * @param from だれが出すか（積む順が決まる）
 */
export function Line4({ from, children }: { from: Line4From; children: ReactNode }) {
  const slot = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    () => slots.get(from) ?? null,
    () => null,
  );
  return slot ? createPortal(children, slot) : null;
}
