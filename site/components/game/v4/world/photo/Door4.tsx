"use client";

/**
 * **塔の扉の絵を押せる広さ。**（押すと扉の前まで歩いて登る。店の絵・コンロの絵と同じ押しかた。前は、塔だけが絵を押しても
 * 歩いて近づくだけだった）。見えない。塔そのものが目印
 */

import { useRef, useSyncExternalStore } from "react";
import { DECK4 } from "../../district";
import { TOWER_DOOR4 } from "../../island4";
import { towerOf } from "../../screens/place/fields4";
import { usePress4 } from "../../ui/press4";
import type { PlayProps4 } from "../plays";
import { onWorld4, worldNow4 } from "../tier4";
import { Floor4, useTick4 } from "../World4";
import { climb4 } from "./climb";

/** 扉と、その上の窓まで（塔の先まで広げると、空を押したつもりで登ってしまう） */
const W = 96;
const H = 120;

export function Door4({ stage, view, away }: PlayProps4) {
  const el = useRef<HTMLButtonElement>(null);
  const was = useRef("");
  const { scene } = useSyncExternalStore(onWorld4, worldNow4, worldNow4);
  const off = away || !!scene || !towerOf(view)?.open;
  const b = usePress4(() => void stage.goTo({ x: DECK4[0], y: DECK4[1] }).then((ok) => ok && climb4()));
  useTick4(stage, () => {
    const e = el.current;
    if (!e) return void (was.current = "");
    const a = stage.toScreen({ x: TOWER_DOOR4[0] - W / 2, y: TOWER_DOOR4[1] - H });
    const k = stage.scale();
    const next = `${a.x.toFixed(0)} ${a.y.toFixed(0)} ${k.toFixed(2)}`;
    if (next === was.current) return;
    was.current = next;
    e.style.transform = `translate3d(${a.x.toFixed(0)}px, ${a.y.toFixed(0)}px, 0)`;
    e.style.width = `${(W * k).toFixed(0)}px`;
    e.style.height = `${(H * k).toFixed(0)}px`;
  });
  return off ? null : (
    <Floor4>
      <button ref={el} type="button" className="ph4-door" tabIndex={-1} aria-hidden="true" {...b} />
    </Floor4>
  );
}
