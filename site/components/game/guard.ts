/**
 * **歩く画面が端末の中で落ちたら、次に開いたときに軽くして始める（落ちない逃げ道）。決定の記録 0076。**
 *
 * アプリの中のブラウザ（YouTube から開いたときなど）は、ページが使う記憶の上限が低く、超えるとページの処理ごと
 * 落とされて、読み直し（クルクル）か、ブラウザごと閉じる（2026-12-11 の報告）。落ちたページは何も書き残せないので、
 * **歩く画面が動いているあいだだけ印を置き、ふつうに閉じる・隠れるときに消す。** 次に開いたとき印が残っていれば、
 * 前は途中で落ちたと読んで、軽くする段を1つ上げる。
 *
 * | 段 | 何をするか |
 * | --- | --- |
 * | 0 | ふつう |
 * | 1 | 描く細かさを画素比 1 にし、建物は小さい写しのまま（細かい絵に差し替えない）。細かい地面の板の置き場を半分に |
 * | 2 | 1 に加えて、細かい地面を描かない。表紙を見ているあいだに歩く画面を先に作らない（押してから作る） |
 * | 3 | 歩く画面を作らない。表紙の止まった島と入口の札（リンク）のまま |
 *
 * 段は最後に落ちてから `KEEP_MS` のあいだ覚え、過ぎたらふつうに戻して試す（直した版が届いた端末で、軽いままにしない）。
 * ふつうに閉じた・裏へ回した（`pagehide`・`visibilitychange`）ときは印を消すので、落ちたと読むのは、見えているあいだに
 * ページの処理ごと消えたときだけ。
 * 画面には何も出さない（`docs/island-standards.md` §6）。
 *
 * **ページは生きたまま、描く置き場（WebGL）だけを失うこともある**（2026-12-11 の付箋「画面が一部しか表示されない」）。
 * 記憶の足りない端末で置き場を取り上げられると、島の絵が消えて上に重ねた札とボタンだけが残る。戻ってくれば
 * Pixi が描き直すが、戻らなければそのまま止まる。`watchLost` は、見えているあいだに失って `LOST_MS` のうちに
 * 戻らなければ、落ちたのと同じに段を1つ上げ、呼び手に知らせる（呼び手は読み直して、軽い段で始め直す）。
 * 裏へ回したあいだに失うのは端末のふつうの片づけなので数えず、見えるところへ戻ってから測りはじめる。
 */

/** 歩く画面が動いている印（`{ t }`。最後に生きていた時刻） */
const RUN = "gi-walk-run";
/** 軽くする段（`{ lv, t }`） */
const LITE = "gi-walk-lite";
/**
 * 印がこれより古ければ、落ちたとは読まない（電池が切れた端末を、何日もあとに開いたときなど）。
 * 「もう少し経ってからやってみる」で半日あとに開き直す人を拾えるよう、1日にする
 */
const STALE_MS = 24 * 60 * 60 * 1000;
/** 段を覚えておく長さ（段 3 で歩けないままにするのは、最長でこの長さ） */
const KEEP_MS = 24 * 60 * 60 * 1000;
/** 印の時刻を書き直す間（動いているあいだ） */
const BEAT_MS = 60 * 1000;
/** 描く置き場（WebGL）を失ってから、戻るのを待つ長さ。過ぎても戻らなければ、落ちたのと同じに扱う */
const LOST_MS = 4000;

export type Lite = 0 | 1 | 2 | 3;
export const LITE_MAX: Lite = 3;

let read: Lite | null = null;

/**
 * 段を上げたことの知らせ先（画面の出来事の記録。`components/clientlog/ClientLog.tsx` がサイトで1回つなぐ。決定の記録 0086）。
 * `lite` は前に落ちた印から段を上げて始めたとき、`gl-lost` は描く置き場を失って戻らず段を上げたとき。
 * **このファイルは import を持たない**（見張り `site/selftest/game_lost_selftest.mjs` がこの1枚だけを読む）ので、
 * 送る側は外から差し込む。つなぐ前に起きた段上げは控えておき、つないだときに渡す
 */
export type Raise = (kind: "lite" | "gl-lost", lv: Lite) => void;
let tell: Raise | null = null;
const early: [kind: "lite" | "gl-lost", lv: Lite][] = [];

function raised(kind: "lite" | "gl-lost", lv: Lite) {
  try {
    if (tell) tell(kind, lv);
    else if (early.length < 4) early.push([kind, lv]);
  } catch {
    /* 知らせ先が落ちても、段上げは止めない */
  }
}

/** 段上げの知らせ先をつなぐ（控えてあった分もここで渡す）。返す関数で外す */
export function onRaise(fn: Raise): () => void {
  tell = fn;
  for (const [kind, lv] of early.splice(0)) raised(kind, lv);
  return () => {
    if (tell === fn) tell = null;
  };
}

function get<T>(k: string): T | null {
  try {
    return JSON.parse(window.localStorage.getItem(k) || "null") as T | null;
  } catch {
    return null;
  }
}
function put(k: string, v: unknown | null) {
  try {
    if (v === null) window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 書けない端末（プライベートの窓など）は、ふつうのまま */
  }
}

/**
 * いまの段。**ページを開いてから最初に呼んだときに1回だけ**、前の歩く画面が閉じる前に落ちていたかを見て段を上げる。
 * 落ちたと読むのは、印が残っていて、その時刻が `STALE_MS` より新しいとき
 */
export function liteLevel(): Lite {
  if (read !== null) return read;
  if (typeof window === "undefined") return 0;
  const now = Date.now();
  const kept = get<{ lv: number; t: number }>(LITE);
  let lv = kept && now - kept.t < KEEP_MS ? Math.max(0, Math.min(LITE_MAX, kept.lv | 0)) : 0;
  const run = get<{ t: number }>(RUN);
  const up = !!run && now - run.t < STALE_MS;
  if (up) {
    lv = Math.min(LITE_MAX, lv + 1);
    put(LITE, { lv, t: now });
  } else if (kept && now - kept.t >= KEEP_MS) put(LITE, null);
  put(RUN, null);
  read = lv as Lite;
  if (up) raised("lite", read);
  return read;
}

/**
 * 歩く画面が動きはじめた（描き手を作りはじめた）。ふつうに閉じる（`pagehide`）・隠れる（裏へ回す）ときは印を消し、
 * 戻ってきたら置き直す。返す関数で止める（描き手を片づけたとき）
 */
export function markRunning(): () => void {
  const set = () => put(RUN, { t: Date.now() });
  const clear = () => put(RUN, null);
  const vis = () => (document.visibilityState === "hidden" ? clear() : set());
  set();
  const beat = window.setInterval(() => {
    if (document.visibilityState !== "hidden") set();
  }, BEAT_MS);
  window.addEventListener("pagehide", clear);
  window.addEventListener("pageshow", set);
  document.addEventListener("visibilitychange", vis);
  return () => {
    window.clearInterval(beat);
    window.removeEventListener("pagehide", clear);
    window.removeEventListener("pageshow", set);
    document.removeEventListener("visibilitychange", vis);
    clear();
  };
}

/**
 * 描く置き場（WebGL）を失ったまま戻らないのを見張る。`host` は描き手の画布を入れる箱（画布の出来事は泡立たないので、
 * 捕まえる側で受ける）。見えているあいだに失って `LOST_MS` のうちに戻らなければ、段を1つ上げて `giveUp` を呼ぶ。
 * 返す関数で止める
 */
export function watchLost(host: HTMLElement, giveUp: () => void): () => void {
  let down = false;
  let timer = 0;
  /* 測るのは見えているあいだだけ（裏へ回したら止め、戻ったら測り直す） */
  const arm = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (!down) return;
      const lv = Math.min(LITE_MAX, liteLevel() + 1) as Lite;
      put(LITE, { lv, t: Date.now() });
      read = lv;
      raised("gl-lost", lv);
      giveUp();
    }, LOST_MS);
  };
  const lost = () => {
    down = true;
    if (document.visibilityState !== "hidden") arm();
  };
  const back = () => {
    down = false;
    window.clearTimeout(timer);
  };
  const vis = () => {
    if (document.visibilityState === "hidden") window.clearTimeout(timer);
    else if (down) arm();
  };
  host.addEventListener("webglcontextlost", lost, true);
  host.addEventListener("webglcontextrestored", back, true);
  document.addEventListener("visibilitychange", vis);
  return () => {
    window.clearTimeout(timer);
    host.removeEventListener("webglcontextlost", lost, true);
    host.removeEventListener("webglcontextrestored", back, true);
    document.removeEventListener("visibilitychange", vis);
  };
}
