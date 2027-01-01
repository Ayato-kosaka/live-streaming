"use client";

import { useState } from "react";
import Icon from "@/components/ui/IconCore";
import Phrase from "@/components/ui/Phrase";
import {
  TIP_EFFECTS,
  TIP_FX_NONE,
  choosableEffects,
  defaultEffect,
  tipCount,
  type TipEffectId,
  type TipFx,
} from "@/content/tip";
import { quiet } from "./kb";

/**
 * 配信に出る演出を、応援する人が選ぶ欄（決定の記録 0038・0039。#1481）。入力の紙の、メッセージのあとに置く（決定の記録 0162）。
 *
 * **並べるもの・選べるもの・選ばなかったときの演出は、`content/tip.ts` の表と関数だけで決める**
 * （`TIP_EFFECTS`・`choosableEffects`・`defaultEffect`。口の確かめと台帳も同じ表を通る）。ここは数字を1つも持たない。
 *
 * | 見せかた | どうしているか |
 * | --- | --- |
 * | 10個 | 全部並べる。その額で選べるものは押せる（厚み）。まだ選べないものは薄く平らに出し、いくらから選べるかを小さく添える |
 * | 選んだもの | 上の画面で手本の動画を流す。並びの10個は静止画で、動くのは選んだ1つだけ |
 * | 動きを減らす設定 | 手本も静止画にする（動画を置かない） |
 * | 選べるものが無い額 | 画面は空のまま「なし」 |
 * | 「なし」の札 | 並びの先頭。どの額でも押せる。選ぶと演出なしで届く（名前・額・メッセージのアラートは出る。決定の記録 0050） |
 *
 * 画面で仕組みを説明しない（`docs/island-standards.md` §6）。薄い札と額の添え字だけで分かるようにする。
 *
 * 手本（`public/tip/fx/<id>.mp4`・`<id>.webp`）は作業箱で録らず、`.github/workflows/alert_tipfx.yml` の
 * `samples` が本番と同じ描きかた（`app/alertbox/tipfx/effects.ts`）で作る（`tools/sprites/tipfx-sample.mjs`）。
 */
export default function TipFxPick({
  yen,
  effect,
  onPick,
}: {
  /** いま入っている額（読めない・幅の外なら `null`。そのときは全部が薄い） */
  yen: number | null;
  /** いま選ばれている演出（`fxFor` で決めたもの。「なし」は `TIP_FX_NONE`） */
  effect: TipFx | null;
  onPick: (id: TipFx) => void;
}) {
  const can = new Set<TipEffectId>(yen === null ? [] : choosableEffects(yen).map((e) => e.id));
  const on = effect ? TIP_EFFECTS.find((e) => e.id === effect) ?? null : null;
  /* 「なし」が押されている: 自分で選んだとき・その額に演出が無いとき（100〜199 円） */
  const none = yen !== null && !on;
  /* 動きを減らす設定なら、手本も止める（描くときに1回だけ読む） */
  const [still] = useState(quiet);
  return (
    <div className="tip-fx">
      <p className="tip-fx-head" id="tip-fx-head">
        配信に出る演出
      </p>
      <div className="tip-fx-stage">
        <div className="tip-fx-screen" data-fx={on?.id ?? ""}>
          {on &&
            (still ? (
              <img src={stillOf(on.id)} alt="" width={240} height={240} />
            ) : (
              <video
                key={on.id}
                src={clipOf(on.id)}
                poster={stillOf(on.id)}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                disablePictureInPicture
                aria-hidden
              />
            ))}
        </div>
        <p className="tip-fx-now" aria-live="polite">
          {on ? on.name : "なし"}
        </p>
      </div>
      <div className="tip-fx-grid" role="group" aria-labelledby="tip-fx-head">
        <button
          type="button"
          className="tip-fx-tile tip-fx-tile-none"
          data-fx={TIP_FX_NONE}
          disabled={yen === null}
          aria-pressed={none}
          onClick={() => onPick(TIP_FX_NONE)}
        >
          {none && <Icon name="check" size={14} className="tip-fx-on" />}
          <span className="tip-fx-blank" aria-hidden>
            <Icon name="close" size={18} />
          </span>
          <span className="tip-fx-name">なし</span>
        </button>
        {TIP_EFFECTS.map((e) => {
          const ok = can.has(e.id);
          const now = ok && e.id === effect;
          return (
            <button
              key={e.id}
              type="button"
              className="tip-fx-tile"
              data-fx={e.id}
              disabled={!ok}
              aria-pressed={now}
              onClick={() => onPick(e.id)}
            >
              {now && <Icon name="check" size={14} className="tip-fx-on" />}
              <img src={stillOf(e.id)} alt="" width={40} height={40} loading="lazy" decoding="async" />
              <span className="tip-fx-name">
                <Phrase parts={chunks(e.name)} />
                {!ok && (
                  <small className="tip-fx-from">
                    <Phrase parts={[tipCount(e.from), "から"]} />
                  </small>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 名前を折ってよい所で切る（「と」のあと）。札の幅で「オーロラと光の / 精」のように1字だけ落ちないように。
 * 後ろ読みの正規表現は古い Safari で面ごと落ちるので使わない
 */
function chunks(name: string): string[] {
  const i = name.indexOf("と");
  return i > 0 && i < name.length - 1 ? [name.slice(0, i + 1), name.slice(i + 1)] : [name];
}

/** 手本の静止画と動画（`alert_tipfx.yml` の `samples` が作る） */
const stillOf = (id: TipEffectId) => `/tip/fx/${id}.webp`;
const clipOf = (id: TipEffectId) => `/tip/fx/${id}.mp4`;

/**
 * いま選ばれている演出。**自分で選んだもの（`picked`）がその額でも選べればそれ、選べなければその額の既定**
 * （`defaultEffect`。選んでいない人も同じ）。額が読めない・幅の外なら `null`（演出の欄ごと送らない）。
 * 「なし」（`TIP_FX_NONE`）を選んだら、どの額でも「なし」。
 *
 * 選んだものは額が変わっても捨てない: 打っている途中の数（1,500 を打つあいだの 1・15・150）で選び直しにならないように。
 * 選べない額のあいだは既定を出し、選べる額に戻ったら選んだものに戻る
 */
export function fxFor(yen: number | null, picked: TipFx | null): TipFx | null {
  if (yen === null) return null;
  if (picked === TIP_FX_NONE) return TIP_FX_NONE;
  if (picked && choosableEffects(yen).some((e) => e.id === picked)) return picked;
  return defaultEffect(yen);
}
