"use client";

/**
 * **アルバムの中身**（板の枠は `AlbumDoor4.tsx` が持つ。VS-4-1。メニューの下の「アルバム」から開く、世界を残す板）。
 *
 * 物語で済ませた手順の思い出を、物語ごとに貼る（`momentPack.ts` の `albumOf`。進みから組むので、前から進めていた人にも
 * 過ぎた分が貼ってある）。いま進めている物語は、これから貼る所を点線の枠で見せる。押すと1枚を大きく出す。
 */

import { useEffect, useMemo, useState } from "react";
import type { View4 } from "../api4";
import { InnerBack4 } from "../ui/inner4";
import { albumOf, type Page4 } from "./momentPack";
import { memoryThumb } from "./memoryArt";
import { DateStamp } from "./Moment4";
import { dateLabel, memoryHref, timeLabel } from "./script";
import { Ph4 } from "../ui/phrase4";
import { backTo4 } from "../terms4";
import "./moment4.css";

const artOf = (p: Page4) => p.photo ?? memoryThumb(p.video) ?? "/tip/bird-s.webp";

export default function Album4({ view }: { view: View4 }) {
  const chapters = useMemo(() => albumOf(view.story ?? null), [view.story]);
  const all = useMemo(() => chapters.flatMap((c) => c.pages), [chapters]);
  const [at, setAt] = useState<number | null>(null);
  const one = at === null ? null : (all[at] ?? null);
  /* 1枚を開いた・閉じたら、板の頭へ戻す */
  useEffect(() => {
    document.querySelector('[data-panel="album"] .u4-body')?.scrollTo({ top: 0 });
  }, [at]);
  return (
    <>
      {one && at !== null ? (
        <div className="st4-al-one">
          <InnerBack4 onClose={() => setAt(null)} />
          <div className="st4-mo-print" data-see="game_memory">
            <img src={artOf(one)} alt="" width={640} height={512} decoding="async" referrerPolicy="no-referrer" />
            <DateStamp date={one.date} />
          </div>
          <div className="st4-mo-body">
            <p className="st4-mo-date"><span className="g-sr">{dateLabel(one.date)}・</span>{one.place}</p>
            <h3 className="st4-mo-title"><Ph4 t={one.title} /></h3>
            {one.text.map((t) => (
              <p key={t} className="st4-mo-text"><Ph4 t={t} /></p>
            ))}
            {one.quotes.map((q) => (
              <p key={q} className="st4-mo-quote"><Ph4 t={`「${q}」`} /></p>
            ))}
          </div>
          <p className="st4-mo-foot">
            <a href={memoryHref(one)} target="_blank" rel="noopener noreferrer">配信で見る（{timeLabel(one.at)}）</a>
          </p>
          <div className="st4-al-nav">
            <button type="button" className="u4-btn is-sub" data-quick4="" disabled={at === 0} onClick={() => setAt(at - 1)}>前の1枚</button>
            <button type="button" className="u4-btn is-sub" data-quick4="" disabled={at === all.length - 1} onClick={() => setAt(at + 1)}>次の1枚</button>
          </div>
          <button type="button" className="u4-btn" onClick={() => setAt(null)}>{backTo4("一覧")}</button>
        </div>
      ) : chapters.length ? (
        chapters.map((c, ci) => (
          <section key={c.id} className="st4-al-ch">
            <h3>
              {c.label}
              <small>{c.pages.length}{c.left ? `／${c.pages.length + c.left}` : ""}枚</small>
            </h3>
            <ul className="st4-al-grid">
              {c.pages.map((p, pi) => (
                <li key={p.step}>
                  <button type="button" className="st4-al-item" onClick={() => setAt(all.indexOf(p))}>
                    <img src={artOf(p)} alt="" width={640} height={512} loading={ci === 0 && pi < 6 ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" />
                    <b><Ph4 t={p.title} /></b>
                    <small>{dateLabel(p.date)}</small>
                  </button>
                </li>
              ))}
              {c.left ? (
                <li aria-hidden="true">
                  <span className="st4-al-none">＋{c.left}</span>
                </li>
              ) : null}
            </ul>
          </section>
        ))
      ) : (
        <div className="st4-al-zero">
          <ul className="st4-al-grid" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <li key={i}>
                <span className="st4-al-none" />
              </li>
            ))}
          </ul>
          <p>物語を進めると、あやとの旅の写真が<br />ここに増えていきます。</p>
        </div>
      )}
    </>
  );
}
