"use client";

/**
 * **物語の会話の板**（VU-40・VU-41・VS-2）。
 *
 * - 画面の下に出す板。名前の札と顔のイラストを必ず出す。**顔は人物の表 1つ（`site/public/game/art.json` の行と、その
 *   `face` の切り出し）から引く**（VU-11）。台本（`script.ts` の `NPCS`）は鍵だけを持つ。表に行がまだ無い人物は、
 *   同じ大きさの枠だけを取っておき、名前の頭文字や字で代えない（VU-10）
 * - 本文は1ページ3行まで・16px 以上。強調は1色で、台本の `em` の語だけ（初めて出る固有名詞と場所の名前）
 * - 字は1字ずつ出す。**出ている途中に押すと全文、全文が出ているときに押すと次へ**。右上の「スキップ」はいつも同じ位置
 *   （押すと最後まで飛ばして手順を送る。物語の進みは失わない）
 * - 動きを減らす設定の人には、はじめから全文を出す
 */

import { useEffect, useState, type ReactNode } from "react";
import { gameSize } from "../../art";
import { useReading4 } from "../ui/layer4";
import { ISLE_WORDS, NPCS, type Line, type Who } from "./script";

/** 人物の表の1行のうち、顔を切り出すのに読む所（`face` は [左, 上, 一辺]。元の絵の px） */
type FaceRow = { src: string; w: number; h: number; face?: readonly [number, number, number] };

/**
 * 人物の顔の切り出し（人物の表に行と `face` が無ければ null）。
 * @param who 話す人
 * @return 絵と切り出し
 */
export function faceOf(who: Who): { src: string; w: number; h: number; box: readonly [number, number, number] } | null {
  const row = gameSize(NPCS[who].art) as FaceRow | null;
  if (!row?.src || !row.face) return null;
  return { src: row.src, w: row.w, h: row.h, box: row.face };
}

/** NPC の顔（人物の表から切り出す。行が無ければ、同じ大きさの枠だけ） */
export function Face({ who, size = 56 }: { who: Who; size?: number }) {
  const f = faceOf(who);
  if (!f) return <span className="st4-face is-wait" style={{ width: size, height: size }} aria-hidden="true" />;
  const k = size / f.box[2];
  return (
    <span className="st4-face" style={{ width: size, height: size }} aria-hidden="true">
      <img
        src={f.src}
        alt=""
        width={Math.round(f.w * k)}
        height={Math.round(f.h * k)}
        style={{ left: Math.round(-f.box[0] * k), top: Math.round(-f.box[1] * k) }}
        draggable={false}
      />
    </span>
  );
}

/**
 * 台詞の字を、強調の語（`em`）で切って並べる。`upto` 字までだけ出す（1字ずつ出すとき）。
 * @param line 台詞
 * @param upto 出す字の数（省くと全部）
 * @return 字と強調
 */
export function Words({ line, upto }: { line: Line; upto?: number }) {
  const parts = splitEm(line.text, line.em ?? []);
  const out: ReactNode[] = [];
  let left = upto ?? line.text.length;
  for (const [i, p] of parts.entries()) {
    if (left <= 0) break;
    const t = p.text.slice(0, left);
    left -= t.length;
    out.push(p.em ? <em key={i} className="st4-em">{t}</em> : <span key={i}>{t}</span>);
  }
  return <>{out}</>;
}

/**
 * 字を強調の語で切る（語が重なるときは、先に出るほう）。
 * @param text 字
 * @param em 強調の語
 * @return 切れ端
 */
export function splitEm(text: string, em: readonly string[]): { text: string; em: boolean }[] {
  const out: { text: string; em: boolean }[] = [];
  let at = 0;
  while (at < text.length) {
    let best = -1;
    let word = "";
    for (const w of em) {
      const i = w ? text.indexOf(w, at) : -1;
      if (i >= 0 && (best < 0 || i < best)) {
        best = i;
        word = w;
      }
    }
    if (best < 0) {
      out.push({ text: text.slice(at), em: false });
      break;
    }
    if (best > at) out.push({ text: text.slice(at, best), em: false });
    out.push({ text: word, em: true });
    at = best + word.length;
  }
  return out;
}

/** NPC の一言（顔・名前の札・吹き出し）。思い出の場面・物語の操作・初めて起きたときの1行が使う */
export function Say({ line, children }: { line: Line; children?: ReactNode }) {
  const npc = NPCS[line.who];
  return (
    <div className="st4-say">
      <Face who={line.who} />
      <div className="st4-bubble">
        <b className="st4-name" style={{ background: npc.color }}>{npc.name}</b>
        <p>
          <Words line={line} />
        </p>
        {children}
      </div>
    </div>
  );
}

/** 1字を出す間（ミリ秒） */
const TYPE_MS = 32;

/** 動きを減らす設定か */
const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/**
 * **会話の板の中身**（VU-40）。1ページ＝台詞1行（3行まで）。字は1字ずつ出す。
 * 板を押す: 途中なら全文・全文なら `onNext`。右上の「スキップ」: `onSkip`。最後のページに `end` を渡すと、
 * 「次へ」の印の代わりにその押せるもの（あいさつの最後の「閉じる」など）を出す。
 */
export function TalkPage({ line, busy, onNext, onSkip, end }: {
  line: Line;
  busy: boolean;
  onNext: () => void;
  onSkip: (() => void) | null;
  end?: ReactNode;
}) {
  useReading4();
  const npc = NPCS[line.who];
  const len = line.text.length;
  const [n, setN] = useState(() => (reducedMotion() ? len : 0));
  useEffect(() => {
    if (n >= len) return;
    const t = window.setTimeout(() => setN((x) => Math.min(len, x + 1)), TYPE_MS);
    return () => window.clearTimeout(t);
  }, [n, len]);
  const full = n >= len;
  const press = () => {
    if (!full) return setN(len);
    if (!end && !busy) onNext();
  };
  return (
    <div className="st4-talk">
      <div className="st4-talk-head">
        <Face who={line.who} size={72} />
        <b className="st4-name" style={{ background: npc.color }}>{npc.name}</b>
        {onSkip ? (
          <button type="button" className="st4-skip" disabled={busy} onClick={onSkip}>
            {ISLE_WORDS.skip}
          </button>
        ) : null}
      </div>
      {/* 本文の箱そのものが押せるもの（Enter・Space でも押せるよう、板の金のボタンとして数える） */}
      <button type="button" className="st4-talk-text is-gold" onClick={press} aria-label={full ? ISLE_WORDS.next : line.text}>
        <span className="st4-talk-words">
          <Words line={line} upto={n} />
        </span>
        {full && !end ? <span className="st4-talk-more" aria-hidden="true" /> : null}
      </button>
      {full && end ? <div className="st4-talk-end">{end}</div> : null}
    </div>
  );
}

type Props = {
  who: Who;
  lines: readonly Line[];
  busy: boolean;
  onDone: () => void;
};

/** 確かめ台（`StoryBench.tsx`）の会話の板。「話す」を押すと開き、最後のページで手順を送る */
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
      <TalkPage key={i} line={lines[i]} busy={busy} onNext={() => (last ? onDone() : setI(i + 1))} onSkip={onDone} />
    </div>
  );
}
