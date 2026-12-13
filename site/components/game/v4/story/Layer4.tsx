"use client";

/**
 * **Ver.4 の島の上の物語の層**（物語の仕様 `docs/island-game-v4-story.md` VS-2・VS-3・VS-4・VS-5・表7-1。#1810 の物語の PR 4）。
 * 島の画面（`Isle4.tsx`）が `slot4.ts` の `StoryLayer4` として1つだけ描き、`StoryHost4` を渡す。
 *
 * - **上の帯の1行と目的地の印**（VS-3）: 近景だけ。板・会話・思い出の場面が開いているあいだは帯を出さない。
 *   何を出すか・どこへ印を出すかは `aim.ts`（純粋な判断。自己テストが tsc に通して見る）
 * - **会話の板**（VS-2）: NPC に近づくと「（名前）と話す」を借り、押すと1行ずつ出す（3行まで）。最後の行で手順を送る。
 *   物語の先生（タカシおじさん・シェフおじ・案内鳥）は、自分の手順でなくても、終えた会話の最後の1行を出す
 * - **思い出の場面**（VS-4）: どこでも「思い出を見る」を借りる。読み終えても読み飛ばしても手順を送る
 * - **歩く手順**: 行き先に着いたら1回だけ送る。歩く手順の一言（台本の `lead`・`by`。表7-1 の市場・休む場所の一言）は
 *   1回だけ出す。層の板で手前の手順を進めた続き（着いて次の歩く手順になったときを含む）は板に、読み直した・島の行動で
 *   手前が済んだときは、まだ着いていなければ島の帯の知らせに出す（`aim.ts` の `leadToSay`）。着いたときには出さない
 * - **物語の中だけの操作**（VS-5）: 押す・3択・待つ・品をそろえる・レシピは板に `Steps.tsx` の部品を出す。
 *   画面を開く手順は、台本の一言（`lead`。表7-1 の教える一言）を1回出してから島の板を開くだけで、**層からは送らない**
 *   （板の部品が送る。`open4.ts`）。身に付ける手順も一言を出してから着せ替えを開き、着せ替えが替わったら送る
 *   （手順が来たときにもう付いていれば、その場で送る）
 * - 島の遊び場の動きをふさがない: 品をそろえる・待つ・画面を開く・身に付ける手順と、物語の先生の一言は、遊び場の前
 *   （`focus` がある所）では決めるボタンを借りない（`aim.ts` の `wantOf`）
 * - **物語の板を開いているあいだは、決めるボタンを隠す**（`hideAction`。表8-15）。板は板の中のボタンで送る・閉じる。
 *   開いた・中身が替わったら、板の金のボタン（送る・閉じる。無ければ板そのもの）にフォーカスを移すので、Enter・Space
 *   でも送れる。フォーカスが板の外に出ていても、Enter・Space は板の金のボタンを押す。Esc は板を閉じる（思い出の場面は
 *   読み飛ばし＝送る）
 * - 決めるボタン（`claim`）・印（`route`）・歩かせない（`hold`）・決めるボタンを隠す（`hideAction`）は、effect の中だけで
 *   呼ぶ（描くたびに呼ばない）
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Res4, View4 } from "../api4";
import type { StoryHost4 } from "../slot4";
import { V4Defs } from "../ui";
import MemoryCard from "./MemoryCard";
import { OpenStep, Quiz3, TapStep, WaitStep } from "./Steps";
import { Say } from "./Talk";
import { ISLE_WORDS, NPCS, STEPS, talkAct, type Line, type Who } from "./script";
import {
  aimKey,
  aimOf,
  arrivedGo,
  bandOf,
  bandStep,
  chainable,
  doneLine,
  goLeadOf,
  kindOf,
  layerSends,
  leadSay,
  leadToSay,
  openBoardOf,
  stepKey,
  wantLabel,
  wantOf,
  wearFilled,
  whyLine,
  type Here,
  type StepNow,
  type SteppedNow,
  type StoryNow,
  type Want,
  type WearNow,
} from "./aim";
import "./story4.css";
import Tips4 from "./Tips4";

/** 開いている板 */
type Panel =
  /** 自分の手順の会話（`i` は出している行） */
  | { kind: "talk"; st: StepNow; who: Who; lines: readonly Line[]; i: number }
  /** 物語の先生の、終えた会話の最後の1行 */
  | { kind: "recall"; line: Line }
  /** 歩く手順の一言 */
  | { kind: "lines"; lines: readonly Line[] }
  /** 思い出の場面 */
  | { kind: "memory"; st: StepNow }
  /** 押す・3択・待つ・品をそろえる・レシピ */
  | { kind: "step"; st: StepNow }
  /** 画面を開く手順の一言（押すと板を開く） */
  | { kind: "open"; st: StepNow }
  /** 身に付ける手順の一言（押すと着せ替えを開く） */
  | { kind: "wear"; st: StepNow };

/** 決めるボタンに貸すもの */
type Act = { key: string; label: string; run: () => void };

/** 着せ替えの欄（口の `book.wear`） */
type WithWear = { book?: { wear?: WearNow } };

export default function Layer4(host: StoryHost4) {
  const hostRef = useRef(host);
  hostRef.current = host;
  const { view, pos, mode, focus, board } = host;
  const story: StoryNow | null = view?.story ?? null;

  const [panel, setPanel] = useState<Panel | null>(null);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const sending = useRef(false);
  /** 出した歩く手順の一言・画面を開く手順の一言（同じ一言を2回出さない） */
  const seen = useRef(new Set<string>());
  /** 身に付ける手順の断りの一言を出した手順（1回だけ） */
  const lackSaid = useRef(new Set<string>());

  const near = mode === "near";
  /** 板は、近景で、島の板が閉じていて、物語の欄が読めているときだけ出す */
  const shown = story && near && board === null ? panel : null;
  const here: Here = {
    near: (at) => host.near(at),
    focus,
    pos: pos ? [pos.x, pos.y] : null,
    district: pos?.district ?? null,
    points: view?.gather?.points ?? [],
  };

  /* ------------------------------------------------------------ 送る */

  const say = (text: string) => hostRef.current.say(text);

  const open = (p: Panel | null) => {
    setWrong(false);
    setPanel(p);
  };

  /** 物語の手順を1つ送る（送っている最中は二重に送らない。画面を開く手順と導入クエストは送らない） */
  const sendStep = async (st: StepNow, pick?: string): Promise<Res4 | null> => {
    if (!layerSends(st.step) || sending.current) return null;
    sending.current = true;
    setBusy(true);
    try {
      return await hostRef.current.send({ type: "story.step", step: st.step, ...(pick === undefined ? {} : { pick }) });
    } catch {
      return null;
    } finally {
      sending.current = false;
      setBusy(false);
    }
  };

  /** 断られた。島の画面の一言を、物語の言い方で置き換える */
  const refused = (r: Res4 & { ok: false }, st: StepNow) => {
    if (r.why === "wrong") setWrong(true);
    say(whyLine(r.why, st, r.me?.story ?? story, Date.now()));
  };

  /** 歩く手順の一言を、まだ出していなければ返す */
  const unseenLead = (st: StepNow | null): Line | null => {
    if (!st || kindOf(st.step) !== "go") return null;
    const line = goLeadOf(st);
    const k = stepKey(st);
    if (!line || seen.current.has(k)) return null;
    seen.current.add(k);
    return line;
  };

  /**
   * 進めたあと: レシピが開いた・章を読み終えたら一言。次の手順が歩く手順なら、その一言を板に出す（着いて送った歩く手順
   * そのものの一言は出さない。着いたあとに「まずは宿へ行こう」と出ていた）。続けて出せる手順は板にそのまま出す
   * （層の板から進めたときだけ）
   */
  const after = (st: StepNow, r: Res4 & { ok: true }, fromBoard: boolean) => {
    const line = doneLine(r.got?.story as SteppedNow | undefined);
    if (line) say(line);
    const next = r.me.story?.open.find((x) => x.chapter === st.chapter) ?? null;
    const lead = unseenLead(next);
    if (lead) return open({ kind: "lines", lines: [lead] });
    /* 着いて送ったときは、板を開いていない（その間に開いた板を閉じない） */
    if (!fromBoard) return;
    if (next && chainable(next, hereNow(), r.me.story?.done ?? [])) {
      return open(kindOf(next.step) === "memory" ? { kind: "memory", st: next } : { kind: "step", st: next });
    }
    open(null);
  };

  /** 送ったときのいまのようす（`near` は送り終えた時点の足元で見る） */
  const hereNow = (): Here => {
    const h = hostRef.current;
    return {
      near: (at) => h.near(at),
      focus: h.focus,
      pos: h.pos ? [h.pos.x, h.pos.y] : null,
      district: h.pos?.district ?? null,
      points: h.view?.gather?.points ?? [],
    };
  };

  /** 板の中で手順を送る（会話の最後の行・思い出の場面・物語の操作） */
  const step = async (st: StepNow, pick?: string) => {
    const r = await sendStep(st, pick);
    if (!r) return;
    if (!r.ok) return refused(r, st);
    after(st, r, true);
  };

  /** 画面を開く（層からは送らない。板の部品が開いたときに送る） */
  const openBoard = (st: StepNow) => {
    const b = openBoardOf(st.step);
    seen.current.add(stepKey(st));
    open(null);
    if (b) hostRef.current.open(b);
  };

  /** 着せ替えを開く（付けたら、下の見張りが送る） */
  const openWear = (st: StepNow) => {
    seen.current.add(stepKey(st));
    open(null);
    hostRef.current.open("wear");
  };

  /** 借りたボタンを押した */
  const begin = (w: Want) => {
    if (w.kind === "talk") {
      const s = STEPS[w.st.step];
      if (s.kind === "talk") open({ kind: "talk", st: w.st, who: w.who, lines: s.lines, i: 0 });
      return;
    }
    if (w.kind === "recall") return open({ kind: "recall", line: w.line });
    const s = STEPS[w.st.step];
    if (s.kind === "memory") return open({ kind: "memory", st: w.st });
    if (s.kind === "open") return s.lead && !seen.current.has(stepKey(w.st)) ? open({ kind: "open", st: w.st }) : openBoard(w.st);
    if (s.kind === "wear") return s.lead && !seen.current.has(stepKey(w.st)) ? open({ kind: "wear", st: w.st }) : openWear(w.st);
    open({ kind: "step", st: w.st });
  };

  /** 会話の板の「つぎへ」「とじる」 */
  const talkNext = (p: Extract<Panel, { kind: "talk" }>) => {
    if (p.i < p.lines.length - 1) return open({ ...p, i: p.i + 1 });
    void step(p.st);
  };

  /* ------------------------------------------------------------ 決めるボタン（effect の中だけで借りる・返す）

     借りるのは板を開く前（「（名前）と話す」など）だけ。板を開いているあいだは借りず、決めるボタンごと隠す（下）。
     板の「つぎへ」「とじる」は板の中のボタンが受ける（決めるボタンと板のボタンを重ねて出さない。表8-15） */

  const want = !shown && story && near && board === null ? wantOf(story, here) : null;
  let act: Act | null = null;
  if (want) {
    const w = want;
    const key = w.kind === "recall" ? `recall:${w.who}` : `${w.kind}:${stepKey(w.st)}`;
    act = { key, label: wantLabel(w), run: () => begin(w) };
  }
  const runRef = useRef<() => void>(() => {});
  runRef.current = act?.run ?? (() => {});
  const actKey = act ? `${act.key}|${act.label}` : "";
  const actLabel = act?.label ?? "";
  useEffect(() => {
    if (!actKey) return;
    hostRef.current.claim({ label: actLabel, run: () => runRef.current() });
    return () => hostRef.current.claim(null);
  }, [actKey, actLabel]);

  /* ------------------------------------------------------------ 歩かせない・決めるボタンを隠す（板を開いているあいだ）

     開いたときに1回ずつ呼び、閉じた・層が外れた（受け止めが投げた層を外したときも）片付けで戻す */

  const holding = shown !== null;
  useEffect(() => {
    if (!holding) return;
    hostRef.current.hold(true);
    hostRef.current.hideAction(true);
    return () => {
      hostRef.current.hold(false);
      hostRef.current.hideAction(false);
    };
  }, [holding]);

  /* ------------------------------------------------------------ 板の中のボタンにフォーカス（キーボードでも送る）

     板を開いた・中身が替わった・送り終えたときに、フォーカスが板の中に無ければ、板の金のボタン（送る・閉じる）へ移す。
     金のボタンが無い・押せない（3択・待っている途中）ときは板そのものへ移す（3択の1つ目を Enter で選ばせない） */

  const boxRef = useRef<HTMLDivElement | null>(null);
  const panelKey = shown ? `${shown.kind}:${"st" in shown ? stepKey(shown.st) : ""}` : "";
  useEffect(() => {
    const box = boxRef.current;
    if (!panelKey || busy || !box) return;
    const at = document.activeElement;
    if (at && at !== box && box.contains(at)) return;
    (primaryOf(box) ?? box).focus({ preventScroll: true });
  }, [panelKey, busy]);

  /* ------------------------------------------------------------ 目的地の印（帯の手順の行き先。替わったときだけ出し直す） */

  const aim = story ? aimOf(bandStep(story), here, story.done) : null;
  /* 描き手が動き出す（`pos` が来る）までは頼まない。描き手より先に頼んだ印は島の画面に捨てられ、行き先が替わるまで
     出し直さないので、開いた直後の手順に印も矢印も出なかった。物語の板を開いているあいだも出さない（VS-3-1） */
  const routeKey = pos && !shown ? aimKey(aim) : "";
  const aimRef = useRef(aim);
  aimRef.current = aim;
  const routed = useRef(false);
  useEffect(() => {
    const a = aimRef.current;
    if (!routeKey || !a) {
      if (routed.current) hostRef.current.route(null);
      routed.current = false;
      return;
    }
    hostRef.current.route(a.route);
    routed.current = true;
  }, [routeKey]);
  useEffect(
    () => () => {
      if (routed.current) hostRef.current.route(null);
    },
    [],
  );

  /* ------------------------------------------------------------ 歩く手順（着いたら1回送る） */

  const arrived = story && near && board === null && !shown && pos ? arrivedGo(story, here) : null;
  const arrivedKey = arrived ? stepKey(arrived) : "";
  const arrivedRef = useRef(arrived);
  arrivedRef.current = arrived;
  /** 送った歩く手順（同じ所にいるあいだは送り直さない。離れたら忘れる） */
  const wentTo = useRef("");
  useEffect(() => {
    const st = arrivedRef.current;
    if (!arrivedKey || !st) {
      wentTo.current = "";
      return;
    }
    if (busy || wentTo.current === arrivedKey) return;
    wentTo.current = arrivedKey;
    void (async () => {
      const r = await sendStep(st);
      if (!r) {
        wentTo.current = "";
        return;
      }
      if (!r.ok) return refused(r, st);
      after(st, r, false);
    })();
    // 送る関数は描くたびに作り直すので、鍵（着いた手順・送っている最中か）だけで見る
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrivedKey, busy]);

  /* ------------------------------------------------------------ 歩く手順の一言（層の板から進めた続きでないとき）

     読み直した・島の行動で手前の手順が済んで、歩く手順が今の手順になったときは、まだ着いていなければ、その一言を
     島の帯の知らせで1回だけ出す（板は開かない。VS-2）。層の板から進めたときは `after` が先に板へ出して覚えるので、
     ここでは出さない。近景で、板・会話・思い出を開いていないときだけ */

  const leadSt = story && near && board === null && !shown && pos ? leadToSay(story, here) : null;
  const leadKey = leadSt ? stepKey(leadSt) : "";
  const leadRef = useRef(leadSt);
  leadRef.current = leadSt;
  useEffect(() => {
    const st = leadRef.current;
    if (!leadKey || !st) return;
    const line = unseenLead(st);
    if (line) say(leadSay(line));
    // 一言を引く関数は描くたびに作り直すので、鍵（今の歩く手順）だけで見る
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadKey]);

  /* ------------------------------------------------------------ 身に付ける手順（着せ替えが替わったら送る） */

  const wearSt = story?.open.find((x) => kindOf(x.step) === "wear") ?? null;
  const wearKey = wearSt ? stepKey(wearSt) : "";
  const worn = (view as (View4 & WithWear) | null)?.book?.wear;
  const wearSig = `${worn?.item ?? ""}|${worn?.pet ?? ""}`;
  const filled = wearSt ? wearFilled(wearSt.step, worn) : false;
  const wearRef = useRef(wearSt);
  wearRef.current = wearSt;
  const wearPrev = useRef<{ key: string; sig: string } | null>(null);
  const wearDue = useRef(false);
  useEffect(() => {
    const st = wearRef.current;
    const p = wearPrev.current;
    if (!wearKey || !st) {
      wearPrev.current = null;
      wearDue.current = false;
      return;
    }
    /* 手順が来たとき（もう付いていれば、その場で）と、付け替えたときに送る */
    if (!p || p.key !== wearKey || p.sig !== wearSig) wearDue.current = true;
    wearPrev.current = { key: wearKey, sig: wearSig };
    if (!wearDue.current || !filled || busy) return;
    wearDue.current = false;
    void (async () => {
      const r = await sendStep(st);
      if (!r || r.ok) return;
      if (r.why !== "not-worn") return refused(r, st);
      if (lackSaid.current.has(wearKey)) return;
      lackSaid.current.add(wearKey);
      say(whyLine(r.why, st, r.me?.story ?? null, Date.now()));
    })();
    // 送る関数は描くたびに作り直すので、鍵（手順・着せ替え・送っている最中か）だけで見る
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wearKey, wearSig, filled, busy]);

  /* ------------------------------------------------------------ キー（板を開いているあいだ）

     Esc は板を閉じる（思い出の場面は読み飛ばし＝送る）。Enter・Space は、押せるもの（ボタン・リンク・入力）に
     フォーカスがあればそちらに任せ、無ければ板の金のボタンを押す（決めるボタンを隠しているので、島の決めるキーは効かない） */

  const escRef = useRef<() => void>(() => {});
  escRef.current = () => {
    if (shown?.kind === "memory") void step(shown.st);
    else open(null);
  };
  useEffect(() => {
    if (!holding) return;
    const key = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        escRef.current();
        return;
      }
      if ((e.key !== "Enter" && e.key !== " ") || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t?.closest("button, a, input, textarea, select, [contenteditable]")) return;
      const b = primaryOf(boxRef.current);
      if (!b) return;
      e.preventDefault();
      b.click();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [holding]);

  /* ------------------------------------------------------------ 描く */

  /* 初めて起きたときの1行（VS-26）は、前の view と比べて起きたことを拾うので、物語の欄が無いときも描き続ける */
  const tips = <Tips4 {...host} talking={shown !== null} />;
  if (!story) return tips;
  const band = near && board === null && !shown ? bandOf(story) : null;

  return (
    <>
      {tips}
      {band ? (
        <div className="play-band st4-band" role="status" aria-live="polite">
          <img src="/tip/bird-s.webp" alt="" width={34} height={34} />
          <p>{band.text}</p>
          {band.n ? <b className="st4-band-n">{band.n}</b> : null}
        </div>
      ) : null}
      {shown ? (
        <div ref={boxRef} className="lv4 st4-isle" role="dialog" aria-label={titleOf(shown)} tabIndex={-1}>
          <V4Defs />
          <PanelBody
            p={shown}
            busy={busy}
            wrong={wrong}
            onTalk={talkNext}
            onStep={(st, pick) => void step(st, pick)}
            onOpen={openBoard}
            onWear={openWear}
            onClose={() => open(null)}
          />
        </div>
      ) : null}
    </>
  );
}

/**
 * 板の金のボタン（送る・閉じる）のうち、押せるもの（無ければ null）。
 * @param box 板
 * @return ボタン
 */
function primaryOf(box: HTMLElement | null): HTMLButtonElement | null {
  return box?.querySelector<HTMLButtonElement>("button.is-gold:not(:disabled)") ?? null;
}

/** 板の見出し（読み上げ用） */
function titleOf(p: Panel): string {
  switch (p.kind) {
    case "talk":
      return talkAct(p.who);
    case "recall":
      return talkAct(p.line.who);
    case "lines":
      return NPCS[p.lines[0].who].name;
    case "memory": {
      const s = STEPS[p.st.step];
      return s.kind === "memory" ? s.memory.title : ISLE_WORDS.memory;
    }
    default: {
      const s = STEPS[p.st.step];
      return s.kind === "quiz" ? talkAct(s.who) : s.kind === "memory" || s.kind === "talk" ? "" : s.act;
    }
  }
}

/** 板の中身 */
function PanelBody({ p, busy, wrong, onTalk, onStep, onOpen, onWear, onClose }: {
  p: Panel;
  busy: boolean;
  wrong: boolean;
  onTalk: (p: Extract<Panel, { kind: "talk" }>) => void;
  onStep: (st: StepNow, pick?: string) => void;
  onOpen: (st: StepNow) => void;
  onWear: (st: StepNow) => void;
  onClose: () => void;
}) {
  const close = (
    <div className="lv4-row st4-end">
      <button type="button" className="lv4-btn is-sub" onClick={onClose}>{ISLE_WORDS.close}</button>
    </div>
  );
  switch (p.kind) {
    case "talk": {
      const last = p.i >= p.lines.length - 1;
      return (
        <>
          <Say key={p.i} line={p.lines[p.i]} />
          <div className="lv4-row st4-end">
            <button type="button" className="lv4-btn is-gold" disabled={busy} onClick={() => onTalk(p)}>
              {last ? ISLE_WORDS.close : ISLE_WORDS.next}
            </button>
          </div>
        </>
      );
    }
    case "recall":
      return (
        <>
          <Say line={p.line} />
          <div className="lv4-row st4-end">
            <button type="button" className="lv4-btn is-gold" onClick={onClose}>{ISLE_WORDS.close}</button>
          </div>
        </>
      );
    case "lines":
      return (
        <>
          {p.lines.map((l, i) => <Say key={i} line={l} />)}
          <div className="lv4-row st4-end">
            <button type="button" className="lv4-btn is-gold" onClick={onClose}>{ISLE_WORDS.close}</button>
          </div>
        </>
      );
    case "memory": {
      const s = STEPS[p.st.step];
      return s.kind === "memory" ? <MemoryCard key={p.st.step} m={s.memory} busy={busy} onDone={() => onStep(p.st)} /> : null;
    }
    case "open": {
      const s = STEPS[p.st.step];
      return s.kind === "open" ? (
        <>
          <OpenStep s={s} busy={busy} onDone={() => onOpen(p.st)} />
          {close}
        </>
      ) : null;
    }
    case "wear": {
      const s = STEPS[p.st.step];
      return s.kind === "wear" ? (
        <>
          {s.lead ? <Say line={s.lead} /> : null}
          <p className="st4-act">{s.act}</p>
          <div className="lv4-row st4-end">
            <button type="button" className="lv4-btn is-sub" onClick={onClose}>{ISLE_WORDS.close}</button>
            <button type="button" className="lv4-btn is-gold" onClick={() => onWear(p.st)}>{ISLE_WORDS.wear}</button>
          </div>
        </>
      ) : null;
    }
    case "step": {
      const st = p.st;
      const s = STEPS[st.step];
      const done = () => onStep(st);
      let body: ReactNode = null;
      switch (s.kind) {
        case "tap":
          body = <TapStep key={st.step} s={s} busy={busy} onDone={done} />;
          break;
        case "quiz":
          body = <Quiz3 s={s} choices={st.choices ?? []} busy={busy} wrong={wrong} onPick={(pick) => onStep(st, pick)} />;
          break;
        case "wait":
          body = <WaitStep key={st.step} s={s} until={st.until} busy={busy} onDone={done} />;
          break;
        case "own":
        case "reward":
          body = (
            <>
              {s.kind === "own" && s.lead ? <Say line={s.lead} /> : null}
              <button type="button" className="lv4-btn is-gold st4-go" disabled={busy} onClick={done}>{s.act}</button>
            </>
          );
          break;
        default:
          body = null;
      }
      return (
        <>
          {body}
          {close}
        </>
      );
    }
  }
}
