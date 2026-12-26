"use client";

/**
 * **行動への返事: 知らせ・短い祝い・増えたもののカード。**（VU-45。決まった位置で必ず返す）
 *
 * | 返事 | 位置・長さ | 呼び方 |
 * | --- | --- | --- |
 * | 品を手に入れた（島の上では、品のイラストがメニューのボタンへ飛ぶ。持ち物はメニューから開く） | 画面の下の中央・1.5秒 | `push({ text: "トマト +1", art, fly: true })` |
 * | 経験値が入った（趣味のアイコンつき） | 同じ位置・1.5秒 | `push({ text: "旅歩き +30", art })` |
 * | デイリー依頼を達成した | 同じ位置・2秒 | `push({ text: …, tone: "done", ms: 2000 })` |
 * | 習熟度・島民レベルが上がった・新しく使えるようになった | 1.2秒の短い祝いの全画面 → 増えたもののカード（押して閉じる） | `celebrate({ title, rows })` |
 *
 * 使い方: 画面の根で `const notices = useNotices4();` を1つ持ち、`{notices.node}` を描く。祝いは知らせより先に出す。
 *
 * **知らせは順番待ちにしない**（`noticeQueue.ts`）。同じ種類は1枚に数を足す（コイン +4 → +8）。違うものは、持ち物などの板の上では
 * 3枚まで重ね、島の上と全画面では**横に2つまで並べて1段**にする（3段に積むと、まん中に立つ主人公が隠れた。レビュー 2026-12-23）。島の上で出た知らせは、
 * 板を開いたら消す（板の題と品に重なる）
 * 置き場は、島の上では画面の下の中央（`hud4.ts` の `HUD4.notice`）。全画面（施設・趣味）では見出しの行の上（`HeadNotices`。中身にも
 * 決めるボタンにも重ならない）。持ち物などの板は、画面の上の1行の置き場（`line4.tsx`。板の外の空きに入る）。
 * 名所の進みは、押して板を開いたら消す（開いた板の上に残らない）。
 *
 * **いつ出すかは `layer4.ts` の表**（`notice`・`gain`）。会話・思い出・受け取りの札を読んでいるあいだは、知らせも祝いも待たせ、閉じてから
 * 出す（題と一言の真上に重なって読めなかった。祝いのカードが会話と台所の画面をふさいでいた。Q1-3）。施設の画面のあいだの知らせ
 * （品・経験値・コイン）は、祝いを追い越して出す（遊んだ返事を遅らせない。VU-45）
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { hudVars4 } from "../hud4";
import { InnerBack4 } from "./inner4";
import { onNotify4, useLayer4, useStage4 } from "./layer4";
import { Line4 } from "./line4";
import { noticeMs4 } from "./noticeMs";
import { addNotice4, shownNotices4, sumOf4, type Queued4 } from "./noticeQueue";
import { Ph4 } from "./phrase4";
import { Modal4 } from "./modal4";
import { Target4 } from "./Target4";
import type { Quest4 } from "../api4";
import { Stars4 } from "./state";
import "./ui4.css";

export type Notice4 = {
  text: ReactNode;
  /** 名所の進み（VU-31-1。字の代わりに、名所の小さい絵と「+25」を軒の数だけ並べて1枚で出す。押すと名所の板） */
  quest?: readonly Quest4[];
  /** 左に置く絵（品・趣味のアイコン） */
  art?: string | null;
  /** 品の鍵（星ちがいの同じ品を、1枚に足し合わせない） */
  item?: string;
  /** 品の星（字の前に出す） */
  star?: number;
  /** 品の絵をメニューのボタンへ飛ばす（持ち物はメニューから開く。板を開いているあいだはボタンが見えず、棚の字の上を横切るので飛ばさない） */
  fly?: boolean;
  tone?: "plain" | "done";
  /** 島の上で出た（板を開いたら消す。`push` が付ける） */
  isle?: boolean;
  /** 出しておく長さ（既定は字の数で決まる。短い知らせは 1500ms。`noticeMs.ts`） */
  ms?: number;
};

/**
 * 増えたもののカードの1行。`as` で見せ方が決まる: `lead`＝いちばん大きいもの（大きい絵と一言）・`tile`＝使えるように
 * なったもの（小さい絵と名前を横に並べる）・無ければ1行（絵・何が・名前）
 */
export type GainRow4 = { art: string; label: ReactNode; note?: ReactNode; as?: "lead" | "tile" };

export type Gain4 = {
  /** 祝いの全画面の1行（「島民レベル 4」など） */
  title: string;
  /** 増えたもの（絵と字）。無ければカードを出さず祝いだけ */
  rows: GainRow4[];
  /** 祝いの全画面を出さず、カードから始める（島の中の見せ場がもう祝っている。名所の布を外したとき） */
  quick?: boolean;
};

/** 祝いの全画面の長さ */
export const CELEBRATE_MS = 1200;

/** 名所の進み（効いた名所を先に、大きく）。押すと、建てている名所の板を開く */
function QuestLine({ q, bump, onOpen }: { q: readonly Quest4[]; bump: number; onOpen?: () => void }) {
  const list = (
    <ul className="u4-quest">
      {q.map((x) => (
        <li key={x.id} className={x.hot ? "is-hot" : undefined} data-plot={x.id}>
          <Target4 k={`l:${x.id}`} size={x.hot ? 36 : 24} />
          <b key={bump} className={bump ? "is-bump" : undefined}>
            +{x.add.toLocaleString("ja-JP")}
          </b>
        </li>
      ))}
    </ul>
  );
  return onOpen ? (
    <button type="button" className="u4-quest-go" aria-label="建てている名所を見る" onClick={onOpen}>
      {list}
    </button>
  ) : (
    list
  );
}

/** 知らせ1枚（自分の長さだけ出て、消える。数が足されたら数え直す） */
function NoticeCard({ n, fly, onEnd, onQuest }: { n: Queued4<Notice4>; fly: boolean; onEnd: (id: number) => void; onQuest?: () => void }) {
  const ms = n.ms ?? noticeMs4(n.text);
  const sum = sumOf4(n.text);
  useEffect(() => {
    const t = window.setTimeout(() => onEnd(n.id), ms);
    return () => window.clearTimeout(t);
  }, [n.id, n.bump, ms, onEnd]);
  return (
    <>
      <div className={["u4-notice", n.tone === "done" ? "is-done" : "", n.quest ? "is-quest" : "", sum && !n.item && !n.fly ? "is-gain" : ""].filter(Boolean).join(" ")} role="status" aria-live="polite">
        {n.quest ? <QuestLine q={n.quest} bump={n.bump} onOpen={onQuest && (() => (onEnd(n.id), onQuest()))} /> : null}
        {n.art ? <img src={n.art} alt="" width={40} height={40} /> : null}
        {n.text ? (
          <span key={n.bump} className={n.bump ? "is-bump" : undefined}>
            {n.star ? <Stars4 n={n.star} size={14} inline /> : null}
            {sum ? <SumText {...sum} /> : typeof n.text === "string" ? <Ph4 t={n.text} /> : n.text}
          </span>
        ) : null}
      </div>
      {fly && n.fly && n.art ? <img className="u4-fly" src={n.art} alt="" width={40} height={40} /> : null}
    </>
  );
}

/**
 * 全画面の知らせの置き場: **見出しの行の上**（「＜」の右から、コインの札の手前まで。並んで入らないときだけコインの札の上も使う）。題だけに重なり、中身・札・決めるボタンには
 * 重ならない。前は決めるボタンのすぐ上で、できあがりの一言・ペットの「元気」の値・クイズの5つ目の選択肢を隠した（2026-12-23・記録 #441）
 */
function HeadNotices({ box, children }: { box: Element | null; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const head = box?.querySelector(":scope > header");
    if (!el || !head) return;
    const set = () => {
      const h = head.getBoundingClientRect();
      const back = head.querySelector(".u4-x")?.getBoundingClientRect();
      const keep = head.querySelector(".pl4-purse")?.getBoundingClientRect();
      /* 電波の1行が見出しの空きに入っていれば、その手前まで（`line4.tsx`） */
      const net = document.querySelector('.l4[data-at="board"] .l4-in > :not(:empty)')?.getBoundingClientRect();
      const far = Math.min(window.innerWidth - 8, net?.width && net.top < h.bottom && net.bottom > h.top ? net.left - 6 : Infinity);
      const left = Math.round((back?.right ?? 0) + 6);
      /* 何枚か並んで入らなければ、消えるまでコインの札の上まで使い、まだ足りなければ名所の数を先頭だけにする（2枚目が細い線に潰れた） */
      el.dataset.fit = "ask";
      const need = [...el.children].reduce((n, c) => n + c.getBoundingClientRect().width + 6, -6);
      const near = keep?.width ? Math.min(far, keep.left - 6) : far;
      const right = need > near - left ? far : near;
      if (need > right - left) el.dataset.fit = "tight";
      else delete el.dataset.fit;
      el.style.setProperty("--u4-head-top", `${Math.round(h.top)}px`);
      el.style.setProperty("--u4-head-h", `${Math.round(h.height)}px`);
      el.style.setProperty("--u4-head-left", `${left}px`);
      el.style.setProperty("--u4-head-w", `${Math.round(right) - left}px`);
    };
    set();
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(set);
    ro?.observe(head);
    window.addEventListener("resize", set);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", set);
    };
  });
  return (
    <div ref={ref} className="u4-notices is-head">
      {children}
    </div>
  );
}

/** 「トマト +1」の字。名前が長ければ名前だけを「…」で省き、数は折らない・切らない（「+」と「1」が2行に割れた）。珍品の「ボザ⏎コイン +280」は2段 */
function SumText({ name, n }: { name: string; n: number }) {
  return (
    <span className="u4-sum">
      <span>{name.replace(/\s*\+$/, "")}</span>
      <span>+{n.toLocaleString("ja-JP")}</span>
    </span>
  );
}

/** 増えたもののカード（題と「とじる」は動かず、送るのはまん中の一覧だけ。後ろは暗くして押せなくする） */
function GainCard({ gain, onClose }: { gain: Gain4; onClose: () => void }) {
  const btn = useRef<HTMLButtonElement>(null);
  const born = useRef(0);
  /* 島で連打していた指で、読む前に閉じない（祝いの全画面のすぐあとに出るため） */
  const close = useCallback(() => (performance.now() - born.current > 350 ? onClose() : false), [onClose]);
  useEffect(() => {
    born.current = performance.now();
    btn.current?.focus({ preventScroll: true });
  }, []);
  const lead = gain.rows.filter((r) => r.as === "lead");
  const tiles = gain.rows.filter((r) => r.as === "tile");
  const lines = gain.rows.filter((r) => !r.as);
  return (
    <>
      {/* 戻るの1段と Esc（戻るでカードだけを閉じ、島から出ない） */}
      <InnerBack4 onClose={close} />
      <div className="u4-gain-scrim" onClick={close} aria-hidden="true" />
      <div className="u4-gain" role="dialog" aria-modal="true" aria-label={gain.title}>
        {/* 読む札のあいだは、自動で歩くのも止める（札の後ろで主人公が歩いていった）。1.2秒の祝いの1行では止めない（`RULE4.gain`） */}
        <Modal4 kind="gain" but={{ walk: false }} />
        <h2>{gain.title}</h2>
        <div className="u4-gain-body">
          {lead.map((r, i) => (
            <div key={`l${i}`} className={lead.length > 1 ? "u4-gain-lead is-half" : "u4-gain-lead"}>
              <img src={r.art} alt="" width={96} height={96} />
              <p>
                <b>{r.label}</b>
                {r.note ? <span>{r.note}</span> : null}
              </p>
            </div>
          ))}
          {tiles.length ? (
            <>
              {lead.length ? <p className="u4-gain-k">使えるようになったもの</p> : null}
              <ul className="u4-gain-tiles" style={{ "--n": tiles.length > 5 ? 4 : tiles.length } as CSSProperties}>
                {tiles.map((r, i) => (
                  <li key={i}>
                    <img src={r.art} alt="" width={52} height={52} />
                    <span>{r.label}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {lines.length ? (
            <ul className="u4-gain-lines">
              {lines.map((r, i) => (
                <li key={i}>
                  <img src={r.art} alt="" width={44} height={44} />
                  <span>
                    {r.note ? <small>{r.note}</small> : null}
                    <b>{r.label}</b>
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <button ref={btn} type="button" className="u4-btn" onClick={close}>
          とじる
        </button>
      </div>
    </>
  );
}

/**
 * 知らせと祝いを持つ口。
 * @param onQuest 名所の進み（「+25」）を押したときに開く所（渡さなければ押せない）
 * @return push（知らせ）・celebrate（祝い）・node（描くもの）
 */
export function useNotices4(onQuest?: () => void) {
  const [queue, setQueue] = useState<Queued4<Notice4>[]>([]);
  const [gains, setGains] = useState<(Gain4 & { id: number })[]>([]);
  const [phase, setPhase] = useState<"burst" | "card">("burst");
  const seq = useRef(0);
  const { may, board: front } = useStage4();
  const board = front !== null;
  const full = front?.kind === "full";
  const boardNow = useRef(board);
  boardNow.current = board;
  const push = useCallback((n: Notice4) => {
    const id = ++seq.current;
    setQueue((q) => addNotice4(q, { ...n, isle: !boardNow.current }, id));
  }, []);
  /* 島の上で出た知らせは、板を開いたら消す */
  useEffect(() => {
    if (board) setQueue((q) => (q.some((x) => x.isle) ? q.filter((x) => !x.isle) : q));
  }, [board]);
  const celebrate = useCallback((g: Gain4) => {
    const id = ++seq.current;
    setGains((q) => [...q, { ...g, id }]);
  }, []);
  useEffect(() => onNotify4(push), [push]);
  const end = useCallback((id: number) => setQueue((q) => q.filter((x) => x.id !== id)), []);

  /** 祝いを待たせるか */
  const quiet = !may.gain;
  /** いま出す祝い（待たせているあいだは無い。待たせた祝いは閉じたあと、祝いの全画面から出し直す） */
  const gain = quiet ? undefined : gains[0];
  const burst = !!gain && !gain.quick && phase === "burst";
  /* 祝いの全画面の1行は板ではないので、ここで列に載せる（カードは中の `<Modal4 />` が載る） */
  useLayer4(burst ? "gain" : null);
  useEffect(() => {
    if (!gain) return;
    setPhase(gain.quick ? "card" : "burst");
    if (gain.quick) return;
    const t = window.setTimeout(() => {
      if (gain.rows.length) setPhase("card");
      else setGains((q) => q.slice(1));
    }, CELEBRATE_MS);
    return () => window.clearTimeout(t);
  }, [gain]);
  /* 待たせたら、出し直すときは祝いの全画面から（カードの段のまま戻らない） */
  useEffect(() => {
    if (quiet) setPhase("burst");
  }, [quiet]);
  const closeGain = useCallback(() => {
    setPhase("burst");
    setGains((q) => q.slice(1));
  }, []);

  const cards = may.notice && queue.length ? shownNotices4(queue, !board || full).map((n) => <NoticeCard key={n.id} n={n} fly={!board} onEnd={end} onQuest={onQuest} />) : null;
  const node =
    typeof document === "undefined"
      ? null
      : createPortal(
          /* 置き場の数（`hud4.ts`）を、島の枠の外（body）へ出す知らせにも渡す */
          <div className="u4-layer" style={hudVars4() as CSSProperties}>
            {gain && burst && (
              <div className="u4-cele" role="status" aria-live="polite">
                <p>{gain.title}</p>
              </div>
            )}
            {gain && (gain.quick || phase === "card") && <GainCard key={gain.id} gain={gain} onClose={closeGain} />}
            {cards && !board ? <div className="u4-notices">{cards}</div> : null}
            {cards && full ? <HeadNotices box={front?.box ?? null}>{cards}</HeadNotices> : null}
            {cards && board && !full ? <Line4 from="notice">{cards}</Line4> : null}
          </div>,
          document.body,
        );
  return { push, celebrate, node };
}
