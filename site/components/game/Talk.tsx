"use client";

/**
 * **住人と話す板（近景だけ。0053 決定5・G-89・interaction.md 4.4）。**
 *
 * ハートピアの会話の形: 下のまん中の白い角丸の板に1言、左上に色の札で名前。話しているあいだは
 * 画面の道具（ジョイスティック・メニュー・島をながめる・帯・決めるボタン）を隠す（島の枠の `data-talk`）。
 * 板を押す・Enter・Space で次の言葉、3言のあとの押しで閉じる。「とじる」でいつでも閉じる。
 *
 * - 名前を出すのは、本人が出してよいと決めた人だけ（`useResidentShow` の名前。D-9・`content/residents.ts`）。
 *   それ以外は「島の住人」。チャンネル名・YouTube の名前を手元の焼き込みから出さない
 * - 絵文字は使わない（G-89）。飾りは SVG の小さな雪の結晶1つ
 * - ページは止めない（G-80）。`aria-modal` は付けず、焦点だけ板へ移す
 */

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { charImg } from "@/lib/charImg";
import { UI } from "@/content/voice";
import { gameSize } from "./art";
import { emit } from "./v4/act/bus";
import { PHRASE_MAX, tagColor, talkPhrases } from "./talk";

export type TalkNow = {
  icon: string;
  /** 出してよい名前。無ければ null（「島の住人」） */
  name: string | null;
  lines: string[];
  /** いま出している言葉の位置 */
  i: number;
};

/** 名前を出さない住人の札の字 */
export const NO_NAME = "島の住人";

export default function Talk({ t, onNext, onClose }: { t: TalkNow; onNext: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  /* 開いたら焦点を板へ（読み上げが名前と言葉を読む）。閉じたあと島へ戻すのは呼ぶ側 */
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  /* 1言ごとに、話す人の声（視聴者さんの住人は鳴らさない。`v4/sound/route.ts`） */
  useEffect(() => emit({ id: "talkLine", who: t.icon }), [t.icon, t.i]);
  const tag = t.name || NO_NAME;
  const style = { "--tag": `var(--gt-c${tagColor(t.icon)})` } as CSSProperties;
  const last = t.i >= t.lines.length - 1;
  /* 話し手の顔（島を歩いている姿と同じ絵）。名前を出さない人でも、絵は島の上に出ているので出す。
     読めなければ畳む（壊れた画像の印を出さない）。レビュー r3 design「誰が話しているかの顔が無い」 */
  const [noFace, setNoFace] = useState<string | null>(null);
  /* 施設の主（`keepers.ts` の npc-）はキャラクターの絵の id ではない。目録（`art.ts`）の主の絵から顔を出す
     （charImg で引くと読めずに畳まれ、顔の無い白い板になっていた。レビュー r6 design） */
  const npc = t.icon.startsWith("npc-");
  const faceSrc = npc ? gameSize(t.icon)?.src ?? "" : charImg(t.icon, 128);
  const face = noFace !== t.icon && !!faceSrc;
  return (
    <div
      className={face ? "gt has-face" : "gt"}
      role="dialog"
      data-layer="chat"
      aria-modal="false"
      aria-labelledby="gt-name"
      aria-describedby="gt-line"
      tabIndex={-1}
      ref={ref}
      data-last={last ? "1" : undefined}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest(".gt-close")) return;
        onNext();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        /* 「とじる」に焦点があるときの Enter は、ボタンの押しに任せる（次へ進めてから閉じない） */
        if ((e.target as HTMLElement).closest(".gt-close")) return;
        e.preventDefault();
        onNext();
      }}
    >
      {face && <img className={npc ? "gt-face is-npc" : "gt-face"} src={faceSrc} alt="" draggable={false} onError={() => setNoFace(t.icon)} />}
      <div className="gt-tag" id="gt-name" style={style}>
        {tag}
      </div>
      {/* 折るのは塊（文節）と塊のあいだだけ（「見るとい／いよ」と語の中で切れていた。受入の審査 2026-12-16）。
          1行に収まらない長い塊だけは、中で折れてよい（はみ出さない） */}
      <p className="gt-line" id="gt-line" aria-live="polite">
        {talkPhrases(t.lines[t.i] ?? "").map((p, k) => (
          <Fragment key={k}>
            {k > 0 && <wbr />}
            <span className={p.length <= PHRASE_MAX ? "gt-ph" : undefined}>{p}</span>
          </Fragment>
        ))}
      </p>
      <svg className="gt-next" viewBox="0 0 16 12" aria-hidden="true">
        <path d="M2 2h12L8 10z" />
      </svg>
      <svg className="gt-deco" viewBox="0 0 24 24" aria-hidden="true">
        <g>
          <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
          <path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.6 10.2l3.4-.9-.9-3.4M20.4 13.8l-3.4.9.9 3.4M3.6 13.8l3.4.9-.9 3.4M20.4 10.2l-3.4-.9.9-3.4" />
        </g>
      </svg>
      <button type="button" className="gt-close" onClick={onClose}>
        {UI.close}
      </button>
    </div>
  );
}
