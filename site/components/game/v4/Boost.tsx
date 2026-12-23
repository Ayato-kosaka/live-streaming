"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、時間短縮のボタン。**（#1713。`/me/game-v4` の旅歩きと編集所の欄が使う）
 *
 * 口が返す `boost`（`functions/src/game/v4/boost.ts` の `boostView`）だけから並べ、本物の操作を送る:
 * ジュエルで、いますぐ終える（`boost.jewel`）・広告（見本）の券を出す（`boost.ticket`）→ 見終わったら進める（`boost.ad`）。
 *
 * - 送るのは対象（旅枠か編集）と券だけ。使うジュエルの数・進む分・今日の残りの回数は口が返した数をそのまま出す
 *   （ここで数え直さない。値を書き写さない）
 * - 時間短縮が効くのは旅と編集だけなので、ボタンもこの2か所にだけ置く（採集やスタミナには置かない。V-D06-6）
 * - 広告は口が「出してよい」と言っているときだけ（`ads.on`）。本物の広告は入れない（いまの G-57）。券を出してから
 *   口の決めた時間（`waitSec`）がたつまで待ってから送る
 * - ジュエルの手に入れかたはここで言わない（いまの `Skip.tsx` と同じ）
 */

import { useEffect, useRef, useState } from "react";
import { UI_ART } from "../art";
import type { Res4, View4 } from "./api4";
import "./boost4.css";

/** 時間短縮の欄（`boost.ts` の `BoostView4`） */
export type Boost4 = {
  jewels: { n: number; debt: number; nextExpiry: number | null } | null;
  jewelMin: number;
  adMin: number;
  ads: { on: boolean; left: number; perDay: number; waitSec: number };
  trips: Record<string, number>;
  edit: number | null;
  trial: number | null;
};

/** 縮める対象 */
export type Aim4 = { target: "trip"; slot: string } | { target: "edit" };

export const boostOf = (v: View4) => (v as View4 & { boost?: Boost4 }).boost;

/** 券を出してから送るまでの待ちに足す余白。端末と口の時計の小さなずれで断られないように（いまの `Skip.tsx` と同じ） */
const AD_PAD_MS = 800;

/** 時間短縮の操作で起きたことを1行に（確かめ台の上の知らせ） */
export function boostLine(got: Record<string, unknown> | undefined): string | null {
  const b = got?.boost as { target: string; by: string; jewels?: number; ms: number } | undefined;
  if (b) {
    const trip = b.target === "trip";
    return b.by === "jewel" ?
      `ジュエル ${b.jewels} 個で、${trip ? "荷物がすぐ届きました" : "編集をいますぐ終えました"}` :
      `広告を見て、${trip ? "荷物が届くの" : "編集"}を ${Math.max(1, Math.round(b.ms / 60_000))} 分早めました`;
  }
  if (got?.ad) return "広告を流しています";
  return typeof got?.jewels === "number" ? `ジュエルを ${got.jewels} 個受け取りました` : null;
}

type Props = {
  b: Boost4;
  aim: Aim4;
  /** いますぐ終えるのに使うジュエル（口が返した数） */
  cost: number;
  /** ジュエルのボタンの「〜する」（「4 個で、」のあと） */
  label: string;
  busy: boolean;
  onSend: (body: { type: string } & Record<string, unknown>) => Promise<Res4>;
};

export default function Boost({ b, aim, cost, label, busy, onSend }: Props) {
  /* 広告を見ているあいだ。券を出してから `waitSec` たつまでは、口が進めない */
  const [ad, setAd] = useState<{ ticket: string; until: number } | null>(null);
  const [, setBeat] = useState(0);
  const send = useRef(onSend);
  send.current = onSend;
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
      void send.current({ type: "boost.ad", ...JSON.parse(aimKey), ticket: ad.ticket });
    }, 250);
    return () => window.clearInterval(id);
  }, [ad, aimKey]);

  /* ジュエルは持っている人にだけ出し、足りなければ押せない（いまの `Skip.tsx` と同じ） */
  const have = b.jewels?.n ?? 0;
  const can = !!b.jewels && b.jewels.debt === 0 && have >= cost;
  return (
    <div className="bo4">
      {have > 0 ? (
        <button type="button" className="lv4-btn is-sub bo4-btn" disabled={busy || !can}
          onClick={() => void onSend({ type: "boost.jewel", ...aim })}>
          <img className="bo4-jewel" src={UI_ART.jewel} alt="" width={18} height={18} draggable={false} />
          <span>{cost} 個で、{label}</span>
        </button>
      ) : null}
      {ad ? (
        <p className="bo4-ad" role="status">
          広告を見ています（あと {Math.max(1, Math.ceil((ad.until - Date.now()) / 1000))} 秒）
        </p>
      ) : b.ads.on ? (
        <button type="button" className="lv4-btn is-sub bo4-btn" disabled={busy || b.ads.left < 1}
          onClick={async () => {
            const r = await onSend({ type: "boost.ticket" });
            const t = r.ok ? (r.got?.ad as { ticket: string; waitMs: number } | undefined) : undefined;
            if (t) setAd({ ticket: t.ticket, until: Date.now() + t.waitMs + AD_PAD_MS });
          }}>
          {b.ads.left > 0 ? (
            <span>広告を見て {b.adMin} 分早める<span className="bo4-left">（今日あと {b.ads.left} 回）</span></span>
          ) : "広告は、また明日見られます"}
        </button>
      ) : null}
    </div>
  );
}
