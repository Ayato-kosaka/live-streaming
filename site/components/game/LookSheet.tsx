"use client";

/**
 * **島を歩くすがたを選ぶ。** キャラクターの絵を持っていない人が、旅人4人から1人を選ぶ。
 *
 * はじめて島に入ったときに1回だけ出る。あとからは「持たせる」から開き直せる。
 * 選んだのはこの端末にだけ残す（`look.ts`）。
 */

import { TRAVELERS } from "./art";
import { Sheet } from "./ui";

export default function LookSheet({ now, pick }: { now: number | null; pick: (n: number) => void }) {
  return (
    <Sheet title="島を歩くすがた" onClose={() => pick(now ?? 1)}>
      <div className="g-looks" role="radiogroup" aria-label="すがた">
        {TRAVELERS.map((t) => (
          <button
            key={t.n}
            className={now === t.n ? "g-look is-on" : "g-look"}
            role="radio"
            aria-checked={now === t.n}
            aria-label={`旅人${t.n}`}
            data-traveler={t.n}
            onClick={() => pick(t.n)}
          >
            <img src={t.src} alt="" width={64} height={Math.round((64 * t.h) / t.w)} draggable={false} />
          </button>
        ))}
      </div>
    </Sheet>
  );
}
