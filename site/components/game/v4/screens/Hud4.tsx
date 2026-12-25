"use client";

/**
 * **島の上に常に出るもの（HUD）の右上のメニューと、左上のスタミナ。**（VU-13〜VU-15。置き場は `../hud4.ts` の1か所）
 *
 * - 右上: メニューのボタンだけ（ラベルはいつも付ける）。持ち物・デイリー依頼はメニューから開く（オーナー 2026-12-16 #384）。
 *   物語の手順が画面を開く・食べる・身に付ける手順なら、メニューのボタンに目的地の印を付ける（VS-3-1。`story/lead4.ts` の `tileOf4`）
 * - 左上（帯の下の段）: 「島をながめる」の右にスタミナ（帯と分数）。島の上で常に出す数はこれだけ（近景だけ）。押すと持ち物の
 *   料理の札（食べるとスタミナが戻る。VU-32）
 * - 左上の帯は物語の層、見わたすと右下の操作は `Isle4.tsx` が描く
 * - 会話と全画面の画面では消す（`hidden`）。赤い点はメニューのボタンだけ（新しく開いた趣味。数を付けない）。ログインしていない人には、
 *   点の代わりに赤い「ここ」（中のログインの札にも同じ印。`Menu4.tsx`）
 */

import { forwardRef } from "react";
import { HUD4_BUTTONS, HUD4_LABEL, hudButtonTop4, hudVars4, type HudButton4 } from "../hud4";
import { Meter4 } from "../ui/state";
import type { View4 } from "../api4";
import { usePress4 } from "../ui/press4";
import { ISLE_STATE4, isleState4 } from "../signs4";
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
  /** スタミナを押した（持ち物の料理の札を開く） */
  onStamina: () => void;
  /** 物語のいまの手順の目的地の印を付けるボタン（島に行き先を持たない手順。`story/lead4.ts` の `tileOf4`。VU-43） */
  aim?: HudButton4 | null;
  /** ログインしていない人: ログインの入口がメニューの中にあることを、赤い「ここ」で示す（VU-15 の例外。決定の記録 0139） */
  here?: boolean;
};

/** HUD。`ref` はメニューのボタン（メニューを閉じたら焦点をここへ返す） */
const Hud4 = forwardRef<HTMLButtonElement, Props>(function Hud4({ view, hidden, near, dot, menuOpen, onButton, onStamina, aim = null, here = false }, ref) {
  const st = view?.stamina;
  /* 休む場所で休んでいるあいだ、札に「休憩中」を添える（スタミナが戻り始めたことが、どこにも出ていなかった） */
  const now = ISLE_STATE4[isleState4({ read: !!view, why: null, asking: false, restAt: st?.restAt })];
  const mark = now.at === "meter" ? now.mark : null;
  /* 歩きながら、もう片方の指でも押せる（`ui/press4.ts`） */
  const menuPress = usePress4(() => onButton("menu"));
  const stPress = usePress4(onStamina);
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
          aria-describedby={id === "menu" ? (here ? "h4-login" : dot ? "h4-new" : undefined) : undefined}
          {...menuPress}
        >
          <span className="m4-ico-box">
            <span className="m4-ico h4-menu" style={{ width: 56, height: 56 }} aria-hidden="true">
              <svg viewBox="0 0 24 24" width="28" height="28">
                {[5, 12, 19].flatMap((x) => [5, 12, 19].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.6" fill="currentColor" />))}
              </svg>
            </span>
            {here ? <i className="h4-here" aria-hidden="true">ここ</i> : dot ? <i className="gm-tile-dot" aria-hidden="true" /> : null}
          </span>
          <span className="h4-cap">{HUD4_LABEL[id]}</span>
        </button>
      ))}
      {here ? (
        <span className="g-sr" id="h4-login">
          ここからログインできます
        </span>
      ) : null}
      {dot ? (
        <span className="g-sr" id="h4-new">
          新しいものがあります
        </span>
      ) : null}
      {near && st ? (
        <button type="button" className="h4-st" data-hud="stamina" aria-label={`スタミナ ${st.v} / ${st.max}。${mark ? `${mark}。` : ""}持ち物の料理を開く`} {...stPress}>
          <span className="h4-st-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path d="M13.5 2 5 13.2h5.6L9.6 22 19 9.8h-5.7z" fill="currentColor" />
            </svg>
          </span>
          <Meter4 n={st.v} need={st.max} label="スタミナ" />
          {mark ? <b className="h4-st-rest" aria-hidden="true">{mark}</b> : null}
        </button>
      ) : null}
    </div>
  );
});

export default Hud4;
