/**
 * **読めなかった絵を、あとから読み直して差し込む**（描き手 `scene.ts` が使う）。
 *
 * 前は1回読めなかった絵を二度と読まず、歩き始めに数秒だけ電波が切れると、主人公・木・建物がページを読み直すまで消えたままだった
 * （2026-12-23）。読めなかった絵は `LATE_WAIT` の間で読み直し、電波が戻ったとき・画面に戻ったときはすぐ読む（`now`）。
 * 届いたら、その絵を待っていた続き（`when`・`hook` を掛けた約束の `.then`）をもう一度動かす。
 *
 * 絵そのものは知らない（何の型でもよい）ので、自己テストが描き手なしで動かす（`site/selftest/game_late_selftest.mjs`）
 */

/** 読み直すまでの間（ミリ秒。最後の間でくり返す） */
export const LATE_WAIT = [2_000, 5_000, 15_000, 30_000];

export type LateHost<T> = {
  /** もう要らない（描き手を片づけた） */
  gone: () => boolean;
  /** もう届いている絵 */
  had: (key: string) => T | undefined;
  /** 続きを動かす前に待つもの（描き手を作っている途中なら、作り終わり） */
  gate: () => Promise<void> | null;
  /** 画面に出ていない（読み直さない） */
  hidden: () => boolean;
};

type Row<T> = { again: () => void; n: number; timer: ReturnType<typeof setTimeout> | null; to: ((t: T) => void)[] };

export function makeLate<T>(host: LateHost<T>) {
  const rows = new Map<string, Row<T>>();
  const rowOf = (key: string): Row<T> => {
    let l = rows.get(key);
    if (!l) rows.set(key, (l = { again: () => {}, n: 0, timer: null, to: [] }));
    return l;
  };
  /** 絵が読めていなければ、届いたときに `f` を呼ぶ */
  const when = (key: string, f: (t: T) => void) => {
    if (!host.had(key) && !host.gone()) rowOf(key).to.push(f);
  };
  return {
    when,
    /** 読めなかった絵か（読み直す予定がある） */
    has: (key: string) => rows.has(key),
    /** 絵が読めなかった。次に読む時刻を決める */
    missed(key: string, again: () => void) {
      if (host.gone()) return;
      const l = rowOf(key);
      l.again = again;
      if (l.timer) clearTimeout(l.timer);
      l.timer = setTimeout(() => {
        l.timer = null;
        if (!host.gone()) again();
      }, LATE_WAIT[Math.min(l.n++, LATE_WAIT.length - 1)]);
    },
    /** 絵が届いた。待っていた続きを、頼まれた順に動かす */
    arrived(key: string, t: T) {
      const l = rows.get(key);
      if (!l) return;
      if (l.timer) clearTimeout(l.timer);
      rows.delete(key);
      void (host.gate() ?? Promise.resolve()).then(() => {
        if (!host.gone()) for (const f of l.to) f(t);
      });
    },
    /** 電波が戻った・画面に戻った: 読めていない絵を、待たずに読む */
    now() {
      if (host.gone() || host.hidden()) return;
      for (const l of [...rows.values()]) {
        if (!l.timer) continue;
        clearTimeout(l.timer);
        l.timer = null;
        l.n = 0;
        l.again();
      }
    },
    /**
     * 絵を待つ約束に、読めなかったときの続きを付ける。`.then(f)` の `f` は、いまの結果（読めなければ null）で1回、あとで届いたら
     * もう1回呼ばれる。続きはどれも「いまもその絵が要るか」を自分で見る
     */
    hook(key: string, p: Promise<T | null>): Promise<T | null> {
      type Ok = ((t: T | null) => unknown) | null;
      type Ng = ((e: unknown) => unknown) | null;
      const then = p.then.bind(p) as (ok?: Ok, ng?: Ng) => Promise<unknown>;
      p.then = ((ok?: Ok, ng?: Ng) =>
        then(
          ok &&
            ((t: T | null) => {
              if (t === null) when(key, (x) => void ok(x));
              return ok(t);
            }),
          ng,
        )) as typeof p.then;
      return p;
    },
    stop() {
      for (const l of rows.values()) if (l.timer) clearTimeout(l.timer);
      rows.clear();
    },
  };
}
