"use client";

/**
 * **メニューの下の段の「音」。**（`docs/island-game-v4-screens.md` 17章。`Menu4.tsx` の `m4-links` のすぐ下に1行で差し込む）
 *
 * - 左の「音を消す」は、メニューを開いた最初の面に出す。**1回押せば全部消える**（もう1枚開かせない）
 * - 右の「音の大きさ」を押すと、その下に3本のつまみが出る。消していても動かせる（動かした値で、次に音を出したとき鳴る）
 * - 曲も節もまだ流していないあいだは、「音楽」のつまみを出さない（`mix.ts` の `PLAY_MUSIC`。動かしても何も変わらないため）
 */

import { useId, useState, useSyncExternalStore, type CSSProperties } from "react";
import { PLAY_MUSIC } from "./mix";
import { onSound, setSound, SOUND0, soundNow, type Kind } from "./store";
import { openSound } from "./tap";
import "./sound4.css";

const BARS: readonly { k: Kind; label: string }[] = [
  ...(PLAY_MUSIC.music || PLAY_MUSIC.jingle ? [{ k: "music" as const, label: "音楽" }] : []),
  { k: "amb", label: "まわりの音" },
  { k: "voice", label: "声" },
];

function Speaker({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
      <path d="M4 9.2h3.6L12.4 5v14l-4.8-4.2H4z" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path
        d={off ? "M16 9.5l5 5M21 9.5l-5 5" : "M15.8 9.2a4 4 0 0 1 0 5.6M18.6 6.8a7.6 7.6 0 0 1 0 10.4"}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function SoundRow4() {
  const set = useSyncExternalStore(onSound, soundNow, () => SOUND0);
  const [open, setOpen] = useState(false);
  const id = useId();
  const flip = () => {
    setSound({ off: !set.off });
    /* 出すときは、押したこの操作の中で口を開く（端末は、人が触った操作の中でしか音を許さない） */
    if (set.off) openSound();
  };
  return (
    <div className="snd4" role="group" aria-label="音">
      <div className="snd4-row">
        <button type="button" className="snd4-btn" data-sound={set.off ? "off" : "on"} data-snd="press" onClick={flip}>
          <Speaker off={set.off} />
          <span>{set.off ? "音を出す" : "音を消す"}</span>
        </button>
        <button type="button" className="snd4-btn is-more" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          <span>音の大きさ</span>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path d={open ? "M5 15l7-7 7 7" : "M5 9l7 7 7-7"} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {open ? (
        <div className="snd4-bars" id={id}>
          {BARS.map(({ k, label }) => (
            <label key={k} className="snd4-bar" data-snd="none">
              <span>{label}</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={set[k]}
                style={{ "--v": `${set[k]}%` } as CSSProperties}
                onChange={(e) => setSound({ [k]: Number(e.currentTarget.value) })}
              />
              <b>{set[k]}</b>
            </label>
          ))}
        </div>
      ) : null}
    </div>
  );
}
