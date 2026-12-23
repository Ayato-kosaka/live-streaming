"use client";

/**
 * **Ver.4 の島のメニュー。**（VU-16〜VU-19。世界を残す板。縦持ちは下から上がる板、広い画面は中央の板）
 *
 * | 段 | 中身 |
 * | --- | --- |
 * | 頭 | 自分の姿・名前・島民レベルの札（押すと島民レベルの画面）・コイン・ジュエル |
 * | 基本（4列） | 島民レベル・デイリー依頼・持ち物・着せ替え |
 * | 趣味（5列） | 旅歩き・クッキング・美食家・ペット・名所写真家 |
 * | 下 | 小さなボタン「アルバム」「行き方」「遊び方」 |
 * | （ログインしていない人だけ）頭のすぐ下 | 「YouTubeでログイン」の1押しと、押す前の一言（`SignInWarn`） |
 *
 * - 基本と趣味は位置で別のまとまりにする。ラベルはいつも付ける。ページ送りを作らない。器具の比喩を使わない
 * - まだ開いていない趣味は、位置を最初から取り、アイコンの色を落として錠を付ける（線は残す。黒い塗りつぶしにしない）。押すと、その趣味の画面を開く（習熟度は Lv0・始め方の1行・
 *   島クエストの板と図鑑はほかの人と同じ。趣味の操作は画面に置かない。オーナー 2026-12-21「名所写真館が押せない」。VU-17・
 *   決定の記録 0105）。島民レベルの画面へは飛ばない（2026-12-16 #384「突然開いて意味が分からない」）
 * - 物語の手順がメニューの項目を指すとき（食べる・デイリー依頼・身に付ける ほか）は、その項目に HUD と同じ目的地の印（VS-3-1。
 *   `story/now.ts` の `menuAim`）
 * - アイコンは `site/public/game/ui/menu4/<鍵>.webp`（地の色＋手にする物。`screens/table4.ts`）
 * - 赤い点は「新しく開いた趣味をまだ開いていない」だけ（VU-15。`fresh4.ts`）。色だけに頼らず、読み上げにも出す
 * - 閉じ方: 幕・とじる・Esc・戻る・焦点が外へ出た・項目を押した。閉じたら焦点を HUD のメニューのボタンへ返す
 * - ログインしていない人には、頭のすぐ下にログインの入口を1つだけ出す（オーナー 2026-12-18「メニューを開くとログインが表示されて
 *   たら嬉しい」）。字・押したときの流れ・押す前の一言は島のほかのログインと同じもの（`lib/auth.tsx` の `signIn`・
 *   `components/live/SignIn.tsx` の `SignInWarn`。同じ意味の字を2か所に書かない。standards 33.1）
 */

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AYATO_SRC } from "@/lib/ayatoArt";
import { readySignIn, useAuth } from "@/lib/auth";
import { SignInWarn } from "@/components/live/SignIn";
import { UI } from "@/content/voice";
import { figureOf, type Look } from "../look";
import { Coin, Jewel } from "../ui";
import { holdBack } from "../backStack";
import type { Hobby4, View4 } from "./api4";
import { HOBBY_NAME4, HOBBY_ORDER4, ICON_GROUND4, iconSrc4, type Icon4 } from "./screens/table4";
import type { MenuAim } from "./story/now";
import { useBoard4 } from "./ui/layer4";
import { LockMark4 } from "./ui/state";
import { Modal4 } from "./ui/modal4";
import "./ui/ui4.css";
import "./screens/screens4.css";

/** 項目の名前（押すと何を開くか） */
export type Tile4 = "level" | "daily" | "bag" | "wear" | Hobby4 | "album" | "route" | "howto" | "me";

/** 趣味の名前（`screens/table4.ts` と同じ表） */
export const HOBBY4_NAME = HOBBY_NAME4;

/** 基本（4列） */
export const BASIC4: readonly { id: Tile4 & Icon4; label: string }[] = [
  { id: "level", label: "島民レベル" },
  { id: "daily", label: "デイリー依頼" },
  { id: "bag", label: "持ち物" },
  { id: "wear", label: "着せ替え" },
];

/**
 * まだ開いていない趣味の始め方の1行（趣味の画面の習熟度の札に出す。VU-24）。
 * いま選べる趣味なら選ぶ場所を、ほかはその趣味が開く島民レベルを言う（表に無ければレベルを言わない）。
 * @param view くらし
 * @param id 趣味
 * @return 1行
 */
export function lockLine4(view: View4 | null, id: Hobby4): string {
  if (view?.choice?.includes(id)) return "メニューの「島民レベル」で選ぶと始められます";
  const lv = view?.levels?.find((r) => r.hobbies.includes(id) && r.level > (view?.resident?.level ?? 0))?.level;
  return lv ? `島民レベル ${lv} で始められます` : "島民レベルが上がると始められます";
}

/** アイコンの丸（地の色＋絵）。HUD のボタンも同じものを使う（VU-6） */

export function MenuIcon4({ k, size, locked = false }: { k: Icon4; size: number; locked?: boolean }) {
  return (
    <span className={locked ? "m4-ico is-locked" : "m4-ico"} style={{ width: size, height: size, background: locked ? "hsl(40 30% 88%)" : ICON_GROUND4[k] }} aria-hidden="true">
      <img src={iconSrc4(k)} alt="" width={Math.round(size * 0.84)} height={Math.round(size * 0.84)} draggable={false} />
      {locked ? <LockMark4 size={Math.max(15, Math.round(size * 0.36))} /> : null}
    </span>
  );
}

export default function Menu4({
  watch,
  open,
  setOpen,
  view,
  jewels,
  name,
  look,
  fresh,
  onTile,
  aim = null,
  extra,
  signedOut = false,
}: {
  /** 閉じたら焦点を返す所（HUD のメニューのボタン） */
  watch: HTMLElement | null;
  open: boolean;
  setOpen: (o: boolean) => void;
  /** Ver.4 のくらし（読めていなければ null。見出しは姿だけ） */
  view: View4 | null;
  /** ジュエル（無ければ null） */
  jewels: number | null;
  /** 自分の名前（ログインしている人だけ） */
  name: string | null;
  look: Look | null;
  /** 項目ごとの赤い点（`useFresh4.ts`） */
  fresh?: Partial<Record<Tile4, boolean>>;
  /** 項目を押した（まだ開いていない趣味の影絵も、その趣味の画面を開く） */
  onTile: (id: Tile4) => void;
  /** 物語の手順が指す項目（目的地の印。`story/now.ts` の `menuAim`） */
  aim?: MenuAim | null;
  /** 板の下に足すもの（低い広い枠の一言） */
  extra?: ReactNode;
  /** ログインしていない人（頭の下にログインの入口を出す） */
  signedOut?: boolean;
}) {
  const first = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const live = useRef({ open, setOpen, watch });
  live.current = { open, setOpen, watch };
  useBoard4(open ? "world" : null);
  const close = useCallback((refocus: boolean) => {
    live.current.setOpen(false);
    if (refocus) live.current.watch?.focus({ preventScroll: true });
  }, []);

  /* 開いたとき: 戻るの1段を持つ・キーボードで開いたときだけ焦点を最初の項目へ */
  useEffect(() => {
    if (!open) return;
    const w = live.current.watch;
    const release = holdBack(() => live.current.setOpen(false));
    let keyboard = false;
    try {
      keyboard = !!w && document.activeElement === w && w.matches(":focus-visible");
    } catch {
      keyboard = false;
    }
    if (keyboard) requestAnimationFrame(() => first.current?.focus({ preventScroll: true }));
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      close(true);
    };
    const root = panel.current;
    const out = (e: Event) => {
      const to = (e as FocusEvent).relatedTarget as Node | null;
      if (to && root && !root.contains(to) && to !== w) live.current.setOpen(false);
    };
    window.addEventListener("keydown", key);
    root?.addEventListener("focusout", out);
    return () => {
      window.removeEventListener("keydown", key);
      root?.removeEventListener("focusout", out);
      release();
    };
  }, [open, close]);

  if (!open) return null;
  const fig = look ? figureOf(look) : null;
  const face = fig?.kind === "char" ? fig.src : AYATO_SRC;
  /* まだ始めていない趣味。ログインしていない人は、最初から始められる旅歩きのほかが錠（前は全部が開いて見え、押すとログインを頼まれた）。
     ログインしている人の答えがまだ来ていないあいだは、錠とは言い切らず、淡く待つ形にする */
  const shut = (id: Hobby4) => (view ? !view.hobbies?.find((h) => h.id === id)?.open : signedOut && id !== "travel");

  const item = (id: Tile4 & Icon4, label: string, size: number, i: number, locked = false) => {
    const dot = !!fresh?.[id] && !locked;
    return (
      <li key={id}>
        <button
          type="button"
          ref={i === 0 ? first : undefined}
          className="m4-item"
          data-tile={id}
          data-locked={locked ? "1" : undefined}
          data-aim={aim === id ? "1" : undefined}
          aria-describedby={dot ? `gm-new-${id}` : undefined}
          aria-label={locked ? `${label}（まだ始めていません）` : undefined}
          onClick={() => onTile(id)}
        >
          <span className="m4-ico-box">
            <MenuIcon4 k={id} size={size} locked={locked} />
            {dot && <i className="gm-tile-dot" aria-hidden="true" />}
          </span>
          <span className="m4-label">{label}</span>
        </button>
        {dot && (
          <span className="g-sr" id={`gm-new-${id}`}>
            新しいものがあります
          </span>
        )}
      </li>
    );
  };

  return createPortal(
    <>
      <div className="u4-scrim" onClick={() => close(false)} aria-hidden="true" />
      <section id="gm-panel" ref={panel} className="u4-panel m4" role="dialog" aria-modal="true" aria-label={UI.menu}>
        <Modal4 />
        <header className="m4-head">
          <span className="m4-me">
            <img
              src={face}
              alt=""
              width={56}
              height={56}
              draggable={false}
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.src.endsWith(AYATO_SRC)) img.src = AYATO_SRC;
              }}
            />
          </span>
          <div className="m4-who">
            {name ? <b className="m4-name">{name}</b> : null}
            {view ? (
              <button type="button" className="m4-lv" onClick={() => onTile("level")}>
                島民レベル <b>{view.resident.level}</b>
              </button>
            ) : null}
          </div>
          {view ? (
            <span className="m4-purse">
              <Coin n={view.coins} size={20} />
              {jewels ? <Jewel n={jewels} size={18} /> : null}
            </span>
          ) : null}
          <button type="button" className="u4-x" aria-label={UI.close} onClick={() => close(true)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
            </svg>
          </button>
        </header>
        <div className="u4-body m4-body">
          {signedOut ? <MenuSignIn4 /> : null}
          <ul className="m4-basic" aria-label="基本">
            {BASIC4.map((t, i) => item(t.id, t.label, 64, i))}
          </ul>
          <ul className="m4-hobby" aria-label="趣味" data-wait={!view && !signedOut ? "1" : undefined}>
            {HOBBY_ORDER4.map((id, i) => item(id, HOBBY_NAME4[id], 52, i + 4, shut(id)))}
          </ul>
          <ul className="m4-links">
            <li>
              <button type="button" className="m4-link" data-tile="album" onClick={() => onTile("album")}>
                <MenuIcon4 k="album" size={32} />
                <span>アルバム</span>
              </button>
            </li>
            <li>
              <button type="button" className="m4-link" data-tile="route" onClick={() => onTile("route")}>
                <MenuIcon4 k="route" size={32} />
                <span>行き方</span>
              </button>
            </li>
            <li>
              <button type="button" className="m4-link" data-tile="howto" onClick={() => onTile("howto")}>
                <MenuIcon4 k="howto" size={32} />
                <span>遊び方</span>
              </button>
            </li>
            {/* 自分の付箋・カード・立ち位置の絵（`/me`）。ログインしていない人には、頭の下のログインが先 */}
            {signedOut ? null : (
              <li>
                <button type="button" className="m4-link" data-tile="me" onClick={() => onTile("me")}>
                  <img className="m4-link-me" src={face} alt="" width={32} height={32} draggable={false} />
                  <span>じぶんのこと</span>
                </button>
              </li>
            )}
          </ul>
          {extra && <div className="gm-today">{extra}</div>}
        </div>
      </section>
    </>,
    document.body,
  );
}

/**
 * ログインの1押し（島のほかのログインと同じ字と流れ）。メニューの頭の下と、ログインの要る板を押したときの1枚（`Isle4.tsx`）が使う。
 * メニューが開いたときにログインの一式を先に取っておく（押してから取りに行くと iPhone がポップアップを塞ぐ。`SignIn.tsx` と同じ）
 */
export function MenuSignIn4({ lead = "ログインすると、料理を作ったり、旅に出たりできます。", onIn }: {
  lead?: string;
  /** ログインが済んだ（ログインが切れた人の入り直し。前の人のまま入り直すと、島の側ではログインが済んだことが分からない） */
  onIn?: () => void;
} = {}) {
  const { signIn, busy, error } = useAuth();
  const was = useRef(false);
  const done = useRef(onIn);
  done.current = onIn;
  useEffect(() => {
    if (was.current && !busy && !error) done.current?.();
    was.current = busy;
  }, [busy, error]);
  useEffect(() => {
    void readySignIn().catch(() => {});
  }, []);
  return (
    <div className="m4-in g-signin" data-tile="signin">
      <p className="m4-in-lead">{lead}</p>
      <SignInWarn />
      <button type="button" className="u4-btn m4-in-go" onClick={() => void signIn()} disabled={busy}>
        {busy ? "つないでいます…" : "YouTubeでログイン"}
      </button>
      {error ? (
        <p className="m4-in-say" role="status">
          {error}
        </p>
      ) : null}
    </div>
  );
}
