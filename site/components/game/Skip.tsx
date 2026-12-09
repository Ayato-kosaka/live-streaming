"use client";

/**
 * **時短のボタン。** かまどにも、おつかい鶏にも同じものを出す（時短は1つの仕組み。`SKIP`）。
 *
 * - ジュエル … 持っている人にだけ出す。足りなければ押せない。**案内のあいだ**
 *   （その用事をまだ一度も受け取っていない。`me.tutorial`）は、はじめに配ったジュエルで
 *   すぐ終わらせるボタンを1つだけ大きく出す（案内の時短はジュエルで行う。0051 決定5）
 * - 広告 … 口が「出してよい」と言っているときだけ（`me.ads.enabled`）
 *
 * **ジュエルの手に入れかたはここで言わない。**
 */

import { useEffect, useRef, useState } from "react";
import { SKIP, jewelsToFinish } from "@/content/game";
import { Go, Jewel, type Play } from "./ui";

/** 券を出してから使えるまでの待ちに足す余白。端末と口の時計の小さなずれで `not-done` にしない */
const AD_PAD_MS = 800;

export default function Skip({ p, job, left, first }: { p: Play; job: string; left: number; first: string }) {
  const me = p.me;
  /* `job` はおつかい鶏の id（`hen-*`）かかまどの id。口の互換の `errand`（いちばん早い鶏）は使わない（G-120） */
  const tut = job.startsWith("hen") ? me.tutorial.errand : me.tutorial.cook;
  const need = jewelsToFinish(left);
  const can = me.jewels.debt === 0 && me.jewels.n >= need;
  /* 案内のあいだで、ジュエルで終わらせられるときは、それだけを出す（覚えることを1つにする） */
  const lead = tut && can;
  /* 広告を見ているあいだ。券を出してから `SKIP.adMinMs` たつまでは、口が時短に使わせない */
  const [ad, setAd] = useState<{ ticket: string; until: number } | null>(null);
  const [, setBeat] = useState(0);
  /* 押す口は描くたびに作り直されるので、待ちの時計は最新を引く（時計を描くたびに止め直さない） */
  const act = useRef(p.act);
  act.current = p.act;
  useEffect(() => {
    if (!ad) return;
    const id = window.setInterval(() => {
      if (Date.now() < ad.until) {
        setBeat((n) => n + 1);
        return;
      }
      window.clearInterval(id);
      setAd(null);
      void act.current({ type: "skip", job, source: "ad", ticket: ad.ticket });
    }, 250);
    return () => window.clearInterval(id);
  }, [ad, job]);
  if (left <= 0) return null;
  return (
    <div className="g-skip">
      {lead && (
        <Go tone="gold" disabled={p.busy} onClick={() => void p.act({ type: "skip", job, source: "jewel" })}>
          <Jewel n={need} size={16} />
          <span>で{first}</span>
        </Go>
      )}
      {!lead && me.jewels.n > 0 && (
        <Go
          tone="sub"
          small
          disabled={p.busy || !can}
          onClick={() => void p.act({ type: "skip", job, source: "jewel" })}
        >
          <Jewel n={need} size={14} />
          <span>で{first}</span>
        </Go>
      )}
      {!lead && ad && (
        <p className="g-note" role="status">
          広告を見ています（あと{Math.max(1, Math.ceil((ad.until - Date.now()) / 1000))}秒）
        </p>
      )}
      {!lead && !ad && me.ads.enabled && me.ads.left > 0 && (
        <Go
          tone="sub"
          small
          disabled={p.busy}
          onClick={async () => {
            const r = await p.act({ type: "ad.ticket" });
            if (r.ok && r.got?.ticket) setAd({ ticket: r.got.ticket, until: Date.now() + SKIP.adMinMs + AD_PAD_MS });
          }}
        >
          広告で{SKIP.adMinutes}分すすめる（のこり{me.ads.left}回）
        </Go>
      )}
    </div>
  );
}
