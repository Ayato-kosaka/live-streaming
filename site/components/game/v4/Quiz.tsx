"use client";

/**
 * **美食家の食事のクイズ（V-C04・V-C05）。** 入力は店と料理・問題の在庫・習熟度・K の値・保存の口、
 * 出力は問いごとの判定（段階の点）と、終わった1回（動画素材の星）。
 *
 * 空きのある店に入ると、その料理の問題（A: 料理そのもの・B: その料理を食べた配信）が出る。
 * 正しいものを全部選んで答える。配信を見ていない人も、ヒント（その配信の思い出・料理の紹介）で解ける。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { starCap, type QuizK } from "./k";
import { newQuiz, quizAnswer, quizAt, type Answer, type Question, type QuizDish, type QuizRun } from "./quiz";
import { begin, loadRun, newSeed, saveRun, type Store } from "./run";
import { Stars, V4Icon, useGameClock } from "./ui";

const RECENT = "gv4.recent";
const KIND_WORD = { A: "料理の問題", B: "配信の問題" } as const;

export function readRecent(store: Store): string[] {
  try {
    const xs = JSON.parse(store.get(RECENT) || "[]");
    return Array.isArray(xs) ? xs.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

const day = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");

export default function Quiz({
  store,
  dishes,
  dish,
  stock,
  lv,
  k,
  onStep,
  onDone,
}: {
  store: Store;
  /** 店と料理の一覧（開き直したとき、遊んでいた1回の店を出すため） */
  dishes: readonly QuizDish[];
  /** 次に入る店（料理の id） */
  dish: string;
  stock: readonly Question[];
  lv: number;
  k: QuizK;
  onStep?: (i: number, answer: Answer, run: QuizRun) => void;
  onDone?: (run: QuizRun) => void;
}) {
  const [run, setRun] = useState<QuizRun | null>(null);
  const [picked, setPicked] = useState<number[]>([]);
  const [review, setReview] = useState<number | null>(null);
  const runRef = useRef<QuizRun | null>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const pickedRef = useRef<number[]>([]);
  const saved = useRef(0);
  /* 時計が数えている問い（答えたあと、描き直すまでのあいだに次の問いへ時間を足さない） */
  const askQ = useRef<number | null>(null);
  pickedRef.current = picked;

  const commit = useCallback(
    (next: QuizRun, prev: QuizRun | null) => {
      runRef.current = next;
      saveRun(store, next);
      setRun(next);
      if (prev && next.answers.length > prev.answers.length) onStep?.(next.answers.length - 1, next.answers[next.answers.length - 1], next);
      if (next.result && !prev?.result) {
        store.set(RECENT, JSON.stringify([...readRecent(store), ...next.asked.map((a) => a.qid)].slice(-30)));
        onDone?.(next);
      }
    },
    [store, onStep, onDone],
  );

  useEffect(() => {
    const prev = loadRun<QuizRun>(store, "quiz");
    if (!prev) return;
    runRef.current = prev;
    setRun(prev);
  }, [store]);

  const at = run ? quizAt(run) : null;
  const phase = !run ? "ready" : review !== null ? "review" : run.result ? "done" : "ask";
  const limit = (run?.k.secPerQuestion ?? 0) * 1000;
  askQ.current = phase === "ask" ? at : null;

  const answer = (by: Answer["by"]) => {
    const r = runRef.current;
    if (!r || r.result) return;
    const i = quizAt(r);
    if (i === null) return;
    const next = quizAnswer(r, pickedRef.current, r.hint, by, Date.now());
    commit(next, r);
    setReview(i);
  };

  useGameClock({
    running: phase === "ask",
    base: run?.used ?? 0,
    onFrame: (t) => {
      const r = runRef.current;
      if (!r || r.result || quizAt(r) !== askQ.current) return;
      runRef.current = { ...r, used: t };
      if (limit > 0) {
        const bar = barRef.current;
        if (bar) bar.style.transform = `scaleX(${Math.max(0, 1 - t / limit).toFixed(4)})`;
        if (t >= limit) return answer("timeout");
      }
      if (t - saved.current > 1000) {
        saved.current = t;
        saveRun(store, runRef.current);
      }
    },
    onHide: (t) => {
      const r = runRef.current;
      if (!r || r.result || quizAt(r) !== askQ.current) return;
      runRef.current = { ...r, used: t };
      saveRun(store, runRef.current);
    },
  });

  const start = () => {
    const { run: r } = begin(store, "quiz", () => newQuiz(newSeed(), dish, stock, readRecent(store), lv, k, Date.now()));
    runRef.current = r;
    saved.current = 0;
    setPicked([]);
    setReview(null);
    setRun(r);
  };

  const next = () => {
    saved.current = 0;
    setPicked([]);
    setReview(null);
  };

  const toggle = (i: number) => setPicked((xs) => (xs.includes(i) ? xs.filter((x) => x !== i) : [...xs, i]));

  const openHint = () => {
    const r = runRef.current;
    if (!r || r.hint) return;
    commit({ ...r, hint: true }, r);
  };

  const d = dishes.find((x) => x.id === (run?.dish ?? dish)) ?? dishes[0];
  const qi = phase === "review" ? review : at;
  const asked = run && qi !== null ? run.asked[qi] : null;
  const ans = run && phase === "review" && review !== null ? run.answers[review] : null;

  return (
    <div className={`gv4-game gv4-quiz is-${phase}`}>
      <header className="gv4-ghead">
        <span className="gv4-ghead-icon">
          <V4Icon name="seat" size={30} />
        </span>
        <div className="gv4-ghead-main">
          <b>{d.shop}</b>
          <Stars n={starCap(run?.lv ?? lv)} size={14} label={`星${starCap(run?.lv ?? lv)}まで`} />
        </div>
        {run && phase !== "done" && (
          <span className="gv4-count">
            {Math.min(run.asked.length, (qi ?? 0) + 1)} / {run.asked.length}
          </span>
        )}
      </header>

      {phase === "ready" && (
        <div className="gv4-shop">
          <figure className="gv4-card">
            <img src={d.photo} alt="" />
            <span className="gv4-card-badge">
              <V4Icon name="video" size={20} />
            </span>
            <span className="gv4-open">空きあり</span>
          </figure>
          <b className="gv4-shop-name">{d.name}</b>
          <p className="gv4-shop-where">
            {d.city}・{day(d.date)}の配信
          </p>
          <p className="gv4-shop-intro">{d.intro}</p>
          <p className="gv4-memo">{d.memory}</p>
        </div>
      )}

      {(phase === "ask" || phase === "review") && asked && (
        <div className="gv4-ask">
          <div className="gv4-ask-top">
            <span className={`gv4-tag is-${asked.kind}`}>{KIND_WORD[asked.kind]}</span>
            {limit > 0 && phase === "ask" && (
              <span className="gv4-timer" aria-hidden>
                <span ref={barRef} />
              </span>
            )}
            {ans && <b className={`gv4-pts ${ans.pts > 0 ? "is-good" : ""}`}>+{ans.pts}</b>}
          </div>
          <p className="gv4-q">{asked.q}</p>
          <p className="gv4-q-sub">あてはまるものを、ぜんぶ選ぼう</p>
          <ul className="gv4-opts">
            {asked.opts.map((o, i) => {
              const on = phase === "ask" ? picked.includes(i) : !!ans?.picked.includes(i);
              const mark = phase === "review" ? (o.ok ? (on ? "is-hit" : "is-missed") : on ? "is-wrong" : "is-off") : on ? "is-on" : "";
              return (
                <li key={i}>
                  <button type="button" className={`gv4-opt ${mark}`} aria-pressed={on} disabled={phase !== "ask"} onClick={() => toggle(i)}>
                    <span className="gv4-opt-box" aria-hidden />
                    <span>{o.text}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          {phase === "ask" && (run?.hint ? <p className="gv4-hint">{asked.hint}</p> : null)}
          {phase === "review" && <p className="gv4-hint is-after">{asked.hint}</p>}
        </div>
      )}

      {phase === "done" && run?.result && (
        <div className="gv4-reveal">
          <figure className="gv4-card">
            <img src={d.photo} alt="" />
            <span className="gv4-card-badge">
              <V4Icon name="video" size={20} />
            </span>
          </figure>
          <b className="gv4-reveal-name">{d.name}の動画素材</b>
          <Stars n={run.result.star} size={26} />
          <p className="gv4-memo">
            {run.result.pts} / {run.result.max} 点
          </p>
        </div>
      )}

      <div className="gv4-foot">
        {phase === "ready" && (
          <button type="button" className="gv4-go is-gold" onClick={start}>
            <V4Icon name="seat" /> 入る
          </button>
        )}
        {phase === "ask" && (
          <>
            {!run?.hint && (
              <button type="button" className="gv4-go is-sub" onClick={openHint}>
                <V4Icon name="bulb" /> ヒント
              </button>
            )}
            <button type="button" className="gv4-go is-gold" onClick={() => answer("tap")}>
              こたえる
            </button>
          </>
        )}
        {phase === "review" && (
          <button type="button" className="gv4-go is-gold" onClick={next}>
            {run?.result ? "けっかを見る" : "つぎの問題"}
          </button>
        )}
        {phase === "done" && (
          <button type="button" className="gv4-go" onClick={start}>
            もう一度入る
          </button>
        )}
      </div>
    </div>
  );
}
