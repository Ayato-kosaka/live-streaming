"use client";

/**
 * **思い出の場面**（VS-4）。写真・配信の日・場所・本人の一言と、配信のその時刻へのリンクを出す。
 * 画（`memoryArt.ts` の並び: 島のカードの写真・配信の画面の1枚 `Memory.photo` → その配信の YouTube の画 →
 * 配信の題の入った絵）の上に再生の印を重ね、押したときだけ、その時刻から `youtube-nocookie` の埋め込みに差し替える
 * （開いただけで YouTube の束を取りに行かない。画は `i.ytimg.com` の1枚だけ。`components/guidebook/ShortPlayer.tsx`
 * と同じ手）。読めない画は次の画に替え、最後は題の絵にする（灰色の再生の印だけの枠にしない。#384 ⑦）。
 * 読み飛ばせる（「とじる」）。
 *
 * 写真の枠は 16:9 で先に場所を取る（`.st4-mem-frame` の `aspect-ratio`。`<img>` にも `width`・`height`）ので、
 * 写真の読み込みが遅くても、下の字が跳ねない。
 *
 * **縦の配信は縦の枠（9:16）で、左右の黒い帯なしで見せる。** 縦の配信の YouTube の画（4:3）は、まん中に縦の画、左右に黒い帯が
 * 付く。前は 16:9 の枠いっぱいに敷いて、帯がそのまま見えた。開いたときに同じ画を CORS で1枚読み（`i.ytimg.com` は
 * `access-control-allow-origin: *`。2026-12-16 に確かめた）、左右が黒い帯なら（`memoryArt.ts` の `pillarboxed`）、枠を縦にして
 * 画をまん中で切って敷く（帯の外だけが残る）。押したあとの埋め込みも同じ縦の枠。読めなければ 16:9 のまま。
 *
 * **チャットのコメントは出さない**（U-S1 が未決。台本にも持たない）。
 */

import { useEffect, useState, type SyntheticEvent } from "react";
import { memoryArts, memoryThumb, pillarboxed, THUMB_MIN_W } from "./memoryArt";
import { Say } from "./Talk";
import { useReading4 } from "../ui/layer4";
import { Ph4 } from "../ui/phrase4";
import { useTapGuard } from "./tapGuard";
import { dateLabel, MEMORY_PHOTO, memoryHref, timeLabel, type Memory } from "./script";
import "./memory4.css";

type Props = {
  m: Memory;
  busy: boolean;
  onDone: () => void;
};

export default function MemoryCard({ m, busy, onDone }: Props) {
  const [play, setPlay] = useState(false);
  /* 開いているあいだ、行動の知らせ（コイン・経験値）は待つ（題と一言の真上に重なって読めなかった） */
  useReading4();
  /* 前の板のボタンを続けて押していた指で、見る前に閉じない（`Moment4.tsx` と同じ） */
  const tap = useTapGuard();
  /* いま試している画（読めなければ次へ。最後の題の絵は読み込みが無い） */
  const arts = memoryArts(m);
  const [at, setAt] = useState(0);
  const art = arts[Math.min(at, arts.length - 1)];
  const next = () => setAt((i) => Math.min(i + 1, arts.length - 1));
  const loaded = (e: SyntheticEvent<HTMLImageElement>) => {
    if (art.kind === "thumb" && e.currentTarget.naturalWidth < THUMB_MIN_W) next();
  };
  /* 縦の配信か（その配信の YouTube の画の左右が黒い帯か）。画を縮めて画素を読む。読めなければ横のまま */
  const [tall, setTall] = useState(false);
  useEffect(() => {
    const src = memoryThumb(m.video);
    if (!src) return;
    let live = true;
    const probe = new Image();
    probe.crossOrigin = "anonymous";
    probe.referrerPolicy = "no-referrer";
    probe.onload = () => {
      if (!live || probe.naturalWidth < THUMB_MIN_W) return;
      try {
        const c = document.createElement("canvas");
        c.width = 48;
        c.height = 36;
        const g = c.getContext("2d", { willReadFrequently: true });
        if (!g) return;
        g.drawImage(probe, 0, 0, c.width, c.height);
        if (pillarboxed(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)) setTall(true);
      } catch {
        /* 画素を読めない（CORS を許さない返事）ときは横の枠のまま */
      }
    };
    probe.src = src;
    return () => {
      live = false;
      probe.onload = null;
    };
  }, [m.video]);
  /* 縦の枠にするのは、YouTube の画と、押したあとの埋め込みだけ（写真と題の絵は 16:9 のまま） */
  const tallFrame = tall && (play || art.kind === "thumb");
  return (
    <div className="st4-memwrap">
      {m.lead ? <Say line={m.lead} /> : null}
      <figure className="st4-mem">
        <div className="st4-mem-frame" data-tall={tallFrame ? "1" : undefined}>
          {play ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${m.video}?start=${m.at}&autoplay=1&rel=0&playsinline=1`}
              title={m.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button type="button" className={`st4-mem-play has-photo is-${art.kind}`} data-art={art.kind} onClick={() => setPlay(true)}>
              {art.kind === "photo" && m.photo ? (
                <img className="st4-mem-photo" src={m.photo} alt="" width={MEMORY_PHOTO.w} height={MEMORY_PHOTO.h} decoding="async" onError={next} />
              ) : art.kind === "thumb" ? (
                <img
                  key={art.src}
                  className="st4-mem-photo is-thumb"
                  src={art.src}
                  alt=""
                  width={480}
                  height={360}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onLoad={loaded}
                  onError={next}
                />
              ) : (
                <span className="st4-mem-titleart" aria-hidden="true">
                  <img src="/tip/bird-s.webp" alt="" width={44} height={44} />
                  <b><Ph4 t={m.title} /></b>
                  <small>
                    {dateLabel(m.date)}の配信
                  </small>
                </span>
              )}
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
          <p className="st4-mem-title"><Ph4 t={m.title} /></p>
          {m.quotes.map((q) => (
            <p key={q} className="st4-quote"><Ph4 t={`「${q}」`} /></p>
          ))}
          {m.note ? <p className="lv4-sub"><Ph4 t={`（${m.note}）`} /></p> : null}
          <ul className="st4-links">
            <li>
              <a href={memoryHref(m)} target="_blank" rel="noopener noreferrer">YouTube で配信のこの場面を見る</a>
            </li>
            {(m.links ?? []).map((l) => (
              <li key={l.href}>
                {l.href.startsWith("/") ? (
                  <a href={l.href} target="_blank" rel="noopener">{l.label}</a>
                ) : (
                  <a href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>
                )}
              </li>
            ))}
          </ul>
        </figcaption>
      </figure>
      <div className="lv4-row st4-end">
        <button type="button" className="lv4-btn is-gold" disabled={busy} onClick={() => tap() && onDone()}>とじる</button>
      </div>
    </div>
  );
}
