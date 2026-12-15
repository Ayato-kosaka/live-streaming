"use client";

/**
 * **施設の画面の型（飲食店・塔・ペットの家・ショート編集所）。**（VU-60・VU-7・VU-3）
 *
 * | 部品 | 置き場所 | 使い方 |
 * | --- | --- | --- |
 * | `Front4` | 全画面（`FullScreen4`）の頭。施設のイラストを、地面の影と空の地に立てる | `<Front4 art={src} />` |
 * | `Act4` | 全画面の下に貼り付く操作の段。**強調は1つ**（`main` の1つだけが主役の色）。理由の1行は上に | `<Act4 why="スタミナが足りません"><button className="u4-btn">入る</button></Act4>` |
 * | `TimeLeft4` | 時間で進むもの（編集中の1本）。帯＋「あと12分」。帯は進んだ分 | `<TimeLeft4 from={startedAt} to={endsAt} />` |
 * | `useNow4` | 残りの時間を描き直す時計（見えているあいだだけ） | `const now = useNow4(30_000);` |
 *
 * 色は `ui/ui4.css` の役割の5色だけ。絵が無い施設は枠だけ取る（字で代えない。VU-10）。
 */

import { useEffect, useState, type ReactNode } from "react";
import { left4 } from "./fields4";
import "../../ui/ui4.css";
import "./front4.css";

/**
 * 施設のイラスト（全画面の頭）。
 * @param art 施設の絵（無ければ枠だけ）
 * @param tone 地の色合い（店は夕方の暖色・塔は空・家は庭）
 * @param children 絵の上に重ねるもの（主の人物など）
 */
export function Front4({ art, tone = "day", children }: { art: string | null; tone?: "day" | "sky" | "warm" | "garden"; children?: ReactNode }) {
  return (
    <div className={`fr4 is-${tone}`} aria-hidden="true">
      <span className="fr4-ground" />
      {art ? <img className="fr4-art" src={art} alt="" draggable={false} /> : <span className="fr4-art is-wait" />}
      {children}
    </div>
  );
}

/**
 * 下に貼り付く操作の段。
 * @param why ボタンの上に出す1行（押せない理由など）
 * @param children ボタン（主役は1つ）
 */
export function Act4({ why, children }: { why?: ReactNode; children?: ReactNode }) {
  if (!why && !children) return null;
  return (
    <div className="fr4-act">
      {why ? (
        <p className="fr4-why" role="status">
          {why}
        </p>
      ) : null}
      {children ? <div className="fr4-btns">{children}</div> : null}
    </div>
  );
}

/**
 * 見えているあいだだけ進む時計。
 * @param ms 描き直す間（ミリ秒）
 * @return いまの時刻
 */
export function useNow4(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "hidden") setNow(Date.now());
    };
    const id = window.setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [ms]);
  return now;
}

/**
 * 残りの時間の帯（帯は進んだ分。字は残り）。
 * @param from 始めた時刻
 * @param to 終わる時刻
 * @param now いま
 * @param label 読み上げの名前
 */
export function TimeLeft4({ from, to, now, label }: { from: number; to: number; now: number; label?: string }) {
  const span = Math.max(1, to - from);
  const pct = Math.round(Math.min(1, Math.max(0, (now - from) / span)) * 100);
  return (
    <div className="fr4-time" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <span className="u4-meter-bar" aria-hidden="true">
        <i style={{ width: `${pct}%` }} />
      </span>
      <b className="fr4-time-n">{left4(to - now)}</b>
    </div>
  );
}
