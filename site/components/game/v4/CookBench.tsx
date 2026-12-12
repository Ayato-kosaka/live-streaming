"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、クッキングの欄。**（#1766。`/me/game-v4` だけが使う）
 *
 * 口が返す `cook`（`functions/src/game/v4/parts/cook.ts` の `cookView`）を読み、本物の操作を送る:
 * 島に並べたコンロ（K-70。はじめ3台）に1品ずつ入れる（`cook.start {stove, recipe}`）→ 合図ごとに `cook.show`・
 * `cook.step` → できあがりを受け取る（`cook.end`）・レシピを買う（`recipe.buy`）・料理を食べる（`dish.eat`）・
 * 売店で売る（`shop.sell`）。コンロは並行に回り、1台の合図を押しているあいだも、ほかのコンロは進む（V-C03-8）。
 *
 * **判定と星はサーバーが決める**（V-X08-1）。ここはコンロごとに調理の時計を回し、サーバーが返した次の合図の時刻に
 * 合図を出し（`cook.show`）、押した調理の時計の時刻を送るだけ（`cook.step`）。時計はサーバーが返した値から始め、
 * ほかのコンロの返事では合わせ直さない（合わせ直すと、待っているコンロの合図が遅れるため）。
 * 画面を離れたら時計を止め、戻ったら作りかけのコンロを「続きから」でサーバーに開き直してもらう
 * （出ていた合図は逃した扱い、出ていない合図は手前で止まって待っていた。V-C03-11・V-X08-4）。
 *
 * 見た目は島に並べたコンロの部品（`Stoves.tsx`。試作の `Cook.tsx` と同じ）。
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに作れるかを本物の口で見るための台。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { recipeBySlug } from "@/content/recipes";
import { dishSrc } from "@/lib/held";
import type { Api4, Body4, Res4, View4 } from "./api4";
import { foodName } from "./GatherBench";
import Stoves, { paintStove, type StoveFace, type StoveServed } from "./Stoves";
import { Stars, V4Defs } from "./ui";
import "./v4.css";
import "./cook4.css";

/** 本物の操作ができた行動（確かめ台の試しの操作から外す） */
export const COOK_EVENTS: readonly string[] = ["cook", "cook2", "eat", "buyRecipe", "sellShop"];

type Grade = "hit" | "miss";

/** 口が返すコンロ1台の1品（`parts/cook.ts` の `CookPlay4`。種・控え・先の合図の時刻は来ない） */
export type CookPlay4 = {
  stove: number;
  id: string;
  startedAt: number;
  recipe: string;
  n: number;
  durMs: number;
  lv: number;
  cap: number;
  /** 合図が出てから押せる猶予（ms。K-69） */
  grace: number;
  steps: { i: number; judge: Grade }[];
  next: { i: number; at: number } | null;
  shown: boolean;
  /** 調理の時計（ms。離れているあいだは次の合図の手前で止まっている） */
  clock: number;
  failed: boolean;
  done: boolean;
};

/** 口が返すクッキングの欄（`parts/cook.ts` の `CookView4`） */
export type Cook4 = {
  level: number;
  xp: number;
  cap: number;
  stoves: number;
  grace: number;
  recipes: { id: string; level: number; uses: Record<string, number>; signals: number; sec: number; can: number; starter: boolean }[];
  shelf: { id: string; level: number; price: number }[];
  dishes: { key: string; dish: string; star: number; n: number; value: number; gain: number }[];
  foods: { key: string; food: string; n: number; value: number }[];
  stall: { coins: number; cap: number };
  fails: { dish: string; at: number }[];
  row: { stove: number; play: CookPlay4 | null }[];
};

/** 受け取った結果（`parts/cook.ts` の `Cooked4`） */
type Cooked4 = {
  stove: number;
  dish: string;
  failed: boolean;
  star: number | null;
  hit: number;
  miss: number;
  xp: number;
  first: boolean;
};

/** コンロの番号の上限（K-70 の最後の段。布をかけたコンロを1台だけ並べる） */
const STOVES_MAX = 6;

/**
 * 配信の失敗に根拠のある料理（V-C03-4 の「失敗の名前と思い出の1行」）。出どころは議事録
 * （`streams/2026/11/2026-11-02_2200_nRsDFgZmBqQ.md` の「ひとことで」）。料理の図鑑の段（10段目）が正本の表に移す
 */
const FAIL_MEMORY: Record<string, { date: string; line: string }> = {
  "raisin-walnut-bread": { date: "2026-11-02", line: "木の靴みたいに硬いパンになった。" },
};

const WHY: Record<string, string> = {
  "no-material": "材料が足りません。",
  "no-recipe": "そのレシピを持っていません。",
  "no-play": "そのコンロは空いています。",
  stove: "そのコンロはまだ使えません。",
  early: "合図の前に届きました。もう一度開き直します。",
  "not-done": "まだできあがっていません。",
  limit: "今日はこれ以上できません（1日の上限）。",
  coins: "コインが足りません。",
  owned: "そのレシピはもう持っています。",
  "not-yet": "クッキングの習熟度が上がると買えます。",
  full: "スタミナが満タンなので、いまは食べられません。",
  "no-item": "持ち物にありません。",
  locked: "クッキングはまだ開いていません。",
  "bad-request": "その操作は受け付けられませんでした。",
  down: "島に届きませんでした。電波の良いところで、もう一度押してください。",
};

const dishName = (id: string) => recipeBySlug(id)?.name ?? id;
const dishOf = (id: string) => ({ id, name: dishName(id), art: dishSrc(id) ?? null });
/**
 * 料理の絵。旅歩きの中身が足した皿（卵サンドなど）はまだ絵が無いので、同じ大きさの空きにする
 * （確かめ台では絵なしで出してよい。描く一覧は #1765 の残りの PR）。
 */
function DishPic({ id, size, lazy }: { id: string; size: number; lazy?: boolean }) {
  const src = dishSrc(id);
  return src
    ? <img src={src} alt="" width={size} height={size} loading={lazy ? "lazy" : undefined} />
    : <span className="ck4-noart" style={{ width: size, height: size }} aria-hidden="true" />;
}
const day = (at: number) =>
  new Date(at).toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Tokyo" });
const memoDay = (d: string) => d.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, "$1年$2月$3日");
const memoOf = (dish: string) => (FAIL_MEMORY[dish] ? `${memoDay(FAIL_MEMORY[dish].date)}の配信でも、${FAIL_MEMORY[dish].line}` : undefined);

type Props = {
  view: View4;
  api: Api4;
  /** 口が返した最新の形（確かめ台の上の数字も同じ答えで描き直す） */
  onView: (v: View4) => void;
};

export default function CookBench({ view, api, onView }: Props) {
  const c = (view as View4 & { cook?: Cook4 }).cook;
  const open = view.hobbies.some((h) => h.id === "cook" && h.open);
  if (!c) return null;
  return <CookCard c={c} open={open} stamina={view.stamina} coins={view.coins} names={view.travel?.names?.foods}
    api={api} onView={onView} />;
}

/** コンロ1台の、画面の側の時計（サーバーが返した調理の時計から、見えているあいだ進める） */
type Local = {
  /** 合わせた時の調理の時計（ms） */
  base: number;
  /** 合わせた時の performance.now() */
  t0: number;
  /** 出した合図の番号（出していなければ -1） */
  shown: number;
  /** 押した・逃したの返事を待っている（時計を止める） */
  pending: boolean;
  /** 合図が残っておらず、1品の長さに届いた */
  ready: boolean;
};

function CookCard({
  c,
  open,
  stamina,
  coins,
  names,
  api,
  onView,
}: {
  c: Cook4;
  open: boolean;
  stamina: View4["stamina"];
  coins: number;
  /** 都市でしか出ない素材の名前（口の `travel.names.foods`） */
  names?: Record<string, string>;
  api: Api4;
  onView: (v: View4) => void;
}) {
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string>(c.recipes.find((r) => r.can > 0)?.id ?? c.recipes[0]?.id ?? "");
  const [served, setServed] = useState<Record<number, StoveServed>>({});
  const [pops, setPops] = useState<Record<number, { g: Grade; n: number }>>({});
  const [, setTick] = useState(0);
  const redraw = () => setTick((x) => x + 1);

  const plays = useRef<Record<number, CookPlay4>>({});
  const local = useRef<Record<number, Local>>({});
  const rootRef = useRef<HTMLUListElement>(null);
  const popN = useRef(0);

  /* 口は1本ずつ順に叩く（合図を出したと届く前に、押したが届かないように） */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const call = useCallback(
    (body: Body4): Promise<Res4> => {
      const p = queue.current.then(() => api.act(body));
      queue.current = p.catch(() => null);
      return p.then((r) => {
        if (r.me) onView(r.me);
        return r;
      });
    },
    [api, onView],
  );

  const refuse = (why: string) => setNote({ text: WHY[why] ?? `断られました（${why}）`, bad: true });

  /** コンロ no の調理の時計（1品の長さで止める） */
  const clockOf = (no: number) => {
    const l = local.current[no];
    const p = plays.current[no];
    if (!l || !p) return 0;
    return Math.min(p.durMs, l.pending ? l.base : l.base + (performance.now() - l.t0));
  };

  /* サーバーが返した1品に、そのコンロの時計を合わせる（ほかのコンロの時計は触らない） */
  const adopt = (no: number, p: CookPlay4 | null) => {
    if (!p) {
      delete plays.current[no];
      delete local.current[no];
    } else {
      plays.current[no] = p;
      local.current[no] = { base: p.clock, t0: performance.now(), shown: -1, pending: false, ready: !p.next && p.done };
    }
    redraw();
  };

  /* 続きから（`cook.start {stove}`。本文の料理は読まれない。出ていた合図は逃した扱い） */
  const resume = useCallback(
    async (no: number) => {
      const r = await call({ type: "cook.start", stove: no });
      if (!r.ok) {
        if (r.why === "no-play") adopt(no, null);
        else refuse(r.why);
        return;
      }
      const p = (r.got as { cook?: { play: CookPlay4 } } | undefined)?.cook?.play;
      if (p) adopt(no, p);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [call],
  );

  /* 押した・逃した（t は押した調理の時計の時刻。null は押さずに猶予が過ぎた） */
  const step = useCallback(
    async (no: number, i: number, t: number | null) => {
      const l = local.current[no];
      if (!l || l.pending) return;
      l.base = clockOf(no);
      l.pending = true;
      redraw();
      const r = await call({ type: "cook.step", stove: no, i, t });
      if (!r.ok) {
        refuse(r.why);
        await resume(no);
        return;
      }
      const got = (r.got as { cook?: { step: { judge: Grade }; already: boolean; play: CookPlay4 } } | undefined)?.cook;
      if (!got) return;
      adopt(no, got.play);
      if (!got.already) {
        const n = ++popN.current;
        setPops((x) => ({ ...x, [no]: { g: got.step.judge, n } }));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [call, resume],
  );

  const show = useCallback(
    async (no: number, i: number) => {
      const r = await call({ type: "cook.show", stove: no, i });
      if (!r.ok) {
        refuse(r.why);
        await resume(no);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [call, resume],
  );

  /* 開いたとき: 作りかけのコンロを、いったん口の形で並べてから、続きから開き直す（時計をいまに合わせる） */
  useEffect(() => {
    for (const x of c.row) if (x.play) adopt(x.stove, x.play);
    for (const x of c.row) if (x.play) void resume(x.stove);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* 毎フレーム（React の外で絵を動かす。`docs/island-design.md` 3章）。見えなくなったら止め、戻ったら開き直す */
  useEffect(() => {
    let id = 0;
    let live = document.visibilityState !== "hidden";
    const frame = () => {
      for (const key of Object.keys(plays.current)) {
        const no = Number(key);
        const p = plays.current[no];
        const l = local.current[no];
        if (!p || !l) continue;
        const t = clockOf(no);
        const nx = p.next;
        if (!p.failed && nx && !l.pending) {
          if (l.shown !== nx.i && t >= nx.at) {
            l.shown = nx.i;
            redraw();
            void show(no, nx.i);
          } else if (l.shown === nx.i && t > nx.at + p.grace) {
            void step(no, nx.i, null);
          }
        }
        if (!p.failed && !nx && !l.ready && t >= p.durMs) {
          l.ready = true;
          redraw();
        }
        const g = nx && l.shown === nx.i && !l.pending ? 1 - (t - nx.at) / p.grace : -1;
        paintStove(rootRef.current, no, t / p.durMs, g);
      }
      id = requestAnimationFrame(frame);
    };
    const away = () => {
      if (!live) return;
      live = false;
      cancelAnimationFrame(id);
    };
    const back = () => {
      if (live || document.visibilityState === "hidden") return;
      live = true;
      for (const key of Object.keys(plays.current)) void resume(Number(key));
      id = requestAnimationFrame(frame);
    };
    const vis = () => (document.visibilityState === "hidden" ? away() : back());
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", away);
    window.addEventListener("pageshow", back);
    if (live) id = requestAnimationFrame(frame);
    return () => {
      away();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", away);
      window.removeEventListener("pageshow", back);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, step, resume]);

  /* 判定の字は少しで消す */
  useEffect(() => {
    if (!Object.keys(pops).length) return;
    const id = window.setTimeout(() => setPops({}), 700);
    return () => window.clearTimeout(id);
  }, [pops]);

  const start = async (no: number) => {
    if (!sel) return;
    setBusy(true);
    setNote(null);
    try {
      const r = await call({ type: "cook.start", stove: no, recipe: sel });
      if (!r.ok) {
        refuse(r.why);
        return;
      }
      const p = (r.got as { cook?: { play: CookPlay4 } } | undefined)?.cook?.play;
      if (!p) return;
      setServed((x) => {
        const out = { ...x };
        delete out[no];
        return out;
      });
      adopt(no, p);
    } finally {
      setBusy(false);
    }
  };

  const tap = (no: number) => {
    const p = plays.current[no];
    const l = local.current[no];
    if (!p?.next || !l || l.pending || l.shown !== p.next.i) return;
    void step(no, p.next.i, Math.max(p.next.at, Math.round(clockOf(no))));
  };

  /* できあがり・こげたを受け取る（`cook.end`。星はここでサーバーが引く） */
  const collect = async (no: number) => {
    setBusy(true);
    try {
      const r = await call({ type: "cook.end", stove: no });
      if (!r.ok) {
        refuse(r.why);
        await resume(no);
        return;
      }
      const got = (r.got as { cooked?: Cooked4 } | undefined)?.cooked ?? null;
      adopt(no, null);
      if (!got) return;
      setServed((x) => ({ ...x, [no]: { dish: dishOf(got.dish), star: got.failed ? null : got.star, memo: got.failed ? memoOf(got.dish) : undefined } }));
      setNote(
        got.failed
          ? { text: `${dishName(got.dish)}は失敗しました。材料は戻りません。`, bad: true }
          : { text: `${dishName(got.dish)}ができました（星${got.star}・クッキングの経験値 +${got.xp}${got.first ? "・初めて" : ""}）`, bad: false },
      );
    } finally {
      setBusy(false);
    }
  };

  const act = async (body: Body4, ok: (r: Res4) => string) => {
    setBusy(true);
    try {
      const r = await call(body);
      if (r.ok) setNote({ text: ok(r), bad: false });
      else refuse(r.why);
    } finally {
      setBusy(false);
    }
  };

  const cur = c.recipes.find((r) => r.id === sel) ?? null;
  const full = stamina.v >= stamina.max;
  const busyNos = Object.keys(plays.current).map(Number);
  const count = Math.max(c.stoves, ...busyNos);

  const faces: StoveFace[] = [];
  for (let no = 1; no <= count; no++) {
    const p = plays.current[no];
    const l = local.current[no];
    if (!p) {
      faces.push({ no, kind: "empty", last: served[no] ?? null });
      continue;
    }
    const marks = Array.from({ length: p.n }, (_, i) => p.steps.find((x) => x.i === i)?.judge ?? null);
    if (p.failed) faces.push({ no, kind: "burnt", dish: dishOf(p.recipe), marks, memo: memoOf(p.recipe) });
    else if (!p.next && (p.done || l?.ready)) faces.push({ no, kind: "ready", dish: dishOf(p.recipe), marks });
    else {
      const live = !!p.next && !!l && !l.pending && l.shown === p.next.i;
      faces.push({ no, kind: "cook", dish: dishOf(p.recipe), marks, live, pop: pops[no] ?? null });
    }
  }
  if (count < STOVES_MAX) faces.push({ no: count + 1, kind: "locked" });

  if (!open) {
    return (
      <section className="lv4-card ck4" aria-labelledby="ck4-h">
        <h2 id="ck4-h" className="lv4-h">クッキング</h2>
        <p className="lv4-sub">島民レベルが上がると開きます。</p>
      </section>
    );
  }

  return (
    <section className="lv4-card ck4" aria-labelledby="ck4-h">
      <V4Defs />
      <div className="ck4-top">
        <h2 id="ck4-h" className="lv4-h">クッキング</h2>
        <p className="ck4-lv">
          <span>習熟度 Lv{c.level}</span>
          <span>経験値 {c.xp}</span>
          <span className="ck4-cap">
            星の上限 <Stars n={c.cap} size={14} label={`星${c.cap}まで`} />
          </span>
          <span>コンロ {c.stoves}</span>
        </p>
      </div>
      {note ? <p className={`ck4-note${note.bad ? " is-bad" : ""}`} role="status">{note.text}</p> : null}

      <div className="ck4-cols">
        <div className="ck4-main">
          <p className="ck4-next">
            {cur ? <DishPic id={cur.id} size={32} /> : null}
            <span>
              <b>{cur ? dishName(cur.id) : "レシピがありません"}</b>
              {cur ? <span className="ck4-meta">合図 {cur.signals}・{cur.sec}秒</span> : null}
            </span>
          </p>
          <Stoves faces={faces} rootRef={rootRef} busy={busy} canStart={!!cur && cur.can > 0}
            onStart={(no) => void start(no)} onTap={tap} onCollect={(no) => void collect(no)} />
        </div>

        <div className="ck4-side">
          <h3 className="ck4-h">持っているレシピ</h3>
          <ul className="ck4-recipes" role="radiogroup" aria-label="作る料理">
            {c.recipes.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={sel === r.id}
                  className={`ck4-recipe${sel === r.id ? " is-on" : ""}`}
                  onClick={() => setSel(r.id)}
                >
                  <DishPic id={r.id} size={40} lazy />
                  <span className="ck4-rmain">
                    <b>{dishName(r.id)}</b>
                    <span className="ck4-uses">
                      {Object.entries(r.uses).map(([f, n]) => `${foodName(f, names)} ${n}`).join("・")}
                    </span>
                  </span>
                  <span className={`ck4-can${r.can > 0 ? "" : " is-zero"}`}>{r.can > 0 ? `${r.can}皿まで` : "材料なし"}</span>
                </button>
              </li>
            ))}
          </ul>
          <h3 className="ck4-h">レシピ屋</h3>
          {c.shelf.length ? (
            <ul className="ck4-list">
              {c.shelf.map((r) => (
                <li key={r.id}>
                  <DishPic id={r.id} size={32} lazy />
                  <span className="ck4-grow">{dishName(r.id)}</span>
                  <button type="button" className="lv4-btn" disabled={busy || coins < r.price}
                    onClick={() => void act({ type: "recipe.buy", recipe: r.id }, () => `${dishName(r.id)}のレシピを買いました（コイン −${r.price}）`)}>
                    {r.price} コインで買う
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lv4-sub">いま並んでいるレシピはありません。習熟度が上がると増えます。</p>
          )}

          <h3 className="ck4-h">料理</h3>
          {c.dishes.length ? (
            <ul className="ck4-list">
              {c.dishes.map((d) => (
                <li key={d.key}>
                  <DishPic id={d.dish} size={32} lazy />
                  <span className="ck4-grow">
                    <b>{dishName(d.dish)}</b> ×{d.n}
                    <Stars n={d.star} size={12} />
                  </span>
                  <span className="ck4-btns">
                    <button type="button" className="lv4-btn" disabled={busy || full}
                      onClick={() => void act({ type: "dish.eat", key: d.key }, () => `${dishName(d.dish)}を食べました（スタミナ +${Math.floor(d.gain)}）`)}>
                      食べる +{Math.floor(d.gain)}
                    </button>
                    <button type="button" className="lv4-btn"
                      disabled={busy || c.stall.coins + d.value > c.stall.cap}
                      onClick={() => void act({ type: "shop.sell", key: d.key, n: 1 }, () => `${dishName(d.dish)}を売りました（コイン +${d.value}）`)}>
                      売る {d.value}
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="lv4-sub">まだありません。</p>
          )}

          <h3 className="ck4-h">売店</h3>
          <p className="lv4-sub">今日の買い取り {c.stall.coins} / {c.stall.cap} コイン</p>
          {c.foods.length ? (
            <ul className="ck4-list">
              {c.foods.map((f) => (
                <li key={f.key}>
                  <span className="ck4-grow">
                    <b>{foodName(f.food, names)}</b> ×{f.n}
                  </span>
                  <button type="button" className="lv4-btn" disabled={busy || c.stall.coins + f.value > c.stall.cap}
                    onClick={() => void act({ type: "shop.sell", key: f.key, n: 1 }, () => `${foodName(f.food, names)}を売りました（コイン +${f.value}）`)}>
                    1つ売る {f.value}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}

          {c.fails.length ? (
            <>
              <h3 className="ck4-h">失敗の記録</h3>
              <ul className="ck4-list">
                {c.fails.map((f) => (
                  <li key={f.dish} className="ck4-fail">
                    <span className="ck4-grow">
                      <b>{dishName(f.dish)}</b>（{day(f.at)}）
                      {FAIL_MEMORY[f.dish] ? (
                        <span className="ck4-memo">
                          {memoDay(FAIL_MEMORY[f.dish].date)}の配信でも、{FAIL_MEMORY[f.dish].line}
                        </span>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </div>
      </div>
    </section>
  );
}
