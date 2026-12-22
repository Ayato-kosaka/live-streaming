"use client";

/**
 * **島のくらし Ver.4 の確かめ台（`/me/game-v4` の中身）。**（#1763）
 *
 * 物語（第1話〜第8話・ほったらかしパン。`StoryBench`）と、
 * 島民レベル・趣味の解放とロードマップ・導入クエスト・その日のデイリー・スタミナ・基本採集（段3。`GatherBench`）を、
 * 旅歩き（段4。`TravelBench`）を、島の地区の配置と休む場所（段14。`DistrictBench`）を、名所写真家（段7。`PhotoBench`）を、ショート編集所（段8。`StudioBench`）を、売店とアプリのバフ（段11。`ShopBench`）を、市場（段12。`MarketBench`）を、ペット（段9。`PetBench`）を、図鑑と着せ替え（段10。`BookBench`）を、島の発展とアラートに出る姿（段13。`CoopBench`）を、本物の口（`/island-api/game/v4/*`）から読んで並べる。切り替えの前は、運営とテスターだけが試しの書類（`gameTrial`）で
 * 動かせる。試しの書類のときだけ、行動を1つ数える・趣味の経験値を足す・始めからやり直す、の操作を出す（あとの段の
 * 遊びができるまでの代わり。本物の操作ができた行動（拾う・揺する・旅に出す・受け取る）は、試しの操作から外す）。
 *
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに進むかを見るための台。
 *
 * 手元の配り（127.0.0.1・localhost）で `?v4mock=1` を付けたときだけ、ログインを待たずに口を呼ぶ（撮影の台が
 * 口の答えを差し込むため。`components/game/local.ts` の `onLocal`）。本番の面では、付けてもログインが要る。
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/lib/auth";
import { onLocal } from "../local";
import { realApi4, type Body4, type Gathered4, type Hobby4, type Progress4, type Res4, type View4 } from "./api4";
import GatherBench, { clock, foodName } from "./GatherBench";
import TravelBench, { travelLine } from "./TravelBench";
import CookBench, { COOK_EVENTS } from "./CookBench";
import GourmetBench from "./GourmetBench";
import PhotoBench from "./PhotoBench";
import ShopBench, { shopLine } from "./ShopBench";
import StudioBench, { editNext, studioLine } from "./StudioBench";
import { boostLine, boostOf } from "./Boost";
import MarketBench, { marketLine } from "./MarketBench";
import { V4Defs } from "./ui";
import PetBench from "./PetBench";
import BookBench from "./BookBench";
import CoopBench from "./CoopBench";
import StoryBench from "./StoryBench";
import DistrictBench from "./DistrictBench";
import Guard from "./Guard";
import { Head4, Help4 } from "./Help4";
import { useOpened } from "./useOpened";
import type { SendStep4 } from "./open4";
import "./level4.css";

const HOBBY: Record<Hobby4, string> = {
  travel: "旅歩き",
  cook: "クッキング",
  gourmet: "美食家",
  photo: "名所写真家",
  pet: "ペット",
};

/** 行動の名前（試しの操作の札と、デイリーの依頼の名前） */
const EV: Record<string, string> = {
  pick: "拾う",
  shake: "揺する・掘る",
  dispatch: "旅に出す",
  receiveTrip: "旅を受け取る",
  trip2city: "2つ目の都市へ旅に出す",
  dispatch2: "もう一度旅に出す",
  cook: "料理を作る",
  cook2: "2つ目のレシピで作る",
  eat: "料理を食べる",
  sellShop: "売店で売る",
  buyRecipe: "レシピを買う",
  dine: "店で食べる",
  photo: "名所を撮る",
  enqueue: "編集所に素材を入れる",
  receiveEdit: "編集を受け取る",
  sellMedia: "素材を売る",
  adoptPet: "ペットを迎える",
  petCare: "ペットの世話をする",
};

/** デイリーの依頼の名前 */
function taskName(t: { type: string; target: string | null; need: number }): string {
  const what: Record<string, string> = {
    gather: t.target === "shake" ? "木を揺する・掘る" : "素材を拾う",
    trip: "旅を受け取る",
    cook: "料理を作る",
    dine: "店で食べる",
    photo: "名所を撮る",
    edit: "編集を受け取る",
    pet: "ペットの世話をする",
  };
  return `${what[t.type] ?? t.type}（${t.need}回）`;
}

export const WHY: Record<string, string> = {
  signin: "ログインすると開きます。",
  closed: "この台は、運営とテスターだけが使えます。",
  maintenance: "いまは切り替えの作業中です。少し待ってから開き直してください。",
  quota: "うまくいきませんでした。少し待ってから、もう一度押してください。",
  "bad-request": "その操作は受け付けられませんでした。",
  locked: "その趣味はまだ開いていません。",
  "not-now": "そのポイントは、まだ戻っていません。",
  stamina: "スタミナが足りません。",
  "stamina-guard": "その操作は受け付けられませんでした。",
  level: "旅歩きのレベルが上がると行けます。",
  full: "旅枠が空いていません。帰った旅を受け取ってから出してください。",
  "not-yet": "その旅は、まだ帰っていません。",
  "no-trip": "その旅枠に旅は出ていません。",
  down: "島に届きませんでした。電波の良いところで、もう一度押してください。",
  coins: "コインが足りません。",
  limit: "今日の分の上限に届きました。",
  active: "同じバフが効いています。使い切ってから使えます。",
  "no-item": "持っていません。",
  "queue-full": "予約の列がいっぱいです。仕上がった分だけ、また入れられます。",
  "no-done": "仕上がった編集はまだありません。",
  started: "編集が始まった素材は、列から戻せません。",
  "listing-limit": "売りに出せる数がいっぱいです。売れるか取り下げるか、受け取ってから出してください。",
  "sold-out": "その値段までで買えるものが、もう残っていません。",
  gone: "その出品は、もう片づいています。",
  jewels: "ジュエルが足りません。",
  "ad-off": "いまは広告を出していません。",
  "ad-limit": "今日の広告は、ここまでです。また明日見られます。",
  ticket: "広告を最後まで見られませんでした。もう一度押してください。",
  "not-done": "広告を最後まで見てから進みます。",
  "no-target": "早められるものがありません。",
};

/** 進んだものを1行に */
export function progressLine(p: Progress4 | undefined): string | null {
  if (!p) return null;
  const out: string[] = [];
  if (p.intro.length) out.push(`導入クエストを ${p.intro.length} つ達成`);
  if (p.daily.length) out.push(`デイリーを ${p.daily.length} 件達成`);
  if (p.xp) out.push(`島民経験値 +${p.xp}`);
  if (p.levels.length) out.push(`島民レベル ${p.levels[p.levels.length - 1]} に上がった`);
  if (p.coins) out.push(`コイン +${p.coins}`);
  for (const h of p.unlocked) out.push(`${HOBBY[h]}が開いた`);
  return out.length ? out.join("・") : null;
}

/** 本物の操作ができた行動（試しの操作には出さない） */
const REAL = new Set(["pick", "shake", "dispatch", "receiveTrip", "trip2city", "dispatch2", ...COOK_EVENTS, "dine", "photo", "sellMedia", "enqueue", "receiveEdit", "adoptPet", "petCare"]);

/** 試しの操作の並び（遊びの流れの順。名前の無いものは後ろ。本物の操作ができた行動は外す） */
function eventOrder(events: string[]): string[] {
  const left = events.filter((e) => !REAL.has(e));
  const known = Object.keys(EV).filter((e) => left.includes(e));
  return [...known, ...left.filter((e) => !EV[e])];
}

/** 採れたものを1行に */
export function gatheredLine(g: Gathered4 | undefined): string | null {
  if (!g) return null;
  const did = g.verb === "pick" ? "拾いました" : g.verb === "dig" ? "掘りました" : "揺すって採りました";
  return `${foodName(g.food)}を ${g.n} つ${did}${g.stamina ? `（スタミナ −${g.stamina}）` : ""}`;
}

/**
 * 次に何かが戻る時刻（採集のポイントか、スタミナの次の1つか、次に仕上がる編集。読み直す合図）。
 * 板の外（台そのもの）で読むので、欄が無くても投げない（無い欄は読み直しの合図にしないだけ）
 */
export function nextChange(v: View4): number | null {
  let edit: number | null = null;
  try {
    edit = editNext(v);
  } catch {
    edit = null;
  }
  const at = [v.stamina?.nextAt, v.gather?.waiting?.pick?.nextAt, v.gather?.waiting?.shake?.nextAt, edit]
    .filter((x): x is number => typeof x === "number");
  return at.length ? Math.min(...at) : null;
}

function nextLine(v: View4): string {
  const n = v.next;
  if (!n) return `すべての趣味が開いています。次の島民レベルで コイン ${v.resident.nextCoins}`;
  const what = n.what === "choice" ? "次の趣味を選べる" : `${HOBBY[n.what]}が開く`;
  return n.xpLeft > 0 ? `島民レベル ${n.level} で${what}（あと ${n.xpLeft}）` : `いま${what}`;
}

/** 島民レベル・コイン・スタミナの頭の板（`Guard` の中で読む） */
export function HeadCard({ view, jewels, opened }: { view: View4; jewels: number | null; opened: SendStep4 }) {
  /* 島民レベルを開いたとき、物語のいまの手順が「島民レベルを開く」なら1回送る（`open4.ts`） */
  useOpened("level", view.story, opened);
  const r = view.resident;
  const pct = r.need > 0 ? Math.min(100, Math.round((r.into / r.need) * 100)) : 100;
  return (
    <section className="lv4-card lv4-head" aria-label="島民レベル">
      <div className="lv4-lv">
        <span className="lv4-lv-k">島民レベル</span>
        <span className="lv4-lv-v">{r.level}</span>
      </div>
      <span className="lv4-head-q"><Help4 id="level" /></span>
      <div className="lv4-bar-wrap">
        <div className="lv4-bar" role="progressbar" aria-valuemin={0} aria-valuemax={r.need} aria-valuenow={r.into}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <p className="lv4-sub">
          次のレベルまで {Math.max(0, r.need - r.into)}（累計 {r.xp}）
        </p>
        <p className="lv4-next">{nextLine(view)}</p>
      </div>
      <dl className="lv4-stats">
        <div><dt>コイン</dt><dd>{view.coins}</dd></div>
        <div>
          <dt>スタミナ</dt>
          <dd>
            {view.stamina.v}/{view.stamina.max}
            {view.stamina.nextAt ? <span className="ga4-next">次の1つ {clock(view.stamina.nextAt)}</span> : null}
          </dd>
        </div>
        {jewels ? <div><dt>ジュエル</dt><dd>{jewels}</dd></div> : null}
      </dl>
    </section>
  );
}

/** 今日のデイリー・導入クエスト・趣味の板（`Guard` の中で読む） */
export function QuestCards({ view, busy, send, opened }: {
  view: View4;
  busy: boolean;
  send: (body: Body4) => Promise<Res4>;
  opened: SendStep4;
}) {
  /* 今日のデイリーを開いたとき、物語のいまの手順が「今日のデイリーを開く」なら1回送る（`open4.ts`） */
  useOpened("daily", view.story, opened);
  const step = view.intro.step;
  return (
    <div className="lv4-cols">
      <section className="lv4-card" aria-labelledby="lv4-daily">
        <Head4 id="lv4-daily" help="daily">今日のデイリー</Head4>
        <p className="lv4-sub">
          1件ごとに コイン {view.daily.reward.coins}・島民経験値 {view.daily.reward.xp}
        </p>
        <ul className="lv4-list">
          {view.daily.tasks.map((t) => (
            <li key={t.id} className={t.done ? "is-done" : ""}>
              <span className="lv4-check" aria-hidden="true">{t.done ? "✓" : ""}</span>
              <span className="lv4-grow">{taskName(t)}</span>
              <span className="lv4-n">{t.n}/{t.need}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="lv4-card" aria-labelledby="lv4-intro">
        <h2 id="lv4-intro" className="lv4-h">導入クエスト（{view.intro.done}/{view.intro.total}）</h2>
        {step ? (
          <div className={`lv4-step${step.reachable ? "" : " is-wait"}`}>
            <p className="lv4-step-t">{step.label}</p>
            <p className="lv4-sub">
              {step.reachable
                ? `${step.n}/${step.need}・達成で島民経験値 ${step.xp}`
                : "島民レベルが上がると進めます"}
            </p>
          </div>
        ) : (
          <p className="lv4-sub">すべて達成しました。</p>
        )}
      </section>

      <section className="lv4-card" aria-labelledby="lv4-hobby">
        <h2 id="lv4-hobby" className="lv4-h">趣味</h2>
        <ul className="lv4-list">
          {view.hobbies.map((h) => (
            <li key={h.id} className={h.open ? "" : "is-locked"}>
              <span className="lv4-grow">{HOBBY[h.id]}</span>
              <span className="lv4-n">{h.open ? `Lv${h.level}` : "まだ"}</span>
            </li>
          ))}
        </ul>
        {view.choice.length ? (
          <div className="lv4-choice">
            <p className="lv4-sub">次に始める趣味を1つ選んでください。</p>
            <div className="lv4-row">
              {view.choice.map((h) => (
                <button key={h} type="button" className="lv4-btn is-gold" disabled={busy}
                  onClick={() => void send({ type: "choose", hobby: h })}>
                  {HOBBY[h]}を選ぶ
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}

/** 試しの操作の板（試しの書類のときだけ。`Guard` の中で読む） */
function TrialCard({ events, busy, send, boostTrial, openHobbies, xpHobby, setXpHobby }: {
  events: string[];
  busy: boolean;
  send: (body: Body4) => Promise<Res4>;
  boostTrial: number;
  openHobbies: Hobby4[];
  xpHobby: Hobby4;
  setXpHobby: (h: Hobby4) => void;
}) {
  return (
    <section className="lv4-card lv4-ops" aria-labelledby="lv4-ops">
      <h2 id="lv4-ops" className="lv4-h">試しの操作</h2>
      <p className="lv4-sub">遊びができるまでの代わりに、行動を1つ数えます。</p>
      <div className="lv4-row">
        {eventOrder(events).map((ev) => (
          <button key={ev} type="button" className="lv4-btn" disabled={busy}
            onClick={() => void send({ type: "trial.event", ev })}>
            {EV[ev] ?? ev}
          </button>
        ))}
      </div>
      <div className="lv4-row lv4-xp">
        <label className="lv4-sub" htmlFor="lv4-xp-h">趣味の経験値</label>
        <select id="lv4-xp-h" className="lv4-sel" value={xpHobby}
          onChange={(e) => setXpHobby(e.target.value as Hobby4)}>
          {openHobbies.map((h) => <option key={h} value={h}>{HOBBY[h]}</option>)}
        </select>
        {[60, 300].map((n) => (
          <button key={n} type="button" className="lv4-btn" disabled={busy || !openHobbies.includes(xpHobby)}
            onClick={() => void send({ type: "trial.xp", hobby: xpHobby, n })}>
            +{n}
          </button>
        ))}
        {boostTrial ? (
          <button type="button" className="lv4-btn" disabled={busy}
            onClick={() => void send({ type: "trial.jewels" })}>
            ジュエルを {boostTrial} 個受け取る
          </button>
        ) : null}
        <button type="button" className="lv4-btn is-sub" disabled={busy}
          onClick={() => void send({ type: "trial.reset" })}>
          始めからやり直す
        </button>
      </div>
    </section>
  );
}

export default function LevelBench() {
  const auth = useAuth();
  const mock = useMemo(() => onLocal() && new URLSearchParams(window.location.search).has("v4mock"), []);
  const token = useCallback(async () => (mock ? "mock" : auth.token()), [mock, auth]);
  const api = useMemo(() => realApi4(token), [token]);
  const signedIn = mock || !!auth.user;

  const [view, setView] = useState<View4 | null>(null);
  const [why, setWhy] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [xpHobby, setXpHobby] = useState<Hobby4>("cook");

  const take = useCallback((r: Res4) => {
    if (r.me) setView(r.me);
    if (r.ok) {
      setWhy(null);
      const got = gatheredLine(r.got?.gathered as Gathered4 | undefined) ?? travelLine(r.got) ?? shopLine(r.got)
        ?? marketLine(r.got) ?? studioLine(r.got) ?? boostLine(r.got);
      const moved = progressLine(r.got?.progress);
      /* 物語の手順（売店のアプリの棚を開いたときの「開く」）は、進んだ手順が物語の欄に出るので、知らせの行を出さない */
      setNote([got, moved].filter(Boolean).join("・") || (r.got?.story ? null : "数えました（進みはありません）"));
    } else {
      setWhy(r.why);
      if (r.me) setNote(WHY[r.why] ?? `断られました（${r.why}）`);
    }
  }, []);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    api.me().then((r) => {
      if (!live) return;
      if (r.ok) {
        setView(r.me);
        setWhy(null);
      } else {
        setWhy(r.why);
      }
    });
    return () => {
      live = false;
    };
  }, [api, signedIn]);

  /* ポイントやスタミナが戻る時刻に、読み直す（開いたままでも押せるものが増える） */
  const due = view ? nextChange(view) : null;
  useEffect(() => {
    if (!due) return;
    const timer = setTimeout(() => {
      void api.me().then((r) => {
        if (r.ok) setView(r.me);
      });
    }, Math.min(30 * 60_000, Math.max(1000, due - Date.now() + 500)));
    return () => clearTimeout(timer);
  }, [api, due]);

  /* 物語の「開く」手順を送る口（知らせの行と押せない間を出さない。進んだ手順は物語の欄に出る） */
  const opened = useCallback<SendStep4>(async (body) => {
    const r = await api.act(body);
    if (r.me) setView(r.me);
    return r;
  }, [api]);

  const send = useCallback(async (body: Body4) => {
    setBusy(true);
    try {
      const r = await api.act(body);
      take(r);
      return r;
    } finally {
      setBusy(false);
    }
  }, [api, take]);

  if (!signedIn) {
    return (
      <div className="lv4">
        <p className="lv4-msg">{auth.user === undefined ? "読み込んでいます…" : WHY.signin}</p>
        {auth.user === null ? (
          <button type="button" className="lv4-btn is-gold" onClick={() => void auth.signIn()}>ログインする</button>
        ) : null}
      </div>
    );
  }
  if (!view) {
    return (
      <div className="lv4">
        <p className="lv4-msg">{why ? (WHY[why] ?? `開けませんでした（${why}）`) : "読み込んでいます…"}</p>
      </div>
    );
  }

  /* 板の外（台そのもの）で読む欄は、欄が無くても投げない形で読む。板の中は `Guard` が受け止める */
  const trial = view.place === "trial";
  const openHobbies = (view.hobbies ?? []).filter((h) => h.open).map((h) => h.id);
  const boost = boostOf(view);

  return (
    <div className="lv4">
      {/* 星の光は台の頭に1回だけ置く（クッキングが閉じていても、売店と市場の星が塗られるように） */}
      <V4Defs />
      {trial ? (
        <p className="lv4-band" role="status">試しの書類で動いています。本番の持ち物には書きません。</p>
      ) : null}

      <Guard name="島民レベル" reset={view}>
        <HeadCard view={view} jewels={boost?.jewels?.n ?? null} opened={opened} />
      </Guard>

      {note ? <p className={`lv4-note${why ? " is-why" : ""}`} role="status">{note}</p> : null}

      <Guard name="物語" reset={view}>
        <StoryBench v={view} busy={busy} setBusy={setBusy} api={api} setView={setView} />
      </Guard>
      <Guard name="島の地区" reset={view}>
        <DistrictBench v={view} busy={busy} setBusy={setBusy} api={api} setView={setView} />
      </Guard>
      <Guard name="基本採集" reset={view}>
        <GatherBench g={view.gather} stamina={view.stamina} busy={busy}
          onTake={(point) => void send({ type: "gather", point })} />
      </Guard>
      <Guard name="旅歩き" reset={view}>
        <TravelBench t={view.travel} boost={boost} busy={busy} onSend={send} />
      </Guard>
      <Guard name="クッキング" reset={view}>
        <CookBench view={view} api={api} onView={setView} />
      </Guard>
      <Guard name="美食家" reset={view}>
        <GourmetBench v={view} busy={busy} setBusy={setBusy} api={api} setView={setView} />
      </Guard>
      <Guard name="名所写真家" reset={view}>
        <PhotoBench v={view} busy={busy} setBusy={setBusy} api={api} setView={setView} />
      </Guard>
      <Guard name="ショート編集所" reset={view}>
        <StudioBench v={view} busy={busy} onSend={send} />
      </Guard>
      <Guard name="売店" reset={view}>
        <ShopBench v={view} busy={busy} onSend={send} />
      </Guard>
      <Guard name="市場" reset={view}>
        <MarketBench v={view} busy={busy} onSend={send} />
      </Guard>
      <Guard name="ペット" reset={view}>
        <PetBench v={view} busy={busy} setBusy={setBusy} api={api} setView={setView} />
      </Guard>
      <Guard name="図鑑と着せ替え" reset={view}>
        <BookBench v={view} busy={busy} setBusy={setBusy} api={api} setView={setView} />
      </Guard>
      <Guard name="島の発展" reset={view}>
        <CoopBench v={view} />
      </Guard>

      <Guard name="デイリーと導入クエスト" reset={view}>
        <QuestCards view={view} busy={busy} send={send} opened={opened} />
      </Guard>

      {trial && view.trial ? (
        <Guard name="試しの操作" reset={view}>
          <TrialCard events={view.trial.events} busy={busy} send={send} boostTrial={boost?.trial ?? 0} openHobbies={openHobbies}
            xpHobby={xpHobby} setXpHobby={setXpHobby} />
        </Guard>
      ) : null}
    </div>
  );
}
