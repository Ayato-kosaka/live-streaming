/**
 * **重い仕事を小さく割って、割れ目で入力と描画に主導権を返す。**
 *
 * 歩く画面（描き手 `scene.ts`）を作る仕事は、1回で動かすと CPU を 4 倍に絞った端末で 5〜6 秒、
 * メインスレッドを止める。そのあいだ「島を歩く」を押しても、押した見た目すら出ない（#944）。
 * 仕事の量は変えずに、`SLICE_MS` ごとに割れ目を作る。割れ目で `scheduler.yield()`（無ければメッセージ）で
 * 手放すので、押した入力と描画は、次の割れ目までの 1 コマぶんだけ待てば先に動く。
 *
 * - 割れ目は `tick()`。**前の割れ目から `SLICE_MS` 経っていないときは何もしない**（呼ぶだけなら `performance.now()` 1回）
 * - `tick` を呼べるのは `async` の中だけ。生成器（`ground.ts`）は `yield` で割れ目の場所を返し、呼ぶ側が `tick` する
 * - 時間の上限（`SLICE_MS`）を越えて割れ目が来なかった所は `window.__sliceOver` に残す（`tools/sprites/tapwait.mjs` が読む。
 *   「どの割れ目の間が長いか」を測って、次に割る所を決めるため。上限 100 件。100ms を越えた所だけ）
 */

/** 1コマの長さ（ミリ秒）。入力が押されてから最初に応えるまでの待ちの上限に近い */
export const SLICE_MS = 8;

/** 最後に手放した時刻 */
let last = 0;
/** 最後に `tick` が呼ばれた時刻と場所（呼び出しの間が長い所＝次に割る所を残すため） */
let calledAt = 0;
let calledId = 0;

/** 主導権を返す。`scheduler.yield()` が在れば入力を優先して戻り、無ければメッセージで1回譲る */
export function yieldMain(): Promise<void> {
  const s = (globalThis as unknown as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  if (s?.yield) return s.yield();
  return new Promise((ok) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = () => {
      ch.port1.close();
      ok();
    };
    ch.port2.postMessage(0);
  });
}

/** 割れ目。前から `SLICE_MS` 経っていたら主導権を返す。`id` は場所の印（見つけやすいように行番号） */
export async function tick(id = 0): Promise<void> {
  const now = performance.now();
  if (calledAt > 0 && now - calledAt > 100) {
    const w = window as unknown as { __sliceOver?: [number, number, number][] };
    const a = (w.__sliceOver ??= []);
    if (a.length < 100) a.push([calledId, id, Math.round(now - calledAt)]);
  }
  calledAt = now;
  calledId = id;
  if (now - last < SLICE_MS) return;
  await yieldMain();
  last = performance.now();
  calledAt = last;
}

/** 仕事の頭で時計を合わせる（頭の仕事がそのまま「前の割れ目から長い」に数えられないように） */
export function sliceStart(): void {
  last = calledAt = performance.now();
  calledId = 0;
}
