"use client";

/**
 * **差し込み口の見本。**（撮影の台 `?v4mock=1` だけが読む。`tools/sprites/world_film.mjs` の `PLAY=demo` が、
 * `window.__world4` から1つずつ動かして撮る）本物の口（コンロ・店・塔）には送らない。遊びの担当が、口の使い方を読むところ
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { EATS4, STOVES4 } from "../district";
import { emit } from "../act/bus";
import { Bubble4, RING4, type Dial4 } from "./Bubble4";
import { Pick4 } from "./Pick4";
import { Fly4, Name4, Tell4 } from "./Tell4";
import { arc4, burst4, fog4, lamp4, ripple4, scent4, smoke4, twinkle4, type Fx4 } from "./fx";
import type { Motion4, MotionOpt4, StageScope4 } from "./stage";
import { setAir4, setScene4, worldNow4 } from "./tier4";

const DISH = "/game/dish/ajillo.webp";


/** 見本の台の合図の時計（1まわり 9 秒: 時計が埋まる → 輪が減る 緑 → 黄 → 赤） */
const FILL = 4;
const RING = 3;
const LOOP = 9;

type Show = "stoves" | "pick" | "tell" | "name" | "fly" | "scent" | "fog" | "shot" | null;

export type World4Hook = {
  show: (s: Show) => void;
  body: (kind: Motion4, opt?: MotionOpt4) => void;
  still: () => void;
  shot: (o: { x: number; y: number; zoom?: number; fy?: number; ms?: number } | null) => void;
  scene: (on: boolean) => boolean;
  air: (on: boolean) => void;
  now: () => ReturnType<typeof worldNow4> & { away: boolean };
  reach: (x: number, y: number) => number;
  goTo: (x: number, y: number) => Promise<boolean>;
  points: () => string[];
};

export default function Demo4({ stage, away }: { stage: StageScope4; away: boolean }) {
  const [show, setShow] = useState<Show>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const born = useMemo(() => performance.now(), [show]); // eslint-disable-line react-hooks/exhaustive-deps -- 出し直すたびに数え直す

  const paused = useRef(away);
  paused.current = away;
  useEffect(() => {
    const w = window as unknown as { __world4?: World4Hook };
    let back: ((ms?: number) => void) | null = null;
    let stop = () => {};
    let points: string[] = [];
    let off = () => {};
    w.__world4 = {
      show: setShow,
      body: (kind, opt) => (stop = stage.body(kind, opt).stop),
      still: () => stop(),
      shot: (o) => {
        back?.();
        back = o ? stage.shot({ at: { x: o.x, y: o.y }, zoom: o.zoom, fy: o.fy, ms: o.ms }) : null;
      },
      scene: (on) => {
        off();
        off = () => {};
        const ok = setScene4("photo", on);
        points = [];
        if (on && ok) off = stage.pointer((e) => points.push(`${e.type}:${Math.round(e.x)},${Math.round(e.y)}`));
        return ok;
      },
      air: (on) => setAir4("gourmet", on),
      now: () => ({ ...worldNow4(), away: paused.current }),
      reach: (x, y) => stage.reach({ x, y }),
      goTo: (x, y) => stage.goTo({ x, y }),
      points: () => points,
    };
    return () => {
      off();
      delete w.__world4;
    };
  }, [stage]);

  /* 島に置く物 */
  useEffect(() => {
    const fx: Fx4[] = [];
    if (show === "stoves")
      STOVES4.forEach(([x, y], i) => {
        fx.push(i === 0 ? smoke4(stage, { x, y: y - 48 }, { step: 0, z: y + 0.1 }) : smoke4(stage, { x, y: y - 48 }, { step: (i % 4) as 0 | 1 | 2 | 3, z: y + 0.1 }));
        fx.push(lamp4(stage, { x, y: y + 6 }, { r: 52, color: 0xff9a3d }));
      });
    if (show === "scent") {
      const door = EATS4.find((e) => e.street.length > 0)?.doors[0].at;
      const m = stage.me();
      /* 店 → 道の角 → 主人公のそば（画面の外から流れこむ） */
      const from = door ? { x: door[0], y: door[1] } : { x: m.x + 600, y: m.y };
      const side = from.x < m.x ? -1 : 1;
      fx.push(scent4(stage, [{ x: m.x + side * 620, y: m.y - 60 }, { x: m.x + side * 330, y: m.y - 44 }, { x: m.x + side * 150, y: m.y + 26 }, { x: m.x + side * 30, y: m.y + 10 }], { color: 0xff9d4d }));
      setAir4("gourmet", true);
      emit({ id: "scent", near: 0.5, pan: side });
    }
    if (show === "fog") {
      const m = stage.me();
      fx.push(fog4(stage, { x: m.x - 230, y: m.y - 330, w: 460, h: 170 }, { alpha: 0.95 }), twinkle4(stage, { x: m.x + 60, y: m.y - 160 }, { w: 90, h: 120 }), ripple4(stage, { x: m.x, y: m.y + 40 }));
    }
    if (show === "name") {
      const m = stage.me();
      fx.push(burst4(stage, { x: m.x, y: m.y - 60 }), arc4(stage, { x: m.x - 90, y: m.y }, { x: m.x, y: m.y - 60 }));
    }
    return () => {
      for (const f of fx) f.off();
      if (show === "scent") setAir4("gourmet", false);
    };
  }, [show, stage]);

  const m = stage.me();
  if (away && show !== "stoves") return null;
  return (
    <>
      {show === "stoves" &&
        STOVES4.map(([x, y], i) => (
          <Bubble4
            key={i}
            stage={stage}
            at={{ x, y }}
            up={104}
            art={i % 2 ? DISH : undefined}
            label={`${i + 1}つ目のコンロ`}
            rank={i === 0 ? 3 : i === 1 ? 2 : 1}
            onPress={() => setPicked(String(i))}
            dial={(): Dial4 => {
              const t = ((performance.now() - born) / 1000 + i * 2.7) % LOOP;
              if (t < FILL) return { pie: t / FILL };
              const left = 1 - (t - FILL) / RING;
              if (left > 0) return { ring: left, color: left > 0.55 ? RING4.good : left > 0.25 ? RING4.hurry : RING4.bad, shake: left < 0.25 ? 0.6 : 0 };
              return { ring: 1, color: RING4.bad, shake: 1 };
            }}
          >
            <Turner />
          </Bubble4>
        ))}
      {show === "pick" && (
        <Pick4
          title="料理をえらぶ"
          act="火にかける"
          items={["ajillo", "chicken-curry", "okonomiyaki", "acqua-pazza", "biryani", "choco-cheesecake"].map((k, i) => ({ id: k, art: `/game/dish/${k}.webp`, label: k, line: i % 2 ? "トマトと、にんにくで作れます" : "材料がそろっています", badge: i ? undefined : 2, dim: i === 3 }))}
          onPick={(id) => {
            setPicked(id);
            setShow(null);
          }}
          onClose={() => setShow(null)}
        />
      )}
      {show === "tell" && <Tell4 text="コンロの火が、強くなっています" art={DISH} tone="hot" />}
      {show === "name" && <Name4 name="海老のアヒージョ" stars={4} line="ふうふうして、どうぞ" fresh />}
      {show === "fly" && <Fly4 stage={stage} from={{ x: m.x, y: m.y - 60 }} art={DISH} onDone={() => setShow(null)} />}
      {picked ? <i hidden data-picked={picked} /> : null}
    </>
  );
}

/** フライ返しの印 */
function Turner() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M5 27 17 15" stroke="#9a5b2c" strokeWidth="4.4" strokeLinecap="round" />
      <path d="m14.5 12 5.5-7 8 8-7 5.500z" fill="#dfe5ec" stroke="#4a2f1b" strokeWidth="2" strokeLinejoin="round" />
      <path d="m19 11.500 3.500 3.500M21.500 8.500l3 3" stroke="#7a8594" strokeWidth="1.600" strokeLinecap="round" />
    </svg>
  );
}

