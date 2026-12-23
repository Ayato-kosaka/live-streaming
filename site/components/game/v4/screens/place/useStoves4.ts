"use client";

/**
 * **宿の台所のコンロを回す口。**（V-C03-1・V-C03-3・V-C03-8・V-C03-11・V-X08-1・V-X08-4）
 *
 * 決まりは確かめ台（`CookBench.tsx`）と同じで、それを遊ぶ人の画面のために部品から切り離したもの:
 * コンロ1台に1品（`cook.start {stove, recipe}`）→ 合図ごとに `cook.show`・`cook.step` → できあがりを受け取る
 * （`cook.end`）。コンロは並行に回り、1台の合図を押しているあいだも、ほかのコンロは進む。
 *
 * - **判定と星はサーバーが決める。** ここはコンロごとに調理の時計を回し、サーバーが返した次の合図の時刻に合図を出し
 *   （`cook.show`）、押した調理の時計の時刻を送るだけ（`cook.step`）。時計はサーバーが返した値から始め、ほかのコンロの
 *   返事では合わせ直さない（合わせ直すと、待っているコンロの合図が遅れる）
 * - 画面を離れたら時計を止め、戻ったら作りかけのコンロを「続きから」でサーバーに開き直してもらう
 * - 口は1本ずつ順に叩く（合図を出したと届く前に、押したが届かないように）
 * - 絵は毎フレーム React の外で書く（`paint`。`docs/island-design.md` 3章）
 * - 合図が出たら、短い音を1回鳴らす（`chime4.ts`。火にかけたとき＝人が押したときに鳴らす口を開く。#384 ⑪）
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Body4, Res4, View4 } from "../../api4";
import { chime4, unlockChime4 } from "./chime4";

export type Grade4 = "hit" | "miss";

/** 口が返すコンロ1台の1品（`functions/src/game/v4/parts/cook.ts` の `CookPlay4`。種・控え・先の合図の時刻は来ない） */
export type CookPlay4 = {
  stove: number;
  id: string;
  startedAt: number;
  recipe: string;
  n: number;
  durMs: number;
  lv: number;
  cap: number;
  grace: number;
  steps: { i: number; judge: Grade4 }[];
  next: { i: number; at: number } | null;
  shown: boolean;
  clock: number;
  failed: boolean;
  done: boolean;
  /** はじめての1品か（合図が押すまで消えず、離れてもこげない。K-84） */
  calm?: boolean;
};

/** 口が返すクッキングの欄（`parts/cook.ts` の `CookView4`。台所が読むところだけ） */
export type Cook4 = {
  stoves: number;
  /** `got` は教わった順（0 が最初。台所の板の並びと最初の選びに使う） */
  recipes: { id: string; level: number; uses: Record<string, number>; can: number; got?: number }[];
  /** レシピ屋に並ぶレシピ（`uses` は1品の材料・`away` はそのうち、行き先をまだ持っていない街でしか採れないもの → 街の名前。古い口は返さない） */
  shelf: { id: string; level: number; price: number; uses?: Record<string, number>; away?: Record<string, string> }[];
  row: { stove: number; play: CookPlay4 | null }[];
};

/** 受け取った結果（`parts/cook.ts` の `Cooked4`） */
export type Cooked4 = { stove: number; dish: string; failed: boolean; star: number | null; xp: number; first: boolean };

export const cookOf4 = (v: View4) => (v as View4 & { cook?: Cook4 }).cook;

/** コンロ1台の、いま描く形 */
export type StoveFace4 =
  | { no: number; kind: "locked" }
  | { no: number; kind: "empty"; last: { dish: string; star: number | null } | null }
  /** `calls` は、まだ押す合図が残っているか（残っているあいだに離れると、鍋は合図の手前で待つ。K-80） */
  | { no: number; kind: "cook"; dish: string; live: boolean; calls: boolean; pop: { g: Grade4; n: number } | null }
  | { no: number; kind: "ready"; dish: string }
  | { no: number; kind: "burnt"; dish: string };

/** コンロの番号の上限（K-70 の最後の段。布をかけたコンロを1台だけ並べる） */
export const STOVES_MAX4 = 6;

/** コンロ1台の、画面の側の時計 */
type Local = { base: number; t0: number; shown: number; pending: boolean; ready: boolean };

/**
 * 毎フレームの絵（調理の進み p は 0〜1、合図の残り g は 0〜1。合図が出ていなければ負）。
 * @param root コンロの並び
 * @param no コンロの番号
 * @param p 調理の進み
 * @param g 合図が出ているあいだの残り
 */
export function paintStove4(root: HTMLElement | null, no: number, p: number, g: number): void {
  const el = root?.querySelector<HTMLElement>(`[data-stove="${no}"]`);
  if (!el) return;
  const bar = el.querySelector<HTMLElement>(".kc4-bar i");
  if (bar) bar.style.transform = `scaleX(${Math.max(0, Math.min(1, p)).toFixed(4)})`;
  const ring = el.querySelector<SVGCircleElement>(".kc4-ring");
  if (ring) ring.style.strokeDashoffset = String(g < 0 ? 100 : (1 - Math.max(0, Math.min(1, g))) * 100);
}

/**
 * コンロを回す。
 * @param c 口のクッキングの欄（開いたときの形。あとは自分の時計で進める）
 * @param act 口を直に呼ぶ（答えは島の画面に映る）
 * @param refuse 断られたとき（理由を1行にして知らせる）
 * @param onCooked できあがり・こげたを受け取ったとき
 * @return 描く形と、押す・始める・受け取る口
 */
export function useStoves4(
  c: Cook4,
  act: (body: Body4) => Promise<Res4>,
  refuse: (why: string) => void,
  onCooked: (got: Cooked4) => void,
): {
  faces: StoveFace4[];
  rootRef: RefObject<HTMLUListElement | null>;
  busy: boolean;
  start: (no: number, recipe: string) => Promise<boolean>;
  tap: (no: number) => void;
  collect: (no: number) => Promise<void>;
} {
  const [busy, setBusy] = useState(false);
  const [served, setServed] = useState<Record<number, { dish: string; star: number | null }>>({});
  const [pops, setPops] = useState<Record<number, { g: Grade4; n: number }>>({});
  const [, setTick] = useState(0);
  const redraw = () => setTick((x) => x + 1);
  const plays = useRef<Record<number, CookPlay4>>({});
  const local = useRef<Record<number, Local>>({});
  const rootRef = useRef<HTMLUListElement>(null);
  const popN = useRef(0);
  const refuseRef = useRef(refuse);
  refuseRef.current = refuse;
  const cookedRef = useRef(onCooked);
  cookedRef.current = onCooked;

  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const call = useCallback(
    (body: Body4): Promise<Res4> => {
      const p = queue.current.then(() => act(body));
      queue.current = p.catch(() => null);
      return p;
    },
    [act],
  );

  const clockOf = (no: number) => {
    const l = local.current[no];
    const p = plays.current[no];
    if (!l || !p) return 0;
    return Math.min(p.durMs, l.pending ? l.base : l.base + (performance.now() - l.t0));
  };

  const adopt = (no: number, p: CookPlay4 | null) => {
    if (!p) {
      delete plays.current[no];
      delete local.current[no];
    } else {
      plays.current[no] = p;
      local.current[no] = { base: p.clock, t0: performance.now(), shown: -1, pending: false, ready: !p.next && p.done };
    }
    redraw();
  };

  /* 続きから（`cook.start {stove}`。出ていた合図は逃した扱い） */
  const resume = useCallback(
    async (no: number) => {
      const r = await call({ type: "cook.start", stove: no });
      if (!r.ok) {
        if (r.why === "no-play") adopt(no, null);
        else refuseRef.current(r.why);
        return;
      }
      const p = (r.got as { cook?: { play: CookPlay4 } } | undefined)?.cook?.play;
      if (p) adopt(no, p);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [call],
  );

  /* 押した・逃した（t は押した調理の時計の時刻。null は押さずに猶予が過ぎた） */
  const step = useCallback(
    async (no: number, i: number, t: number | null) => {
      const l = local.current[no];
      if (!l || l.pending) return;
      l.base = clockOf(no);
      l.pending = true;
      redraw();
      const r = await call({ type: "cook.step", stove: no, i, t });
      if (!r.ok) {
        refuseRef.current(r.why);
        await resume(no);
        return;
      }
      const got = (r.got as { cook?: { step: { judge: Grade4 }; already: boolean; play: CookPlay4 } } | undefined)?.cook;
      if (!got) return;
      adopt(no, got.play);
      if (!got.already) {
        const n = ++popN.current;
        setPops((x) => ({ ...x, [no]: { g: got.step.judge, n } }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [call, resume],
  );

  const show = useCallback(
    async (no: number, i: number) => {
      const r = await call({ type: "cook.show", stove: no, i });
      if (!r.ok) {
        refuseRef.current(r.why);
        await resume(no);
      }
    },
    [call, resume],
  );

  /* 開いたとき: 作りかけのコンロを、いったん口の形で並べてから、続きから開き直す */
  useEffect(() => {
    for (const x of c.row) if (x.play) adopt(x.stove, x.play);
    for (const x of c.row) if (x.play) void resume(x.stove);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 毎フレーム。見えなくなったら止め、戻ったら開き直す */
  useEffect(() => {
    let id = 0;
    let live = document.visibilityState !== "hidden";
    const frame = () => {
      for (const key of Object.keys(plays.current)) {
        const no = Number(key);
        const p = plays.current[no];
        const l = local.current[no];
        if (!p || !l) continue;
        const t = clockOf(no);
        const nx = p.next;
        if (!p.failed && nx && !l.pending) {
          if (l.shown !== nx.i && t >= nx.at) {
            l.shown = nx.i;
            redraw();
            chime4();
            void show(no, nx.i);
          } else if (l.shown === nx.i && t > nx.at + p.grace) {
            void step(no, nx.i, null);
          }
        }
        if (!p.failed && !nx && !l.ready && t >= p.durMs) {
          l.ready = true;
          redraw();
        }
        /* はじめての1品の合図は消えないので、残りの輪を減らさない（急かさない） */
        const g = nx && l.shown === nx.i && !l.pending ? (p.calm ? 1 : 1 - (t - nx.at) / p.grace) : -1;
        paintStove4(rootRef.current, no, t / p.durMs, g);
      }
      id = requestAnimationFrame(frame);
    };
    const away = () => {
      if (!live) return;
      live = false;
      cancelAnimationFrame(id);
    };
    const back = () => {
      if (live || document.visibilityState === "hidden") return;
      live = true;
      for (const key of Object.keys(plays.current)) void resume(Number(key));
      id = requestAnimationFrame(frame);
    };
    const vis = () => (document.visibilityState === "hidden" ? away() : back());
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", away);
    window.addEventListener("pageshow", back);
    if (live) id = requestAnimationFrame(frame);
    return () => {
      away();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", away);
      window.removeEventListener("pageshow", back);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, step, resume]);

  /* 押した・逃したの一言は少しで消す */
  useEffect(() => {
    if (!Object.keys(pops).length) return;
    const id = window.setTimeout(() => setPops({}), 700);
    return () => window.clearTimeout(id);
  }, [pops]);

  const start = async (no: number, recipe: string): Promise<boolean> => {
    unlockChime4();
    setBusy(true);
    try {
      const r = await call({ type: "cook.start", stove: no, recipe });
      if (!r.ok) {
        refuseRef.current(r.why);
        return false;
      }
      const p = (r.got as { cook?: { play: CookPlay4 } } | undefined)?.cook?.play;
      if (!p) return false;
      setServed((x) => {
        const out = { ...x };
        delete out[no];
        return out;
      });
      adopt(no, p);
      return true;
    } finally {
      setBusy(false);
    }
  };

  const tap = (no: number) => {
    const p = plays.current[no];
    const l = local.current[no];
    if (!p?.next || !l || l.pending || l.shown !== p.next.i) return;
    void step(no, p.next.i, Math.max(p.next.at, Math.round(clockOf(no))));
  };

  /* できあがり・こげたを受け取る（`cook.end`。星はここでサーバーが引く） */
  const collect = async (no: number) => {
    setBusy(true);
    try {
      const r = await call({ type: "cook.end", stove: no });
      if (!r.ok) {
        refuseRef.current(r.why);
        await resume(no);
        return;
      }
      const got = (r.got as { cooked?: Cooked4 } | undefined)?.cooked ?? null;
      adopt(no, null);
      if (!got) return;
      setServed((x) => ({ ...x, [no]: { dish: got.dish, star: got.failed ? null : got.star } }));
      cookedRef.current(got);
    } finally {
      setBusy(false);
    }
  };

  const busyNos = Object.keys(plays.current).map(Number);
  const count = Math.max(c.stoves, ...busyNos);
  const faces: StoveFace4[] = [];
  for (let no = 1; no <= count; no++) {
    const p = plays.current[no];
    const l = local.current[no];
    if (!p) {
      faces.push({ no, kind: "empty", last: served[no] ?? null });
      continue;
    }
    if (p.failed) faces.push({ no, kind: "burnt", dish: p.recipe });
    else if (!p.next && (p.done || l?.ready)) faces.push({ no, kind: "ready", dish: p.recipe });
    else {
      const live = !!p.next && !!l && !l.pending && l.shown === p.next.i;
      faces.push({ no, kind: "cook", dish: p.recipe, live, calls: !!p.next, pop: pops[no] ?? null });
    }
  }
  if (count < STOVES_MAX4) faces.push({ no: count + 1, kind: "locked" });
  return { faces, rootRef, busy, start, tap, collect };
}
