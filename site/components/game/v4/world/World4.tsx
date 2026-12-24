"use client";

/**
 * **島の中の遊びを置く層。** `Isle4.tsx` が近景のあいだ1つだけ置く。遊びごとに差し込み口（`stage.ts`）を1つ作って渡し、
 * 部品が外れたら（引きに戻った・落ちた）口ごと片づける。1つの遊びが落ちても、島とほかの遊びはそのまま動く
 */

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Scene } from "../../scene";
import Guard from "../Guard";
import { PLAYS4, type PlayProps4, type WorldPlay4 } from "./plays";
import type { StageScope4 } from "./stage";
import { onWorld4, setAir4, setScene4, worldNow4, type World4Now } from "./tier4";
import "./world4.css";

/** 撮影の台の見本（`tools/sprites/world_film.mjs` の `PLAY=demo`）。本番の束には、読む道だけが入る */
const Demo4 = dynamic(() => import("./Demo4"), { ssr: false });

const NONE: World4Now = { scene: null, air: false, pick: false, stove: false, show: false };
/** いまの場面・気配・選び口（替わったときだけ描き直す） */
export const useWorld4 = (): World4Now => useSyncExternalStore(onWorld4, worldNow4, () => NONE);

/** 描き手から口を1つもらう（外れたら片づける） */
function useStage(scene: Scene | null): StageScope4 | null {
  const [stage, setStage] = useState<StageScope4 | null>(null);
  useEffect(() => {
    const s = scene?.stage?.() ?? null;
    setStage(s);
    return () => {
      setStage(null);
      s?.dispose();
    };
  }, [scene]);
  return stage;
}

function Slot({ play, scene, ...rest }: { play: WorldPlay4; scene: Scene | null } & Omit<PlayProps4, "stage">) {
  const stage = useStage(scene);
  useEffect(
    () => () => {
      setScene4(play.id, false);
      setAir4(play.id, false);
    },
    [play],
  );
  if (!stage) return null;
  return <play.Layer {...rest} stage={stage} />;
}

export default function World4({ scene, away, ...rest }: { scene: Scene | null } & Omit<PlayProps4, "stage">) {
  const now = useWorld4();
  const base = useStage(scene);
  /* 場面のあいだは、歩きと、帯・元気・ボタン・スティックを引っ込める（遊びが忘れない） */
  useEffect(() => {
    base?.lock(!!now.scene);
    base?.hud(!now.scene);
  }, [base, now.scene]);
  useEffect(() => {
    base?.dim(now.scene === "cook" ? "play" : now.scene ? false : now.pick ? "off" : now.stove ? "play" : now.air);
  }, [base, now.air, now.scene, now.pick, now.stove]);
  return (
    <div className="wd4" data-scene={now.scene ?? undefined} data-air={now.air ? "" : undefined}>
      {PLAYS4.filter((p) => p.ready).map((p) => (
        <Guard key={p.id} name={`島の中の遊び ${p.id}`} reset={rest.view} fallen={null}>
          <Slot play={p} scene={scene} {...rest} away={away || (!!now.scene && now.scene !== p.id)} />
        </Guard>
      ))}
      {rest.mock && base ? <Demo4 stage={base} away={away} /> : null}
    </div>
  );
}

/**
 * **島の絵そのものを押せる広さの置き場**（店・コンロの台・匂いの帯）。見えないので、帯・ボタン・スティックより**必ず後ろ**に置く:
 * 道具の層（`.gi-play`）の中ではなく、島の枠の、島の面のすぐ上に出す。前は道具の層の中で決めるボタンより前に在り、塔の前で
 * 「展望の塔にのぼる」を押すと、後ろの店の席に着いていた。
 * 押す広さが見えているボタンを覆わないことは `site/selftest/gamev4_presses_selftest.mjs` が見る
 */
export function Floor4({ children }: { children: ReactNode }) {
  const [to, setTo] = useState<Element | null>(null);
  useEffect(() => setTo(document.querySelector(".gi-frame")), []);
  return to ? createPortal(<div className="wd-floor">{children}</div>, to) : null;
}

/** 毎フレームの位置を、React を通さずに部品へ書く（`Bubble4` が使う） */
export function useTick4(stage: { tick: StageScope4["tick"] }, fn: Parameters<StageScope4["tick"]>[0]) {
  const live = useRef(fn);
  live.current = fn;
  useEffect(() => stage.tick((dt, now, lite, calm) => live.current(dt, now, lite, calm)), [stage]);
}
