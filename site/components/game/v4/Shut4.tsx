"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { Modal4 } from "./ui/modal4";
import { zOf4 } from "./ui/strata4";
import { TERMS4 } from "./terms4";

const paper = { border: "3px solid #c98a3c", borderRadius: 26, background: "#fffae8", boxShadow: "0 5px 0 #a86115, 0 16px 32px rgba(20,50,70,.3)" } as const;
const pill = { minHeight: 52, padding: "0 20px", borderRadius: 999, border: "2.5px solid #5b3a15", color: "#5b3a15", font: "inherit", fontSize: 17, fontWeight: 900, cursor: "pointer" } as const;

/**
 * 歩いている途中で、開いた板が落ちたときの1枚。板は画面いっぱいや島の上に出るので、置き場に字を残すだけだと島の後ろに
 * 隠れて「押しても何も起きない」になる。重なりのいちばん上の段（`ui/strata4.ts` の `safe`）に出して、島へ戻る道（端末の「戻る」と同じ。板の段を1つ閉じる）と、
 * 開き直す道を置く。島の CSS に頼らない
 */
export function Shut4({ name }: { name: string }) {
  const [weak, setWeak] = useState(false);
  return createPortal(
    <div role="alertdialog" aria-modal="true" aria-label={name} data-shut={name} style={{ position: "fixed", inset: 0, zIndex: zOf4("safe"), display: "grid", placeItems: "center", padding: 20, background: "rgba(24, 58, 74, .55)", color: "#5b3a15" }}>
      <Modal4 kind="sheet" />
      <div style={{ ...paper, position: "relative", width: "min(100%, 360px)", padding: "34px 20px 22px", textAlign: "center" }}>
        <img src="/tip/bird-receive.webp" alt="" width={92} height={94} draggable={false} style={{ position: "absolute", left: "50%", top: -72, marginLeft: -46 }} />
        <p style={{ margin: "4px 0 18px", fontSize: 17, fontWeight: 900, lineHeight: 1.7 }}>
          {weak ? "電波が弱いようです。つながったら、もういちど押してね。" : `${name}を、いま開けませんでした。`}
        </p>
        <div style={{ display: "grid", gap: 12 }}>
          <button type="button" style={{ ...pill, background: "#ffd34d", boxShadow: "0 4px 0 #c98a1d" }} onClick={() => window.history.back()}>
            {TERMS4.home}
          </button>
          <button
            type="button"
            style={{ ...pill, background: "#fff", boxShadow: "0 4px 0 #d8c39a" }}
            onClick={() => {
              const u = new URL(window.location.href);
              u.searchParams.set("walk", "1");
              /* 電波が切れているまま読み直すと、ブラウザの誤りの画面になって島ごと失う。届くと分かってから読み直す */
              fetch(u.toString(), { method: "HEAD", cache: "no-store" }).then(
                () => window.location.replace(u.toString()),
                () => setWeak(true),
              );
            }}
          >
            ひらきなおす
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
