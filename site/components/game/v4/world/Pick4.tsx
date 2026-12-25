"use client";

/**
 * **島の上の、小さい選び口。**（VU-102 の表13-1）画面の下から3分の1まで。丸い絵の横並び・下に1行・決めるボタン1つ。
 * 島は暗くしない（後ろの島と主人公が、そのままの明るさで見える）。外を押す・戻る・Esc で閉じる。
 * 出ているあいだ、スティック・決めるボタン・見わたすは引っ込む
 */

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { InnerBack4 } from "../ui/inner4";
import { Ph4 } from "../ui/phrase4";
import { usePress4 } from "../ui/press4";
import { holdPick4 } from "./tier4";

export type PickItem4 = {
  id: string;
  art?: string;
  /** 絵の代わりに描くもの */
  node?: ReactNode;
  /** 読み上げの名前 */
  label: string;
  /** 選んだとき下に出す1行 */
  line?: string;
  /** 右下の小さい数・印 */
  badge?: ReactNode;
  /** 右上の小さい絵（デイリー依頼の品・効く名所。`PickMark4`） */
  mark?: ReactNode;
  /** 選べない（薄くする。選ぶと1行は読める） */
  dim?: boolean;
};

/** 出る・消える長さ（ミリ秒。`world4.css` と同じ） */
const MS = 200;

export function Pick4({
  items,
  act,
  to,
  onPick,
  onClose,
  onSelect,
  first,
  title,
  busy = false,
}: {
  items: readonly PickItem4[];
  /** 決めるボタンの字（選んだものごとに変えられる）。null なら押せない */
  act: string | ((id: string) => string | null);
  /** 決めるボタンが道を出すだけのときの、行き先（物を使わない）。無ければ、決めると物を使う（続けて押した指では決めない。`ui/tap4.ts`） */
  to?: (id: string) => string | null;
  onPick: (id: string) => void;
  onClose: () => void;
  /** 選び替えたとき（島の側の物を光らせる） */
  onSelect?: (id: string) => void;
  /** はじめに選んでおくもの（無ければ先頭） */
  first?: string;
  /** 読み上げの題 */
  title: string;
  busy?: boolean;
}) {
  const [at, setAt] = useState<string>(() => first ?? items[0]?.id ?? "");
  const [out, setOut] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const it = items.find((x) => x.id === at) ?? items[0];
  const word = it ? (typeof act === "string" ? act : act(it.id)) : null;
  useEffect(() => holdPick4(), []);
  const live = useRef({ onClose, onPick, onSelect });
  live.current = { onClose, onPick, onSelect };
  const gone = useRef(false);
  const seen = useRef(false);
  /** 下がりきってから知らせる */
  const leave = useCallback((then: () => void) => {
    if (gone.current) return;
    gone.current = true;
    setOut(true);
    window.setTimeout(then, MS);
  }, []);
  const close = useCallback(() => leave(() => live.current.onClose()), [leave]);
  const id = it?.id;
  useEffect(() => {
    if (id) live.current.onSelect?.(id);
    /* 開いたときは、選んである物が見える所からはじめる（流して見せると、着くまで選んだ物が見えない）。選び替えたら、流す */
    row.current?.querySelector<HTMLElement>(`[data-on]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: seen.current ? "smooth" : "instant" });
    seen.current = true;
  }, [id]);
  const go = usePress4(() => {
    if (it && word && !busy) leave(() => live.current.onPick(it.id));
  });
  return (
    <div className="w4-pick" data-out={out ? "" : undefined} role="dialog" data-layer="pick" aria-label={title}>
      <InnerBack4 onClose={close} />
      <button type="button" className="w4-pick-out" aria-label="とじる" aria-hidden="true" tabIndex={-1} onPointerDown={close} />
      <div className="w4-pick-box">
        {/* 閉じ方を、見える所に（外を押す・戻るでも閉じる） */}
        <button type="button" className="w4-pick-x" onClick={close}>
          とじる
        </button>
        <div ref={row} className="w4-pick-row" role="listbox" aria-label={title}>
          {items.map((x) => (
            <button
              key={x.id}
              type="button"
              role="option"
              className="w4-pick-it"
              aria-label={x.label}
              aria-selected={x.id === id}
              data-pick={x.id}
              data-on={x.id === id ? "" : undefined}
              data-dim={x.dim ? "" : undefined}
              onClick={() => setAt(x.id)}
            >
              {x.art ? <img src={x.art} alt="" draggable={false} /> : x.node}
              {x.badge != null ? <b>{x.badge}</b> : null}
              {x.mark}
            </button>
          ))}
        </div>
        <p className="w4-pick-line" role="status">
          <Ph4 t={it?.line ?? it?.label ?? ""} />
        </p>
        {/* することが無いものには、押せないボタンを出さない（わけは上の1行が言う） */}
        {word ? (
          <button type="button" className="w4-go" disabled={busy} data-spend4={it && to?.(it.id) ? undefined : ""} data-route={(it && to?.(it.id)) ?? undefined} {...go}>
            {word}
          </button>
        ) : null}
      </div>
    </div>
  );
}
