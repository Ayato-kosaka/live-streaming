"use client";

/**
 * **着せ替え。島のくらし・`/me`・`/tip` の3つの入口が開く、ただ1つの部品。**（VU-34〜VU-37。`docs/island-game-v4-screens.md` 8章）
 *
 * 全画面（`FullScreen4`。決定の記録 0139。前は島を残す板で、見本と札とつまみが板の背をほとんど使い、選ぶ欄が1段しか
 * 見えなかった）。上に大きな見本（いまの姿＋手に持つ品＋足元の子）と、「配信での姿」（投げ銭のアラートと同じ式で収めた
 * 小さな見本。絵の無いあいだは、同じ枠に理由）。下に札3つと、選ぶ欄。見本は、選ぶ欄を送っても見えたまま（横向きと PC は、
 * 左に見本・右に選ぶ欄）。誰の姿かは `self.ts`。
 *
 * | 札 | 中身 | 押すと |
 * | --- | --- | --- |
 * | 姿 | キャラクターの絵の棚（あやとが描いた絵だけ）。1枚の人にも「いまの姿」として見せる。キャラクターの無い人は、あやとの姿 | 着替える（`POST /me/wardrobe`。棚を足す・消すのはあやとだけ） |
 * | 手に持つもの | 図鑑に載った料理・外食・名所の写真・珍品と、買って手元に在る品（`model.ts` の `holdsOf`。買っただけの品には「持っている間だけ」）。2種類から、種類で絞れる（`kindsOf`） | 持つ。見本の上で指で動かし、見本の「直す」で大きさ（`WEAR_RANGE`）・傾き（`WEAR_TILT`）・左右（#1979） |
 * | いっしょに歩く子 | 迎えた子（なかよし度・おなか） | 連れて歩く |
 *
 * - **保存のボタンを置かない。** 選んだらすぐ見本に映し、少し待って `wear.set` を送る（指を動かしているあいだは送らない。
 *   離したら送る。閉じたら残りを送る）。断られたら口の答えに戻し、理由を1行（VU-35）
 * - ログインしていない人には、あやとの姿とログインの1押しだけ（どの入口でも同じ。VU-35・決定の記録 0121）
 * - くらしが読めない入口（ゲームを止めているあいだの `/me`・`/tip`）では、姿の札だけ（札の並びを出さない）
 * - 送る値はサーバーが確かめ直す（図鑑・迎えた子・幅。`functions/src/game/v4/parts/book.ts`）。ここは幅の中へ入れて送るだけ
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { AYATO_SRC } from "@/lib/ayatoArt";
import { SignInGo4 } from "@/components/game/v4/ui/SignInGo4";
import { WEAR_RANGE, WEAR_TILT } from "@/content/game";
import type { Body4, Res4, View4 } from "@/components/game/v4/api4";
import { InnerBack4 } from "@/components/game/v4/ui/inner4";
import { FullScreen4, Tabs4 } from "@/components/game/v4/ui/panel";
import { ItemCell4, brName4 } from "@/components/game/v4/ui/ItemCell4";
import { Help4 } from "@/components/game/v4/Help4";
import { outfitName, outfitPic, type MyShelf, type ShelfHook } from "@/components/me/Wardrobe";
import { charImg } from "@/lib/charImg";
import { Dressed } from "./Dressed";
import { wearSelfOf, type SelfMe, type WearSelf } from "./self";
import type { Rect } from "./fit";
import { HOLD_KINDS, WEAR_WHY, againWear, carryAt, clampTilt, clampWear, holdsOf, kindOf, kindsOf, petsOf, sameWear, wearNowOf, type HoldKind, type WearNow } from "./model";
import "@/components/game/v4/ui/ui4.css";
import "./wardrobe.css";

/** くらしの読み（`wait` 読んでいる・`ok` 読めた・`off` この入口では着せ替えのくらしを開かない・`down` 読めなかった） */
export type WearGame = "wait" | "ok" | "off" | "down";

export type WearPanelProps = {
  /** ログインしているか（`wait` は決まるまで） */
  who: "wait" | "in" | "out";
  /** くらしの口の答え（図鑑・迎えた子・いまの着せ替え） */
  view: View4 | null;
  game: WearGame;
  /** 着せ替えを送る（答えは呼ぶ側が自分の画面に映す） */
  act: (body: Body4) => Promise<Res4>;
  /** キャラクターの棚（`useMyShelf`）。読みに行かない人（チャンネルを結んでいない・見本の台）は null */
  shelf: ShelfHook | null;
  /** 持ち物の「手に持つ」で選んだ品（開いたときに持たせる） */
  item?: string | null;
  /**
   * 物語の手順（第3話「作った料理を手に持つ」）で、見本に映しておく品。**送らない。** 開いただけで着せると、選ばないうちに
   * 手順が済み、板がひとりでに閉じた（2026-12-23）。本人が品か「これを手に持つ」を押したときに着る
   */
  suggest?: string | null;
  /** 「いっしょに歩く子」の札で開くか（島のくらしの第7話。`item` があれば、そちらが先） */
  petFirst?: boolean;
  /** 配信での姿の札に出す名前（無ければ出さない） */
  name?: string | null;
  onClose: () => void;
  /** くらしを読み直す（`down` のとき） */
  onRetry?: () => void;
  /**
   * 自分のキャラクター（id。居なければ null）。どの入口も `useSelfChar.ts` の1つの引き方で決めて渡し、着せ替えの対象を
   * この値に合わせる（`self.ts` の `wearSelfOf`）。渡さなければ棚だけで決める
   */
  self?: string | null;
  /** 自分のキャラクターがまだ決まっていないか */
  selfWait?: boolean;
  /** 自分の読み（`useSelfRead`）。あやとの姿になっている理由と、読めなかったことを分ける。ログインの無い台は渡さない */
  me?: SelfMe;
  /** 自分のキャラクターを読み直す（棚の分は、この板が読み直す） */
  onSelfRetry?: () => void;
  /** 左上の戻るボタンの読み上げ（島のくらしは「島に戻る」。`/me`・`/tip` は開いた面へ戻る） */
  backLabel?: string;
};

type Tab = "look" | "hold" | "pet";
const TABS: readonly { id: Tab; label: string }[] = [
  { id: "look", label: "姿" },
  { id: "hold", label: "手に持つもの" },
  { id: "pet", label: "いっしょに歩く子" },
];

/** 見本を左・札と一覧を右の2列にする画面（横向きのスマホと PC。`wardrobe.css` と同じ条件） */
const LOW = "(max-height: 480px) and (min-width: 560px)";
const WIDE = "(min-width: 960px) and (min-height: 481px)";
/**
 * 見本の背（px）。縦のスマホは画面の3割（短い画面は少し詰めて、下に選ぶ欄を残す）。2列の画面は、題の行の下の残り。
 * @param tight ログインしていない人の、背の低い縦のスマホ（下のログインのボタンを、開いた直後の画面に入れる）
 */
function stageH(tight?: boolean): number {
  const h = window.innerHeight;
  if (window.matchMedia(LOW).matches) return Math.max(132, Math.min(300, h - 92));
  if (window.matchMedia(WIDE).matches) return Math.max(260, Math.min(440, h - 160));
  if (tight && h < 620) return 172;
  return Math.max(172, Math.min(264, Math.round(h * 0.3) - (h < 700 ? 20 : 0)));
}
const MINI_W = 112;
const MINI_H = 170;
/** 配信での姿の題の段（この分を引いた背が、見本の背に収まる） */
const MINI_CAP = 26;
/** 配信での姿の名札の段（16px の字で2行まで。短い名前は1行で真ん中に置く。`wardrobe.css` の `.wd-mini-box` と同じ数） */
const MINI_PLATE = 48;
/** 送るまで待つ（つまみを動かしている途中で何度も送らない） */
const SEND_MS = 450;
/** 傾きのつまみの刻み（度）。まっすぐ（0度）に戻しやすい粗さ */
const TILT_STEP = 5;
/** 矢印のキーで動かす幅 */
const KEY_STEP = 0.03;

export default function WearPanel(props: WearPanelProps) {
  const { who, onClose, backLabel } = props;
  /** 品の大きさ・傾き・左右を直しているか。直しているあいだの「戻る」は、左上のボタンも、端末の戻る・Esc も、選ぶ欄へ */
  const [fix, setFix] = useState(false);
  return (
    <FullScreen4 title="着せ替え" onBack={fix ? () => setFix(false) : onClose} backLabel={fix ? "選ぶ画面に戻る" : backLabel} help={<Help4 id="wear" />} id="wear" wide>
      {who === "out" ? <SignedOut /> : who === "wait" ? <p className="wd-line">読み込んでいます…</p> : <Room {...props} fix={fix} setFix={setFix} />}
    </FullScreen4>
  );
}

/** ログインしていない人: あやとの姿と、ログインの1押しだけ */
function SignedOut() {
  return (
    <div className="wd-out">
      <Stage body={AYATO_SRC} carry={null} pet={null} mini={null} movable={false} tight />
      <p className="wd-line">ログインすると、着せ替えができます。</p>
      <SignInGo4 />
    </div>
  );
}

/** 棚の読み（読みに行かない人は「キャラクターが無い」と同じ） */
const shelfOf = (shelf: ShelfHook | null): MyShelf => shelf?.s ?? { st: "none" };

function Room({
  view,
  game,
  act,
  shelf,
  item,
  suggest,
  petFirst,
  name,
  onClose,
  onRetry,
  self,
  selfWait,
  me,
  onSelfRetry,
  fix,
  setFix,
}: WearPanelProps & { fix: boolean; setFix: (on: boolean) => void }) {
  /* 読み直しているあいだは「読んでいる」。押したときの読みと同じなら、まだ答えが来ていない */
  const [asked, setAsked] = useState<MyShelf | null>(null);
  const raw = shelfOf(shelf);
  const s: MyShelf = raw.st === "down" && raw === asked ? { st: "wait" } : raw;
  const readAgain = () => {
    if (raw.st === "down") {
      setAsked(raw);
      shelf?.reload();
    }
    onSelfRetry?.();
  };
  /* 対象は、島を歩く姿と同じ値から決める（棚で引けない人・棚に絵の無い人も、自分のキャラクターに着せる。`self.ts`） */
  const all = s.st === "ok" ? s.w.outfits : [];
  const pics = all.filter((o) => !!outfitPic(o, 640));
  const target = wearSelfOf(s.st === "ok" ? { st: "ok", who: s.who, pics: pics.length } : s, self, selfWait, me);
  const walker = target.kind === "char" ? target.id : null;
  const worn = target.kind === "shelf" && s.st === "ok" ? (pics.find((o) => o.id === s.w.wearing.outfit) ?? pics[0]) : null;
  /* 決まるまでは何も描かない（あやとの姿を先に出すと、決まった瞬間に別の人へ替わる） */
  const body = target.kind === "wait" ? null : walker ? charImg(walker, 640) : (worn && outfitPic(worn, 640)) || AYATO_SRC;
  const miniBody = walker ? charImg(walker, 256) : worn && outfitPic(worn, 256);

  const live = game === "ok" && !!view;
  const holds = useMemo(() => (live ? holdsOf(view) : []), [live, view]);
  const pets = useMemo(() => (live ? petsOf(view) : []), [live, view]);
  const server = wearNowOf(live ? view : null);
  const [draft, setDraft] = useState<WearNow>(server);
  const [tab, setTab] = useState<Tab>(item || suggest ? "hold" : petFirst ? "pet" : "look");
  /** 手に持つものの絞り込み（null は全部） */
  const [kind, setKind] = useState<HoldKind | null>(null);
  const [say, setSay] = useState("");
  /** 物語の手順で開いた板か（済むと `suggest`・`petFirst` は消えるので、開いたときの値で覚える） */
  const [quest] = useState(() => (item ? null : suggest ? "hold" : petFirst ? "pet" : null));
  /** この板で、本人が何か選んだか（選んだら、見本に映しておいた品は引っ込める） */
  const [chose, setChose] = useState(false);

  /* ---------------------------------------------------------------- 送る（保存のボタンは無い） */
  const sent = useRef<WearNow>(server);
  const latest = useRef<WearNow>(draft);
  latest.current = draft;
  const timer = useRef<number>(0);
  const dragging = useRef(false);
  const inFlight = useRef(0);
  const alive = useRef(true);
  const actRef = useRef(act);
  actRef.current = act;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  /* 物語の手順では、いまと同じ品・同じ子を選んだときも送る（送らないと、もう持っている人の手順が済まない） */
  const push = useCallback(async (w: WearNow, force = false) => {
    if (!force && sameWear(w, sent.current)) return;
    const before = sent.current;
    const post = async (x: WearNow): Promise<Res4> => {
      sent.current = x;
      inFlight.current++;
      try {
        return await actRef.current({ type: "wear.set", item: x.item, pet: x.pet, x: x.x, y: x.y, s: x.s, r: x.r, f: x.f });
      } catch {
        return { ok: false, why: "down" };
      } finally {
        inFlight.current--;
      }
    };
    let r = await post(w);
    /* 付けていた品だけが無くなっていた: 選んだ子は、品を外した形でもう1度だけ送る（閉じたあとでも） */
    const again = !r.ok && r.me ? againWear(r.why, w, before, wearNowOf(r.me)) : null;
    if (again) {
      if (alive.current) setDraft(again);
      r = await post(again);
    }
    if (r.ok || !alive.current) return;
    /* 断られた: 口の答え（無ければ送る前）に戻して、理由を1行 */
    const back = r.me ? wearNowOf(r.me) : before;
    sent.current = back;
    setDraft(back);
    setSay(WEAR_WHY[r.why] ?? WEAR_WHY.down);
  }, []);

  const change = useCallback(
    (w: WearNow, soon = false) => {
      setDraft(w);
      setChose(true);
      setSay("");
      window.clearTimeout(timer.current);
      if (dragging.current) return;
      timer.current = window.setTimeout(() => void push(w, soon && !!quest), soon ? 0 : SEND_MS);
    },
    [push, quest],
  );

  /* 閉じたら、まだ送っていない分を送る */
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (!sameWear(latest.current, sent.current)) void push(latest.current);
    },
    [push],
  );

  /* 口の答えが替わった（ほかの板で着せ替えた・読み直した）。送っている途中・指を動かしている途中でなければ合わせる */
  const serverKey = `${server.item}|${server.pet}|${server.x}|${server.y}|${server.s}|${server.r}|${server.f}`;
  useEffect(() => {
    if (inFlight.current || dragging.current || timer.current) return;
    sent.current = server;
    setDraft(server);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverKey]);
  /* 送り終わったら、待ちの印を消す（上の「合わせる」が待ちと見ないように） */
  useEffect(() => {
    if (sameWear(draft, sent.current)) timer.current = 0;
  });

  /* 持ち物の「手に持つ」から来た: その品を持たせて、すぐ送る */
  const picked = useRef(false);
  useEffect(() => {
    if (picked.current || !item || !live) return;
    picked.current = true;
    if (holds.some((h) => h.key === item) && latest.current.item !== item) change({ ...latest.current, item }, true);
  }, [item, live, holds, change]);

  /* ---------------------------------------------------------------- 見本 */
  /** 見本に映しているだけの品（まだ着ていない。持っている品を勝手に替えない） */
  const trying = !chose && suggest && holds.some((h) => h.key === suggest) ? suggest : null;
  const shown = trying ?? draft.item;
  const holding = holds.find((h) => h.key === shown) ?? null;
  const carry = carryAt(holding, draft);
  const petOne = pets.find((p) => p.id === draft.pet) ?? null;
  const petSrc = petOne?.src ?? null;
  const movable = live && tab === "hold" && !!carry && !trying;
  /** 直す段を出しているか（品を外したら、選ぶ欄に戻る） */
  const fixing = fix && movable;
  useEffect(() => {
    if (fix && !movable) setFix(false);
  }, [fix, movable, setFix]);
  /* 札・種類・直す段を替えたら、中身を頭から見せる（下へ送ったまま替えると、横向きで「できた」しか見えなかった） */
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const b = root.current?.closest(".u4-body");
    if (b) b.scrollTop = 0;
  }, [tab, kind, fixing]);
  const kinds = useMemo(() => kindsOf(holds), [holds]);
  const listed = kind && kinds.includes(kind) ? holds.filter((h) => kindOf(h.key) === kind) : holds;
  const onMove = (x: number, y: number) => {
    dragging.current = true;
    setDraft((d) => ({ ...d, x: clampWear("x", x), y: clampWear("y", y) }));
  };
  const onMoveEnd = () => {
    dragging.current = false;
    change(latest.current);
  };
  const nudge = (dx: number, dy: number) => change({ ...latest.current, x: clampWear("x", latest.current.x + dx), y: clampWear("y", latest.current.y + dy) });

  /* 配信での姿の枠は、開いているあいだずっと出す（読めた答えで出たり消えたりしない）。絵が無いあいだは、枠の中に理由 */
  const mini: Mini = { body: miniBody, name: name ?? null, note: MINI_NOTE[target.kind === "wait" || target.kind === "down" ? target.kind : "none"] };

  return (
    <div className="wd" ref={root}>
      {fixing ? <InnerBack4 onClose={() => setFix(false)} /> : null}
      <div className="wd-top">
        <Stage body={body} carry={carry} pet={petSrc} mini={mini} movable={movable} onMove={onMove} onMoveEnd={onMoveEnd} onNudge={nudge} onFix={fixing ? undefined : () => setFix(true)} />
        {/* 物語の手順で開いた板の、一番の操作。選ぶまでは「これを手に持つ」、着たあとは島へ戻る（着た姿を見てから、自分で閉じる） */}
        {fixing ? null : trying && tab === "hold" ? (
          <button type="button" className="u4-btn wd-go" onClick={() => change({ ...latest.current, item: trying }, true)}>
            これを手に持つ
          </button>
        ) : quest && chose && (quest === "pet" ? draft.pet : draft.item) ? (
          <button type="button" className="u4-btn wd-go" onClick={onClose}>
            この姿で島を歩く
          </button>
        ) : null}
        {live && !fixing ? <Tabs4 tabs={TABS} value={tab} onChange={setTab} label="着せ替えの札" /> : null}
        {live && !fixing && tab === "hold" && kinds.length > 1 ? (
          <div className="wd-kinds" role="group" aria-label="種類で絞り込む">
            {[null, ...kinds].map((k) => (
              <button key={k ?? "all"} type="button" className="wd-kind" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {k ? HOLD_KINDS[k] : "すべて"}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {fixing ? (
        <div className="wd-fix">
          <p className="wd-line">見本の品は、指でなぞると動きます。</p>
          <label className="wd-size">
            <span>大きさ</span>
            <input
              type="range"
              min={WEAR_RANGE.s[0]}
              max={WEAR_RANGE.s[1]}
              step={0.01}
              value={draft.s}
              onChange={(e) => change({ ...latest.current, s: clampWear("s", Number(e.target.value)) })}
            />
          </label>
          <label className="wd-size wd-tilt">
            <span>傾き</span>
            <input
              type="range"
              min={WEAR_TILT[0]}
              max={WEAR_TILT[1]}
              step={TILT_STEP}
              value={draft.r}
              aria-valuetext={`${draft.r}度`}
              onChange={(e) => change({ ...latest.current, r: clampTilt(Number(e.target.value)) })}
            />
          </label>
          <div className="wd-fix-row">
            <button type="button" className="u4-btn is-sub wd-flip" aria-pressed={draft.f} onClick={() => change({ ...latest.current, f: !latest.current.f })}>
              左右を反転
            </button>
            <button type="button" className="u4-btn is-sub" disabled={draft.r === 0} onClick={() => change({ ...latest.current, r: 0 })}>
              まっすぐにする
            </button>
          </div>
          <button type="button" className="u4-btn wd-fix-ok" onClick={() => setFix(false)}>
            できた
          </button>
        </div>
      ) : null}
      {say ? (
        <p className="wd-say" role="status">
          {say}
        </p>
      ) : null}
      {tab === "look" || !live ? <Looks shelf={shelf} s={s} target={target} onAgain={readAgain} /> : null}
      {live && !fixing && tab === "hold" ? (
        holds.length ? (
          <ul className="u4-grid wd-grid">
            <li>
              <button type="button" className="u4-cell wd-none" aria-pressed={!shown} onClick={() => change({ ...latest.current, item: null }, true)}>
                なし
              </button>
            </li>
            {listed.map((h) => (
              <li key={h.key}>
                <ItemCell4 art={h.pic} name={h.name} selected={shown === h.key} onClick={() => change({ ...latest.current, item: h.key }, true)} />
                {/* 言い換えの括弧は省く（「ほうれん草のパイ（ビュレク）」が3行に折れ、次の段が画面の外へ出た。読み上げは全部） */}
                <span className="wd-name">{brName4(h.name.split("（")[0])}</span>
                {h.bought ? <span className="wd-while">持っている間だけ</span> : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="wd-line">料理を作るか、お店で食べるか、名所を撮るか、旅でめずらしい物を見つけるか、市場で買うと、ここに並びます。</p>
        )
      ) : null}
      {live && tab === "pet" ? (
        pets.length ? (
          <ul className="wd-pets">
            <li>
              <button type="button" className="wd-petone is-none" aria-pressed={!draft.pet} onClick={() => change({ ...latest.current, pet: null }, true)}>
                <b>ひとりで歩く</b>
              </button>
            </li>
            {pets.map((p) => (
              <li key={p.id}>
                <button type="button" className="wd-petone" aria-pressed={draft.pet === p.id} onClick={() => change({ ...latest.current, pet: p.id }, true)}>
                  <img src={p.src} alt="" width={96} height={96} loading="lazy" draggable={false} />
                  <span className="wd-petone-t">
                    <b>{p.name}</b>
                    <span className="wd-bond">
                      <span aria-hidden="true">♥</span> なかよし度 {p.bond}
                    </span>
                    <span className="wd-full" role="img" aria-label={`おなか ${p.full.max ? Math.round((p.full.v / p.full.max) * 100) : 0}%${p.full.low ? "。おなかがすいています" : ""}`}>
                      <span className="wd-full-k" aria-hidden="true">
                        おなか
                      </span>
                      <span className="wd-full-bar" aria-hidden="true">
                        <i style={{ width: `${p.full.max ? Math.round((p.full.v / p.full.max) * 100) : 0}%` }} className={p.full.low ? "is-low" : undefined} />
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="wd-line">ペットの家で子を迎えると、いっしょに歩けます。</p>
        )
      ) : null}
      {game === "down" && onRetry ? (
        <p className="wd-line">
          手に持つものと、いっしょに歩く子を読めませんでした。
          <button type="button" className="u4-btn is-sub wd-retry" onClick={onRetry}>
            もう一度よみこむ
          </button>
        </p>
      ) : null}
    </div>
  );
}

/** 配信での姿に絵が無いとき、枠の中に出す字（語の途中で折れないよう、ひとまとまりずつ） */
const MINI_NOTE: Record<"wait" | "down" | "none", readonly string[]> = {
  wait: ["読み込んで", "います…"],
  down: ["読めません", "でした"],
  none: ["あなたの絵が", "来ると、", "ここに出ます"],
};

/** あやとの姿になっている理由（姿の札の下。1行ずつ折る） */
const WHY_AYATO: Record<"channel" | "character" | "down", readonly string[]> = {
  channel: ["いまは、あやとの姿です。", "YouTubeのチャンネルがつながると、", "あなたのキャラクターを読み込みます。"],
  character: ["いまは、あやとの姿です。", "あなたの絵が島に来ると、その姿で歩けます。"],
  down: ["あなたのキャラクターを読めませんでした。"],
};

/** 姿の札: キャラクターの棚。1枚の人にも「いまの姿」として。キャラクターの居ない人は、あやとの姿と理由 */
function Looks({ shelf, s, target, onAgain }: { shelf: ShelfHook | null; s: MyShelf; target: WearSelf; onAgain: () => void }) {
  const again = (
    <button type="button" className="u4-btn is-sub wd-retry" onClick={onAgain}>
      もう一度よみこむ
    </button>
  );
  /* 棚で引けない人・棚に絵の無い人: 自分のキャラクターの1枚を「いまの姿」として（着替えの棚は出さない） */
  if (target.kind === "char") {
    return (
      <>
        <OneLook src={charImg(target.id, 256)} />
        {s.st === "down" ? <p className="wd-line is-why"><span>ほかの姿を読めませんでした。</span>{again}</p> : null}
      </>
    );
  }
  if (target.kind === "wait") {
    return (
      <ul className="wd-looks" aria-busy="true">
        <li>
          <span className="wd-look is-wait" />
        </li>
      </ul>
    );
  }
  if (target.kind !== "shelf" || s.st !== "ok") {
    const why = target.kind === "down" ? "down" : target.kind === "ayato" ? target.why : undefined;
    return (
      <>
        <OneLook src={AYATO_SRC} />
        {why ? (
          <p className="wd-line is-why">
            {WHY_AYATO[why].map((t) => (
              <span key={t}>{t}</span>
            ))}
            {why === "down" ? again : null}
          </p>
        ) : null}
      </>
    );
  }
  const now = s.w.wearing.outfit;
  const one = s.w.outfits.length === 1;
  return (
    <>
      <ul className="wd-looks">
        {s.w.outfits.map((o) => {
          const on = o.id === now || one;
          const src = outfitPic(o, 256);
          const going = shelf?.busy === o.id;
          const label = one ? "いまの姿" : outfitName(o);
          const inner = (
            <>
              <span className="wd-look-pic">
                {src ? <img src={src} alt="" loading="lazy" decoding="async" draggable={false} /> : null}
                {on ? <Check /> : null}
                {going ? <span className="wd-look-going" aria-hidden="true" /> : null}
              </span>
              <span className="wd-look-name">{label}</span>
            </>
          );
          return (
            <li key={o.id}>
              {one ? (
                <span className="wd-look is-on" aria-current="true">
                  {inner}
                </span>
              ) : (
                <button
                  type="button"
                  className={on ? "wd-look is-on" : "wd-look"}
                  aria-pressed={on}
                  aria-label={going ? `${label}（着替えています）` : label}
                  disabled={!!shelf?.busy}
                  onClick={() => void shelf?.wear(o.id)}
                >
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {shelf?.say ? (
        <p className="wd-say" role="status">
          {shelf.say}
        </p>
      ) : null}
    </>
  );
}

/** 姿の札の1枚だけ（「いまの姿」） */
function OneLook({ src }: { src: string }) {
  return (
    <ul className="wd-looks">
      <li>
        <span className="wd-look is-on" aria-current="true">
          <span className="wd-look-pic">
            <img src={src} alt="" loading="lazy" draggable={false} />
            <Check />
          </span>
          <span className="wd-look-name">いまの姿</span>
        </span>
      </li>
    </ul>
  );
}

const Check = () => (
  <span className="wd-check" aria-hidden="true">
    <svg width="16" height="16" viewBox="0 0 24 24">
      <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  </span>
);

/** 配信での姿の枠。絵が無いとき（`body` が null）は、名札の代わりに `note` を出す */
type Mini = { body: string | null; name: string | null; note: readonly string[] };

/**
 * 見本の段。左に大きな見本、右に配信での姿（ログインしている人だけ）。
 * `movable` のとき、見本の上を指でなぞると品が付いてくる（押した所へすぐ移る）。矢印のキーでも動く
 */
function Stage({
  body,
  carry,
  pet,
  mini,
  movable,
  onMove,
  onMoveEnd,
  onNudge,
  onFix,
  tight,
}: {
  /** 体の絵。まだ決まらないあいだは null */
  body: string | null;
  carry: ReturnType<typeof carryAt>;
  pet: string | null;
  mini: Mini | null;
  movable: boolean;
  onMove?: (x: number, y: number) => void;
  onMoveEnd?: () => void;
  onNudge?: (dx: number, dy: number) => void;
  /** 「直す」（大きさ・傾き・左右）を開く。直しているあいだは渡さない */
  onFix?: () => void;
  /** 背の低い縦のスマホで、見本を縮める（下のログインのボタンを、開いた直後の画面に入れる） */
  tight?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<Rect | null>(null);
  const [H, setH] = useState(() => (typeof window === "undefined" ? 232 : stageH(tight)));
  const drag = useRef<number | null>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = () => {
      setW(Math.round(el.clientWidth));
      setH(stageH(tight));
    };
    read();
    window.addEventListener("resize", read);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(read);
    ro?.observe(el);
    return () => {
      window.removeEventListener("resize", read);
      ro?.disconnect();
    };
  }, [tight]);
  const at = (e: ReactPointerEvent<HTMLDivElement>) => {
    const f = frame.current;
    const r = box.current?.getBoundingClientRect();
    if (!f || !r || f.width <= 0 || f.height <= 0) return null;
    return { x: (e.clientX - r.left - f.left) / f.width, y: (e.clientY - r.top - f.top) / f.height };
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!movable || !onMove) return;
    const p = at(e);
    if (!p) return;
    drag.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onMove(p.x, p.y);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current !== e.pointerId || !onMove) return;
    const p = at(e);
    if (p) onMove(p.x, p.y);
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current !== e.pointerId) return;
    drag.current = null;
    onMoveEnd?.();
  };
  const key = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!movable || !onNudge) return;
    const d: Record<string, [number, number]> = { ArrowLeft: [-KEY_STEP, 0], ArrowRight: [KEY_STEP, 0], ArrowUp: [0, -KEY_STEP], ArrowDown: [0, KEY_STEP] };
    const v = d[e.key];
    if (!v) return;
    e.preventDefault();
    onNudge(v[0], v[1]);
  };
  const miniH = Math.min(MINI_H, H - MINI_CAP);
  /* 体を収める範囲: 横は箱の 6 割（品と子の置き場を左右に残す）、縦は床から上の 8 割強（頭の上に品を置ける） */
  const area: Rect = { left: w * 0.2, top: H * 0.13, width: w * 0.6, height: H * 0.8 };
  return (
    <div className={mini ? "wd-stage has-mini" : "wd-stage"}>
      <div className="wd-bigbox">
        <div
          ref={box}
          className={movable ? "wd-big is-movable" : "wd-big"}
          style={{ height: H }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={key}
          tabIndex={movable ? 0 : undefined}
          role={movable ? "group" : undefined}
          aria-label={movable ? "手に持つものの位置。指でなぞるか、矢印のキーで動かします" : undefined}
          aria-hidden={movable ? undefined : true}
        >
          <span className="wd-floor" aria-hidden="true" />
          {!body ? <p className="wd-line wd-wait">読み込んでいます…</p> : null}
          {body && w > 0 ? <Dressed body={body} carry={carry} pet={pet} width={w} height={H} area={area} mode="stage" frame={frame} cue={movable} /> : null}
        </div>
        {movable && onFix ? (
          <button type="button" className="wd-fixgo" aria-label="大きさ・傾き・左右を直す" onClick={onFix}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M5 12a7 7 0 0 1 12.2-4.7M19 12a7 7 0 0 1-12.2 4.7" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
              <path d="M18.6 3.6v4.8h-4.8M5.4 20.4v-4.8h4.8" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span aria-hidden="true">直す</span>
          </button>
        ) : null}
      </div>
      {mini ? (
        <figure className="wd-mini">
          <figcaption>配信での姿</figcaption>
          {mini.body ? (
            <div className="wd-mini-box" style={{ width: MINI_W, height: miniH }} aria-hidden="true">
              <span className="wd-mini-plate">{mini.name ?? ""}</span>
              <div className="wd-mini-char">
                <Dressed body={mini.body} carry={carry} pet={pet} width={MINI_W - 12} height={miniH - 18 - MINI_PLATE} mode="alert" />
              </div>
            </div>
          ) : (
            <p className="wd-mini-box is-note" style={{ width: MINI_W, height: miniH }}>
              <span>
                {mini.note.map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </span>
            </p>
          )}
        </figure>
      ) : null}
    </div>
  );
}
