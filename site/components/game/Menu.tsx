"use client";

/**
 * **メニューのパネル（時計の下に広がるタイル。0053 決定4・G-88・interaction.md 3章）。**
 *
 * 時計（`.gm-watch`）と開け閉めの状態は島の枠（`GameLive.tsx`）が持ち、眠り（描き手が来る前）でも押せる。
 * ここは時計の下の `.gm-slot` へパネルを出し、閉じる道（幕・とじる・Esc・戻る・焦点が外へ出た・
 * タイルを押した）を受け持つ。全画面にしない（島は幕の向こうに見えている）。
 *
 * - タイルは 持ち物・料理図鑑・建設クエスト（オーナーの指摘 2026-12-08 22:35 と運営の決定 1-7。
 *   料理を手に持つ姿は、島のきせかえ小屋で選ぶ。メニューには置かない）
 * - 見出しの行に自分の姿・名前・コイン・ジュエル。ログインしていない人は姿だけ
 * - 新しいものがあるタイルに赤い点（色だけに頼らず、読み上げにも「新しいものがあります」）
 * - **Tab を閉じこめない**（`aria-modal` を付けない。開閉ボタン＋中身の形）
 * - 戻るで閉じる。開いたときに履歴を1つ積み（Next の `history.state` を消さないよう広げる）、
 *   戻る以外で閉じたときは、自分の積んだ1つが上にあるときだけ1つ戻す
 * - パネルの右上に「？」（決定 1-1）。タイルの機能を1行ずつ。数の仕組みは書かない
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AYATO_SRC } from "@/lib/ayatoArt";
import { GAME_RECIPES, PLOTS, dishKey, type Me } from "@/content/game";
import { UI } from "@/content/voice";
import { plotArt, sceneDish } from "./art";
import { figureOf, type Look } from "./look";
import { storeKey } from "./local";
import { Coin, Jewel } from "./ui";

export type TileId = "bag" | "book" | "island";

/** タイル。名前は中身をそのまま言う（日本語の手引き 4章 T9・T1・T10） */
export const TILES: readonly { id: TileId; label: string; img: string }[] = [
  { id: "bag", label: "持ち物", img: "/tip/satchel.webp" },
  { id: "book", label: "料理図鑑", img: sceneDish("hottarakashi-bread") },
  /* 建設クエストは「工事中」の足場の絵（建つ前の姿と同じ1枚） */
  { id: "island", label: "建設クエスト", img: (PLOTS[0] && plotArt(PLOTS[0].id, false).src) || "/game/plot/scaffold.webp" },
];

/** 「？」の吹き出し（日本語の手引き 5章 H9。タイルとお金の言葉を1行ずつ） */
const HELP: readonly [string, string][] = [
  ["持ち物", "持っている材料と料理"],
  ["料理図鑑", "作った料理と★"],
  ["建設クエスト", "みんなで建てる、配信で見た建物"],
  ["コイン", "おつかいや市場で手に入り、レシピや買い物に使うお金"],
  ["ジュエル", "かまどや小鳥の待ち時間を、すぐ終わらせる石"],
];

/* ------------------------------------------------------------ 赤い点（interaction.md 3.5） */

const SEEN_KEY = "menu-seen";
type MenuSeen = Partial<Record<TileId, number>>;

/**
 * タイルごとの「いまの数」。増えたら新しいものがある。
 * 持ち物は鍵の種類の数（同じものが増えただけでは点を出さない）、図鑑は「持っている」と「作った」の数。
 * 建設クエストは新しいものの決まりがまだ無いので数えない（いつも 0）
 */
export function menuCounts(me: Me): Record<TileId, number> {
  const bag = Object.values(me.bag).filter((n) => n > 0).length;
  let book = 0;
  for (const r of GAME_RECIPES) {
    const made = (me.cooked[r.slug] ?? 0) > 0;
    const have = made || me.seen.includes(r.slug) || me.recipes.includes(r.slug) || (me.bag[dishKey(r.slug)] ?? 0) > 0;
    book += (have ? 1 : 0) + (made ? 1 : 0);
  }
  return { bag, book, island: 0 };
}

function readMenuSeen(): MenuSeen {
  try {
    return JSON.parse(localStorage.getItem(storeKey(SEEN_KEY)) ?? "{}") as MenuSeen;
  } catch {
    return {};
  }
}
function writeMenuSeen(s: MenuSeen) {
  try {
    localStorage.setItem(storeKey(SEEN_KEY), JSON.stringify(s));
  } catch {
    /* 覚えられない端末では、点が開くたびに消えるだけ */
  }
}

/**
 * タイルの赤い点。**はじめて数を見たときは点を出さない**（覚えていない＝新しい、にすると、
 * 島に来た全員の時計に最初から点が付いて、点の意味が無くなる）。数が減ったら覚えも下げる
 * （使って減ってからまた増えたときに、点を出すため）
 */
export function useMenuFresh(me: Me | null) {
  const [seen, setSeen] = useState<MenuSeen>({});
  const loaded = useRef(false);
  const now = useMemo(() => (me ? menuCounts(me) : null), [me]);
  useEffect(() => {
    if (!now) return;
    const base = loaded.current ? seen : readMenuSeen();
    loaded.current = true;
    const next: MenuSeen = { ...base };
    let changed = !Object.is(base, seen);
    for (const id of Object.keys(now) as TileId[]) {
      const v = next[id];
      if (v === undefined || now[id] < v) {
        next[id] = now[id];
        changed = true;
      }
    }
    if (changed) {
      setSeen(next);
      writeMenuSeen(next);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 数が変わったときだけ見直す
  }, [now]);
  const fresh = useMemo(() => {
    const f: Record<TileId, boolean> = { bag: false, book: false, island: false };
    if (!now) return f;
    for (const id of Object.keys(f) as TileId[]) f[id] = seen[id] !== undefined && now[id] > (seen[id] ?? 0);
    return f;
  }, [now, seen]);
  const mark = useCallback(
    (id: TileId) => {
      if (!now) return;
      setSeen((s) => {
        if (s[id] === now[id]) return s;
        const next = { ...s, [id]: now[id] };
        writeMenuSeen(next);
        return next;
      });
    },
    [now],
  );
  return { fresh, any: fresh.bag || fresh.book || fresh.island, mark };
}

/* ------------------------------------------------------------ 「？」 */

/**
 * 見出しの右の丸い「？」（決定 1-1）。押すとその場に小さな吹き出し。
 * 閉じる: もう一度押す・外を押す・Esc（Esc はメニューを閉じずに吹き出しだけ閉じる）。
 * 包みの分け方では「？」の部品は別の包み（パネルと字）が作る。届いたら、統合でそちらの1つにまとめる
 */
function MenuHelp() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      /* メニューの Esc より先に受けて、吹き出しだけを閉じる */
      e.stopImmediatePropagation();
      e.preventDefault();
      setOpen(false);
    };
    window.addEventListener("pointerdown", down, true);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", down, true);
      window.removeEventListener("keydown", key, true);
    };
  }, [open]);
  return (
    <div className="gm-help" ref={ref}>
      <button
        type="button"
        className="gm-help-btn"
        aria-label="メニューって？"
        aria-expanded={open}
        aria-controls="gm-help-pop"
        onClick={() => setOpen((o) => !o)}
      >
        <span aria-hidden="true">？</span>
      </button>
      {open && (
        <div className="gm-help-pop" id="gm-help-pop" role="note">
          <ul>
            {HELP.map(([k, v]) => (
              <li key={k}>
                <b>{k}</b>
                <span>{v}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------ パネル */

/** 戻るで閉じるために積む履歴の印 */
const MENU_STATE = "gameMenu";
const ourEntry = () => !!(window.history.state as Record<string, unknown> | null)?.[MENU_STATE];

export default function Menu({
  slot,
  watch,
  open,
  setOpen,
  me,
  name,
  look,
  fresh,
  guide,
  onTile,
  extra,
}: {
  /** パネルを出す所（`.gm-slot`） */
  slot: HTMLElement;
  /** 時計（`.gm-watch`）。Esc・とじるで閉じたら焦点をここへ */
  watch: HTMLElement;
  open: boolean;
  setOpen: (o: boolean) => void;
  /** 読めていなければ null（見出しは姿だけ） */
  me: Me | null;
  /** 自分の名前（ログインしている人だけ） */
  name: string | null;
  look: Look | null;
  fresh: Record<TileId, boolean>;
  /** 案内が指しているタイル（`menu:<id>` の id） */
  guide: string | null;
  onTile: (id: TileId) => void;
  /** パネルの下に足すもの（近景と低い広い枠の、今日の島と一言） */
  extra: ReactNode;
}) {
  const first = useRef<HTMLButtonElement>(null);
  /** 戻るで閉じた（自分の積んだ履歴は、もう戻されている） */
  const byPop = useRef(false);
  /** 履歴を積んだ */
  const pushed = useRef(false);
  /* 開け閉めの口は描くたびに新しいものを持つ（下の効き目は open だけで回す。口が替わっただけで
     「閉じた」とみなして履歴を戻さないため） */
  const live = useRef({ open, setOpen, watch, slot });
  live.current = { open, setOpen, watch, slot };

  const close = useCallback((refocus: boolean) => {
    live.current.setOpen(false);
    if (refocus) live.current.watch.focus({ preventScroll: true });
  }, []);

  /* 開いたとき: 履歴を1つ積む・キーボードで開いたときだけ焦点を最初のタイルへ */
  useEffect(() => {
    if (!open) return;
    const { watch: w, slot: sl } = live.current;
    byPop.current = false;
    if (!ourEntry()) {
      window.history.pushState({ ...(window.history.state ?? {}), [MENU_STATE]: 1 }, "");
      pushed.current = true;
    }
    /* 時計に :focus-visible が付いている＝キーボードで押した（指・マウスで押したときは焦点を動かさない） */
    let keyboard = false;
    try {
      keyboard = document.activeElement === w && w.matches(":focus-visible");
    } catch {
      keyboard = false;
    }
    if (keyboard) requestAnimationFrame(() => first.current?.focus({ preventScroll: true }));
    const pop = () => {
      byPop.current = true;
      pushed.current = false;
      live.current.setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      close(true);
    };
    /* 焦点がメニューの外へ出たら閉じる（Tab で抜けた）。押した先が焦点を取らないとき（幕）は幕が閉じる */
    const root = w.closest(".gm") ?? sl;
    const out = (e: Event) => {
      const to = (e as FocusEvent).relatedTarget as Node | null;
      if (to && !root.contains(to)) live.current.setOpen(false);
    };
    window.addEventListener("popstate", pop);
    window.addEventListener("keydown", key);
    root.addEventListener("focusout", out);
    return () => {
      window.removeEventListener("popstate", pop);
      window.removeEventListener("keydown", key);
      root.removeEventListener("focusout", out);
      /* 戻る以外で閉じた: 自分の積んだ1つが上にあるときだけ戻す（2回目の戻るで前のページへ出られるように）。
         まだ開いている（開発の二度起こし）なら戻さない */
      if (live.current.open) return;
      if (pushed.current && !byPop.current && ourEntry()) window.history.back();
      pushed.current = false;
    };
  }, [open, close]);

  if (!open) return null;
  const fig = look ? figureOf(look) : null;
  const face = fig?.kind === "char" ? fig.src : AYATO_SRC;

  return createPortal(
    <>
      <div className="gm-scrim" onClick={() => close(false)} aria-hidden="true" />
      <div id="gm-panel" className="gm-panel" role="group" aria-label={UI.menu}>
        <header className="gm-head">
          <span className="gm-me">
            {/* 絵は口から届く。届かなかったら壊れた絵の印を出さず、丸だけ残す */}
            <img
              src={face}
              alt=""
              width={48}
              height={48}
              draggable={false}
              onError={(e) => {
                e.currentTarget.style.visibility = "hidden";
              }}
            />
          </span>
          {me && (
            <div className="gm-who">
              {name && <b className="gm-name">{name}</b>}
              <span className="gm-purse">
                <Coin n={me.coins} size={18} />
                <Jewel n={me.jewels.n} size={16} />
              </span>
            </div>
          )}
          <MenuHelp />
        </header>
        <ul className="gm-tiles">
          {TILES.map((t, i) => (
            <li key={t.id}>
              <button
                type="button"
                ref={i === 0 ? first : undefined}
                className={guide === t.id ? "gm-tile is-guide" : "gm-tile"}
                data-tile={t.id}
                aria-describedby={fresh[t.id] ? `gm-new-${t.id}` : undefined}
                onClick={() => onTile(t.id)}
              >
                <img src={t.img} alt="" width={56} height={56} draggable={false} />
                <span>{t.label}</span>
                {fresh[t.id] && <i className="gm-tile-dot" aria-hidden="true" />}
              </button>
              {fresh[t.id] && (
                <span className="g-sr" id={`gm-new-${t.id}`}>
                  新しいものがあります
                </span>
              )}
            </li>
          ))}
        </ul>
        {extra && <div className="gm-today">{extra}</div>}
        <button type="button" className="gm-close" onClick={() => close(true)}>
          {UI.close}
        </button>
      </div>
    </>,
    slot,
  );
}
