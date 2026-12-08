"use client";

/**
 * **遊ぶ層（島のくらし）。** 表紙の島の「あそぶ」から入る、画面いっぱいの1枚（G-80）。
 *
 * ここから先（描き手・絵の表・板・見本の口）は、押したときにだけ読み込む束に入る（G-83）。
 * 表紙の最初の読み込みに乗るのは、入口のボタン（`PlayDoor.tsx`）だけ。
 *
 * ## 画面の決まり
 *
 * - 字は**上の帯1本**にだけ出す（案内鳥のことば・受け取ったもの・断られた理由）。島の上に字を置かない
 * - **決めるボタンは1つ。** 近づいた遊び場の札だけが下に大きく出る（どれか1つに寄っている）
 * - 出るボタンは**いつも左上**。メニューは右の縦1列（ジョイスティックは左半分を使う）
 * - 板が開いているあいだは歩かない
 * - 結果は口が決める（G-90）。ここは送って、返ってきた `me` を映すだけ。時計は口の時計に合わせて数える
 */

import "./game.css";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { readySignIn, useAuth } from "@/lib/auth";
import { SignInWarn } from "@/components/live/SignIn";
import Icon from "@/components/ui/IconCore";
import { PLACES } from "@/components/island/layout";
import { RESIDENTS } from "@/content/residents";
import { PLOTS, STOVES, WEAR_DEFAULT, type ActResult, type IslandState, type MarketBoard, type Me } from "@/content/game";
import { realApi, type ActBody, type GameApi, type MarketBody } from "./api";
import type { MockApi } from "./mock";
import { ART, dishArt } from "./art";
import { figureOf, lookKey, readTraveler, saveTraveler, type Look } from "./look";
import { spotById } from "./layout";
import { createScene, type Scene, type SceneView } from "./scene";
import { markSeen, readSeen, stepOf } from "./tutorial";
import { WHY, listingWord } from "./words";
import { Go, Sheet, Coin, Jewel, type Play, type SheetId } from "./ui";
import KitchenSheet from "./KitchenSheet";
import ErrandSheet from "./ErrandSheet";
import ShopSheet from "./ShopSheet";
import MarketSheet from "./MarketSheet";
import { BagSheet, BookSheet } from "./BagSheet";
import WearSheet from "./WearSheet";
import IslandSheet from "./IslandSheet";
import LookSheet from "./LookSheet";

/** メニュー（右の縦1列）。「持たせる」の絵は、いま歩いている姿 */
const MENU: { id: SheetId; label: string; img: string | null }[] = [
  { id: "bag", label: "持ち物", img: "/tip/satchel.webp" },
  { id: "book", label: "図鑑", img: dishArt("hottarakashi-bread") },
  { id: "wear", label: "持たせる", img: null },
  { id: "island", label: "島のみんな", img: ART["villager-a"].src },
];

/** 島の上の帯に、受け取ったもの・断られた理由を出しておく長さ */
const SAY_MS = 3600;

type Action = { label: string; run: () => void; tone: "main" | "go" };

export default function PlayLayer({ onClose }: { onClose: () => void }) {
  const auth = useAuth();
  const router = useRouter();
  /**
   * 街の入口・図鑑から面へ。開いたときに積んだ履歴を、その面で置きかえる（戻ると表紙へ1回で戻る）。
   * 遊ぶ層は閉じずに置いておく——表紙が外れるときに一緒に外れるので、移るあいだに表紙が一瞬見えない
   */
  const onLeave = useCallback((href: string) => router.replace(href), [router]);
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const stickBase = useRef<HTMLDivElement>(null);
  const stickKnob = useRef<HTMLDivElement>(null);
  const scene = useRef<Scene | null>(null);
  const [ready, setReady] = useState(false);
  const [broken, setBroken] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ id: SheetId; arg?: string } | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [out, setOut] = useState(false);
  const [down, setDown] = useState(false);
  const [island, setIsland] = useState<IslandState | null>(null);
  const [board, setBoard] = useState<MarketBoard | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [seenFlags, setSeenFlags] = useState(readSeen);
  const [tick, setTick] = useState(0);
  const [api, setApi] = useState<GameApi | null>(null);
  const mock = useRef<MockApi | null>(null);
  const skew = useRef(0);
  const toastTimer = useRef(0);
  /** いちばん新しい持ち物。断られた答えには持ち物が付かないので、理由の言い分けはこれで見る */
  const meNow = useRef<Me | null>(null);
  /** 本人のキャラクター（引いた相手ごとに1つ）と、選んだ旅人 */
  const [own, setOwn] = useState<{ who: string; id: string | null } | null>(null);
  const [traveler, setTraveler] = useState<number | null>(readTraveler);

  const mockFlag = useMemo(() => new URLSearchParams(window.location.search).get("gamemock"), []);
  const now = useCallback(() => Date.now() + skew.current, []);

  /* ------------------------------------------------------------ 口 */

  useEffect(() => {
    if (mockFlag !== null) {
      let alive = true;
      void import("./mock").then((m) => {
        if (!alive) return;
        const a = m.mockApi(mockFlag);
        mock.current = a;
        setApi(a);
      });
      return () => {
        alive = false;
      };
    }
    if (auth.user === undefined) return;
    if (!auth.user) {
      setApi(null);
      setMe(null);
      setOut(true);
      return;
    }
    setApi(realApi(auth.token));
  }, [mockFlag, auth.user, auth.token]);

  const take = useCallback((m: Me) => {
    skew.current = m.now - Date.now();
    meNow.current = m;
    setMe(m);
  }, []);

  const say = useCallback((text: string) => {
    setToast(text);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), SAY_MS);
  }, []);

  const loadMe = useCallback(async () => {
    if (!api) return;
    const r = await api.me();
    if (r.ok) {
      take(r.me);
      setOut(false);
      setDown(false);
    } else if (r.why === "signin") {
      setOut(true);
    } else setDown(true);
  }, [api, take]);

  const loadIsland = useCallback(async () => {
    /* 島の進み具合はログインしていなくても読める（口が公開している） */
    const reader = api ?? (mockFlag === null ? realApi(async () => null) : null);
    if (!reader) return;
    const s = await reader.island();
    if (s) setIsland(s);
  }, [api, mockFlag]);

  const loadBoard = useCallback(() => {
    if (!api) return;
    void api.market().then((b) => b && setBoard(b));
  }, [api]);

  useEffect(() => {
    void loadMe();
    void loadIsland();
    const id = window.setInterval(() => void loadIsland(), 60_000);
    return () => window.clearInterval(id);
  }, [loadMe, loadIsland]);

  /* ------------------------------------------------------------ 姿 */

  /**
   * 誰として姿を引くか。ログインしていない人は旅人。ログインの途中（`me` を読む前）は決めない——
   * 決めると、キャラクターを持っている人に一瞬だけ旅人の選び直しが出る
   */
  const who = me
    ? `me:${auth.user?.uid ?? "mock"}`
    : down
      ? "down"
      : out && !(mockFlag === null && auth.user)
        ? "out"
        : null;
  useEffect(() => {
    if (!who || who === "out" || own?.who === who) return;
    let alive = true;
    void (async () => {
      const id = api ? await api.character() : null;
      /* 口で引けなかったら、`/me` と同じく住人の名簿をチャンネルで引く */
      const ch = mockFlag === null ? auth.user?.channelId : undefined;
      const known = ch ? RESIDENTS.find((r) => r.channel === ch)?.icon : undefined;
      if (alive) setOwn({ who, id: id ?? known ?? null });
    })();
    return () => {
      alive = false;
    };
  }, [who, own, api, mockFlag, auth.user]);
  /** 本人のキャラクターの絵の id。null は持っていない、undefined はまだ分からない */
  const charId = who === null ? undefined : who === "out" ? null : own?.who === who ? own.id : undefined;
  const look: Look | null =
    charId === undefined ? null : charId ? { kind: "char", id: charId } : { kind: "traveler", n: traveler ?? 1 };
  const lookId = look ? lookKey(look) : null;
  const lookSrc = look ? figureOf(look).src : null;

  const pickTraveler = useCallback((n: number) => {
    saveTraveler(n);
    setTraveler(n);
    setSheet(null);
  }, []);

  /** 送って、返ってきた `me` を映す。断られたら上の帯に1行 */
  const handle = useCallback(
    (r: ActResult) => {
      if (r.me) take(r.me);
      if (!r.ok) {
        if (r.why === "signin") {
          setOut(true);
          setSheet({ id: "signin" });
        } else {
          const m = r.me ?? meNow.current;
          say(r.why === "listing-limit" && m ? listingWord(m) : WHY[r.why]);
        }
      }
      return r;
    },
    [take, say],
  );

  const act = useCallback(
    async (body: ActBody): Promise<ActResult> => {
      if (!api) return { ok: false, why: "signin" };
      setBusy(true);
      try {
        const r = handle(await api.act(body));
        if (r.ok && body.type === "cook.collect") void loadIsland();
        return r;
      } finally {
        setBusy(false);
      }
    },
    [api, handle, loadIsland],
  );

  const trade = useCallback(
    async (body: MarketBody): Promise<ActResult> => {
      if (!api) return { ok: false, why: "signin" };
      setBusy(true);
      try {
        return handle(await api.trade(body));
      } finally {
        setBusy(false);
      }
    },
    [api, handle],
  );

  /* 用事が終わる時刻に1回だけ描き直す（案内の段・吹き出しが「待つ」から「受け取る」に変わる） */
  useEffect(() => {
    if (!me) return;
    const t = now();
    const ends = [me.errand?.endsAt, ...Object.values(me.stoves).map((j) => j?.endsAt)].filter((e): e is number => !!e && e > t);
    if (!ends.length) return;
    const id = window.setTimeout(() => setTick((n) => n + 1), Math.min(...ends) - t + 60);
    return () => window.clearTimeout(id);
  }, [me, now, tick]);

  const step = useMemo(() => (me ? stepOf(me, seenFlags, now()) : null), [me, seenFlags, now, tick]);

  const seen = useCallback((k: "book" | "shop" | "wore") => {
    markSeen(k);
    setSeenFlags(readSeen());
  }, []);

  /* ------------------------------------------------------------ 描き手 */

  useEffect(() => {
    let dead = false;
    let made: Scene | null = null;
    createScene(host.current!, surface.current!, { base: stickBase.current!, knob: stickKnob.current! }, {
      onFocus: (id) => setFocus(id),
      onReady: () => setReady(true),
      onAction: () => runAction.current(),
    })
      .then((s) => {
        if (dead) s.destroy();
        else {
          made = s;
          scene.current = s;
          setTick((n) => n + 1);
        }
      })
      .catch(() => !dead && setBroken(true));
    return () => {
      dead = true;
      made?.destroy();
      scene.current = null;
    };
  }, []);

  const lookRef = useRef(lookId);
  lookRef.current = lookId;
  /* 見本の口のときだけ、確かめる道具に主人公の居場所と読み直しを渡す（本物の口では出さない） */
  useEffect(() => {
    if (mockFlag === null) return;
    const w = window as unknown as { __gameScene?: unknown };
    w.__gameScene = {
      where: () => scene.current?.where() ?? null,
      walkTo: (id: string) => scene.current?.walkTo(id),
      peek: (x: number, y: number, zoom: number) => scene.current?.peek(x, y, zoom),
      look: () => lookRef.current,
      reload: () => loadMe(),
    };
    return () => {
      delete w.__gameScene;
    };
  }, [mockFlag, loadMe]);

  const view = useMemo<SceneView>(
    () => ({
      stoves: Object.fromEntries(
        STOVES.map((s) => {
          const job = me?.stoves[s.id] ?? null;
          const open = me ? s.id in me.stoves : !s.goal || !!island?.open[s.id];
          return [s.id, { open, slug: job?.slug ?? null, endsAt: job?.endsAt ?? null }];
        }),
      ),
      errand: me?.errand ? { endsAt: me.errand.endsAt } : null,
      built: Object.fromEntries(PLOTS.map((p) => [p.id, !!island?.open[p.id]])),
      wear: me?.wear ?? WEAR_DEFAULT,
      skew: skew.current,
      guide: step && !step.at.startsWith("menu:") ? step.at : null,
    }),
    [me, island, step],
  );
  useEffect(() => {
    scene.current?.setView(view);
  }, [view, tick]);
  useEffect(() => {
    scene.current?.setPaused(!!sheet);
  }, [sheet, tick]);
  useEffect(() => {
    if (look) scene.current?.setLook(figureOf(look));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 姿が替わったときだけ置き直す
  }, [lookId, tick]);

  /* ------------------------------------------------------------ 決めるボタン */

  const openSheet = useCallback((id: SheetId, arg?: string) => setSheet({ id, arg }), []);
  const closeSheet = useCallback(() => {
    setSheet(null);
    root.current?.focus({ preventScroll: true });
  }, []);

  /** 遊ぶにはログインが要る板。ログインしていなければ、ログインの板を出す */
  const needMe = useCallback(
    (id: SheetId, arg?: string) => {
      if (me) openSheet(id, arg);
      else if (out) openSheet("signin");
    },
    [me, out, openSheet],
  );

  const action: Action | null = useMemo(() => {
    const s = focus ? spotById(focus) : undefined;
    if (!s) return null;
    switch (s.kind) {
      case "town": {
        const place = PLACES.find((p) => p.id === s.town);
        if (!place) return null;
        return { label: `${place.label}へ`, run: () => onLeave(place.href), tone: "go" };
      }
      case "market":
        return { label: "市場をのぞく", run: () => needMe("market"), tone: "main" };
      case "recipe":
        return { label: "レシピ屋に入る", run: () => needMe("recipe"), tone: "main" };
      case "kitchen":
        return { label: "かまどを見る", run: () => needMe("kitchen"), tone: "main" };
      case "errand":
        return { label: "小鳥に話しかける", run: () => needMe("errand"), tone: "main" };
      case "plot": {
        const pl = PLOTS.find((p) => p.id === s.plot);
        return { label: `${pl?.name ?? ""}を見る`, run: () => openSheet("island", s.plot), tone: "main" };
      }
    }
    return null;
  }, [focus, needMe, onLeave, openSheet]);

  const runAction = useRef<() => void>(() => {});
  runAction.current = () => action?.run();

  /* ------------------------------------------------------------ キー */

  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;

  useEffect(() => {
    root.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      if (sheetRef.current) closeSheet();
      else onClose();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [closeSheet, onClose]);

  /* ログインの板が見えたら、Google の画面の支度を先にしておく（`SignIn.tsx` と同じ） */
  useEffect(() => {
    if (sheet?.id === "signin" && mockFlag === null) void readySignIn().catch(() => {});
  }, [sheet, mockFlag]);

  /* 遊ぶ層を開いたら、ログインしていない人には板を1枚だけ出す（G-86） */
  const askedSignIn = useRef(false);
  useEffect(() => {
    if (out && !askedSignIn.current) {
      askedSignIn.current = true;
      setSheet({ id: "signin" });
    }
  }, [out]);

  const signIn = async () => {
    if (mock.current) {
      mock.current.signIn();
      /* 読み直してから閉じる（閉じた瞬間に、まだ旅人として姿の選び直しが出ないように） */
      await loadMe();
      closeSheet();
      return;
    }
    await auth.signIn();
  };
  /* キャラクターの絵を持っていない人には、はじめの1回だけ姿を選んでもらう（島が見えてから） */
  useEffect(() => {
    if (ready && charId === null && traveler === null && !sheet) setSheet({ id: "look" });
  }, [ready, charId, traveler, sheet]);

  /* 本物のログインから戻ってきたら、板を閉じて読み直す */
  useEffect(() => {
    if (auth.user && sheetRef.current?.id === "signin") setSheet(null);
  }, [auth.user]);

  const play: Play | null = me
    ? {
        me,
        island,
        board,
        now,
        busy,
        act,
        trade,
        say,
        open: openSheet,
        close: closeSheet,
        leave: onLeave,
        loadBoard,
        step,
        seen,
        look: look ?? { kind: "traveler", n: traveler ?? 1 },
      }
    : null;

  /* ------------------------------------------------------------ 画面 */

  const line = toast ?? (down ? WHY.closed : step?.say ?? null);
  const guideSpot = !toast && step && !step.at.startsWith("menu:") ? step.at : null;
  const guideMenu = !toast && step?.at.startsWith("menu:") ? step.at.slice(5) : null;

  return createPortal(
    <div
      className="play"
      ref={root}
      tabIndex={-1}
      role="application"
      aria-label="島のくらし"
      data-ready={ready ? "1" : undefined}
      /* 表紙の島（React の上では親）に、押した・触ったを渡さない */
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onPointerUp={(e) => e.stopPropagation()}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className="play-world" ref={host}>
        <div className="play-surface" ref={surface} />
        <div className="play-stick" ref={stickBase} aria-hidden />
        <div className="play-knob" ref={stickKnob} aria-hidden />
      </div>

      {!ready && (
        <div className="play-wait" aria-live="polite">
          <img src="/tip/bird-fly.webp" alt="" width={120} height={120} />
          <p>{broken ? "この端末では、島を開けませんでした" : "島へ渡っています"}</p>
        </div>
      )}

      <button className="play-exit" onClick={onClose} aria-label="島のくらしを出る">
        <Icon name="close" size={22} />
      </button>

      {me && (
        <button className="play-purse" onClick={() => openSheet("bag")} aria-label="持ち物">
          <Coin n={me.coins} size={18} />
          {me.jewels.n > 0 && <Jewel n={me.jewels.n} size={16} />}
        </button>
      )}

      {line && (
        <div className={toast ? "play-band is-say" : "play-band"} role="status" aria-live="polite">
          <img src="/tip/bird-s.webp" alt="" width={34} height={34} />
          <p>{line}</p>
          {guideSpot && focus !== guideSpot && !sheet && (
            <button className="play-band-go" onClick={() => scene.current?.walkTo(guideSpot)}>
              つれていって
            </button>
          )}
        </div>
      )}

      <nav className="play-menu" aria-label="メニュー">
        {MENU.map((m) => (
          <button
            key={m.id}
            className={guideMenu === m.id ? "play-menu-btn is-guide" : "play-menu-btn"}
            onClick={() =>
              m.id === "island"
                ? openSheet("island")
                : /* ログインしていない旅人は、持たせる代わりに姿を選び直せる */
                  m.id === "wear" && !me && look?.kind === "traveler"
                  ? openSheet("look")
                  : needMe(m.id)
            }
          >
            <img
              className={m.id === "wear" ? "play-menu-look" : undefined}
              src={(m.id === "wear" ? lookSrc : m.img) ?? "/tip/bird-s.webp"}
              alt=""
              width={34}
              height={34}
              draggable={false}
            />
            <span>{m.label}</span>
          </button>
        ))}
      </nav>

      {action && !sheet && (
        <button className={`play-act is-${action.tone}${guideSpot === focus ? " is-guide" : ""}`} onClick={action.run}>
          <span>{action.label}</span>
          {action.tone === "go" && <Icon name="right" size={18} />}
        </button>
      )}

      {sheet?.id === "signin" && (
        <Sheet title="島のくらし" onClose={closeSheet}>
          <div className="g-signin">
            <img className="g-bird" src="/tip/bird-deliver.webp" alt="" width={110} height={110} />
            <p className="g-lead">ログインすると、パンを焼いたり、小鳥におつかいを頼んだりできます</p>
            <SignInWarn />
            <button className="signin-go" onClick={() => void signIn()} disabled={auth.busy}>
              {auth.busy ? "つないでいます…" : "YouTubeでログイン"}
            </button>
          </div>
        </Sheet>
      )}
      {sheet?.id === "island" && <IslandSheet p={{ island, close: closeSheet, leave: onLeave }} focus={sheet.arg} />}
      {play && sheet?.id === "kitchen" && <KitchenSheet p={play} />}
      {play && sheet?.id === "errand" && <ErrandSheet p={play} />}
      {play && sheet?.id === "recipe" && <ShopSheet p={play} />}
      {play && sheet?.id === "market" && <MarketSheet p={play} />}
      {play && sheet?.id === "bag" && <BagSheet p={play} />}
      {play && sheet?.id === "book" && <BookSheet p={play} />}
      {play && sheet?.id === "wear" && <WearSheet p={play} />}
      {sheet?.id === "look" && <LookSheet now={traveler} pick={pickTraveler} />}
      {broken && (
        <div className="play-wait-go">
          <Go onClick={onClose}>表紙にもどる</Go>
        </div>
      )}
    </div>,
    document.body,
  );
}
