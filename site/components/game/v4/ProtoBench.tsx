"use client";

/**
 * **Ver.4 のミニゲーム3つを触る台（試作の面 `/me/game-proto` の中身）。**
 *
 * 部品（`Cook`・`Photo`・`Quiz`）に入力（レシピ・撮る対象の候補・店と問題）と、習熟度・K の値・保存の口を渡す。
 * 操作盤で習熟度・難しさ・K の値をその場で替え、終わった1回ごとに記録（`log.ts`）へ書く。
 * 記録は「同じ値で何回やったか・平均の星・失敗・1回の秒数」に束ねて見せ、書き出して持ち帰れる。
 *
 * 入力のデータは島の中身から引く（料理の名前は `content/recipes.ts`、名所は `content/game.ts` の `PLOTS`）。
 * 名所の写真は、街のガイドに載せているあやと島カードの写真（人を合成していないもの）を使う。無い名所は名所の絵。
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { PLOTS } from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { dishSrc } from "@/lib/held";
import Cook from "./Cook";
import Photo from "./Photo";
import Quiz from "./Quiz";
import type { CookRecipe } from "./cook";
import {
  COOK_K,
  COOK_KNOBS,
  LV_MAX,
  LV_MIN,
  PHOTO_K,
  PHOTO_KNOBS,
  QUIZ_K,
  QUIZ_KNOBS,
  clampKnob,
  kKey,
  monotone,
  monotoneDown,
  starCap,
  type CookK,
  type Knob,
  type PhotoK,
  type QuizK,
} from "./k";
import { appendLog, clearLog, entryOf, readLog, summarize, type LogEntry } from "./log";
import type { Subject } from "./photo";
import { auditQuestion, stockOf } from "./quiz";
import { QUIZ_DISHES, QUIZ_STOCK } from "./quizStock";
import { hasOpenRun, type Game, type Store } from "./run";
import { Stars, V4Defs, browserStore } from "./ui";
import "./v4.css";

/* ---- 入力のデータ ---- */

/** レシピ（難しさ 1〜6 を1品ずつ）。料理の名前は島の料理の表から引く */
const COOK_PICK: readonly { slug: string; tier: number; stove: number; fail?: CookRecipe["fail"] }[] = [
  { slug: "hottarakashi-bread", tier: 1, stove: 1 },
  /* 2026-11-02 の配信のレーズンくるみパンは「木製の靴」のように硬かった（streams/2026/11/2026-11-02_2200_nRsDFgZmBqQ.md「ひとことで」）。V-C03-4 の例 */
  { slug: "raisin-walnut-bread", tier: 2, stove: 1, fail: { date: "2026-11-02", v: "nRsDFgZmBqQ", line: "木の靴みたいに硬いパンになった。" } },
  { slug: "assassins-pasta", tier: 3, stove: 4 },
  { slug: "tavce-gravce", tier: 4, stove: 3 },
  { slug: "chicken-sukiyaki", tier: 5, stove: 7 },
  { slug: "biryani", tier: 6, stove: 2 },
];

const RECIPES: readonly CookRecipe[] = COOK_PICK.map((p) => ({
  id: p.slug,
  name: recipeBySlug(p.slug)?.name ?? p.slug,
  tier: p.tier,
  art: dishSrc(p.slug) ?? `/game/dish-128/${p.slug}.webp`,
  stove: `/game/stove/stove-${p.stove}-open.webp`,
  fail: p.fail,
}));

/**
 * 撮る対象の候補。写真は街のガイド（`content/guidebook/albania-tirana.ts`・`north-macedonia-skopje.ts`）に
 * `kind: "card"` で載せている、あやと島カードの写真。凱旋門はカードの写真が無いので、名所の絵で明かす（V-C06-11）
 */
const PHOTO_PICK: readonly { id: string; place: string; card?: string }[] = [
  { id: "white-stairs", place: "ティラナ", card: "/travel/albania/tirana/stairs-480.webp" },
  { id: "river-galleon", place: "スコピエ", card: "/travel/north-macedonia/skopje/ship-480.webp" },
  { id: "statue-bridge", place: "スコピエ", card: "/travel/north-macedonia/skopje/bridge-480.webp" },
  { id: "hill-fortress", place: "スコピエ", card: "/travel/north-macedonia/skopje/fortress-480.webp" },
  { id: "canyon-boathouse", place: "マトカ渓谷", card: "/travel/north-macedonia/skopje/matka-480.webp" },
  { id: "city-arch", place: "スコピエ" },
];

const SUBJECTS: readonly Subject[] = PHOTO_PICK.flatMap((p) => {
  const plot = PLOTS.find((x) => x.id === p.id);
  if (!plot) return [];
  const art = `/game/lo/plot/${p.id}-built.webp`;
  return [{ id: p.id, name: plot.name, shape: art, photo: p.card ?? art, card: !!p.card, place: p.place, date: plot.seen.date, v: plot.seen.videoId }];
});

/* ---- 操作盤の値（ブラウザに残す） ---- */

type Bench = {
  game: Game;
  lv: Record<Game, number>;
  cook: CookK;
  photo: PhotoK;
  quiz: QuizK;
  recipe: string;
  dish: string;
};

const DEFAULT: Bench = { game: "cook", lv: { cook: 1, photo: 1, quiz: 1 }, cook: COOK_K, photo: PHOTO_K, quiz: QUIZ_K, recipe: RECIPES[0].id, dish: QUIZ_DISHES[0].id };
const BENCH_KEY = "gv4.bench";
/**
 * 控えの形。2 から、K の値は**既定から替えたものだけ**を控える。丸ごと控えると、既定を直しても
 * （2026-12-12 の K-34・K-40）前に操作盤を触った人の画面は古い値のまま動く。1 の控え（K を丸ごと持つ）は K を読まない
 */
const BENCH_V = 2;

/** 既定から替えた値だけ */
function diffOf<T extends object>(now: T, def: T): Partial<T> {
  const out: Partial<T> = {};
  for (const key of Object.keys(now) as (keyof T)[]) if (JSON.stringify(now[key]) !== JSON.stringify(def[key])) out[key] = now[key];
  return out;
}

function readBench(store: Store): Bench {
  try {
    const b = JSON.parse(store.get(BENCH_KEY) || "null");
    if (!b) return DEFAULT;
    const kv = b.v === BENCH_V;
    return {
      game: (["cook", "photo", "quiz"] as const).includes(b.game) ? b.game : DEFAULT.game,
      lv: { ...DEFAULT.lv, ...b.lv },
      cook: { ...COOK_K, ...(kv ? b.cook : {}) },
      photo: { ...PHOTO_K, ...(kv ? b.photo : {}) },
      quiz: { ...QUIZ_K, ...(kv ? b.quiz : {}) },
      recipe: RECIPES.some((r) => r.id === b.recipe) ? b.recipe : DEFAULT.recipe,
      dish: QUIZ_DISHES.some((d) => d.id === b.dish) ? b.dish : DEFAULT.dish,
    };
  } catch {
    return DEFAULT;
  }
}

const TABS: readonly { id: Game; label: string }[] = [
  { id: "cook", label: "クッキング" },
  { id: "photo", label: "名所写真家" },
  { id: "quiz", label: "美食家" },
];

const KNOBS: Record<Game, readonly Knob[]> = { cook: COOK_KNOBS, photo: PHOTO_KNOBS, quiz: QUIZ_KNOBS };

/** 選択欄の字。閉じた欄は枠の幅で省略記号に切れる（v4.css の `.gv4-pick select`）ので、同じ字を title にも出す */
const recipeLabel = (r: (typeof RECIPES)[number]) => `段${r.tier}・${r.name}`;
const dishLabel = (d: (typeof QUIZ_DISHES)[number] | undefined) => (d ? `${d.name}（${d.city}・在庫 ${stockOf(QUIZ_STOCK, d.id)}問）` : "");

function Slider({ knob, value, onChange, disabled }: { knob: Pick<Knob, "k" | "label" | "min" | "max" | "step" | "unit">; value: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <label className="gv4-knob">
      <span className="gv4-knob-head">
        <em>{knob.k}</em>
        <span>{knob.label}</span>
        <b>
          {value}
          {knob.unit && <small>{knob.unit}</small>}
        </b>
      </span>
      <input type="range" min={knob.min} max={knob.max} step={knob.step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

/** 星2〜5 の区切り（4つ）を並べて動かす */
function Steps({ k, label, values, min, max, step, down, onChange, disabled }: { k: string; label: string; values: readonly number[]; min: number; max: number; step: number; down?: boolean; onChange: (xs: number[]) => void; disabled?: boolean }) {
  return (
    <fieldset className="gv4-steps" disabled={disabled}>
      <legend>
        <em>{k}</em> {label}
      </legend>
      {values.map((v, i) => (
        <label key={i} className="gv4-step">
          <span>星{i + 2}</span>
          <input
            type="number"
            inputMode="decimal"
            min={min}
            max={max}
            step={step}
            value={v}
            onChange={(e) => {
              const xs = values.slice();
              xs[i] = Math.min(max, Math.max(min, Number(e.target.value) || 0));
              onChange(down ? monotoneDown(xs) : monotone(xs));
            }}
          />
        </label>
      ))}
    </fieldset>
  );
}

const fmtStar = (x: number) => x.toFixed(2);

/** 既定の値から替えたところだけを短く（記録の束を見分ける） */
const DEFAULT_K: Record<Game, object> = { cook: COOK_K, photo: PHOTO_K, quiz: QUIZ_K };
const STEP_NAME: Record<Game, string> = { cook: "K-30 星の区切り", photo: "K-40 星の区切り", quiz: "K-35 星の区切り" };
function kDiff(g: Game, k: object): string {
  const now = k as Record<string, unknown>;
  const def = DEFAULT_K[g] as Record<string, unknown>;
  const parts = Object.keys(now)
    .filter((key) => JSON.stringify(now[key]) !== JSON.stringify(def[key]))
    .map((key) => {
      const knob = KNOBS[g].find((x) => x.key === key);
      const v = Array.isArray(now[key]) ? (now[key] as unknown[]).join("/") : String(now[key]);
      if (knob) return `${knob.label} ${v}`;
      if (key === "signalsByTier") return `K-27 合図の数 ${v}`;
      if (key === "starAt" || key === "starR") return `${STEP_NAME[g]} ${v}`;
      return `${key} ${v}`;
    });
  return parts.length ? parts.join("・") : "既定";
}

export default function ProtoBench() {
  const [store, setStore] = useState<Store | null>(null);
  const [bench, setBench] = useState<Bench>(DEFAULT);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [open, setOpen] = useState<Record<Game, boolean>>({ cook: false, photo: false, quiz: false });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const s = browserStore();
    setStore(s);
    setBench(readBench(s));
    setLog(readLog(s));
  }, []);

  const save = useCallback(
    (b: Bench) => {
      setBench(b);
      store?.set(BENCH_KEY, JSON.stringify({ ...b, v: BENCH_V, cook: diffOf(b.cook, COOK_K), photo: diffOf(b.photo, PHOTO_K), quiz: diffOf(b.quiz, QUIZ_K) }));
    },
    [store],
  );

  /* 遊んでいる1回があるあいだ、その趣味の値は1回が持っている（操作盤で動かしても、次の1回から効く） */
  const refreshOpen = useCallback(() => {
    if (!store) return;
    setOpen({ cook: hasOpenRun(store, "cook"), photo: hasOpenRun(store, "photo"), quiz: hasOpenRun(store, "quiz") });
  }, [store]);

  useEffect(() => {
    refreshOpen();
    const id = window.setInterval(refreshOpen, 1000);
    return () => window.clearInterval(id);
  }, [refreshOpen]);

  const done = useCallback(
    (run: Parameters<typeof entryOf>[0]) => {
      if (!store) return;
      const e = entryOf(run);
      if (e) appendLog(store, e);
      setLog(readLog(store));
      refreshOpen();
    },
    [store, refreshOpen],
  );

  const g = bench.game;
  const lv = bench.lv[g];
  const rows = useMemo(() => summarize(log.filter((e) => e.game === g)), [log, g]);
  const nowKey = kKey(bench[g]);
  const recipe = RECIPES.find((r) => r.id === bench.recipe) ?? RECIPES[0];
  const tierIdx = recipe.tier - 1;

  const setK = (key: string, v: number) => save({ ...bench, [g]: { ...bench[g], [key]: v } });

  const exportLog = async () => {
    const text = JSON.stringify({ kind: "gv4-proto-log", at: new Date().toISOString(), entries: log }, null, 1);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      /* 写せない端末では、ファイルで落とす */
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    a.download = `gv4-proto-log-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="gv4-bench">
      <V4Defs />
      <nav className="gv4-tabs" aria-label="ミニゲーム">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={t.id === g ? "is-on" : undefined} aria-pressed={t.id === g} onClick={() => save({ ...bench, game: t.id })}>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="gv4-cols">
        <section className="gv4-stage" aria-label="遊ぶところ">
          {!store ? (
            <div className="gv4-game is-loading" aria-hidden />
          ) : g === "cook" ? (
            <Cook key="cook" store={store} recipe={recipe} lv={bench.lv.cook} k={bench.cook} onDone={done} />
          ) : g === "photo" ? (
            <Photo key="photo" store={store} subjects={SUBJECTS} lv={bench.lv.photo} k={bench.photo} onDone={done} />
          ) : (
            <Quiz key="quiz" store={store} dishes={QUIZ_DISHES} dish={bench.dish} stock={QUIZ_STOCK} lv={bench.lv.quiz} k={bench.quiz} onDone={done} />
          )}
        </section>

        <aside className="gv4-side">
          <section className="gv4-panel" aria-label="操作盤">
            <header className="gv4-panel-head">
              <h2>操作盤</h2>
              <button type="button" className="gv4-mini" onClick={() => save({ ...bench, [g]: g === "cook" ? COOK_K : g === "photo" ? PHOTO_K : QUIZ_K, lv: { ...bench.lv, [g]: 1 } })}>
                既定に戻す
              </button>
            </header>
            {open[g] && <p className="gv4-panel-note">遊んでいる1回は、始めたときの値のまま進みます。ここで替えた値は、次の1回から効きます。</p>}

            <Slider
              knob={{ k: "習熟度", label: `Lv（星${starCap(lv)}まで）`, min: LV_MIN, max: LV_MAX, step: 1 }}
              value={lv}
              onChange={(v) => save({ ...bench, lv: { ...bench.lv, [g]: v } })}
            />

            {g === "cook" && (
              <>
                <label className="gv4-pick">
                  <span>レシピ（難しさ）</span>
                  <select value={bench.recipe} title={recipeLabel(recipe)} onChange={(e) => save({ ...bench, recipe: e.target.value })}>
                    {RECIPES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {recipeLabel(r)}
                      </option>
                    ))}
                  </select>
                </label>
                <Slider
                  knob={{ k: "K-27", label: `段${recipe.tier}の合図の数`, min: 2, max: 6, step: 1, unit: "つ" }}
                  value={bench.cook.signalsByTier[tierIdx]}
                  onChange={(v) => {
                    const xs = bench.cook.signalsByTier.slice();
                    xs[tierIdx] = v;
                    save({ ...bench, cook: { ...bench.cook, signalsByTier: xs } });
                  }}
                />
                <p className="gv4-calc">
                  1回 {bench.cook.baseSec + bench.cook.secPerSignal * bench.cook.signalsByTier[tierIdx]} 秒・ちょうど ±{Math.round(bench.cook.perfectMs * (1 + bench.cook.widenPerLevel * (lv - 1)))}ms・間に合った ±
                  {Math.round(bench.cook.okMs * (1 + bench.cook.widenPerLevel * (lv - 1)))}ms（Lv{lv}）
                </p>
              </>
            )}
            {g === "quiz" && (
              <>
                <label className="gv4-pick">
                  <span>店と料理</span>
                  <select value={bench.dish} title={dishLabel(QUIZ_DISHES.find((d) => d.id === bench.dish))} onChange={(e) => save({ ...bench, dish: e.target.value })}>
                    {QUIZ_DISHES.map((d) => (
                      <option key={d.id} value={d.id}>
                        {dishLabel(d)}
                      </option>
                    ))}
                  </select>
                </label>
                {stockOf(QUIZ_STOCK, bench.dish) < bench.quiz.minStock && (
                  <p className="gv4-panel-note">
                    この料理の在庫は {stockOf(QUIZ_STOCK, bench.dish)} 問で、K-36 の下限 {bench.quiz.minStock} 問に届きません（本番では店に出しません。V-C05-8）。試作では遊べます。
                  </p>
                )}
                {QUIZ_STOCK.filter((q) => q.dish === bench.dish && auditQuestion(q, bench.quiz).length > 0).length > 0 && (
                  <p className="gv4-panel-note">いまの選択肢の数では、組めない問題があります（その問題は選択肢を減らして出します）。</p>
                )}
              </>
            )}

            {KNOBS[g].map((knob) => (
              <Slider key={knob.key} knob={knob} value={(bench[g] as unknown as Record<string, number>)[knob.key]} onChange={(v) => setK(knob.key, clampKnob(knob, v))} />
            ))}

            {g === "cook" && <Steps k="K-30" label="出来（0〜1）がこの値以上で" values={bench.cook.starAt} min={0} max={1} step={0.01} onChange={(xs) => save({ ...bench, cook: { ...bench.cook, starAt: xs } })} />}
            {g === "photo" && <Steps k="K-40" label="離れ（枠の半分を1）がこの値以下で" values={bench.photo.starR} min={0} max={1.2} step={0.01} down onChange={(xs) => save({ ...bench, photo: { ...bench.photo, starR: xs } })} />}
            {g === "quiz" && <Steps k="K-35" label="合計の点（満点6のとき）がこの値以上で" values={bench.quiz.starAt} min={0} max={6} step={1} onChange={(xs) => save({ ...bench, quiz: { ...bench.quiz, starAt: xs } })} />}
          </section>

          <section className="gv4-log" aria-label="記録">
            <header className="gv4-panel-head">
              <h2>記録</h2>
              <button type="button" className="gv4-mini" onClick={exportLog} disabled={!log.length}>
                {copied ? "写しました" : "書き出す"}
              </button>
              <button
                type="button"
                className="gv4-mini"
                disabled={!log.length}
                onClick={() => {
                  if (store && window.confirm("この端末の記録を全部消します。")) {
                    clearLog(store);
                    setLog([]);
                  }
                }}
              >
                消す
              </button>
            </header>
            {rows.length === 0 ? (
              <p className="gv4-panel-note">遊ぶと、ここに同じ値ごとの回数と平均の星が並びます。</p>
            ) : (
              <table className="gv4-table">
                <thead>
                  <tr>
                    <th>Lv</th>
                    <th>値</th>
                    <th>回数</th>
                    <th>平均の星</th>
                    <th>{g === "cook" ? "失敗" : g === "photo" ? "写真無し" : "—"}</th>
                    <th>1回</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className={kKey(r.k) === nowKey && r.lv === lv && (g !== "cook" || r.tier === recipe.tier) ? "is-now" : undefined}>
                      <td>
                        {r.lv}
                        {r.tier ? `・段${r.tier}` : ""}
                      </td>
                      <td className="gv4-vals">{kDiff(g, r.k)}</td>
                      <td>{r.n}</td>
                      <td>
                        <span className="gv4-avg">
                          {fmtStar(r.avgStar)}
                          <Stars n={Math.round(r.avgStar)} size={11} label={`平均 ${fmtStar(r.avgStar)}`} />
                        </span>
                      </td>
                      <td>{g === "quiz" ? "—" : `${r.fails}（${Math.round((r.fails / r.n) * 100)}%）`}</td>
                      <td>{r.avgSec.toFixed(1)}秒</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {rows.length > 0 && <p className="gv4-panel-note">色の付いた行が、いまの操作盤の値です。値を替えると、別の行に数えます。</p>}
          </section>
        </aside>
      </div>
    </div>
  );
}
