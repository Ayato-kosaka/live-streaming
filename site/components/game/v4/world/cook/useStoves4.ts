"use client";

/**
 * **島のコンロを回す時計と口。**（V-C03-1・V-C03-3・V-C03-8・V-C03-11・V-X08-1・V-X08-4・VU-104）
 *
 * コンロ1台に1品（`cook.start {stove, recipe}`）→ 合図ごとに `cook.show`・`cook.step` → できあがりを受け取る
 * （`cook.end`）。コンロは並行に回り、1台の合図を押しているあいだも、ほかのコンロは進む。時計は**島を歩いているあいだ、
 * ずっと動く**（前は台所の板を開いているあいだだけ動いた。決定の記録 0135）。
 *
 * - **判定と星はサーバーが決める。** ここはコンロごとに調理の時計を回し、サーバーが返した次の合図の時刻に合図を出し
 *   （`cook.show`）、押した調理の時計の時刻を送るだけ（`cook.step`）。時計はサーバーが返した値から始め、ほかのコンロの
 *   返事では合わせ直さない（合わせ直すと、待っているコンロの合図が遅れる）
 * - **間に合わない合図を出さない**（V-C03-11）。合図の `EVE_MS` 手前に来たとき、その台へ猶予のあいだに歩いて着けなければ
 *   （`may`）、そこで止まって待つ。着ける所まで戻ったら、続きの `EVE_MS` を進めてから合図を出す
 * - 島を離れた瞬間（会話・帳面・ページが裏）に、全部のコンロの時計を止める。戻ったら作りかけのコンロを「続きから」でサーバーに
 *   開き直してもらい、**その答えが来るまで、時計も合図も動かさない**（止めずに戻すと、離れていた秒数が丸ごと進み、出ていない
 *   合図まで出て、逃したことになって鍋が焦げる。V-C03-11）
 * - **押した瞬間に、押せたと見せる。** 答えは待たない。断られたら戻す
 * - **押した1回は捨てない**（V-X08-4）。届かなかった・島の手入れ中・ログインが切れていた（`LATER`）「押した」は、押した時刻のまま控え、つながりしだい送り直す。
 *   サーバーは、遅れて届いても、押した時刻が合図の出ているあいだなら押せたと判定する。そのあいだ鍋は止まって待つ。
 *   ページを開き直しても残し（`LATE`）、次に開いたときに、続きから開き直すより先に送る
 * - 口は1本ずつ順に叩く（合図を出したと届く前に、押したが届かないように）
 * - 毎フレーム変わる物（時計の埋まり・猶予の残り）は、React を通さず `peek` で読ませる
 */

import { useCallback, useEffect, useRef, useState } from "react";
import type { Body4, Res4, View4, Why4 } from "../../api4";
import type { Op4 } from "../../why4";
import { emit } from "../../act/bus";
import { chime4, soon4, unlockChime4 } from "./chime4";

export type Grade4 = "hit" | "miss";
/** 口の判定。`wait` は、合図がもう引っ込んでいて数えなかった（同じ合図が、手前からもう一度出る。逃した扱いにしない） */
type Judge4 = Grade4 | "wait";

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
  /** 前の決まりで火にかけた1品か（合図が押すまで消えず、離れてもこげない。新しい品には付かない。決定の記録 0135） */
  calm?: boolean;
};

/** 口が返すクッキングの欄（`parts/cook.ts` の `CookView4`。台所が読むところだけ） */
export type Cook4 = {
  stoves: number;
  /** `got` は教わった順（0 が最初。選び口の並びと最初の選びに使う） */
  recipes: { id: string; level: number; uses: Record<string, number>; can: number; got?: number }[];
  /** レシピ屋に並ぶレシピ（`uses` は1品の材料・`away` はそのうち、行き先をまだ持っていない街でしか採れないもの → 街の名前。古い口は返さない） */
  shelf: { id: string; level: number; price: number; uses?: Record<string, number>; away?: Record<string, string> }[];
  row: { stove: number; play: CookPlay4 | null }[];
};

/** 受け取った結果（`parts/cook.ts` の `Cooked4`） */
export type Cooked4 = { stove: number; dish: string; failed: boolean; star: number | null; xp: number; first: boolean; treat?: { n: number; items: Record<string, number> }; /** 焦げた品の材料を渡し直したぶん（覚えているあいだだけ。V-C03-14） */ back?: Record<string, number> };

export const cookOf4 = (v: View4) => (v as View4 & { cook?: Cook4 }).cook;

/** コンロ1台の、いまの段 */
export type StoveFace4 =
  | { no: number; kind: "empty" }
  /** `live` は合図が出ている。`calls` は、まだ押す合図が残っているか。`wait` は、つながりが切れて送り直しを待っている */
  | { no: number; kind: "cook"; dish: string; live: boolean; calls: boolean; wait: boolean }
  | { no: number; kind: "ready"; dish: string }
  | { no: number; kind: "burnt"; dish: string };

/** 毎フレーム読む、コンロ1台の様子 */
export type StovePeek4 = {
  /** 次に起きること（合図・できあがり）までの埋まり（0〜1） */
  pie: number;
  /** 合図の猶予の残り（1〜0。出ていなければ -1） */
  left: number;
  /** とろ火で待っている（着けない遠さに居る） */
  held: boolean;
  /** 1品のうち、どこまで火が通ったか（0〜1。鍋の中の色と形に使う） */
  cooked: number;
};

/** 焦げの段（緑 1・黄 2・赤 3。猶予を3つに等しく割る。出ていなければ 0） */
export const heat4 = (left: number): 0 | 1 | 2 | 3 => (left < 0 ? 0 : left > 2 / 3 ? 1 : left > 1 / 3 ? 2 : 3);

/** 合図の手前で待つ所（ms）。着けない遠さに居るあいだ、ここで止まる。戻って近づいたら、この長さをおいて合図が出る */
export const EVE_MS = 600;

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
  /** とろ火で待っている（`may` が false） */
  held: boolean;
  /** 最後の合図を押したあと、時計の扇を埋め始めた時刻 */
  from?: number;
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
 * **選び口で選び替えた料理。** 選び口を閉じるまで覚え（火の合図で引っ込んだあと、続きを開くため）、閉じたら忘れて、次は `dishes4` の
 * 決めた料理で開く。前に選んだ料理のまま開くと、帯が「暗殺者のパスタを作る」と言うのにパンを選んで出て、そのまま「火にかける」を
 * 押した人が手順を進められない（毎晩の通しプレイ 2026-12-26。記録 #450）
 * @param open 選び口が開いているか（合図で引っ込んでいるあいだも true）
 * @return 選び替えた料理（選び替えていなければ null）と、選び替える口
 */
export function useSel4(open: boolean): [string | null, (id: string | null) => void] {
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => {
    if (!open) setSel(null);
  }, [open]);
  return [sel, setSel];
}

/**
 * コンロを回す。
 * @param c 口のクッキングの欄（開いたときの形。あとは自分の時計で進める）
 * @param act 口を直に呼ぶ（答えは島の画面に映る）
 * @param refuse 断られたとき（理由と、送った操作。1行にして知らせる）
 * @param onStep 合図が押せた・逃した・取り消した（押した瞬間に `hit` を呼び、断られたら `undo`）
 * @param o `away` 島を離れている（時計を止める）・`may` その台へ `sec` 秒のうちに歩いて着けるか
 * @return いまの段と、毎フレーム読む口・押す・始める・受け取る口
 */
export function useStoves4(
  c: Cook4,
  act: (body: Body4) => Promise<Res4>,
  refuse: (why: Why4, op: Op4) => void,
  onStep: (no: number, g: Grade4 | "undo") => void,
  o: { away: boolean; may: (no: number, sec: number) => boolean },
): {
  faces: StoveFace4[];
  peek: (no: number) => StovePeek4;
  start: (no: number, recipe: string) => Promise<boolean>;
  tap: (no: number) => boolean;
  collect: (no: number) => Promise<Cooked4 | null>;
} {
  const [, setTick] = useState(0);
  const redraw = () => setTick((x) => x + 1);
  const plays = useRef<Record<number, CookPlay4>>({});
  const local = useRef<Record<number, Local>>({});
  /** 合図の前ぶれの音の予約（コンロの番号 → 取り消す関数） */
  const soon = useRef<Record<number, () => void>>({});
  const hush = (no: number) => {
    soon.current[no]?.();
    delete soon.current[no];
  };
  const away = useRef(false);
  const refuseRef = useRef(refuse);
  refuseRef.current = refuse;
  const stepRef = useRef(onStep);
  stepRef.current = onStep;
  const mayRef = useRef(o.may);
  mayRef.current = o.may;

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
      local.current[no] = { base: p.clock, t0: performance.now(), shown: -1, pending: false, ready: !p.next && p.done, late: null, lost: false, held: false };
      if (away.current) freeze(no);
      else if (p.next && !p.failed) soon.current[no] = soon4(no, p.next.at - p.clock);
    }
    redraw();
  };

  /* 続きから（`cook.start {stove}`。出ていた合図は、手前まで戻ってもう一度出る） */
  const resume = useCallback(
    async (no: number) => {
      freeze(no);
      sending.current.add(no);
      const r = await call({ type: "cook.start", stove: no }).finally(() => sending.current.delete(no));
      if (!r.ok) {
        if (r.why === "no-play") return adopt(no, null);
        /* 届かなかった・断られた。止めたまま、間を置いて開き直す（同じ断りを何度も知らせない） */
        if (r.why !== "down" && !local.current[no]?.lost) refuseRef.current(r.why, "cook.start");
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
          if (r.why !== "down" && !local.current[no]?.lost) refuseRef.current(r.why, "cook.step");
          return hold(no, { i, t });
        }
        keepLate(no, null);
        if (t !== null) stepRef.current(no, "undo");
        refuseRef.current(r.why, "cook.step");
        await resume(no);
        return;
      }
      keepLate(no, null);
      const got = (r.got as { cook?: { step: { judge: Judge4 }; already: boolean; play: CookPlay4 } } | undefined)?.cook;
      if (!got) return void (await resume(no));
      adopt(no, got.play);
      /* 押せたは、押した瞬間に知らせてある（`tap`）。ここで知らせるのは、逃したと、押したのに逃した扱いだけ */
      if (got.step.judge === "wait" && t !== null) stepRef.current(no, "undo");
      if (got.step.judge === "miss") {
        if (t !== null) stepRef.current(no, "undo");
        /* 焦げたのを見届けていた（猶予が過ぎて、こちらから送った）なら、口が先に数え終えていても知らせる */
        if (!got.already || t === null) stepRef.current(no, "miss");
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
          if (r.why !== "down" && l && !l.lost) refuseRef.current(r.why, "cook.show");
          if (l && !(l.late && l.late !== "resume")) hold(no, "resume");
          return;
        }
        /* 早すぎた・もう引っ込んでいた。人は何も押していないので、断りは出さずに開き直す */
        await resume(no);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `hold` は控え（ref）と描き直しだけを触る。`resume` と同じ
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

  /** いま離れているか（会話・帳面・場面）。ページが裏に回ったのと同じに扱う */
  const turn = useRef<() => void>(() => {});
  const outRef = useRef(o.away);
  outRef.current = o.away;
  useEffect(() => turn.current(), [o.away]);

  /* 毎フレーム。離れたら止め、戻ったら開き直す */
  useEffect(() => {
    let id = 0;
    let hid = document.visibilityState === "hidden";
    let live = !hid && !outRef.current;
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
          if (l.shown !== nx.i && t >= nx.at - EVE_MS && !mayRef.current(no, p.grace / 1000)) {
            /* いま合図を出しても、着くまでに焦げる。手前で止めて、とろ火で待つ（V-C03-11） */
            l.base = Math.min(t, nx.at - EVE_MS);
            l.t0 = performance.now();
            if (!l.held) {
              hush(no);
              l.held = true;
              redraw();
            }
          } else {
            if (l.held) {
              l.held = false;
              redraw();
            }
            if (l.shown !== nx.i && t >= nx.at) {
              l.shown = nx.i;
              redraw();
              chime4(no);
              void show(no, nx.i);
            } else if (l.shown === nx.i && !p.calm && t > nx.at + p.grace) {
              void step(no, nx.i, null);
            }
          }
        }
        if (!p.failed && !nx && !l.ready && t >= p.durMs) {
          l.ready = true;
          redraw();
        }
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
      if (live || hid || outRef.current) return;
      live = true;
      away.current = false;
      again(true);
      id = requestAnimationFrame(frame);
    };
    const vis = () => ((hid = document.visibilityState === "hidden") ? leave() : back());
    const gone = () => {
      hid = true;
      leave();
    };
    turn.current = () => (outRef.current ? leave() : back());
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", gone);
    window.addEventListener("pageshow", vis);
    const online = () => live && again(false);
    window.addEventListener("online", online);
    const tick = window.setInterval(online, LATE_MS);
    if (live) id = requestAnimationFrame(frame);
    return () => {
      leave();
      turn.current = () => {};
      window.clearInterval(tick);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", gone);
      window.removeEventListener("pageshow", vis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, step, again]);

  const start = async (no: number, recipe: string): Promise<boolean> => {
    unlockChime4();
    const r = await call({ type: "cook.start", stove: no, recipe });
    if (!r.ok) {
      refuseRef.current(r.why, "cook.start");
      return false;
    }
    const p = (r.got as { cook?: { play: CookPlay4 } } | undefined)?.cook?.play;
    if (!p) return false;
    adopt(no, p);
    return true;
  };

  /** 合図を押す。出ていて押せたら true（答えは待たない） */
  const tap = (no: number): boolean => {
    const p = plays.current[no];
    const l = local.current[no];
    if (!p?.next || !l || l.pending || l.shown !== p.next.i) return false;
    unlockChime4();
    emit({ id: "cookHit", slot: no });
    stepRef.current(no, "hit");
    void step(no, p.next.i, Math.max(p.next.at, Math.round(clockOf(no))));
    return true;
  };

  /** できあがり・こげたを受け取る（`cook.end`。星はここでサーバーが引く） */
  const collect = async (no: number): Promise<Cooked4 | null> => {
    const r = await call({ type: "cook.end", stove: no });
    if (!r.ok) {
      refuseRef.current(r.why, "cook.end");
      await resume(no);
      return null;
    }
    adopt(no, null);
    return (r.got as { cooked?: Cooked4 } | undefined)?.cooked ?? null;
  };

  const peek = useCallback((no: number): StovePeek4 => {
    const p = plays.current[no];
    const l = local.current[no];
    if (!p || !l) return { pie: 0, left: -1, held: false, cooked: 0 };
    const t = clockOf(no);
    const nx = p.next;
    const cooked = p.durMs > 0 ? Math.max(0, Math.min(1, t / p.durMs)) : 1;
    if (nx && l.shown === nx.i && !l.pending) return { pie: 1, left: p.calm ? 1 : Math.max(0, 1 - (t - nx.at) / p.grace), held: false, cooked };
    /* 時計の扇は、次に起きることまでを1回で埋める（合図まで → できあがりまで） */
    const from = p.steps.length ? (l.from ??= t) : 0;
    const to = nx ? nx.at : p.durMs;
    return { pie: to > from ? Math.max(0, Math.min(1, (t - from) / (to - from))) : 1, left: -1, held: l.held || l.lost, cooked };
  }, []);

  const count = Math.max(c.stoves, ...Object.keys(plays.current).map(Number));
  const faces: StoveFace4[] = [];
  for (let no = 1; no <= count; no++) {
    const p = plays.current[no];
    const l = local.current[no];
    if (!p) faces.push({ no, kind: "empty" });
    else if (p.failed) faces.push({ no, kind: "burnt", dish: p.recipe });
    else if (!p.next && (p.done || l?.ready)) faces.push({ no, kind: "ready", dish: p.recipe });
    else faces.push({ no, kind: "cook", dish: p.recipe, live: !!p.next && !!l && !l.pending && l.shown === p.next.i, calls: !!p.next, wait: !!l?.lost });
  }
  return { faces, peek, start, tap, collect };
}
