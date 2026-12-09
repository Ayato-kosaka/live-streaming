"use client";

/**
 * **きせかえ小屋**（もとの「持たせる」。decisions2 1-7）。島に建つ小屋で開くパネル。
 * **枠は2つ: 手に持つ品1つと、いっしょに歩くペット1匹**（決定の記録 0061）。品は作った料理か、
 * おつかいで持ち帰っためずらしい品。品の置き場は絵の種類で決まる（`RareItem.place`。頭にのせる品は頭の位置から始める）。
 * 自分の姿のどこに・どの大きさで持つかを決める（G-27）。見出しの右に「？」（`HELP.wear`）。
 * 「持たせる」とは言わない（使役で、誰が誰に持たせるのか分からない。日本語の手引き N1）。
 *
 * 位置と大きさは**いま歩いている姿の絵の枠に対する割合**（`WEAR_RANGE`。読み方は `lib/held.ts`。
 * x・y は料理の中心、s は枠の短いほうの辺に対する正方形の一辺）。
 * 見本の上で料理を指で動かせて、つまみでも動かせる。決めたら口に `wear` を送る。
 * 島の上の姿も、アラート（#1636）も、同じ割合を読む。
 */

import { useRef, useState } from "react";
import { GAME_RECIPES, PETS, RARE_ITEMS, WEAR_DEFAULT, WEAR_HEAD, WEAR_RANGE, findPet, findRare, type Wear } from "@/content/game";
import { containIn, heldRect } from "@/lib/held";
import { figureOf } from "./look";
import { Panel } from "./Help";
import { gameSize } from "./art";
import { Go, Pic, type Play } from "./ui";
import { STARTER_DISH } from "./tutorial";
import { HELP, NAMES, WHY, dishImg, dishName } from "./words";

/** 見本の姿の、絵の枠の背（px） */
const PREVIEW_H = 200;
/** 料理の絵の縦横比（#1635 の料理はどれも 512×406 前後） */
const DISH_AR = 512 / 406;

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));
/** 品の絵（料理か、めずらしい品） */
const itemImg = (id: string) => {
  const r = findRare(id);
  return r ? (gameSize(r.art)?.src ?? "") : dishImg(id);
};
const itemName = (id: string) => findRare(id)?.name ?? dishName(id);
const petImg = (id: string) => gameSize(`${findPet(id)?.art ?? ""}-sit`)?.src ?? gameSize(findPet(id)?.art ?? "")?.src ?? "";

export default function WearSheet({ p }: { p: Play }) {
  const made = GAME_RECIPES.filter((r) => (p.me.cooked[r.slug] ?? 0) > 0).map((r) => r.slug);
  const rares = RARE_ITEMS.filter((x) => (p.me.rares?.[x.id] ?? 0) > 0).map((x) => x.id);
  const items = [...rares, ...made];
  const pets = PETS.filter((x) => (p.me.pets ?? []).includes(x.id)).map((x) => x.id);
  const [w, setW] = useState<Wear>(() => ({ ...WEAR_DEFAULT, ...p.me.wear, dish: p.me.wear.dish ?? made[0] ?? null, pet: p.me.wear.pet ?? null }));
  /** 品を選ぶ。頭にのせる品は、頭の位置から始める（手に持つ品から替えたときだけ） */
  const pickItem = (id: string | null) =>
    setW((v) => {
      const head = id ? findRare(id)?.place === "head" : false;
      const wasHead = v.dish ? findRare(v.dish)?.place === "head" : false;
      if (head && !wasHead) return { ...v, dish: id, ...WEAR_HEAD };
      if (!head && wasHead) return { ...v, dish: id, x: WEAR_DEFAULT.x, y: WEAR_DEFAULT.y, s: WEAR_DEFAULT.s };
      return { ...v, dish: id };
    });
  /* 料理を手に持てるのは、描いたキャラクターを持っている人だけ（決定の記録 0051 決定2）。開く側もそう絞っている */
  const fig = figureOf(p.look);
  const ar = fig.kind === "char" ? fig.ar : 1;
  /* 寝そべった絵（横に広い）でも紙の幅に収まるよう、横は 250px まで */
  const bw = Math.min(250, PREVIEW_H * ar);
  const box = { w: Math.round(bw), h: Math.round(bw / ar) };
  const sq = w.dish ? heldRect({ dish: w.dish, x: w.x, y: w.y, s: w.s }, box.w, box.h) : null;
  const r = sq ? { cx: sq.x + sq.w / 2, cy: sq.y + sq.h / 2, size: sq.w } : { cx: 0, cy: 0, size: 0 };
  const dish = sq ? containIn(sq, w.dish && findRare(w.dish) ? 1 : DISH_AR) : null;
  const drag = useRef<{ id: number; dx: number; dy: number } | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  /* 姿の絵が読めなかった（届かない・壊れた）ときは、壊れた画像の印を出さず、人の形の影を置く。
     手に持つ品とペットの位置は、影の上でそのまま確かめられる（レビュー r3 bugs） */
  const [badSrc, setBadSrc] = useState<string | null>(null);

  const moveTo = (cx: number, cy: number) =>
    setW((v) => ({ ...v, x: +clamp(cx / box.w, WEAR_RANGE.x).toFixed(3), y: +clamp(cy / box.h, WEAR_RANGE.y).toFixed(3) }));

  if (fig.kind !== "char") {
    return (
      <Panel title={NAMES.wear} help={HELP.wear} onClose={p.close}>
        <p className="g-note">{WHY["no-character"]}</p>
      </Panel>
    );
  }

  if (!items.length && !pets.length) {
    return (
      <Panel title={NAMES.wear} help={HELP.wear} onClose={p.close}>
        {/* はじめての人にも、鏡の前のいまの自分の姿を出す（説明の2行とボタンだけの空の板にしない。レビュー r3 design） */}
        <div className="g-wear">
          <div className="g-wear-stage" style={{ width: box.w + 80, height: box.h + 24 }}>
            <div className="g-wear-box" style={{ width: box.w, height: box.h }}>
              {badSrc === fig.src ? (
                <span className="g-wear-shade" aria-hidden="true" />
              ) : (
                <img src={fig.src} alt="" width={box.w} height={box.h} draggable={false} onError={() => setBadSrc(fig.src)} />
              )}
            </div>
          </div>
        </div>
        <div className="gp-empty">
          <p className="g-note">かまどで料理を作ると、手に持てます。ペット屋で迎えた子は、ここでいっしょに歩けます</p>
          {/* 行き方だけ（板を開くワープは置かない。G-128） */}
          {p.guideTo && <Go onClick={() => p.guideTo!("kitchen")}>{NAMES.kitchen}への行き方</Go>}
        </div>
      </Panel>
    );
  }

  return (
    <Panel title={NAMES.wear} help={HELP.wear} onClose={p.close}>
      <p className="gp-lead">手に持つものと、いっしょに歩く子を選べます。</p>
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
            {badSrc === fig.src ? (
              <span className="g-wear-shade" aria-hidden="true" />
            ) : (
              <img src={fig.src} alt="" width={box.w} height={box.h} draggable={false} onError={() => setBadSrc(fig.src)} />
            )}
            {w.pet && <img className="g-wear-pet" src={petImg(w.pet)} alt="" draggable={false} />}
            {w.dish && dish && (
              <img
                className="g-wear-dish"
                src={itemImg(w.dish)}
                alt=""
                draggable={false}
                style={{ width: dish.w, height: dish.h, left: dish.x, top: dish.y }}
              />
            )}
          </div>
        </div>
        <h3 className="g-wear-slot">手に持つもの</h3>
        <div className="g-chips g-wear-pick">
          {items.map((id) => (
            <button
              key={id}
              className={`g-chip is-pic${w.dish === id ? " is-on" : ""}${p.step?.id === "wear" && w.dish !== id && id === STARTER_DISH ? " is-guide" : ""}`}
              onClick={() => pickItem(id)}
              aria-pressed={w.dish === id}
              aria-label={itemName(id)}
            >
              <Pic src={itemImg(id)} size={34} />
              {/* 絵だけでは何の料理か分からない（レビュー r5 words）。名前をチップの下に */}
              <span className="g-chip-name" aria-hidden>{itemName(id)}</span>
              {findRare(id) && <span className="g-chip-rare" aria-hidden>★</span>}
            </button>
          ))}
          <button className={w.dish === null ? "g-chip is-on" : "g-chip"} onClick={() => pickItem(null)} aria-pressed={w.dish === null}>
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
        <h3 className="g-wear-slot">いっしょに歩く子</h3>
        {pets.length ? (
          <div className="g-chips g-wear-pick">
            {/* 満腹度を添える。病気の子は動物病院で治すまで選べない（G-125・G-127） */}
            {pets.map((id) => {
              const st = p.me.petState?.[id];
              const sick = !!st?.sick;
              return (
                <button
                  key={id}
                  className={w.pet === id ? "g-chip is-on is-pic g-wear-petchip" : "g-chip is-pic g-wear-petchip"}
                  onClick={() => setW((v) => ({ ...v, pet: id }))}
                  aria-pressed={w.pet === id}
                  aria-label={`${findPet(id)?.name ?? ""} ${sick ? "元気がない" : `おなか ${Math.round(st?.full ?? 100)}%`}`}
                  disabled={sick}
                >
                  <Pic src={petImg(id)} size={34} dim={sick} />
                  <small className={sick ? "g-wear-full is-sick" : "g-wear-full"}>{sick ? "病気" : `${Math.round(st?.full ?? 100)}%`}</small>
                </button>
              );
            })}
            <button className={!w.pet ? "g-chip is-on" : "g-chip"} onClick={() => setW((v) => ({ ...v, pet: null }))} aria-pressed={!w.pet}>
              ひとりで歩く
            </button>
          </div>
        ) : (
          <p className="g-note g-wear-none">
            ペット屋で迎えた子と、いっしょに歩けます
            {p.guideTo && (
              <button className="g-link" onClick={() => p.guideTo!("petshop")}>
                行き方
              </button>
            )}
          </p>
        )}
        <div className="g-confirm">
          <Go
            disabled={p.busy}
            guide={p.step?.id === "wear"}
            onClick={async () => {
              const res = await p.act({ type: "wear", wear: w });
              if (res.ok) {
                p.seen("wore");
                /* 帯はスマホで2行。2つをつなげると切れるので、1つだけ言う（レビュー r5 words） */
                const pet = w.pet ? findPet(w.pet)?.name : null;
                p.say(w.dish ? `${itemName(w.dish)}を手に持ったよ` : pet ? `${pet}といっしょに歩くよ` : "手をあけたよ");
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
