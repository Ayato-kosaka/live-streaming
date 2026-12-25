"use client";

/**
 * **続けて押した指が、押した場所に新しく出たボタンまで押さない守り。**（VU-99。島のどの画面にも、ここ1つで掛かる）
 *
 * 施設の入口（`.play-act`）と、入った先の決定ボタンは同じ所に出る。入口を2度押しすると、宿の台所では食材を使って火にかけ、
 * ペットの家では1つしかない料理をあげ、乗り場では選んでいない街へ発った。荷物の「持ち物に入れた」の2度目は配信の動画を始め、
 * 「行き方」の×の2度目は「見わたす」を押した（2026-12-23）。守りを画面ごとに足していたので、足していない画面で必ず起きた。
 *
 * - 押したときに、その辺り（`NEAR_PX`）に見えていた押せるものを控え、そのあと**新しく見えた物（別のボタンか、字の替わった同じ
 *   ボタン）と、見えた時刻**を控え続ける
 * - 次の押しが同じ辺りの新しい物で、見えてから `FRESH_MS` たっていなければ読まない。**読まなかった押しでは数え直さない。** 数え直すと、
 *   0.4 秒より短い間で押し続けるかぎり1度も読まれず、会話がいつまでも進まなかった（2026-12-23）。見えてから `FRESH_MS` で必ず読む
 * - **物・コイン・スタミナを使う決定（`data-spend4`）は、同じ所を続けて押しているあいだ読まない。** 0.4 秒で必ず読むと、入口を 0.3〜0.4 秒
 *   おきに3回押した指の3回目が決定になり、入っただけのつもりで料理をあげ、街へ発った（2026-12-23）。最後の押しから `SPEND_MS` あいて
 *   いれば読む。続けて押す人も止めないように、見えてから `SPEND_CAP_MS` で必ず読む
 * - 板の外の暗い幕（`SCRIM`）も押せる物に数える。数えていないと、「メニュー」を素早く2回押すと2度目が幕に当たって開いた板が閉じ、
 *   幕を2回押すと2度目が下の「メニュー」や物語の帯に当たった
 * - 時刻は**画面に出たあと**から数える。部品が置かれた時刻から数えると、混んだ端末では、画面に出たときには守りが切れていた
 * - 押した時刻は `event.timeStamp`（指が触れた時刻）。処理が遅れて届いた押しも、出る前に押したものなら読まない
 * - 同じボタンを続けて押す（数の −・＋）のは、替わっていないので、いつもどおり読む
 * - `data-quick4` を付けたボタンは、いつでも読む: 出た合図をすぐ押す遊び（鍋・シャッター）と、押すのが送りだけの物（会話の本文・
 *   前後送り）。その押しも控えるので、会話が終わって同じ所に出たボタンは、続けて押した指では押されない
 * - キーボードと読み上げ（`detail` が 0 の click）は止めない
 */

/** 替わってから、押しを読み始めるまで（ミリ秒） */
export const FRESH_MS = 400;
/** 物を使う決定（`data-spend4`）: 同じ所の最後の押し（読まなかった押しも）から、これだけあいていれば読む（ミリ秒） */
export const SPEND_MS = 600;
/** 物を使う決定も、見えてからこれだけたてば必ず読む（ミリ秒。`steady4.ts` の上限と同じ） */
export const SPEND_CAP_MS = 1800;
/** 押したあと、押した点の下を見続ける長さ（ミリ秒） */
export const WATCH_MS = 1600;
/** 同じ所を押したとみなす近さ（px） */
export const NEAR_PX = 44;

/** 押した点の控え */
export type Tap4 = {
  x: number;
  y: number;
  /** 押した時刻 */
  t: number;
  /** 押したときに、その辺りに見えていた押せる物 */
  had: ReadonlySet<string>;
  /** そのあと新しく見えた物 → 見えた時刻 */
  seen: Map<string, number>;
  /** 同じ辺りで、最後に読まなかった押しの時刻（無ければ `t`） */
  held: number;
};

/**
 * この押しを読まないか（純粋な式）。
 * @param last 1つ前の押し
 * @param x 押した点
 * @param y 押した点
 * @param t 押した時刻
 * @param key 押した物
 * @param spend 物を使う決定か（`data-spend4`）
 * @return 読まないなら true
 */
export function stale4(last: Tap4 | null, x: number, y: number, t: number, key: string, spend = false): boolean {
  if (!last || last.had.has(key) || Math.hypot(x - last.x, y - last.y) > NEAR_PX) return false;
  const at = last.seen.get(key);
  /* 見えたところをまだ見ていない（画面に出る前に押した） */
  if (at === undefined) return t - last.t < WATCH_MS;
  if (spend) return t - Math.max(at, last.held) < SPEND_MS && t - at < SPEND_CAP_MS;
  return t - at < FRESH_MS;
}

/** 板の外の暗い幕（押すと板を閉じる） */
export const SCRIM = ".u4-scrim, .st4-got-scrim, .u4-gain-scrim, .g-scrim";
const PRESS = `button, a[href], [role='button'], summary, label, input, select, ${SCRIM}`;
/** 字も見る（「こたえる」→「つぎの問題」は、同じボタンの字だけが替わる）。数だけの替わりは同じ物とみなす */
const nameOf = (e: Element) => (e.getAttribute("aria-label") ?? e.textContent ?? "").replace(/[0-9０-９.,:／/%\s]/g, "").slice(0, 40);

/**
 * 守りを掛ける。
 * @return 外す口
 */
export function guardTaps4(): () => void {
  const ids = new WeakMap<Element, number>();
  let next = 1;
  const keyOf = (e: Element | null): string => {
    const b = e?.closest(PRESS) ?? null;
    if (!b) return "";
    let id = ids.get(b);
    if (!id) ids.set(b, (id = next++));
    return `${id}:${nameOf(b)}`;
  };
  const quick = (e: Element) => !!e.closest(PRESS)?.hasAttribute("data-quick4");
  const spend = (e: Element) => !!e.closest(PRESS)?.hasAttribute("data-spend4");
  /** 押した点のまわりに、いま見えている押せる物（縦横 5 点ずつ見る） */
  const around = (x: number, y: number): Set<string> => {
    const out = new Set<string>();
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const k = keyOf(document.elementFromPoint(x + (i * NEAR_PX) / 2, y + (j * NEAR_PX) / 2));
        if (k) out.add(k);
      }
    return out;
  };
  let last: Tap4 | null = null;
  let raf = 0;
  const watch = () => {
    raf = 0;
    const now = performance.now();
    if (!last || now - last.t > WATCH_MS) return;
    for (const k of around(last.x, last.y)) if (!last.had.has(k) && !last.seen.has(k)) last.seen.set(k, now);
    raf = requestAnimationFrame(watch);
  };
  const mark = (x: number, y: number, t: number, had: Set<string>) => {
    last = { x, y, t, had, seen: new Map(), held: t };
    if (!raf) raf = requestAnimationFrame(watch);
  };
  /** 読まないと決めた指（その指の pointerup と click も読まない） */
  const dropped = new Set<number>();
  let dropClick = -Infinity;
  const stop = (e: Event) => {
    e.stopImmediatePropagation();
    if (e.type === "click" && e.cancelable) e.preventDefault();
  };
  const down = (e: PointerEvent) => {
    if (e.button > 0 || !(e.target instanceof Element)) return;
    const key = keyOf(e.target);
    if (!key) return;
    if (!quick(e.target) && stale4(last, e.clientX, e.clientY, e.timeStamp, key, spend(e.target))) {
      if (last) last.held = e.timeStamp;
      dropped.add(e.pointerId);
      dropClick = e.timeStamp;
      return stop(e);
    }
    dropClick = -Infinity;
    mark(e.clientX, e.clientY, e.timeStamp, around(e.clientX, e.clientY).add(key));
  };
  const up = (e: PointerEvent) => {
    if (dropped.delete(e.pointerId)) stop(e);
  };
  const click = (e: MouseEvent) => {
    if (e.detail === 0) return;
    if (dropClick !== -Infinity && e.timeStamp - dropClick < 1500) {
      dropClick = -Infinity;
      return stop(e);
    }
    /* pointerdown のあとに、下の物が入れ替わって別の物に届いた click */
    if (last && e.target instanceof Element) {
      const key = keyOf(e.target);
      if (key && !quick(e.target) && stale4(last, e.clientX, e.clientY, e.timeStamp, key, spend(e.target))) stop(e);
    }
  };
  const o = { capture: true } as const;
  window.addEventListener("pointerdown", down, o);
  window.addEventListener("pointerup", up, o);
  window.addEventListener("pointercancel", up, o);
  window.addEventListener("click", click, o);
  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("pointerdown", down, o);
    window.removeEventListener("pointerup", up, o);
    window.removeEventListener("pointercancel", up, o);
    window.removeEventListener("click", click, o);
  };
}
