"use client";

/**
 * **時間短縮のボタン（施設の画面の型）。**（V-C01-6・V-D06-6。乗り場の、待っている荷物に置く。編集所も同じ部品で置ける）
 *
 * 決まりと送るものは確かめ台の `Boost.tsx` と同じ（口が返す `boost` の数をそのまま出し、ここで数え直さない）:
 * ジュエルで、いますぐ終える（`boost.jewel`）・広告（見本）の券を出す（`boost.ticket`）→ 口の決めた時間がたったら
 * 進める（`boost.ad`）。見た目だけを Ver.4 の画面の型（二番目の操作 `.u4-btn.is-sub`）にする。
 *
 * - ジュエルは持っている人にだけ出し、足りなければ足りないと言う（`Buy4`）。ジュエルの手に入れかたはここで言わない
 * - 広告は口が「出してよい」と言っているときだけ（`ads.on`）
 */

import { useEffect, useRef, useState } from "react";
import { UI_ART } from "../../../art";
import type { Body4, Res4 } from "../../api4";
import type { Aim4, Boost4 } from "../../Boost";
import { Buy4 } from "../../ui/buy4";

/** 券を出してから送るまでの待ちに足す余白（端末と口の時計の小さなずれで断られないように。`Boost.tsx` と同じ） */
const AD_PAD_MS = 800;

export default function Hurry4({
  b,
  aim,
  cost,
  label,
  busy,
  send,
}: {
  b: Boost4;
  aim: Aim4;
  /** いますぐ終えるのに使うジュエル（口が返した数） */
  cost: number;
  /** ジュエルのボタンの字（「いますぐ届く」） */
  label: string;
  busy: boolean;
  send: (body: Body4) => Promise<Res4>;
}) {
  const [ad, setAd] = useState<{ ticket: string; until: number } | null>(null);
  const [, setBeat] = useState(0);
  const sendRef = useRef(send);
  sendRef.current = send;
  const aimKey = JSON.stringify(aim);
  useEffect(() => {
    if (!ad) return;
    const id = window.setInterval(() => {
      if (Date.now() < ad.until) {
        setBeat((n) => n + 1);
        return;
      }
      window.clearInterval(id);
      setAd(null);
      void sendRef.current({ type: "boost.ad", ...JSON.parse(aimKey), ticket: ad.ticket });
    }, 250);
    return () => window.clearInterval(id);
  }, [ad, aimKey]);

  const have = b.jewels?.n ?? 0;
  return (
    <div className="st4-hurry">
      {have > 0 ? (
        <Buy4
          sub
          price={cost}
          have={b.jewels?.debt ? 0 : have}
          cur="jewel"
          busy={busy}
          label={
            <>
              <img src={UI_ART.jewel} alt="" width={20} height={20} draggable={false} />
              <span>
                {cost}で{label}
              </span>
            </>
          }
          onBuy={() => void send({ type: "boost.jewel", ...aim })}
        />
      ) : null}
      {ad ? (
        <p className="st4-hurry-ad" role="status">
          広告を見ています（あと {Math.max(1, Math.ceil((ad.until - Date.now()) / 1000))} 秒）
        </p>
      ) : b.ads.on && b.ads.left > 0 ? (
        <button
          type="button"
          className="u4-btn is-sub"
          disabled={busy}
          onClick={async () => {
            const r = await send({ type: "boost.ticket" });
            const t = r.ok ? (r.got?.ad as { ticket: string; waitMs: number } | undefined) : undefined;
            if (t) setAd({ ticket: t.ticket, until: Date.now() + t.waitMs + AD_PAD_MS });
          }}
        >
          広告を見て {b.adMin} 分早める
        </button>
      ) : null}
    </div>
  );
}
