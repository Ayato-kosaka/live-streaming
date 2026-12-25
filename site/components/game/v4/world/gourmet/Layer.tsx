"use client";

/**
 * **通りの店と、その気配。**（VU-103 の段1〜4・9・10 と、閉まった店をのぞく・買った料理の灯り）
 *
 * 毎コマ、主人公のまわりの店だけを見て、開いた店の気配（匂いの帯・音・灯り）を起こす。開いている店の並びは、字では
 * どこにも出さない。店に入ってからは `Meal.tsx`
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { emit } from "../../act/bus";
import { DECK4, SHOPS4, STOVES4 } from "../../district";
import { Buffs4 } from "../../screens/place/buffs4";
import { Cost4 } from "../../screens/place/facility4";
import { eateryOf } from "../../screens/place/fields4";
import { askedFirst4, pickOf4 } from "../../quest4";
import { Ph4 } from "../../ui/phrase4";
import { usePress4 } from "../../ui/press4";
import { PickMark4 } from "../../ui/Target4";
import { scent4 } from "../fx";
import type { PlayProps4 } from "../plays";
import type { P4 } from "../stage";
import { mayScent4, setAir4, setScene4 } from "../tier4";
import { Weary4 } from "../Weary4";
import { Floor4, useTick4 } from "../World4";
import Meal from "./Meal";
import { roadTo4, warmRoad4 } from "./road";
import { mark4, openShop4, shutShop4, type Shop4View } from "./shop";
import { doing4, near4, openOf4, scentful4, type Open4 } from "./store";
import { AIR4, callOf4, DISH4, look4 } from "./table";
import "./gourmet.css";

const RANK = { common: 0, uncommon: 1, rare: 2 } as const;
/** もう見つけた店・もう振り向いた店（同じ席では1度だけ。引きへ戻って降り直しても、覚えている） */
const found = new Set<string>();
const turned = new Set<string>();
/** 持っている料理（新しく増えた分に、灯りを点ける場面を出す。はじめて読んだときは控えるだけ） */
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
type Say = { at: P4; key: string; head?: string; text: string; dish?: string; cost?: number };

/** 店先のひとこと */
const sayOf = (o: Open4, cost: number | undefined): Say => ({
  at: { x: o.foot[0], y: o.foot[1] - look4(o.at, RANK[o.dish.rarity] === 2).h },
  key: o.key,
  head: o.dish.shop,
  text: callOf4(o.dish.id, o.key),
  dish: o.dish.id,
  cost: o.resume ? undefined : cost,
});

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
    <button ref={el} type="button" className="ge-shop" aria-label={`${shop.dish.shop}に入る`} data-spend4={shop.resume ? undefined : ""} {...b}>
      {mark}
    </button>
  );
}

export default function Layer({ stage, view, call, away, route, eat }: PlayProps4) {
  const [say, setSay] = useState<Say | null>(null);
  const [meal, setMeal] = useState<Open4 | null>(null);
  const [smell, setSmell] = useState(false);
  /** スタミナが足りない（数と、足す道を出している） */
  const [weary, setWeary] = useState(false);
  const live = useRef({ view, away, meal });
  live.current = { view, away, meal };
  const sayEl = useRef<HTMLDivElement>(null);
  const smellEl = useRef<HTMLButtonElement>(null);
  /** 帯の途中の点（押す所を置く）と、帯の来る店の扉の前 */
  const ahead = useRef<P4 | null>(null);
  const door = useRef<P4 | null>(null);

  /** 建てた店（置き場の字 → いまの見え方） */
  const built = useRef(new Map<string, { state: string; open: Shop4View | null; shut: ReturnType<typeof shutShop4> | null; die: number }>());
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
  const after = useRef<{ t: number; key: string | null } | null>(null);
  /** 灯りを点けて見せる店（場面のあいだ、暗いまま置く） */
  const reveal = useRef<{ at: string; done: boolean } | null>(null);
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
    return () => {
      (window.cancelIdleCallback ?? window.clearTimeout)(id as number);
      for (const b of map.values()) {
        b.open?.off();
        b.shut?.off();
      }
      map.clear();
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
        band.current = { fx: scent4(stage, pts, { color: DISH4[o.dish.id]?.color ?? 0xffb35c, up: 30, w: RANK[o.dish.rarity] === 2 ? 21 : 17 }), key: o.key, x: me.x, y: me.y };
      }
      const go = tail(road.pts, (stage.size().w * 0.8) / stage.scale(), 40);
      ahead.current = go.length ? go[go.length - 1] : { x: o.stand[0], y: o.stand[1] };
      door.current = { x: o.stand[0], y: o.stand[1] };
      setSmell(true);
    }
    band.current?.fx.strength(power);
  };

  /* 毎コマの中の、長い3つ（1つの関数に全部を書くと、分岐を1つ足すたびに読めなくなる） */
  /** 近くの店を建てる・離れた店を片づける・開いた閉まったを替える */
  const build = (me: P4, opens: Open4[], mine: ReadonlySet<string>, eating: Open4 | null, dt: number) => {
    const map = built.current;
    const put = (at: string, foot: readonly [number, number], stand: readonly [number, number], o: Open4 | null, dish: string) => {
      const b = map.get(at);
      const d = dist(me, foot);
      if (d > (b ? AIR4.drop : AIR4.build)) {
        if (b) {
          b.open?.off();
          b.shut?.off();
          map.delete(at);
        }
        return;
      }
      if (eating?.at === at && b?.open) return;
      const dark = reveal.current?.at === at && !reveal.current.done;
      const state = o ? `open:${o.key}` : mine.has(dish) ? "prep" : "shut";
      if (b && b.state !== state) {
        /* 閉まるときは、灯りが落ちてから替える */
        if (b.open && !o && !b.die) {
          b.open.lit(false);
          b.die = 0.7;
          return;
        }
        if (b.die && (b.die -= dt) > 0) return;
        b.open?.off();
        b.shut?.off();
        map.delete(at);
      }
      const now = map.get(at);
      if (!now)
        map.set(at, {
          state,
          die: 0,
          open: o ? openShop4(stage, { at, foot: [foot[0], foot[1]], stand: [stand[0], stand[1]], dish: o.dish.id, rank: RANK[o.dish.rarity], dark }) : null,
          shut: o ? null : shutShop4(stage, { at, foot: [foot[0], foot[1]], dish, prep: state === "prep" }),
        });
    };
    for (const s of SHOPS4) {
      const o = opens.find((x) => x.at === s.at) ?? null;
      put(s.at, s.foot, s.stand, o, s.dishes.find((x) => mine.has(x)) ?? s.dishes[0]);
    }
    for (const at of [...map.keys()])
      if (at.startsWith("cart:") && !opens.some((o) => o.at === at) && eating?.at !== at) {
        const b = map.get(at)!;
        if (!b.die) {
          b.open?.lit(false);
          b.die = 0.7;
        } else if ((b.die -= dt) <= 0) {
          b.open?.off();
          map.delete(at);
        }
      }
    for (const o of opens) if (o.at.startsWith("cart:")) put(o.at, o.foot, o.stand, o, o.dish.id);
  };
  /**
   * 閉まった店の前で立ち止まると、のぞきこむ。
   * @param clear 開いている店の扉の前ではない
   * @param was もう決まっているひとこと
   * @return 出すひとこと
   */
  const peekIn = (v: PlayProps4["view"], me: P4 & { walking: boolean }, opens: Open4[], mine: ReadonlySet<string>, clear: boolean, was: Say | null, dt: number): Say | null => {
    const g = eateryOf(v);
    let want = was;
    still.current.t = me.walking ? 0 : still.current.t + dt;
    let shut: (typeof SHOPS4)[number] | null = null;
    let sd: number = AIR4.peekNear;
    for (const s of SHOPS4) {
      const d = dist(me, s.stand);
      if (d < sd && !opens.some((o) => o.at === s.at)) {
        sd = d;
        shut = s;
      }
    }
    /* 前の版のサーバーが答えているあいだ（席が、島のどこに開くかを返さない。配り替えの数分だけ）は、どの店も開けない。
       黙って閉まっていると、依頼の道で来た人が行き止まりになる */
    const soon = !!g?.open && !g.play && g.streets.some((s) => s.seats.some((x) => x.free && x.dish && x.at === undefined));
    if (!shut) still.current.done = "";
    else if (soon)
      want = { at: { x: shut.foot[0], y: shut.foot[1] - look4(shut.at, false).h }, key: `soon:${shut.id}`, text: "準備中です。少し待ってください" };
    else if (g?.open !== undefined) {
      const dish = shut.dishes.find((x) => mine.has(x)) ?? shut.dishes[0];
      if (still.current.t > AIR4.peek && still.current.done !== shut.id && clear) {
        still.current.done = shut.id;
        const l = look4(shut.at, false);
        built.current.get(shut.at)?.shut?.peek();
        stage.body("peek", { to: { x: shut.foot[0] + l.win.x, y: shut.foot[1] + l.win.y } });
        emit({ id: "peek" });
      }
      if (still.current.done === shut.id && !want && (v.shelf?.gourmet ?? []).some((x) => x.id === dish))
        want = { at: { x: shut.foot[0], y: shut.foot[1] - look4(shut.at, false).h }, key: `shelf:${shut.id}`, text: "この店の話が、レシピ屋にあります" };
    }
    return want;
  };
  /** 上に重ねる字（店先の看板）と、匂いの帯を押す所を、いまの画の位置へ動かす */
  const float = (me: P4, dt: number) => {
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
    const b = smellEl.current;
    if (b && ahead.current) {
      const a = ahead.current;
      const p = stage.toScreen({ x: me.x + (a.x - me.x) * 0.5, y: me.y + (a.y - me.y) * 0.5 - 30 });
      const s = stage.safe();
      b.style.transform = `translate(${Math.max(s.x0 + 34, Math.min(s.x1 - 34, p.x)).toFixed(1)}px, ${Math.max(s.y0 + 34, Math.min(s.y1 - 34, p.y)).toFixed(1)}px) translate(-50%, -50%)`;
    }
  };

  /* ------------------------------------------------------------ 毎コマ */
  useTick4(stage, (dt) => {
    const { view: v, away: stop, meal: eating } = live.current;
    const g = eateryOf(v);
    const me = stage.me();
    const opens = openOf4(v);
    const mine = new Set((g?.dishes ?? []).map((d) => d.id));

    /* 1. 近くの店を建てる・離れた店を片づける・開いた閉まったを替える */
    const map = built.current;
    build(me, opens, mine, eating, dt);

    const hush = !mayScent4();
    if (eating || busy.current || stop || hush) {
      if (band.current) dropBand();
      setAir4("gourmet", false);
      if (say && (eating || stop || hush)) setSay(null);
      return;
    }

    /* 2. いちばん近い開いた店の、気配 */
    let best: Open4 | null = null;
    let bd = Infinity;
    /* 名指しの依頼の料理の店は、匂いがいつも流れていて、ほかの店より先に届く（決定の記録 0126） */
    const asked = askedFirst4(v, "dine", opens, (o) => `o:${o.dish.id}`);
    const scents = new Set(scentful4(opens, performance.now(), asked?.key).map((o) => o.key));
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
      if (d < AIR4.sound || inside) near4.set(o.key, o.at);
      else near4.delete(o.key);
      const shopView = map.get(o.at)?.open;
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
        const rare = RANK[o.dish.rarity];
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

    /* 匂いの来る店: 依頼の店が匂いの届く所に在れば、それ（もうほかの店の扉の前に居るときは、目の前の店） */
    const ad = asked ? dist(me, asked.stand) : Infinity;
    const lead = asked && ad < AIR4.scent && bd > AIR4.door;
    const from: Open4 | null = lead ? asked : best;
    const fd = lead ? ad : bd;

    /* 3. 店を出たあとの、次の気配 */
    const next = after.current;
    if (next) {
      next.t += dt;
      const o = next.key ? opens.find((x) => x.key === next.key) : from;
      if (!o || bd < AIR4.door || next.t > AIR4.nextIn + AIR4.nextFor) after.current = null;
      else if (next.t > AIR4.nextIn) {
        if (!next.key) {
          next.key = o.key;
          mark4(stage, "smell");
          turned.add(o.key);
          if (!me.walking) stage.body("look", { to: { x: o.foot[0], y: o.foot[1] } });
          emit({ id: "scent", near: 0.45, pan: o.foot[0] < me.x ? -0.7 : 0.7 });
        }
        const q = next.t - AIR4.nextIn;
        drawBand(o, me, Math.min(1, q / 0.5, (AIR4.nextFor - q) / 0.6), 560);
        setAir4("gourmet", true);
      }
    }
    if (!after.current) {
      if (from && scents.has(from.key) && fd < AIR4.scent && fd > AIR4.door * 0.8) {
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
    ring.current -= dt;
    if (from && scents.has(from.key) && fd < AIR4.sound && ring.current <= 0) {
      ring.current = AIR4.every;
      emit({ id: "scent", near: 1 - fd / AIR4.sound, pan: Math.max(-1, Math.min(1, (from.foot[0] - me.x) / 320)) });
    }

    /* 店の絵を押せるのは、見えている店だけ */
    const ups = opens.filter((o) => stage.inView({ x: o.foot[0], y: o.foot[1] - 30 }, 30)).map((o) => o.key).join("|");
    if (ups !== shopsRef.current) setShopsUp((shopsRef.current = ups));

    /* 扉が近づいたら、画を少し寄せて、店の正面と軒先の看板を、帯の下に収める（「入る」が、店の見える前に出ていた） */
    if (best && bd < AIR4.door * 1.7 && !elsewhere(me, bd)) {
      const l = look4(best.at, false);
      stage.lean({ x: best.foot[0], top: best.foot[1] - Math.min(l.h, 118) - 52 / stage.scale(), w: Math.min(l.w, 150) });
    } else stage.lean(null);

    /* 4. 扉の前: ひとこと（店の名前は、看板の下と決めるボタン） */
    let want: Say | null = null;
    if (best && bd < AIR4.door && found.has(best.key) && calmed(best.key, dt)) want = sayOf(best, g?.cost);

    /* 5. 閉まった店の前で立ち止まると、のぞきこむ */
    want = peekIn(v, me, opens, mine, !best || bd > AIR4.door, want, dt);
    if (want?.key !== tired.current?.key) tired.current = null;
    /* 離れた所から店の絵を押した: 歩いているあいだ、その店のひとことと使うスタミナを先に出しておく */
    if ((want?.key ?? null) !== (say?.key ?? null) && !tired.current && (!going.current || want?.key === going.current)) setSay(want);

    /* 6. 上に重ねる字と、帯を押す所 */
    float(me, dt);
  });
  /** 店の絵を押して、向かっている店 */
  const going = useRef<string | null>(null);
  /** 入れなかったときなど、押したあとのひとこと（店の前を離れるまで、店のひとことと入れ替えて出す） */
  const tired = useRef<{ key: string } | null>(null);

  /* ------------------------------------------------------------ 入る */
  const start = (spot: string) => {
    const { view: v, meal: m } = live.current;
    const o = openOf4(v).find((x) => x.spot === spot);
    const g = eateryOf(v);
    if (!o || m || busy.current || !g) return;
    if (!o.resume && !g.canPay) {
      stage.body("down");
      setWeary(true);
      return;
    }
    if (!setScene4("gourmet", true)) return;
    setSay(null);
    after.current = null;
    setMeal(o);
  };
  useEffect(() => {
    doing4.enter = start;
    return () => void (doing4.enter = null);
  });

  /* ------------------------------------------------------------ 買った料理の店に、灯りが点く */
  const ids = (eateryOf(view)?.dishes ?? []).map((d) => d.id).join(",");
  useEffect(() => {
    if (!eateryOf(view)?.open) return;
    const now = new Set(ids ? ids.split(",") : []);
    if (!owned || !ids) {
      owned = now;
      return;
    }
    if (away || meal || busy.current) return;
    const fresh = [...now].find((x) => !owned!.has(x));
    if (!fresh) return;
    const was = owned;
    owned = now;
    /* はじめの1皿は、足もとの気配から自分で見つける */
    if (!was.size) return;
    const o = openOf4(live.current.view).find((x) => x.dish.id === fresh);
    const s = SHOPS4.find((x) => x.dishes.includes(fresh));
    const at = o ?? s;
    if (!at || !setScene4("gourmet", true)) return;
    busy.current = true;
    reveal.current = { at: at.at, done: false };
    /* もう建っていたら、暗いところから */
    built.current.get(at.at)?.open?.lit(false);
    const far = stage.shot({ at: { x: at.foot[0], y: at.foot[1] - 34 }, zoom: 1.35, ms: 620 });
    let over = false;
    const ts: number[] = [];
    const end = () => {
      if (over) return;
      over = true;
      ts.forEach((t) => window.clearTimeout(t));
      free();
      if (reveal.current) reveal.current.done = true;
      built.current.get(at.at)?.open?.lit(true);
      far(420);
      busy.current = false;
      reveal.current = null;
      setScene4("gourmet", false);
    };
    const free = stage.pointer((e) => e.type === "down" && end());
    ts.push(
      window.setTimeout(() => {
        if (reveal.current) reveal.current.done = true;
        const b = built.current.get(at.at);
        emit({ id: "lampOn" });
        b?.open?.lit(true);
        b?.open?.find();
        b?.shut?.peek();
        emit({ id: "shopBell", rare: false, near: 0.7, pan: 0 });
      }, 800),
      window.setTimeout(end, 2300),
    );
    return end;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 料理が増えて、島に戻ったときだけ
  }, [ids, away, meal]);

  /* 匂いを押したら、店の正面まで歩き切る（途中で止まると、裏や横に着いて、どこから入るのか分からなかった） */
  const follow = usePress4(() => door.current && void stage.goTo(door.current));
  const [shopsUp, setShopsUp] = useState("");
  const shopsRef = useRef("");
  const visit = async (key: string) => {
    const o = openOf4(live.current.view).find((x) => x.key === key);
    if (!o || live.current.meal || live.current.away || busy.current) return;
    emit({ id: "press" });
    going.current = o.key;
    setSay(sayOf(o, eateryOf(live.current.view)?.cost));
    const ok = await stage.goTo({ x: o.stand[0], y: o.stand[1] });
    if (going.current === o.key) going.current = null;
    if (ok) start(o.spot);
  };

  return (
    <>
      {!meal && !away ? (
        <Floor4>
          {openOf4(view)
            .filter((o) => shopsUp.split("|").includes(o.key))
            .map((o) => (
              <ShopTap key={o.key} stage={stage} shop={o} mark={say?.key === o.key ? null : <PickMark4 p={pickOf4(view, "dine", `o:${o.dish.id}`)} />} onPress={() => void visit(o.key)} />
            ))}
          {smell ? <button ref={smellEl} type="button" className="ge-smell" aria-label="匂いのするほうへ歩く" {...follow} /> : null}
        </Floor4>
      ) : null}
      {say && !meal && !away ? (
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
      {meal ? (
        <Meal
          key={meal.key}
          stage={stage}
          view={view}
          call={call}
          shop={meal}
          away={away}
          onRefuse={(why) => {
            tired.current = { key: meal.key };
            setMeal(null);
            setScene4("gourmet", false);
            stage.body("down");
            setSay({ at: { x: meal.foot[0], y: meal.foot[1] - look4(meal.at, false).h }, key: meal.key, text: why });
          }}
          onEnd={(ate) => {
            if (ate) {
              after.current = { t: 0, key: null };
              emit({ id: "shopBell", rare: false, near: 1, pan: 0 });
            }
            near4.delete(meal.key);
            setMeal(null);
            setScene4("gourmet", false);
          }}
        />
      ) : null}
    </>
  );
}
