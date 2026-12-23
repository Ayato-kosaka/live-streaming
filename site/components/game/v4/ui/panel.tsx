"use client";

/**
 * **板の2つの出し方と、札（タブ）。**（VU-4・VU-5・VU-31）
 *
 * | 部品 | いつ使うか | 使い方 |
 * | --- | --- | --- |
 * | `WorldPanel4` | **世界を残す板**（メニュー・持ち物・着せ替え・行き方）。島を暗くして上に板。縦持ちは下から上がる板、広い画面は中央の板。数が増える板は `tall`（同じ背）。見出しの右の「？」は `help` | `<WorldPanel4 title="持ち物" onClose={close} help={<Help4 id="bag" />} tall>…</WorldPanel4>` |
 * | `FullScreen4` | **全画面**（島民レベル・デイリー依頼・趣味・施設）。島を隠す。左上に戻る | `<FullScreen4 title="島民レベル" onBack={close} help={<Help4 id="level" />}>…</FullScreen4>` |
 * | `Tabs4` | 板の中の札。ラベルはいつも付ける | `<Tabs4 tabs={[{id, label}]} value={tab} onChange={setTab} />` |
 *
 * - どちらも `document.body` へ出す（島の枠の外。重ね順は `strata4.ts` の `board`）
 * - 戻る（端末の戻る・Esc）の受け持ちは、開いた側（`Isle4.tsx` のシートの `holdBack`・Esc）。ここは閉じる口を呼ぶだけ
 * - 開いたら焦点を板の頭へ移す（読み上げが板の名前から読む）。開いているあいだ、板の外は押せず読まれない（`modal4.tsx`）
 */

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Rule4 } from "./layer4";
import { Modal4 } from "./modal4";
import { TERMS4 } from "../terms4";
import "./ui4.css";

const CloseMark = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
  </svg>
);
const BackMark = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** 開いたら頭へ焦点を移す */
function useFocusHead() {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}

/**
 * 世界を残す板。
 * @param title 見出し（板の名前）
 * @param onClose 閉じる（幕を押す・×）
 * @param head 見出しの右に足すもの（通貨など）
 * @param help 見出しのすぐ右の「？」（`Help4`。1つだけ。§33.13）
 * @param id 撮影と確かめの目印（`data-panel`）
 * @param but この板だけ、`layer4.ts` の規則と違うところ（思い出を重ねてよい板は `{ moment: true }`）
 */
export function WorldPanel4({
  title,
  onClose,
  children,
  head,
  help,
  id,
  tall = false,
  but,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  head?: ReactNode;
  help?: ReactNode;
  id?: string;
  /** 数が増える板（0件でも数百件でも同じ背にする。VU-9） */
  tall?: boolean;
  but?: Partial<Rule4>;
}) {
  const ref = useFocusHead();
  return createPortal(
    <>
      <div className="u4-scrim" onClick={onClose} aria-hidden="true" />
      <section className={tall ? "u4-panel is-tall" : "u4-panel"} role="dialog" aria-modal="true" aria-label={title} data-panel={id}>
        <Modal4 kind="world" but={but} />
        <header className="u4-head">
          <h2 className={help ? "u4-title is-help" : "u4-title"} ref={ref} tabIndex={-1}>
            {title}
          </h2>
          {help}
          {help ? <span className="u4-fill" aria-hidden="true" /> : null}
          {head}
          <button type="button" className="u4-x" aria-label="とじる" onClick={onClose}>
            <CloseMark />
          </button>
        </header>
        <div className="u4-body">{children}</div>
      </section>
    </>,
    document.body,
  );
}

/**
 * 全画面。
 * @param title 見出し
 * @param onBack 戻る（島へ）
 * @param backLabel 戻るボタンの読み上げ（島でなく、1つ前の一覧へ戻るとき）
 * @param help 見出しの右の「？」（`Help4`。1つだけ。§33.13）
 * @param id 撮影と確かめの目印（`data-screen`）
 * @param lead 見出しの字の前に置くもの（趣味の画面のアイコン。VU-20）
 * @param tail 見出しの字の後ろ・「？」の前に置くもの（趣味の画面の習熟度の札。VU-20）
 * @param but この板だけ、`layer4.ts` の規則と違うところ
 * @param wide PC の横幅を使う板（趣味の画面。中身が PC で2列に並ぶ。スマホ縦は変わらない）
 */
export function FullScreen4({
  title,
  onBack,
  backLabel = TERMS4.home,
  children,
  help,
  id,
  lead,
  tail,
  wide = false,
  but,
}: {
  title: string;
  onBack: () => void;
  backLabel?: string;
  children: ReactNode;
  help?: ReactNode;
  id?: string;
  lead?: ReactNode;
  tail?: ReactNode;
  wide?: boolean;
  but?: Partial<Rule4>;
}) {
  const ref = useFocusHead();
  return createPortal(
    <section className={wide ? "u4-full is-wide" : "u4-full"} role="dialog" aria-modal="true" aria-label={title} data-screen={id}>
      <Modal4 kind="full" but={but} />
      <header className="u4-head">
        <button type="button" className="u4-x" aria-label={backLabel} onClick={onBack}>
          <BackMark />
        </button>
        {lead}
        <h2 className="u4-title" ref={ref} tabIndex={-1}>
          {title}
        </h2>
        {tail}
        {help}
      </header>
      <div className="u4-body">{children}</div>
    </section>,
    document.body,
  );
}

/**
 * 札（タブ）。ラベルはいつも付ける。
 * @param tabs 札の並び
 * @param value いまの札
 * @param onChange 札を替える
 * @param label 読み上げの名前
 */
export function Tabs4<T extends string>({ tabs, value, onChange, label }: { tabs: readonly { id: T; label: string }[]; value: T; onChange: (id: T) => void; label: string }) {
  return (
    <div className="u4-tabs" role="tablist" aria-label={label}>
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" className="u4-tab" aria-selected={t.id === value} onClick={() => onChange(t.id)}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

/**
 * 一覧 → 詳しい板 → 戻る、で一覧の送った位置に戻す（持ち物・図鑑。前は戻るたびに一番上へ飛び、下の品を続けて見られなかった）。
 * @param detail 詳しい板を出しているか
 * @return 中身を包む箱に付ける `ref` と、詳しい板を開く直前に呼ぶ `keep`
 */
export function useKeepScroll4(detail: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const top = useRef(0);
  const body = () => ref.current?.closest<HTMLElement>(".u4-body") ?? null;
  useLayoutEffect(() => {
    const b = body();
    if (b) b.scrollTop = detail ? 0 : top.current;
  }, [detail]);
  return { ref, keep: () => void (top.current = body()?.scrollTop ?? 0) };
}
