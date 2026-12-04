"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/IconCore";
import { envOfThisDevice } from "@/lib/ask";
import type { TipAt } from "./route";
import {
  ASK_DOORS,
  DEVICE_NAME,
  HELP_PAGES,
  IN_APP_BROWSERS,
  firstFor,
  loadHelpBook,
  type HelpBook,
  type HelpItem,
  type HelpWhere,
} from "./help";
import TipSafe from "./TipSafe";
import TipHowto from "./TipHowto";

/**
 * 「困ったときはこちら」。**紙の上に開く1枚**（`<dialog>`）。開いても閉じても、下の紙はそのまま
 * （打ちかけの額とメッセージ・戻ってきた紙の聞き直しを止めない）。閉じたら、開いたボタンへ戻る。
 *
 * 上から: 動画で見る（端末別。畳んである。`TipHowto`）→ いまの段で多い困りごと → カテゴリ別の全部 → 聞く先 → 安心の案内。
 * 聞く先を押すと、この1枚を閉じて、面のいちばん下の聞く欄（`components/live/TipHelp.tsx`）へ送る。
 * 件の中身は `site/content/tip-help.ts`（#1484）。**開いたときに取りに行く**（`help.ts` の `loadHelpBook`）。
 *
 * **閉じているあいだは中身を描かない**（読み上げにも、閉じた紙の字にも混ざらない）。
 */
export default function TipHelpSheet({
  open,
  where,
  onClose,
  onAsk,
}: {
  open: boolean;
  where: HelpWhere;
  onClose: () => void;
  /** 聞く先を押した。閉じて、その欄（`ASK_DOORS` の `to`）へ送る */
  onAsk: (to: string) => void;
}) {
  const box = useRef<HTMLDialogElement>(null);
  const [book, setBook] = useState<HelpBook | null | "wait">("wait");

  useEffect(() => {
    const d = box.current;
    if (!d) return;
    if (open && !d.open) {
      try {
        d.showModal();
      } catch {
        d.setAttribute("open", "");
      }
    } else if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!open || book !== "wait") return;
    let alive = true;
    loadHelpBook()
      .then((b) => alive && setBook(b))
      .catch(() => alive && setBook(null));
    return () => {
      alive = false;
    };
  }, [open, book]);

  const here = hereOf(where);
  return (
    <dialog
      ref={box}
      className="tip-help"
      aria-labelledby="tip-help-h"
      onClose={() => open && onClose()}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        /* 紙の外（暗いところ）を押したら閉じる */
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="th-paper">
          <div className="th-head">
            <h2 id="tip-help-h">困ったときはこちら</h2>
            <button type="button" className="th-x" onClick={onClose}>
              <Icon name="close" size={16} />
              とじる
            </button>
          </div>
          {here && (
            <p className="th-where">
              いまの画面: <b>{here}</b>
            </p>
          )}
          <TipHowto />
          {book === "wait" ? (
            <div className="wait th-wait" aria-hidden>
              <span />
              <span />
              <span />
            </div>
          ) : book ? (
            <HelpBookView book={book} where={where} />
          ) : null}

          <section className="th-ask" aria-labelledby="th-ask-h">
            <h3 id="th-ask-h">{book && book !== "wait" ? "ここに無いことを聞く" : "聞いてみる"}</h3>
            <div className="th-doors">
              {ASK_DOORS.map((d) => (
                <button key={d.key} type="button" className="th-door" onClick={() => onAsk(d.to)}>
                  <b>{d.go}</b>
                  {book && book !== "wait" && book.ask ? <small>{book.ask[d.key].say}</small> : null}
                </button>
              ))}
            </div>
          </section>

          <TipSafe />

          <button type="button" className="blank-go th-back" onClick={onClose}>
            もとの画面にもどる
          </button>
        </div>
      )}
    </dialog>
  );
}

/** 「いまの画面」の名前。道のりの印の名前と同じ言葉で言う */
const HERE: Partial<Record<TipAt, string>> = {
  signin: "ログイン",
  channel: "ログイン（YouTube のチャンネル）",
  form: "金額とメッセージ",
  check: "確認",
  closed: "お休み",
};
function hereOf(w: HelpWhere): string | null {
  if (w.at === "back") return w.view === "checking" || w.view === "notpaid" ? "支払い" : "お届け";
  return HERE[w.at] ?? null;
}

/**
 * 件の表がそろったときの中身。いまの段の件を先に、そのあとカテゴリ別に全部。
 * 外にも出してあるのは、件の表（#1484）を当てた形を、面に入れる前に描いて見るため
 */
export function HelpBookView({ book, where }: { book: HelpBook; where: HelpWhere }) {
  /* 件の表は開いてから届くので、ここは画面の上でしか描かれない（UA を読んでも、書き出しの HTML と食い違わない） */
  const inApp = (IN_APP_BROWSERS as readonly string[]).includes(envOfThisDevice().browser);
  const first = firstFor(book, where, 5, { inApp });
  return (
    <>
      {first.length > 0 && (
        <section className="th-first" aria-labelledby="th-first-h">
          <h3 id="th-first-h">この画面で多いこと</h3>
          <ul className="th-list">
            {first.map((h) => (
              <li key={h.id}>
                <HelpOne h={h} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="th-all" aria-labelledby="th-all-h">
        <h3 id="th-all-h">ほかの困りごと</h3>
        {book.cats.map((c) => {
          const items = book.items.filter((h) => h.cat === c.key);
          if (!items.length) return null;
          return (
            <details key={c.key} className="th-cat">
              <summary>
                <span>{c.title}</span>
                <small>{items.length}件</small>
              </summary>
              <ul className="th-list">
                {items.map((h) => (
                  <li key={h.id}>
                    <HelpOne h={h} />
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </section>
    </>
  );
}

/** 1件。見出し（問い）を押すと開く。説明・押す所（端末ごと）・公式のヘルプ・島の面 */
function HelpOne({ h }: { h: HelpItem }) {
  const groups = h.steps.all
    ? [{ key: "all", name: null as string | null, steps: h.steps.all }]
    : (Object.keys(DEVICE_NAME) as (keyof typeof DEVICE_NAME)[])
        .filter((k) => h.steps[k]?.length)
        .map((k) => ({ key: k, name: DEVICE_NAME[k] as string | null, steps: h.steps[k] ?? [] }));
  return (
    <details className="th-one" data-id={h.id}>
      <summary>{h.q}</summary>
      <div className="th-body">
        <p>{h.say}</p>
        {groups.map((g) => (
          <div key={g.key} className="th-steps">
            {g.name && <b className="th-dev">{g.name}</b>}
            <ol>
              {g.steps.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        ))}
        {(h.links?.length || h.pages?.length) ? (
          <p className="th-go">
            {h.pages?.map((p) => (
              <a key={p} href={HELP_PAGES[p].href}>
                {HELP_PAGES[p].label}
              </a>
            ))}
            {h.links?.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                {l.label}
                <Icon name="external" size={12} />
              </a>
            ))}
          </p>
        ) : null}
      </div>
    </details>
  );
}
