"use client";

/**
 * **表紙の島の枠。** 止まった1枚と入口の札（`GameIsland.tsx` が焼く）の上に、HUD（島を歩く・メニュー・
 * 島の地図・今日の島・島をながめる）と押す面を最初から置いておき、島に触れたときに描き手と板の束
 * （`PlayLayer.tsx`）を取りにいく（G-83）。
 *
 * ## 段（全景と近景）の持ち主はここ（interaction.md 1章）
 *
 * - `want` は頼んだ段（描き手へ渡す）、`view` は描き手が動き始めた段（`data-view`。HUD の出し入れは CSS だけ）。
 *   いつも全景で始め、段を覚えない
 * - 眠り（描き手がまだ来ていない）で「島を歩く」や遊びの場所が押されたら、起こして `want` と `pendingAt` を持ち、
 *   描き手が描けたら動きつきで近景へ降りる
 * - 全景の解（`farLayout`）は、描画の前の `<script>` が1回、起きたあと（と枠が変わったとき・全景へ戻り始めたとき・
 *   案内の行き先が替わったとき）にここが**実測の HUD の箱で**解き直して、札の CSS と描き手の `setFar` に同じものを渡す
 *
 * ## 最初の読み込みに乗るのはここまで
 *
 * pixi・絵の表・板・口は、**触れるまで1バイトも取りにいかない**。解き直しの関数も `<script>` が残したもの
 * （`window.__giFar`）を使い、`farLayout.ts` を import しない（あちらは島の定義と料理の表を連れてくる）。
 * マウスのある広い画面（PC）は、画面が落ち着いたら待たずに描き手を取りにいく（触れる前から住人が歩いている）。
 *
 * ## ページの送りを奪わない（G-80・1.10）
 *
 * 全景の押す面は `touch-action: manipulation`（払い・ピンチはページのまま）、近景は `pan-y`。
 * 指を取るのはジョイスティックの台だけ。全景はキーを取らない（押す面は焦点を持たない）。
 */

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import Today from "@/components/today/Today";
import { rememberVisit } from "@/components/today/visit";
import Icon from "@/components/ui/IconCore";
import { PLACE_LABEL, UI } from "@/content/voice";
import { posterOf } from "./local";
import type { FarBoot, FarOut, Hud, HudKey } from "./farLayout";
import type { Rect } from "./islands/types";
import type { PlayEls } from "./PlayLayer";
import type { Mode } from "./scene";

const PlayLayer = dynamic(() => import("./PlayLayer"), { ssr: false });

type Folk = { icon: string; days: number; score?: number };

/** 押した（指が動かずに離れた）とみなす、動きと時間の上限。描き手（`scene.ts`）と同じ */
const TAP_SLOP = 10;
const TAP_MS = 450;
/** 眠りの全景で遊びの場所・予定地・ツリーを押したとみなす、いちばん小さい当たり（px） */
const TAP_MIN = 48;
/** HUD の実測を 1.6 の表と同じとみなす差（px。7.3 の受け入れと同じ） */
const HUD_SLACK = 2;

type PlaceId = keyof typeof PLACE_LABEL;
/** 全景の札の id（`PLACE_LABEL` の鍵）を、描き手・案内の遊び場の id に（きせかえ小屋だけ名前が違う） */
/* 遊び場の id は `tutorial.ts` の `WARDROBE_AT` と同じ。表紙の束を軽くするため、ここでは字で持つ */
const spotOfPlace = (id: string) => (id === "wear" ? "wardrobe" : id);
const placeOfSpot = (id: string | null) => (id === "wardrobe" ? "wear" : id);
const isPlace = (id: string | null): id is PlaceId => !!id && Object.prototype.hasOwnProperty.call(PLACE_LABEL, id);

/**
 * 要素の箱を、枠の左上からの px で。**offset の連なりで測る**（ロゴの入りの動きの transform に引きずられない）。
 * 出していない（display:none の）要素は null。近景で隠している（visibility:hidden）要素は箱のまま測る
 */
function boxOf(e: HTMLElement, root: HTMLElement): Rect | null {
  if (!e.getClientRects().length) return null;
  let x = 0;
  let y = 0;
  for (let n: HTMLElement | null = e; n; n = n.offsetParent as HTMLElement | null) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  for (let n: HTMLElement | null = root; n; n = n.offsetParent as HTMLElement | null) {
    x -= n.offsetLeft;
    y -= n.offsetTop;
  }
  return [x, y, x + e.offsetWidth, y + e.offsetHeight];
}

/** HUD の箱の実測（interaction.md 1.6）。ロゴの箱は、章の島の面では章の名前の札 */
function measure(fr: HTMLElement, chapter: boolean): Hud {
  const ui = fr.parentElement?.querySelector<HTMLElement>(":scope > .hero-ui") ?? null;
  const pick: [HudKey, HTMLElement | null][] = [
    ["logo", chapter ? fr.querySelector<HTMLElement>(".gi-sign") : (ui?.querySelector<HTMLElement>(".hero-logo") ?? null)],
    ["say", chapter ? null : (ui?.querySelector<HTMLElement>(".hero-say") ?? null)],
    ["today", fr.querySelector<HTMLElement>(".gi-today")],
    ["menu", fr.querySelector<HTMLElement>(".gm-watch")],
    ["islandMap", fr.querySelector<HTMLElement>(".gi-atlas")],
    ["walk", fr.querySelector<HTMLElement>(".gi-walk")],
  ];
  const hud: Hud = {};
  for (const [k, e] of pick) {
    const b = e ? boxOf(e, fr) : null;
    if (b && b[2] > b[0] && b[3] > b[1]) hud[k] = b;
  }
  return hud;
}

/** 解いた CSS を `#gi-far`（`GameIsland` が枠の直後に置いた）へ。無ければ作る（ブラウザで描いた面） */
function writeFar(css: string) {
  let st = document.getElementById("gi-far");
  if (!st) {
    st = document.createElement("style");
    st.id = "gi-far";
    document.head.appendChild(st);
  }
  if (st.textContent !== css) st.textContent = css;
}

/**
 * 段が替わったあとの焦点を当てる。出てくる側の道具は、`visibility` を 0.25s 遅らせて戻す（1.1 の「終わりの 150ms で出す」）
 * ので、描き手の動きが短いとまだ隠れていて焦点を受けない。そのときは戻りしだい（transitionend か 0.45s）当て直す。
 * 待つあいだに人が別の所へ焦点を移していたら、奪わない
 */
function focusSoon(el: HTMLElement | null) {
  if (!el) return;
  const before = document.activeElement;
  el.focus({ preventScroll: true });
  if (document.activeElement === el) return;
  const t = window.setTimeout(done, 450);
  function done() {
    window.clearTimeout(t);
    el!.removeEventListener("transitionend", done);
    if (document.activeElement === before || document.activeElement === document.body) el!.focus({ preventScroll: true });
  }
  el.addEventListener("transitionend", done);
}

export default function GameLive({
  island,
  folk,
  cover,
  box,
  minimap,
  children,
}: {
  island: string;
  folk: Folk[];
  /** 表紙のときだけ「今日の島」を置き、「島に降りた」を書き留める */
  cover: boolean;
  /** 島の外形（ワールド単位。`IslandDef.far.box`）。島をながめるボタンの点を置く */
  box: Rect;
  /** 島の外形の線（ワールド単位の SVG の path。島をながめるボタンの中の小さい地図） */
  minimap: string;
  children: ReactNode;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const stickBase = useRef<HTMLDivElement>(null);
  const stickKnob = useRef<HTMLDivElement>(null);
  const menuSlot = useRef<HTMLDivElement>(null);
  const watch = useRef<HTMLButtonElement>(null);
  const walkBtn = useRef<HTMLButtonElement>(null);
  const dot = useRef<HTMLSpanElement>(null);
  /** 描き手を呼んだか（呼んだら外さない） */
  const [woke, setWoke] = useState(false);
  /** 描き手が描き終わったか（止まった1枚を下げる） */
  const [live, setLive] = useState(false);
  const [poster, setPoster] = useState<"phone" | "wide" | null>(null);
  /** 枠の大きさ（今日の島の置き場を決める。焼いた HTML は幅を知らないので、測るまでは出さない） */
  const [size, setSize] = useState<{ W: number; H: number } | null>(null);
  const press = useRef<{ id: number; x: number; y: number; t: number } | null>(null);

  /** 頼んだ段（描き手へ渡す）。いつも全景で始め、覚えない */
  const [want, setWant] = useState<Mode>("far");
  /** 描き手が動き始めた段（`data-view`）。HUD の出し入れはこれだけを見る */
  const [view, setView] = useState<Mode>("far");
  /** 近景へ降ろす遊び場の鍵（眠りで押された・全景の札・描き手の onFarPick）。降りきったら消す */
  const [pendingAt, setPendingAt] = useState<string | null>(null);
  /** 全景の解（`farLayout`） */
  const [far, setFar] = useState<FarOut | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  /** メニューのタイルに新しいもの（時計の赤い点） */
  const [fresh, setFresh] = useState(false);
  /** 住人と話している（HUD を隠す） */
  const [talk, setTalk] = useState(false);
  /** 案内の行き先（`tutorial.ts` の at）。時計の輪・全景の札の輪に使う */
  const [guide, setGuide] = useState<string | null>(null);
  const guideRef = useRef<string | null>(null);
  guideRef.current = guide;
  /** 段が替わったときだけ読み上げる1行 */
  const [said, setSaid] = useState("");
  /** 押したボタンで段を替えたときだけ、終わりで焦点を移す（読み込みや描き手の都合では焦点を動かさない） */
  const focusNext = useRef<"surface" | "walk" | null>(null);
  /** `<script>` が残した解く関数と数（無ければ束を取りにいく） */
  const fns = useRef<FarBoot | null>(null);
  const chapter = !cover;

  const wake = useCallback(() => setWoke(true), []);

  /*
   * ---- 全景を解く（interaction.md 2.4） ----
   * 枠は描画の前の `<script>` と同じく `getBoundingClientRect` で測る（端数まで同じにする。86svh は 725.84px のように割れる）。
   * HUD の実測が 1.6 の表と 2px 以内なら、表の箱で解く。`<script>` と同じ入力になり、起きたときに札が1つも動かない
   * （実測の offset は整数に丸まるので、そのまま渡すと 0.2px の差で候補の選びが替わることがある）
   */
  const solve = useCallback(() => {
    const f = fns.current;
    const fr = frame.current;
    if (!f || !fr) return;
    const r = fr.getBoundingClientRect();
    const W = r.width;
    const H = r.height;
    if (!W || !H) return;
    const t = f.F(f.I, W, H).hud;
    for (const k of f.X.drop) delete t[k];
    const m = measure(fr, chapter);
    const keys = Object.keys(t) as HudKey[];
    const same =
      keys.length === Object.keys(m).length && keys.every((k) => !!m[k] && m[k]!.every((v, i) => Math.abs(v - t[k]![i]) <= HUD_SLACK));
    const g = guideRef.current;
    const out = f.F(f.I, W, H, same ? t : m, isPlace(placeOfSpot(g)) ? (placeOfSpot(g) as PlaceId) : null);
    writeFar(f.C(out, W, H, f.I, f.X.posters));
    setFar(out);
    setSize((o) => (o && o.W === W && o.H === H ? o : { W, H }));
  }, [chapter]);

  useEffect(() => {
    const g = (window as unknown as { __giFar?: FarBoot }).__giFar;
    const same = !!g && g.I.box.every((v, i) => Math.abs(v - box[i]) < 0.5);
    if (same) {
      fns.current = g!;
      solve();
      return;
    }
    /* ブラウザで描いた面（`GameGate`・面の移り）は `<script>` が走らない。解く束をあとから取る */
    let alive = true;
    Promise.all([import("./farLayout"), import("./islands")]).then(([m, isl]) => {
      const def = isl.gameIslandOf(island);
      if (!alive || !def) return;
      fns.current = {
        F: m.farLayout,
        C: m.farCss,
        I: m.farIn(def),
        X: { posters: m.posterBoxes(def.poster), drop: chapter ? ["say", "today"] : [] },
      };
      solve();
    });
    return () => {
      alive = false;
    };
  }, [island, box, chapter, solve]);

  /* 枠の大きさが替わったら、rAF で1回にまとめて解き直す */
  useEffect(() => {
    const el = frame.current!;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(solve);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [solve]);

  /* 案内の行き先が替わったら（ふちの札・輪） */
  useEffect(() => {
    solve();
  }, [guide, solve]);

  const onMode = useCallback(
    (m: Mode, phase: "start" | "end") => {
      if (phase === "start") {
        setView(m);
        setWant(m);
        if (m === "far") solve();
        return;
      }
      if (m === "near") setPendingAt(null);
      setSaid(m === "near" ? UI.nowNear : UI.nowFar);
      const to = focusNext.current;
      focusNext.current = null;
      if (to === "surface" && m === "near") focusSoon(surface.current);
      else if (to === "walk" && m === "far") focusSoon(walkBtn.current);
    },
    [solve],
  );
  /** 近景へ、その場所の前に降りる（全景の遊びの場所の札・描き手の onFarPick・眠りで押した所） */
  const pick = useCallback(
    (spot: string) => {
      wake();
      focusNext.current = "surface";
      /* 全景の札の id は PLACE_LABEL の鍵（きせかえ小屋は "wear"）。描き手と案内の遊び場の id は "wardrobe" */
      setPendingAt(spotOfPlace(spot));
      setWant("near");
    },
    [wake],
  );
  const onFarPick = useCallback((spot: string) => pick(spot), [pick]);
  /** 主人公の足元を、島をながめるボタンの小さい地図の点へ（React を通さない） */
  const onMove = useCallback(
    (x: number, y: number) => {
      const d = dot.current;
      if (!d) return;
      const k = 1 / Math.max(box[2] - box[0], box[3] - box[1]);
      d.style.left = `${50 + (x - (box[0] + box[2]) / 2) * k * 100}%`;
      d.style.top = `${50 + (y - (box[1] + box[3]) / 2) * k * 100}%`;
      d.hidden = false;
    },
    [box],
  );

  /* 表紙のときは、ここが「島に降りた」を書き留める（`components/isle/IsleStage.tsx` と同じ。読むのは「今日の島」） */
  useEffect(() => {
    if (cover) rememberVisit();
  }, [cover]);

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

  /*
   * 押す面。触れたら描き手を呼ぶ。描き手が届く前の全景で「押した」（指が動かずに離れた）なら、
   * 遊びの場所・予定地・ツリーの絵の上かを見て、そこへ降りる（1.2。地面や家の絵なら何もしない）。
   * 届いたあとは描き手が自分で見る（`onFarPick`）
   */
  const onDown = (e: PointerEvent) => {
    if (e.button > 0) return;
    wake();
    if (live || view !== "far") return;
    press.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const onUp = (e: PointerEvent) => {
    const p = press.current;
    press.current = null;
    if (live || view !== "far" || !p || p.id !== e.pointerId) return;
    if (performance.now() - p.t > TAP_MS || Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_SLOP) return;
    const f = fns.current;
    const fr = frame.current;
    if (!f || !far || !fr) return;
    const r = fr.getBoundingClientRect();
    const tx = e.clientX - r.left;
    const ty = e.clientY - r.top;
    const W = r.width;
    const H = r.height;
    const order = ["play", "plot", "tree"];
    for (const kind of order) {
      for (const o of f.I.others) {
        if (o.kind !== kind || o.id.startsWith("reserved:") || (kind === "play" && !o.label)) continue;
        const a = o.art;
        let x0 = (a[0] - far.cx) * far.s + W / 2;
        let x1 = (a[2] - far.cx) * far.s + W / 2;
        let y0 = (a[1] - far.cy) * far.s + H / 2;
        let y1 = (a[3] - far.cy) * far.s + H / 2;
        const ex = Math.max(0, (TAP_MIN - (x1 - x0)) / 2);
        const ey = Math.max(0, (TAP_MIN - (y1 - y0)) / 2);
        x0 -= ex;
        x1 += ex;
        y0 -= ey;
        y1 += ey;
        if (tx >= x0 && tx <= x1 && ty >= y0 && ty <= y1) {
          pick(o.id);
          return;
        }
      }
    }
  };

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

  const phone = size ? size.W < 640 : null;
  /* 今日の島: スマホは下の帯、広い枠は左の列。低い広い枠（縦 640 未満）はメニューの中（decisions 4-6） */
  const todayPlace = cover && size ? (phone ? "bar" : size.H >= 640 ? "corner" : null) : null;
  const places = far ? far.plates.filter((p) => p.kind !== "door") : [];
  const guideMenu = !!guide && guide.startsWith("menu:") && !menuOpen;
  const near = view === "near";

  return (
    <div
      className="gi-frame"
      ref={frame}
      data-live={live ? "1" : undefined}
      data-poster={poster ?? undefined}
      data-view={view}
      data-talk={talk ? "1" : undefined}
    >
      <div className="gi-world" ref={host} />
      {/* 止まった1枚と、入口の札（`GameIsland.tsx` が焼く） */}
      {children}

      {/* 遊びの場所の小さい札（広い枠と、案内の行き先。interaction.md 2.3）。押すと近景でその前に降りる */}
      <div className="gi-places">
        {places.map((p) =>
          isPlace(p.id) ? (
            <button
              key={p.id}
              type="button"
              className={`gi-place${p.kind === "edge" ? " is-edge" : ""}${guide === spotOfPlace(p.id) ? " is-guide" : ""}`}
              data-place={p.id}
              data-side={p.kind === "edge" ? (size && p.rect[0] > size.W / 2 ? "r" : "l") : undefined}
              style={{ transform: `translate(${p.rect[0]}px, ${p.rect[1]}px)`, width: p.rect[2] - p.rect[0] }}
              onClick={() => pick(p.id)}
            >
              {p.kind === "edge" && (
                /* 画面の外を指す印は、札の外の丸い玉に塗りの三角（字の並びに「く」と読める線を混ぜない） */
                <svg className="gi-place-arrow" viewBox="0 0 16 16" width={16} height={16} aria-hidden="true">
                  <circle cx="8" cy="8" r="8" fill="currentColor" />
                  <path d="M10.2 4.2v7.6L4.4 8z" fill="#fff" />
                </svg>
              )}
              {PLACE_LABEL[p.id]}
            </button>
          ) : null,
        )}
      </div>

      {/* 島を歩く（全景の下のまん中）。眠りで押されたら起こして、描けたら近景へ */}
      <button
        type="button"
        className="gi-walk"
        ref={walkBtn}
        onClick={() => {
          wake();
          focusNext.current = "surface";
          setWant("near");
        }}
      >
        <Icon name="walk" size={22} tone="ink" />
        <span>{UI.walk}</span>
      </button>

      {/* 島をながめる（近景の左上。メニューと左右対称）。丸の中は島の小さい地図と自分の点 */}
      <button
        type="button"
        className="gi-look"
        onClick={() => {
          focusNext.current = "walk";
          setWant("far");
        }}
      >
        <span className="gi-look-face" aria-hidden="true">
          <svg viewBox={`${box[0]} ${box[1]} ${box[2] - box[0]} ${box[3] - box[1]}`} preserveAspectRatio="xMidYMid meet">
            <path d={minimap} />
          </svg>
          <span className="gi-look-dot" ref={dot} hidden />
        </span>
        <span className="gi-look-cap">{UI.lookAround}</span>
      </button>

      <div
        className="gi-surface"
        ref={surface}
        tabIndex={near ? 0 : -1}
        role={near ? "application" : undefined}
        aria-label={near ? "島" : undefined}
        aria-hidden={near ? undefined : true}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={() => (press.current = null)}
        onPointerMove={(e) => e.pointerType === "mouse" && wake()}
        onFocus={wake}
      />

      {/* ジョイスティック（近景だけ）。**いつも同じ場所に見えていて、ここだけが指を取る** */}
      <div className="gi-stick" ref={stickBase} aria-hidden onPointerDown={wake}>
        <div className="gi-knob" ref={stickKnob} />
      </div>

      {/*
        メニュー（時計。interaction.md 3.1）。眠りでも押せる。パネルは遊ぶ層が `.gm-slot` に出す
      */}
      <div className="gm" data-open={menuOpen ? "true" : "false"} data-fresh={fresh ? "true" : "false"}>
        <button
          type="button"
          className={guideMenu ? "gm-watch is-guide" : "gm-watch"}
          ref={watch}
          aria-expanded={menuOpen}
          aria-controls="gm-panel"
          onClick={() => {
            wake();
            setMenuOpen((o) => !o);
          }}
        >
          <span className="gm-face" aria-hidden="true">
            <svg viewBox="0 0 40 40">
              <circle cx="20" cy="20" r="17" className="gm-ring" />
              <g className="gm-grid">
                <rect x="11" y="11" width="5" height="5" rx="1.5" />
                <rect x="17.5" y="11" width="5" height="5" rx="1.5" />
                <rect x="24" y="11" width="5" height="5" rx="1.5" />
                <rect x="11" y="17.5" width="5" height="5" rx="1.5" />
                <rect x="17.5" y="17.5" width="5" height="5" rx="1.5" />
                <rect x="24" y="17.5" width="5" height="5" rx="1.5" />
                <rect x="11" y="24" width="5" height="5" rx="1.5" />
                <rect x="17.5" y="24" width="5" height="5" rx="1.5" />
                <rect x="24" y="24" width="5" height="5" rx="1.5" />
              </g>
            </svg>
          </span>
          <span className="gm-cap">{UI.menu}</span>
          <span className="gm-dot" aria-hidden="true" />
        </button>
        <div className="gm-slot" ref={menuSlot} />
      </div>

      {/* 島の連なり（ほかの島）へ。島の移動は全景だけ */}
      <Link className="gi-atlas" href="/island" prefetch={false} aria-label={UI.atlas}>
        <span className="gi-atlas-btn">
          <Icon name="map" size={20} />
        </span>
      </Link>

      {/* 今日の島（表紙だけ）。箱は焼いた HTML から在り、中身は測ってから出す（`app/css/today.css`） */}
      {cover && <div className="gi-today">{todayPlace && <Today place={todayPlace} />}</div>}

      {/* 段が替わったときだけ読み上げる（画面には出さない） */}
      <p className="sr-only" role="status">
        {said}
      </p>

      {woke && els && (
        <PlayLayer
          island={island}
          els={els}
          folk={folk}
          firstTap={null}
          poster={poster}
          onReady={onReady}
          mode={want}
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
