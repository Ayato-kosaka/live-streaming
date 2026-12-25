"use client";

/**
 * **ショートの案の付箋（編集がぜんぶ終わる）。**（V-A06-4・V-A06-6・V-A06-7。決定の記録 0111・0137）
 *
 * ショート編集所の画面（`EditRoom4.tsx`）の中だけで使う4つ:
 *
 * | 部品 | いつ・どこに出るか |
 * | --- | --- |
 * | `FusenBand4` | いつも、施設のイラストのすぐ下。今日まだ貼っていない（誘いとボタン）・編集所が空（先に素材を入れる道）・前に取り置いた1回がある・今日は使った、の4つの顔 |
 * | `FusenPad4` | ボタンを押したとき。「書く」（見本と欄。島の付箋 `/stickies` と同じ口）と「みんなの案」（同じ宛先の付箋を新しい順）の2枚の札 |
 * | `FusenDone4` | 特典で編集がぜんぶ終わったあと、はじめて画面に戻ったときに1回。付箋が貼られ、素材が順に仕上がる |
 * | `useFusenSeen4` | 祝いを見たか・はじめの声かけを出したかの、端末の控え |
 *
 * - **ゲームを離れない。** `/board` へ出ると、3D の島を2回読み直すことになる（重い端末ほど戻れない）。書く欄も
 *   みんなの付箋もここに置き、送る・読む・断りの字は `sticky4.ts`（島の付箋と同じ口）、宛先の一覧は `lib/dests.ts`。
 *   貼った付箋は、島の付箋の板にもふつうに並ぶ
 * - **見本と欄は `lib/shortNote.ts`・`components/ui/ShortNote.tsx`**（掲示板と同じもの）。テーマの表の例文
 *   （`placeholder`）は使わない。1行の例文が、1行の付箋を呼んでいた（0137）
 * - **編集所が空のときは、貼る前に素材を入れる道を出す。** 空のまま貼っても特典は付かず、その日の1回も減らない
 *   （サーバーの `postEdit4`）。少ししか入っていないときは、いま何本仕上がるか・あと何本入れられるかを板の頭に出す
 * - 特典が付いたかは**サーバーの答えだけ**で決める（貼った答えの `perk`・編集所の欄の `tip`）。画面で数えない
 * - 宛先は `shorts` で始まる、閉じていないテーマ（サーバーの `tip4.ts` の `isShortTheme4` と同じ頭の字）。
 *   テーマの表が読めないあいだは `shorts-idea`。読めて1つも無ければ、誘いを出さない（貼れない所へ誘わない）
 * - 2枚目からも貼れる（特典は付かない。V-A06-4）。そのことは「今日のぶん」と言う
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Sticky } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useDests } from "@/lib/dests";
import { useLimits } from "@/lib/liveStats";
import { callName } from "@/lib/callName";
import { linkLabel, okLink } from "@/lib/noteUrl";
import { replyName } from "@/lib/replyName";
import { composeShort, nextField, shortFormOf, worthOf } from "@/lib/shortNote";
import NotePic from "@/components/live/NotePic";
import Longer from "@/components/ui/Longer";
import { ShortFields, ShortSamples } from "@/components/ui/ShortNote";
import WroteFold from "@/components/ui/WroteFold";
import { holdBack } from "../../../backStack";
import { GotCard4 } from "../../ui/gotcard4";
import { heart4, hearted4, readWall4, sendSticky4, type NoPerk4 } from "../../sticky4";
import { Tabs4, WorldPanel4 } from "../../ui/panel";
import type { Fusen4View } from "./fields4";
import { postDraft4, setDraft4, useDraft4, useDraftNow4 } from "./fusenDraft4";
import { GotList4, type Got4 } from "../../ui/item4";

/** 貼れるショートのテーマ */
export type FusenDest4 = { id: string; name: string };

const FALLBACK: FusenDest4 = { id: "shorts-idea", name: "こんなショート動画作って！" };

/**
 * 貼れるショートのテーマの並び（読めないあいだは、いつものテーマ1つ）。
 * @return 並び（読めて1つも無ければ空）
 */
export function useFusenDests4(): FusenDest4[] {
  const { added, read } = useDests();
  if (read !== "ok" || !added) return [FALLBACK];
  return added.filter((d) => shortFormOf(d.id) && !d.closed);
}

const SEEN = "ayato-v4-fusen";

/** 端末の控え（祝いを見た時刻・声をかけたか。読めない端末では、開くたびに1回） */
export function useFusenSeen4() {
  const [seen, setSeen] = useState<{ at: number; hint: boolean } | null>(null);
  useEffect(() => {
    try {
      const o = JSON.parse(window.localStorage.getItem(SEEN) ?? "{}") as { at?: number; hint?: boolean };
      setSeen({ at: Number(o.at) || 0, hint: o.hint === true });
    } catch {
      setSeen({ at: 0, hint: false });
    }
  }, []);
  const keep = (p: Partial<{ at: number; hint: boolean }>) => {
    const next = { ...(seen ?? { at: 0, hint: false }), ...p };
    setSeen(next);
    try {
      window.localStorage.setItem(SEEN, JSON.stringify(next));
    } catch {
      /* 控えられない端末では、次に開いたときにもう一度出る */
    }
  };
  return { seen, keep };
}

/** 付箋の絵（黄色い紙・めくれた角・フィルムの印）。使ったあとは、できあがりの印 */
export function FusenMark4({ size = 52, done = false }: { size?: number; done?: boolean }) {
  return (
    <svg className="fs4-mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M9 11h46v32L43 55H9z" fill="rgba(91,63,21,.18)" transform="translate(1 3)" />
      <path d="M9 9h46v32L43 53H9z" fill="#ffe169" />
      <path d="M55 41 43 53V43.5a2.5 2.5 0 0 1 2.5-2.5z" fill="#e8b93a" />
      <path d="M22 4h20v9H22z" fill="#8fd3e6" opacity=".9" transform="rotate(-4 32 8)" />
      {done ? (
        <path d="m19 31 9 9 17-19" fill="none" stroke="#3f8f3a" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <>
          <rect x="17" y="19" width="30" height="21" rx="3.5" fill="#5b3f15" />
          <path d="M20 22h3v3h-3zm0 6h3v3h-3zm0 6h3v3h-3zm21-12h3v3h-3zm0 6h3v3h-3zm0 6h3v3h-3z" fill="#ffe169" />
          <path d="m29 24.5 8 5-8 5z" fill="#fff" />
        </>
      )}
    </svg>
  );
}

/** 入口の4つの顔（今日の1回がまだ・編集所が空・前に取り置いた1回がある・今日は使った） */
export type FusenFace4 = "open" | "empty" | "held" | "used";
/** いまの顔 */
const fusenFace4 = (tip: Pick<Fusen4View, "held" | "today" | "perDay">, work: number): FusenFace4 =>
  tip.held ? "held" : tip.today >= tip.perDay ? "used" : work ? "open" : "empty";

/** 空の顔のうち、仕上がりが受け取りを待っているとき（ボタンは「できあがりを受け取る」。同じことを題でも言う） */
const DONE4 = { title: ["できあがりを受け取って、", "つぎの素材を入れてね"], note: ["そのあと付箋を貼ると、", "ぜんぶすぐ仕上がるよ。"] } as const;

/** 顔ごとの字と、書くボタンの字（空のときは、書くボタンの所に素材を入れる道が入る） */
const FACES4: Record<FusenFace4, { title: (work: number) => readonly string[]; note: readonly string[]; act: string }> = {
  open: { title: (work) => ["ショートの案を付箋に貼ると、", `いまの${work}本が`, "ぜんぶ仕上がる！"], note: [], act: "付箋を貼る" },
  empty: { title: () => ["先に、素材を入れてね"], note: ["そのあと付箋を貼ると、", "入れた素材が", "ぜんぶすぐ仕上がるよ。"], act: "" },
  held: { title: () => ["付箋の準備はばっちり！"], note: ["つぎに入れた素材は、", "ぜんぶすぐ仕上がるよ。", "まとめて入れてね。"], act: "もう1枚書く" },
  used: { title: () => ["今日の付箋は貼ったよ"], note: ["ぜんぶ仕上げるのは、", "また明日。"], act: "もう1枚書く" },
};

/** 句の切れ目でだけ折る字 */
const Cut = ({ parts }: { parts: readonly string[] }) =>
  parts.map((p) => (
    <i key={p} className="fs4-ph">
      {p}
    </i>
  ));

/**
 * いつも見える入口。
 * @param tip 特典の欄（口の `edit.tip`）
 * @param work 編集中と順番待ちの数（0 なら、先に素材を入れる）
 * @param onWrite 付箋を書く
 * @param onSee みんなの案を見る
 * @param fill 編集所が空のときに押すもの（素材を選ぶ・受け取る）
 * @param road 素材を1つも持っていないときの、手に入る所への道
 * @param done 仕上がりが受け取りを待っている（つぎの素材は、受け取ってから入れる）
 */
export function FusenBand4({ tip, work, onWrite, onSee, fill, road, done }: { tip: Fusen4View; work: number; onWrite: () => void; onSee: () => void; fill?: { word: string; run: () => void }; road?: ReactNode; done?: boolean }) {
  const face = fusenFace4(tip, work);
  const f = FACES4[face];
  const say = face === "empty" && done ? DONE4 : { title: f.title(work), note: f.note };
  const main = face === "empty" ? fill : { word: f.act, run: onWrite };
  const strong = face === "open" || face === "empty";
  return (
    <section className={face === "open" ? "fs4-band" : `fs4-band is-${face}`} data-fusen={face} aria-label="ショートの案の付箋">
      <FusenMark4 done={face === "held" || face === "used"} size={face === "used" ? 48 : 52} />
      <p className="fs4-t">
        {strong ? <small className="fs4-once">1日1回</small> : null}
        <b>
          <Cut parts={say.title} />
        </b>
        {say.note.length ? (
          <span>
            <Cut parts={say.note} />
          </span>
        ) : null}
      </p>
      {face === "empty" && road ? <div className="fs4-road">{road}</div> : null}
      <div className="fs4-row">
        <button type="button" className="fs4-more" data-fusen-see="" onClick={onSee}>
          みんなの案
        </button>
        {main ? (
          <button type="button" className={strong ? "u4-btn fs4-go" : "u4-btn is-sub fs4-go"} data-fusen-go="" onClick={main.run}>
            {main.word}
          </button>
        ) : null}
      </div>
    </section>
  );
}

/**
 * 貼れたが、特典は付かなかったときの1行（付くようにする道を言う。訳を返さない前の版の口なら、お礼だけ）。
 * @param why 付かなかった訳
 * @param held 前に取り置いた1回がある（つぎに入れた素材はもう1枚貼らなくても仕上がるので、お礼だけを言う）
 * @param done 仕上がりが受け取りを待っている（書いているあいだに編集が終わっていたときも）
 * @return 1行
 */
export const thanks4 = (why: NoPerk4 | undefined, held: boolean, done = false): string =>
  !held && why === "empty"
    ? done
      ? "付箋を貼ったよ。できあがりを受け取ってね。つぎの素材を入れてもう1枚貼ると、ぜんぶ仕上がるよ。"
      : "付箋を貼ったよ。素材を入れてからもう1枚貼ると、ぜんぶ仕上がるよ。"
    : !held && why === "thin"
      ? "付箋を貼ったよ。見せたいところも書いてもう1枚貼ると、ぜんぶ仕上がるよ。"
      : "付箋を貼ったよ。ありがとう！";

/** 板の2枚の札 */
export type FusenTab4 = "write" | "see";

/**
 * 付箋の板（書く・みんなの案）。
 * @param dests 貼れるテーマ（1つなら選ぶ札を出さない）
 * @param tab 開いたときの札
 * @param work 編集中と順番待ちの数
 * @param more あと何本入れられるか（いま持っている素材で）
 * @param perk 今日の特典がまだ残っているか（書く前の言い方だけに使う。付いたかはサーバーの答え）
 * @param fill 先に押すもの（素材を入れに行く・できあがりを受け取る。どちらも無ければ渡さない）
 * @param road 素材を1つも持っていないときの、手に入る所への道
 * @param onClose とじる
 * @param onPosted 貼れた（特典が付いたか・付かない訳）
 * @param onFailed 板を閉じたあとに、貼れなかったと分かった（板の中の1行が見えないので、外で言う）
 */
export function FusenPad4({
  dests,
  tab: tab0,
  work,
  more,
  perk,
  fill,
  road,
  onClose,
  onPosted,
  onFailed,
}: {
  dests: FusenDest4[];
  tab: FusenTab4;
  work: number;
  more: number;
  perk: boolean;
  fill?: { word: string; run: () => void };
  road?: ReactNode;
  onClose: () => void;
  onPosted: (perk: boolean, why?: NoPerk4) => void;
  onFailed: (say: string) => void;
}) {
  const [tab, setTab] = useState(tab0);
  const { to, sending } = useDraftNow4();
  const dest = dests.find((d) => d.id === to) ?? dests[0];
  const close = useRef(onClose);
  close.current = onClose;

  /* 端末の戻ると Esc は、この板だけを閉じる（編集所の画面は残す） */
  useEffect(() => holdBack(() => close.current(), "fusen"), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      close.current();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  if (!dest) return null;
  return (
    <WorldPanel4 title="ショートの付箋" id="fusen" onClose={onClose} tall>
      <Tabs4
        tabs={[
          { id: "write", label: "書く" },
          { id: "see", label: "みんなの案" },
        ]}
        value={tab}
        onChange={setTab}
        label="ショートの付箋"
      />
      {dests.length > 1 ? (
        <div className="fs4-dests" role="group" aria-label="どこへ">
          {dests.map((d) => (
            <button key={d.id} type="button" className="fs4-dest" aria-pressed={d.id === dest.id} disabled={sending} onClick={() => setDraft4({ to: d.id })}>
              {d.name}
            </button>
          ))}
        </div>
      ) : (
        <p className="fs4-name">{dest.name}</p>
      )}
      {tab === "write" ? (
        <FusenWrite4 key={dest.id} dest={dest} work={work} more={more} perk={perk} fill={fill} road={road} onPosted={onPosted} onFailed={onFailed} />
      ) : (
        <FusenWall4 key={dest.id} dest={dest} onWrite={() => setTab("write")} />
      )}
    </WorldPanel4>
  );
}

/** 「書く」の札（いま仕上がる本数 → 見本 → 欄 → 貼る） */
function FusenWrite4({ dest, work, more, perk, fill, road, onPosted, onFailed }: { dest: FusenDest4; work: number; more: number; perk: boolean; fill?: { word: string; run: () => void }; road?: ReactNode; onPosted: (perk: boolean, why?: NoPerk4) => void; onFailed: (say: string) => void }) {
  const { user, token } = useAuth();
  const limits = useLimits();
  const form = shortFormOf(dest.id)!;
  const { vals, link, sending, err } = useDraft4();
  const setErr = (say: string) => setDraft4({ err: say });
  /** 足りないまま「貼る」を押した（足すことを1行で言い、このまま貼る道も出す） */
  const [short, setShort] = useState(false);
  /** 書きはじめた（まだのあいだは、足元に「書きはじめる」を出して、見本の下の欄まで連れていく） */
  const [begun, setBegun] = useState(false);
  const box = useRef<HTMLFormElement>(null);

  /** その欄へ連れていく（題と、足すとよいことの1行まで見える所に） */
  const toField = (key: string) => {
    const f = box.current?.querySelector<HTMLTextAreaElement>(`[data-field="${key}"]`);
    f?.focus({ preventScroll: true });
    f?.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  const wins = perk && work > 0;
  const text = composeShort(form, vals);
  const need = wins ? nextField(form, vals) : null;
  /** 足りるだけ書けた（送るボタンを、見本やリンクの欄の下でなく、足元に出す） */
  const ready = worthOf(text);
  const post = async (asIs = false) => {
    const u = link.trim();
    if (text.length < 2) return setErr("もう少しだけ書いてほしいな");
    if (u && !okLink(u)) return setErr("リンクは http から始まるものだけ貼れるよ");
    if (need && !asIs) {
      setShort(true);
      return toField(need.key);
    }
    const got = await postDraft4(() => sendSticky4(token, { theme: dest.id, text, link: u || undefined }));
    if (!got) return;
    if (got.r.ok) onPosted(got.r.perk, got.r.why);
    else if (got.hidden) onFailed(got.r.say);
  };

  /* 断りは、押したボタンのすぐ上に出す（ボタンは足元に貼り付くので、並びの終わりに置くと画面の外になる）。ボタンが並びの中に
     在るあいだも見えるように、出たときに見える所まで送る */
  const wrong = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (err) wrong.current?.scrollIntoView({ block: "nearest" });
  }, [err]);
  const says = err ? (
    <p ref={wrong} className="fs4-err" role="alert">
      {err}
    </p>
  ) : null;

  return (
    <form
      ref={box}
      className="fs4-pad sn-two"
      onFocus={(e) => e.target.matches("textarea,input") && setBegun(true)}
      onSubmit={(e) => {
        e.preventDefault();
        void post();
      }}
    >
      {/* 素材が1本も入っていないことは、書きはじめる前にいつも言う（入れる素材も持っていない人には、手に入る所への道） */}
      {perk && !work && road ? (
        <div className="fs4-now is-empty is-road" data-fusen-now={work}>
          <p>
            <Cut parts={["素材を入れてから貼ると、", "ぜんぶ仕上がるよ"]} />
          </p>
          {road}
        </div>
      ) : perk ? (
        <p className={work ? "fs4-now" : "fs4-now is-empty"} data-fusen-now={work}>
          <span>
            {work ? (
              <>
                <i className="fs4-ph">いま貼ると、</i>
                <i className="fs4-ph">
                  <b>{work}本</b>仕上がる
                </i>
              </>
            ) : (
              <Cut parts={["素材を入れてから貼ると、", "ぜんぶ仕上がるよ"]} />
            )}
            {work && more ? <small>あと{more}本入れられる</small> : null}
          </span>
          {fill ? (
            <button type="button" className="u4-btn is-sub" onClick={fill.run}>
              {fill.word}
            </button>
          ) : null}
        </p>
      ) : null}
      <div className="sn-pair">
        <ShortSamples form={form} />
        <ShortFields
          form={form}
          vals={vals}
          link={link}
          max={limits.note}
          maxLink={limits.link}
          by={user?.name}
          busy={sending}
          tip={
            need && (short || text)
              ? { key: need.key, body: <Cut parts={vals[need.key].trim() ? ["もう少しくわしく書くと、", `${work}本がぜんぶ仕上がるよ`] : ["ここも書くと、", `${work}本がぜんぶ仕上がるよ`]} /> }
              : null
          }
          onVal={(k, t) => setDraft4({ vals: { ...vals, [k]: t }, err: null })}
          onLink={(t) => setDraft4({ link: t, err: null })}
        />
      </div>
      {begun || text ? (
        <div className={ready ? "fs4-send fs4-dock" : "fs4-send"} data-fusen-send={ready ? "dock" : ""}>
          {says}
          <button type="submit" className="u4-btn" disabled={sending}>
            {sending ? "送っています…" : wins ? `貼って、${work}本を仕上げる` : "貼る"}
          </button>
        </div>
      ) : (
        <div className="fs4-dock">
          <button type="button" className="u4-btn" data-fusen-start="" onClick={() => toField(form.fields[0].key)}>
            書きはじめる
          </button>
        </div>
      )}
      {short && need ? (
        <button type="button" className="fs4-more" disabled={sending} onClick={() => void post(true)}>
          このまま貼る
        </button>
      ) : null}
    </form>
  );
}

/** 「みんなの案」の札（同じ宛先の付箋を新しい順。ハートと畳みは掲示板と同じ） */
function FusenWall4({ dest, onWrite }: { dest: FusenDest4; onWrite: () => void }) {
  const { user, token } = useAuth();
  const [wall, setWall] = useState<{ notes: Sticky[]; mine: Set<string> } | null>(null);
  const [read, setRead] = useState<"wait" | "ok" | "bad">("wait");
  const [again, setAgain] = useState(0);
  const [on, setOn] = useState<Set<string>>(new Set());
  const get = useRef(token);
  get.current = token;
  useEffect(() => {
    let gone = false;
    setRead("wait");
    setOn(hearted4());
    void readWall4(() => get.current(), dest.id).then((r) => {
      if (gone) return;
      setWall(r);
      setRead(r ? "ok" : "bad");
    });
    return () => {
      gone = true;
    };
  }, [dest.id, again]);

  /* 押した瞬間に数を動かす（掲示板と同じ）。答えが来たら、口の数に合わせる */
  const count = (id: string, to: (n: number) => number) => setWall((w) => w && { ...w, notes: w.notes.map((n) => (n.id === id ? { ...n, hearts: Math.max(0, to(n.hearts)) } : n)) });
  const mark = (id: string, yes: boolean) =>
    setOn((s) => {
      const next = new Set(s);
      if (yes) next.add(id);
      else next.delete(id);
      return next;
    });
  const heart = async (id: string) => {
    const yes = !on.has(id);
    mark(id, yes);
    count(id, (n) => n + (yes ? 1 : -1));
    const r = await heart4(token, id, yes);
    if (!r) return;
    mark(id, r.on);
    count(id, () => r.hearts);
  };

  if (read === "wait")
    return (
      <ul className="fs4-wall is-wait" aria-label="読みこんでいます">
        <li />
        <li />
        <li />
      </ul>
    );
  if (read === "bad" || !wall)
    return (
      <div className="fs4-blank">
        <p>いま、みんなの案を読めなかったよ</p>
        <button type="button" className="u4-btn is-sub" onClick={() => setAgain(again + 1)}>
          もう一度読む
        </button>
      </div>
    );
  if (!wall.notes.length)
    return (
      <div className="fs4-blank">
        <p>まだ1枚も貼られていないよ</p>
        <button type="button" className="u4-btn" onClick={onWrite}>
          いちばんに書く
        </button>
      </div>
    );
  return (
    <>
      <Longer items={wall.notes} first={8} step={16} unit="枚" className="fs4-wall">
        {(n) => {
          const mine = wall.mine.has(n.id);
          return (
            <li key={n.id} className={mine ? "is-mine" : undefined} data-note="">
              <p className="fs4-who">
                {mine ? <b>自分の付箋</b> : <span>{n.byOwner ? "あやと" : n.by ? callName(n.by) : "名前なし"}</span>}
              </p>
              <WroteFold t={n.text} lines={7} />
              {n.pic ? <NotePic pic={n.pic} /> : null}
              {n.reply ? (
                <div className="fs4-reply">
                  <i>{replyName(n)}</i>
                  <WroteFold t={n.reply} lines={6} />
                </div>
              ) : null}
              <p className="fs4-foot">
                {n.link && okLink(n.link) ? (
                  <a href={n.link} target="_blank" rel="noopener noreferrer" title={n.link}>
                    {linkLabel(n.link)}
                  </a>
                ) : null}
                <button type="button" className={on.has(n.id) ? "nt-heart is-on" : "nt-heart"} aria-pressed={on.has(n.id)} aria-label={on.has(n.id) ? "ハートを外す" : "ハートを押す"} onClick={() => void heart(n.id)}>
                  <svg viewBox="0 0 24 22" aria-hidden="true">
                    <path d="M12 20.6C6.2 16.6 2 13 2 8.6 2 5.5 4.4 3 7.5 3c1.8 0 3.5.9 4.5 2.3C13 3.9 14.7 3 16.5 3 19.6 3 22 5.5 22 8.6c0 4.4-4.2 8-10 12z" fill="currentColor" />
                  </svg>
                  <b>{n.hearts}</b>
                </button>
              </p>
            </li>
          );
        }}
      </Longer>
      <div className="fs4-dock is-wall">
        <button type="button" className="u4-btn" onClick={onWrite}>
          {user ? "自分も書く" : "書く"}
        </button>
      </div>
    </>
  );
}

/**
 * 編集がぜんぶ終わった祝い（受け取りの板と同じ型）。付箋がぺたっと貼られ、素材が順に仕上がる。
 * @param n 終わった本数
 * @param items 仕上がった素材
 * @param coins 受け取れるコイン
 * @param busy 送っている
 * @param onTake まとめて受け取る
 * @param onClose あとで受け取る
 */
export function FusenDone4({ n, items, coins, busy, onTake, onClose }: { n: number; items: readonly Got4[]; coins: number; busy: boolean; onTake: () => void; onClose: () => void }) {
  return (
    <GotCard4 label="編集がぜんぶ終わった" className="fs4-done" got="fusen" onClose={onClose}>
      <FusenMark4 size={76} />
      <h3>編集がぜんぶ終わった！</h3>
      <GotList4 items={items} max={8} label={`${n}本`} done />
      <p className="fs4-done-n">
        <i className="fs4-ph">付箋をありがとう。</i>
        <i className="fs4-ph">
          <b>{n}本</b>が仕上がったよ
        </i>
      </p>
      <button type="button" className="u4-btn" disabled={busy} onClick={onTake} autoFocus>
        <img src="/game/ui/coin.webp" alt="" width={24} height={24} draggable={false} />
        まとめて受け取る（+{coins.toLocaleString("ja-JP")}）
      </button>
    </GotCard4>
  );
}
