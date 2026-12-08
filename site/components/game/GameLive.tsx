"use client";

/**
 * **表紙の島の枠。** 止まった1枚（`GameIsland.tsx` が焼く絵と入口のリンク）の上に、
 * 島を動かすための受け口（押す面・ジョイスティック・寄せ引き）を最初から置いておき、
 * 島に触れたときに描き手と板の束（`PlayLayer.tsx`）を取りにいく（G-83）。
 *
 * ## 最初の読み込みに乗るのはここまで
 *
 * pixi・絵の表・板・口は、**触れるまで1バイトも取りにいかない**。表紙を開いただけの人には
 * 絵1枚と、9つの入口のリンク（`<a>`。検索と読み上げにもそのまま届く）だけが届く。
 * 描き手が届くまでに入口を押した人は、そのリンクでそのまま面へ行く。
 *
 * 取りにいくきっかけ: 島を押した・ジョイスティックに触れた・寄せ引きを押した・島に焦点が来た。
 * マウスのある広い画面（PC）は、画面が落ち着いたら待たずに取りにいく（触れる前から住人が歩いている）。
 *
 * ## ページの送りを奪わない（G-80）
 *
 * 押す面は `touch-action: pan-y`（縦に払えばページが動く）。指を取るのはジョイスティックの台だけ。
 * 矢印キーは島を押すか島に焦点が来てからで、それまではページを送る。
 */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import Today from "@/components/today/Today";
import { rememberVisit } from "@/components/today/visit";
import Icon from "@/components/ui/IconCore";
import { UI } from "@/content/voice";
import { posterOf } from "./local";
import type { FarOut } from "./farLayout";
import type { PlayEls } from "./PlayLayer";
import type { Mode } from "./scene";

const PlayLayer = dynamic(() => import("./PlayLayer"), { ssr: false });

type Folk = { icon: string; days: number; score?: number };
type Tap = { x: number; y: number };

/** 押した（指が動かずに離れた）とみなす、動きと時間の上限。描き手（`scene.ts`）と同じ */
const TAP_SLOP = 10;
const TAP_MS = 450;

export default function GameLive({
  island,
  folk,
  cover,
  style,
  children,
}: {
  island: string;
  folk: Folk[];
  /** 表紙のときだけ「今日の島」を置き、「島に降りた」を書き留める */
  cover: boolean;
  style: CSSProperties;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const stickBase = useRef<HTMLDivElement>(null);
  const stickKnob = useRef<HTMLDivElement>(null);
  /** 描き手を呼んだか（呼んだら外さない） */
  const [woke, setWoke] = useState(false);
  /** 描き手が描き終わったか（止まった1枚を下げ、入口のリンクを描き手に譲る） */
  const [live, setLive] = useState(false);
  const [firstTap, setFirstTap] = useState<Tap | null>(null);
  const [poster, setPoster] = useState<"phone" | "wide" | null>(null);
  /** 「今日の島」の置き場。測るまでは出さない（焼いた HTML は幅を知らない） */
  const [phone, setPhone] = useState<boolean | null>(null);
  const [zoom, setZoom] = useState<{ i: number; n: number } | null>(null);
  const zoomFn = useRef<((d: 1 | -1) => void) | null>(null);
  const zoomWait = useRef<(1 | -1)[]>([]);
  const press = useRef<{ id: number; x: number; y: number; t: number } | null>(null);

  /*
   * ---- 0053 の契約（interaction.md 7.0）。段・引きの解・メニューの持ち主はここ ----
   * 契約の仮: 形と受け渡しだけで、まだ段を替えるボタン（島を歩く・島をながめる）も引きの解も無い。包み C が入れる
   */
  /** 段。いつも引きで始め、覚えない（localStorage に置かない）。描き手の切り替えの始めで合わせる */
  const [mode, setMode] = useState<Mode>("far");
  /** 寄りへ降ろす遊び場の鍵（眠りで押された・引きの札・描き手の onFarPick）。降りきったら消す */
  const [pendingAt, setPendingAt] = useState<string | null>(null);
  /** 引きの解（`farLayout`）。契約の仮: まだ解かない */
  const [far] = useState<FarOut | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  /** メニューのタイルに新しいもの（時計の赤い点） */
  const [fresh, setFresh] = useState(false);
  /** 住人と話している（HUD を隠す） */
  const [talk, setTalk] = useState(false);
  /** 案内の行き先（`tutorial.ts` の at）。時計の輪・引きの札の輪に使う */
  const [guide, setGuide] = useState<string | null>(null);
  /** 主人公の足元（島をながめるボタンの点）。毎回 React を通さない */
  const moved = useRef<{ x: number; y: number } | null>(null);
  const menuSlot = useRef<HTMLDivElement>(null);
  const watch = useRef<HTMLButtonElement>(null);
  const onMode = useCallback((m: Mode, phase: "start" | "end") => {
    if (phase === "start") setMode(m);
    else if (m === "near") setPendingAt(null);
  }, []);
  const onFarPick = useCallback((spot: string) => {
    setPendingAt(spot);
    setMode("near");
  }, []);
  const onMove = useCallback((x: number, y: number) => {
    moved.current = { x, y };
  }, []);

  const wake = useCallback(() => setWoke(true), []);

  /* 表紙のときは、ここが「島に降りた」を書き留める（`components/isle/IsleStage.tsx` と同じ。読むのは「今日の島」） */
  useEffect(() => {
    if (cover) rememberVisit();
  }, [cover]);

  useEffect(() => {
    const el = frame.current!;
    const ro = new ResizeObserver(() => setPhone(el.clientWidth < 640));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* 最初の1枚を作る道具（`tools/sprites/gameposter.mjs`）だけが使う。本番の面では開かない（`local.ts`） */
  useEffect(() => {
    const p = posterOf();
    if (p) {
      setPoster(p);
      setWoke(true);
    }
  }, []);

  /* マウスのある広い画面は、画面が落ち着いたら待たずに島を動かす */
  useEffect(() => {
    if (!window.matchMedia("(min-width: 640px) and (hover: hover) and (pointer: fine)").matches) return;
    let idle = 0;
    const go = () => {
      const ric = (window as unknown as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
      idle = ric ? ric(wake, { timeout: 2500 }) : window.setTimeout(wake, 600);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      window.removeEventListener("load", go);
      const cic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
      if (cic) cic(idle);
      else window.clearTimeout(idle);
    };
  }, [wake]);

  /* 描き手が届く前の「押した」。離したときに押したところを覚えて、描けたらそこへ歩く */
  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    wake();
    if (live) return;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onUp = (e: PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (live || !p || p.id !== e.pointerId) return;
    if (performance.now() - p.t > TAP_MS || Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP) return;
    const r = surface.current!.getBoundingClientRect();
    setFirstTap({ x: e.clientX - r.left, y: e.clientY - r.top });
  };

  const zoomBy = (d: 1 | -1) => {
    if (zoomFn.current) zoomFn.current(d);
    else {
      zoomWait.current.push(d);
      wake();
    }
  };
  const bindZoom = useCallback((fn: ((d: 1 | -1) => void) | null) => {
    zoomFn.current = fn;
    if (fn) for (const d of zoomWait.current.splice(0)) fn(d);
  }, []);
  const onZoom = useCallback((i: number, n: number) => setZoom({ i, n }), []);
  const onReady = useCallback(() => setLive(true), []);

  const [els, setEls] = useState<PlayEls | null>(null);
  useEffect(() => {
    if (!woke || els) return;
    setEls({
      host: host.current!,
      surface: surface.current!,
      keys: surface.current!,
      stickBase: stickBase.current!,
      stickKnob: stickKnob.current!,
      menuSlot: menuSlot.current!,
      watch: watch.current!,
    });
  }, [woke, els]);

  return (
    <div
      className="gi-frame"
      ref={frame}
      style={style}
      data-live={live ? "1" : undefined}
      data-poster={poster ?? undefined}
      data-today={cover && phone ? "bar" : undefined}
      data-view={mode}
      data-talk={talk ? "1" : undefined}
    >
      <div className="gi-world" ref={host} />
      {/* 止まった1枚と、入口のリンク（`GameIsland.tsx` が焼く） */}
      {children}
      <div
        className="gi-surface"
        ref={surface}
        tabIndex={0}
        role="application"
        aria-label="島（押したところへ歩く。矢印キーでも歩ける）"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (press.current = null)}
        onPointerMove={(e) => e.pointerType === "mouse" && wake()}
        onFocus={wake}
      />

      {/* ジョイスティック。**いつも同じ場所に見えていて、ここだけが指を取る** */}
      <div className="gi-stick" ref={stickBase} aria-hidden onPointerDown={wake}>
        <div className="gi-knob" ref={stickKnob} />
      </div>

      {/* 寄せ引き。決まった段だけ（G-82）。指2本の拡大はページのまま */}
      <div className="gi-zoom">
        <button type="button" onClick={() => zoomBy(1)} disabled={!!zoom && zoom.i >= zoom.n - 1} aria-label="寄る">
          <Icon name="plus" size={18} />
        </button>
        <button type="button" onClick={() => zoomBy(-1)} disabled={!!zoom && zoom.i <= 0} aria-label="引く">
          <Icon name="minus" size={18} />
        </button>
      </div>

      {/* 島の連なり（ほかの島）へ */}
      <Link className="gi-atlas" href="/island" prefetch={false} aria-label={UI.atlas}>
        <Icon name="map" size={18} />
      </Link>

      {/* 今日の島。表紙のときだけ。スマホは島の下ふちに寝かせ、広い画面は隅に置く（`app/css/today.css`） */}
      {cover &&
        phone !== null &&
        (phone ? (
          <div className="isle-today gi-today">
            <Today place="bar" />
          </div>
        ) : (
          <Today place="corner" />
        ))}

      {/*
        メニュー（時計。interaction.md 3.1）。眠りでも押せる。パネルは遊ぶ層が `.gm-slot` に出す。
        契約の仮: 形だけ置いて CSS で隠してある（見た目・出し入れは包み C、パネルの中身は包み D）
      */}
      <div className="gm" data-open={menuOpen ? "true" : "false"} data-fresh={fresh ? "true" : "false"}>
        <button
          type="button"
          className="gm-watch"
          ref={watch}
          aria-expanded={menuOpen}
          aria-controls="gm-panel"
          onClick={() => {
            wake();
            setMenuOpen((o) => !o);
          }}
        >
          <span className="gm-face" aria-hidden="true" />
          <span className="gm-cap">{UI.menu}</span>
          <span className="gm-dot" aria-hidden="true" />
        </button>
        <div className="gm-slot" ref={menuSlot} />
      </div>

      {woke && els && (
        <PlayLayer
          island={island}
          els={els}
          folk={folk}
          firstTap={firstTap}
          poster={poster}
          onReady={onReady}
          bindZoom={bindZoom}
          onZoom={onZoom}
          mode={mode}
          pendingAt={pendingAt}
          onMode={onMode}
          onFarPick={onFarPick}
          far={far}
          menuOpen={menuOpen}
          setMenuOpen={setMenuOpen}
          onFresh={setFresh}
          onTalk={setTalk}
          onMove={onMove}
          cover={cover}
          onGuide={setGuide}
        />
      )}
    </div>
  );
}
