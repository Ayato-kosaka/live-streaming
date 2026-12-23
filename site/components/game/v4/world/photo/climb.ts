/** **塔の戸口の決めるボタン → 眺めの場面。**（押すのは島の画面、始めるのは `Photo4.tsx`。あいだを1本でつなぐ） */

let up: (() => void) | null = null;

/** 登る合図を受ける。返す関数で外す */
export function onClimb4(f: () => void): () => void {
  up = f;
  return () => {
    if (up === f) up = null;
  };
}
/** 登る */
export const climb4 = (): void => up?.();
