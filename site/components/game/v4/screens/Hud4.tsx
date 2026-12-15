"use client";

/**
 * **島の上に常に出るもの（HUD）の右上と左下。**（VU-13〜VU-15。置き場は `../hud4.ts` の1か所）
 *
 * - 右上: メニュー・持ち物・デイリー依頼のボタン（メニューと同じアイコン。ラベルはいつも付ける）
 * - 左下: スタミナ（帯と分数）。島の上で常に出す数はこれだけ（近景だけ）
 * - 左上の帯は物語の層、右下の操作は `Isle4.tsx` が描く
 * - 会話と全画面の画面では消す（`hidden`）。赤い点はメニューのボタンだけ（新しく開いた趣味。数を付けない）
 * - デイリー依頼のボタンにも残りの数を出さない（VU-15）
 */

import { forwardRef } from "react";
import { MenuIcon4 } from "../Menu4";
import { HUD4_BUTTONS, HUD4_ICON, HUD4_LABEL, hudButtonTop4, hudVars4, type HudButton4 } from "../hud4";
import { Meter4 } from "../ui/state";
import type { View4 } from "../api4";
import "../ui/ui4.css";
import "./screens4.css";

type Props = {
  view: View4 | null;
  /** 消す（会話・全画面・引きの段の左下） */
  hidden: boolean;
  /** スタミナを出すか（近景だけ） */
  near: boolean;
  /** メニューのボタンの赤い点 */
  dot: boolean;
  menuOpen: boolean;
  onButton: (id: HudButton4) => void;
  /** 物語のいまの手順の目的地の印を付けるボタン（島に行き先を持たない手順。`story/now.ts` の `hudAim`。VU-43） */
  aim?: HudButton4 | null;
};

/** HUD。`ref` はメニューのボタン（メニューを閉じたら焦点をここへ返す） */
const Hud4 = forwardRef<HTMLButtonElement, Props>(function Hud4({ view, hidden, near, dot, menuOpen, onButton, aim = null }, ref) {
  const st = view?.stamina;
  return (
    <div className="h4" hidden={hidden} style={hudVars4()}>
      {HUD4_BUTTONS.map((id) => (
        <button
          key={id}
          ref={id === "menu" ? ref : undefined}
          type="button"
          className="h4-btn"
          data-hud={id}
          data-aim={aim === id ? "1" : undefined}
          style={{ top: `calc(${hudButtonTop4(id)}px + env(safe-area-inset-top))` }}
          aria-expanded={id === "menu" ? menuOpen : undefined}
          aria-describedby={id === "menu" && dot ? "h4-new" : undefined}
          onClick={() => onButton(id)}
        >
          <span className="m4-ico-box">
            {id === "menu" ? (
              <span className="m4-ico h4-menu" style={{ width: 56, height: 56 }} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28">
                  {[5, 12, 19].flatMap((x) => [5, 12, 19].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="currentColor" />))}
                </svg>
              </span>
            ) : (
              <MenuIcon4 k={HUD4_ICON[id]} size={56} />
            )}
            {id === "menu" && dot ? <i className="gm-tile-dot" aria-hidden="true" /> : null}
          </span>
          <span className="h4-cap">{HUD4_LABEL[id]}</span>
        </button>
      ))}
      {dot ? (
        <span className="g-sr" id="h4-new">
          新しいものがあります
        </span>
      ) : null}
      {near && st ? (
        <div className="h4-st" data-hud="stamina" aria-label="スタミナ">
          <span className="h4-st-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path d="M13.5 2 5 13.2h5.6L9.6 22 19 9.8h-5.7z" fill="currentColor" />
            </svg>
          </span>
          <Meter4 n={st.v} need={st.max} label="スタミナ" />
        </div>
      ) : null}
    </div>
  );
});

export default Hud4;
