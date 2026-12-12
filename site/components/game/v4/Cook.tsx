"use client";

/**
 * **クッキング（V-C03）の試作。島に並べたコンロ（K-70）で、1台に1品ずつ並行に作る。**
 * 入力は選んだレシピ・習熟度・K の値・保存の口、出力はできあがった1品（星）。
 *
 * コンロごとに1回（`CookRun`）を持ち、保存の口にコンロの番号（`slot`）ごとに置く。時計は壁の時計で進み、
 * 合図が出たらコンロが光る。出ているうちに1回押せば押せた（V-C03-3）。判定と星は `cook.ts` が持つ。
 * 画面が見えなくなったら（ほかの画面・閉じた）出ていた合図は逃した扱い、戻ったら次の合図の手前から（V-C03-11）。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cookBack, cookLeave, cookTap, cookTick, liveSignal, newCook, type CookRecipe, type CookRun } from "./cook";
import type { CookK } from "./k";
import { begin, clearRun, loadRun, newSeed, saveRun, type Store } from "./run";
import Stoves, { paintStove, type StoveFace, type StoveServed } from "./Stoves";

/** コンロの番号の上限（K-70 の最後の段） */
const SLOTS_MAX = 6;

const memoOf = (r: CookRecipe) =>
  r.fail ? `${r.fail.date.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日")}の配信でも、${r.fail.line}` : undefined;
const dishOf = (r: CookRecipe) => ({ id: r.id, name: r.name, art: r.art });
const marksOf = (r: CookRun) => r.marks.map((m) => m?.g ?? null);
/** 鍵を1つ外した写し */
function without<T>(x: Record<string, T>, key: string): Record<string, T> {
  const out = { ...x };
  delete out[key];
  return out;
}
/** 島にいるあいだの調理の時計（壁の時計で進める） */
const tOf = (r: CookRun, wall: number) => r.elapsed + Math.max(0, wall - r.seenAt);

export default function Cook({
  store,
  recipe,
  lv,
  k,
  onDone,
}: {
  store: Store;
  recipe: CookRecipe;
  lv: number;
  k: CookK;
  onDone?: (run: CookRun) => void;
}) {
  const [runs, setRuns] = useState<Record<string, CookRun>>({});
  const [last, setLast] = useState<Record<string, StoveServed>>({});
  const [pops, setPops] = useState<Record<string, { g: "hit" | "miss"; n: number }>>({});
  const runsRef = useRef<Record<string, CookRun>>({});
  const rootRef = useRef<HTMLUListElement>(null);
  const popN = useRef(0);
  const done = useRef(onDone);
  done.current = onDone;

  /* 1台の1回を置き換える。合図・判定・出来が変わったとき（と、離れた・戻ったとき）だけ保存して描き直す */
  const put = useCallback(
    (next: CookRun, prev: CookRun | undefined, force = false) => {
      const slot = next.slot;
      runsRef.current = { ...runsRef.current, [slot]: next };
      const moved = force || !prev || next.shown !== prev.shown || next.marks !== prev.marks || next.result !== prev.result;
      if (!moved) return;
      saveRun(store, next);
      setRuns(runsRef.current);
      if (prev) {
        next.marks.forEach((m, i) => {
          if (m && !prev.marks[i] && m.by !== "leave") {
            const n = ++popN.current;
            setPops((x) => ({ ...x, [slot]: { g: m.g, n } }));
          }
        });
      }
      if (next.result && !prev?.result) done.current?.(next);
    },
    [store],
  );

  /* 開いたとき: 作りかけの1品は、離れていたあいだを足して続きから（次の合図の手前で止まって待っていた） */
  useEffect(() => {
    const now = Date.now();
    const got: Record<string, CookRun> = {};
    for (let n = 1; n <= SLOTS_MAX; n++) {
      const r = loadRun<CookRun>(store, "cook", String(n));
      if (r) got[r.slot] = r.result ? r : cookBack(r, now);
    }
    runsRef.current = got;
    for (const r of Object.values(got)) saveRun(store, r);
    setRuns(got);
  }, [store]);

  /* 毎フレーム: 時計を進めて合図を出し、絵を動かす。見えなくなったら離れた、見えたら戻った */
  useEffect(() => {
    let id = 0;
    let live = document.visibilityState !== "hidden";
    const frame = () => {
      const now = Date.now();
      for (const r of Object.values(runsRef.current)) {
        if (r.result) {
          paintStove(rootRef.current, Number(r.slot), r.result.failed ? r.elapsed / r.durMs : 1, -1);
          continue;
        }
        const next = cookTick(r, tOf(r, now), now);
        put(next, r);
        const i = liveSignal(next);
        paintStove(rootRef.current, Number(next.slot), next.elapsed / next.durMs, i < 0 ? -1 : 1 - (next.elapsed - next.at[i]) / next.grace);
      }
      id = requestAnimationFrame(frame);
    };
    const away = () => {
      if (!live) return;
      live = false;
      cancelAnimationFrame(id);
      const now = Date.now();
      for (const r of Object.values(runsRef.current)) {
        if (!r.result) put(cookLeave(cookTick(r, tOf(r, now), now), now), r, true);
      }
    };
    const back = () => {
      if (live || document.visibilityState === "hidden") return;
      live = true;
      const now = Date.now();
      for (const r of Object.values(runsRef.current)) {
        if (!r.result) put(cookBack(r, now), r, true);
      }
      id = requestAnimationFrame(frame);
    };
    const vis = () => (document.visibilityState === "hidden" ? away() : back());
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", away);
    window.addEventListener("pageshow", back);
    if (live) id = requestAnimationFrame(frame);
    return () => {
      /* ほかのミニゲームへ移った・面を閉じた: 離れたのと同じに扱う */
      away();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", away);
      window.removeEventListener("pageshow", back);
    };
  }, [put]);

  /* 判定の字は少しで消す */
  useEffect(() => {
    if (!Object.keys(pops).length) return;
    const id = window.setTimeout(() => setPops({}), 700);
    return () => window.clearTimeout(id);
  }, [pops]);

  const start = (no: number) => {
    const slot = String(no);
    const { run } = begin(store, "cook", () => newCook(newSeed(), recipe, lv, k, Date.now(), slot), undefined, slot);
    setLast((x) => without(x, slot));
    put(run, undefined);
  };

  const tap = (no: number) => {
    const r = runsRef.current[String(no)];
    if (!r || r.result) return;
    const now = Date.now();
    put(cookTap(r, tOf(r, now), now), r);
  };

  const collect = (no: number) => {
    const slot = String(no);
    const r = runsRef.current[slot];
    if (!r?.result) return;
    clearRun(store, "cook", slot);
    const res = r.result;
    runsRef.current = without(runsRef.current, slot);
    setRuns(runsRef.current);
    setLast((x) => ({ ...x, [slot]: { dish: dishOf(r.recipe), star: res.failed ? null : res.star, memo: res.failed ? memoOf(r.recipe) : undefined } }));
  };

  const count = Math.max(k.stoves, ...Object.keys(runs).map(Number));
  const faces = useMemo<StoveFace[]>(() => {
    const out: StoveFace[] = [];
    for (let no = 1; no <= count; no++) {
      const r = runs[String(no)];
      if (!r) out.push({ no, kind: "empty", last: last[String(no)] ?? null });
      else if (r.result?.failed) out.push({ no, kind: "burnt", dish: dishOf(r.recipe), marks: marksOf(r), memo: memoOf(r.recipe) });
      else if (r.result) out.push({ no, kind: "ready", dish: dishOf(r.recipe), marks: marksOf(r) });
      else out.push({ no, kind: "cook", dish: dishOf(r.recipe), marks: marksOf(r), live: liveSignal(r) >= 0, pop: pops[String(no)] ?? null });
    }
    if (count < SLOTS_MAX) out.push({ no: count + 1, kind: "locked" });
    return out;
  }, [runs, last, pops, count]);

  return (
    <div className="gv4-game gv4-stoves">
      <header className="gv4-ghead">
        <img src={recipe.art} alt="" width={44} height={44} />
        <div className="gv4-ghead-main">
          <b>{recipe.name}</b>
        </div>
      </header>
      <Stoves faces={faces} rootRef={rootRef} canStart onStart={start} onTap={tap} onCollect={collect} />
    </div>
  );
}
