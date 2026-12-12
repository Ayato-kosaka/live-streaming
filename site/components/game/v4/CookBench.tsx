"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、クッキングの欄。**（#1766。`/me/game-v4` だけが使う）
 *
 * 口が返す `cook`（`functions/src/game/v4/parts/cook.ts` の `cookView`）を読み、本物の操作を送る:
 * 料理を作る（`cook.start` → 合図ごとに `cook.show`・`cook.step` → `cook.end`）・レシピを買う（`recipe.buy`）・
 * 料理を食べる（`dish.eat`）・売店で売る（`shop.sell`）。
 *
 * **判定と星はサーバーが決める**（V-X08-1）。ここは遊んでいる時間の時計を回して、サーバーが出してよいと返した
 * 合図1つだけを描き、「合図を出した」と「押した時刻」を送るだけ。次の合図の時刻は、前の合図の判定が返って
 * から届く（表1-7）ので、判定を待つあいだは時計を止める。画面を離れたら時計を止め、戻ったら「続きから」で
 * サーバーに続きを開いてもらう（出ていた合図は逃した扱い。V-X08-4）。
 *
 * 見た目は試作の `Cook.tsx` の部品（`v4.css` のかまど・合図の輪・判定の字・合図の点）をそのまま使う。
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに作れるかを本物の口で見るための台。
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { recipeBySlug } from "@/content/recipes";
import { dishSrc } from "@/lib/held";
import type { Api4, Body4, Res4, View4 } from "./api4";
import { foodName } from "./GatherBench";
import { Stars, V4Defs, V4Icon } from "./ui";
import "./v4.css";
import "./cook4.css";

/** 本物の操作ができた行動（確かめ台の試しの操作から外す） */
export const COOK_EVENTS: readonly string[] = ["cook", "cook2", "eat", "buyRecipe", "sellShop"];

type Grade = "perfect" | "ok" | "miss";
type Win = { perfect: number; ok: number };

/** 口が返す1回（`parts/cook.ts` の `CookPlay4`。種・控え・先の合図の時刻は来ない） */
export type CookPlay4 = {
  id: string;
  startedAt: number;
  recipe: string;
  plates: number;
  n: number;
  durMs: number;
  lv: number;
  cap: number;
  steps: { i: number; judge: Grade }[];
  next: { i: number; at: number; lead: number; win: Win } | null;
  shown: boolean;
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
  recipes: { id: string; tier: number; uses: Record<string, number>; signals: number; sec: number; can: number; starter: boolean }[];
  shelf: { id: string; tier: number; price: number }[];
  dishes: { key: string; dish: string; star: number; n: number; value: number; gain: number }[];
  foods: { key: string; food: string; n: number; value: number }[];
  stall: { coins: number; cap: number };
  fails: { dish: string; at: number }[];
  play: CookPlay4 | null;
};

/** 終えた結果（`parts/cook.ts` の `Cooked4`） */
type Cooked4 = {
  dish: string;
  plates: number;
  failed: boolean;
  star: number | null;
  perfect: number;
  ok: number;
  miss: number;
  xp: number;
  first: boolean;
};

const GRADE_WORD: Record<Grade, string> = { perfect: "ちょうど！", ok: "まにあった", miss: "のがした" };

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
  stove: "開いているコンロより多くは作れません。",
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

type Phase = "idle" | "run" | "away" | "done";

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
  const [phase, setPhase] = useState<Phase>(c.play ? "away" : "idle");
  const [play, setPlay] = useState<CookPlay4 | null>(c.play);
  const [result, setResult] = useState<Cooked4 | null>(null);
  const [pop, setPop] = useState<{ g: Grade; n: number } | null>(null);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<string>(c.recipes.find((r) => r.can > 0)?.id ?? c.recipes[0]?.id ?? "");
  const [plates, setPlates] = useState(1);

  const playRef = useRef<CookPlay4 | null>(c.play);
  const shownRef = useRef(-1);
  const pendingRef = useRef(false);
  const popN = useRef(0);
  const ringRef = useRef<SVGCircleElement>(null);
  const sigRef = useRef<HTMLDivElement>(null);
  const clockRef = useRef<SVGCircleElement>(null);
  /* 遊んでいる時間の時計（画面が見えていて、判定を待っていないあいだだけ進む） */
  const clk = useRef({ from: 0, origin: 0, held: true });
  const now = () => {
    const k = clk.current;
    return k.held ? k.from : k.from + (performance.now() - k.origin);
  };
  const hold = () => {
    const k = clk.current;
    if (k.held) return;
    k.from = now();
    k.held = true;
  };
  const release = () => {
    const k = clk.current;
    if (!k.held) return;
    k.origin = performance.now();
    k.held = false;
  };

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

  const adopt = (p: CookPlay4) => {
    playRef.current = p;
    setPlay(p);
  };

  /* 終えられるようになったら、星を決めてもらう */
  const finish = useCallback(async () => {
    hold();
    const r = await call({ type: "cook.end" });
    if (!r.ok) {
      refuse(r.why);
      setPhase("away");
      return;
    }
    const got = (r.got as { cooked?: Cooked4 } | undefined)?.cooked ?? null;
    setResult(got);
    setPhase("done");
    playRef.current = null;
    if (got) {
      setNote(
        got.failed
          ? { text: `${dishName(got.dish)}は失敗しました。材料は戻りません。`, bad: true }
          : { text: `${dishName(got.dish)}が${got.plates}皿できました（星${got.star}・クッキングの経験値 +${got.xp}${got.first ? "・初めて" : ""}）`, bad: false },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call]);

  /* 合図を押した（t は遊んでいる時間の時刻。null は押さずに過ぎた） */
  const step = useCallback(
    async (i: number, t: number | null) => {
      pendingRef.current = true;
      hold();
      const r = await call({ type: "cook.step", i, t });
      pendingRef.current = false;
      if (!r.ok) {
        refuse(r.why);
        setPhase("away");
        return;
      }
      const got = (r.got as { cook?: { step: { judge: Grade }; already: boolean; play: CookPlay4 } } | undefined)?.cook;
      if (!got) return;
      adopt(got.play);
      if (!got.already) setPop({ g: got.step.judge, n: ++popN.current });
      if (got.play.done) void finish();
      else release();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [call, finish],
  );

  const draw = (p: CookPlay4, t: number) => {
    const nx = p.next;
    const ring = ringRef.current;
    const sig = sigRef.current;
    if (ring && sig) {
      if (!nx || shownRef.current !== nx.i) sig.style.opacity = "0";
      else {
        const before = (nx.at - t) / nx.lead;
        const rad = t <= nx.at ? 30 * (1 + 1.5 * before) : 30 * (1 - (0.35 * (t - nx.at)) / nx.win.ok);
        ring.setAttribute("r", Math.max(4, rad).toFixed(2));
        sig.style.opacity = t <= nx.at ? "1" : String(Math.max(0, 1 - (t - nx.at) / nx.win.ok));
      }
    }
    const ck = clockRef.current;
    if (ck) ck.style.strokeDashoffset = String((1 - Math.min(1, t / p.durMs)) * 100);
  };

  /* 毎フレーム（React の外で絵を動かす。`docs/island-design.md` 3章） */
  useEffect(() => {
    if (phase !== "run") return;
    let id = 0;
    const loop = () => {
      const p = playRef.current;
      if (p && !p.done && !pendingRef.current) {
        const t = now();
        const nx = p.next;
        if (nx && shownRef.current !== nx.i && t >= nx.at - nx.lead) {
          shownRef.current = nx.i;
          void call({ type: "cook.show", i: nx.i });
        } else if (nx && shownRef.current === nx.i && t > nx.at + nx.win.ok) {
          void step(nx.i, null);
        }
        draw(p, t);
      }
      id = requestAnimationFrame(loop);
    };
    /* 離れた: 時計を止め、戻ったら「続きから」でサーバーに続きを開いてもらう */
    const away = () => {
      hold();
      setPhase("away");
    };
    const vis = () => {
      if (document.visibilityState === "hidden") away();
    };
    release();
    id = requestAnimationFrame(loop);
    document.addEventListener("visibilitychange", vis);
    window.addEventListener("pagehide", away);
    return () => {
      cancelAnimationFrame(id);
      hold();
      document.removeEventListener("visibilitychange", vis);
      window.removeEventListener("pagehide", away);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, call, step]);

  /* 判定の字は少しで消す */
  useEffect(() => {
    if (!pop) return;
    const id = window.setTimeout(() => setPop(null), 650);
    return () => window.clearTimeout(id);
  }, [pop]);

  /* 始める・続きから（どちらも `cook.start`。続きのときは本文を読まず、出ていた合図は逃した扱いになる） */
  const begin = async (body: Body4) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await call(body);
      if (!r.ok) {
        refuse(r.why);
        return;
      }
      const p = (r.got as { cook?: { play: CookPlay4 } } | undefined)?.cook?.play;
      if (!p) return;
      adopt(p);
      setResult(null);
      shownRef.current = -1;
      clk.current = { from: p.clock, origin: 0, held: true };
      if (p.done) void finish();
      else setPhase("run");
    } finally {
      setBusy(false);
    }
  };

  const tap = (e: React.PointerEvent) => {
    e.preventDefault();
    const p = playRef.current;
    if (phase !== "run" || !p || !p.next || pendingRef.current) return;
    if (shownRef.current !== p.next.i) return;
    void step(p.next.i, Math.round(now()));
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
  const maxPlates = cur ? Math.max(1, Math.min(c.stoves, cur.can)) : 1;
  const plateN = Math.min(plates, maxPlates);
  const shown = play?.recipe ?? cur?.id ?? null;
  const judged = play?.steps ?? [];
  const full = stamina.v >= stamina.max;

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
        <div className={`gv4-game gv4-cook is-${phase === "run" ? "cook" : phase === "done" ? "done" : "ready"}`}>
          <header className="gv4-ghead">
            {shown ? <DishPic id={shown} size={44} /> : null}
            <div className="gv4-ghead-main">
              <b>{shown ? dishName(shown) : "レシピがありません"}</b>
              <span className="ck4-meta">
                {play ? `${play.plates}皿・合図 ${play.n}・${Math.round(play.durMs / 1000)}秒` : cur ? `合図 ${cur.signals}・${cur.sec}秒` : ""}
              </span>
            </div>
            {phase === "run" && play ? (
              <svg className="gv4-clock" viewBox="0 0 40 40" aria-hidden>
                <circle cx="20" cy="20" r="15.9" pathLength={100} className="gv4-clock-bg" />
                <circle ref={clockRef} cx="20" cy="20" r="15.9" pathLength={100} className="gv4-clock-fg" />
              </svg>
            ) : null}
          </header>

          <div className="gv4-cook-scene" onPointerDown={phase === "run" ? tap : undefined}>
            <img className="gv4-stove" src="/game/stove/stove-1-open.webp" alt="" draggable={false} />
            {phase === "run" ? (
              <div className="gv4-sig" ref={sigRef} aria-hidden>
                <svg viewBox="-80 -80 160 160">
                  <circle r="30" className="gv4-sig-target" />
                  <circle ref={ringRef} r="75" className="gv4-sig-ring" />
                </svg>
                <span className="gv4-sig-mark">
                  <V4Icon name="spatula" size={34} />
                </span>
              </div>
            ) : null}
            {pop ? (
              <span key={pop.n} className={`gv4-pop is-${pop.g}`} role="status">
                {GRADE_WORD[pop.g]}
              </span>
            ) : null}
            {phase === "away" && play ? (
              <div className="gv4-result">
                <b>作りかけの{dishName(play.recipe)}があります</b>
                <p className="gv4-memo">続きから再開します。出ていた合図は、のがした扱いになります。</p>
              </div>
            ) : null}
            {phase === "done" && result ? (
              <div className={`gv4-result${result.failed ? " is-fail" : ""}`}>
                <DishPic id={result.dish} size={120} />
                {result.failed ? (
                  <>
                    <b>こげてしまった…</b>
                    {FAIL_MEMORY[result.dish] ? (
                      <p className="gv4-memo">
                        {memoDay(FAIL_MEMORY[result.dish].date)}の配信でも、{FAIL_MEMORY[result.dish].line}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <>
                    <b>{dishName(result.dish)}ができた！</b>
                    <Stars n={result.star ?? 0} size={26} />
                    <p className="gv4-memo">
                      <span className="ck4-nw">{result.plates}皿</span>・<span className="ck4-nw">ちょうど {result.perfect}</span>・
                      <span className="ck4-nw">まにあった {result.ok}</span>・<span className="ck4-nw">のがした {result.miss}</span>
                    </p>
                  </>
                )}
              </div>
            ) : null}
          </div>

          {play && phase !== "idle" ? (
            <ol className="gv4-dots" aria-label="合図">
              {Array.from({ length: play.n }, (_, i) => {
                const m = judged.find((x) => x.i === i);
                return (
                  <li key={i} className={m ? `is-${m.judge}` : play.next?.i === i && phase === "run" ? "is-now" : undefined}>
                    <span className="gv4-sr">{m ? GRADE_WORD[m.judge] : "まだ"}</span>
                  </li>
                );
              })}
            </ol>
          ) : null}

          <div className="gv4-foot">
            {phase === "run" ? (
              <button type="button" className="gv4-big" onPointerDown={tap}>
                <V4Icon name="flame" size={30} />
                <span>火加減</span>
              </button>
            ) : phase === "away" ? (
              <button type="button" className="gv4-go is-gold" disabled={busy} onClick={() => void begin({ type: "cook.start" })}>
                続きから
              </button>
            ) : (
              <button
                type="button"
                className="gv4-go is-gold"
                disabled={busy || !cur || cur.can < 1}
                onClick={() => cur && void begin({ type: "cook.start", recipe: cur.id, plates: plateN })}
              >
                <V4Icon name="pot" /> {phase === "done" ? "もう一度つくる" : "火にかける"}
              </button>
            )}
          </div>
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
                  disabled={phase === "run" || phase === "away"}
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
          {c.stoves > 1 && cur ? (
            <div className="ck4-plates" role="group" aria-label="皿数">
              <span className="lv4-sub">皿数</span>
              {Array.from({ length: c.stoves }, (_, i) => i + 1).map((n) => (
                <button key={n} type="button" className={`lv4-btn${plateN === n ? " is-gold" : ""}`}
                  disabled={n > maxPlates || phase === "run" || phase === "away"} onClick={() => setPlates(n)}>
                  {n}皿
                </button>
              ))}
            </div>
          ) : null}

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
