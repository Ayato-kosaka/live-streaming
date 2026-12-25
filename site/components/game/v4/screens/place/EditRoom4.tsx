"use client";

/**
 * **ショート編集所の画面。**（VU-60・VU-61・VU-16。仕組みは `docs/island-game-v4.md` 14章 V-B08）
 *
 * 施設の画面の型（`facility4.tsx` の `PlaceScreen4`。乗り場・台所と同じ）。上に編集所のイラスト。メニューからは
 * 開かない（島の施設だけ。VU-16）。断りは知らせで1行返す（`ui/notice.tsx`）。
 *
 * - **素材の絵**（動画と写真。口の `media`。持ち物と図鑑と同じ参照 `mediaRef4`。V-H03-1）を持ち物と同じマス
 *   （`ItemCell4`）で並べ、選んで「編集に入れる」（`edit.add`）
 * - 編集中の1本は、素材の写真と**残りの時間の帯**（`TimeLeft4`。帯は進んだ分・字は「あと12分」）。時刻は口が返した
 *   始めた時刻と終わる時刻だけから出す（V-B08-4）。時間短縮（ジュエル・広告。V-B08-9）は乗り場と同じ `Hurry4`
 * - 始まる前の素材は、選んで持ち物にもどせる（`edit.back`。V-B08-8）
 * - **仕上がり**は、できた素材の写真とコインの数を並べ、主役のボタン「受け取る」（`edit.take`）。受け取ったら
 *   乗り場の受け取りと同じ板で、仕上がった素材の写真と「コイン +N」を返す（全画面では HUD の財布が消えているため）
 * - 主役のボタンは1つ（VU-7）: 仕上がりがあれば「受け取る」、無ければ「編集に入れる」
 * - **ショートの案の付箋**（`Fusen4.tsx`。V-A06-6）: 施設のイラストのすぐ下にいつも入口を置き、その場で書いて貼る。
 *   編集所が空のあいだは、入口が「先に、素材を入れてね」になる（持っていれば選ぶ所へ、無ければ手に入る所へ）。
 *   編集がぜんぶ終わったら祝いの板を1回出し、そのまま受け取れる。素材をはじめて入れた直後に、一度だけ声をかける
 * - 画面に「同時処理」「予約の列」などの内部の言い方と、列の上限・報酬の式を出さない（VU-8）
 */

import { useEffect, useRef, useState } from "react";
import { Coin } from "../../../ui";
import { tryLine4 } from "../../name4";
import { askedFirst4, pickOf4 } from "../../quest4";
import { placeOf } from "../../district";
import { takeClaim4 } from "../../due4";
import { now4 } from "../../clock4";
import type { Body4, Res4 } from "../../api4";
import { boostLine, boostOf } from "../../Boost";
import { PickMark4 } from "../../ui/Target4";
import { GotCard4 } from "../../ui/gotcard4";
import { mediaPic4 } from "../../pics";
import { ItemCell4 } from "../../ui/ItemCell4";
import { Stars4 } from "../../ui/state";
import Hurry4 from "./Hurry4";
import { loseLine4, losesHold4, type HoldIn4 } from "../../hold4";
import { CellName4, Count4x, PickLine4, PickBar4, PlaceScreen4, useAct4, type PlaceNow4 } from "./facility4";
import { Badge4, Mark4 } from "./Marks4";
import type { NoPerk4 } from "../../sticky4";
import { FusenBand4, FusenDone4, FusenPad4, thanks4, useFusenDests4, useFusenSeen4, type FusenTab4 } from "./Fusen4";
import { TimeLeft4, useNow4 } from "./Time4";
import { editRoomOf, type Line4 } from "./fields4";
import { clockAt } from "../../story/left";
import { GuideTo4 } from "../../ui/guide4";
import { GotList4, type Got4 } from "../../ui/item4";
import "./editroom4.css";

/** 素材の写真（絵の無い素材は並べない。VU-10） */
const photoOf = (x: Line4) => mediaPic4(x.media?.photo);
/** 素材の名前（動画か写真かを添える） */
const nameOf = (x: Line4) => `${x.name}（${x.kind === "video" ? "動画" : "写真"}）`;

/** 受け取りの並びの1つ */
const gotOf = (x: Line4 & { n: number }): Got4 => ({ key: x.key, art: photoOf(x)!, name: x.name, n: x.n, star: x.star, media: x.kind === "video" ? "video" : "camera" });

/** 素材の写真の小さなカード（写真・動画か写真の印） */
function Thumb({ x, size = 64 }: { x: Line4; size?: number }) {
  const src = photoOf(x);
  return (
    <span className="er4-thumb" style={{ width: size, height: size }}>
      {src ? <img src={src} alt="" draggable={false} /> : null}
      <Badge4 k={x.kind === "video" ? "video" : "camera"} />
    </span>
  );
}

export default function EditRoom4({ view, busy, send, api, notice, onBack, onRoute }: PlaceNow4) {
  const e = editRoomOf(view);
  const now = useNow4(15_000);
  const act = useAct4(send, notice);
  /** 入れる素材（鍵 → 本数） */
  /* まだの依頼・いまの手順が名指す素材は、1本選んだ形で開く（枠が空いているとき。ほかの「選ぶ所」と同じ。VU-31-1） */
  const asked = () => (e && e.used < e.cap ? askedFirst4(view, "edit", e.media.filter((m) => photoOf(m)), (m) => m.key)?.key ?? null : null);
  const [sel, setSel] = useState<Record<string, number>>(() => {
    const k = e?.done.n ? null : asked();
    return k ? { [k]: 1 } : {};
  });
  /** いちばん後に押した素材（画面の下の帯で、本数を選ぶ1つ） */
  const [last, setLast] = useState<string | null>(() => Object.keys(sel)[0] ?? null);
  /** もどす素材（始まる前の1つ） */
  const [back, setBack] = useState<string | null>(null);
  /** 受け取った（乗り場の受け取りと同じ板） */
  const [got, setGot] = useState<{ coins: number; items: (Line4 & { n: number })[] } | null>(null);
  /** 付箋の板（開いた札） */
  const [pad, setPad] = useState<FusenTab4 | null>(null);
  /** 入口を揺らす（はじめの声かけ） */
  const [nudge, setNudge] = useState(false);
  const bandRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLHeadingElement>(null);
  const dests = useFusenDests4();
  const { seen, keep } = useFusenSeen4();
  const apiRef = useRef(api);
  apiRef.current = api;

  /* 島の「ショートを受け取る」で入ったら、同じボタンをもう一度押させず、そのまま受け取る */
  const takeNow = useRef(() => {});
  useEffect(() => {
    if (takeClaim4("edit")) takeNow.current();
  }, []);

  const title = placeOf("edit")?.name ?? "ショート編集所";
  if (!e) return null;

  /** 編集中と順番待ちの数 */
  const editWork = e.used;
  const swept = e.tip.swept && seen && e.tip.swept.at !== seen.at && !pad && !got ? e.tip.swept : null;
  const room = Math.max(0, e.cap - e.used);
  const media = e.media.filter((m) => photoOf(m));
  /** いま持っている素材で、あと何本入れられるか（仕上がりがあるあいだは、先に受け取る） */
  const doneWait = e.done.n > 0;
  const canPut = doneWait ? 0 : Math.min(room, media.reduce((a, m) => a + m.n, 0));
  const chosen = Object.entries(sel).filter(([k, n]) => n > 0 && media.some((m) => m.key === k));
  const total = chosen.reduce((a, [, n]) => a + n, 0);
  const cur = media.find((m) => m.key === last && sel[m.key]) ?? media.find((m) => sel[m.key]) ?? null;
  /** 1つの素材に選べる数（持っている数と、入れられる残り） */
  const most = (key: string, have: number) => Math.min(have, room - total + (sel[key] ?? 0));
  const put = (key: string, n: number) => {
    const rest = { ...sel };
    delete rest[key];
    setSel(n > 0 ? { ...rest, [key]: n } : rest);
  };
  /* 押すたびに1本ふやす（前は持っている数をぜんぶ選び、1本だけ入れることができなかった）。減らす・ぜんぶは下の帯で */
  const more = (key: string, have: number) => {
    if (e.done.n) return notice({ text: "先に、仕上がったショートを受け取ろう" });
    const n = (sel[key] ?? 0) + 1;
    setLast(key);
    if (n > have) return;
    if (n > most(key, have)) return notice({ text: "いまはこれ以上入れられません。仕上がってから、また入れてね。" });
    put(key, n);
  };
  /* 持っている素材を、入れられるだけ選ぶ（並びの順に） */
  const pickAll = () => {
    if (e.done.n) return notice({ text: "先に、仕上がったショートを受け取ろう" });
    let left = room;
    const out: Record<string, number> = {};
    for (const m of media) {
      const n = Math.min(m.n, left);
      if (n > 0) out[m.key] = n;
      left -= n;
    }
    setSel(out);
    setLast(media[0]?.key ?? null);
  };
  const full = media.length > 0 && total >= Math.min(room, media.reduce((a, m) => a + m.n, 0));
  /* 付箋の入口から: 入れられるだけ選んだ形にして、素材の所まで連れていく（決めるのは下の「編集に入れる」） */
  const goPut = () => {
    setPad(null);
    pickAll();
    /* 選んだ分だけ下の帯の背が伸びる。伸びたあとの長さで送らないと、低い画面で素材が帯の裏に残る */
    requestAnimationFrame(() => requestAnimationFrame(() => mediaRef.current?.scrollIntoView({ block: "start", behavior: "smooth" })));
  };
  const add = async () => {
    if (!total) return;
    const r = await act({ type: "edit.add", items: Object.fromEntries(chosen) });
    if (!r.ok) return;
    setSel({});
    /* はじめて素材を入れたとき（まだ付箋を知らない人に）一度だけ、入口まで連れていく */
    if (seen && !seen.hint && dests.length && !e.tip.today && !e.tip.held) {
      keep({ hint: true });
      setNudge(true);
      bandRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  };
  /* 付箋を貼れた: 編集所を読み直す（終わった素材はそこで仕上がりに移り、下の祝いが出る） */
  const posted = async (perk: boolean, why?: NoPerk4) => {
    setPad(null);
    keep({ hint: true });
    /* 入っていた素材が空だったと返ったら、書いているあいだに編集が終わっている（できあがりが待っている） */
    const say = thanks4(why, e.tip.held, doneWait || editWork > 0);
    if (!perk) notice({ text: say, tone: "done", ms: say === thanks4("used", false) ? 2500 : 4500 });
    if (!perk && !why) return;
    const r = await api.me();
    if (!perk) return;
    if (!r.ok) notice({ text: "付箋を貼ったよ。編集所を開き直すと、編集がぜんぶ終わっているよ。", tone: "done", ms: 4000 });
    else if (!editWork) notice({ text: "付箋を貼ったよ。ありがとう！", tone: "done", ms: 2500 });
  };
  /* 付箋の祝いの板から受け取ったときは、同じ写真の板をもう1枚重ねず、コインを知らせで返す */
  const take = async (told = false) => {
    const items = e.done.items;
    if (e.tip.swept) keep({ at: e.tip.swept.at });
    const r = await act({ type: "edit.take" });
    if (!r.ok) return;
    const t = (r.got?.edit as { taken?: { n: number; coins: number } } | undefined)?.taken;
    if (!t) return;
    /* 受け取ったあと、依頼の素材を選んだ形にする（仕上がりがあるあいだは選べない） */
    const k = asked();
    if (k) setSel({ [k]: 1 });
    if (told) notice({ text: `コイン +${t.coins.toLocaleString("ja-JP")}`, art: "/game/ui/coin.webp", tone: "done", ms: 2000 });
    else setGot({ coins: t.coins, items });
  };
  /* 書く板から受け取る（板を閉じてから。書きかけは残る） */
  const takeFromPad = () => {
    setPad(null);
    void take();
  };
  takeNow.current = () => {
    if (e.done.n && !busy) void take();
  };
  /* 時間短縮の結果は知らせで返す（乗り場と同じ） */
  const hurry = async (body: Body4): Promise<Res4> => {
    const r = await act(body);
    if (r.ok && r.got?.boost) notice({ text: boostLine(r.got) ?? "", tone: "done" });
    return r;
  };

  const lanes = Array.from({ length: e.lanes }, (_, i) => e.busy.find((b) => b.lane === i + 1) ?? null);
  /* 同じ品を分けて入れると、口は並んだ順に別の束で返す。持ち物に戻すのは品ごとなので、1つのマスに合わせる（同じ見た目のマスが2つ並び、
     片方を押すと両方が選ばれていた） */
  const queue = [...new Map(e.queue.filter((q) => photoOf(q)).map((q) => [q.key, q])).values()].map((q) => ({ ...q, n: e.queue.reduce((a, x) => a + (x.key === q.key ? x.n : 0), 0) }));
  const backNow = queue.find((q) => q.key === back) ?? null;
  const boost = boostOf(view);
  const doneItems = e.done.items.filter((x) => photoOf(x));

  const road = { view, onRoute, onHome: onBack };
  /* 素材を1つも持っていないとき: 手に入る所への道。付箋の入口が「先に、素材を入れてね」のあいだは、そこに置く（同じ道を2つ出さない） */
  const find = <GuideTo4 g={{ why: "empty", line: tryLine4(view, "dine", "料理通りで、", "料理通りか、展望の塔をのぞいてみよう"), go: [{ to: "diner" }, { to: "tower" }] }} {...road} />;
  const bandFinds = dests.length > 0 && !media.length && !e.done.n && !editWork && !e.tip.held && e.tip.today < e.tip.perDay;
  /* 一番の操作（1つ）: 仕上がりがあれば受け取る、無ければ選んだ素材を編集に入れる */
  const main = e.done.n ? (
    <button type="button" className="u4-btn" disabled={busy} onClick={() => void take()}>
      仕上がったショートを受け取る
    </button>
  ) : room < 1 ? (
    /* もう入らない（素材を持っていても選べない）: 押せない「素材を選んでね」を置かず、島に戻る（仕上がったら島で知らせる） */
    <GuideTo4 g={{ why: "full", line: "いまは、ぜんぶ編集中だよ。仕上がったら、また入れてね", go: { home: true } }} {...road} />
  ) : media.length ? (
    <>
      {cur ? (
        <PickBar4
          art={photoOf(cur)}
          name={cur.name}
          star={cur.star}
          have={cur.n}
          sub={
            <>
              {cur.kind === "video" ? "動画" : "写真"}
              {/* 選んだマスは本数の札が角に付くので、依頼と名所の印はここに出す */}
              <PickMark4 inline p={pickOf4(view, "edit", cur.key)} />
              {/* 買っただけの素材を手に持っていて、これで手元から無くなる（V-A02-3） */}
              {losesHold4(view as HoldIn4, sel) ? <PickLine4 parts={loseLine4("入れると")} /> : null}
            </>
          }
          count={<Count4x n={sel[cur.key]} min={0} max={most(cur.key, cur.n)} all={cur.n > 1} onChange={(n) => put(cur.key, n)} />}
          action={
            <button type="button" className="u4-btn" data-spend4="" disabled={busy} onClick={() => void add()}>
              {`${total}本を編集に入れる`}
            </button>
          }
        />
      ) : (
        <button type="button" className="u4-btn" disabled>
          <Mark4 k="film" size={22} />
          入れる素材を選んでね
        </button>
      )}
    </>
  ) : null;

  return (
    <PlaceScreen4 place="edit" title={title} help="studio" onBack={onBack} main={main}>
      {dests.length ? (
        <div ref={bandRef} className={nudge ? "fs4-band-at is-nudge" : "fs4-band-at"} onAnimationEnd={() => setNudge(false)}>
          <FusenBand4
            tip={e.tip}
            work={editWork}
            onWrite={() => setPad("write")}
            onSee={() => setPad("see")}
            fill={doneWait ? { word: "できあがりを受け取る", run: () => void take() } : canPut ? { word: "素材を選ぶ", run: goPut } : undefined}
            road={bandFinds ? find : undefined}
            done={doneWait}
          />
        </div>
      ) : null}
      {e.done.n ? (
        <section className="er4-done" aria-label="できあがり">
          <h3 className="pl4-h">できあがり</h3>
          <GotList4 items={doneItems.map(gotOf)} max={8} label="できあがったショート" />
          <p className="er4-done-coins">
            <Coin n={`+${e.done.coins.toLocaleString("ja-JP")}`} size={22} />
          </p>
        </section>
      ) : null}

      <h3 className="pl4-h">
        編集中
        {e.lastAt && e.lastAt > now ? <small className="er4-last">ぜんぶ仕上がるのは {clockAt(e.lastAt)}</small> : null}
      </h3>
      <ul className={e.busy.length ? "er4-lanes" : "er4-lanes is-idle"}>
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
              あいています
            </li>
          ),
        )}
      </ul>
      {e.busy.length && boost && boost.edit ? <Hurry4 b={boost} aim={{ target: "edit" }} cost={boost.edit} label="いますぐ仕上げる" busy={busy} send={hurry} /> : null}

      {queue.length ? (
        <>
          <h3 className="pl4-h">つぎに編集</h3>
          <ul className="u4-grid er4-queue">
            {queue.map((q, i) => (
              <li key={`${q.key}-${i}`} className="er4-cell">
                <ItemCell4 art={photoOf(q)!} name={nameOf(q)} n={q.n} star={q.star} selected={back === q.key} onClick={() => setBack(back === q.key ? null : q.key)} />
                <CellName4 name={q.name} />
                <Badge4 k={q.kind === "video" ? "video" : "camera"} size={12} />
              </li>
            ))}
          </ul>
          {backNow ? (
            <button type="button" className="u4-btn is-sub er4-back" disabled={busy} onClick={() => void act({ type: "edit.back", key: backNow.key, n: 1 }).then((r) => r.ok && setBack(null))}>
              <Mark4 k="back" size={18} />
              {backNow.name}を持ち物に戻す
            </button>
          ) : null}
        </>
      ) : null}

      {bandFinds ? null : (
        <h3 className="pl4-h er4-mediah" ref={mediaRef}>
          素材
          {media.length && room > 0 ? (
            <button type="button" className="er4-all" aria-pressed={full} onClick={() => (full ? setSel({}) : pickAll())}>
              {full ? "選びなおす" : "ぜんぶ選ぶ"}
            </button>
          ) : null}
        </h3>
      )}
      {media.length ? (
        <ul className="u4-grid er4-media">
          {media.map((m) => (
            <li key={m.key} className="er4-cell">
              <ItemCell4 art={photoOf(m)!} name={nameOf(m)} n={m.n} star={m.star} selected={!!sel[m.key]} pick={sel[m.key] ? null : pickOf4(view, "edit", m.key)} onClick={() => more(m.key, m.n)} />
              <CellName4 name={m.name} />
              {sel[m.key] ? (
                <span className="er4-n" role="status" aria-label={`${sel[m.key]}本を入れる`}>
                  <svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {sel[m.key]}
                </span>
              ) : null}
              <Badge4 k={m.kind === "video" ? "video" : "camera"} size={12} />
            </li>
          ))}
        </ul>
      ) : bandFinds ? null : (
        find
      )}

      {pad ? (
        <FusenPad4
          dests={dests}
          tab={pad}
          work={editWork}
          more={canPut}
          perk={e.tip.today < e.tip.perDay && !e.tip.held}
          fill={doneWait && !editWork ? { word: "できあがりを受け取る", run: takeFromPad } : canPut ? { word: "先に入れる", run: goPut } : undefined}
          road={bandFinds ? find : undefined}
          onClose={() => setPad(null)}
          onPosted={(perk, why) => void posted(perk, why)}
          onFailed={(say) => notice({ text: say, ms: 4500 })}
        />
      ) : null}
      {swept ? (
        <FusenDone4
          n={swept.n}
          items={doneItems.map(gotOf)}
          coins={e.done.coins}
          busy={busy}
          onTake={() => void take(true)}
          onClose={() => keep({ at: swept.at })}
        />
      ) : null}
      {got ? (
        <GotCard4 label="ショートが仕上がった" got="edit" onClose={() => setGot(null)}>
          <h3>ショートが仕上がった！</h3>
          <GotList4 items={got.items.filter((x) => photoOf(x)).map(gotOf)} max={8} label="受け取ったショート" />
          <span className="st4-coins">
            <Coin n={`+${got.coins.toLocaleString("ja-JP")}`} size={24} />
          </span>
          <button type="button" className="u4-btn" onClick={() => setGot(null)} autoFocus>
            コインを受け取った
          </button>
        </GotCard4>
      ) : null}
    </PlaceScreen4>
  );
}
