"use client";

/**
 * **きせかえ小屋**（もとの「持たせる」。decisions2 1-7）。島に建つ小屋で開くパネル。作った料理を1つ選び、
 * 自分の姿のどこに・どの大きさで手に持つかを決める（G-27）。見出しの右に「？」（`HELP.wear`）。
 * 「持たせる」とは言わない（使役で、誰が誰に持たせるのか分からない。日本語の手引き N1）。
 *
 * 位置と大きさは**いま歩いている姿の絵の枠に対する割合**（`WEAR_RANGE`。読み方は `lib/held.ts`。
 * x・y は料理の中心、s は枠の短いほうの辺に対する正方形の一辺）。
 * 見本の上で料理を指で動かせて、つまみでも動かせる。決めたら口に `wear` を送る。
 * 島の上の姿も、アラート（#1636）も、同じ割合を読む。
 */

import { useRef, useState } from "react";
import { GAME_RECIPES, WEAR_DEFAULT, WEAR_RANGE, type Wear } from "@/content/game";
import { containIn, heldRect } from "@/lib/held";
import { figureOf } from "./look";
import { Panel } from "./Help";
import { Go, Pic, type Play } from "./ui";
import { HELP, NAMES, WHY, dishImg, dishName } from "./words";

/** 見本の姿の、絵の枠の背（px） */
const PREVIEW_H = 200;
/** 料理の絵の縦横比（#1635 の料理はどれも 512×406 前後） */
const DISH_AR = 512 / 406;

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));

export default function WearSheet({ p }: { p: Play }) {
  const made = GAME_RECIPES.filter((r) => (p.me.cooked[r.slug] ?? 0) > 0).map((r) => r.slug);
  const [w, setW] = useState<Wear>(() => ({ ...WEAR_DEFAULT, ...p.me.wear, dish: p.me.wear.dish ?? made[0] ?? null }));
  /* 料理を手に持てるのは、描いたキャラクターを持っている人だけ（決定の記録 0051 決定2）。開く側もそう絞っている */
  const fig = figureOf(p.look);
  const ar = fig.kind === "char" ? fig.ar : 1;
  /* 寝そべった絵（横に広い）でも紙の幅に収まるよう、横は 250px まで */
  const bw = Math.min(250, PREVIEW_H * ar);
  const box = { w: Math.round(bw), h: Math.round(bw / ar) };
  const sq = w.dish ? heldRect({ dish: w.dish, x: w.x, y: w.y, s: w.s }, box.w, box.h) : null;
  const r = sq ? { cx: sq.x + sq.w / 2, cy: sq.y + sq.h / 2, size: sq.w } : { cx: 0, cy: 0, size: 0 };
  const dish = sq ? containIn(sq, DISH_AR) : null;
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);

  const moveTo = (cx: number, cy: number) =>
    setW((v) => ({ ...v, x: +clamp(cx / box.w, WEAR_RANGE.x).toFixed(3), y: +clamp(cy / box.h, WEAR_RANGE.y).toFixed(3) }));

  if (fig.kind !== "char") {
    return (
      <Panel title={NAMES.wear} help={HELP.wear} onClose={p.close}>
        <p className="g-note">{WHY["no-character"]}</p>
      </Panel>
    );
  }

  if (!made.length) {
    return (
      <Panel title={NAMES.wear} help={HELP.wear} onClose={p.close}>
        <div className="gp-empty">
          <p className="g-note">かまどで料理を作ると、手に持てます</p>
          <Go onClick={() => p.open("kitchen")}>{NAMES.kitchen}へ</Go>
        </div>
      </Panel>
    );
  }

  return (
    <Panel title={NAMES.wear} help={HELP.wear} onClose={p.close}>
      <p className="gp-lead">手に持つ料理と、持つ位置を選べます。</p>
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
            <img src={fig.src} alt="" width={box.w} height={box.h} draggable={false} />
            {w.dish && dish && (
              <img
                className="g-wear-dish"
                src={dishImg(w.dish)}
                alt=""
                draggable={false}
                style={{ width: dish.w, height: dish.h, left: dish.x, top: dish.y }}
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
            なにも持たない
          </button>
        </div>
        {w.dish && (
          <div className="g-sliders">
            <label>
              <span>左右</span>
              <input type="range" min={WEAR_RANGE.x[0]} max={WEAR_RANGE.x[1]} step={0.01} value={w.x} onChange={(e) => setW((v) => ({ ...v, x: +e.target.value }))} />
            </label>
            <label>
              <span>上下</span>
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
                p.say(w.dish ? `${dishName(w.dish)}を手に持ったよ` : "手をあけたよ");
                p.close();
              }
            }}
          >
            この姿にする
          </Go>
        </div>
      </div>
    </Panel>
  );
}
