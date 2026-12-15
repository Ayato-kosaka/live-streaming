"use client";

/**
 * **ショート編集所の画面。**（VU-60・VU-61・VU-16。仕組みは `docs/island-game-v4.md` 14章 V-B08）
 *
 * 全画面。上に編集所のイラスト。メニューからは開かない（島の施設だけ。VU-16）。
 *
 * - **素材の絵**（動画と写真。口の `media`。持ち物と図鑑と同じ参照 `mediaRef4`。V-H03-1）を持ち物と同じマス
 *   （`ItemCell4`）で並べ、選んで「編集に入れる」（`edit.add`）
 * - 編集中の1本は、素材の写真と**残りの時間の帯**（`TimeLeft4`。帯は進んだ分・字は「あと12分」）。時刻は口が返した
 *   始めた時刻と終わる時刻だけから出す（V-B08-4）。時間短縮（ジュエル・広告。V-B08-9）は控えめなボタンで
 * - 始まる前の素材は、選んで持ち物にもどせる（`edit.back`。V-B08-8）
 * - **仕上がり**は、できた素材の写真とコインの数を並べ、主役のボタン「受け取る」（`edit.take`）。受け取ったら
 *   小さな板で「コイン +N」を返す（島の画面の知らせは HUD が消えている全画面では財布を出さないため）
 * - 主役のボタンは1つ（VU-7）: 仕上がりがあれば「受け取る」、無ければ「編集に入れる」
 * - 画面に「同時処理」「予約の列」などの内部の言い方と、列の上限・報酬の式を出さない（VU-8）
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { UI_ART } from "../../../art";
import { Help4 } from "../../Help4";
import { placeOf } from "../../district";
import type { Api4, Body4, Res4, View4 } from "../../api4";
import { ItemCell4 } from "../../ui/ItemCell4";
import { FullScreen4 } from "../../ui/panel";
import { Stars4 } from "../../ui/state";
import { placeArt4 } from "../table4";
import { why4 } from "../reply4";
import { Act4, Front4, TimeLeft4, useNow4 } from "./Front4";
import { Mark4 } from "./Marks4";
import { clock4, editRoomOf, type Line4 } from "./fields4";
import "../../ui/ui4.css";
import "./front4.css";
import "./editroom4.css";

/** 時間短縮の欄（`boost.ts` の `BoostView4` のうち、ここで読む分） */
type Speed4 = {
  jewels: { n: number; debt: number } | null;
  adMin: number;
  ads: { on: boolean; left: number };
  edit: number | null;
};
const speedOf = (v: View4) => (v as View4 & { boost?: Speed4 }).boost;
/** 券を出してから送るまでに足す余白（端末と口の時計のずれ。`Boost.tsx` と同じ） */
const AD_PAD_MS = 800;

/** 素材の写真（絵の無い素材は並べない。VU-10） */
const photoOf = (x: Line4) => x.media?.photo ?? null;

/** 素材の写真の小さなカード（写真・動画か写真の印・星） */
function Thumb({ x, size = 64 }: { x: Line4; size?: number }) {
  const src = photoOf(x);
  return (
    <span className="er4-thumb" style={{ width: size, height: size }}>
      {src ? <img src={src} alt="" draggable={false} /> : null}
      <span className="fr4-mark">
        <Mark4 k={x.kind === "video" ? "video" : "camera"} size={14} />
      </span>
    </span>
  );
}

export default function EditRoom4({ view, api, onBack }: { view: View4; api: Api4; onBack: () => void }) {
  const e = editRoomOf(view);
  const now = useNow4(15_000);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  /** 入れる素材（鍵 → 本数） */
  const [sel, setSel] = useState<Record<string, number>>({});
  /** もどす素材（始まる前の1つ） */
  const [back, setBack] = useState<string | null>(null);
  /** 受け取った（小さな板） */
  const [got, setGot] = useState<{ coins: number; items: Line4[] } | null>(null);
  /** 広告を見ているあいだ */
  const [ad, setAd] = useState<{ ticket: string; until: number } | null>(null);
  const apiRef = useRef(api);
  apiRef.current = api;

  /* 次の1本が仕上がる時刻に、読み直す */
  const due = e?.busy.length ? Math.min(...e.busy.map((b) => b.endsAt)) : null;
  useEffect(() => {
    if (!due) return;
    const timer = window.setTimeout(() => void apiRef.current.me(), Math.min(30 * 60_000, Math.max(1000, due - Date.now() + 500)));
    return () => window.clearTimeout(timer);
  }, [due]);
  /* 広告を見終えたら、編集を進める */
  useEffect(() => {
    if (!ad) return;
    const id = window.setTimeout(() => {
      setAd(null);
      void apiRef.current.act({ type: "boost.ad", target: "edit", ticket: ad.ticket });
    }, Math.max(0, ad.until - Date.now()));
    return () => window.clearTimeout(id);
  }, [ad]);

  const title = placeOf("edit")?.name ?? "ショート編集所";
  const art = placeArt4("edit");
  const head = (body: ReactNode) => (
    <FullScreen4 title={title} onBack={onBack} help={<Help4 id="studio" />} id="studio">
      {body}
    </FullScreen4>
  );
  if (!e) return null;

  const send = async (body: Body4): Promise<Res4> => {
    setBusy(true);
    try {
      const r = await api.act(body);
      setMsg(r.ok ? null : why4(r.why));
      return r;
    } finally {
      setBusy(false);
    }
  };

  const room = Math.max(0, e.cap - e.used);
  const media = e.media.filter((m) => photoOf(m));
  const chosen = Object.entries(sel).filter(([k, n]) => n > 0 && media.some((m) => m.key === k));
  const total = chosen.reduce((a, [, n]) => a + n, 0);
  const toggle = (key: string, have: number) => {
    if (sel[key]) {
      const rest = { ...sel };
      delete rest[key];
      setSel(rest);
      setMsg(null);
      return;
    }
    const n = Math.min(have, room - total);
    if (n < 1) return setMsg(why4("queue-full"));
    setMsg(null);
    setSel({ ...sel, [key]: n });
  };
  const add = async () => {
    if (!total) return;
    const r = await send({ type: "edit.add", items: Object.fromEntries(chosen) });
    if (r.ok) setSel({});
  };
  const take = async () => {
    const items = e.done.items;
    const r = await send({ type: "edit.take" });
    if (!r.ok) return;
    const t = (r.got?.edit as { taken?: { n: number; coins: number } } | undefined)?.taken;
    if (t) setGot({ coins: t.coins, items });
  };

  const lanes = Array.from({ length: e.lanes }, (_, i) => e.busy.find((b) => b.lane === i + 1) ?? null);
  const queue = e.queue.filter((q) => photoOf(q));
  const backNow = queue.find((q) => q.key === back) ?? null;
  const speed = speedOf(view);
  const jewelCost = speed?.edit ?? null;
  const jewels = speed?.jewels?.n ?? 0;
  const canJewel = jewelCost !== null && !!speed?.jewels && speed.jewels.debt === 0 && jewels >= jewelCost;
  const doneItems = e.done.items.filter((x) => photoOf(x));

  const why = msg ?? (!media.length && !e.done.n && !e.busy.length ? null : media.length && room < 1 ? why4("queue-full") : null);

  return head(
    <>
      <Front4 art={art} tone="day" />

      {e.done.n ? (
        <section className="er4-done" aria-label="できあがり">
          <h3 className="fr4-h">
            できあがり
            <small className="er4-coins">
              <img src={UI_ART.coin} alt="" width={22} height={22} />
              {e.done.coins.toLocaleString("ja-JP")}
            </small>
          </h3>
          <ul className="er4-done-list">
            {doneItems.slice(0, 8).map((x) => (
              <li key={x.key}>
                <Thumb x={x} size={72} />
                <Stars4 n={x.star} size={12} />
                {x.n > 1 ? <span className="u4-count">{x.n}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <h3 className="fr4-h">
        編集中
        {e.lastAt && e.lastAt > now ? <small>ぜんぶ仕上がるのは {clock4(e.lastAt)}ごろ</small> : null}
      </h3>
      <ul className="er4-lanes">
        {lanes.map((b, i) =>
          b ? (
            <li key={i} className="er4-lane">
              <Thumb x={b} />
              <span className="er4-lane-main">
                <span className="er4-lane-name">
                  <b>{b.name}</b>
                  <Stars4 n={b.star} size={14} inline />
                </span>
                <TimeLeft4 from={b.startedAt} to={b.endsAt} now={now} label={`${b.name}の編集`} />
              </span>
            </li>
          ) : (
            <li key={i} className="er4-lane is-free">
              <span className="er4-thumb is-free" style={{ width: 64, height: 64 }}>
                <Mark4 k="film" size={26} />
              </span>
              <span className="er4-lane-main er4-free-t">あいています</span>
            </li>
          ),
        )}
      </ul>
      {e.busy.length && (jewels > 0 || speed?.ads.on) ? (
        <div className="er4-speed">
          {jewels > 0 && jewelCost !== null ? (
            <button type="button" className="er4-speed-b" disabled={busy || !canJewel} onClick={() => void send({ type: "boost.jewel", target: "edit" })}>
              <img src={UI_ART.jewel} alt="" width={20} height={20} />
              {jewelCost}個で、いますぐ仕上げる
            </button>
          ) : null}
          {speed?.ads.on ? (
            ad ? (
              <span className="er4-speed-b is-wait" role="status">
                広告を見ています
              </span>
            ) : (
              <button
                type="button"
                className="er4-speed-b"
                disabled={busy || speed.ads.left < 1}
                onClick={async () => {
                  const r = await send({ type: "boost.ticket" });
                  const t = r.ok ? (r.got?.ad as { ticket: string; waitMs: number } | undefined) : undefined;
                  if (t) setAd({ ticket: t.ticket, until: Date.now() + t.waitMs + AD_PAD_MS });
                }}
              >
                {speed.ads.left > 0 ? `広告を見て ${speed.adMin}分早める` : "広告は、また明日"}
              </button>
            )
          ) : null}
        </div>
      ) : null}

      {queue.length ? (
        <>
          <h3 className="fr4-h">つぎに編集</h3>
          <ul className="u4-grid er4-queue">
            {queue.map((q, i) => (
              <li key={`${q.key}-${i}`}>
                <ItemCell4 art={photoOf(q)!} name={`${q.name}（${q.kind === "video" ? "動画" : "写真"}）`} n={q.n} star={q.star} selected={back === q.key} onClick={() => setBack(back === q.key ? null : q.key)} />
              </li>
            ))}
          </ul>
          {backNow ? (
            <button type="button" className="u4-btn is-sub er4-back" disabled={busy} onClick={() => void send({ type: "edit.back", key: backNow.key, n: 1 }).then((r) => r.ok && setBack(null))}>
              <Mark4 k="back" size={18} />
              {backNow.name}を持ち物にもどす
            </button>
          ) : null}
        </>
      ) : null}

      <h3 className="fr4-h">素材</h3>
      {media.length ? (
        <ul className="u4-grid er4-media">
          {media.map((m) => (
            <li key={m.key} className="er4-media-cell">
              <ItemCell4 art={photoOf(m)!} name={`${m.name}（${m.kind === "video" ? "動画" : "写真"}）`} n={m.n} star={m.star} selected={!!sel[m.key]} onClick={() => toggle(m.key, m.n)} />
              <span className="fr4-mark er4-cell-mark">
                <Mark4 k={m.kind === "video" ? "video" : "camera"} size={12} />
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="fr4-empty">動画と写真の素材は、料理通りのお店と、名所を撮ると手に入るよ。</p>
      )}

      <Act4 why={why}>
        {e.done.n ? (
          <>
            {total ? (
              <button type="button" className="u4-btn is-sub" disabled={busy} onClick={() => void add()}>
                入れる
              </button>
            ) : null}
            <button type="button" className="u4-btn" disabled={busy} onClick={() => void take()}>
              受け取る
            </button>
          </>
        ) : media.length ? (
          <button type="button" className="u4-btn" disabled={busy || !total} onClick={() => void add()}>
            <Mark4 k="film" size={22} />
            {total ? `編集に入れる（${total}本）` : "素材を選んでね"}
          </button>
        ) : null}
      </Act4>

      {got ? (
        <>
          <div className="fr4-ask-scrim" onClick={() => setGot(null)} aria-hidden="true" />
          <div className="fr4-ask er4-got" role="dialog" aria-label="ショートが仕上がった">
            <h3>ショートが仕上がった！</h3>
            <ul className="er4-got-list">
              {got.items
                .filter((x) => photoOf(x))
                .slice(0, 6)
                .map((x) => (
                  <li key={x.key}>
                    <Thumb x={x} size={64} />
                  </li>
                ))}
            </ul>
            <p className="er4-got-coins">
              <img src={UI_ART.coin} alt="" width={30} height={30} />
              <b>+{got.coins.toLocaleString("ja-JP")}</b>
            </p>
            <div className="fr4-btns">
              <button type="button" className="u4-btn" onClick={() => setGot(null)} autoFocus>
                とじる
              </button>
            </div>
          </div>
        </>
      ) : null}
    </>,
  );
}
