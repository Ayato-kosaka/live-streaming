"use client";

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import Icon from "@/components/ui/IconCore";
import Phrase from "@/components/ui/Phrase";
import type { LinkWhy } from "@/lib/auth";
import { TIP_NAME, TIP_PAY_WAYS, tipCount, tipYen } from "@/content/tip";
import type { BackView } from "./back";
import type { LimitsRead } from "./api";
import { leftOf, spotOf, STOPS, type Spot, type TipAt } from "./route";
import { quiet } from "./kb";
import { mark } from "./mark";
import TipHelpSheet from "./TipHelpSheet";
import { askScreenOf } from "./help";
import TipSafe from "./TipSafe";

/**
 * 応援所の**どの紙にも共通の枠**。上から順に:
 *
 * 1. お届けまでの道のり（6つの印。いまの段にピポが立つ）と「困ったときはこちら」
 * 2. 案内鳥のひとこと（**その紙で何をすればいいか**だけ。自己紹介も世界観の説明もしない）
 * 3. 紙（`children`）
 * 4. 入っていない人には、応援所のあらまし（金額・送りかた・払いかた）
 * 5. 安心の案内（パスワードとカードの番号は島に入れない・チャンネルを何に使うか）
 *
 * 「困ったときはこちら」は**紙の上に開く**（紙を閉じない）ので、打ちかけの額とメッセージ・
 * 戻ってきた紙の聞き直しは、開いても閉じてもそのまま続く。
 */
export default function TipFrame({
  at,
  spot,
  view,
  fix,
  err,
  guide,
  about,
  beat,
  waiting = false,
  children,
}: {
  /** いまの段（困りごとの `at` と同じ鍵） */
  at: TipAt;
  /** 道のりのどこか。渡さなければ段から決める */
  spot?: Spot;
  /** 戻ってきた紙のどれか（困りごとを字で絞る） */
  view?: BackView;
  /** チャンネルを結べなかった理由（困りごとを理由で絞る） */
  fix?: LinkWhy | "none";
  /** 断られた・落ちた理由の名前（小文字の英数字と `_`。聞く先の部品に「添える」ときに使う） */
  err?: string;
  guide?: ReactNode;
  /** 入っていない人に、応援所のあらましを出す（幅は `/state` から） */
  about?: LimitsRead;
  /** 金額が替わった印。替わるたびにピポが小さく跳ねる */
  beat?: string;
  /** 紙がまだ形だけの板（読んでいる途中）。そのあいだは面が短いので、下の聞く欄を「近づいた」と数えない */
  waiting?: boolean;
  children: ReactNode;
}) {
  const [helpOpen, setHelpOpen] = useState(false);
  /** 聞く先の入口を押した。聞く欄（下の `TipAskSlot`）のどこへ送るか */
  const [askTo, setAskTo] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const s = spot ?? spotOf(at, { view });
  useEffect(() => {
    mark("open");
  }, []);
  return (
    <>
      <div className="tip-top">
        <TipRoute spot={s} beat={beat} />
        <div className="tip-top-row">
          <TipLeft spot={s} />
          <button
            ref={opener}
            type="button"
            className="tip-helpgo"
            aria-haspopup="dialog"
            aria-expanded={helpOpen}
            onClick={() => setHelpOpen(true)}
          >
            <Icon name="info" size={18} />
            困ったときはこちら
          </button>
        </div>
      </div>
      {guide ? <TipGuide>{guide}</TipGuide> : null}
      {children}
      {about ? <TipAbout lim={about} /> : null}
      <TipSafe />
      {/* 呼び名の断り。字は特商法の表記（`app/tokushoho/page.tsx` の `tks-note`）と同じ（TH-9） */}
      <p className="tip-name-note">「{TIP_NAME}」は応援の呼び名です。いなば食品の商品・会社とは関係ありません。</p>
      <TipAskSlot at={at} err={err} to={askTo} watch={!waiting} onArrived={() => setAskTo(null)} />
      <TipHelpSheet
        open={helpOpen}
        where={{ at, view, fix }}
        onClose={() => {
          setHelpOpen(false);
          opener.current?.focus();
        }}
        onAsk={(to) => {
          setHelpOpen(false);
          setAskTo(to);
        }}
      />
    </>
  );
}

/**
 * 聞く欄（みんなの質問・運営にだけ送る。`components/live/TipHelp.tsx`。`#help`）。どの紙でも面のいちばん下に置く。
 * いまの段（`screen`）と断られた理由（`error`）は、本人が「添える」を選んだときだけ口へ渡る（向こうの決め）。
 *
 * **近づいたときに取りに行く**: 下まで送ってきた（目印が画面の 600px 手前に入った）・聞く先の入口を押した・
 * `#help` で来た、のどれか。掲示板の部品とその字（書体の束）を、面を開いただけの人に運ばない。
 * `#help` で来た人は、出たあとに `HashJump` が送る。入口を押したときは、出てから送った先の最初の欄に入る。
 *
 * **Tab で送ってきたときは、近づいただけでは取りに行かない**（#1480）。Tab で足もとへ進むと画面が送られて目印が近づき、
 * 聞く欄の押しどころが**焦点より上に**あとから入っていた。焦点はもう先にいるので、その人の Tab の順から欄が抜け、
 * 一周したときだけ上へ飛び戻って現れる（`tools/sprites/reachkeys.mjs` の「じゅんばん」が、読み込みの速さしだいで
 * 出たり出なかったりしたのはこれ）。だから Tab の人には、同じ場所に**焦点が来たときだけ見える入口**（`.tip-ask-open`）を置き、
 * 押したら出して最初の欄に入る。指・マウス・矢印キーで送った人は、前と同じく近づいたら出す
 */
function TipAskSlot({
  at,
  err,
  to,
  watch,
  onArrived,
}: {
  at: TipAt;
  err?: string;
  to: string | null;
  /** 近づいたかを見るか（紙が形だけの板のあいだは見ない） */
  watch: boolean;
  onArrived: () => void;
}) {
  const [Help, setHelp] = useState<ComponentType<{ screen?: ReturnType<typeof askScreenOf>; error?: string }> | null>(null);
  const [want, setWant] = useState(false);
  /** Tab の人が入口を押した（出たら、聞く欄の最初の欄に入る） */
  const [self, setSelf] = useState<string | null>(null);
  const near = useRef<HTMLDivElement>(null);
  /** いちばん新しい操作が Tab か（Tab で送られた画面では、近づいても取りに行かない） */
  const byTab = useRef(false);
  /** 目印がいま近くにあるか（Tab のあいだに近づいて、そのあと指や矢印で動いた人に出すため） */
  const inView = useRef(false);
  const goTo = to ?? self;
  /* 近づいたか */
  useEffect(() => {
    if (want) return;
    if (location.hash === "#help") return setWant(true);
    if (!watch) return;
    const el = near.current;
    if (!el || typeof IntersectionObserver === "undefined") return setWant(true);
    const io = new IntersectionObserver(
      (rows) => {
        inView.current = rows.some((r) => r.isIntersecting);
        if (inView.current && !byTab.current) setWant(true);
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    /* Tab 以外で動いたら「Tab で送られた」を解き、目印が近くにあればそこで出す */
    const moved = () => {
      byTab.current = false;
      if (inView.current) setWant(true);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Tab") byTab.current = true;
      else if (!["Shift", "Control", "Alt", "Meta", "Enter"].includes(e.key)) moved();
    };
    const opts = { capture: true, passive: true } as const;
    addEventListener("keydown", key, true);
    addEventListener("pointerdown", moved, opts);
    addEventListener("wheel", moved, opts);
    addEventListener("touchmove", moved, opts);
    return () => {
      io.disconnect();
      removeEventListener("keydown", key, true);
      removeEventListener("pointerdown", moved, opts);
      removeEventListener("wheel", moved, opts);
      removeEventListener("touchmove", moved, opts);
    };
  }, [want, watch]);
  useEffect(() => {
    if (goTo) setWant(true);
  }, [goTo]);
  useEffect(() => {
    if (!want || Help) return;
    let alive = true;
    import("@/components/live/TipHelp")
      .then((m) => alive && setHelp(() => m.default))
      .catch(() => {
        /* 取れなかった。困ったときの1枚と安心の案内は出ている */
      });
    return () => {
      alive = false;
    };
  }, [want, Help]);
  /* 入口を押した: 出てから、送った先の最初の欄に入る */
  useEffect(() => {
    if (!goTo || !Help) return;
    const raf = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(goTo);
      if (el) {
        el.scrollIntoView({ block: "start" });
        el.querySelector<HTMLElement>("textarea, input:not([type=hidden]):not([tabindex='-1'])")?.focus({ preventScroll: true });
      }
      if (to) onArrived();
      else setSelf(null);
    });
    return () => cancelAnimationFrame(raf);
  }, [goTo, to, Help, onArrived]);
  if (Help) return <Help screen={askScreenOf(at)} error={err} />;
  return (
    <div className="tip-ask-slot">
      <div ref={near} className="tip-ask-mark" aria-hidden />
      <button type="button" className="tip-ask-open" onClick={() => setSelf("#help")}>
        質問する欄を出す（みんなの質問・運営にだけ聞く）
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- 道のり */

/**
 * お届けまでの6つの印。**済んだ印は「済」の札、いまの印は太い字と「いま」の札とピポ**で言う（色だけで言わない）。
 * ピポは、いまの印へ歩いて行って座る。金額が替わると小さく跳ねる。動きを減らす設定では歩かない・跳ねない。
 */
export function TipRoute({ spot, beat }: { spot: Spot; beat?: string }) {
  /* ピポの立つ所。いまの印、無ければ済んだ所の終わり（全部済んだらお届けの印）、どちらも無ければ頭 */
  const at = spot.now ?? Math.min(Math.max(spot.done - 1, 0), STOPS.length - 1);
  const all = spot.done >= STOPS.length;
  const [walking, setWalking] = useState(false);
  const [back, setBack] = useState(false);
  const [hop, setHop] = useState(0);
  const was = useRef(at);
  const beatWas = useRef(beat);
  useEffect(() => {
    if (was.current === at) return;
    setBack(at < was.current);
    was.current = at;
    if (quiet()) return;
    setWalking(true);
    const t = setTimeout(() => setWalking(false), 620);
    return () => clearTimeout(t);
  }, [at]);
  useEffect(() => {
    if (beatWas.current === beat) return;
    beatWas.current = beat;
    if (!quiet()) setHop((n) => n + 1);
  }, [beat]);
  const pose = all ? "cheer" : walking ? "walk" : "sit";
  return (
    <div className="tip-route" style={{ ["--at" as string]: at, ["--n" as string]: STOPS.length }}>
      <ol aria-label="お届けまでの道のり">
        {STOPS.map((label, i) => {
          const done = i < spot.done && i !== spot.now;
          const now = i === spot.now;
          return (
            <li key={label} data-st={now ? "now" : done ? "done" : "todo"} aria-current={now ? "step" : undefined}>
              <span className="tr-dot" aria-hidden>
                {done ? <Icon name="check" size={14} /> : i + 1}
              </span>
              <span className="tr-label">{label}</span>
              <span className="sr-only">{now ? "（いまここ）" : done ? "（済み）" : ""}</span>
            </li>
          );
        })}
      </ol>
      <span
        className="tr-pipo"
        data-pose={pose}
        data-dir={back && pose !== "cheer" ? "back" : undefined}
        data-hop={hop % 2 ? "b" : hop ? "a" : undefined}
        aria-hidden
      >
        <img src={`/tip/pipo-${pose}-s.webp`} alt="" width={pose === "cheer" ? 31 : 38} height={50} />
      </span>
    </div>
  );
}

/** 道のりの下の1行。「お届けまで、あと◯つ」（本人がする段にいるときだけ） */
function TipLeft({ spot }: { spot: Spot }) {
  const n = leftOf(spot);
  if (n === null) return <span className="tip-left-n" />;
  return (
    <span className="tip-left-n">
      いまは「<b>{STOPS[spot.now ?? 0]}</b>」。お届けまで、あと<b>{n}</b>つ
    </span>
  );
}

/* ---------------------------------------------------------------- 案内鳥 */

/**
 * 案内鳥のひとこと。名札は「あやと島案内鳥」（`docs/island-standards.md` §17）。
 * 字が替わったら、案内鳥が1回だけうなずく（動きを減らす設定ではうなずかない。CSS）。
 */
export function TipGuide({ children }: { children: ReactNode }) {
  return (
    <div className="tip-guide">
      <img className="tip-guide-bird" src="/tip/bird-s.webp" alt="" width={67} height={68} />
      <div className="tip-guide-say">
        <span className="tip-guide-name">あやと島案内鳥</span>
        {children}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- あらまし（入っていない人） */

/**
 * 入っていなくても見られる、応援所のあらまし。**金額・送りかた・払いかた・届く先**。
 * 額の下限は口（`/state`）から引く（数字を面に書かない）。読めなければその行を出さない。
 */
export function TipAbout({ lim }: { lim: LimitsRead }) {
  return (
    <section className="panel paper tip-about" aria-labelledby="tip-about-h">
      <h2 id="tip-about-h">どうやって届くの？</h2>
      <div className="tip-about-art" aria-hidden>
        <img className="ta-bird" src="/tip/bird-fly.webp" alt="" width={166} height={134} loading="lazy" />
        <img className="ta-pipo" src="/tip/pipo-hug.webp" alt="" width={103} height={133} loading="lazy" />
      </div>
      <ol className="tip-flow">
        <li>
          <b>YouTube でログイン</b>
          <span>アラートに出る名前は、あなたのチャンネルの名前です。</span>
        </li>
        <li>
          <b>金額とメッセージを決める</b>
          <span>
            1{TIP_NAME}は1円。メッセージは書かなくても送れます。
          </span>
        </li>
        <li>
          <b>Stripe の画面で払う</b>
          <span>カードの番号は、Stripe の画面に入れます。</span>
        </li>
        <li>
          <b>案内鳥が、ピポに届けます</b>
          <span>あやとの配信の画面に、名前とメッセージが出ます。</span>
        </li>
      </ol>
      <dl className="tip-facts">
        {lim.st === "ok" ? (
          <div>
            <dt>いくらから</dt>
            <dd>
              {tipCount(lim.lim.tipYenMin)}（{tipYen(lim.lim.tipYenMin)}）から
            </dd>
          </div>
        ) : lim.st === "wait" ? (
          <div aria-hidden>
            <dt>いくらから</dt>
            <dd>
              <span className="tip-facts-wait" />
            </dd>
          </div>
        ) : null}
        <div>
          <dt>払いかた</dt>
          <dd>
            <Phrase parts={TIP_PAY_WAYS.map((w, i) => (i < TIP_PAY_WAYS.length - 1 ? `${w}・` : w))} />
          </dd>
        </div>
        <div>
          <dt>届く先</dt>
          <dd>
            <Phrase parts={["あやとの YouTube の", "配信の画面と、", "配信のチャット。", "配信していないときは", "出ません。"]} />
          </dd>
        </div>
      </dl>
    </section>
  );
}
