"use client";

/**
 * **落ちたときの1枚。** 島の絵の上に案内鳥が立ち、「ひらきなおす」1つで戻れる。（決定の記録 0113）
 *
 * 面が落ちたとき（`app/error.tsx`・`app/global-error.tsx`）と、歩く画面が開けなかったとき（`components/game/GameLive.tsx`）が
 * 同じこれを出す。前は、面が落ちると Next.js の白地に英語の1行、歩く画面が開けないと無地の1枚だった。
 *
 * - 配り直されて古くなった画面が落ちたのなら、見せる前に新しい版へ替える（`lib/fresh.ts` の `renew`。版1つにつき1回）
 * - 続けて落ちる人には、ほかの面へ出る道も出す（同じ所を開き直し続けさせない）
 * - **島の CSS が読めていなくても形になるように、見た目は字の中に書く**（`global-error` は `<html>` ごと替わる）。
 *   絵が読めなければ、海の色の地に紙だけが残る
 */

import { zOf4 } from "@/components/game/v4/ui/strata4";
import { useEffect, useState, type CSSProperties } from "react";
import { COVER_ART } from "@/components/game/cover.gen";
import { checkStale, renew, reopen } from "@/lib/fresh";

/** 続けて落ちたのを数える鍵と、続けてとみなす長さ */
const FALL_KEY = "ayato-fresh:fall";
const FALL_MS = 10 * 60_000;

/** この端末で、続けて何回目に落ちたか（控えられなければ1回目として扱う） */
function fallCount(): number {
  try {
    const was = JSON.parse(window.sessionStorage.getItem(FALL_KEY) || "null") as { n: number; t: number } | null;
    const n = was && Date.now() - was.t < FALL_MS ? was.n + 1 : 1;
    window.sessionStorage.setItem(FALL_KEY, JSON.stringify({ n, t: Date.now() }));
    return n;
  } catch {
    return 1;
  }
}

/** 表紙の止まった1枚（島の定義の束を連れてこないように、道はここで組む） */
const posterSrc = (kind: "phone" | "wide") => `/game/poster/balkans-${kind}.webp?v=${COVER_ART.v}`;

const INK = "#5b3a15";
const box: CSSProperties = {
  position: "fixed",
  inset: 0,
  zIndex: zOf4("safe"),
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  padding: "24px 18px calc(32px + env(safe-area-inset-bottom))",
  background: "#3aa8c8",
  color: INK,
  fontFamily: '"Maru Island", ui-rounded, "Hiragino Maru Gothic ProN", "Hiragino Sans", "Noto Sans JP", sans-serif',
  overflow: "hidden",
};

/** 折れてよいのは `|` の所だけ（狭い画面で「ひら／けません」と割らない） */
function Phrases({ text }: { text: string }) {
  return text.split("|").map((t) => (
    <span key={t} style={{ display: "inline-block" }}>
      {t}
    </span>
  ));
}

export default function Fallen({ title = "島を、うまく|ひらけませんでした", walk = false }: { title?: string; walk?: boolean }) {
  /** 新しい版が出ていないかを見ているあいだ（すぐ終わる。古い画面なら、このまま読み直しが始まる） */
  const [look, setLook] = useState(true);
  const [times, setTimes] = useState(1);
  useEffect(() => {
    let alive = true;
    setTimes(fallCount());
    void checkStale(0).then((old) => {
      if (old && renew(walk)) return;
      if (alive) setLook(false);
    });
    return () => {
      alive = false;
    };
    /* 出たときに1回だけ見る */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section role="alert" aria-busy={look || undefined} data-fallen={look ? "look" : "down"} style={box}>
      <picture aria-hidden="true">
        <source media="(min-width: 431px)" srcSet={posterSrc("wide")} />
        <img
          src={posterSrc("phone")}
          alt=""
          draggable={false}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 58%" }}
        />
      </picture>
      <div
        style={{
          position: "relative",
          width: "min(100%, 400px)",
          padding: "30px 22px 24px",
          borderRadius: 28,
          border: "3px solid #c98a3c",
          background: "#fffae8",
          boxShadow: "0 6px 0 #a86115, 0 18px 36px rgba(20, 50, 70, .35)",
          textAlign: "center",
        }}
      >
        <img
          src="/tip/bird-receive.webp"
          alt=""
          width={104}
          height={106}
          draggable={false}
          style={{ position: "absolute", left: "50%", top: -84, marginLeft: -52, filter: "drop-shadow(0 4px 3px rgba(60, 40, 10, .28))" }}
        />
        {look ? (
          <p style={{ margin: "6px 0 4px", fontSize: 18, fontWeight: 900, lineHeight: 1.7 }}>島をひらいています…</p>
        ) : (
          <>
            <h1 style={{ margin: "4px 0 6px", fontSize: 19, fontWeight: 900, lineHeight: 1.6, textWrap: "balance" }}>
              <Phrases text={title} />
            </h1>
            <p style={{ margin: "0 0 18px", fontSize: 15, fontWeight: 700, lineHeight: 1.7, textWrap: "balance" }}>
              <Phrases
                text={
                  times > 1
                    ? "つづくときは、|少し時間をおいてから|来てみてください。"
                    : walk
                      ? "ひらきなおすと、|つづきから遊べます。"
                      : "もう一度ひらくと、|直ることがあります。"
                }
              />
            </p>
            <button
              type="button"
              onClick={() => reopen(walk)}
              style={{
                display: "block",
                width: "100%",
                minHeight: 54,
                borderRadius: 999,
                border: `2.5px solid ${INK}`,
                background: "#ffd34d",
                boxShadow: "0 4px 0 #c98a1d",
                color: INK,
                font: "inherit",
                fontSize: 18,
                fontWeight: 900,
                cursor: "pointer",
              }}
            >
              ひらきなおす
            </button>
            {times > 1 ? (
              /* ページごと移る（落ちた画面の続きで面を差し替えない） */
              <a href={walk ? "/" : "/all"} style={{ display: "inline-block", marginTop: 14, padding: "10px 14px", color: INK, fontSize: 15, fontWeight: 800 }}>
                {walk ? "島の入口にもどる" : "島のなかの、ほかの所へ"}
              </a>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
