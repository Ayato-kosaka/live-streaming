"use client";

/**
 * **塔からの眺めの、画面の部品。**（VU-97）島の画の上に重ねるのは、左下の「降りる」・右下の「撮る」・1行・名前と星・
 * 図鑑へ飛ぶ1枚だけ。段の進みは `play.ts`、絵は `draw.ts`
 */

import { useEffect, useRef, useState } from "react";
import { towerOf } from "../../screens/place/fields4";
import { InnerBack4 } from "../../ui/inner4";
import { usePress4 } from "../../ui/press4";
import type { PlayProps4 } from "../plays";
import { Fly4, Name4, Tell4 } from "../Tell4";
import { setScene4 } from "../tier4";
import { OFF, Play4, type Ui } from "./play";
import { onClimb4 } from "./climb";
import "./photo4.css";

export function Photo4({ stage, view, call, away, route }: PlayProps4) {
  const [ui, setUi] = useState<Ui>(OFF);
  const play = useRef<Play4 | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** 登ってから撮り終えた回数（通しのプレイの道具が、降りる頃合いを読む） */
  const took = useRef(0);
  const live = useRef({ view, call, route });
  live.current = { view, call, route };
  const p = towerOf(view);

  useEffect(() => {
    const stop = () => {
      play.current?.off();
      play.current = null;
      setScene4("photo", false);
      setUi(OFF);
    };
    const off = onClimb4(() => {
      const now = towerOf(live.current.view);
      if (play.current || !now || !setScene4("photo", true)) return;
      took.current = 0;
      play.current = new Play4(stage, now, {
        call: (b) => live.current.call(b),
        route: (to) => live.current.route(to),
        ui: setUi,
        end: stop,
        hot: (on) => box.current?.toggleAttribute("data-hot", on),
        took: () => void took.current++,
      });
    });
    const gone = stage.onGone(stop);
    return () => {
      off();
      gone();
      stop();
    };
  }, [stage]);
  useEffect(() => {
    if (p) play.current?.see(p);
  }, [p]);
  useEffect(() => play.current?.pause(away), [away, ui.phase]);

  const go = usePress4(() => play.current?.main4());
  const down = usePress4(() => play.current?.leave());
  if (ui.phase === "off" || away) return null;
  const aim = ui.phase === "aim";
  return (
    <div ref={box} className="ph4" data-phase={ui.phase} data-took={took.current}>
      {aim ? <InnerBack4 onClose={() => play.current?.leave()} /> : null}
      {aim ? (
        <button type="button" className="ph4-down" {...down}>
          <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
            <path d="M12 4v13M5.500 11.500 12 18l6.500-6.500" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          降りる
        </button>
      ) : null}
      {(aim && ui.can) || ui.phase === "shoot" ? (
        <button type="button" className="ph4-go" data-shoot={ui.phase === "shoot" ? "" : undefined} {...go}>
          <img src="/game/fx/hold-camera.webp" alt="" width={44} height={36} draggable={false} />
          撮る
        </button>
      ) : null}
      {ui.tell ? <Tell4 text={ui.tell} /> : null}
      {ui.name ? <Name4 name={ui.name.name} stars={ui.name.stars} line={ui.name.line} fresh={ui.name.fresh} /> : null}
      {ui.fly ? <Fly4 stage={stage} from={ui.fly.from} art={ui.fly.art} size={92} /> : null}
    </div>
  );
}
