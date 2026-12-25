"use client";

/**
 * **のぞく。**（VU-103 の表13-2-1・V-C04-13。レシピを持っていない、開いている店の前）
 *
 * のぞきこむ → 湯気の一皿が窓を横切る（料理の名前と、あやとが食べた日）→ はじめてなら看板の白い板が影絵に裏返り、影が図鑑へ
 * 飛ぶ → 店の人のひとこと。2度目からは、看板のところだけを飛ばす（ひとことを飛ばすと、日をまたいで戻った人に、入るには何が要るかが
 * どこにも出なかった）。スタミナは使わず、どこを押しても次へ飛ばせる。
 * 「入れない」とは言わない（錠・ばつ・押せないボタンも置かない）。次に来る理由だけを渡す
 */

import { useEffect, useRef, useState } from "react";
import type { Body4, Res4, View4 } from "../../api4";
import { emit } from "../../act/bus";
import { dishUrl4 } from "../../dishArt4";
import { whyPlace4 } from "../../screens/place/facility4";
import type { Dish4 } from "../../screens/place/fields4";
import { InnerBack4 } from "../../ui/inner4";
import { Ph4 } from "../../ui/phrase4";
import { usePress4 } from "../../ui/press4";
import type { Moving4, Stage4 } from "../stage";
import { Fly4 } from "../Tell4";
import type { Stall4 } from "./shop";
import type { Open4 } from "./store";
import { look4 } from "./table";

/** 段: のぞきこむ・一皿が通る・覚える・店の人のひとこと */
type Step = "lean" | "pass" | "learn" | "word";
/** 段の長さ（ミリ秒） */
const MS = { lean: 600, pass: 2000, learn: 1650, word: 2800 } as const;
/** 2度目からの、押すもののないひとこと（ミリ秒） */
const AGAIN = 1800;

/** `2026-09-03` → 2026年9月3日 */
export const dayOf4 = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");

/** その料理のレシピが、いまどこに在るか: レシピ屋の棚・買って物語の途中・まだ並ばない */
export const recipeAt4 = (v: View4, dish: string): "shelf" | "bought" | "later" =>
  v.shelf?.gourmet?.some((x) => x.id === dish) ? "shelf" : v.shelf?.gourmetBought?.some((x) => x.id === dish) ? "bought" : "later";

export default function Peek({
  stage,
  view,
  call,
  shop,
  stall,
  away,
  onLearn,
  onRecipe,
  onEnd,
}: {
  stage: Stage4;
  view: View4;
  call: (body: Body4) => Promise<Res4>;
  shop: Open4;
  stall: Stall4 | null;
  away: boolean;
  /** 看板を裏返してよくなった */
  onLearn: () => void;
  /** 「レシピ屋へ」 */
  onRecipe: () => void;
  /** 終わった。`why` は、のぞけなかったわけ（店が閉まっていたら null） */
  onEnd: (why: string | null, gone: boolean) => void;
}) {
  const [step, setStep] = useState<Step>("lean");
  /** 影が図鑑へ飛ぶ（看板が裏返ってから） */
  const [fly, setFly] = useState(false);
  const [dish, setDish] = useState<Dish4 | null>(shop.dish);
  const live = useRef({ onEnd, onLearn, away });
  live.current = { onEnd, onLearn, away };
  /** のぞいた答え（はじめての料理か） */
  const got = useRef<{ dish: Dish4; first: boolean } | null>(null);
  const over = useRef(false);
  const cam = useRef<((ms?: number) => void) | null>(null);
  const body = useRef<Moving4 | null>(null);
  const skip = useRef<() => void>(() => {});
  const l = look4(shop.at, false);
  const win = { x: shop.foot[0] + l.win.x, y: shop.foot[1] + l.win.y };
  /** いつもの近景の倍率（寄る前に測る） */
  const near = useRef(0);
  /**
   * 札の無い所に、主人公の足元から窓の上までと、見せる物の左右の端を収める（札が主人公の体に重なり、屋台の横から近づくと
   * 体が画面の端で切れていた）。横にしたスマホは札が右半分に出るので、左半分に収める
   */
  const frame = (x0: number, x1: number, top: number, ms: number) => {
    const { w, h } = stage.size();
    const me = stage.me();
    const [a, b] = [Math.min(x0, me.x - 34), Math.max(x1, me.x + 34)];
    const bottom = me.y + 8;
    const box = h <= 460 ? { x: 0.03, y: 0.05, w: 0.47, h: 0.88 } : { x: 0.05, y: 0.08, w: 0.9, h: 0.6 };
    near.current ||= stage.scale();
    const zoom = Math.max(0.7, Math.min(1.75, (w * box.w) / (b - a) / near.current, (h * box.h) / (bottom - top) / near.current));
    return stage.shot({ at: { x: (a + b) / 2, y: (top + bottom) / 2 }, zoom, fx: box.x + box.w / 2, fy: box.y + box.h / 2, ms });
  };

  const end = (why: string | null = null, gone = false) => {
    if (over.current) return;
    over.current = true;
    body.current?.stop();
    cam.current?.(420);
    live.current.onLearn();
    live.current.onEnd(why, gone);
  };

  /* 始まり: 窓へ寄り、口へ聞く。答えと 0.6 秒の遅いほうで、次の段 */
  useEffect(() => {
    let off = false;
    /* 大きい建物は、扉と窓が離れている。のぞく人と窓を、いっしょに収める */
    cam.current = frame(win.x - l.win.w / 2 - 8, win.x + l.win.w / 2 + 8, win.y - l.win.h / 2 - 20, MS.lean);
    body.current = stage.body("peek", { to: win, ms: Infinity });
    emit({ id: "peek" });
    void (async () => {
      const [r] = await Promise.all([call({ type: "gourmet.peek", street: shop.street, eat: shop.eat }), new Promise((ok) => window.setTimeout(ok, MS.lean))]);
      if (off) return;
      const p = r.ok ? (r.got?.peeked as { dish: Dish4; first: boolean } | undefined) : undefined;
      if (!p) return end(r.ok || r.why === "gone" ? null : whyPlace4(r.why, "gourmet.peek"), true);
      got.current = p;
      setDish(p.dish);
      setStep("pass");
    })();
    return () => {
      off = true;
      body.current?.stop();
      cam.current?.(200);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 1回に1度だけ
  }, []);

  const at = dish && recipeAt4(view, dish.id);
  const sold = at === "shelf";
  /* 段ごとの動きと、次の段まで */
  useEffect(() => {
    if (step === "lean" || away) return;
    const next = () => {
      if (step === "pass") return setStep(got.current?.first ? "learn" : "word");
      if (step === "learn") return setStep("word");
      end();
    };
    skip.current = next;
    if (step === "pass" && dish) {
      stall?.pass(dish.id, MS.pass / 1000);
      emit({ id: "plate" });
    }
    if (step === "learn") {
      live.current.onLearn();
      emit({ id: "first" });
      body.current?.stop();
      if (stall) body.current = stage.body("look", { to: stall.board, ms: MS.learn });
      const b = stall?.board ?? win;
      cam.current = frame(b.x - 26, b.x + 26, b.y - 30, 360);
    }
    if (step === "word") {
      body.current?.stop();
      body.current = stage.body("notice", { to: win });
      stall?.greet(true);
    }
    const id = window.setTimeout(next, step === "word" && !sold && !got.current?.first ? AGAIN : MS[step]);
    const up = step === "learn" ? window.setTimeout(() => setFly(true), 560) : 0;
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(up);
      stall?.greet(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 段が替わったときだけ
  }, [step, away]);

  const next = usePress4(() => step !== "lean" && skip.current());
  const recipe = usePress4(() => {
    onRecipe();
    end();
  });
  const back = (): void | false => (step === "lean" ? false : end());

  return (
    <div className="ge-peek" data-step={step}>
      <InnerBack4 onClose={back} />
      <button type="button" className="ge-next" aria-label="つぎへ" {...next} />
      {step !== "lean" && step !== "word" && dish ? (
        <p className="ge-seen" role="status">
          <b>
            <Ph4 t={dish.name} />
          </b>
          <span>
            <Ph4 t={`${dayOf4(dish.date)}の配信で食べた料理`} />
          </span>
        </p>
      ) : null}
      {fly && dish && stall ? <Fly4 stage={stage} from={stall.board} art={dishUrl4(dish.id, "#5a3a26")} size={64} /> : null}
      {step === "word" ? (
        <div className="ge-invite" role="status">
          <p>
            <Ph4 t={at === "later" ? "レシピ屋にレシピが並んだら、また寄ってね" : "レシピを手に入れたら、ぜひ寄ってね"} />
          </p>
          {sold ? (
            <button type="button" className="ge-recipe" {...recipe}>
              レシピ屋へ
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
