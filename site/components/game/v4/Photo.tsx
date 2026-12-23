"use client";

/**
 * **名所写真家の撮影のミニゲーム（V-C06）。** 入力は撮る対象の候補・習熟度・K の値・保存の口、
 * 出力は1回ごとの判定（離れと星）と、終わった1回（いちばん良い星・明かしたか）。
 *
 * 展望台から見た景色の中に、正体の分からない名所の影がある。手ぶれするカメラの枠が影の上を行き来するので、
 * 重なった瞬間にシャッターを押す。3回撮って、いちばん良い1枚を採る。撮れたら、何の名所だったかを明かす。
 * 枠の動きは React の外で DOM に書く。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { starCap, type PhotoK } from "./k";
import { FRAME, camAt, newPhoto, photoShoot, type PhotoRun, type Shot, type Subject } from "./photo";
import { begin, loadRun, newSeed, saveRun, type Store } from "./run";
import { Stars, V4Icon, useGameClock } from "./ui";

const SHOT_WORD = (s: Shot) => (s.star === null ? "ぶれた…" : s.star >= 5 ? "ぴったり！" : s.star >= 3 ? "いい感じ！" : "とれた");

export default function Photo({
  store,
  subjects,
  lv,
  k,
  onStep,
  onDone,
}: {
  store: Store;
  subjects: readonly Subject[];
  lv: number;
  k: PhotoK;
  onStep?: (i: number, shot: Shot, run: PhotoRun) => void;
  onDone?: (run: PhotoRun) => void;
}) {
  const [run, setRun] = useState<PhotoRun | null>(null);
  const [snap, setSnap] = useState<{ shot: Shot; n: number; x: number; y: number } | null>(null);
  const runRef = useRef<PhotoRun | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const frozen = useRef(0);
  const saved = useRef(0);

  const commit = useCallback(
    (next: PhotoRun, prev: PhotoRun | null) => {
      runRef.current = next;
      saveRun(store, next);
      setRun(next);
      if (prev && next.shots.length > prev.shots.length) onStep?.(next.shots.length - 1, next.shots[next.shots.length - 1], next);
      if (next.result && !prev?.result) onDone?.(next);
    },
    [store, onStep, onDone],
  );

  useEffect(() => {
    const prev = loadRun<PhotoRun>(store, "photo");
    if (!prev) return;
    runRef.current = prev;
    setRun(prev);
  }, [store]);

  const running = !!run && !run.result;

  const place = (r: PhotoRun, t: number) => {
    const el = frameRef.current;
    if (!el) return;
    const c = camAt(r, t);
    el.style.left = `${(c.x * 100).toFixed(3)}%`;
    el.style.top = `${(c.y * 100).toFixed(3)}%`;
  };

  const clock = useGameClock({
    running,
    base: run?.elapsed ?? 0,
    onFrame: (t) => {
      const r = runRef.current;
      if (!r || r.result) return;
      place(r, t);
      /* 遊んだ時間は1秒ごとに控える（判定には使わない。開き直したとき、カメラがその続きから動く） */
      if (t - saved.current > 1000) {
        saved.current = t;
        runRef.current = { ...r, elapsed: t };
        saveRun(store, runRef.current);
      }
    },
    onHide: (t) => {
      const r = runRef.current;
      if (!r || r.result) return;
      runRef.current = { ...r, elapsed: t };
      saveRun(store, runRef.current);
    },
  });

  const start = () => {
    const { run: r } = begin(store, "photo", () => newPhoto(newSeed(), subjects, lv, k, Date.now()));
    setSnap(null);
    saved.current = 0;
    runRef.current = r;
    setRun(r);
  };

  const shoot = (e: React.PointerEvent) => {
    e.preventDefault();
    const r = runRef.current;
    if (!r || r.result || performance.now() < frozen.current) return;
    const t = clock.current();
    place(r, t);
    const at = camAt(r, t);
    const next = photoShoot(r, t, Date.now());
    const shot = next.shots[next.shots.length - 1];
    /* 撮った直後は、続けて押しても撮らない（押しまちがいで回を減らさない） */
    frozen.current = performance.now() + 700;
    setSnap({ shot, n: next.shots.length, x: at.x, y: at.y });
    commit(next, r);
  };

  useEffect(() => {
    if (!snap) return;
    const id = window.setTimeout(() => setSnap(null), 900);
    return () => window.clearTimeout(id);
  }, [snap]);

  const phase = !run ? "ready" : run.result && !snap ? "done" : "shoot";
  const subject = run?.subject;
  const target = run?.target;

  return (
    <div className={`gv4-game gv4-photo is-${phase}`}>
      <header className="gv4-ghead">
        <span className="gv4-ghead-icon">
          <V4Icon name="camera" size={30} />
        </span>
        <div className="gv4-ghead-main">
          <b>展望の塔</b>
          <Stars n={starCap(run?.lv ?? lv)} size={14} label={`星${starCap(run?.lv ?? lv)}まで`} />
        </div>
        {run && (
          <ol className="gv4-film" aria-label="撮った回">
            {Array.from({ length: run.k.shots }, (_, i) => {
              const s = run.shots[i];
              return (
                <li key={i} className={!s ? undefined : s.star === null ? "is-miss" : "is-hit"}>
                  <V4Icon name="film" size={20} />
                  <span className="gv4-sr">{!s ? "まだ" : s.star === null ? "ぶれた" : `星${s.star}`}</span>
                </li>
              );
            })}
          </ol>
        )}
      </header>

      {phase !== "done" && (
        <div className="gv4-view" onPointerDown={phase === "shoot" ? shoot : undefined}>
          <div className="gv4-view-sky" aria-hidden />
          <div className="gv4-view-hills" aria-hidden />
          {subject && target && (
            <img
              className="gv4-shape"
              src={subject.shape}
              alt=""
              draggable={false}
              style={{ left: `${target.x * 100}%`, top: `${target.y * 100}%`, width: `${FRAME.w * 78}%`, maxHeight: `${FRAME.h * 80}%` }}
            />
          )}
          {phase === "shoot" && run && (
            <div ref={frameRef} className="gv4-frame" style={{ width: `${FRAME.w * 100}%`, height: `${FRAME.h * 100}%`, left: `${run.target.x * 100}%`, top: `${run.target.y * 100}%` }} aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </div>
          )}
          {snap && (
            <div key={`g${snap.n}`} className="gv4-frame is-ghost" style={{ width: `${FRAME.w * 100}%`, height: `${FRAME.h * 100}%`, left: `${snap.x * 100}%`, top: `${snap.y * 100}%` }} aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </div>
          )}
          {snap && <div key={snap.n} className="gv4-flash" aria-hidden />}
          {snap && (
            <span key={`w${snap.n}`} className={`gv4-pop ${snap.shot.star === null ? "is-miss" : "is-perfect"}`} role="status">
              {SHOT_WORD(snap.shot)}
              {snap.shot.star !== null && <Stars n={snap.shot.star} size={16} />}
            </span>
          )}
          {phase === "ready" && <p className="gv4-view-say">遠くに、何かが見える</p>}
        </div>
      )}

      {phase === "done" && run?.result && (
        <div className="gv4-reveal">
          {run.result.revealed ? (
            <>
              <figure className="gv4-card">
                <img src={run.subject.photo} alt="" />
                <span className="gv4-card-badge">
                  <V4Icon name="camera" size={20} />
                </span>
              </figure>
              <b className="gv4-reveal-name">「{run.subject.name}」が撮れた！</b>
              <Stars n={run.result.star ?? 0} size={26} />
              <p className="gv4-memo">
                {run.subject.place}・{run.subject.date.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}の配信で見た
              </p>
            </>
          ) : (
            <>
              <div className="gv4-card is-blank" aria-hidden>
                <img src={run.subject.shape} alt="" />
              </div>
              <b className="gv4-reveal-name">うまく撮れなかった…</b>
              <p className="gv4-memo">何の名所だったのかは、分からないまま</p>
            </>
          )}
        </div>
      )}

      <div className="gv4-foot">
        {phase === "ready" && (
          <button type="button" className="gv4-go is-gold" onClick={start}>
            <V4Icon name="camera" /> のぞく
          </button>
        )}
        {phase === "shoot" && (
          <button type="button" className="gv4-shutter" onPointerDown={shoot} aria-label="シャッター">
            <span />
          </button>
        )}
        {phase === "done" && (
          <button type="button" className="gv4-go" onClick={start}>
            もう一度のぞく
          </button>
        )}
      </div>
    </div>
  );
}
