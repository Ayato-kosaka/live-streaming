"use client";

/**
 * **クッキングのミニゲーム（V-C03）。** 入力はレシピ・習熟度・K の値・保存の口、出力は合図ごとの判定と、終わった1回（星）。
 *
 * かまどの上に合図（フライ返しの輪）が出て、外の輪が縮んで内の輪に重なった瞬間に「火加減」を押す。
 * 判定は `cook.ts` が持つ。ここは時計を回して絵を動かし、押した時刻を渡すだけ。
 * 毎フレームの動き（輪・時計）は React の外で DOM に書く（`docs/island-design.md` 3章「動きは React の外で」）。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { cookLeave, cookTap, cookTick, newCook, windows, type CookMark, type CookRecipe, type CookRun } from "./cook";
import { starCap, type CookK } from "./k";
import { begin, loadRun, newSeed, saveRun, type Store } from "./run";
import { Stars, V4Icon, useGameClock } from "./ui";

const GRADE_WORD: Record<CookMark["g"], string> = { perfect: "ちょうど！", ok: "まにあった", miss: "のがした" };

export default function Cook({
  store,
  recipe,
  lv,
  k,
  onStep,
  onDone,
}: {
  store: Store;
  recipe: CookRecipe;
  lv: number;
  k: CookK;
  onStep?: (i: number, mark: CookMark, run: CookRun) => void;
  onDone?: (run: CookRun) => void;
}) {
  const [run, setRun] = useState<CookRun | null>(null);
  const [pop, setPop] = useState<{ g: CookMark["g"]; n: number } | null>(null);
  const runRef = useRef<CookRun | null>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const sigRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<SVGCircleElement>(null);
  const popN = useRef(0);

  /* 状態が変わったときだけ保存して描き直す */
  const commit = useCallback(
    (next: CookRun, prev: CookRun | null) => {
      runRef.current = next;
      saveRun(store, next);
      setRun(next);
      if (prev) {
        next.marks.forEach((m, i) => {
          if (m && !prev.marks[i]) {
            onStep?.(i, m, next);
            if (m.by !== "leave") setPop({ g: m.g, n: ++popN.current });
          }
        });
      }
      if (next.result && !prev?.result) onDone?.(next);
    },
    [store, onStep, onDone],
  );

  /* 開いたとき: 終わっていない1回が在れば、続きから（出ていた合図は逃した扱い。V-X08-4） */
  useEffect(() => {
    const prev = loadRun<CookRun>(store, "cook");
    if (!prev) return;
    if (prev.doneAt === null) commit(cookLeave(prev, Date.now()), prev);
    else {
      runRef.current = prev;
      setRun(prev);
    }
  }, [store, commit]);

  const running = !!run && !run.result;

  const draw = (r: CookRun, t: number) => {
    const w = windows(r.k, r.lv);
    const i = r.at.findIndex((at, j) => !r.marks[j] && at - r.k.leadMs <= t && t <= at + w.ok);
    const ring = ringRef.current;
    const sig = sigRef.current;
    if (ring && sig) {
      if (i < 0) sig.style.opacity = "0";
      else {
        const at = r.at[i];
        const before = (at - t) / r.k.leadMs;
        const rad = t <= at ? 30 * (1 + 1.5 * before) : 30 * (1 - (0.35 * (t - at)) / w.ok);
        ring.setAttribute("r", rad.toFixed(2));
        sig.style.opacity = t <= at ? "1" : String(Math.max(0, 1 - (t - at) / w.ok));
      }
    }
    const c = clockRef.current;
    if (c) c.style.strokeDashoffset = String((1 - Math.min(1, t / r.durMs)) * 100);
  };

  const clock = useGameClock({
    running,
    base: run?.elapsed ?? 0,
    onFrame: (t) => {
      const r = runRef.current;
      if (!r || r.result) return;
      const next = cookTick(r, t, Date.now());
      if (next.shown !== r.shown || next.marks !== r.marks || next.result) commit(next, r);
      else runRef.current = next;
      draw(next, t);
    },
    onHide: (t) => {
      const r = runRef.current;
      if (!r || r.result) return;
      commit(cookLeave(cookTick(r, t, Date.now()), Date.now()), r);
    },
  });

  const start = () => {
    const { run: r } = begin(store, "cook", () => newCook(newSeed(), recipe, lv, k, Date.now()));
    setPop(null);
    runRef.current = r;
    setRun(r);
  };

  const tap = (e: React.PointerEvent) => {
    e.preventDefault();
    const r = runRef.current;
    if (!r || r.result) return;
    commit(cookTap(r, clock.current(), Date.now()), r);
  };

  /* 合図の判定の字は少しで消す */
  useEffect(() => {
    if (!pop) return;
    const id = window.setTimeout(() => setPop(null), 650);
    return () => window.clearTimeout(id);
  }, [pop]);

  const shown = run?.recipe ?? recipe;
  const phase = !run ? "ready" : run.result ? "done" : "cook";

  return (
    <div className={`gv4-game gv4-cook is-${phase}`}>
      <header className="gv4-ghead">
        <img src={shown.art} alt="" width={44} height={44} />
        <div className="gv4-ghead-main">
          <b>{shown.name}</b>
          <Stars n={starCap(run?.lv ?? lv)} size={14} label={`星${starCap(run?.lv ?? lv)}まで`} />
        </div>
        {phase === "cook" && run && (
          <svg className="gv4-clock" viewBox="0 0 40 40" aria-hidden>
            <circle cx="20" cy="20" r="15.9" pathLength={100} className="gv4-clock-bg" />
            <circle ref={clockRef} cx="20" cy="20" r="15.9" pathLength={100} className="gv4-clock-fg" />
          </svg>
        )}
      </header>

      <div className="gv4-cook-scene" onPointerDown={phase === "cook" ? tap : undefined}>
        <img className="gv4-stove" src={shown.stove} alt="" draggable={false} />
        {phase === "cook" && (
          <div className="gv4-sig" ref={sigRef} aria-hidden>
            <svg viewBox="-80 -80 160 160">
              <circle r="30" className="gv4-sig-target" />
              <circle ref={ringRef} r="75" className="gv4-sig-ring" />
            </svg>
            <span className="gv4-sig-mark">
              <V4Icon name="spatula" size={34} />
            </span>
          </div>
        )}
        {pop && (
          <span key={pop.n} className={`gv4-pop is-${pop.g}`} role="status">
            {GRADE_WORD[pop.g]}
          </span>
        )}
        {phase === "done" && run?.result && (
          <div className={`gv4-result ${run.result.failed ? "is-fail" : ""}`}>
            <img src={run.recipe.art} alt="" width={132} height={132} />
            {run.result.failed ? (
              <>
                <b>こげてしまった…</b>
                {run.recipe.fail && (
                  <p className="gv4-memo">
                    {run.recipe.fail.date.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}の配信でも、{run.recipe.fail.line}
                  </p>
                )}
              </>
            ) : (
              <>
                <b>{run.recipe.name}ができた！</b>
                <Stars n={run.result.star ?? 0} size={26} />
              </>
            )}
          </div>
        )}
      </div>

      {run && (
        <ol className="gv4-dots" aria-label="合図">
          {run.marks.map((m, i) => (
            <li key={i} className={m ? `is-${m.g}` : i < run.shown ? "is-now" : undefined}>
              <span className="gv4-sr">{m ? GRADE_WORD[m.g] : "まだ"}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="gv4-foot">
        {phase === "ready" && (
          <button type="button" className="gv4-go is-gold" onClick={start}>
            <V4Icon name="pot" /> 火にかける
          </button>
        )}
        {phase === "cook" && (
          <button type="button" className="gv4-big" onPointerDown={tap}>
            <V4Icon name="flame" size={30} />
            <span>火加減</span>
          </button>
        )}
        {phase === "done" && (
          <button type="button" className="gv4-go" onClick={start}>
            もう一度つくる
          </button>
        )}
      </div>
    </div>
  );
}
