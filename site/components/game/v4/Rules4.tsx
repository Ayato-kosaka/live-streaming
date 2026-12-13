"use client";

import type { ReactNode } from "react";
import { K4, type K4Json, type K4Row } from "./k4.gen";
import { COOK_K, LV_MAX, LV_MIN, starCap } from "./k";
import { dishMs, graceMs, signalsFor } from "./cook";
import { layout4, levelCap4, levelCoins4, levelFloor4, mastery4, needAt4, opensAt4 } from "./rules4";
import "@/components/me/gamerules.css";
import "./rules4.css";

/**
 * **運営の定数のページの、Ver.4 の章。**（V-X04-1。`/me/game-rules` の「Ver.4」の札。運営だけ）
 *
 * どの数も、正本 `tools/game/v4sim/k.mjs` の写し（`k4.gen.ts`）と式（`rules4.ts`・`k.ts`・`cook.ts`）を**その場で**
 * 読んで組む。字に数を書き写さない（いまの版の章 `components/me/GameRules.tsx` と同じ決め。決定の記録 0062）。
 * 章立ては `rules4.ts` の `RULES4_CHAPTERS`。章に載せていない K は、最後の「そのほかの K」に形のまま出る。
 *
 * いまの版の章と並べて出す（運営だけの面なので、切り替えの前から読めるようにする）。切り替えの PR で、
 * いまの版の章（G-143）をこちらに置き換える。
 */

const num = (n: number) => n.toLocaleString("ja-JP", { maximumFractionDigits: 6 });
const sec = (ms: number) => `${num(Math.round(ms / 100) / 10)}秒`;

/** 値1つ（数・字・真偽・なし）の字 */
function leaf(v: K4Json): string {
  if (v === null) return "なし";
  if (typeof v === "number") return num(v);
  if (typeof v === "boolean") return v ? "はい" : "いいえ";
  if (typeof v === "string") return v;
  return "";
}

const isLeaf = (v: K4Json) => v === null || typeof v !== "object";
const isRecord = (v: K4Json): v is { readonly [key: string]: K4Json } => !!v && typeof v === "object" && !Array.isArray(v);

/** 値を、形のまま読める形に（数の並びは「・」でつなぐ・組は欄の名前と値の表・組の並びは表） */
function Val({ v }: { v: K4Json }): ReactNode {
  if (isLeaf(v)) return <span className="r4-leaf">{leaf(v)}</span>;
  if (Array.isArray(v)) {
    const xs = v as readonly K4Json[];
    if (xs.every(isLeaf)) return <span className="r4-leaf">{xs.length ? xs.map(leaf).join("・") : "—"}</span>;
    if (xs.every(Array.isArray)) {
      return <span className="r4-leaf">{xs.map((x) => (x as readonly K4Json[]).map(leaf).join("→")).join("・")}</span>;
    }
    if (xs.every(isRecord)) {
      const rows = xs as readonly { readonly [key: string]: K4Json }[];
      const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))];
      return (
        <div className="gr-scroll r4-sub">
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col">#</th>
                {cols.map((c) => (
                  <th key={c} scope="col">
                    <code className="r4-key">{c}</code>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  {cols.map((c) => (
                    <td key={c} className="gr-left">
                      {r[c] === undefined ? "—" : <Val v={r[c]} />}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }
  const rec = v as { readonly [key: string]: K4Json };
  return (
    <dl className="r4-kv">
      {Object.entries(rec).map(([key, x]) => (
        <div key={key} className="r4-kv-row">
          <dt>
            <code className="r4-key">{key}</code>
          </dt>
          <dd>
            <Val v={x} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** K の1件。番号と、何を決める値か・値・決め方と効く制約 */
function KCard({ id, row }: { id: string; row: K4Row }) {
  const meta = [
    row.how,
    row.fixed ? `確定した欄 ${row.fixed.keys.join("・")}（${row.fixed.by}）` : row.by ? `決めた人 ${row.by}` : null,
    row.range ? `仮の範囲 ${row.range}` : null,
    row.bal.length ? `効く制約 ${row.bal.join("・")}` : row.check ? `確かめる先 ${row.check}` : null,
    row.retired ? `${row.retired} に置き換え（廃止予定）` : null,
  ].filter(Boolean);
  return (
    <section className="gr-sec r4-k" id={id}>
      <h3 className="gr-h">
        <span className="gr-no">{id}</span>
        {row.what}
      </h3>
      <div className="r4-v">
        <Val v={row.value} />
      </div>
      <p className="gr-from">{meta.join("／")}</p>
    </section>
  );
}

/** 式から組んだ表の器（番号つきの見出し・横に送れる表・出所） */
function Formula({ no, title, claim, from, children }: { no: string; title: string; claim?: string; from: string; children: ReactNode }) {
  return (
    <section className="gr-sec" id={`v4-f${no}`}>
      <h3 className="gr-h">
        <span className="gr-no">式{no}</span>
        {title}
      </h3>
      {claim && <p className="gr-claim">{claim}</p>}
      <div className="gr-scroll">{children}</div>
      <p className="gr-from">出所: {from}</p>
    </section>
  );
}

/** 島民レベルの表に出す段の数（表の長さ。K の値ではない） */
const LEVEL_ROWS = 20;

/** 島民レベルの表（K-78・K-02・K-03 から式で） */
function LevelTable() {
  const cap = levelCap4();
  const top = cap ?? LEVEL_ROWS;
  const opens = new Map<number, string[]>();
  for (const [what, lv] of opensAt4()) opens.set(lv, [...(opens.get(lv) ?? []), what]);
  return (
    <Formula
      no="1"
      title="島民レベルの表"
      claim={cap ? undefined : `上限は置かない（K-78 の cap が無い）。表は Lv${top} まで。`}
      from="K-78（needAt・levelFloor）・K-02（levelCoins）・K-03"
    >
      <table className="gr-t">
        <thead>
          <tr>
            <th scope="col">Lv</th>
            <th scope="col">次の Lv まで</th>
            <th scope="col">この Lv の頭の累計</th>
            <th scope="col">上がったときのコイン</th>
            <th scope="col" className="gr-l">開く段（K-03）</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: top }, (_, i) => i + 1).map((lv) => (
            <tr key={lv}>
              <th scope="row">{lv}</th>
              <td>{cap !== null && lv >= cap ? "—" : num(needAt4(lv))}</td>
              <td>{num(levelFloor4(lv))}</td>
              <td>{lv === 1 ? "—" : num(levelCoins4(lv))}</td>
              <td className="gr-left">{(opens.get(lv) ?? []).map((w) => <code key={w} className="r4-key">{w}</code>)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Formula>
  );
}

/** 趣味のレベルの表（K-51 の累計と、K-52 の星の上限） */
function MasteryTable() {
  const { cum, cap } = mastery4();
  return (
    <Formula no="2" title="趣味のレベルの表" claim="5つの趣味で同じ表。レベルで星の上限が上がる。" from="K-51・K-52（k.ts の starCap）">
      <table className="gr-t">
        <thead>
          <tr>
            <th scope="col">Lv</th>
            <th scope="col">累計の経験値</th>
            <th scope="col">次の Lv まで</th>
            <th scope="col">星の上限</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: cap }, (_, i) => i + 1).map((lv) => (
            <tr key={lv}>
              <th scope="row">{lv}</th>
              <td>{num(cum[lv - 1] ?? 0)}</td>
              <td>{lv < cap && cum[lv] !== undefined ? num(cum[lv] - cum[lv - 1]) : "—"}</td>
              <td>星{starCap(lv)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Formula>
  );
}

/** クッキングの合図と1品の長さ（レシピが開く習熟度ごと）・押せる猶予（習熟度ごと） */
function CookTables() {
  const tiers = COOK_K.signalsByLevel.map((_, i) => i + 1);
  const lvs = Array.from({ length: LV_MAX - LV_MIN + 1 }, (_, i) => LV_MIN + i);
  return (
    <>
      <Formula no="3" title="レシピの段ごとの合図と1品の長さ" from="K-68（cook.ts の signalsFor・dishMs）">
        <table className="gr-t">
          <thead>
            <tr>
              <th scope="col">レシピが開く習熟度</th>
              <th scope="col">合図の数</th>
              <th scope="col">1品の長さ</th>
            </tr>
          </thead>
          <tbody>
            {tiers.map((t) => (
              <tr key={t}>
                <th scope="row">Lv{t}</th>
                <td>{signalsFor(COOK_K, t)}</td>
                <td>{sec(dishMs(COOK_K, signalsFor(COOK_K, t)))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Formula>
      <Formula no="4" title="習熟度ごとの、合図を押せる猶予" from="K-69（cook.ts の graceMs）">
        <table className="gr-t">
          <thead>
            <tr>
              <th scope="col">習熟度</th>
              <th scope="col">押せる猶予</th>
              <th scope="col">星の上限</th>
            </tr>
          </thead>
          <tbody>
            {lvs.map((lv) => (
              <tr key={lv}>
                <th scope="row">Lv{lv}</th>
                <td>{sec(graceMs(COOK_K, lv))}</td>
                <td>星{starCap(lv)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Formula>
    </>
  );
}

/** 章ごとに、K の前に置く式の表 */
const FORMULAS: Readonly<Record<string, () => ReactNode>> = {
  level: () => <LevelTable />,
  mastery: () => <MasteryTable />,
  cook: () => <CookTables />,
};

export default function Rules4() {
  const { chapters, rest, ghosts, twice } = layout4();
  const total = Object.keys(K4).length;
  const titles = [...chapters.map((c) => c.ch.title), "そのほかの K"];
  return (
    <div className="gr r4">
      <p className="gr-claim r4-lead">
        Ver.4 の数（K の {total} 件）を、正本 tools/game/v4sim/k.mjs の写しから、その場で組んでいる。数は字に書き写していない。
        決め方と根拠の全文は数値の仕様（docs/island-game-v4-balance.md 2章）にある。
      </p>
      {ghosts.length || twice.length ? (
        <p className="gr-claim r4-warn" role="status">
          章立ての並べ損ね: {[...ghosts.map((g) => `${g} は写しに無い`), ...twice.map((t) => `${t} を2つの章に載せている`)].join("・")}
        </p>
      ) : null}
      <nav className="gr-toc" aria-label="Ver.4 の章の一覧">
        <ol>
          {titles.map((t, i) => (
            <li key={t}>
              <a href={`#v4-c${i + 1}`}>{t}</a>
            </li>
          ))}
        </ol>
      </nav>

      {chapters.map(({ ch, rows }, i) => (
        <section key={ch.id} className="gr-ch" id={`v4-c${i + 1}`}>
          <h2 className="gr-ch-h">
            <span className="gr-ch-no">{i + 1}</span>
            {ch.title}
          </h2>
          <p className="gr-claim">{ch.claim}</p>
          {FORMULAS[ch.id]?.()}
          {rows.map(([id, row]) => (
            <KCard key={id} id={id} row={row} />
          ))}
        </section>
      ))}

      <section className="gr-ch" id={`v4-c${chapters.length + 1}`}>
        <h2 className="gr-ch-h">
          <span className="gr-ch-no">{chapters.length + 1}</span>
          そのほかの K
        </h2>
        <p className="gr-claim">
          {rest.length ? "上の章に載っていない K。足された K は、ここに形のまま出る。" : "上の章に載っていない K は、いまは無い。"}
        </p>
        {rest.map(([id, row]) => (
          <KCard key={id} id={id} row={row} />
        ))}
        <p className="gr-from">出所: k4.gen.ts の K のうち、rules4.ts の章立てに載っていないもの</p>
      </section>
    </div>
  );
}
