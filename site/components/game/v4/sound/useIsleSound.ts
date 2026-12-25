/**
 * **島の絵が出ているあいだだけ、まわりの音を鳴らす。**（`part.ts` を描き手に付け外しする。`Isle4.tsx` が1回呼ぶ）
 *
 * 描き手の1コマごとには回さない。立っている所を聞くのは1秒に4回で足り、描く手を止めない。
 */
import { useEffect } from "react";
import type { Scene } from "../../scene";
import { soundPart } from "./part";

const STEP_MS = 250;

/**
 * @param scene 描き手
 * @param on 島の絵が出て、近くを歩いているか
 */
export function useIsleSound(scene: { current: Scene | null }, on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const at = () => scene.current?.where();
    soundPart.attach({
      get me() {
        return at() ?? { x: 0, y: 0 };
      },
      far: () => !!at()?.looking,
    });
    const id = window.setInterval(() => {
      if (scene.current && document.visibilityState === "visible") soundPart.step(STEP_MS / 1000);
    }, STEP_MS);
    return () => {
      window.clearInterval(id);
      soundPart.detach();
    };
  }, [scene, on]);
}
