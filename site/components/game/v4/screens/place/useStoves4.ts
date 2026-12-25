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
 * - 画面を離れた瞬間に、全部のコンロの時計を止める。戻ったら作りかけのコンロを「続きから」でサーバーに開き直してもらい、
 *   **その答えが来るまで、時計も合図も動かさない**（止めずに戻すと、離れていた秒数が丸ごと進み、出ていない合図まで
 *   出て、逃したことになって鍋が焦げる。V-C03-11）
 * - **押した1回は捨てない**（V-X08-4）。届かなかった・島の手入れ中・ログインが切れていた（`LATER`）「押した」は、押した時刻のまま控え、つながりしだい送り直す。
 *   サーバーは、遅れて届いても、押した時刻が合図の出ているあいだなら押せたと判定する。そのあいだ鍋は止まって待つ。台所を
 *   閉じても・ページを開き直しても残し（`LATE`）、次に開いたときに、続きから開き直すより先に送る
 * - 口は1本ずつ順に叩く（合図を出したと届く前に、押したが届かないように）
 * - 絵は毎フレーム React の外で書く（`paint`。`docs/island-design.md` 3章）
 * - 合図が出たら、短い音を1回鳴らす（`chime4.ts`。火にかけたとき＝人が押したときに鳴らす口を開く。#384 ⑪）
 */

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Body4, Res4, View4 } from "../../api4";
import { emit } from "../../act/bus";
import { chime4, soon4, unlockChime4 } from "./chime4";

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
  /** 覚えているあいだの1品か（導入クエストの「料理を10回」まで。合図が押すまで消えず、離れてもこげない。K-84） */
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
export type Cooked4 = { stove: number; dish: string; failed: boolean; star: number | null; xp: number; first: boolean; treat?: { n: number; items: Record<string, number> } };

export const cookOf4 = (v: View4) => (v as View4 & { cook?: Cook4 }).cook;

/** コンロ1台の、いま描く形 */
export type StoveFace4 =
  | { no: number; kind: "locked" }
  | { no: number; kind: "empty"; last: { dish: string; star: number | null } | null }
  /**
   * `calls` は、まだ押す合図が残っているか（残っているあいだに離れると、鍋は合図の手前で待つ。K-80）。`wait` は、つながりが
   * 切れて送り直しを待っている
   */
  | { no: number; kind: "cook"; dish: string; live: boolean; calls: boolean; wait: boolean; pop: { g: Grade4; n: number } | null }
  | { no: number; kind: "ready"; dish: string }
  | { no: number; kind: "burnt"; dish: string };

/** コンロの番号の上限（K-70 の最後の段。布をかけたコンロを1台だけ並べる） */
export const STOVES_MAX4 = 6;

/** コンロ1台の、画面の側の時計 */
type Local = {
  base: number;
  t0: number;
  shown: number;
  /** 時計を止めて、サーバーの答えを待っている（押した・逃したの返事・離れているあいだ・開き直し） */
  pending: boolean;
  ready: boolean;
  /** 届かなかったので、つながりしだい送り直すもの（押した1回か、開き直し） */
  late: { i: number; t: number | null } | "resume" | null;
  /** いま、つながりが切れて待っている（画面の字に使う） */
  lost: boolean;
};

/**
 * **待てば通る断り**（届かなかった・島の手入れ中・混んでいる・ログインが切れた）。押した1回も鍋も、その人のせいではないので、
 * 控えたまま止めて送り直す。前は届かなかったときだけ控え、ほかは控えを捨てて開き直していて、時間どおりに押した鍋がこげた
 */
const LATER: ReadonlySet<string> = new Set(["down", "maintenance", "closed", "quota", "signin"]);

/** つながりが切れているあいだ、送り直すまでの間（ms） */
const LATE_MS = 3000;

/** 届いたと分かるまで控えておく「押した」1回（コンロの番号 → その1品の id・合図・押した時刻） */
type Late = { id: string; i: number; t: number };
const LATE_KEY = "game4:stove-late";
/** 画面を閉じても残る控え。ページを開き直しても残るように、使えるなら sessionStorage にも写す */
let LATE: Record<number, Late> | null = null;
const lateAll = (): Record<number, Late> => {
  if (LATE) return LATE;
  try {
    LATE = JSON.parse(window.sessionStorage.getItem(LATE_KEY) ?? "{}") as Record<number, Late>;
  } catch {
    LATE = {};
  }
  return (LATE ??= {});
};
const keepLate = (no: number, late: Late | null): void => {
  const all = lateAll();
  if (late) all[no] = late;
  else delete all[no];
  try {
    window.sessionStorage.setItem(LATE_KEY, JSON.stringify(all));
  } catch {
    /* 置けない端末では、このページのあいだだけ覚える */
  }
};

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
  /** 合図の前ぶれの音の予約（コンロの番号 → 取り消す関数） */
  const soon = useRef<Record<number, () => void>>({});
  const hush = (no: number) => {
    soon.current[no]?.();
    delete soon.current[no];
  };
  const away = useRef(false);
  const refuseRef = useRef(refuse);
  refuseRef.current = refuse;
  const cookedRef = useRef(onCooked);
  cookedRef.current = onCooked;

  /* 押した1回を送っている最中のコンロ（同じ1回を重ねて送らない） */
  const sending = useRef<Set<number>>(new Set());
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

  /* 時計をいまの所で止める（動かすのは、サーバーの答えを受けた `adopt` だけ） */
  const freeze = (no: number) => {
    const l = local.current[no];
    hush(no);
    if (!l) return;
    l.base = clockOf(no);
    l.pending = true;
  };

  /* 届かなかった。止めたまま控えて、送り直しを待つ */
  const hold = (no: number, late: Local["late"]) => {
    freeze(no);
    const l = local.current[no];
    if (l) {
      l.late = late;
      l.lost = true;
    }
    redraw();
  };

  const adopt = (no: number, p: CookPlay4 | null) => {
    hush(no);
    if (!p) {
      delete plays.current[no];
      delete local.current[no];
    } else {
      plays.current[no] = p;
      local.current[no] = { base: p.clock, t0: performance.now(), shown: -1, pending: false, ready: !p.next && p.done, late: null, lost: false };
      if (away.current) freeze(no);
      else if (p.next && !p.failed) soon.current[no] = soon4(no, p.next.at - p.clock);
    }
    redraw();
  };

  /* 続きから（`cook.start {stove}`。出ていた合図は引っ込み、手前から出し直しになる） */
  const resume = useCallback(
    async (no: number) => {
      freeze(no);
      sending.current.add(no);
      const r = await call({ type: "cook.start", stove: no }).finally(() => sending.current.delete(no));
      if (!r.ok) {
        if (r.why === "no-play") return adopt(no, null);
        /* 届かなかった・断られた。止めたまま、間を置いて開き直す（同じ断りを何度も知らせない） */
        if (r.why !== "down" && !local.current[no]?.lost) refuseRef.current(r.why);
        return hold(no, "resume");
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
      if (!l) return;
      freeze(no);
      /* 答えが来るまで控えておく。画面を離れて戻っても、開き直し（出ていた合図は引っ込む）より先に、これを送る */
      l.late = { i, t };
      if (t !== null) keepLate(no, { id: plays.current[no].id, i, t });
      redraw();
      sending.current.add(no);
      const send = () => call({ type: "cook.step", stove: no, i, t });
      let r = await send();
      /* 押したのに「その合図は出ていない」と返った＝合図を出したほうが届いていなかった。出してから、同じ1回を送る */
      if (!r.ok && r.why === "bad-request" && t !== null && (await call({ type: "cook.show", stove: no, i })).ok) r = await send();
      sending.current.delete(no);
      if (!r.ok) {
        if (LATER.has(r.why)) {
          if (r.why !== "down" && !local.current[no]?.lost) refuseRef.current(r.why);
          return hold(no, { i, t });
        }
        keepLate(no, null);
        refuseRef.current(r.why);
        await resume(no);
        return;
      }
      keepLate(no, null);
      const got = (r.got as { cook?: { step: { judge: Grade4 }; already: boolean; play: CookPlay4 } } | undefined)?.cook;
      if (!got) return void (await resume(no));
      adopt(no, got.play);
      if (!got.already) {
        const n = ++popN.current;
        setPops((x) => ({ ...x, [no]: { g: got.step.judge, n } }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [call, resume],
  );

  /* 控えたものを送り直す（つながった・戻ってきた・間を置いた）。送っている最中のコンロは待つ */
  const again = useCallback(
    (all: boolean) => {
      for (const key of Object.keys(plays.current)) {
        const no = Number(key);
        const late = local.current[no]?.late;
        if (sending.current.has(no)) continue;
        if (late && late !== "resume") void step(no, late.i, late.t);
        else if (late || all) void resume(no);
      }
    },
    [resume, step],
  );

  const show = useCallback(
    async (no: number, i: number) => {
      const r = await call({ type: "cook.show", stove: no, i });
      if (!r.ok) {
        /* 出したと届いていない合図は、サーバーでは出ていない。開き直せば、同じ合図が手前から出る。押したあとなら、押した控えが先 */
        const l = local.current[no];
        if (LATER.has(r.why)) {
          if (r.why !== "down" && l && !l.lost) refuseRef.current(r.why);
          if (l && !(l.late && l.late !== "resume")) hold(no, "resume");
          return;
        }
        /* 早すぎた・もう引っ込んでいた。人は何も押していないので、断りは出さずに開き直す */
        await resume(no);
      }
    },
    [call, resume],
  );

  /* 開いたとき: 作りかけのコンロを、いったん口の形で並べてから、続きから開き直す。前に押したまま届いていない1回があれば、
     それを先に送る（開き直しが先だと、合図が引っ込んで、押したのにもう1度押すことになる） */
  useEffect(() => {
    for (const x of c.row) if (x.play) adopt(x.stove, x.play);
    for (const x of c.row) {
      if (!x.play) continue;
      const late = lateAll()[x.stove];
      if (late?.id === x.play.id) void step(x.stove, late.i, late.t);
      else {
        if (late) keepLate(x.stove, null);
        void resume(x.stove);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 毎フレーム。見えなくなったら止め、戻ったら開き直す */
  useEffect(() => {
    let id = 0;
    let live = document.visibilityState !== "hidden";
    away.current = !live;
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
            chime4(no);
            void show(no, nx.i);
          } else if (l.shown === nx.i && t > nx.at + p.grace) {
            void step(no, nx.i, null);
          }
        }
        if (!p.failed && !nx && !l.ready && t >= p.durMs) {
          l.ready = true;
          redraw();
        }
        /* 覚えているあいだの合図は消えないので、残りの輪を減らさない（急かさない） */
        const g = nx && l.shown === nx.i && !l.pending ? (p.calm ? 1 : 1 - (t - nx.at) / p.grace) : -1;
        paintStove4(rootRef.current, no, t / p.durMs, g);
      }
      id = requestAnimationFrame(frame);
    };
    const leave = () => {
      if (!live) return;
      live = false;
      away.current = true;
      cancelAnimationFrame(id);
      for (const key of Object.keys(plays.current)) freeze(Number(key));
    };
    const back = () => {
      if (live || document.visibilityState === "hidden") return;
      live = true;
      away.current = false;
      again(true);
      id = requestAnimationFrame(frame);
    };
    const vis = () => (document.visibilityState === "hidden" ? leave() : back());
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", back);
    const online = () => live && again(false);
    window.addEventListener("online", online);
    const tick = window.setInterval(online, LATE_MS);
    if (live) id = requestAnimationFrame(frame);
    return () => {
      leave();
      window.clearInterval(tick);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", back);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, step, again]);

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
      emit({ id: "cookStart", slot: no });
      return true;
    } finally {
      setBusy(false);
    }
  };

  const tap = (no: number) => {
    const p = plays.current[no];
    const l = local.current[no];
    if (!p?.next || !l || l.pending || l.shown !== p.next.i) return;
    unlockChime4();
    emit({ id: "cookHit", slot: no });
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
      if (!got.failed) emit({ id: "cookDone", slot: no });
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
      faces.push({ no, kind: "cook", dish: p.recipe, live, calls: !!p.next, wait: !!l?.lost, pop: pops[no] ?? null });
    }
  }
  if (count < STOVES_MAX4) faces.push({ no: count + 1, kind: "locked" });
  return { faces, rootRef, busy, start, tap, collect };
}
