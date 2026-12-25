"use client";

/**
 * **物語の中だけの操作**（VS-5）: 決まった回数押す（`TapStep`）・3択の問い（`Quiz3`）・実時間で待つ（`WaitStep`）・
 * 画面を開く（`OpenStep`）・着せ替えで付ける（`WearStep`）。
 *
 * - 押す回数は画面が数え、数え終えたら手順を1度送る（サーバーは回数を見ない）
 * - 3択の選択肢はサーバーが返したものを並べ、選んだ字だけを送る。**正解は画面に無い**（判定はサーバー）
 * - 待ちの残り時間は、サーバーが返した締め切りの時刻から数える。過ぎるまでは「ようすを見る」を押せない
 * - 画面を開く・着せ替えで付けるは、確かめ台では本物の画面を開かない。「〇〇を開く」を押すと開いたことにし、
 *   着せ替えは、着せ替えの欄で付けてから「着せ替えで付けたら押す」を押す（付いているかはサーバーが見る）。
 *   島の画面で本物の図鑑・島民レベル・デイリー・売店の棚を開くのは、あとの段
 */

import { useEffect, useState, type ReactNode } from "react";
import { now4 } from "../clock4";
import Dishes4 from "./Dishes4";
import { Say } from "./Talk";
import { clockAt, nextTick, waitLeft } from "./left";
import type { StepScript } from "./script";

type Of<K extends StepScript["kind"]> = Extract<StepScript, { kind: K }>;

/** 決まった回数押す */
export function TapStep({ s, busy, onDone, close }: { s: Of<"tap">; busy: boolean; onDone: () => void; close?: ReactNode }) {
  const [n, setN] = useState(0);
  const tap = () => {
    if (n + 1 >= s.taps) {
      setN(s.taps);
      onDone();
    } else {
      setN(n + 1);
    }
  };
  return (
    <div className="st4-tap">
      {s.lead ? <Say line={s.lead} /> : null}
      {/お皿/.test(s.act) ? <Dishes4 n={Math.min(n, s.taps)} all={s.taps} /> : null}
      <p className="st4-act">{s.act}</p>
      <div className="st4-do">
        {close}
        <button type="button" className="lv4-btn is-gold st4-tapbtn" disabled={busy} onClick={tap}>
          <span>{s.label}</span>
          {s.taps > 1 ? <small className="lv4-n">{Math.min(n, s.taps)} / {s.taps}</small> : null}
        </button>
      </div>
    </div>
  );
}

/** 3択の問い（選択肢はサーバーが返したもの） */
export function Quiz3({ s, choices, busy, wrong, onPick }: {
  s: Of<"quiz">;
  choices: readonly string[];
  busy: boolean;
  wrong: boolean;
  onPick: (pick: string) => void;
}) {
  return (
    <div className="st4-quiz">
      <Say line={{ who: s.who, text: s.q }} />
      <div className="st4-choices">
        {choices.map((c) => (
          <button key={c} type="button" className="lv4-btn" disabled={busy} onClick={() => onPick(c)}>{c}</button>
        ))}
      </div>
      {wrong ? <p className="st4-hint"><b>ヒント</b>{s.hint}</p> : null}
    </div>
  );
}

/** 実時間で待つ（残り時間は締め切りの時刻から数える） */
export function WaitStep({ s, until, busy, onDone }: {
  s: Of<"wait">;
  until: number | null;
  busy: boolean;
  onDone: () => void;
}) {
  const [now, setNow] = useState(() => now4());
  useEffect(() => {
    const t = nextTick(until, now);
    if (t === null) return;
    const id = setTimeout(() => setNow(now4()), t + 50);
    return () => clearTimeout(id);
  }, [until, now]);
  const left = waitLeft(until, now);
  return (
    <div className="st4-wait">
      <p className="st4-act">{s.act}</p>
      {left ? (
        <p className="st4-left">
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden>
            <circle cx="12" cy="12" r="10" fill="url(#gv4-dim)" stroke="#7a5a26" strokeWidth="1.6" />
            <path d="M12 6.5V12l3.6 2.2" stroke="#5b3f15" strokeWidth="2" strokeLinecap="round" fill="none" />
          </svg>
          <b>{left}</b>
          {until !== null ? <span className="lv4-sub">{clockAt(until)}</span> : null}
        </p>
      ) : (
        <p className="st4-left is-ready"><b>{s.ready}</b></p>
      )}
      {left ? <p className="lv4-sub">待っているあいだは、ほかの遊びをしておこう。</p> : null}
      <button type="button" className="lv4-btn is-gold" disabled={busy || left !== null} onClick={onDone}>
        ようすを見る
      </button>
    </div>
  );
}

/** 画面を開く（確かめ台では、押すと開いたことにする） */
export function OpenStep({ s, busy, onDone }: { s: Of<"open">; busy: boolean; onDone: () => void }) {
  return (
    <>
      {s.lead ? <Say line={s.lead} /> : null}
      <button type="button" className="lv4-btn is-gold st4-go" disabled={busy} onClick={onDone}>{s.act}</button>
    </>
  );
}

/** 着せ替えで付ける（付けるのは着せ替えの欄。付けたら押す） */
export function WearStep({ s, busy, onDone }: { s: Of<"wear">; busy: boolean; onDone: () => void }) {
  return (
    <>
      {s.lead ? <Say line={s.lead} /> : null}
      <p className="st4-act">{s.act}</p>
      <button type="button" className="lv4-btn is-gold st4-go" disabled={busy} onClick={onDone}>着せ替えで付けたら押す</button>
    </>
  );
}
