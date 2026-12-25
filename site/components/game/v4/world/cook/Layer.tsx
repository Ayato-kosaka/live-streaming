"use client";

/**
 * **コンロの前で起きること。**（VU-104 の表13-3）
 *
 * 押した瞬間に、体・物・音が動く（口の答えは待たない）。することは順の列（`jobs`）に入れ、主人公が台を順に回る。本人が
 * 歩き出したら列は捨てる（押せた合図は、押した時点で済んでいる）。
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { gameSize } from "../../../art";
import { emit } from "../../act/bus";
import { now4 } from "../../clock4";
import { placeOf } from "../../district";
import { goalWay4 } from "../../goal4";
import { pickOf4 } from "../../quest4";
import { dishPic4, foodPic4 } from "../../pics";
import { dishName4, foodName4 } from "../../screens/place/look4";
import { NPCS } from "../../story/script";
import { usePress4 } from "../../ui/press4";
import { Bubble4, RING4, type Dial4 } from "../Bubble4";
import { Pick4, type PickItem4 } from "../Pick4";
import type { PlayProps4 } from "../plays";
import type { Moving4, P4, Stage4 } from "../stage";
import { brName4 } from "../../ui/ItemCell4";
import { Name4, Tell4 } from "../Tell4";
import { atStove4, holdShow4, setAir4, setScene4 } from "../tier4";
import { Floor4, useTick4 } from "../World4";
import { burst4, twinkle4, type Fx4 } from "../fx";
import { keepLast, keepSeen, readLast, readSeen, setDesk } from "./desk";
import { dishes4, soonest4, TREATS4, type Dish4 } from "./pick";
import { CHAR, crumble4, flyArt4, holdUp4, makeRange4, PAN, unveil4, type Range4 } from "./range";
import { BUBBLE_UP, COURT_FAR, EDGE_FAR, GIVER, shelfAt, standAt, stoveAt } from "./spots";
import { cookOf4, heat4, useStoves4, type Cook4, type Cooked4, type StoveFace4 } from "./useStoves4";
import { boughtRows4 } from "../../screens/place/bought4";
import { PickMark4 } from "../../ui/Target4";
import { why4 } from "../../why4";
import "./cook.css";

const ICON = { pot: "/game/fx/ic-pot.webp", turner: "/game/fx/ic-turner.webp", mitt: "/game/fx/ic-mitt.webp", broom: "/game/fx/ic-broom.webp" } as const;
const GOLD = "#ffc21a";
/** 押せたあと、金の輪を見せる長さ（ms） */
const GOLD_MS = 620;
/** 焦げた皿を見つめて肩を落とす近さ（台の足元から。すぐ横に立っているあいだだけ） */
const MOURN = 92;
/** 焦げた皿を、手元で見つめる長さ（ms） */
const GAZE_MS = 760;
const wait = (ms: number) => new Promise<void>((ok) => window.setTimeout(ok, ms));
const foodArts = (dish: string): string[] => Object.keys(recipeBySlugUses(dish)).flatMap((f) => foodPic4(f) ?? []);

type Job = { no: number; what: "pick" | "fire" | "tend" | "take" | "sweep"; dish?: string };
type Say = { text: string; art?: string; ms: number; n: number };
type Got = { n: number; name: string; stars: number; fresh: boolean; ms: number };

/** その料理の材料（選び口・鍋の中の絵）。口の欄から、部品が入れておく */
let USES: Readonly<Record<string, Readonly<Record<string, number>>>> = {};
const recipeBySlugUses = (dish: string) => USES[dish] ?? {};

export default function CookLayer(p: PlayProps4) {
  const c = cookOf4(p.view);
  const open = p.view.hobbies.some((h) => h.id === "cook" && h.open);
  return c && open ? <Court c={c} {...p} /> : null;
}

function Court({ c, view, stage, call, away, route }: PlayProps4 & { c: Cook4 }) {
  USES = useMemo(() => Object.fromEntries(c.recipes.map((r) => [r.id, r.uses])), [c.recipes]);
  const [pick, setPick] = useState<number | null>(null);
  const [say, setSay] = useState<Say | null>(null);
  const [got, setGot] = useState<Got | null>(null);
  /** 押した瞬間に火を見せる台（口の答えを待つあいだ） */
  const [lit, setLit] = useState<Record<number, string>>({});
  const n = useRef(0);
  const tell = useCallback((text: string, o: { art?: string; ms?: number } = {}) => setSay({ text, ms: 2600, ...o, n: ++n.current }), []);
  useEffect(() => {
    if (!say) return;
    const id = window.setTimeout(() => setSay((x) => (x?.n === say.n ? null : x)), say.ms);
    return () => window.clearTimeout(id);
  }, [say]);
  useEffect(() => {
    if (!got) return;
    const id = window.setTimeout(() => setGot((x) => (x?.n === got.n ? null : x)), got.ms);
    return () => window.clearTimeout(id);
  }, [got]);

  /* 印と手の物は、合図が出る前に読んでおく（出た瞬間に、絵の無い泡を見せない） */
  useEffect(() => {
    for (const u of Object.values(ICON)) new Image().src = u;
    void stage.tex(CHAR, 40);
    void stage.tex(PAN, 24);
  }, [stage]);

  /* ------------------------------------------------------------ 台の上の物 */

  const ranges = useRef(new Map<number, Range4>());
  const range = useCallback((no: number) => ranges.current.get(no), []);
  const goldAt = useRef<Record<number, number>>({});
  const near = useCallback((no: number, far = COURT_FAR) => {
    const m = stage.me();
    const s = stoveAt(no);
    return Math.hypot(m.x - s.x, m.y - s.y) < far;
  }, [stage]);

  /* ------------------------------------------------------------ 時計と口 */

  const free = useRef(true);
  /** 頭を抱えているあいだ（終わったら、そのまま肩を落とす） */
  const panicking = useRef(false);
  const onStep = (no: number, g: "hit" | "miss" | "undo") => {
    if (g === "hit") {
      goldAt.current[no] = performance.now();
      range(no)?.hit();
      emit({ id: "sizzle", near: 1 });
    } else if (g === "undo") delete goldAt.current[no];
    else {
      emit({ id: "burnt", near: near(no) ? 1 : 0.4 });
      /* 焦げた瞬間に頭を抱える（歩いているあいだ・ほかの台を回っているあいだは、しない） */
      if (free.current && !stage.me().walking && near(no, 420)) {
        panicking.current = true;
        void stage.body("panic", { to: stoveAt(no) }).done.then(() => (panicking.current = false));
      }
    }
  };
  const st = useStoves4(c, call, (why, op) => tell(why4(op, why)), onStep, {
    away,
    may: (no, sec) => stage.reach(standAt(no)) < sec,
  });
  const faces: StoveFace4[] = st.faces.map((f) => (f.kind === "empty" && lit[f.no] ? { no: f.no, kind: "cook", dish: lit[f.no], live: false, calls: true, wait: false } : f));
  const faceRef = useRef(faces);
  faceRef.current = faces;
  const { peek } = st;

  const count = faces.length;
  useEffect(() => {
    const all = ranges.current;
    for (let no = 1; no <= count; no++) if (!all.has(no)) all.set(no, makeRange4(stage, no));
  }, [stage, count]);
  useEffect(
    () => () => {
      for (const r of ranges.current.values()) r.off();
      ranges.current.clear();
    },
    [stage],
  );
  /* 段を物に写す。鍋の中の材料は、品が替わったときだけ入れ替える */
  const potOf = useRef<Record<number, string>>({});
  useEffect(() => {
    for (const f of faces) {
      const r = range(f.no);
      if (!r) continue;
      if (f.kind === "cook" && potOf.current[f.no] !== f.dish) {
        potOf.current[f.no] = f.dish;
        r.foods(foodArts(f.dish), dishPic4(f.dish));
        /* 開き直した品は、もう鍋に入っている */
        if (!lit[f.no] && !fresh.current.has(f.no)) r.land();
      }
      if (f.kind !== "cook") delete potOf.current[f.no];
    }
  });
  const fresh = useRef(new Set<number>());

  /* 焦げの段が替わる瞬間に、色・煙・揺れ・音を同じに替える */
  const beat = useRef<Record<number, { heat: number; at: number; twice: boolean }>>({});
  const [hot, setHot] = useState<{ no: number; heat: 1 | 2 | 3 } | null>(null);
  const hotRef = useRef(hot);
  useTick4(stage, (_dt, now) => {
    const live: number[] = [];
    for (const f of faceRef.current) {
      const p = peek(f.no);
      const heat = f.kind === "cook" && f.live && !away ? heat4(p.left) : 0;
      range(f.no)?.set({ kind: f.kind, heat, held: p.held || away, done: p.cooked }, f.kind === "ready" || f.kind === "burnt" ? dishPic4(f.dish) : null);
      const b = (beat.current[f.no] ??= { heat: 0, at: 0, twice: false });
      if (!heat) {
        b.heat = 0;
        continue;
      }
      live.push(f.no);
      const step = heat as 1 | 2 | 3;
      const s = stage.toScreen(stoveAt(f.no));
      const pan = Math.max(-1, Math.min(1, (s.x / stage.size().w) * 2 - 1));
      if (b.heat !== heat) {
        /* はじめの合図の音は `useStoves4.ts` の `chime4` が、台の番号の高さで鳴らす */
        if (heat > 1) emit({ id: "warn", step, pan });
        Object.assign(b, { heat, at: now, twice: false });
      } else if (heat === 2 && !b.twice && now - b.at > 220) {
        b.twice = true;
        emit({ id: "warn", step, pan });
      } else if (heat === 3 && now - b.at > 280) {
        b.at = now;
        emit({ id: "warn", step, pan });
      }
    }
    const no = soonest4(live, (x) => peek(x).left);
    const next = no === null ? null : { no, heat: (heat4(peek(no).left) || 1) as 1 | 2 | 3 };
    if (next?.no !== hotRef.current?.no || next?.heat !== hotRef.current?.heat) setHot((hotRef.current = next));
  });
  const warm = !!hot && !away;
  useEffect(() => {
    setAir4("cook", warm);
    return () => setAir4("cook", false);
  }, [warm]);

  /* できあがったとき。中庭が見えていなければ、1行で知らせる（見えていれば、台の上の皿と泡で分かる） */
  const was = useRef<Record<number, string>>({});
  const kinds = faces.map((f) => f.kind).join();
  useEffect(() => {
    for (const f of faceRef.current) {
      const before = was.current[f.no];
      was.current[f.no] = f.kind;
      if (f.kind !== "ready" || before !== "cook") continue;
      emit({ id: "cookDone", slot: f.no, near: near(f.no) ? 1 : 0.4 });
      /* 見えていないときの知らせは、島で待っている受け取り（`due4.ts`）がほかの受け取りと1枚にまとめて言う */
      if (stage.inView(stoveAt(f.no), -10)) burst4(stage, { x: stoveAt(f.no).x, y: shelfAt(f.no).y - 16 }, { n: 10, color: 0xfff0b0, r: 34 });
    }
  }, [kinds, stage, near]);

  /* 島クエストで台が増えた: 布が舞い上がって外れる（中庭が見えたときに1度だけ） */
  const seen = useRef(-1);
  useTick4(stage, () => {
    if (seen.current < 0) seen.current = readSeen();
    if (away || c.stoves <= seen.current) return;
    if (!seen.current) return keepSeen((seen.current = c.stoves));
    if (!stage.inView(stoveAt(c.stoves), -20)) return;
    for (let no = seen.current + 1; no <= c.stoves; no++) unveil4(stage, no);
    keepSeen((seen.current = c.stoves));
    tell("コンロが増えました", { ms: 3200 });
    emit({ id: "clear", rare: true });
  });

  /* ------------------------------------------------------------ すること（主人公が順に回る） */

  const jobs = useRef<Job[]>([]);
  /** いましていること（2度押しても、同じ皿を2回取りに行かない） */
  const doing = useRef<Job | null>(null);
  const names = view.travel?.names?.foods;
  /** 手元（皿を受ける所） */
  const hands = useCallback((): P4 => {
    const m = stage.me();
    return { x: m.x, y: m.y - 66 };
  }, [stage]);
  /** 肩を落としたときの手元（皿を見つめる所） */
  const lap = useCallback((): P4 => {
    const m = stage.me();
    return { x: m.x, y: m.y - 24 };
  }, [stage]);

  /* 焦げた皿の横に立っているあいだは、片づけるまで肩を落としている（頭を抱えたすぐあとに、笑った顔で立っていた）。
     歩く・ほかの台の用事・選び口・会話が始まったら、やめる */
  const mourn = useRef<Moving4 | null>(null);
  useTick4(stage, () => {
    const on = free.current && !panicking.current && !live.current.away && pickRef.current === null && !stage.me().walking && faceRef.current.some((f) => f.kind === "burnt" && near(f.no, MOURN));
    if (on && !mourn.current) {
      const m = (mourn.current = stage.body("down", { ms: Infinity }));
      void m.done.then(() => mourn.current === m && (mourn.current = null));
    } else if (!on && mourn.current && free.current) mourn.current.stop();
  });

  /** 見せ場のあいだ、知らせとコインの +N を待たせる（口の答えより前に始める。答えと同時に札が出る） */
  const shows = useRef(new Set<() => void>());
  const hush = useCallback(() => {
    const off = holdShow4();
    const end = () => {
      shows.current.delete(end);
      off();
    };
    shows.current.add(end);
    return end;
  }, []);
  /** 掲げた皿のまわりの光（掲げ終わったら消す。残すと、立ち去ったあとも星が島に浮いている） */
  const glow = useRef<Fx4 | null>(null);

  const give = async (foods: Record<string, number>, line: string, art?: string) => {
    tell(line, { art, ms: 3600 });
    emit({ id: "get" });
    const arts = Object.keys(foods).flatMap((f) => foodPic4(f) ?? []);
    await Promise.all(arts.slice(0, 5).map((u, i) => flyArt4(stage, u, { ...GIVER }, () => ({ x: stage.me().x, y: stage.me().y - 34 }), { h: 24, s: 0.55, wait: i * 0.11 })));
    emit({ id: "bag" });
  };

  const DO: Record<Job["what"], (j: Job) => Promise<void>> = {
    async pick(j) {
      stage.face(stoveAt(j.no));
      if (faceRef.current.find((f) => f.no === j.no)?.kind === "empty") setPick(j.no);
    },
    async fire(j) {
      const arts = foodArts(j.dish!);
      const r = range(j.no);
      let landed = false;
      const land = () => {
        if (landed) return;
        landed = true;
        r?.land();
        emit({ id: "cookStart", slot: j.no });
      };
      const pot = shelfAt(j.no);
      const m = stage.body("toss", { to: { x: pot.x, y: pot.y - 6 }, art: arts.length ? arts : null, ms: 520, onLand: land });
      await Promise.race([m.done, wait(560)]);
      window.setTimeout(land, 260);
      if (stage.me().walking) return;
      await wait(120);
      r?.lend(0.8);
      const s = stage.body("swing", { to: stoveAt(j.no), hold: "pan", art: arts[0] ?? null, ms: 800 });
      await Promise.race([s.done, wait(820)]);
      r?.lend(0);
    },
    async tend(j) {
      const s = stage.body("swing", { to: stoveAt(j.no), hold: "turner" });
      await Promise.race([s.done, wait(jobs.current.length ? 480 : 900)]);
    },
    async take(j) {
      const r = range(j.no);
      stage.face(stoveAt(j.no));
      r?.hop();
      emit({ id: "plate" });
      const face = faceRef.current.find((f) => f.no === j.no);
      const art = face && face.kind !== "empty" ? dishPic4(face.dish) : null;
      const show = hush();
      const x = await st.collect(j.no);
      if (x) await serve(j.no, x, art, show);
      else {
        show();
        /* 受け取れなかった（電波が切れた）: 皿は台に残り、体が肩を落とす。わけは上の1行 */
        r?.hop();
        const m = stage.body("down", { ms: 700 });
        await Promise.race([m.done, wait(700)]);
      }
    },
    async sweep(j) {
      stage.face(stoveAt(j.no));
      /* 肩を落としたまま（片づけは、掲げない）。炭の皿が手元へ来て、見つめる → 崩れる */
      const show = hush();
      const sad = stage.body("down", { ms: Infinity });
      const x = await st.collect(j.no);
      if (!x) {
        await wait(400);
        sad.stop();
        return show();
      }
      emit({ id: "clear" });
      await flyArt4(stage, CHAR, shelfAt(j.no), lap, { h: 24, s: 0.36, up: 20, meet: true });
      const still = !stage.me().walking;
      const look = still ? stage.body("down", { hold: "plate", art: CHAR, ms: Infinity }) : null;
      if (look) await Promise.race([look.done, wait(GAZE_MS)]);
      look?.drop();
      emit({ id: "crumble" });
      crumble4(stage, lap());
      await wait(420);
      if (x.back) await give(x.back, "宿の人が、材料をくれました", gameSize(NPCS.chef.art)?.src);
      else await wait(520);
      look?.stop();
      show();
    },
  };

  /** 皿が弧で飛び、受けて掲げる。星が1つずつ */
  const serve = async (no: number, x: Cooked4, art: string | null, show: () => void) => {
    /* はじめて作れた皿は、見せ終わるまで場面にする（すぐに思い出の札が出て、1.5秒で皿が隠れていた） */
    if (x.first && setScene4("cook", true)) window.setTimeout(() => setScene4("cook", false), 3400);
    if (art) await flyArt4(stage, art, shelfAt(no), hands, { h: 30, s: 0.4 });
    const long = x.first;
    const back = long ? stage.shot({ at: () => ({ x: stage.me().x, y: stage.me().y - 44 }), zoom: 1.5, ms: 260 }) : null;
    const ms = long ? 2400 : 1700;
    setGot({ n: ++n.current, name: dishName4(x.dish), stars: x.star ?? 0, fresh: x.first, ms });
    window.setTimeout(show, ms + 120);
    const m = stage.body("lift", { hold: "plate", art, ms: long ? 1900 : 1500 });
    burst4(stage, { x: stage.me().x, y: stage.me().y - 78 }, { n: long ? 14 : 7, color: 0xffe08a, r: long ? 56 : 36 });
    if (long) {
      /* 皿の左右で光らせる（上は、料理の名前と星に重なる） */
      const g = (glow.current = twinkle4(stage, { x: stage.me().x, y: stage.me().y - 50 }, { w: 104, h: 44, gap: 24 }));
      void m.done.then(() => g.off());
    }
    await Promise.race([m.done, wait(long ? 1900 : 700)]);
    back?.(320);
    if (x.treat) {
      const t = TREATS4[Math.max(0, Math.round(x.treat.n / 3) - 1) % TREATS4.length];
      void give(x.treat.items, t.text, gameSize(NPCS[t.who].art)?.src);
    }
  };

  const live = useRef({ DO, away });
  live.current = { DO, away };
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      setScene4("cook", false);
      glow.current?.off();
      for (const end of [...shows.current]) end();
    };
  }, []);
  const run = useCallback(async () => {
    if (!free.current) return;
    free.current = false;
    try {
      while (jobs.current.length && !gone.current) {
        const j = (doing.current = jobs.current.shift()!);
        const at = standAt(j.no);
        const m = stage.me();
        const there = Math.hypot(m.x - at.x, (m.y - at.y) * 1.4) < 16 || (await stage.goTo(at)) || (!stage.me().walking && near(j.no, 86));
        if (gone.current) return;
        if (!there) {
          /* 本人が歩き出した。火にかけた品は、材料が入ったことにする */
          for (const k of [j, ...jobs.current]) if (k.what === "fire") range(k.no)?.land();
          jobs.current = [];
          break;
        }
        await live.current.DO[j.what](j);
      }
    } finally {
      doing.current = null;
      free.current = true;
    }
  }, [stage, near, range]);
  const add = useCallback(
    (j: Job, first = false) => {
      if ([doing.current, ...jobs.current].some((x) => x?.no === j.no && x.what === j.what)) return;
      if (first) jobs.current.unshift(j);
      else jobs.current.push(j);
      void run();
    },
    [run],
  );

  /** 台を押した。いまの段で、することが決まる */
  const press = useCallback(
    (no: number) => {
      const f = faceRef.current.find((x) => x.no === no);
      if (!f || live.current.away) return;
      if (f.kind === "cook") {
        if (f.live && tapRef.current(no)) {
          add({ no, what: "tend" }, true);
          /* 料理を選んでいる途中だった: 火を見たら、選んでいた台へ戻って続きを開く */
          const back = pickRef.current;
          if (back !== null) {
            setPick(null);
            add({ no: back, what: "pick" });
          }
          return;
        }
        /* まだ煮えている。押したことは、鍋が跳ねて返す */
        return;
      }
      emit({ id: "press" });
      if (f.kind === "ready") return add({ no, what: "take" });
      if (f.kind === "burnt") return add({ no, what: "sweep" });
      /* 選び口は、台が見えていれば、歩きながら開く */
      if (free.current && stage.reach(standAt(no)) < 1.6 && stage.inView(stoveAt(no))) {
        setPick(no);
        void stage.goTo(standAt(no)).then((ok) => ok && stage.face(stoveAt(no)));
      } else add({ no, what: "pick" });
    },
    [add, stage],
  );
  const pickRef = useRef(pick);
  pickRef.current = pick;
  const tapRef = useRef(st.tap);
  tapRef.current = st.tap;
  const seenCourt = useCallback(() => !live.current.away && stage.inView(stoveAt(1), -10), [stage]);
  useEffect(() => setDesk({ faces, press, seen: seenCourt }));

  /** 火を見る: いちばん先に焦げる台 */
  const see = useCallback(() => {
    const h = hotRef.current;
    if (h) press(h.no);
  }, [press]);
  /* 決めるキーも同じ（遊び場や住人のほうを向いていても、火が先） */
  useEffect(() => {
    if (!warm) return;
    const key = (e: KeyboardEvent) => {
      if (e.repeat || (e.code !== "Enter" && e.code !== "Space")) return;
      if (e.target instanceof HTMLElement && e.target.closest("button, a, input, textarea, [role=option]")) return;
      e.preventDefault();
      e.stopPropagation();
      see();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [warm, see]);

  /* ------------------------------------------------------------ 選び口 */

  useEffect(() => {
    if (away) setPick(null);
  }, [away]);
  const bought = useMemo(() => (pick === null ? [] : boughtRows4(view, "recipe", now4(), () => setPick(null))), [pick, view]);
  const list = useMemo(() => (pick === null ? null : dishes4(view, c, readLast(), (id) => !!dishPic4(id), bought)), [pick, view, c, bought]);
  const [sel, setSel] = useState<string | null>(null);
  const none = !!list && !list.items.length;
  useEffect(() => {
    if (!none) return;
    setPick(null);
    tell("レシピ屋で、レシピを買ってみよう");
  }, [none, tell]);
  const start = (no: number, d: Dish4) => {
    setPick(null);
    if (!d.can) {
      keepLast(d.id);
      if (!d.lack) return;
      /* 押したら、すぐ歩き出す。道の印は、材料がそろうまで続く（`errand4.ts`。止まっても「自動で歩く」で続けられる） */
      const way = goalWay4(d.lack.goal, view, stage.me());
      const at = way && "at" in way ? way.at : placeOf(d.lack.goal.place)?.at;
      route(d.lack.goal);
      if (at) void stage.goTo({ x: at[0], y: at[1] });
      return;
    }
    keepLast(d.id);
    fresh.current.add(no);
    setLit((x) => ({ ...x, [no]: d.id }));
    add({ no, what: "fire", dish: d.id });
    void st.start(no, d.id).then(() => {
      setLit((x) => {
        const { [no]: _, ...rest } = x;
        return rest;
      });
      window.setTimeout(() => fresh.current.delete(no), 3000);
    });
  };
  const cur = list?.items.find((x) => x.id === sel) ?? null;
  const items: PickItem4[] = (list?.items ?? []).map((d) => ({ id: d.id, art: dishPic4(d.id) ?? undefined, label: dishName4(d.id), line: d.soon ? `${dishName4(d.id)} — ${d.soon}` : d.lack && d.lack.goal.place !== "gather" ? `${foodName4(d.lack.food, names)}は、旅先で手に入ります` : dishName4(d.id), dim: !d.can, mark: <PickMark4 p={pickOf4(view, "cook", `d:${d.id}`)} /> }));

  /* ------------------------------------------------------------ 描く */

  const first = view.intro?.step?.ev === "cook";
  const cue = warm && hot ? (first ? "フライ返しの印を、押してください" : hot.heat === 3 ? "焦げてしまいそうです" : "火が強くなっています") : null;
  const hotFace = hot ? faces.find((f) => f.no === hot.no) : null;
  return (
    <>
      <Bubbles stage={stage} faces={faces} hot={warm ? hot : null} away={away} pick={pick} quiet={!!got} peek={peek} goldAt={goldAt} press={press} near={near} />
      {/* 火の合図のあいだは、選び口を引っ込めて「火を見る」に替える（選び口が、急ぐ火を覆っていた） */}
      {pick !== null && list?.items.length && !cue ? (
        <>
          <Look stage={stage} no={pick} foods={cur?.can ? cur.need.map((x) => x.food) : []} />
          {cur?.need.length ? (
            <ul className="ck-need" aria-label={`${dishName4(cur.id)}の材料`}>
              {cur.need.map((x) => {
                const lack = x.n - x.have;
                const art = foodPic4(x.food);
                return (
                  <li key={x.food} data-short={lack > 0 ? "" : undefined} aria-label={`${foodName4(x.food, names)} ${lack > 0 ? `あと${lack}こ` : `${x.n}こ`}`}>
                    {art ? <img src={art} alt="" width={27} height={27} draggable={false} /> : null}
                    <b>{lack > 0 ? `あと${lack}こ` : `×${x.n}`}</b>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <Pick4
            key={pick}
            title="作る料理をえらぶ"
            items={items}
            first={sel && list.items.some((x) => x.id === sel) ? sel : list.first}
            onSelect={setSel}
            act={(id) => {
              const d = list.items.find((x) => x.id === id);
              return !d ? null : d.can ? "火にかける" : d.soon ? (bought.find((b) => b.id === id)?.go.word ?? null) : !d.lack ? null : d.lack.goal.place !== "gather" ? `${placeOf(d.lack.goal.place)?.name ?? "乗り場"}へ行く` : d.lead && !d.lead.any ? `${foodName4(d.lead.food, names)}を${d.lead.verb}` : "食材を採りに行く";
            }}
            to={(id) => {
              const d = list.items.find((x) => x.id === id);
              return d && !d.can ? (d.lack?.goal.place ?? null) : null;
            }}
            onPick={(id) => {
              const d = list.items.find((x) => x.id === id);
              /* 買って、まだ受け取っていない料理: その物語を追う形にして閉じる（左上の札が次にすることを出す） */
              if (d?.soon) bought.find((b) => b.id === id)?.go.run();
              else if (d) start(pick, d);
            }}
            onClose={() => setPick(null)}
          />
        </>
      ) : null}
      {cue ? (
        <>
          <Tell4 key="hot" text={cue} art={(hotFace?.kind === "cook" && dishPic4(hotFace.dish)) || undefined} tone={hot!.heat === 1 ? "plain" : "hot"} onPress={see} />
          <See heat={hot!.heat} onPress={see} />
        </>
      ) : say && !away ? (
        <Tell4 key={say.n} text={say.text} art={say.art} />
      ) : null}
      {got && !away ? (
        <Over stage={stage}>
          <Name4 key={got.n} name={brName4(got.name)} stars={got.stars} fresh={got.fresh} />
        </Over>
      ) : null}
    </>
  );
}

/** 合図のあいだだけ、いつもの決めるボタンの場所に出る「火を見る」（向いている遊び場が無くても押せる。親指の届く所） */
function See({ heat, onPress }: { heat: 1 | 2 | 3; onPress: () => void }) {
  const b = usePress4(onPress);
  return (
    <button type="button" className="play-act is-main ck-see" data-heat={heat} data-quick4="" {...b}>
      <img src={ICON.turner} alt="" width={26} height={26} draggable={false} />
      <span>火を見る</span>
    </button>
  );
}

/** 台の泡（合図・時計・できた・空き）と、台そのものを押せる広さ */
function Bubbles({
  stage,
  faces,
  hot,
  away,
  pick,
  quiet,
  peek,
  goldAt,
  press,
  near,
}: {
  stage: Stage4;
  faces: readonly StoveFace4[];
  hot: { no: number; heat: number } | null;
  away: boolean;
  pick: number | null;
  /** 皿を掲げているあいだ。火の合図のほかの泡を引っ込めて、皿と名前だけを見せる */
  quiet: boolean;
  peek: ReturnType<typeof useStoves4>["peek"];
  goldAt: React.RefObject<Record<number, number>>;
  press: (no: number) => void;
  near: (no: number, far?: number) => boolean;
}) {
  const rankOf = (f: StoveFace4) => (f.no === hot?.no ? 9 : f.kind === "cook" && f.live ? 8 : f.kind === "ready" || f.kind === "burnt" ? 3 : f.kind === "cook" ? 2 : 1);
  /** 泡の置き場。重なる泡は、後まわしの泡をずらす（合図の出ている泡は動かさない） */
  const spots = useRef<Record<number, P4 & { dx: number; dy: number; under: boolean }>>({});
  const at = (no: number) => (spots.current[no] ??= { ...stoveAt(no), dx: 0, dy: 0, under: false });
  /**
   * 火の合図が出ているあいだは、火の泡だけにする（受け取る・片づける・空きは、待っていても無くならない）。印が4つ並ぶと、
   * どれを急ぐのか分からなかった。煮えている台の時計は、見えている台だけ残す
   */
  const hush = (f: StoveFace4) => !!hot && f.kind !== "cook";
  const live = useRef({ faces, rankOf, hush, top: hot?.no ?? 0 });
  live.current = { faces, rankOf, hush, top: hot?.no ?? 0 };
  const last = useRef(0);
  /** 前に立っている台（この台の泡だけ大きくする。隣の台の泡が、主人公の手元に被らない） */
  const [front, setFront] = useState(0);
  const frontRef = useRef(0);
  /* 皿を受け取ると台は空くが、掲げ終わるまでは続ける（通りかかった住人が、掲げた皿の前に濃く出ていた） */
  const watch = !!front && !away && (quiet || faces.some((f) => f.no === front && f.kind !== "empty"));
  useEffect(() => {
    atStove4(watch);
    return () => atStove4(false);
  }, [watch]);
  /** 煮えているあいだに、つぎに使える台（見えている空きが無いときだけ、いちばん近い1台を画面のふちで指す） */
  const [idle, setIdle] = useState(0);
  const idleRef = useRef(0);
  useTick4(stage, (dt, now, lite) => {
    if (now - last.current > (lite ? 180 : 90)) {
      last.current = now;
      const m = stage.me();
      const at1 = live.current.faces.find((x) => {
        const a = standAt(x.no);
        return Math.hypot(m.x - a.x, m.y - a.y) < 34;
      });
      if ((at1?.no ?? 0) !== frontRef.current) setFront((frontRef.current = at1?.no ?? 0));
      let to = 0;
      /* 受け取る皿・片づける皿があるうちは、空きより先にそちら（ふちの印を増やさない） */
      if (at1 && live.current.faces.some((x) => x.kind === "cook") && !live.current.faces.some((x) => x.kind === "ready" || x.kind === "burnt")) {
        const free = live.current.faces.filter((x) => x.kind === "empty");
        if (free.length && !free.some((x) => x.no !== at1.no && !stage.edge({ x: stoveAt(x.no).x, y: stoveAt(x.no).y - BUBBLE_UP }).out))
          to = free.map((x) => ({ no: x.no, d: Math.hypot(stoveAt(x.no).x - m.x, stoveAt(x.no).y - m.y) })).sort((a, b) => a.d - b.d)[0].no;
      }
      if (to !== idleRef.current) setIdle((idleRef.current = to));
      const k = 1 / stage.scale();
      const f = stage.safe();
      /* 主人公の顔には重ねない（横にしたスマホは、上のふちが顔の高さに来る） */
      const head = stage.toScreen({ x: m.x, y: m.y - 44 });
      const kept: { x: number; y: number; r: number }[] = [{ x: head.x, y: head.y, r: 15 * stage.scale() }];
      for (const x of live.current.faces.filter((y) => !live.current.hush(y)).sort((a, b) => live.current.rankOf(b) - live.current.rankOf(a) || Number(b.no === frontRef.current) - Number(a.no === frontRef.current))) {
        const s = stoveAt(x.no);
        const p = at(x.no);
        let best: { dx: number; dy: number; x: number; y: number; r: number; hit: number } | null = null;
        for (const [ox, oy] of SHIFT) {
          const e = stage.edge({ x: s.x + ox * k, y: s.y - BUBBLE_UP + oy * k });
          /* 空いた台の泡は画面の外では出さないので、重なりを避けて外へ逃がすと、押せる泡が消える */
          if (e.out && x.kind === "empty" && x.no !== idleRef.current) continue;
          const r = x.no === live.current.top ? 35 : e.out ? 24 : x.no === frontRef.current && !live.current.top ? 33 : 19;
          const px = e.out ? e.x : Math.max(f.x0, Math.min(f.x1, e.x));
          const py = e.out ? e.y : Math.max(f.y0, Math.min(f.y1, e.y));
          const hit = kept.reduce((m, q) => Math.max(m, q.r + r + 2 - Math.hypot(q.x - px, q.y - py)), 0);
          if (!best || hit < best.hit) best = { dx: ox * k, dy: oy * k, x: px, y: py, r, hit };
          if (hit <= 0) break;
        }
        /* どこへずらしても重なる空きの泡は、出さない（同じ「料理する」が2つ重なり、押したほうと別の台へ歩いた。台そのものは押せる） */
        p.under = x.kind === "empty" && x.no !== frontRef.current && !!best && best.hit > 6;
        if (best && !p.under) {
          kept.push(best);
          p.dx = best.dx;
          p.dy = best.dy;
        }
      }
    }
    for (const x of live.current.faces) {
      const s = stoveAt(x.no);
      const p = at(x.no);
      const q = Math.min(1, dt * 12);
      p.x += (s.x + p.dx - p.x) * q;
      p.y += (s.y + p.dy - p.y) * q;
    }
  });
  if (away) return null;
  return (
    <>
      {faces.map((f) => {
        const live1 = f.kind === "cook" && f.live;
        const icon = live1 ? ICON.turner : f.kind === "ready" ? ICON.mitt : f.kind === "burnt" ? ICON.broom : f.kind === "empty" ? ICON.pot : undefined;
        const label = live1 ? "火を見る" : f.kind === "ready" ? "料理を受け取る" : f.kind === "burnt" ? "焦げた皿を片づける" : f.kind === "empty" ? "料理する" : "煮えています";
        return (
          <Bubble4
            key={f.no}
            stage={stage}
            at={at(f.no)}
            up={BUBBLE_UP}
            label={label}
            /* 合図の泡は、選び口が出ていても押せる（選び口の外を押す面より前） */
            rank={rankOf(f)}
            near={f.no === front && !hot ? Infinity : 0}
            top={f.no === hot?.no}
            quick={live1}
            edge={hot ? live1 : f.kind !== "empty" || f.no === idle}
            onPress={() => press(f.no)}
            art={icon ?? (f.kind === "cook" ? dishPic4(f.dish) ?? ICON.pot : undefined)}
            dial={(): Dial4 => {
              if (pick === f.no || (pick !== null && f.kind === "empty") || (quiet && !live1) || hush(f)) return { off: true };
              const gold = goldAt.current[f.no];
              if (gold && performance.now() - gold < GOLD_MS) return { ring: 1, color: GOLD };
              if (f.kind === "empty") return { off: at(f.no).under };
              const p = peek(f.no);
              if (live1 && p.left >= 0) {
                const h = heat4(p.left);
                return { ring: p.left, color: h === 1 ? RING4.good : h === 2 ? RING4.hurry : RING4.bad, shake: h === 1 ? 0 : h === 2 ? 0.35 : 1 };
              }
              /* 遠くに居るあいだは、ふちに出さない（とろ火で待っている・できた皿は無くならない） */
              const off = !near(f.no, EDGE_FAR);
              return f.kind === "cook" ? { pie: p.held ? Math.min(0.94, p.pie) : p.pie, off } : { off };
            }}
          />
        );
      })}
      <Floor4>{faces.map((f) => (f.kind === "cook" && !f.live ? null : <Touch key={f.no} stage={stage} no={f.no} live={f.kind === "cook"} press={press} />))}</Floor4>
    </>
  );
}
/** 重なったときに試す、泡のずらし（px。近い順） */
const SHIFT: readonly (readonly [number, number])[] = [[0, 0], [0, -40], [0, 40], [-46, 0], [46, 0], [-34, -34], [34, -34], [0, -72], [0, 72], [-84, 0], [84, 0], [0, -120], [0, 120], [-150, 0], [150, 0], [0, -190], [0, 190]];

/** 台そのものを押せる広さ（泡と同じ働き。読み上げは泡に任せる） */
function Touch({ stage, no, live, press }: { stage: Stage4; no: number; /** 火の合図が出ている（出た合図をすぐ押す） */ live: boolean; press: (no: number) => void }) {
  const el = useRef<HTMLButtonElement>(null);
  const b = usePress4(() => press(no));
  const was = useRef("");
  useTick4(stage, () => {
    const e = el.current;
    if (!e) return;
    const s = stoveAt(no);
    const a = stage.toScreen({ x: s.x - 27, y: s.y - 62 });
    const k = stage.scale();
    /* 動いたときだけ書く（6台ぶん、毎コマ書くと軽い端末で重い） */
    const next = `${a.x.toFixed(0)} ${a.y.toFixed(0)} ${k.toFixed(2)}`;
    if (next === was.current) return;
    was.current = next;
    e.style.transform = `translate3d(${a.x.toFixed(0)}px, ${a.y.toFixed(0)}px, 0)`;
    e.style.width = `${(54 * k).toFixed(0)}px`;
    e.style.height = `${(64 * k).toFixed(0)}px`;
  });
  return <button ref={el} type="button" className="ck-touch" tabIndex={-1} aria-hidden="true" data-quick4={live ? "" : undefined} {...b} />;
}

/** 名前の1行の、いちばん広い幅（字の大きさ 25px で10字。これより長い名前は2行に折る。1行のままだと、後ろの人や右の丸いボタンに掛かった） */
const NAME_W = 250;
/** 掲げた皿の上のふち（主人公の足元からの高さ） */
const PLATE_UP = 90;
/**
 * **できた皿の名前と星。主人公の頭のまん中の上に出す**（横にずらすと、後ろの人やボタンに重なった）。画面の端と、上の帯・右のメニューを
 * 避ける。避ける広さは、箱ではなく、いま出ている字の幅と背で測る
 */
function Over({ stage, children }: { stage: Stage4; children: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const room = useRef(NAME_W);
  useTick4(stage, () => {
    const e = el.current;
    if (!e) return;
    const m = stage.me();
    const s = stage.toScreen({ x: m.x, y: m.y - PLATE_UP });
    const { w } = stage.size();
    const safe = stage.safe();
    const max = Math.min(NAME_W, w - 24);
    if (max !== room.current) e.style.setProperty("--ck-w", `${(room.current = max)}px`);
    const text = e.querySelector<HTMLElement>(".w4-name-1 > b");
    const half = (text?.offsetWidth ?? max) / 2;
    const tall = e.querySelector<HTMLElement>(".w4-name")?.offsetHeight ?? 90;
    let x = Math.max(half + 8, Math.min(w - half - 8, s.x));
    /* 帯の下に、名前と星と皿が縦に並ぶ高さまで、画をすこし上へ寄せる（前は、名前が掲げた皿の真上に乗っていた） */
    stage.lean({ x: m.x, top: m.y - PLATE_UP - (tall + 6) / stage.scale(), w: 40 });
    /* 字の下のふちが、掲げた皿の上に来る。上は、帯の下まで */
    const y0 = Math.max(safe.y0, 0) + tall;
    let y = Math.max(y0, s.y);
    /* 横にしたスマホは、頭の上に名前の入る高さが無い。掲げた皿と顔に重ねず、体の横に出す */
    if (s.y < y0 - 10) {
      const side = 26 * stage.scale();
      const right = s.x + side + half * 2 <= w - 6;
      const over = right ? s.x + side + half : s.x - side - half;
      if (over - half >= 6) {
        x = over;
        y = Math.max(y0, stage.toScreen({ x: m.x, y: m.y - 40 }).y);
      }
    }
    e.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  });
  useEffect(() => () => stage.lean(null), [stage]);
  return (
    <div ref={el} className="ck-over">
      {children}
    </div>
  );
}

/** 選んでいるあいだ: カメラが台へ寄り、選んだ料理の材料を、主人公が手元に出す */
function Look({ stage, no, foods }: { stage: Stage4; no: number; foods: readonly string[] }) {
  useEffect(() => {
    const s = stoveAt(no);
    const a = standAt(no);
    return stage.shot({ at: { x: (s.x + a.x) / 2, y: s.y - 34 }, zoom: 1.12, fy: 0.4, ms: 320, hud: true });
  }, [stage, no]);
  const key = foods.join();
  useEffect(() => {
    if (!key) return;
    const urls = key.split(",").flatMap((f) => foodPic4(f) ?? []).slice(0, 5);
    const offs = urls.map((u, i) => holdUp4(stage, u, no, i, urls.length));
    return () => offs.forEach((f) => f());
  }, [stage, no, key]);
  return null;
}
