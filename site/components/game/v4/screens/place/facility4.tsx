"use client";

/**
 * **施設の画面の型。**（VU-60・VU-61・VU-7・VU-10。乗り場・宿の台所・レシピ屋・売店・市場が同じ型で使う）
 *
 * | 部品 | 使い方 |
 * | --- | --- |
 * | `PlaceScreen4` | 施設の全画面。上に施設のイラスト（`table4.ts` の `placeArt4`。島の行き方と同じ絵）、下に**一番の操作を1つだけ**（`main`）。`<PlaceScreen4 place="busstop" title="乗り場" help="travel" onBack={close} main={…}>…</PlaceScreen4>` |
 * | `PickBar4` | 格子で選んだ品の帯（絵・名前・値段と、その品の一番の操作）。`main` に渡す。名前の下に文があるときは `below` でボタンを下の段へ |
 * | `CellName4` | 店の格子で、マスの下・値段の上に置く品の名前（3行まで） |
 * | `Count4x` | 数を選ぶ口（−・数・＋・ぜんぶ）。`PickBar4` の `count` に渡す |
 * | `Phrases4` | 句の切れ目でだけ折る字（語の途中で折らない） |
 * | `Price4` | 値段（コインの絵と数）。品のマスの下に置く |
 * | `Lock4` | まだ選べないもの（影絵の上に置く錠の図） |
 * | `Bought4` | 買ったが、まだ使えない品の行（絵・名前・いつ使えるかの札・次にすることの1行。`story/bought.ts`）。レシピ屋・台所・乗り場の一覧に置く |
 * | `whyPlace4` | 断りの1行（遊ぶ人の言葉。`reply4.ts` の `why4` に、施設だけの断りを足したもの） |
 * | `useAct4` | 送って、断られたら知らせ（`ui/notice.tsx`）で1行返す口 |
 *
 * - 見出しの字に習熟度・経験値の数を出さない（VU-61）。遊んだ結果は島の画面の知らせが返す（`reply4.ts`）
 * - 選ぶものは全部イラスト（`<select>` を使わない）。絵の引けない品は格子に入れない（VU-10）
 * - 色は `ui/ui4.css` の役割の5色だけ。押せるものの厚みは1種類（`.u4-btn`）
 */

import { cutAfter } from "@/lib/cut";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Coin } from "../../../ui";
import { Help4 } from "../../Help4";
import { BOUGHT_WORD } from "../../story/bought";
import type { NeedRows } from "../../story/hint";
import { foodPic4 } from "../../pics";
import type { Help4Id } from "../../help4";
import type { Body4, Res4, View4 } from "../../api4";
import { FullScreen4, Tabs4 } from "../../ui/panel";
import type { Rule4 } from "../../ui/layer4";
import type { Notice4 } from "../../ui/notice";
import { brName4, nameEm4 } from "../../ui/ItemCell4";
import { LockMark4 } from "../../ui/state";
import { lockLine4 } from "../../Menu4";
import type { Hobby4 } from "../../api4";
import { why4 } from "../reply4";
import { placeArt4 } from "../table4";
import { TERMS4 } from "../../terms4";
import { Buffs4 } from "./buffs4";
import { Stars4 } from "../../ui/state";
import "../../ui/ui4.css";
import "./facility4.css";

/** 施設の画面に島の画面が渡すもの（`Isle4.tsx` の板を開く所） */
export type PlaceProps4 = {
  view: View4;
  busy: boolean;
  /** 島の画面の送り口（答えを島に映し、行動への返事を出す）。`before` は、答えを映す前に見せ終えるもの（乗り場だけが使う） */
  send: (body: Body4, before?: (r: Res4) => Promise<void> | void) => Promise<Res4>;
  /** 口を直に呼ぶ（クッキングの合図。答えは島の画面に映り、返事も出る） */
  api: { me: () => Promise<Res4>; act: (body: Body4) => Promise<Res4> };
  /** 知らせを1つ出す（断り・レシピを買ったなど、島の画面の返事が拾わないもの） */
  notice: (n: Notice4) => void;
  onBack: () => void;
  /** 画面を閉じて、行き先への道を引く（行き先の表の id か、飲食店街の `eat:<地区>`。`Isle4.tsx` の `goRoute`） */
  onRoute?: (to: string) => void;
  /** 持ち物の「料理」を開く（食べる・撮る分のスタミナが足りない人へ） */
  onEat?: () => void;
};
/**
 * **これから作る・直す施設は、こちらを使う。** 道を引く口が必ず在る（省けると、受け取らない画面で、空の案内が行き先を失って
 * 行き止まりになった）。省ける `PlaceProps4` は、島の中の遊びに作り替えている3枚（台所・料理通り・塔）だけに残す
 */
export type PlaceNow4 = PlaceProps4 & { onRoute: (to: string) => void };

/**
 * **スタミナが足りない人へ**（料理通り・展望の塔の下の帯）。いくつ足りないかを言い（「あと4」は、残りが4とも読める）、すぐ戻せるほう（持っている料理を食べる）と、休む場所への
 * 道を出す。前は「次の1つは 18:52」とだけ言い、1つ戻っても足りないうえ、どうすれば戻るかが出なかった
 * @param cost 1回に使う数
 */
export function Tired4({ view, cost, onRoute, onEat }: Pick<PlaceProps4, "view" | "onEat"> & { onRoute?: (to: string) => void; cost: number }) {
  const n = cost - view.stamina.v;
  const dish = !!view.bag?.items.some((x) => x.tab === "dish" && x.n > 0);
  return (
    <>
      <p className="pl4-foot-line">{`スタミナが${n > 0 ? n : ""}足りません`}</p>
      <span className="pl4-tired">
        {dish && onEat ? (
          <button type="button" className="u4-btn" onClick={onEat}>
            料理を食べる
          </button>
        ) : null}
        {onRoute ? (
          <button type="button" className={dish && onEat ? "u4-btn is-sub" : "u4-btn"} onClick={() => onRoute("rest")}>
            休む場所への道
          </button>
        ) : null}
      </span>
    </>
  );
}

/** 決めるボタンに添える、使うスタミナの数（押したあとに減って、はじめて気づくことがないように） */
export function Cost4({ n }: { n: number | undefined }) {
  return n ? (
    <span className="pl4-cost" role="img" aria-label={`スタミナを${n}使う`}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M13.5 2 5 13.5h5.6L9.5 22 19 9.8h-6.2z" fill="currentColor" />
      </svg>
      {n}
    </span>
  ) : null;
}

/** 施設だけの断り（ほかは `why4`） */
const WHY_PLACE: Record<string, string> = {
  "no-material": "材料が足りません。",
  "no-recipe": "そのレシピを、まだ持っていません。",
  stove: "そのコンロは、まだ使えません。",
  early: "少し早かったみたい。もう一度どうぞ。",
  "not-done": "まだできあがっていません。",
  owned: "それは、もう持っています。",
  story: "それは、お話の中で手に入ります。",
  gone: "その品は、もう売り切れました。",
  "sold-out": "その品は、もう売り切れました。",
  claimed: "売れた分は、もう受け取っています。",
  "bad-play": "うまくいきませんでした。もう一度どうぞ。",
};

/**
 * 断りの1行。
 * @param why 口の断りの理由
 * @param type 送った操作
 * @return 遊ぶ人に出す1行
 */
export const whyPlace4 = (why: string, type?: string): string => WHY_PLACE[why] ?? why4(why, type);

/**
 * 送って、断られたら知らせで1行返す。
 * @param send 送り口
 * @param notice 知らせ
 * @return 送る関数（答えを返す）
 */
export function useAct4(send: PlaceProps4["send"], notice: (n: Notice4) => void) {
  return useCallback(
    async (body: Body4, before?: (r: Res4) => Promise<void> | void): Promise<Res4> => {
      const r = await send(body, before);
      if (!r.ok) notice({ text: whyPlace4(r.why, body.type) });
      return r;
    },
    [send, notice],
  );
}

/**
 * 押した品（絵・名前・値段の1組）を、見える所まで送る。押すと下の帯が出て、下のほうの品はその後ろに隠れるため。もう全部
 * 見えていれば動かさない。**人が押したときだけ**送る（最初から選んだ形で開く画面で送ると、ペットの家は開いた瞬間に子の絵が
 * 上へ消えた）。
 * @param e 中身のどこかを押した
 */
function showCell4(e: MouseEvent<HTMLElement>): void {
  const cell = (e.target as Element).closest<HTMLElement>(".u4-cell");
  const box = cell?.closest<HTMLElement>(".u4-body");
  if (!cell || !box) return;
  /* 帯が描かれてから測る */
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (!cell.isConnected) return;
      const it = (cell.closest("li") ?? cell).getBoundingClientRect();
      const view = box.getBoundingClientRect();
      const foot = box.querySelector(".pl4-foot")?.getBoundingClientRect();
      /* PC の帯は左の列に在り、棚の下には掛からない */
      const over = foot && foot.left < it.right && foot.right > it.left;
      const floor = Math.min(view.bottom, over ? foot.top : Infinity) - 10;
      const by = it.bottom > floor ? it.bottom - floor : it.top < view.top ? it.top - view.top - 10 : 0;
      if (by) box.scrollBy({ top: by, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }),
  );
}

/**
 * 施設の全画面。
 * @param place 場所の ID（`district.ts`。施設のイラストを引く）
 * @param title 見出し（施設の名前。数を出さない）
 * @param help 見出しの右の「？」
 * @param coins 見出しの右に出すコイン（買い物の施設だけ）
 * @param main 一番の操作（画面の下に1つ）
 * @param top 替わったら先頭まで送り戻す印（問い → 結果、出発の前 → 後。前の位置のままだと、題や荷物の行が画面の外だった）
 *
 * 人がマスを押したときだけ、その品が下の帯に隠れない所まで送る（`showCell4`）
 */
export function PlaceScreen4({
  place,
  title,
  help,
  coins,
  main,
  hero = true,
  top,
  but,
  onBack,
  children,
}: {
  place: string;
  title: string;
  help?: Help4Id;
  coins?: number;
  main?: ReactNode;
  /** 上の施設のイラスト。画面の側が施設の絵を自分の場面に描くときだけ false（ペットの家の「うちの子」） */
  hero?: boolean;
  top?: string | null;
  /** この施設だけ、`ui/layer4.ts` の規則と違うところ（売店・レシピ屋は、買った返事のあとに思い出を重ねてよい） */
  but?: Partial<Rule4>;
  onBack: () => void;
  children: ReactNode;
}) {
  const art = placeArt4(place);
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(top);
  useEffect(() => {
    if (was.current === top) return;
    was.current = top;
    box.current?.closest(".u4-body")?.scrollTo({ top: 0 });
  }, [top]);
  const head = (
    <>
      {typeof coins === "number" ? (
        <span className="pl4-purse">
          <Coin n={coins} size={22} />
        </span>
      ) : null}
      {help ? <Help4 id={help} /> : null}
    </>
  );
  return (
    <FullScreen4 title={title} onBack={onBack} help={head} id={`place-${place}`} wide={hero} but={but}>
      <div className="pl4" ref={box} data-place={place} onClick={showCell4}>
        {hero ? (
          <div className="pl4-hero" aria-hidden="true">
            {art ? <img src={art} alt="" draggable={false} /> : null}
          </div>
        ) : null}
        <Buffs4 place={place} />
        <div className="pl4-main">{children}</div>
      </div>
      {main ? <div className="pl4-foot">{main}</div> : null}
    </FullScreen4>
  );
}

/** 売る品の種類（持ち物の札と同じ言葉と並び） */
type Kind4 = "all" | "food" | "dish" | "media" | "rare";
const KINDS4: readonly { id: Kind4; label: string }[] = [
  { id: "all", label: "すべて" },
  { id: "food", label: "食材" },
  { id: "dish", label: "料理" },
  { id: "media", label: "素材" },
  { id: "rare", label: "珍品" },
];
const kindOf4 = (key: string): Kind4 => (key.startsWith("m:") ? "food" : key.startsWith("d:") ? "dish" : key.startsWith("r:") ? "rare" : "media");

/**
 * 売る品を種類で絞る札（売店の「売る」・市場の「売りに出す」）。品が3段に収まるか、種類が1つだけなら札を出さない。
 * @param rows 品
 * @param key 品の鍵の引き方
 * @return 絞った品と、札
 */
export function useKinds4<T>(rows: readonly T[], key: (x: T) => string): { shown: readonly T[]; tabs: ReactNode } {
  const [kind, setKind] = useState<Kind4>("all");
  const has = new Set(rows.map((x) => kindOf4(key(x))));
  const on = rows.length > 12 && has.size > 1;
  const now = on && has.has(kind) ? kind : "all";
  return {
    shown: now === "all" ? rows : rows.filter((x) => kindOf4(key(x)) === now),
    tabs: on ? <Tabs4 tabs={KINDS4.filter((k) => k.id === "all" || has.has(k.id))} value={now} onChange={setKind} label="品の種類" /> : null,
  };
}

/**
 * 店の格子の、マスの下の品の名前（3行まで。「（」の前で折る）。絵だけでは似た食材を見分けられず、押すまで名前が分からなかった。
 * @param name 名前
 */
export function CellName4({ name }: { name: string }) {
  return (
    <span className="pl4-name" aria-hidden="true">
      {brName4(name)}
    </span>
  );
}

/** 押し続けたとき、数が動き始めるまでと、その後の間（ms） */
const HOLD_MS = [380, 70] as const;

/**
 * −・＋を押し続けると、続けて動く（30こ買うのに30回押さない）。1回だけ押したら1つ動く。
 * @param n いまの数
 * @param by 1回で動く分
 * @param off もう動かせないか
 * @param onChange 選び直した数
 * @return ボタンに付ける受け手
 */
function useStep4(n: number, by: number, off: boolean, onChange: (n: number) => void) {
  const live = useRef({ n, off, onChange });
  live.current = { n, off, onChange };
  const timer = useRef(0);
  const ran = useRef(false);
  const stop = () => window.clearTimeout(timer.current);
  useEffect(() => stop, []);
  const go = () => {
    const x = live.current;
    if (x.off) return stop();
    ran.current = true;
    x.onChange(x.n + by);
    timer.current = window.setTimeout(go, HOLD_MS[1]);
  };
  return {
    disabled: off,
    onPointerDown: () => {
      stop();
      ran.current = false;
      timer.current = window.setTimeout(go, HOLD_MS[0]);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
    onClick: (e: MouseEvent) => {
      stop();
      /* 押し続けて動かしたあとの click で、もう1つ動かさない（キーボードの click は detail が 0） */
      if (!ran.current || e.detail === 0) onChange(n + by);
      ran.current = false;
    },
  };
}

/**
 * 数を選ぶ口（−・数・＋・ぜんぶ）。−・＋は押し続けると続けて動く。
 * @param n 選んでいる数
 * @param max 選べる数の上限
 * @param all 「ぜんぶ」を出すか
 * @param min いちばん少ない数（省くと 1。0 まで減らせると、選ぶのをやめられる）
 * @param onChange 選び直した数
 */
export function Count4x({ n, max, min = 1, all, onChange }: { n: number; max: number; min?: number; all: boolean; onChange: (n: number) => void }) {
  const less = useStep4(n, -1, n <= min, onChange);
  const more = useStep4(n, 1, n >= max, onChange);
  return (
    <span className="pl4-count" role="group" aria-label="数">
      <button type="button" className="pl4-step" data-quick4="" aria-label="1つ減らす" {...less}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 12h12" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      </button>
      <b aria-live="polite">{n}</b>
      <button type="button" className="pl4-step" data-quick4="" aria-label="1つ増やす" {...more}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M6 12h12M12 6v12" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
        </svg>
      </button>
      {all ? (
        <button type="button" className="pl4-all" aria-pressed={n >= max} onClick={() => onChange(max)}>
          ぜんぶ
        </button>
      ) : null}
    </span>
  );
}

/**
 * 値段（コインの絵と数）。
 * @param n 値段
 */
export function Price4({ n }: { n: number }) {
  return (
    <span className="pl4-price">
      <img src="/game/ui/coin.webp" alt="" width={18} height={18} draggable={false} />
      <b>{n.toLocaleString("ja-JP")}</b>
      <span className="g-sr">コイン</span>
    </span>
  );
}

/** まだ選べないもの（絵の右上の錠） */
export function Lock4() {
  return (
    <span className="pl4-lock">
      <LockMark4 />
    </span>
  );
}

/**
 * まだ始まっていない趣味の施設の中身（始まるレベルの1行。下のボタンは `soonMain4`）。
 */
export function Soon4({ view, hobby }: { view: View4; hobby: Hobby4 }) {
  return (
    <p className="pl4-empty pl4-soon">
      <LockMark4 size={20} />
      <span>{lockLine4(view, hobby)}</span>
    </p>
  );
}
/** 施設がまだ使えないときの、下の1つのボタン（島に戻ると、帯が次にすることを言う） */
export const soonMain4 = (onBack: () => void): ReactNode => (
  <button type="button" className="u4-btn" onClick={onBack}>
    {TERMS4.home}
  </button>
);

/**
 * 句の切れ目でだけ折る字（「つぎは／「フレッドと話す」」）。狭い列で「フ／レッド」「作れ／る」と語の途中で折れていた。
 * @param parts 句の並び（続けて1つの文になる）
 */
export function Phrases4({ parts }: { parts: readonly string[] }) {
  return (
    <>
      {parts.map((p, i) => (
        <span key={i} className="kc4-nowrap">
          {p}
        </span>
      ))}
    </>
  );
}

/**
 * 格子で選んだ品の帯（画面の下。絵・名前・ひとこと・値段と、一番の操作）。
 * @param art 品の絵
 * @param name 名前
 * @param star 星（食材・レシピのように星の無い品は null）
 * @param have いま持っている数（1つしか持てない品・材料の側で数を言う品は null）
 * @param price 1つの値段（買う・売る品だけ）
 * @param sub 名前の下に足す1行（残り・効き目など）
 * @param action 一番の操作（`.u4-btn` を1つ）
 * @param extra 二番目の操作（`.u4-btn.is-sub`）
 * @param count 数を選ぶ口（`Count4x`）
 * @param app アプリのアイコン（角を丸める）
 * @param below ボタンを名前の下の自分の段へ下ろす（名前の下に文があるとき。横に並べると、字の列が5字ぶんしか残らなかった）
 *
 * 名前は最後まで出す。名前の欄は2行に収まる幅を先に取り（`nameEm4`）、横にボタンが入らなければ、ボタンが自分の段へ下りる
 * （横に押し込むと、360 で名前が「チーズオリーブ…」と切れた。`gamev4_pickbar_fit_selftest.mjs`）。ボタンが2つか、数を選ぶ口が
 * あるときは、いつも下の段
 */
export function PickBar4({
  art,
  name,
  star,
  have,
  price,
  sub,
  action,
  extra,
  count,
  app = false,
  below = false,
}: {
  art: string | null;
  name: string;
  star: number | null;
  have: number | null;
  price?: number;
  sub?: ReactNode;
  action: ReactNode;
  extra?: ReactNode;
  count?: ReactNode;
  app?: boolean;
  below?: boolean;
}) {
  return (
    <div className={app ? "pl4-pick is-app" : "pl4-pick"} role="group" aria-label={name} data-two={extra || count || below ? true : undefined}>
      <span className="pl4-pick-art">
        {art ? <img src={art} alt="" width={56} height={56} draggable={false} /> : null}
        {/* 星は棚のマスと同じに、絵の下に重ねる（字の段に置くと、狭い画面で1段増えて上の棚を隠す） */}
        <Stars4 n={star ?? 0} size={11} />
      </span>
      <span className="pl4-pick-t" style={{ "--name-em": nameEm4(name) } as CSSProperties}>
        <b>{brName4(name)}</b>
        <span className="pl4-pick-sub">
          {price === undefined ? null : <Price4 n={price} />}
          {have === null ? null : <span className="u4-ph">持っている {have.toLocaleString("ja-JP")}</span>}
          {sub}
        </span>
      </span>
      <span className="pl4-pick-do">
        {count}
        {extra}
        {action}
      </span>
    </div>
  );
}

/**
 * 材料の並び（絵と「持っている数/要る数」。そろったものは印）と、足りないものの手に入れ方。
 * @param rows 並び（`story/hint.ts` の `needRows`）
 */
function Needs4({ rows }: { rows: NeedRows }) {
  return (
    <div className="pl4-needs">
      <ul aria-label="材料">
        {rows.cells.map((c) => {
          const art = foodPic4(c.food);
          return (
            <li key={c.food} className={c.ok ? "is-ok" : undefined} title={c.name} aria-label={c.ok ? `${c.name} そろった` : `${c.name} ${c.have}/${c.n}`}>
              {art ? <img src={art} alt="" width={30} height={30} draggable={false} /> : <span>{c.name}</span>}
              {c.ok ? (
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M5 12.5l4.6 4.6L19 7.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <b>
                  {c.have}/{c.n}
                </b>
              )}
            </li>
          );
        })}
      </ul>
      {rows.how.map((h) => (
        <p key={h.at}>
          <Phrases4 parts={[...h.names.map((x, i) => `${x}${i < h.names.length - 1 ? "・" : ""}`)]} />
          <small>
            <Phrases4 parts={cutAfter(h.at, /[・、]/g)} />
          </small>
        </p>
      ))}
    </div>
  );
}

/**
 * **買ったが、まだ使えない品の行**（レシピ屋・台所・乗り場の一覧。VU-61 の注）。札は「お話のあとで作れる」、下に次にすることの1行。
 * 材料をそろえるところなら、材料を絵と「持っている数/要る数」で並べ、足りないものの手に入れ方を行の幅いっぱいで添える。
 * 押す操作は置かない（進めるのは島の上の決めるボタンと、NPC のそばの「話す」。一番の操作は1つのまま。VU-7）。
 * @param rows 品（絵・名前・次にすること）
 * @param label 読み上げの見出し
 */
export function Bought4({ rows, label, onStory }: {
  rows: readonly {
    id: string;
    art: string | null;
    name: string;
    line: string | null;
    story?: string;
    hint?: string | null;
    /** 材料の並び（`story/hint.ts` の `needRows`） */
    needs?: NeedRows;
    /** 札の字（受け取ったものなど。無ければ `soon`） */
    tag?: string;
    /** いつ使えるかの字（「お話のあとで作れる」。`story/bought.ts` の `soonWord`。省くと「準備中」） */
    soon?: string;
    /** 右のボタン（「物語を見る」の代わり。受け取った料理の「道を出す」） */
    go?: { word: string; run: () => void };
  }[];
  label: string;
  /** 「物語を見る」（図鑑。押すと左上の札がその物語の次にすることを出す。VU-66）。無ければボタンを出さない */
  onStory?: (story: string) => void;
}) {
  if (!rows.length) return null;
  return (
    <ul className="pl4-bought" aria-label={label}>
      {rows.map((r) => (
        <li key={r.id} className="pl4-bought-row" data-id={r.id}>
          <span className="pl4-pick-art">{r.art ? <img src={r.art} alt="" width={44} height={44} draggable={false} /> : null}</span>
          <span className="pl4-pick-t">
            <b>
              <span className="pl4-bought-name">{brName4(r.name)}</span>
              <span className={r.tag ? "pl4-bought-tag is-got" : "pl4-bought-tag"}>{r.tag ?? r.soon ?? BOUGHT_WORD}</span>
            </b>
            {r.line ? (
              <span className="pl4-bought-line">
                <Phrases4 parts={["つぎは", `「${r.line}」`]} />
              </span>
            ) : null}
            {r.hint ? <span className="pl4-bought-hint">{r.hint}</span> : null}
          </span>
          {r.needs ? <Needs4 rows={r.needs} /> : null}
          {r.go ? (
            <button type="button" className="u4-btn is-sub pl4-bought-go" data-story={r.story} onClick={r.go.run}>
              {r.go.word}
            </button>
          ) : onStory && r.story ? (
            <button type="button" className="u4-btn is-sub pl4-bought-go" data-story={r.story} onClick={() => onStory(r.story!)}>
              物語を見る
            </button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
