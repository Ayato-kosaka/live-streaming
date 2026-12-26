"use client";

/**
 * **通りの店と、その気配。**（VU-103 の段1〜5・10・11 と、レシピを開いたときの看板）
 *
 * 毎コマ、主人公のまわりの店だけを見て、開いた店の気配（匂いの帯・音・灯り）を起こす。開いている店の並びも残り時間も、字では
 * どこにも出さない。入ってからは `Meal.tsx`、のぞくのは `Peek.tsx`
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { emit } from "../../act/bus";
import { now4 } from "../../clock4";
import { CARTS4, DECK4, EATS4, SHOPS4, STOVES4 } from "../../district";
import { Buffs4, type Buff4 } from "../../screens/place/buffs4";
import { Cost4, whyPlace4 } from "../../screens/place/facility4";
import { eateryOf } from "../../screens/place/fields4";
import { pickOf4 } from "../../quest4";
import { Ph4 } from "../../ui/phrase4";
import { usePress4 } from "../../ui/press4";
import { PickMark4 } from "../../ui/Target4";
import { scent4 } from "../fx";
import type { View4 } from "../../api4";
import type { Dish4 } from "../../screens/place/fields4";
import type { PlayProps4 } from "../plays";
import type { P4 } from "../stage";
import { mayScent4, setAir4, setScene4 } from "../tier4";
import { Weary4 } from "../Weary4";
import { Floor4, useTick4 } from "../World4";
import { boardFit4 } from "./fit";
import { gossip4, streetAt4 } from "./hear";
import Meal from "./Meal";
import Peek from "./Peek";
import { post4 } from "./post";
import { roadTo4, warmRoad4 } from "./road";
import { mark4, stall4, type Sign4, type Stall4 } from "./shop";
import { doing4, held4, openOf4, rise4, settle4, shopsOf4, waiting4, type Open4 } from "./store";
import { AIR4, callOf4, DISH4, look4, signAt4, SMELL4 } from "./table";
import "./gourmet.css";

const RANK = { common: 0, uncommon: 1, rare: 2 } as const;
/** もう見つけた店・もう振り向いた店（同じ席では1度だけ。引きへ戻って降り直しても、覚えている） */
const found = new Set<string>();
const turned = new Set<string>();
/** のぞき終えた店（1回の出現ごと）。何の店かもう分かっているので、匂いでは呼び直さない。灯りと看板は、そのまま残す */
const peeked = new Set<string>();
const known = (o: Open4) => !o.own && peeked.has(o.key);
/** 住人がひとこと言った通りと、その時刻（ms。同じ通りで続けて言わない） */
const spoke = new Map<string, number>();
const SPOKE_GAP = 150_000;
/** さっき聞いたひとこと（同じ字を、続けて聞かせない） */
let heard = "";
/** 店と屋台の置き場 */
const SITES = [...SHOPS4, ...CARTS4];
/** 持っている料理（新しく増えた分の看板に、色がつく場面を出す。はじめて読んだときは控えるだけ） */
let owned: Set<string> | null = null;

const dist = (a: P4, b: readonly [number, number]) => Math.hypot(a.x - b[0], a.y - b[1]);
/** 道の点の、主人公の手前 `gap` から `len` ぶんだけ（はじめが店の側） */
function tail(pts: readonly P4[], gap: number, len: number): P4[] {
  const out: P4[] = [];
  let d = 0;
  for (let i = pts.length - 1; i > 0; i--) {
    const [a, b] = [pts[i], pts[i - 1]];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const at = (x: number) => ({ x: a.x + ((b.x - a.x) * x) / l, y: a.y + ((b.y - a.y) * x) / l });
    if (d + l > gap && !out.length) out.push(at(Math.max(0, gap - d)));
    if (d + l > gap + len) {
      out.push(at(gap + len - d));
      break;
    }
    if (out.length) out.push(b);
    d += l;
  }
  return out.reverse();
}

/** ほかの用事（塔の扉・コンロ）の前に立っているか。そこでは、店の正面へ画を寄せない（`d` は、店の扉までの遠さ） */
const elsewhere = (me: P4, d: number) => [DECK4, ...STOVES4].some((p) => dist(me, p) < Math.min(72, d));

/**
 * 「使ってよい広さ」（`stage.safe`）の上のふちは、元気の札の下のふちから 80px 空けてある（丸いボタンの名前をよける 34 と 46）。
 * 店の日よけは、元気の札のすぐ下に出ていれば見える（px）
 */
const BAND_GAP = 84;
/** 右下に並ぶ、島のボタン（`Isle4.tsx`） */
const BTNS = ".play-act, .play-auto, .play-side";
/** 店の絵の背のうち、日よけの上のふちまで（扉・窓・日よけが、この下にそろう） */
const EAVE = 0.56;

/** `dish` は入れる店の料理（依頼・効く名所の印）、`cost` は入ると使うスタミナ */
type Say = { /** 店の出現。無ければ、店の外のひとこと */ at: P4; key: string; head?: string; text: string; dish?: string; cost?: number };

/** 匂いの帯の色 */
const hueOf = (o: Open4): number => DISH4[o.dish?.id ?? ""]?.color ?? SMELL4[o.scent].color;
const topOf = (o: Open4): P4 => ({ x: o.foot[0], y: o.foot[1] - look4(o.at, o.rarity === "rare").h });
type Eats = ReturnType<typeof eateryOf>;
type Me = ReturnType<PlayProps4["stage"]["me"]>;
/** 店先のひとこと。会ったことのない店は、匂いだけを言う（名前は、のぞくと分かる）。のぞいたあとは、料理の名前に替わる */
const sayOf = (o: Open4, cost: number | undefined): Say =>
  o.own && o.dish
    ? { at: topOf(o), key: o.key, head: o.dish.shop, text: callOf4(o.dish.id, o.key), dish: o.dish.id, cost: o.resume ? undefined : cost }
    : { at: topOf(o), key: o.key, head: o.dish?.shop, text: known(o) && o.dish ? o.dish.name : SMELL4[o.scent].door, dish: o.dish?.id };

/** 開いている店の絵そのものを押せる広さ（押すと、正面まで歩いて席へ） */
function ShopTap({ stage, shop, mark, onPress }: { stage: PlayProps4["stage"]; shop: Open4; /** 店先の印（依頼の料理・効く名所） */ mark: ReactNode; onPress: () => void }) {
  const el = useRef<HTMLButtonElement>(null);
  const b = usePress4(onPress);
  const was = useRef("");
  useTick4(stage, () => {
    const e = el.current;
    if (!e) return;
    const l = look4(shop.at, false);
    const h = Math.min(l.h, 112);
    const w = Math.min(l.w, 150);
    const a = stage.toScreen({ x: shop.foot[0] - w / 2, y: shop.foot[1] - h });
    const k = stage.scale();
    const next = `${a.x.toFixed(0)} ${a.y.toFixed(0)} ${k.toFixed(2)}`;
    if (next === was.current) return;
    was.current = next;
    e.style.transform = `translate3d(${a.x.toFixed(0)}px, ${a.y.toFixed(0)}px, 0)`;
    e.style.width = `${(w * k).toFixed(0)}px`;
    e.style.height = `${(h * k).toFixed(0)}px`;
  });
  return (
    <button ref={el} type="button" className="ge-shop" aria-label={shop.own && shop.dish ? `${shop.dish.shop}に入る` : "店をのぞく"} data-spend4={shop.resume || !shop.own ? undefined : ""} {...b}>
      {mark}
    </button>
  );
}

export default function Layer({ stage, view, call, away, route, eat }: PlayProps4) {
  const [say, setSay] = useState<Say | null>(null);
  const [meal, setMeal] = useState<(Open4 & { dish: Dish4 }) | null>(null);
  const [peek, setPeek] = useState<Open4 | null>(null);
  const [smell, setSmell] = useState(false);
  /** 住人のひとこと（V-C04-15） */
  const [word, setWord] = useState<{ who: string; text: string } | null>(null);
  const wordEl = useRef<HTMLParagraphElement>(null);
  /** スタミナが足りない（数と、足す道を出している） */
  const [weary, setWeary] = useState(false);
  const live = useRef({ view, away, meal, peek });
  live.current = { view, away, meal, peek };
  const sayEl = useRef<HTMLDivElement>(null);
  const smellEl = useRef<HTMLButtonElement>(null);
  /** 帯の途中の点（押す所を置く） */
  const ahead = useRef<P4 | null>(null);

  /** 建てた店（置き場の字 → いまの見え方） */
  const built = useRef(new Map<string, { stall: Stall4; look: string; lamps: number; key: string }>());
  /** 通りの入口の、小さな立て看板 */
  const posts = useRef(new Map<string, ReturnType<typeof post4>>());
  const band = useRef<{ fx: ReturnType<typeof scent4>; key: string; x: number; y: number } | null>(null);
  const still = useRef({ t: 0, done: "" });
  const ring = useRef(0);
  /** いま流れている匂いと、流れている秒 */
  const worn = useRef({ key: "", t: 0 });
  /** 案内鳥の吹き出しの下の端（0.25秒ごとに測る） */
  const tip = useRef(0);
  const tipLow = useRef(-1);
  /** 右下のボタンの列の左上（無ければ null） */
  const btnAt = useRef<{ x: number; y: number } | null>(null);
  /** 店を出たあとの、次の気配（出るまでの秒 → 流れている秒） */
  const after = useRef<{ t: number; key: string | null; street: string } | null>(null);
  /** 看板の色がつく場面の店（場面のあいだ、離れていても建て、看板の面を前のままにする） */
  const reveal = useRef<string | null>(null);
  /** 看板の面を、まだ替えない店（のぞいているあいだ。裏返るところを見せる） */
  const frozen = useRef<string | null>(null);
  /** いま居る通りと、居る秒・したこと */
  const street = useRef<{ id: string | null; t: number; said: boolean; called: boolean }>({ id: null, t: 0, said: false, called: false });
  const busy = useRef(false);
  /** 扉に手の届く所に居る秒（店ごと） */
  const atDoor = useRef(new Map<string, number>());
  /** 見つけた「！」が消えるまで、店先のひとことを待たせる（重なると、どちらも読めない） */
  const wow = useRef<{ key: string; t: number }>({ key: "", t: 0 });
  const calmed = (key: string, dt: number) => {
    const w = wow.current;
    return w.key !== key || (w.t += dt) > 0.75;
  };

  useEffect(() => {
    /* 道の表は、手の空いた所で先に作る（はじめての気配で、コマを落とさない） */
    const ric = window.requestIdleCallback ?? ((f: () => void) => window.setTimeout(f, 1500));
    const id = ric(() => warmRoad4());
    const map = built.current;
    const signs = posts.current;
    return () => {
      (window.cancelIdleCallback ?? window.clearTimeout)(id as number);
      for (const b of map.values()) b.stall.off();
      map.clear();
      for (const p of signs.values()) p.off();
      signs.clear();
      held4.clear();
      band.current = null;
      setAir4("gourmet", false);
    };
  }, [stage]);

  const dropBand = () => {
    band.current?.fx.off();
    band.current = null;
    ahead.current = null;
    setSmell(false);
  };
  /** 店から主人公の手前まで、道の上に帯を引く */
  const drawBand = (o: Open4, me: P4, power: number, len: number) => {
    const b = band.current;
    if (!b || b.key !== o.key || Math.hypot(b.x - me.x, b.y - me.y) > 46) {
      const road = roadTo4(o.at, o.stand, me);
      const pts = tail(road.pts, 64, len);
      if (pts.length < 2) return dropBand();
      if (b && b.key === o.key) {
        b.fx.path(pts);
        b.x = me.x;
        b.y = me.y;
      } else {
        b?.fx.off();
        band.current = { fx: scent4(stage, pts, { color: hueOf(o), up: 30, w: RANK[o.rarity] === 2 ? 21 : 17 }), key: o.key, x: me.x, y: me.y };
      }
      const go = tail(road.pts, (stage.size().w * 0.8) / stage.scale(), 40);
      ahead.current = go.length ? go[go.length - 1] : { x: o.stand[0], y: o.stand[1] };
      setSmell(true);
    }
    band.current?.fx.strength(power);
  };

  /** 1. 近くの店を建てる・離れた店を片づける・見え方を替える */
  const raise = (shops: readonly Open4[], g: Eats, me: Me, stop: boolean) => {
    const map = built.current;
    for (const s of SITES) {
      const b = map.get(s.at);
      const d = dist(me, s.foot);
      const gone = d > (b ? AIR4.drop : AIR4.build) && reveal.current !== s.at;
      /* もとからある建物の1階の店は、もとの絵が営業中の姿。「見わたす」で遠くを見たとき、閉まった姿を重ねる（扉も窓も灯って見え、
         行ってみると閉まっていた）。遠くからは、開いているかどうかは分からないまま */
      const cover = gone && !!look4(s.at, false).shut && stage.inView({ x: s.foot[0], y: s.foot[1] - 40 }, 160);
      if (gone && !cover) {
        b?.stall.off();
        map.delete(s.at);
        continue;
      }
      const o = cover ? undefined : shops.find((x) => x.at === s.at);
      const cart = s.at.startsWith("cart:");
      const signs: Sign4[] = cart
        ? o && o.phase !== "ember" && !o.resume
          ? [{ dish: o.dish?.id ?? null, face: o.own ? "own" : o.dish ? "met" : "new" }]
          : []
        : (g?.streets.find((x) => x.id === s.street)?.signs ?? []).filter((x) => x.at === s.at).map((x) => ({ dish: x.dish?.id ?? null, face: x.face }));
      let row = b;
      if (!row) map.set(s.at, (row = { stall: stall4(stage, { at: s.at, foot: s.foot, stand: s.stand, signs: "dishes" in s ? s.dishes.length : 1 }), look: "", lamps: 0, key: "" }));
      if (frozen.current !== s.at) row.stall.signs(signs);
      const look = o?.phase ?? "shut";
      const lamps = o?.lamps ?? 0;
      const key = `${lamps}:${o?.dish?.id ?? ""}:${!!o?.own}`;
      if (row.look === look && row.key === key) continue;
      const seen = stage.inView({ x: s.foot[0], y: s.foot[1] - 40 }, 60);
      const fresh = row.look === "";
      const near = { near: 1 - Math.min(1, d / AIR4.build), pan: Math.max(-1, Math.min(1, (s.foot[0] - me.x) / 320)) };
      if (!fresh && d < AIR4.sound && !stop) {
        if (look === "lit") emit({ id: "kitchen", ...near });
        else if (look === "open" && row.look !== "open") emit({ id: "lampOn", ...near });
        else if (row.look === "open" && lamps < row.lamps) emit({ id: "lampOut", ...near });
      }
      row.stall.to(look, lamps, { dish: o?.dish?.id ?? null, own: !!o?.own, rank: RANK[o?.rarity ?? "common"] }, fresh || !seen);
      row.look = look;
      row.key = key;
      row.lamps = lamps;
    }
  };

  /** 通りの入口の、小さな立て看板 */
  const plant = (v: View4, me: Me) => {
    for (const e of EATS4) {
      const p = posts.current.get(e.street);
      const near = e.doors.some((x) => dist(me, x.at) < (p ? AIR4.drop : AIR4.build));
      if (!near) {
        p?.off();
        posts.current.delete(e.street);
        continue;
      }
      if (!p) posts.current.set(e.street, post4(stage, e.street));
      posts.current.get(e.street)?.asked(pickOf4(v, "dine", `s:${e.street}`).asked || pickOf4(v, "dine", "s:any").asked);
    }
  };

  /** 2. いちばん近い開いた店と、見つけた合図 */
  const nearest = (opens: readonly Open4[], me: Me, dt: number): { best: Open4 | null; bd: number } => {
    let best: Open4 | null = null;
    let bd = Infinity;
    for (const o of opens) {
      const d = dist(me, o.stand);
      /* 見つけたとみるのは、店のまん中と、日よけの上のふちが、上の帯と元気の下に出てから（通りの南側を歩くと、店が帯の裏に
         隠れたまま「！」が出ていた。画の寄せが追いつくのを待つ）。背の低い画面では日よけまで収まりきらないので、扉に手の届く所に
         しばらく居たら、見つけたことにする（印より先に入る字を出さない） */
      const inside = stage.inView({ x: o.foot[0], y: o.foot[1] - 36 }, -22);
      const wait = d < AIR4.door ? (atDoor.current.get(o.key) ?? 0) + dt : 0;
      atDoor.current.set(o.key, wait);
      const sign = o.foot[1] - Math.min(look4(o.at, false).h, 118) * EAVE;
      const seen = (inside && stage.toScreen({ x: o.foot[0], y: sign }).y > stage.safe().y0 - BAND_GAP) || wait > 0.8;
      const shopView = built.current.get(o.at)?.stall;
      /* 席を立ったばかりの店は、もう知っている（見つけた印を出し直さない） */
      if (o.resume) {
        found.add(o.key);
        turned.add(o.key);
      }
      /* 見つけた（店が画面に入った瞬間。1つの席に1度） */
      if (seen && !found.has(o.key) && shopView && d < AIR4.sound) {
        found.add(o.key);
        turned.add(o.key);
        wow.current = { key: o.key, t: 0 };
        shopView.find();
        const rare = RANK[o.rarity];
        emit({ id: "shopBell", rare: rare === 2, near: 1 - d / AIR4.sound, pan: Math.max(-1, Math.min(1, (o.foot[0] - me.x) / 200)) });
        emit({ id: "notice" });
        mark4(stage, "find");
        if (!me.walking) stage.body("notice", { to: { x: o.foot[0], y: o.foot[1] - 40 } });
      }
      shopView?.near(1 - Math.max(0, Math.min(1, (d - 40) / (AIR4.door - 10))));
      if (d < bd) {
        bd = d;
        best = o;
      }
    }
    return { best, bd };
  };

  /** 3. 店を出たあとの次の気配と、いちばん近い店の匂いの帯 */
  const drift = (shops: readonly Open4[], from: Open4 | null, fd: number, me: Me, dt: number) => {
    const next = after.current;
    if (next) {
      next.t += dt;
      /* いまいる通りの、いちばん近い1軒（開いている店か、火を入れた店） */
      const o = next.key
        ? shops.find((x) => x.key === next.key)
        : shops.filter((x) => x.phase !== "ember" && x.street === next.street && !known(x)).sort((a, b) => dist(me, a.stand) - dist(me, b.stand))[0];
      if (!o || fd < AIR4.door || next.t > AIR4.nextIn + AIR4.nextFor) after.current = null;
      else if (next.t > AIR4.nextIn) {
        if (!next.key) {
          next.key = o.key;
          mark4(stage, "smell");
          turned.add(o.key);
          if (!me.walking) stage.body("look", { to: { x: o.foot[0], y: o.foot[1] } });
          emit({ id: o.phase === "open" ? "scent" : "kitchen", near: 0.45, pan: o.foot[0] < me.x ? -0.7 : 0.7 });
        }
        const q = next.t - AIR4.nextIn;
        if (o.phase === "open") drawBand(o, me, Math.min(1, q / 0.5, (AIR4.nextFor - q) / 0.6), 560);
        setAir4("gourmet", true);
      }
    }
    if (!after.current) {
      if (from && fd < AIR4.scent && fd > AIR4.door * 0.8) {
        const o = from;
        /* 近いほど濃い。店が見えたら、帯はひと歩み引いて、灯りに主役をゆずる */
        const seen = stage.inView({ x: o.foot[0], y: o.foot[1] - 36 }, -22);
        /* 気づいて素通りした匂いは、しばらくで薄れる（ずっと足もとに流れていると、どこへ行っても帯が目に入る） */
        const w = (worn.current = worn.current.key === o.key ? { key: o.key, t: worn.current.t + dt } : { key: o.key, t: 0 });
        const thin = Math.max(0.16, Math.min(1, 1 - (w.t - AIR4.wear) / 3));
        drawBand(o, me, (0.55 + 0.45 * (1 - fd / AIR4.scent)) * (seen ? 0.62 : 1) * thin, 760);
        if (!turned.has(o.key) && band.current) {
          turned.add(o.key);
          mark4(stage, "smell");
          if (!me.walking) stage.body("look", { to: { x: o.foot[0], y: o.foot[1] } });
        }
      } else if (band.current) dropBand();
      setAir4("gourmet", !!band.current);
    }
  };

  /** 5. 開いていない店の前: 火を入れた店なら煙を、会ったことのある店なら看板を、主人公が見上げる。閉まった店は、何も言わない */
  const beforeShut = (shops: readonly Open4[], g: Eats, me: Me, dt: number, busyDoor: boolean): Say | null => {
    let want: Say | null = null;
    still.current.t = me.walking ? 0 : still.current.t + dt;
    let shut: (typeof SITES)[number] | null = null;
    let sd: number = AIR4.peekNear;
    for (const s of SITES) {
      const d = dist(me, s.stand);
      if (d < sd && !shops.some((o) => o.phase === "open" && o.at === s.at)) {
        sd = d;
        shut = s;
      }
    }
    if (!shut) still.current.done = "";
    else {
      const o = shops.find((x) => x.at === shut.at);
      const face = shut.at.startsWith("cart:") ? "new" : g?.streets.find((x) => x.id === shut.street)?.signs?.find((x) => x.at === shut.at)?.face;
      const top = { x: shut.foot[0], y: shut.foot[1] - look4(shut.at, false).h };
      /* 前の版のサーバーが答えているあいだ（店のことを返さない。配り替えの数分だけ）は、どの店も開けない。黙って閉まっていると、
         依頼の道で来た人が行き止まりになる */
      if (g?.open && !g.play && !g.shops && !shut.at.startsWith("cart:")) want = { at: top, key: `soon:${shut.id}`, text: "準備中です。少し待ってください" };
      else if (o?.phase === "lit" && !busyDoor) want = { at: top, key: `lit:${o.key}`, text: "煙が立ってきた。もうすぐ開きそう" };
      if (still.current.t > AIR4.peek && still.current.done !== shut.id && !busyDoor) {
        still.current.done = shut.id;
        const board = built.current.get(shut.at)?.stall.board;
        if (o?.phase === "lit") stage.body("look", { to: { x: top.x, y: top.y } });
        else if (o?.phase === "ember") {
          mark4(stage, "smell");
          stage.body("look", { to: board ?? top });
        } else if (board && (face === "met" || face === "own")) stage.body("look", { to: board });
      }
    }
    return want;
  };

  /** 6. 通りに入ったら、住人が1度だけ、いそうな店の匂いを言う（V-C04-15）。静かな通りでは、アプリ「なに食べよ」が1軒を呼ぶ */
  const gossip = (v: View4, g: Eats, shops: readonly Open4[], me: Me, dt: number, first: boolean) => {
    const st = street.current;
    const id = streetAt4(me, st.id);
    if (id !== st.id) street.current = { id, t: 0, said: false, called: false };
    else if (id && g?.shops) {
      st.t += dt;
      const mine = shops.filter((x) => x.street === id && x.phase !== "ember");
      if (!st.called && st.t > 0.8) {
        st.called = true;
        const app = (v as View4 & { shop?: { buffs?: Buff4[] } }).shop?.buffs?.find((b) => b.app === "nanitabeyo");
        if (app?.active && app.active.left > 0 && !mine.length) void call({ type: "gourmet.call", street: id });
      }
      if (!st.said && st.t > 1.4 && !say && performance.now() - (spoke.get(id) ?? -SPOKE_GAP) > SPOKE_GAP) {
        const next = g.shops.filter((x) => !x.ate && !x.first && now4() < x.openAt).flatMap((x) => SITES.filter((s) => s.at === x.at).map((s) => ({ ...x, lit: now4() >= x.litAt, stand: s.stand })));
        const line = gossip4({ me, id, seen: shops, next, first, last: heard });
        const who = line && stage.folk().filter((f) => stage.inView({ x: f.x, y: f.y - 50 }, -34)).sort((a, b) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(b.x - me.x, b.y - me.y))[0];
        if (who) {
          st.said = true;
          spoke.set(id, performance.now());
          heard = line.text;
          setWord({ who: who.id, text: line.text });
          /* 遠い店のことなら、そのほうを見る（どちらへ歩けばよいかが、字だけに頼らない） */
          if (line.to && !me.walking) stage.body("look", { to: { x: line.to[0], y: line.to[1] } });
          window.clearTimeout(wordOff.current);
          wordOff.current = window.setTimeout(() => setWord(null), 3200);
        }
      }
    }
  };

  /** 住人のひとことを、その人の頭の上へ */
  const putWord = () => {
    const we = wordEl.current;
    if (we && word) {
      const f = stage.folk().find((x) => x.id === word.who);
      if (!f) setWord(null);
      else {
        const p = stage.toScreen({ x: f.x, y: f.y - 70 });
        const half = we.offsetWidth / 2;
        const x = Math.max(8 + half, Math.min(stage.size().w - 8 - half, p.x));
        /* 右上の丸いボタンの下に入るときは、その下まで下げる */
        const s = stage.safe(x + half);
        we.style.setProperty("--ge-tail", `${Math.max(14, Math.min(we.offsetWidth - 30, p.x - x + half - 8)).toFixed(0)}px`);
        we.style.transform = `translate(${x.toFixed(1)}px, ${Math.max(s.y0 + we.offsetHeight, p.y).toFixed(1)}px) translate(-50%, -100%)`;
      }
    }
  };

  /** 店先のひとことを、店の上・主人公の顔とボタンを外した所へ */
  const putSay = (me: Me, dt: number) => {
    const e = sayEl.current;
    if (e && say) {
      const p = stage.toScreen(say.at);
      const s = stage.safe();
      const w = e.offsetWidth / 2;
      const hh = e.offsetHeight;
      let y = Math.max(s.y0 + hh + 4, p.y - 6);
      let x = Math.max(s.x0 + w, Math.min(stage.size().w - 8 - w, p.x));
      /* 主人公の顔には重ねない（横にしたスマホは、軒先が顔の高さに来る。屋台は裏に回れて、屋根より上に顔が出る）。
         頭の上に空きが在ればその上へ、無ければ顔の横の空いているほうへずらす */
      const k = stage.scale();
      const head = stage.toScreen({ x: me.x, y: me.y - 70 });
      if (y > head.y && y - hh < head.y + 46 * k && Math.abs(x - head.x) < w + 24 * k) {
        const sw = stage.size().w;
        const right = head.x + w + 26 * k;
        const left = head.x - w - 26 * k;
        if (head.y - 6 - hh >= s.y0) y = head.y - 6;
        else if (right + w <= sw - 8) x = right;
        else if (left - w >= 8) x = left;
        else y = Math.max(y, head.y + 78 * k + hh);
      }
      /* 案内鳥が話しているあいだは、看板を出さない（字どうしを重ねない） */
      tip.current -= dt;
      if (tip.current <= 0) {
        tip.current = 0.25;
        const box = e.offsetParent?.getBoundingClientRect().top ?? 0;
        tipLow.current = (document.querySelector(".st4-tip")?.getBoundingClientRect().bottom ?? -1) - box;
        const side = e.offsetParent?.getBoundingClientRect().left ?? 0;
        const btns = [...document.querySelectorAll(BTNS)].map((q) => q.getBoundingClientRect());
        btnAt.current = btns.length ? { x: Math.min(...btns.map((q) => q.left)) - side, y: Math.min(...btns.map((q) => q.top)) - box } : null;
      }
      /* 右下のボタン（自動で歩く・入る）には重ねない（横にしたスマホで、効いているアプリの印のぶん看板が伸びて、字に掛かった） */
      const q = btnAt.current;
      if (q && x + w > q.x - 4 && y > q.y - 6) {
        if (q.y - 6 - hh >= s.y0 - BAND_GAP) y = q.y - 6;
        else x = Math.max(8 + w, q.x - 6 - w);
      }
      e.style.opacity = tipLow.current > y - hh ? "0" : "";
      e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    }
  };

  /* ------------------------------------------------------------ 毎コマ */
  useTick4(stage, (dt) => {
    const { view: v, away: stop, meal: eating, peek: peeking } = live.current;
    const g = eateryOf(v);
    const me = stage.me();
    /* はじめの1軒は、通りに着いた目の前で火を入れる（VS-14-2） */
    const first = waiting4(v);
    if (first && !stop && dist(me, first.stand) < 330) rise4(first.key);
    /* 扉の前に居る・その店へ歩いているあいだは、戸を押さえて待つ（K-15 の `holdSec` まで） */
    for (const o of openOf4(v)) {
      if (dist(me, o.stand) < AIR4.door || going.current === o.key || peeking?.key === o.key || eating?.key === o.key) held4.add(o.key);
      else held4.delete(o.key);
    }
    const shops = shopsOf4(v);
    const opens = shops.filter((o) => o.phase === "open");
    settle4(shops);

    raise(shops, g, me, stop);
    plant(v, me);

    const hush = !mayScent4();
    if (eating || peeking || busy.current || stop || hush) {
      if (band.current) dropBand();
      setAir4("gourmet", false);
      if (say && (eating || peeking || stop || hush)) setSay(null);
      if (word) setWord(null);
      return;
    }

    const { best, bd } = nearest(opens, me, dt);

    /* 匂いで呼ぶのは、まだのぞいていない店と、入れる店だけ */
    const from = opens.filter((o) => !known(o)).sort((a, b) => dist(me, a.stand) - dist(me, b.stand))[0] ?? null;
    const fd = from ? dist(me, from.stand) : Infinity;

    drift(shops, from, fd, me, dt);
    ring.current -= dt;
    if (from && fd < AIR4.sound && ring.current <= 0) {
      ring.current = AIR4.every;
      emit({ id: "scent", near: 1 - fd / AIR4.sound, pan: Math.max(-1, Math.min(1, (from.foot[0] - me.x) / 320)) });
    }

    /* 店の絵を押せるのは、見えている店だけ */
    const ups = opens.filter((o) => stage.inView({ x: o.foot[0], y: o.foot[1] - 30 }, 30)).map((o) => o.key).join("|");
    if (ups !== shopsRef.current) setShopsUp((shopsRef.current = ups));

    /* 扉が近づいたら、画を少し寄せて、店の正面と軒先の看板を、帯の下に収める（「入る」が、店の見える前に出ていた）。火を入れた店の
       前でも寄せる（煙突の煙が画面の上に隠れたまま、煙の話をしない） */
    const warm = shops.filter((o) => o.phase === "lit").sort((x, y) => dist(me, x.stand) - dist(me, y.stand))[0];
    const face1 = best && bd < AIR4.door * 1.7 ? best : warm && dist(me, warm.stand) < AIR4.door ? warm : null;
    if (face1 && !elsewhere(me, dist(me, face1.stand))) {
      const l = look4(face1.at, false);
      /* 大きい建物は、扉と、料理の影が浮かぶ窓を、いっしょに収める */
      const mid = l.shut ? (l.door.x + l.win.x) / 2 : 0;
      const wide = l.shut ? Math.abs(l.door.x - l.win.x) + l.win.w / 2 + 24 : l.w;
      stage.lean({ x: face1.foot[0] + mid, top: face1.foot[1] - Math.min(l.h, 118) - 52 / stage.scale(), w: Math.min(wide, 168) });
    } else stage.lean(null);

    /* 4. 扉の前: ひとこと（店の名前は、看板の下と決めるボタン） */
    let want: Say | null = null;
    if (best && bd < AIR4.door && found.has(best.key) && calmed(best.key, dt)) want = sayOf(best, g?.cost);

    want = beforeShut(shops, g, me, dt, !!best && bd <= AIR4.door) ?? want;

    gossip(v, g, shops, me, dt, !!first);
    putWord();

    if (want?.key !== tired.current?.key) tired.current = null;
    /* 離れた所から店の絵を押した: 歩いているあいだ、その店のひとことと使うスタミナを先に出しておく */
    if ((want?.key ?? null) !== (say?.key ?? null) && !tired.current && (!going.current || want?.key === going.current)) setSay(want);

    /* 7. 上に重ねる字と、帯を押す所 */
    putSay(me, dt);
    const b = smellEl.current;
    if (b && ahead.current) {
      const a = ahead.current;
      const p = stage.toScreen({ x: me.x + (a.x - me.x) * 0.5, y: me.y + (a.y - me.y) * 0.5 - 30 });
      const s = stage.safe();
      b.style.transform = `translate(${Math.max(s.x0 + 34, Math.min(s.x1 - 34, p.x)).toFixed(1)}px, ${Math.max(s.y0 + 34, Math.min(s.y1 - 34, p.y)).toFixed(1)}px) translate(-50%, -50%)`;
    }
  });
  /** 店の絵か匂いを押して、向かっている店と、何回めの歩きか（同じ店を押し直したとき、前の歩きの終わりで外さない） */
  const going = useRef<string | null>(null);
  const trip = useRef(0);
  /** 入れなかったときなど、押したあとのひとこと（店の前を離れるまで、店のひとことと入れ替えて出す。`net` は、つながれば消えるもの） */
  const tired = useRef<{ key: string; net: boolean } | null>(null);
  /** 断りのひとことを、その店の軒先に出す */
  const refuse = (o: Open4, why: string) => {
    tired.current = { key: o.key, net: why === whyPlace4("down", "gourmet.enter") };
    setSay({ at: topOf(o), key: o.key, text: why });
  };
  /* つながったら（電波の合図か、次のくらしが届いたら）、電波の話をやめて、店のひとことに戻す */
  useEffect(() => {
    const back = () => {
      if (!tired.current?.net) return;
      tired.current = null;
      setSay(null);
    };
    back();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
  }, [view]);
  const wordOff = useRef(0);
  useEffect(() => () => window.clearTimeout(wordOff.current), []);

  /* ------------------------------------------------------------ 入る */
  const start = (spot: string) => {
    const { view: v, meal: m, peek: p } = live.current;
    const o = openOf4(v).find((x) => x.spot === spot);
    const g = eateryOf(v);
    if (!o || m || p || busy.current || !g) return;
    if (!o.own || !o.dish) {
      if (!setScene4("gourmet", true)) return;
      setSay(null);
      frozen.current = o.at;
      setPeek(o);
      return;
    }
    if (!o.resume && !g.canPay) {
      stage.body("down");
      setWeary(true);
      return;
    }
    if (!setScene4("gourmet", true)) return;
    setSay(null);
    after.current = null;
    setMeal({ ...o, dish: o.dish });
  };
  useEffect(() => {
    doing4.enter = start;
    return () => void (doing4.enter = null);
  });

  /* ------------------------------------------------------------ レシピを開いた店の看板に、色がつく */
  const ids = (eateryOf(view)?.dishes ?? []).map((d) => d.id).join(",");
  useEffect(() => {
    if (!eateryOf(view)?.open) return;
    const now = new Set(ids ? ids.split(",") : []);
    if (!owned || !ids) {
      owned = now;
      return;
    }
    if (away || meal || peek || busy.current) return;
    const fresh = [...now].find((x) => !owned!.has(x));
    if (!fresh) return;
    const was = owned;
    owned = now;
    /* はじめの1皿は、足もとの気配から自分で見つける */
    if (!was.size) return;
    const s = SHOPS4.find((x) => x.dishes.includes(fresh));
    if (!s || !setScene4("gourmet", true)) return;
    busy.current = true;
    reveal.current = frozen.current = s.at;
    /* 遠くの店は、いま建つ。その看板は、色のつく前の面から */
    const l = look4(s.at, false);
    const ready = built.current.get(s.at)?.stall;
    if (!ready) {
      const stall = stall4(stage, { at: s.at, foot: s.foot, stand: s.stand, signs: s.dishes.length });
      stall.signs(s.dishes.map((d) => ({ dish: d, face: was.has(d) ? "own" : d === fresh ? "met" : "new" })));
      built.current.set(s.at, { stall, look: "", lamps: 0, key: "" });
    }
    const b = signAt4(s.at, l, s.dishes.indexOf(fresh));
    const f = boardFit4({ ...stage.size(), s: stage.scale() }, { x: b.x, y: b.y, door: l.door.x });
    const far = stage.shot({ at: { x: s.foot[0] + f.x, y: s.foot[1] + f.y }, zoom: f.zoom, ms: 620 });
    let over = false;
    const ts: number[] = [];
    const turn = () => {
      if (frozen.current === s.at) frozen.current = null;
    };
    const end = () => {
      if (over) return;
      over = true;
      ts.forEach((t) => window.clearTimeout(t));
      free();
      turn();
      far(420);
      busy.current = false;
      reveal.current = null;
      setScene4("gourmet", false);
    };
    const free = stage.pointer((e) => e.type === "down" && end());
    ts.push(
      window.setTimeout(() => {
        turn();
        emit({ id: "first" });
      }, 850),
      window.setTimeout(end, 2500),
    );
    return end;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 料理が増えて、島に戻ったときだけ
  }, [ids, away, meal, peek]);

  const [shopsUp, setShopsUp] = useState("");
  const shopsRef = useRef("");
  /** その店の正面まで歩き切る。歩いているあいだは、店の人が戸を押さえて待つ（`going`。別の所を押したら、待つのをやめる） */
  const walkTo = async (o: Open4): Promise<boolean> => {
    const mine = (trip.current += 1);
    going.current = o.key;
    const ok = await stage.goTo({ x: o.stand[0], y: o.stand[1] });
    if (trip.current === mine) going.current = null;
    return ok;
  };
  const visit = async (key: string) => {
    const o = openOf4(live.current.view).find((x) => x.key === key);
    if (!o || live.current.meal || live.current.peek || live.current.away || busy.current) return;
    emit({ id: "press" });
    setSay(sayOf(o, eateryOf(live.current.view)?.cost));
    if (await walkTo(o)) start(o.spot);
  };
  /* 匂いを押したら、店の絵を押したときと同じ道で、正面まで歩く（途中で止まると、裏や横に着いて、どこから入るのか分からなかった。
     戸を押さえずに歩かせると、着いた目の前で閉まった）。何の店かは着いて分かるので、入るのは本人が決める */
  const follow = usePress4(() => {
    const o = openOf4(live.current.view).find((x) => x.key === band.current?.key);
    if (!o) return;
    setSay(null);
    void walkTo(o);
  });

  return (
    <>
      {!meal && !peek && !away ? (
        <Floor4>
          {openOf4(view)
            .filter((o) => shopsUp.split("|").includes(o.key))
            .map((o) => (
              <ShopTap key={o.key} stage={stage} shop={o} mark={say?.key === o.key || !o.dish ? null : <PickMark4 p={pickOf4(view, "dine", `o:${o.dish.id}`)} />} onPress={() => void visit(o.key)} />
            ))}
          {smell ? <button ref={smellEl} type="button" className="ge-smell" aria-label="匂いのするほうへ歩く" {...follow} /> : null}
        </Floor4>
      ) : null}
      {word && !meal && !peek && !away ? (
        <p ref={wordEl} key={word.text} className="ge-word" role="status">
          <Ph4 t={word.text} />
        </p>
      ) : null}
      {say && !meal && !peek && !away ? (
        <div ref={sayEl} key={say.key + say.text} className="ge-say" role="status">
          {say.head ? (
            <b>
              <Ph4 t={say.head} />
              {say.dish ? <PickMark4 inline p={pickOf4(view, "dine", `o:${say.dish}`)} /> : null}
            </b>
          ) : null}
          <span>
            <Ph4 t={say.text} />
            <Cost4 n={say.cost} />
          </span>
          {say.cost ? <Buffs4 place="diner" view={view} /> : null}
        </div>
      ) : null}
      {weary && !meal && !away ? <Weary4 view={view} cost={eateryOf(view)?.cost ?? 0} eat={eat} route={route} onClose={() => setWeary(false)} /> : null}
      {peek ? (
        <Peek
          key={peek.key}
          stage={stage}
          view={view}
          call={call}
          shop={peek}
          stall={built.current.get(peek.at)?.stall ?? null}
          away={away}
          onLearn={() => void (frozen.current = null)}
          onRecipe={() => route("recipe")}
          onEnd={(why, gone) => {
            const at = peek;
            if (!why && !gone) peeked.add(at.key);
            setPeek(null);
            setScene4("gourmet", false);
            if (gone) stage.body("look", { to: { x: at.foot[0], y: at.foot[1] - 60 } });
            if (why) refuse(at, why);
          }}
        />
      ) : null}
      {meal ? (
        <Meal
          key={meal.key}
          stage={stage}
          view={view}
          call={call}
          shop={meal}
          away={away}
          onRefuse={(why) => {
            setMeal(null);
            setScene4("gourmet", false);
            stage.body("down");
            refuse(meal, why);
          }}
          onEnd={(ate) => {
            if (ate) {
              after.current = { t: 0, key: null, street: SITES.find((s) => s.at === meal.at)?.street ?? "" };
              emit({ id: "shopBell", rare: false, near: 1, pan: 0 });
            }
            setMeal(null);
            setScene4("gourmet", false);
          }}
        />
      ) : null}
    </>
  );
}
