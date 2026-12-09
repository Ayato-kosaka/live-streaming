"use client";

/**
 * **メニューのパネル（時計の下に広がるタイル。0053 決定4・G-88・interaction.md 3章）。**
 *
 * 時計（`.gm-watch`）と開け閉めの状態は島の枠（`GameLive.tsx`）が持ち、眠り（描き手が来る前）でも押せる。
 * ここは時計の下の `.gm-slot` へパネルを出し、閉じる道（幕・とじる・Esc・戻る・焦点が外へ出た・
 * タイルを押した）を受け持つ。全画面にしない（島は幕の向こうに見えている）。
 *
 * - タイルは7つ（G-139）: 持ち物・野鳥冒険・園芸手帳・クッキング・ペット・建築観察・遊び方。
 *   趣味の4つは習熟度・図鑑・島クエスト（ペットはご飯）の札を持つ板（`Hobby.tsx`）を開く。
 *   遊び方は島の外の面（`/play`）へ出るので、形を変えて下の段に「行き方」（G-128。案内だけ）と並べる
 * - 見出しの行に自分の姿・名前・ジュエル・コイン（並びは G-152）。ログインしていない人は姿だけ
 * - 新しいものがあるタイルに赤い点（色だけに頼らず、読み上げにも「新しいものがあります」）
 * - **Tab を閉じこめない**（`aria-modal` を付けない。開閉ボタン＋中身の形）
 * - 戻るで閉じる。履歴の1段は板と分け合う（`backStack.ts`。タイルから板へ移っても積み直さず、
 *   戻る以外で全部が閉じたときだけ1つ戻す）
 * - パネルの右上に「？」（決定 1-1）。タイルの機能を1行ずつ。数の仕組みは書かない
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AYATO_SRC } from "@/lib/ayatoArt";
import { PETS, PLOTS, levelOf, type HobbyId, type IslandState, type Me } from "@/content/game";
import { UI } from "@/content/voice";
import { UI_ART, hasPlotArt, menuTileArt, plotArt, sceneDish } from "./art";
import { petPic } from "./Hobby";
import { figureOf, type Look } from "./look";
import { storeKey } from "./local";
import { Coin, Jewel } from "./ui";
import { Help } from "./Help";
import { holdBack } from "./backStack";
import { HOBBY_TILE, MENU_HELP, NAMES } from "./words";

export type TileId = "bag" | HobbyId | "build" | "howto";
/** 下の段の「行き方」（タイルではない。押すと行き先を選ぶ板） */
export type MenuLink = "route" | "howto";

const HOBBY_TILES: readonly HobbyId[] = ["errand", "farm", "cook", "pet"];
const isHobby = (id: TileId): id is HobbyId => (HOBBY_TILES as readonly string[]).includes(id);

/** 建築観察のタイルの絵: 絵の在るいちばん最初の建物（建った姿）。無ければ足場 */
const firstPlot = PLOTS.find((x) => hasPlotArt(x.id));

/**
 * タイル。名前は中身をそのまま言う（日本語の手引き 4章 T9・T1・T10）。
 * 絵は目録の `menu-<id>`（同じ描き方で描いたアイコン）。届いていなければ、その趣味の絵を借りる。
 * **6枚を 3×2 に並べ**、遊び方は下の段に「行き方」と並べる（7枚を3列にすると右下に穴が空く）
 */
const tileImg = (id: string, fallback: string) => menuTileArt(id) ?? fallback;
export const TILES: readonly { id: Exclude<TileId, "howto">; label: string; img: string }[] = [
  { id: "bag", label: NAMES.bag, img: tileImg("bag", "/tip/satchel.webp") },
  { id: "errand", label: HOBBY_TILE.errand, img: tileImg("errand", UI_ART.birdPerch) },
  { id: "farm", label: HOBBY_TILE.farm, img: tileImg("farm", "/game/ui/menu-farm.webp") },
  { id: "cook", label: HOBBY_TILE.cook, img: tileImg("book", sceneDish("hottarakashi-bread")) },
  { id: "pet", label: HOBBY_TILE.pet, img: tileImg("pet", PETS[0] ? petPic(PETS[0].art) : "/tip/pipo-sit.webp") },
  {
    id: "build",
    label: NAMES.quest,
    img: tileImg("island", firstPlot ? plotArt(firstPlot.id, true).src : "/game/plot/scaffold.webp"),
  },
];
const LINKS: readonly { id: MenuLink; label: string; img: string }[] = [
  { id: "route", label: NAMES.route, img: "/sprites/signpost-flags.webp" },
  { id: "howto", label: NAMES.howto, img: "/sprites/signboard.webp" },
];

/* ------------------------------------------------------------ 赤い点（interaction.md 3.5） */

const SEEN_KEY = "menu-seen-2";
type MenuSeen = Partial<Record<TileId, number>>;
const ALL_TILES: readonly TileId[] = ["bag", ...HOBBY_TILES, "build", "howto"];

/** 図鑑の鍵の頭（その趣味の図鑑に載るもの） */
const DEX_HEAD: Record<HobbyId, readonly string[]> = { errand: ["m:", "r:"], farm: ["c:"], cook: ["d:"], pet: ["p:"] };

/**
 * タイルごとの「いまの数」。増えたら新しいものがある（G-139: レベルが上がった・図鑑に載った・島クエストが終わった）。
 * 持ち物は鍵の種類の数（同じものが増えただけでは点を出さない）。趣味はレベル＋図鑑に載った数＋開いた施設の数
 * （どれも減らないので足してよい）。建築観察は建った名所の数（島の答えが届いてから）
 */
export function menuCounts(me: Me, island: IslandState | null): Record<TileId, number> {
  const bag = Object.values(me.bag).filter((n) => n > 0).length;
  const dex = Object.keys(me.dex ?? {});
  const hobby = (id: HobbyId, open: number) =>
    levelOf(id, me.xp?.[id] ?? 0).level + dex.filter((k) => DEX_HEAD[id].some((h) => k.startsWith(h))).length + open;
  const built = island ? PLOTS.filter((x) => island.open[x.id] !== undefined).length : 0;
  return {
    bag,
    errand: hobby("errand", Object.keys(me.hens ?? {}).length),
    farm: hobby("farm", Object.keys(me.farm ?? {}).length),
    cook: hobby("cook", Object.keys(me.stoves ?? {}).length),
    pet: hobby("pet", 0),
    build: built,
    howto: 0,
  };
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
export function useMenuFresh(me: Me | null, island: IslandState | null) {
  const [seen, setSeen] = useState<MenuSeen>({});
  const loaded = useRef(false);
  const now = useMemo(() => (me ? menuCounts(me, island) : null), [me, island]);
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
    const f = Object.fromEntries(ALL_TILES.map((id) => [id, false])) as Record<TileId, boolean>;
    if (!now) return f;
    for (const id of ALL_TILES) f[id] = seen[id] !== undefined && now[id] > (seen[id] ?? 0);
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
  return { fresh, any: ALL_TILES.some((id) => fresh[id]), mark };
}

/* ------------------------------------------------------------ 「？」 */

/**
 * メニューの「？」。施設のパネルと同じ部品（`Help.tsx`）を使い、タイルの働きを1行ずつ並べる（決定 1-1）。
 * 字は `words.ts` の `MENU_HELP`（copy.md の help の節が正）
 */
function MenuHelp({ jewel }: { jewel: boolean }) {
  /* ジュエルが0のあいだは「？」の行からも外す（決定 6-10。持っていない物の説明を出さない） */
  const rows = jewel ? MENU_HELP : MENU_HELP.filter(([k]) => k !== "ジュエル");
  return (
    <span className="gm-help">
      <Help name="メニュー">
        {rows.map(([k, v]) => (
          <span key={k} className="gm-help-row">
            <b>{k}</b> {v}
          </span>
        ))}
      </Help>
    </span>
  );
}

/* ------------------------------------------------------------ パネル */

/** 戻るで閉じるために積む履歴の印 */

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
  onTile: (id: TileId | MenuLink) => void;
  /** パネルの下に足すもの（近景と低い広い枠の、今日の島と一言） */
  extra: ReactNode;
}) {
  const first = useRef<HTMLButtonElement>(null);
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
    /* 戻るの1段は板と分け合う（タイルから板へ移っても積み直さない。backStack.ts） */
    const release = holdBack(() => live.current.setOpen(false));
    /* 時計に :focus-visible が付いている＝キーボードで押した（指・マウスで押したときは焦点を動かさない） */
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
    /* 焦点がメニューの外へ出たら閉じる（Tab で抜けた）。押した先が焦点を取らないとき（幕）は幕が閉じる */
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
      /* 手放す。ほかに持ち手（板）が無いときだけ、1拍おいて積んだ1段を戻す */
      release();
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
            {/* 絵は口から届く。届かなかったら、あやとの姿に替える */}
            <img
              src={face}
              alt=""
              width={48}
              height={48}
              draggable={false}
              onError={(e) => {
                /* 描いた姿が届かなければ、あやとの姿に替える（空の丸だけを残さない）。それも届かなければ隠す */
                const img = e.currentTarget;
                if (!img.src.endsWith(AYATO_SRC)) img.src = AYATO_SRC;
                /* 丸の地（`.gm-me`）ごと畳む。絵だけ隠すと空の水色の丸が残る（r3 の指摘） */ else if (img.parentElement) img.parentElement.style.display = "none";
              }}
            />
          </span>
          {me && (
            <div className="gm-who">
              {name && <b className="gm-name">{name}</b>}
              <span className="gm-purse">
                {/* 並びはジュエル、コイン（G-152） */}
                {me.jewels.n > 0 && <Jewel n={me.jewels.n} size={16} />}
                <Coin n={me.coins} size={18} />
              </span>
            </div>
          )}
          <MenuHelp jewel={!!me && me.jewels.n > 0} />
          <button type="button" className="gm-close" aria-label={UI.close} onClick={() => close(true)}>
            <span>
              <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
              </svg>
            </span>
          </button>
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
                {/* 趣味のレベル（上がると赤い点も付く） */}
                {me && isHobby(t.id) && <em className="gm-tile-lv">Lv.{levelOf(t.id, me.xp?.[t.id] ?? 0).level}</em>}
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
        <ul className="gm-links">
          {LINKS.map((t) => (
            <li key={t.id}>
              <button type="button" className={guide === t.id ? "gm-link is-guide" : "gm-link"} data-tile={t.id} onClick={() => onTile(t.id)}>
                <img src={t.img} alt="" width={36} height={36} draggable={false} />
                <span>{t.label}</span>
              </button>
            </li>
          ))}
        </ul>
        {extra && <div className="gm-today">{extra}</div>}
      </div>
    </>,
    slot,
  );
}
