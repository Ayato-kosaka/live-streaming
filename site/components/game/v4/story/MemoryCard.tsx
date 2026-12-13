"use client";

/**
 * **思い出の場面**（VS-4）。写真・配信の日・場所・本人の一言と、配信のその時刻へのリンクを出す。
 * 写真（配信の画面から撮った1枚。`Memory.photo`）の上に再生の印を重ね、押したときだけ、その時刻から
 * `youtube-nocookie` の埋め込みに差し替える（開いただけで YouTube の束を取りに行かない。
 * `components/guidebook/ShortPlayer.tsx` と同じ手）。写真の無い場面は、時刻の札だけを出す。読み飛ばせる（「とじる」）。
 *
 * 写真の枠は 16:9 で先に場所を取る（`.st4-mem-frame` の `aspect-ratio`。`<img>` にも `width`・`height`）ので、
 * 写真の読み込みが遅くても、下の字が跳ねない。
 *
 * **チャットのコメントは出さない**（U-S1 が未決。台本にも持たない）。
 */

import { useState } from "react";
import { Say } from "./Talk";
import { dateLabel, MEMORY_PHOTO, memoryHref, timeLabel, type Memory } from "./script";

type Props = {
  m: Memory;
  busy: boolean;
  onDone: () => void;
};

export default function MemoryCard({ m, busy, onDone }: Props) {
  const [play, setPlay] = useState(false);
  return (
    <div className="st4-memwrap">
      {m.lead ? <Say line={m.lead} /> : null}
      <figure className="st4-mem">
        <div className="st4-mem-frame">
          {play ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${m.video}?start=${m.at}&autoplay=1&rel=0&playsinline=1`}
              title={m.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button type="button" className={m.photo ? "st4-mem-play has-photo" : "st4-mem-play"} onClick={() => setPlay(true)}>
              {m.photo ? (
                <img className="st4-mem-photo" src={m.photo} alt="" width={MEMORY_PHOTO.w} height={MEMORY_PHOTO.h} decoding="async" />
              ) : null}
              <svg width="56" height="56" viewBox="0 0 24 24" aria-hidden>
                <circle cx="12" cy="12" r="11" fill="url(#gv4-gold)" stroke="#7a5a26" strokeWidth="1.4" />
                <path d="M10 7.6v8.8l6.6-4.4z" fill="#5b3f15" />
              </svg>
              <span>{timeLabel(m.at)} からの場面を見る</span>
            </button>
          )}
        </div>
        <figcaption className="st4-mem-cap">
          <p className="st4-mem-date">{dateLabel(m.date)}・{m.place}</p>
          <p className="st4-mem-title">{m.title}</p>
          {m.quotes.map((q) => (
            <p key={q} className="st4-quote">「{q}」</p>
          ))}
          {m.note ? <p className="lv4-sub">（{m.note}）</p> : null}
          <ul className="st4-links">
            <li>
              <a href={memoryHref(m)} target="_blank" rel="noopener noreferrer">YouTube で配信のこの場面を見る</a>
            </li>
            {(m.links ?? []).map((l) => (
              <li key={l.href}>
                {l.href.startsWith("/") ? (
                  <a href={l.href}>{l.label}</a>
                ) : (
                  <a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
                )}
              </li>
            ))}
          </ul>
        </figcaption>
      </figure>
      <div className="lv4-row st4-end">
        <button type="button" className="lv4-btn is-gold" disabled={busy} onClick={onDone}>とじる</button>
      </div>
    </div>
  );
}
