"use client";

/**
 * **旅に発つ場面（`Depart4.tsx`）を、いつ出して・いつ島に戻し・いつ消すか。**（決定の記録 0122。呼ぶのは `../Isle4.tsx`）
 *
 * `start()` で押した瞬間に出し、口の答えが来たら `answer(true)` を待つ。待ちは「場面を見終えた（か飛ばした）」と「画面が
 * 白くなった」の遅いほうで明けるので、呼ぶ側はそのあとに答えを映せば、板が閉じる・物語が進むのは白い光の下になる。
 * 断られた・届かなかったときは `answer(false)` ですぐ消す（行っていないのに、行ったことにしない）。
 * 答えより先に飛ばしたときは場面だけを消し、いつもの「送っています」に任せる。
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { liteLevel } from "../../guard";
import { emit } from "../act/bus";
import type { Rider } from "../arrive/hero";
import Depart4, { type Leave } from "./Depart4";
import { GO_MS, GUARD_MS, OUT_MS, STILL_MS, WHITE_MS } from "./scene";

/** 出ている場面を、答えに合わせて終える口 */
export type Trip4 = { answer: (ok: boolean) => Promise<void> };
/** 乗り場の画面が使う形 */
export type StartTrip4 = (to: Leave) => Trip4;

type Run = {
  /** 場面を見終えた（飛ばした） */
  seen: boolean;
  /** 口が答えた */
  told: boolean;
  /** 消え始めた */
  out: boolean;
  /** 白くなった（島に戻してよい） */
  white: boolean;
  wait: (() => void)[];
  timers: number[];
};

const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/**
 * @param self 本人のキャラクターの絵の id（あやとの姿なら null）
 * @return 描くものと、場面を始める口
 */
export function useDepart(self: string | null): { node: ReactNode; start: StartTrip4 } {
  const [show, setShow] = useState<{ to: Leave; out: boolean; still: boolean } | null>(null);
  const run = useRef<Run | null>(null);
  const born = useRef(0);
  const back = useRef<Element | null>(null);
  const [who, setWho] = useState<Rider | null>(null);

  /* 絵の中で描かれている範囲（窓から顔を出す位置をそろえる。歩く画面の束を太らせないよう、あとから読む） */
  useEffect(() => {
    let gone = false;
    setWho(null);
    if (!self) return;
    import("@/content/characterBox").then(
      (m) => !gone && setWho({ id: self, box: m.charBox(self) }),
      () => {},
    );
    return () => {
      gone = true;
    };
  }, [self]);

  const free = (r: Run) => {
    r.white = true;
    r.wait.splice(0).forEach((f) => f());
  };
  const end = useCallback((r: Run) => {
    if (r.out) return;
    r.out = true;
    setShow((s) => s && { ...s, out: true });
    r.timers.push(
      window.setTimeout(() => free(r), WHITE_MS),
      window.setTimeout(() => {
        if (run.current !== r) return;
        run.current = null;
        setShow(null);
        const el = back.current;
        if (el instanceof HTMLElement && el.isConnected && document.activeElement === document.body) el.focus({ preventScroll: true });
      }, OUT_MS),
    );
  }, []);

  const start = useCallback<StartTrip4>(
    (to) => {
      const old = run.current;
      if (old) {
        old.timers.forEach((t) => window.clearTimeout(t));
        free(old);
      }
      const r: Run = { seen: false, told: false, out: false, white: false, wait: [], timers: [] };
      run.current = r;
      born.current = performance.now();
      back.current = document.activeElement;
      const still = liteLevel() >= 1 || reduced();
      setShow({ to, out: false, still });
      if (to.ride !== "walk") emit({ id: "busOut" });
      r.timers.push(
        window.setTimeout(
          () => {
            r.seen = true;
            if (r.told) end(r);
          },
          still ? STILL_MS : GO_MS,
        ),
      );
      return {
        answer: (ok) => {
          r.told = true;
          if (!ok || r.seen) end(r);
          return r.white ? Promise.resolve() : new Promise<void>((done) => void r.wait.push(done));
        },
      };
    },
    [end],
  );

  /* 押して飛ばす（答えがまだでも、場面は消す） */
  const skip = useCallback(() => {
    const r = run.current;
    if (!r || performance.now() - born.current < GUARD_MS) return;
    r.seen = true;
    end(r);
  }, [end]);

  useEffect(
    () => () => {
      const r = run.current;
      run.current = null;
      if (!r) return;
      r.timers.forEach((t) => window.clearTimeout(t));
      free(r);
    },
    [],
  );

  const node = useMemo(() => (show ? <Depart4 to={show.to} who={who} out={show.out} still={show.still} onSkip={skip} /> : null), [show, who, skip]);
  return { node, start };
}
