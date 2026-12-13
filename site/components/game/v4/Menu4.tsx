"use client";

/**
 * **Ver.4 の島のメニューのパネル（V-X02-1）。**（#1713・#1810 の A-2）
 *
 * いまの版のメニュー（`../Menu.tsx`）と同じ置き方・閉じ方（時計の下の `.gm-slot` へ出す・幕・とじる・Esc・戻る・
 * 焦点が外へ出た・タイルを押した）で、タイルだけを Ver.4 の組みにする。いまの版のメニューは切り替えまで残す
 * （いまの版の島を描く人は、こちらを読み込まない）。
 *
 * - タイルは12枚（3×4）: 持ち物・島民レベル（デイリーを含む）・図鑑・着せ替え・5つの趣味（旅歩き・クッキング・
 *   美食家・名所写真家・ペット）・ショート編集所・島の発展（共同クエストの進み。いまの建築観察を引き継ぐ）・行き方。
 *   遊び方（`/play`）は島の外へ出るので、下の段に置く
 * - 着せ替えはメニューから開く（V-X02-1。島の上のきせかえ小屋からも開く）
 * - 並びと絵は8段目（見せ方）で決める。いまは島に在る絵を借りる
 * - 「？」を置かない（いまの G-139）。何ができるかの「？」は、タイルから開く板が持つ（V-X03-2）
 * - 新しいもの・受け取れるものがあるタイルに赤い点（いまの G-139。色だけに頼らず、読み上げにも「新しいものがあります」）。
 *   点を出す条件は `fresh4.ts`（移行の文書 表8-13）
 */

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AYATO_SRC } from "@/lib/ayatoArt";
import { PETS } from "@/content/game";
import { UI } from "@/content/voice";
import { gameSize, menuTileArt, sceneDish } from "../art";
import { petPic } from "../Hobby";
import { figureOf, type Look } from "../look";
import { Coin, Jewel } from "../ui";
import { holdBack } from "../backStack";
import type { Hobby4, View4 } from "./api4";

/** タイルの名前（押すと何を開くか） */
export type Tile4 = "bag" | "level" | "book" | "wear" | Hobby4 | "studio" | "coop" | "route" | "howto";

/** 趣味の名前（Ver.4 の5つ） */
export const HOBBY4_NAME: Record<Hobby4, string> = {
  travel: "旅歩き",
  cook: "クッキング",
  gourmet: "美食家",
  photo: "名所写真家",
  pet: "ペット",
};

const art = (key: string, fallback: string) => gameSize(key)?.src ?? fallback;
const tileImg = (id: string, fallback: string) => menuTileArt(id) ?? fallback;

/** タイル（3×4）。絵は島に在るものを借りる（並びと絵は8段目） */
export const TILES4: readonly { id: Exclude<Tile4, "howto">; label: string; img: string }[] = [
  { id: "bag", label: "持ち物", img: tileImg("bag", "/tip/satchel.webp") },
  { id: "level", label: "島民レベル", img: "/tip/bird-receive.webp" },
  { id: "book", label: "図鑑", img: tileImg("book", "/tip/parcel.webp") },
  { id: "wear", label: "着せ替え", img: art("wardrobe-house", "/tip/pipo-hop.webp") },
  { id: "travel", label: HOBBY4_NAME.travel, img: art("bus-stop", "/tip/station.webp") },
  { id: "cook", label: HOBBY4_NAME.cook, img: sceneDish("hottarakashi-bread") || "/tip/treat.webp" },
  { id: "gourmet", label: HOBBY4_NAME.gourmet, img: art("eatery-bazaar", "/tip/treat.webp") },
  { id: "photo", label: HOBBY4_NAME.photo, img: art("lookout-deck", "/tip/station.webp") },
  { id: "pet", label: HOBBY4_NAME.pet, img: PETS[0] ? petPic(PETS[0].art) : "/tip/pipo-sit.webp" },
  /* 「ショート」と「編集所」のあいだでだけ折る（`isle4.css` の keep-all。語の途中で折らない） */
  { id: "studio", label: "ショート\u200b編集所", img: art("shorts-studio", "/tip/station.webp") },
  { id: "coop", label: "島の発展", img: tileImg("island", "/game/plot/scaffold.webp") },
  { id: "route", label: "行き方", img: "/sprites/signpost-flags.webp" },
];

export default function Menu4({
  slot,
  watch,
  open,
  setOpen,
  view,
  jewels,
  name,
  look,
  fresh,
  onTile,
  extra,
}: {
  /** パネルを出す所（`.gm-slot`） */
  slot: HTMLElement;
  /** 時計（`.gm-watch`）。Esc・とじるで閉じたら焦点をここへ */
  watch: HTMLElement;
  open: boolean;
  setOpen: (o: boolean) => void;
  /** Ver.4 のくらし（読めていなければ null。見出しは姿だけ） */
  view: View4 | null;
  /** ジュエル（無ければ null） */
  jewels: number | null;
  /** 自分の名前（ログインしている人だけ） */
  name: string | null;
  look: Look | null;
  /** タイルごとの赤い点（`useFresh4.ts`） */
  fresh?: Partial<Record<Tile4, boolean>>;
  onTile: (id: Tile4) => void;
  /** パネルの下に足すもの（低い広い枠の一言。いまの版のメニューと同じ） */
  extra?: ReactNode;
}) {
  const first = useRef<HTMLButtonElement>(null);
  const live = useRef({ open, setOpen, watch, slot });
  live.current = { open, setOpen, watch, slot };

  const close = useCallback((refocus: boolean) => {
    live.current.setOpen(false);
    if (refocus) live.current.watch.focus({ preventScroll: true });
  }, []);

  /* 開いたとき: 戻るの1段を板と分け合って持つ・キーボードで開いたときだけ焦点を最初のタイルへ（`../Menu.tsx` と同じ） */
  useEffect(() => {
    if (!open) return;
    const { watch: w, slot: sl } = live.current;
    const release = holdBack(() => live.current.setOpen(false));
    let keyboard = false;
    try {
      keyboard = document.activeElement === w && w.matches(":focus-visible");
    } catch {
      keyboard = false;
    }
    if (keyboard) requestAnimationFrame(() => first.current?.focus({ preventScroll: true }));
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      close(true);
    };
    const root = w.closest(".gm") ?? sl;
    const out = (e: Event) => {
      const to = (e as FocusEvent).relatedTarget as Node | null;
      if (to && !root.contains(to)) live.current.setOpen(false);
    };
    window.addEventListener("keydown", key);
    root.addEventListener("focusout", out);
    return () => {
      window.removeEventListener("keydown", key);
      root.removeEventListener("focusout", out);
      release();
    };
  }, [open, close]);

  if (!open) return null;
  const fig = look ? figureOf(look) : null;
  const face = fig?.kind === "char" ? fig.src : AYATO_SRC;
  const lv = (id: Hobby4) => view?.hobbies?.find((h) => h.id === id);

  return createPortal(
    <>
      <div className="gm-scrim" onClick={() => close(false)} aria-hidden="true" />
      <div id="gm-panel" className="gm-panel" role="group" aria-label={UI.menu}>
        <header className="gm-head">
          <span className="gm-me">
            <img
              src={face}
              alt=""
              width={48}
              height={48}
              draggable={false}
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.src.endsWith(AYATO_SRC)) img.src = AYATO_SRC;
                else if (img.parentElement) img.parentElement.style.display = "none";
              }}
            />
          </span>
          {view && (
            <div className="gm-who">
              {name && <b className="gm-name">{name}</b>}
              <span className="gm-purse">
                {jewels ? <Jewel n={jewels} size={16} /> : null}
                <Coin n={view.coins} size={18} />
              </span>
            </div>
          )}
          <button type="button" className="gm-close" aria-label={UI.close} onClick={() => close(true)}>
            <span>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
            </span>
          </button>
        </header>
        <ul className="gm-tiles">
          {TILES4.map((t, i) => {
            const h = t.id in HOBBY4_NAME ? lv(t.id as Hobby4) : undefined;
            const dot = !!fresh?.[t.id];
            return (
              <li key={t.id}>
                <button
                  type="button"
                  ref={i === 0 ? first : undefined}
                  className="gm-tile"
                  data-tile={t.id}
                  aria-describedby={dot ? `gm-new-${t.id}` : undefined}
                  onClick={() => onTile(t.id)}
                >
                  <img src={t.img} alt="" width={56} height={56} draggable={false} />
                  <span>{t.label}</span>
                  {t.id === "level" && view?.resident ? <em className="gm-tile-lv">Lv.{view.resident.level}</em> : null}
                  {h?.open ? <em className="gm-tile-lv">Lv.{h.level}</em> : null}
                  {dot && <i className="gm-tile-dot" aria-hidden="true" />}
                </button>
                {dot && (
                  <span className="g-sr" id={`gm-new-${t.id}`}>
                    新しいものがあります
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <ul className="gm-links">
          <li>
            <button type="button" className="gm-link" data-tile="howto" onClick={() => onTile("howto")}>
              <img src="/sprites/signboard.webp" alt="" width={36} height={36} draggable={false} />
              <span>遊び方</span>
            </button>
          </li>
        </ul>
        {extra && <div className="gm-today">{extra}</div>}
      </div>
    </>,
    slot,
  );
}
