"use client";

/**
 * **持たせる。** 作った料理を1つ選び、主人公のどこに・どの大きさで持たせるかを決める（G-27）。
 *
 * 位置と大きさは**主人公の絵の枠に対する割合**（`WEAR_RANGE`。読み方は `art.ts` の `wearRect`）。
 * 見本の上で料理を指で動かせて、つまみでも動かせる。決めたら口に `wear` を送る。
 * 島の上の主人公も、アラート（#1636）も、同じ割合を読む。
 */

import { useRef, useState } from "react";
import { GAME_RECIPES, WEAR_DEFAULT, WEAR_RANGE, type Wear } from "@/content/game";
import { AYATO_SRC } from "@/lib/ayatoArt";
import { AVATAR_BOX, wearRect } from "./art";
import { Go, Pic, Sheet, type Play } from "./ui";
import { dishImg, dishName } from "./words";

/** 見本の主人公の背（px） */
const PREVIEW_H = 200;

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

export default function WearSheet({ p }: { p: Play }) {
  const made = GAME_RECIPES.filter((r) => (p.me.cooked[r.slug] ?? 0) > 0).map((r) => r.slug);
  const [w, setW] = useState<Wear>(() => ({ ...WEAR_DEFAULT, ...p.me.wear, dish: p.me.wear.dish ?? made[0] ?? null }));
  const box = { w: (PREVIEW_H * AVATAR_BOX.w) / AVATAR_BOX.h, h: PREVIEW_H };
  const r = wearRect(box.w, box.h, w);
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);

  const moveTo = (cx: number, cy: number) =>
    setW((v) => ({ ...v, x: +clamp(cx / box.w, WEAR_RANGE.x).toFixed(3), y: +clamp(cy / box.h, WEAR_RANGE.y).toFixed(3) }));

  if (!made.length) {
    return (
      <Sheet title="持たせる" onClose={p.close}>
        <p className="g-note">かまどで料理を作ると、手に持てます</p>
        <Go onClick={() => p.open("kitchen")}>かまどの広場へ</Go>
      </Sheet>
    );
  }

  return (
    <Sheet title="持たせる" onClose={p.close}>
      <div className="g-wear">
        <div
          className="g-wear-stage"
          ref={stage}
          style={{ width: box.w + 80, height: box.h + 24 }}
          onPointerDown={(e) => {
            if (!w.dish) return;
            const b = stage.current!.getBoundingClientRect();
            const ox = b.left + 40;
            const oy = b.top + 12;
            const px = e.clientX - ox;
            const py = e.clientY - oy;
            const hit = Math.hypot(px - r.cx, py - r.cy) < Math.max(28, r.size * 0.7);
            drag.current = { id: e.pointerId, dx: hit ? r.cx - px : 0, dy: hit ? r.cy - py : 0 };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            moveTo(px + drag.current.dx, py + drag.current.dy);
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || d.id !== e.pointerId) return;
            const b = stage.current!.getBoundingClientRect();
            moveTo(e.clientX - b.left - 40 + d.dx, e.clientY - b.top - 12 + d.dy);
          }}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <div className="g-wear-box" style={{ width: box.w, height: box.h }}>
            <img src={AYATO_SRC} alt="" width={box.w} height={box.h} draggable={false} />
            {w.dish && (
              <img
                className="g-wear-dish"
                src={dishImg(w.dish)}
                alt=""
                draggable={false}
                style={{ width: r.size, height: r.size, left: r.cx - r.size / 2, top: r.cy - r.size / 2 }}
              />
            )}
          </div>
        </div>
        <div className="g-chips g-wear-pick">
          {made.map((slug) => (
            <button
              key={slug}
              className={w.dish === slug ? "g-chip is-on is-pic" : "g-chip is-pic"}
              onClick={() => setW((v) => ({ ...v, dish: slug }))}
              aria-pressed={w.dish === slug}
              aria-label={dishName(slug)}
            >
              <Pic src={dishImg(slug)} size={34} />
            </button>
          ))}
          <button className={w.dish === null ? "g-chip is-on" : "g-chip"} onClick={() => setW((v) => ({ ...v, dish: null }))} aria-pressed={w.dish === null}>
            持たない
          </button>
        </div>
        {w.dish && (
          <div className="g-sliders">
            <label>
              <span>よこ</span>
              <input type="range" min={WEAR_RANGE.x[0]} max={WEAR_RANGE.x[1]} step={0.01} value={w.x} onChange={(e) => setW((v) => ({ ...v, x: +e.target.value }))} />
            </label>
            <label>
              <span>たて</span>
              <input type="range" min={WEAR_RANGE.y[0]} max={WEAR_RANGE.y[1]} step={0.01} value={w.y} onChange={(e) => setW((v) => ({ ...v, y: +e.target.value }))} />
            </label>
            <label>
              <span>大きさ</span>
              <input type="range" min={WEAR_RANGE.s[0]} max={WEAR_RANGE.s[1]} step={0.01} value={w.s} onChange={(e) => setW((v) => ({ ...v, s: +e.target.value }))} />
            </label>
          </div>
        )}
        <div className="g-confirm">
          <Go
            disabled={p.busy}
            onClick={async () => {
              const res = await p.act({ type: "wear", wear: w });
              if (res.ok) {
                p.seen("wore");
                p.say(w.dish ? `${dishName(w.dish)}を持ったよ` : "手をあけたよ");
                p.close();
              }
            }}
          >
            これにする
          </Go>
        </div>
      </div>
    </Sheet>
  );
}
