"use client";

/**
 * **施設の画面の型。**（VU-60・VU-61・VU-7・VU-10。乗り場・宿の台所・レシピ屋・売店・市場が同じ型で使う）
 *
 * | 部品 | 使い方 |
 * | --- | --- |
 * | `PlaceScreen4` | 施設の全画面。上に施設のイラスト（`table4.ts` の `placeArt4`。島の行き方と同じ絵）、下に**一番の操作を1つだけ**（`main`）。`<PlaceScreen4 place="busstop" title="乗り場" help="travel" onBack={close} main={…}>…</PlaceScreen4>` |
 * | `PickBar4` | 格子で選んだ品の帯（絵・名前・値段と、その品の一番の操作）。`main` に渡す。名前の下に文があるときは `below` でボタンを下の段へ |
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

import { useCallback, type ReactNode } from "react";
import { Coin } from "../../../ui";
import { Help4 } from "../../Help4";
import { BOUGHT_WORD } from "../../story/bought";
import type { NeedRows } from "../../story/hint";
import { foodPic4 } from "../../pics";
import type { Help4Id } from "../../help4";
import type { Body4, Res4, View4 } from "../../api4";
import { FullScreen4 } from "../../ui/panel";
import type { Notice4 } from "../../ui/notice";
import { why4 } from "../reply4";
import { placeArt4 } from "../table4";
import "../../ui/ui4.css";
import "./facility4.css";

/** 施設の画面に島の画面が渡すもの（`Isle4.tsx` の板を開く所） */
export type PlaceProps4 = {
  view: View4;
  busy: boolean;
  /** 島の画面の送り口（答えを島に映し、行動への返事を出す） */
  send: (body: Body4) => Promise<Res4>;
  /** 口を直に呼ぶ（クッキングの合図。答えは島の画面に映り、返事も出る） */
  api: { me: () => Promise<Res4>; act: (body: Body4) => Promise<Res4> };
  /** 知らせを1つ出す（断り・レシピを買ったなど、島の画面の返事が拾わないもの） */
  notice: (n: Notice4) => void;
  onBack: () => void;
  /** 画面を閉じて、行き先への道を引く（行き先の表の id か、飲食店街の `eat:<地区>`。`Isle4.tsx` の `goRoute`） */
  onRoute?: (to: string) => void;
};

/** 施設だけの断り（ほかは `why4`） */
const WHY_PLACE: Record<string, string> = {
  "no-material": "材料が足りません。",
  "no-recipe": "そのレシピを、まだ持っていません。",
  "no-play": "そのコンロは空いています。",
  stove: "そのコンロは、まだ使えません。",
  early: "少し早かったみたい。もう一度どうぞ。",
  "not-done": "まだできあがっていません。",
  owned: "それは、もう持っています。",
  story: "それは、お話の中で手に入ります。",
  gone: "その品は、もう売り切れました。",
  "sold-out": "その品は、もう売り切れました。",
  "bad-play": "うまくいきませんでした。もう一度どうぞ。",
};

/**
 * 断りの1行。
 * @param why 口の断りの理由
 * @return 遊ぶ人に出す1行
 */
export const whyPlace4 = (why: string): string => WHY_PLACE[why] ?? why4(why);

/**
 * 送って、断られたら知らせで1行返す。
 * @param send 送り口
 * @param notice 知らせ
 * @return 送る関数（答えを返す）
 */
export function useAct4(send: (body: Body4) => Promise<Res4>, notice: (n: Notice4) => void) {
  return useCallback(
    async (body: Body4): Promise<Res4> => {
      const r = await send(body);
      if (!r.ok) notice({ text: whyPlace4(r.why) });
      return r;
    },
    [send, notice],
  );
}

/**
 * 施設の全画面。
 * @param place 場所の ID（`district.ts`。施設のイラストを引く）
 * @param title 見出し（施設の名前。数を出さない）
 * @param help 見出しの右の「？」
 * @param coins 見出しの右に出すコイン（買い物の施設だけ）
 * @param main 一番の操作（画面の下に1つ）
 */
export function PlaceScreen4({
  place,
  title,
  help,
  coins,
  main,
  hero = true,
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
  onBack: () => void;
  children: ReactNode;
}) {
  const art = placeArt4(place);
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
    <FullScreen4 title={title} onBack={onBack} help={head} id={`place-${place}`}>
      <div className="pl4" data-place={place}>
        {hero ? (
          <div className="pl4-hero" aria-hidden="true">
            {art ? <img src={art} alt="" draggable={false} /> : null}
          </div>
        ) : null}
        {children}
      </div>
      {main ? <div className="pl4-foot">{main}</div> : null}
    </FullScreen4>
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

/** まだ選べないもの（影絵の右上の錠） */
export function Lock4() {
  return (
    <span className="pl4-lock" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="16" height="16">
        <path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
      </svg>
    </span>
  );
}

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
 * @param sub 名前の下の1行（星・持っている数など）
 * @param action 一番の操作（`.u4-btn` を1つ）
 * @param extra 二番目の操作（`.u4-btn.is-sub`）
 * @param below ボタンを名前の下の自分の段へ下ろす（名前の下に文があるとき。横に並べると、字の列が5字ぶんしか残らなかった）
 */
export function PickBar4({ art, name, sub, action, extra, below = false }: { art: string | null; name: string; sub?: ReactNode; action: ReactNode; extra?: ReactNode; below?: boolean }) {
  return (
    <div className="pl4-pick" role="group" aria-label={name} data-two={below ? true : undefined}>
      <span className="pl4-pick-art">{art ? <img src={art} alt="" width={56} height={56} draggable={false} /> : null}</span>
      <span className="pl4-pick-t">
        <b>{name}</b>
        {sub ? <span className="pl4-pick-sub">{sub}</span> : null}
      </span>
      <span className="pl4-pick-do">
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
              {art ? <img src={art} alt="" width={30} height={30} loading="lazy" draggable={false} /> : <span>{c.name}</span>}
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
            <Phrases4 parts={h.at.split(/(?<=[・、])/)} />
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
          <span className="pl4-pick-art">{r.art ? <img src={r.art} alt="" width={44} height={44} loading="lazy" draggable={false} /> : null}</span>
          <span className="pl4-pick-t">
            <b>
              {r.name}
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
            <button type="button" className="u4-btn is-sub pl4-bought-go" onClick={r.go.run}>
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
