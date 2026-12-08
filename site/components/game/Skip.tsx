"use client";

/**
 * **時短のボタン。** かまどにも小鳥にも同じものを出す（時短は1つの仕組み。`SKIP`）。
 *
 * - はじめの1回（案内のあいだ）… 何も使わずにすぐ終わる
 * - ジュエル … 持っている人にだけ出す。足りなければ押せない
 * - 広告 … 口が「出してよい」と言っているときだけ（`me.ads.enabled`）
 *
 * どこから来た時短かで言いかたは変えるが、**ジュエルの手に入れかたはここで言わない。**
 */

import { SKIP, jewelsToFinish } from "@/content/game";
import { Go, Jewel, type Play } from "./ui";

export default function Skip({ p, job, left, first }: { p: Play; job: string; left: number; first: string }) {
  const me = p.me;
  const tut = job === "errand" ? me.tutorial.errand : me.tutorial.cook;
  const need = jewelsToFinish(left);
  if (left <= 0) return null;
  return (
    <div className="g-skip">
      {tut && (
        <Go tone="gold" disabled={p.busy} onClick={() => void p.act({ type: "skip", job, source: "tutorial" })}>
          {first}
        </Go>
      )}
      {!tut && me.jewels.n > 0 && (
        <Go
          tone="sub"
          small
          disabled={p.busy || me.jewels.debt > 0 || me.jewels.n < need}
          onClick={() => void p.act({ type: "skip", job, source: "jewel" })}
        >
          <Jewel n={need} size={14} />
          <span>で仕上げる</span>
        </Go>
      )}
      {!tut && me.ads.enabled && me.ads.left > 0 && (
        <Go
          tone="sub"
          small
          disabled={p.busy}
          onClick={async () => {
            const r = await p.act({ type: "ad.ticket" });
            if (r.ok && r.got?.ticket) await p.act({ type: "skip", job, source: "ad", ticket: r.got.ticket });
          }}
        >
          広告で{SKIP.adMinutes}分すすめる（のこり{me.ads.left}回）
        </Go>
      )}
    </div>
  );
}
