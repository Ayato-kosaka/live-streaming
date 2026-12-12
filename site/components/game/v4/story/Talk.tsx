"use client";

/**
 * **物語の会話の板**（VS-2）。NPC からは話しかけない。「（名前）と話す」を押すと板が開き、
 * 台詞を1行ずつ出す（1回3行まで）。最後の行で「とじる」を押すと、話した手順を送る。
 *
 * 絵の無い NPC（タカシおじさん・シェフおじ・子猫）は、名前の札だけ出す。
 */

import { useState } from "react";
import { NPCS, type Line, type Who } from "./script";

/** NPC の顔（絵が無ければ、頭の1字の札） */
export function Face({ who }: { who: Who }) {
  const npc = NPCS[who];
  return npc.art ? (
    <img className="st4-face" src={npc.art} alt="" width={56} height={72} />
  ) : (
    <span className="st4-face is-tag" style={{ background: npc.color }} aria-hidden="true">{npc.name.slice(0, 1)}</span>
  );
}

/** NPC の一言（顔・名前の札・吹き出し） */
export function Say({ line, children }: { line: Line; children?: React.ReactNode }) {
  const npc = NPCS[line.who];
  return (
    <div className="st4-say">
      <Face who={line.who} />
      <div className="st4-bubble">
        <b className="st4-name" style={{ background: npc.color }}>{npc.name}</b>
        <p>{line.text}</p>
        {children}
      </div>
    </div>
  );
}

type Props = {
  who: Who;
  lines: readonly Line[];
  busy: boolean;
  onDone: () => void;
};

export default function Talk({ who, lines, busy, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  const npc = NPCS[who];
  if (!open) {
    return (
      <button type="button" className="lv4-btn is-gold st4-go" onClick={() => setOpen(true)}>
        {npc.name}と話す
      </button>
    );
  }
  const last = i >= lines.length - 1;
  return (
    <div className="st4-board" role="dialog" aria-label={`${npc.name}と話す`}>
      <div className="st4-say">
        <Face who={who} />
        <div className="st4-bubble">
          <b className="st4-name" style={{ background: npc.color }}>{npc.name}</b>
          {lines.slice(0, i + 1).map((l, k) => (
            <p key={k} className={k === i ? "is-new" : ""}>{l.text}</p>
          ))}
        </div>
      </div>
      <div className="lv4-row st4-end">
        <button type="button" className="lv4-btn is-gold" disabled={busy} onClick={() => (last ? onDone() : setI(i + 1))}>
          {last ? "とじる" : "つぎへ"}
        </button>
      </div>
    </div>
  );
}
