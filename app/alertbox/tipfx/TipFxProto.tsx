/**
 * 応援の配信エフェクトの試作（#1481）。**URL に `?fxproto=…` を付けたときだけ**出る。付いていなければ何も組まない
 * （DOM も板も作らない。本番のアラートは今のまま）。選ぶ仕組みは作らない（あやとが動画を見て決める）。
 *
 *   ?fxproto=a          … 段ごとの1案目（protos.json の sets.a）
 *   ?fxproto=b          … 迷う段だけ2案目に替えた組（sets.b）
 *   ?fxproto=<名前>     … どの段でもその1つ（heart・snow…。名前は protos.json の names）
 *
 * 出どころ（どねる・スパチャ・島）で分けない（#1469 の決め）。重なりはキャラ絵（zIndex 1）と字（zIndex 3）を挟む:
 * back（zIndex 0。季節の動画の back より後に置くので、その上）と front（zIndex 2。顔と字の穴あき）。
 */
import React, { useEffect, useRef } from "react";
import protos from "./protos.json";
import { runTipFx } from "./run";

export const PROTO_CUTS: number[] = protos.cuts;
const SETS: Record<string, string[]> = protos.sets;
const NAMES: Record<string, string> = protos.names;

/** 金額（JPY）の段（0 始まり。スパチャの7色と同じ切れ目） */
export function protoTier(yen: number): number {
  const y = Number.isFinite(yen) ? yen : 0;
  let i = 0;
  PROTO_CUTS.forEach((c, j) => {
    if (y >= c) i = j;
  });
  return i;
}

/**
 * URL の `fxproto=` から、その額で流すエフェクトの名前。付いていない・知らない値は null（何も出さない）。
 * 知らない値で何かを出すと、打ち間違いの URL が本番に残ったときに気づけないので、出さない側に倒す
 */
export function protoEffect(raw: string | string[] | undefined, yen: number): string | null {
  const v = String((Array.isArray(raw) ? raw[0] : raw) ?? "")
    .trim()
    .toLowerCase();
  if (!v) return null;
  const set = SETS[v];
  if (set) return set[protoTier(yen)] ?? null;
  return v in NAMES ? v : null;
}

type Props = {
  /** URL の `fxproto` そのまま */
  raw: string | string[] | undefined;
  yen: number;
  /** 通知の id（乱数の種。同じ通知からは同じ絵） */
  seed: string;
  durationSec: number;
  W: number;
  H: number;
  /** 季節の段が出ているときの、キャラ絵の箱の上と下（CSS px）。その外（季節の主役の帯）には描かない */
  band: [number, number] | null;
};

export function TipFxProto(p: Props) {
  const effect = protoEffect(p.raw, p.yen);
  if (!effect) return null;
  return <ProtoRun {...p} effect={effect} />;
}

const layer: React.CSSProperties = {
  position: "absolute",
  left: 0,
  top: 0,
  width: "100%",
  height: "100%",
  pointerEvents: "none",
};

function ProtoRun(p: Props & { effect: string }) {
  const back = useRef<HTMLCanvasElement | null>(null);
  const front = useRef<HTMLCanvasElement | null>(null);
  /* 箱の大きさと帯は、流しているあいだに変わる（手で広げる）。流れを組み直さずに、毎コマ ref から読む */
  const size = useRef({ W: p.W, H: p.H });
  size.current = { W: p.W, H: p.H };
  const band = useRef(p.band);
  band.current = p.band;
  useEffect(() => {
    if (!back.current || !front.current) return;
    return runTipFx({
      back: back.current,
      front: front.current,
      effect: p.effect,
      seed: p.seed,
      durationSec: p.durationSec,
      size: () => size.current,
      band: () => band.current,
    });
    // 通知1件につき1回（key で組み直す）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <>
      <canvas ref={back} data-tipfx="back" data-tipfx-effect={p.effect} aria-hidden style={{ ...layer, zIndex: 0 }} />
      <canvas ref={front} data-tipfx="front" data-tipfx-effect={p.effect} aria-hidden style={{ ...layer, zIndex: 2 }} />
    </>
  );
}
