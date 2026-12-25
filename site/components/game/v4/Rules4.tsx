"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Fold from "@/components/ui/Fold";
import Icon from "@/components/ui/IconCore";
import { appBySlug } from "@/content/apps";
import { cutAfter } from "@/lib/cut";
import { gameSize, picSrc } from "../art";
import { BOOK4 } from "./book4.gen";
import { K4, type K4Json, type K4Row } from "./k4.gen";
import { dishPic4, foodPic4, mediaPic4, rarePic4 } from "./pics";
import { layout4 } from "./rules4";
import { page4, pct4, sums4, text4, type Cell4, type Chapter4, type Item4, type Jump4, type Pic4, type Table4 } from "./rulesPage4";
import { FEATURE4 } from "./screens/feature4";
import { rideArt4 } from "./screens/place/look4";
import { brName4, wrapName4 } from "./ui/ItemCell4";
import "./rules4.css";

/**
 * **「ゲームの仕様」のページの中身。**（V-X04-1。決定の記録 0132。`/me/game-rules`。運営だけ）
 *
 * いま公開しているゲームの数を、遊ぶ人が出会う順の章に分けて、同じ形の表で並べる。表の中身は `rulesPage4.ts` が、
 * K の写しとサーバーの一覧の写しから組む（この1枚は並べるだけで、数を持たない）。
 *
 * 並び: 早見表 → 確率の表と一覧への近道 → 章の目次 → 章 → まだ表にしていない数（在るときだけ）→ 運営の控え（元の値。畳んである）。
 * K の番号と欄の英語の名前は、最後の2つにだけ出す。
 */

/* ------------------------------------------------------------ 品の絵 */

const RARE_ART = new Map(BOOK4.cities.flatMap((c) => c.rares.map((r) => [r.id, r.art] as const)));
const MEAL_PHOTO = new Map(BOOK4.meals.map((m) => [m.id, m.photo] as const));

function artOf(p: Pic4): string | null {
  switch (p.k) {
    case "food": return foodPic4(p.id);
    case "dish": return dishPic4(p.id);
    case "meal": return mediaPic4(MEAL_PHOTO.get(p.id));
    case "rare": return rarePic4(p.id) ?? gameSize(RARE_ART.get(p.id) ?? "")?.src ?? null;
    case "pet": return gameSize(p.id)?.src ?? null;
    case "ride": return rideArt4(p.id);
    case "mark": return picSrc(`${p.id}:built`);
    case "app": return appBySlug(p.id)?.logo ?? null;
  }
}

function Pic({ p, size }: { p?: Pic4; size: number }) {
  const src = p ? artOf(p) : null;
  return src ? <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" /> : null;
}

const Item = ({ x }: { x: Item4 }) => (
  <span className="r4-item">
    <Pic p={x.pic} size={24} />
    <span>{wrapName4(x.t)}{x.n === undefined ? null : <b>×{x.n}</b>}</span>
  </span>
);

/* ------------------------------------------------------------ 表 */

function Cell({ c }: { c: Cell4 }): ReactNode {
  if (c && typeof c === "object") {
    if ("item" in c) {
      return (
        <span className="r4-name">
          <Pic p={c.item.pic} size={36} />
          <span>
            {brName4(c.item.t)}
            {c.sub ? <small>{brName4(c.sub).replace("に効く", "に\u200b効く")}</small> : null}
            {c.brief ? <small className="r4-brief">{c.brief.map((x) => <i key={x}>{x}</i>)}</small> : null}
          </span>
        </span>
      );
    }
    if ("items" in c) return c.items.length ? <span className="r4-items">{c.items.map((x) => <Item key={x.t} x={x} />)}</span> : "—";
    if ("features" in c) {
      if (!c.features.length) return "—";
      return (
        <span className="r4-items">
          {c.features.map((f) => (
            <span key={f} className="r4-item">
              {FEATURE4[f].art ? <img src={FEATURE4[f].art!} alt="" width={24} height={24} loading="lazy" decoding="async" /> : null}
              {FEATURE4[f].name}
            </span>
          ))}
        </span>
      );
    }
  }
  return text4(c);
}

/** 割合の合計（100% に届かない・超えるときは、そうと分かるように出す） */
function Sum({ x }: { x: number }) {
  const ok = Math.abs(x - 1) < 1e-6;
  return <b className={ok ? undefined : "r4-bad"}>{pct4(x, !ok)}{ok ? "" : "（合わない）"}</b>;
}

/** 表1つ。長い一覧は、はじめの数行だけ出して、残りは押すと出る。こまかい表は見出しだけ出して、押すと開く */
function Table({ t, wide }: { t: Table4; wide: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const card = useRef<HTMLElement>(null);
  /* たたむと表が縮み、見ていた所が画面の外へ飛ぶ。その表の頭へ戻す */
  const was = useRef(false);
  useEffect(() => {
    if (was.current && !open) card.current?.scrollIntoView();
    was.current = open;
  }, [open]);
  const cut = t.first !== undefined && t.rows.length > t.first + 2;
  const rows = cut && !open ? t.rows.slice(0, t.first) : t.rows;
  const sum = sums4(t);
  const body = (
    <>
      {t.note ? <p className="r4-note">{t.note}</p> : null}
      <div className="r4-scroll" role="region" aria-labelledby={id} tabIndex={0}>
        <table className={t.facts ? "r4-t is-facts" : "r4-t"}>
          <thead>
            <tr>
              {t.cols.map((c) => (
                <th key={c.t} scope="col" className={c.left ? "is-l" : undefined}>
                  {c.t}
                  {c.u ? <small>{c.u}</small> : null}
                </th>
              ))}
              {t.sum === "rows" ? <th scope="col">合計</th> : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) =>
                  j === 0 ?
                    <th key={j} scope="row"><Cell c={c} /></th> :
                    <td key={j} className={t.cols[j].fit ? "is-l is-fit" : t.cols[j].left ? "is-l" : typeof c === "string" ? "is-w" : undefined}><Cell c={c} /></td>)}
                {t.sum === "rows" ? <td>{sum[i] === null ? "—" : <Sum x={sum[i]!} />}</td> : null}
              </tr>
            ))}
          </tbody>
          {t.sum === "cols" ? (
            <tfoot>
              <tr>
                {t.cols.map((c, j) =>
                  j === 0 ? <th key={c.t} scope="row">{cut && !open ? `${t.rows.length}件の合計` : "合計"}</th> : <td key={c.t}>{sum[j] === null ? null : <Sum x={sum[j]!} />}</td>)}
              </tr>
            </tfoot>
          ) : null}
        </table>
      </div>
      {cut ? (
        <button type="button" className="r4-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "たたむ" : `あと${t.rows.length - t.first!}件を見る`}
          <Icon name="chevron" size={18} className={open ? "is-up" : undefined} />
        </button>
      ) : null}
    </>
  );
  const cls = `r4-card${wide ? " is-wide" : ""}`;
  if (t.fold) {
    return (
      <details className={`${cls} is-fold`} id={`t-${t.id}`}>
        <summary>
          <h3 className="r4-h" id={id}>{t.title}</h3>
          <Icon name="chevron" size={20} />
        </summary>
        {body}
      </details>
    );
  }
  return (
    <section ref={card} className={cls} id={`t-${t.id}`}>
      <h3 className="r4-h" id={id}>{t.title}</h3>
      {body}
    </section>
  );
}

/** 表への近道の並び */
function Links({ to, label, onPick }: { to: Jump4["to"]; label: string; onPick?: () => void }) {
  return (
    <ul className="r4-links" aria-label={label}>
      {to.map((x) => <li key={x.id}><a href={`#t-${x.id}`} onClick={onPick}>{x.t}</a></li>)}
    </ul>
  );
}

/** 確率の表と一覧への近道（章の名前を知らなくても、聞きたい表へ1回で飛べる） */
function Jumps({ jumps, onPick }: { jumps: readonly Jump4[]; onPick?: () => void }) {
  return (
    <div className="r4-jumps">
      {jumps.map((j) => (
        <div key={j.t}>
          <p className="r4-jump-h">{j.t}</p>
          <Links to={j.to} label={j.t} onPick={onPick} />
        </div>
      ))}
    </div>
  );
}

/** 広い画面で横いっぱいに出す表。欄が3つまでの表は、続いて並ぶ2枚を横に並べる（相手のいない1枚は横いっぱい） */
function wideOf(ts: readonly Table4[]): boolean[] {
  const slim = ts.map((t) => t.cols.length + (t.sum === "rows" ? 1 : 0) <= 3);
  const out = ts.map(() => true);
  for (let i = 0; i + 1 < ts.length; i++) {
    if (slim[i] && slim[i + 1] && !!ts[i].fold === !!ts[i + 1].fold) {
      out[i] = false;
      out[i + 1] = false;
      i += 1;
    }
  }
  return out;
}

function Chapter({ c, no }: { c: Chapter4; no: number }) {
  const wide = wideOf(c.tables);
  return (
    <section className="r4-ch" id={`c-${c.id}`} aria-labelledby={`h-${c.id}`}>
      <h2 className="r4-ch-h" id={`h-${c.id}`}>
        <span>{no}</span>
        {c.title}
      </h2>
      <p className="r4-claim">{c.claim}</p>
      {c.states.length ? (
        <ul className="r4-states">
          {c.states.map((s) => (
            <li key={s.t} className={s.on ? "is-on" : undefined}>
              <p><b>{s.t}</b><span>{s.on ? "動いています" : "止めています"}</span></p>
              <p>{s.why}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {c.tables.length > 2 ? <Links to={c.tables.map((t) => ({ id: t.id, t: t.title }))} label={`${c.title}の表`} /> : null}
      <div className="r4-cards">{c.tables.map((t, i) => <Table key={t.id} t={t} wide={wide[i]} />)}</div>
    </section>
  );
}

/* ------------------------------------------------------------ 目次 */

function Toc({ chapters, onPick }: { chapters: readonly Chapter4[]; onPick?: () => void }) {
  return (
    <ol className="r4-toc">
      {chapters.map((c, i) => (
        <li key={c.id}>
          <a href={`#c-${c.id}`} onClick={onPick}><span>{i + 1}</span>{c.title}</a>
        </li>
      ))}
    </ol>
  );
}

/** どの章からも親指で開ける目次（右下のボタン → 下から出る一覧） */
function TocButton({ chapters, jumps }: { chapters: readonly Chapter4[]; jumps: readonly Jump4[] }) {
  const box = useRef<HTMLDialogElement>(null);
  const close = () => box.current?.close();
  return (
    <>
      <button type="button" className="r4-fab" onClick={() => box.current?.showModal()}>
        <Icon name="signpost" size={22} />目次
      </button>
      {/* 幕（一覧の外）を押しても閉じる */}
      <dialog ref={box} className="r4-sheet" aria-label="目次" onClick={(e) => { if (e.target === box.current) close(); }}>
        <div className="r4-sheet-in">
          <p className="r4-sheet-h">
            <b>目次</b>
            <button type="button" className="r4-more" onClick={close}>閉じる</button>
          </p>
          <Toc chapters={chapters} onPick={close} />
          <Jumps jumps={jumps} onPick={close} />
        </div>
      </dialog>
    </>
  );
}

/* ------------------------------------------------------------ 運営の控え（元の値） */

const num = (n: number) => n.toLocaleString("ja-JP", { maximumFractionDigits: 6 });

/** 値1つ（数・字・真偽・なし）の字 */
function leaf(v: K4Json): string {
  if (v === null) return "なし";
  if (typeof v === "number") return num(v);
  if (typeof v === "boolean") return v ? "はい" : "いいえ";
  if (typeof v === "string") return v;
  return "";
}

const isLeaf = (v: K4Json) => v === null || typeof v !== "object";

/** 値を、形のまま読める形に（数の並びは「・」でつなぐ・組は欄の名前と値の並び） */
function Val({ v }: { v: K4Json }): ReactNode {
  if (isLeaf(v)) return leaf(v);
  if (Array.isArray(v)) {
    const xs = v as readonly K4Json[];
    if (xs.every(isLeaf)) return xs.length ? xs.map(leaf).join("・") : "—";
    if (xs.every(Array.isArray)) return xs.map((x) => (x as readonly K4Json[]).map(leaf).join("→")).join("・");
    return <ol className="r4-raws">{xs.map((x, i) => <li key={i}><Val v={x} /></li>)}</ol>;
  }
  return (
    <dl className="r4-kv">
      {Object.entries(v as { readonly [key: string]: K4Json }).map(([key, x]) => (
        <div key={key}>
          <dt><code>{key}</code></dt>
          <dd><Val v={x} /></dd>
        </div>
      ))}
    </dl>
  );
}

/** K の1件。番号と、何を決める値か・値・決め方と効く制約 */
function Raw({ id, row }: { id: string; row: K4Row }) {
  const meta = [
    row.how,
    row.fixed ? `確定した欄 ${row.fixed.keys.join("・")}（${row.fixed.by}）` : row.by ? `決めた人 ${row.by}` : null,
    row.range ? `仮の範囲 ${row.range}` : null,
    row.bal.length ? `効く制約 ${row.bal.join("・")}` : row.check ? `確かめる先 ${row.check}` : null,
    row.retired ? `${row.retired} に置き換え（廃止予定）` : null,
  ].filter(Boolean);
  return (
    <section className="r4-raw" id={id}>
      <h4><code>{id}</code>{row.what}</h4>
      <div className="r4-v"><Val v={row.value} /></div>
      <p>{meta.join("／")}</p>
    </section>
  );
}

/* ------------------------------------------------------------ 面 */

const PAGE = page4();
const LAYOUT = layout4();

export default function Rules4() {
  const { quick, jumps, chapters, loose, slips } = PAGE;
  const { chapters: raws, rest } = LAYOUT;
  /* 番地の所へ行く。番地つきで開いたとき（この束は降りてくるのが遅れるので、ブラウザはその場所を見つけられない）と、
     近道の先が畳んだ表のとき（開いてから行く） */
  useEffect(() => {
    const go = () => {
      const el = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (el instanceof HTMLDetailsElement) el.open = true;
      el?.scrollIntoView();
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, []);
  return (
    <div className="r4">
      {slips.length ? <p className="r4-warn" role="status">章立ての並べ損ね: {slips.join("・")}</p> : null}

      <section className="r4-card r4-quick" aria-labelledby="h-quick">
        <h2 className="r4-h" id="h-quick">早見表</h2>
        <dl>
          {quick.map((q) => (
            <div key={q.t}>
              <dt><a href={`#t-${q.to}`}>{q.t}{q.off ? <span className="r4-off">止めています</span> : null}</a></dt>
              <dd>{cutAfter(q.v, /・/g).map((x) => <span key={x}>{x}</span>)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <nav className="r4-card" aria-label="確率の表と一覧"><Jumps jumps={jumps} /></nav>
      <nav aria-label="章の目次"><Toc chapters={chapters} /></nav>
      <TocButton chapters={chapters} jumps={jumps} />

      {chapters.map((c, i) => <Chapter key={c.id} c={c} no={i + 1} />)}

      {loose.length ? (
        <section className="r4-ch" id="c-loose">
          <h2 className="r4-ch-h">まだ表にしていない数</h2>
          <p className="r4-claim">新しく増えた数です。上の表には、まだ入っていません。</p>
          <div className="r4-cards">
            {loose.map((x) => (
              <section key={`${x.id}${x.key ?? ""}`} className="r4-card r4-raw">
                <h4><code>{x.id}{x.key ? ` ${x.key}` : ""}</code>{x.what}</h4>
                <div className="r4-v"><Val v={x.value} /></div>
              </section>
            ))}
          </div>
        </section>
      ) : null}

      <section className="r4-ch r4-back" id="c-raw">
        <Fold title="運営の控え（元の値）" note={`${Object.keys(K4).length}件`} lead="番号・元の値・決め方">
          <div className="r4-raw-list">
            {raws.map(({ ch, rows }) => rows.length ? (
              <section key={ch.id}>
                <h3 className="r4-h">{ch.title}</h3>
                {rows.map(([id, row]) => <Raw key={id} id={id} row={row} />)}
              </section>
            ) : null)}
            {rest.length ? (
              <section>
                <h3 className="r4-h">章に入れていない値</h3>
                {rest.map(([id, row]) => <Raw key={id} id={id} row={row} />)}
              </section>
            ) : null}
            <p className="r4-note">
              元の値は tools/game/v4sim/k.mjs、一覧と計算は functions/src/game/v4、根拠は docs/island-game-v4-balance.md の2章に在ります。
            </p>
          </div>
        </Fold>
      </section>
    </div>
  );
}
