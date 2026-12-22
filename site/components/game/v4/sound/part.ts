/**
 * **歩く画面に差し込む音の部品。** 島の絵が出ているあいだ、立っている所のまわりの音を鳴らす。
 *
 * 足音・採集・料理・お金・扉・声の合図は、ここではなく `engine.ts` が合図の口（`act.ts`）から直に聞く。板や台所は描き手の
 * 外の画面で、ここを通さないと鳴らない形にすると、描き手が無いときに音が消えるため。
 *
 * TODO(差し込み): `v4/act/host.ts` ができたら、下の `Host` を `import type { ActHost, ActPart } from "../act/host"` に替える。
 */
import { liteLevel } from "../../guard";
import { makeGeo } from "../../layout";
import { ISLAND4, placeOf } from "../district";
import { aroundOf, birdWait, type Land } from "./amb";
import { LOOPS, type LoopId } from "./cues";
import { enterSound, leaveSound, sound } from "./tap";

/** 部品が使う口（`ActHost` のうち、音に要る所だけ。仮置き） */
type Host = {
  me: { x: number; y: number };
  /** 島を見わたしているか（無ければ、近くを歩いている） */
  far?: () => boolean;
};

/** まわりの音を聞き直す間（秒） */
const EVERY = 0.25;
/** 描き手の作り直しで部品が外れて、すぐ付け直されることがある。これより短い外れは、島から出たと読まない（ミリ秒） */
const GRACE_MS = 1500;

let bye: ReturnType<typeof setTimeout> | null = null;

export const soundPart = (() => {
  let h: Host | null = null;
  let land: Land | null = null;
  let left = 0;
  let bird = birdWait(0.3);
  let far = false;
  return {
    id: "sound",
    attach(host: Host): void {
      if (bye) clearTimeout(bye);
      bye = null;
      h = host;
      if (!land) {
        const geo = makeGeo(ISLAND4);
        const [x, y] = placeOf("market")?.at ?? [2400, 1510];
        land = { river: geo.riverPath, shore: ISLAND4.shore, shoreRadius: geo.shoreRadius, market: { x, y } };
      }
      far = false;
      enterSound();
    },
    step(dt: number): void {
      left -= dt;
      bird -= dt;
      if (left > 0 || !h || !land) return;
      left = EVERY;
      const s = sound();
      if (!s) return;
      const lite = liteLevel() >= 2;
      const now = aroundOf(land, h.me, lite);
      for (const id of Object.keys(LOOPS) as LoopId[]) {
        const a = now.find((x) => x.id === id);
        s.loop(id, a?.gain ?? 0, a?.pan ?? 0);
      }
      const f = h.far?.() ?? false;
      if (f !== far) s.farView((far = f));
      if (bird <= 0) {
        bird = birdWait(Math.random());
        if (!lite) s.cue("bird", { pan: Math.random() * 1.2 - 0.6 });
      }
    },
    detach(): void {
      h = null;
      bye ??= setTimeout(() => {
        bye = null;
        leaveSound();
      }, GRACE_MS);
    },
  };
})();
