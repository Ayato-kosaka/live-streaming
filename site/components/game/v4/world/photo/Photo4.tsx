"use client";

/**
 * **塔からの眺めの、画面の部品。**（VU-97）島の画の上に重ねるのは、左下の「降りる」・右下の「撮る」・1行・名前と星だけ。
 * 段の進みは `play.ts`、絵は `draw.ts`
 */

import { useEffect, useRef, useState } from "react";
import { towerOf } from "../../screens/place/fields4";
import { Cost4 } from "../../screens/place/facility4";
import { pickOf4, sourceKey4 } from "../../quest4";
import { InnerBack4 } from "../../ui/inner4";
import { usePress4 } from "../../ui/press4";
import { PickMark4 } from "../../ui/Target4";
import type { PlayProps4 } from "../plays";
import { Name4, Tell4 } from "../Tell4";
import { setScene4 } from "../tier4";
import { Weary4 } from "../Weary4";
import { OFF, Play4, type Ui } from "./play";
import { onClimb4 } from "./climb";
import { Lights4 } from "./Lights4";
import "./photo4.css";

export function Photo4({ stage, view, call, away, route, eat }: PlayProps4) {
  const [ui, setUi] = useState<Ui>(OFF);
  const play = useRef<Play4 | null>(null);
  const box = useRef<HTMLDivElement>(null);
  /** 登ってから撮り終えた回数（通しのプレイの道具が、降りる頃合いを読む） */
  const took = useRef(0);
  /** デイリー依頼の名所の影に付ける印（影は動くので、毎フレーム点を書く） */
  const mark = useRef<HTMLSpanElement>(null);
  /** スタミナが足りない（数と、足す道を出している） */
  const [weary, setWeary] = useState(false);
  const live = useRef({ view, call, route });
  live.current = { view, call, route };
  const p = towerOf(view);

  useEffect(() => {
    const stop = () => {
      play.current?.off();
      play.current = null;
      setScene4("photo", false);
      setUi(OFF);
      setWeary(false);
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
        mark: (at) => {
          const e = mark.current;
          if (!e) return;
          e.style.visibility = at ? "visible" : "hidden";
          if (at) e.style.transform = `translate3d(${at.x.toFixed(0)}px, ${at.y.toFixed(0)}px, 0)`;
        },
        weary: () => setWeary(true),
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
  useEffect(() => play.current?.pause(away || weary), [away, weary, ui.phase]);

  const go = usePress4(() => play.current?.main4());
  const down = usePress4(() => play.current?.leave());
  if (ui.phase === "off" || away) return null;
  const aim = ui.phase === "aim";
  /** 依頼の名所（影は、何の名所かを言わない。依頼の名所が見えている影にだけ、口が印を付ける） */
  const wish = view.daily?.tasks.find((t) => t.type === "photo" && !t.done && t.on)?.on;
  /** 押すと光を投げる（スタミナを使う） */
  const throws = aim && ui.can && ui.picked && !ui.veil;
  return (
    <div ref={box} className="ph4-top" data-phase={ui.phase} data-took={took.current}>
      {/* 戻る・Esc は、どの段でも塔だけを相手にする（前は、撮っている途中に押すと島ごと閉じた）。撮っている途中は降りて、続きは残る。
          光が飛んでいる・名所が出ているあいだは、段を閉じない（名所のあいだは先へ進む） */}
      <InnerBack4 onClose={() => play.current?.back()} />
      {aim ? (
        <button type="button" className="ph4-down" {...down}>
          <svg viewBox="0 0 24 24" width={20} height={20} aria-hidden="true">
            <path d="M12 4v13M5.5 11.5 12 18l6.5-6.5" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          降りる
        </button>
      ) : null}
      {(aim && (ui.can || ui.veil)) || ui.phase === "shoot" ? (
        <button type="button" className="ph4-go" data-shoot={ui.phase === "shoot" ? "" : undefined} data-go={aim && ui.veil ? "veil" : aim && !ui.picked ? "pick" : undefined} data-spend4={throws ? "" : undefined} data-quick4={ui.phase === "shoot" ? "" : undefined} {...go}>
          {aim && !ui.picked ? null : <img src="/game/fx/hold-camera.webp" alt="" width={44} height={36} draggable={false} />}
          {aim && ui.veil ? "布を外しに行く" : aim && !ui.picked ? "影を選ぶ" : "撮る"}
          {throws ? <Cost4 n={p?.cost} /> : null}
        </button>
      ) : null}
      {aim && wish ? (
        <span ref={mark} className="ph4-ask" style={{ visibility: "hidden" }}>
          <PickMark4 inline p={pickOf4(view, "photo", sourceKey4(wish))} />
        </span>
      ) : null}
      {weary ? (
        <Weary4
          view={view}
          cost={p?.cost ?? 0}
          eat={() => {
            setWeary(false);
            eat();
          }}
          /* 休む場所は島の中なので、塔を降りてから道を出す */
          route={(to) => play.current?.leave(to)}
          onClose={() => setWeary(false)}
        />
      ) : null}
      <p className="ph4-read" role="status" aria-live="polite">
        {aim && ui.picked ? ui.read : ui.phase === "shoot" ? "枠が影に重なったら、撮ってください" : ""}
      </p>
      {ui.tell ? <Tell4 text={ui.tell} /> : null}
      {ui.name ? <Name4 name={ui.name.name} stars={ui.name.stars} line={ui.name.line} fresh={ui.name.fresh} foot={ui.name.lights?.length ? <Lights4 had={ui.name.lights} now={ui.name.light} /> : null} /> : null}
    </div>
  );
}
