/**
 * **音の口を開く、いちばん小さい入口。**（はじめの束に入るので 1KB まで。中身は押したあとに `engine.ts` を取りに行く）
 *
 * - 押す前に `AudioContext` を作らない（端末は、人が触るまで音を許さない。作るだけで警告が出る版もある）
 * - 「島を歩く」の click から `openSound()` を呼ぶ。そこで開けなかったとき・読み直しで島に直に戻ったときのために、
 *   動き出すまでは document の click・pointerup・keydown でも開く（iPhone は pointerdown を「触った」に数えない版がある。推定）
 * - 音を消している人には、口そのものを作らない
 */
import { soundNow } from "./store";

type Engine = typeof import("./engine");

const TOUCH = ["click", "pointerup", "keydown"] as const;
let ac: AudioContext | null = null;
let eng: Engine | null = null;
let loading = false;
let armed = false;
let isle = false;

/* 鳴らす側まで揃うまで外さない（電波が悪くて取りに行けなかったら、次に触ったときにもう1回） */
const touch = () => (eng && ac?.state === "running" ? arm(false) : openMouth());
function arm(on: boolean): void {
  if (armed === on) return;
  armed = on;
  for (const k of TOUCH) document[on ? "addEventListener" : "removeEventListener"](k, touch, true);
}
/** 着信などで口が止まった。次に触ったときに、もう1回動かす */
const lost = () => arm(true);
/** 動かない口を捨て、次に触ったときに作り直す */
const dead = () => {
  void ac?.close().catch(() => {});
  ac = null;
  arm(true);
};

/** 口だけを開く（人が触った操作の中で呼ぶ）。取りに行けなければ、次に触ったときにもう1回 */
export function openMouth(): void {
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C || soundNow().off) return;
  try {
    ac ??= new C();
    if (ac.state !== "running") void ac.resume().catch(() => {});
  } catch {
    return;
  }
  if (eng) eng.start(ac, dead, lost, isle);
  else if (!loading) {
    loading = true;
    import("./engine")
      .then((m) => {
        eng = m;
        if (ac) m.start(ac, dead, lost, isle);
      })
      .catch(() => {})
      .finally(() => (loading = false));
  }
}

/** 島に入る。「島を歩く」と、設定で音を出したときに呼ぶ */
export function openSound(): void {
  isle = true;
  arm(true);
  openMouth();
}
/** 島の絵が出た（読み直しで直に戻ったときは、次に触ったときに開く） */
export function enterSound(): void {
  isle = true;
  arm(true);
  eng?.isle(true);
}
/** 島から出た */
export function leaveSound(): void {
  isle = false;
  arm(false);
  eng?.isle(false);
}
/** 鳴らす側（まだ読めていなければ null） */
export const sound = (): Engine | null => eng;
