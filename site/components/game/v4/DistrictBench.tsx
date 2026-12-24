"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、島の地区の欄。**（#1775。`/me/game-v4` だけが使う）
 *
 * Ver.4 の島の配置（`district.ts`・`island4.ts`）を、同じ島の引きの絵（`poster.wide`。表紙の止まった1枚）の上に重ねて見せる。
 * 地区（バザール・新市街・旧市街）・飲食店街・基本採集の場所・展望台・休む場所・宿と宿の台所（コンロの置き場）・
 * 乗り場・売店・市場・レシピ屋・編集所・ペットの家。島に立つ NPC（`keepers.ts`。乗り場のタカシおじさんと案内鳥・
 * 宿の台所のシェフおじ・宿の前のネクストレベルニキ・レシピ屋のフレッド）は、Ver.4 の島の表の立ち位置に絵で立たせる。
 *
 * - **歩く**: 地図か行き先の一覧を押すと、いまいる所からそこまで歩く。秒は道の網の上の最短（`layout.ts`。
 *   島の地形の確かめと同じ物差し）。歩く絵は縮めて見せ、秒は本物の歩く速さで出す
 * - **休む**（V-D03-4）: 休む場所に着くと `rest.start` を1つ送り、離れるときに `rest.stop` を送る（`restIntent`）。
 *   スタミナが満タンのときは送らない
 * - **採る**: 出ている採集ポイント（口の `gather.points`）は、その場所に食材の絵を出す。着くと採る札を出す
 * - **展望台**: 島に名所が1つも建っていないあいだは、遠くに何も見えないことを出す（口の `photo.ready`。V-C06-2）
 *
 * 遊ぶ島の画面ではない。配置が決まりどおりに歩けるかを、運営とテスターが見るための台。Ver.4 で足した物（地区ごとの
 * 飲食店の店構え・休む場所のベンチ・乗り場の停留所・展望台・揺する木・掘る所・編集所。V-D05-9）は、島の定義の飾りと
 * 建物の絵を、島と同じ縮尺で引きの絵の上に重ねる。
 */

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type { MaterialId } from "@/content/game";
import { ART, K_PROP, gameSize, materialArt, smallSrc } from "../art";
import { keepersOn } from "../keepers";
import { makeGeo, WALK_SPEED } from "../layout";
import { BALKANS } from "../islands/balkans";
import { posterSrc } from "../islands/cover";
import type { XY } from "../islands/types";
import type { Api4, Body4, Res4, View4 } from "./api4";
import { clock, foodName } from "./GatherBench";
import { COOK_K } from "./k";
import {
  DECK4,
  DISTRICTS4,
  EATS4,
  GATHER4,
  ISLAND4,
  PLACES4,
  RESTS4,
  STOVES4,
  districtAt,
  restIntent,
  restNear,
  type DistrictId4,
} from "./district";
import "./district4.css";

type Props = {
  v: View4;
  busy: boolean;
  setBusy: (b: boolean) => void;
  api: Api4;
  setView: (v: View4) => void;
};

/** 口の答えのうち、この欄が読むところ（ほかの欄の形の一部） */
type Seen = View4 & {
  gourmet?: { open: boolean; streets: { id: string; name: string; seats: { free: boolean }[] }[] };
  cook?: { stoves: number };
  photo?: { ready: boolean };
};

type Kind = "start" | "place" | "eats" | "rest" | "deck" | "gather";
type Dest = {
  key: string;
  name: string;
  at: XY;
  district: DistrictId4;
  kind: Kind;
  street?: string;
  gather?: { kind: "pick" | "shake"; spot: number };
};

const D = ISLAND4;
const NAME_OF = Object.fromEntries(DISTRICTS4.map((d) => [d.id, d.name])) as Record<DistrictId4, string>;
const START: Dest = { key: "start", name: "広場のまん中", at: [D.spawn.x, D.spawn.y], district: districtAt([D.spawn.x, D.spawn.y]), kind: "start" };
const DESTS: Dest[] = [
  START,
  ...(["busstop", "hostel", "kitchen", "store", "market", "recipe", "edit", "petshop"] as const).map((id) => ({
    key: id,
    name: PLACES4[id].name,
    at: PLACES4[id].at,
    district: PLACES4[id].district,
    kind: "place" as const,
  })),
  { key: "deck", name: "展望台", at: DECK4, district: districtAt(DECK4), kind: "deck" },
  ...EATS4.map((e) => ({ key: `eats-${e.district}`, name: "飲食店街", at: [e.area.x, e.area.y] as XY, district: e.district, kind: "eats" as const, street: e.street })),
  ...RESTS4.map((r) => ({ key: r.id, name: "休む場所", at: r.at, district: r.district, kind: "rest" as const })),
  ...(["pick", "shake"] as const).flatMap((kind) =>
    GATHER4[kind].map((p, spot) => ({
      key: `${kind}-${spot}`,
      name: kind === "pick" ? "拾う所" : "揺する・掘る所",
      at: p,
      district: districtAt(p),
      kind: "gather" as const,
      gather: { kind, spot },
    })),
  ),
];

/* ---------------------------------------------------------------- 見る範囲 */

type ViewId = "all" | DistrictId4 | "inn";
type Box = [number, number, number, number];
const LAND: Box = [250, 850, 5950, 2450];
const VIEWS: { id: ViewId; name: string; box: Box }[] = [
  { id: "all", name: "島ぜんぶ", box: LAND },
  /* 境目の際に立つ札（旧市街の飲食店街など）が切れないよう、隣の地区を少しだけ見せる */
  ...DISTRICTS4.map((d) => {
    const x0 = Math.max(d.x0 - 160, LAND[0]);
    const x1 = Math.min(d.x1 + 160, LAND[0] + LAND[2]);
    return { id: d.id as ViewId, name: d.name, box: [x0, LAND[1] + 50, x1 - x0, LAND[3] - 50] as Box };
  }),
  { id: "inn", name: "宿のまわり", box: [1450, 1540, 1150, 720] },
];
const inBox = (p: XY, [x, y, w, h]: Box) => p[0] >= x && p[0] <= x + w && p[1] >= y && p[1] <= y + h;

/* ---------------------------------------------------------------- 絵 */

const VERB: Record<string, string> = { pick: "拾う", shake: "揺する", dig: "掘る" };
/** Ver.4 で足した道と面（いまの島の引きの絵に無いもの） */
const OLD_PATHS = new Set(BALKANS.paths.map((p) => p.id));
const OLD_AREAS = new Set(BALKANS.areas.map((a) => a.id));
const NEW_PATHS = D.paths.filter((p) => !OLD_PATHS.has(p.id));
const NEW_AREAS = D.areas.filter((a) => !OLD_AREAS.has(a.id) || a.id === "market-square");
/** いまの島の市場の面（宿が建つ所。引きの絵の古い市場を雪で覆う） */
const OLD_MARKET = BALKANS.areas.find((a) => a.id === "market-square");
/**
 * 島に立つ NPC と立つ所（Ver.4 の島の表。`placeOf` の立ち位置）。絵は島の上と同じ縮尺で、`w` は幅・`h` は足元から頭までの背
 * （ワールド単位）。奥から並べる
 */
const NPCS = keepersOn(D)
  .flatMap(({ keeper, at }) => {
    const a = ART[keeper.id];
    const e = gameSize(keeper.id);
    return a?.src && e ? [{ id: keeper.id, at, w: e.w * a.k, h: e.h * e.anchor[1] * a.k }] : [];
  })
  .sort((a, b) => a.at[1] - b.at[1]);
/** 行き先の点にそのまま立つ NPC の背（宿のネクストレベルニキ・レシピ屋のフレッド。名前を頭の上へ上げる。立たなければ 0） */
const headOn = (p: XY) => NPCS.find(({ at }) => at[0] === p[0] && at[1] === p[1])?.h ?? 0;
/**
 * 名前を出す向き（混む所だけ。既定は点の上）。乗り場は、広場の中に立つタカシおじさん（西）と案内鳥（南東）と、
 * 北の道しるべを避けて、点の右の少し上（`upright`）
 */
const LABEL_AT: Record<string, "below" | "right" | "left" | "upright"> = {
  kitchen: "below",
  busstop: "upright",
  market: "left",
  edit: "below",
  "rest-bazaar": "below",
  "rest-newtown": "left",
  "rest-oldtown": "below",
  "eats-bazaar": "below",
  "eats-newtown": "below",
  "eats-oldtown": "below",
};
/** 島ぜんぶの絵で名前を出す行き先（ほかの名前は寄ってから） */
const ALL_LABELS = new Set(["hostel", "busstop", "deck", "eats-bazaar", "eats-newtown", "eats-oldtown"]);
/** Ver.4 で足した飾り（店構え・ベンチ・停留所・展望台・揺する木・掘る所）。手前（南）を後に描く */
const NEW_DECOR = D.decor.filter((p) => /^(eats-|rest-|ride-stop$|deck$|gather-)/.test(p.zone ?? "")).sort((a, b) => a.y - b.y);
/** 飾りの絵の幅（単位）。島と同じ縮尺（小物の仲間） */
const decorW = (k: string) => (gameSize(k)?.w ?? 0) * K_PROP;
/** 編集所（種の小屋の建物。絵の背を定義の背に合わせる。`art.ts` の `townArt` と同じ縮尺） */
const STUDIO = D.seedShed;
const studioW = (() => {
  const e = STUDIO ? gameSize(STUDIO.art) : null;
  return STUDIO && e ? (e.w * STUDIO.h) / (e.h * e.anchor[1]) : 0;
})();

/** 目録の絵を、足元を (x, y) に合わせて幅 w で置く */
function Pic({ k, x, y, w, src, flip }: { k: string; x: number; y: number; w: number; src?: string; flip?: boolean }) {
  const e = gameSize(k);
  const href = src ?? (e?.src ? smallSrc(e.src) : "");
  if (!href) return null;
  const h = e ? (w * e.h) / e.w : w;
  const [ax, ay] = e?.anchor ?? [0.5, 1];
  return (
    <image href={href} x={flip ? -(x + ax * w) : x - ax * w} y={y - ay * h} width={w} height={h}
      transform={flip ? "scale(-1 1)" : undefined} preserveAspectRatio="none" />
  );
}

/* ---------------------------------------------------------------- 欄 */

export default function DistrictBench({ v, busy, setBusy, api, setView }: Props) {
  const seen = v as Seen;
  const [viewId, setViewId] = useState<ViewId>("all");
  const [here, setHere] = useState<Dest>(START);
  const [walk, setWalk] = useState<{ to: Dest; ms: number; sec: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  /** いちばん新しい口の答え（歩いているあいだに立った・休んだを、着いたときに読む） */
  const latest = useRef(v);
  useEffect(() => {
    latest.current = v;
  }, [v]);
  const svgRef = useRef<SVGSVGElement>(null);
  const [px, setPx] = useState(360);

  const view = VIEWS.find((x) => x.id === viewId) ?? VIEWS[0];
  const [bx, by, bw, bh] = view.box;
  /** 1単位あたりの画素（字と印の大きさを、画面の上で揃える） */
  const ppu = px / bw;
  const u = (n: number) => n / ppu;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setPx(el.clientWidth || 360));
    ro.observe(el);
    setPx(el.clientWidth || 360);
    return () => ro.disconnect();
  }, []);

  /* 道の網（初めの1回だけ組む）と、いまいる所からの最短 */
  const net = useMemo(() => makeGeo(D).roadNet(), []);
  const from = useMemo(() => {
    const e = net.entry(here.at[0], here.at[1]);
    return e ? net.field([e.c], [e.d]) : null;
  }, [net, here]);
  const secTo = (p: XY): number => {
    const e = net.entry(p[0], p[1]);
    if (!from || !e) return Infinity;
    return Math.round(((from[e.c] + e.d) / WALK_SPEED) * 10) / 10;
  };

  const out = useMemo(() => new Map(v.gather.points.map((p) => [`${p.kind}-${p.spot}`, p])), [v.gather.points]);
  const resting = v.stamina.restAt != null;
  const full = v.stamina.v >= v.stamina.max;
  const stoves = seen.cook?.stoves ?? COOK_K.stoves;
  const ready = seen.photo?.ready ?? false;
  const streetName = (id?: string) => seen.gourmet?.streets.find((s) => s.id === id)?.name ?? null;

  const send = async (body: Body4): Promise<Res4> => {
    setBusy(true);
    try {
      const r = await api.act(body);
      if (r.me) setView(r.me);
      return r;
    } finally {
      setBusy(false);
    }
  };

  /** 着いた所で、休む場所なら休み始める（V-D03-4） */
  const arrive = async (to: Dest) => {
    setHere(to);
    setWalk(null);
    const st = latest.current.stamina;
    const near = !!restNear(to.at);
    const op = restIntent(near, st.restAt != null, st.v >= st.max);
    if (op === "rest.start") {
      const r = await send({ type: op });
      setMsg(r.ok ? null : r.why === "full" ? "スタミナは満タンです" : `休めませんでした（${r.why}）`);
    } else if (near && st.v >= st.max) {
      setMsg("スタミナは満タンです");
    } else {
      setMsg(null);
    }
  };

  const go = async (to: Dest) => {
    if (busy || walk || to.key === here.key) return;
    /* 休んでいて、休む場所の外へ歩くなら、先に立つ */
    if (resting && restIntent(!!restNear(to.at), true, full) === "rest.stop") {
      const r = await send({ type: "rest.stop" });
      if (!r.ok && r.why !== "not-now") {
        setMsg(`立てませんでした（${r.why}）`);
        return;
      }
    }
    const sec = secTo(to.at);
    if (!Number.isFinite(sec)) {
      setMsg("そこへは歩いて行けません");
      return;
    }
    const ms = Math.round(Math.min(2400, 300 + sec * 40));
    setMsg(null);
    setWalk({ to, ms, sec });
    if (to.district !== viewId && viewId !== "all" && !(viewId === "inn" && inBox(to.at, view.box))) setViewId(to.district);
    window.setTimeout(() => void arrive(to), ms);
  };

  const take = async (id: string) => {
    const r = await send({ type: "gather", point: id });
    const g = r.ok ? (r.got?.gathered as { food: string; n: number; verb: string } | undefined) : undefined;
    setMsg(r.ok ? (g ? `${foodName(g.food)}を ${g.n} つ${VERB[g.verb] ?? "採"}りました` : null) : `採れませんでした（${r.why}）`);
  };

  const shown = DESTS.filter((d) =>
    viewId === "all" ? d.kind !== "gather" : viewId === "inn" ? inBox(d.at, view.box) : d.district === viewId,
  );

  /* 地図を押した所のいちばん近い行き先へ歩く（見ている範囲の中・画面で 28px 以内） */
  const onMap = (ev: MouseEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return;
    const pt = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse());
    let best: Dest | null = null;
    let bd = u(28);
    for (const d of shown) {
      const dd = Math.hypot(d.at[0] - pt.x, d.at[1] - pt.y);
      if (dd < bd) {
        bd = dd;
        best = d;
      }
    }
    if (best) void go(best);
    else if (viewId === "all") {
      const id = districtAt([pt.x, pt.y]);
      setViewId(id);
    }
  };

  const list = shown
    .filter((d) => d.kind !== "start" || here.key !== "start")
    .map((d) => ({ d, s: secTo(d.at) }))
    .sort((a, b) => a.s - b.s);
  const pos = walk ? walk.to.at : here.at;
  const fs = u(13);
  const at = walk ? null : here;
  const atPoint = at?.gather ? out.get(`${at.gather.kind}-${at.gather.spot}`) : undefined;
  const atStreet = at?.kind === "eats" ? seen.gourmet?.streets.find((s) => s.id === at.street) : undefined;
  const label = (d: Dest) => {
    if (d.kind === "eats") return streetName(d.street) ?? "飲食店街";
    if (d.kind === "gather") {
      const p = out.get(d.key);
      return p ? `${foodName(p.food)}（${VERB[p.verb]}）` : d.name;
    }
    if (viewId === "all" && d.kind === "rest") return `休む場所（${NAME_OF[d.district]}）`;
    return d.name;
  };

  return (
    <section className="lv4-card ds4" aria-labelledby="ds4-h">
      <h2 id="ds4-h" className="lv4-h">島の地区</h2>

      <div className="ds4-tabs" role="tablist" aria-label="見る範囲">
        {VIEWS.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={x.id === viewId}
            className={`ds4-tab${x.id === viewId ? " is-on" : ""}`} onClick={() => setViewId(x.id)}>
            {x.name}
          </button>
        ))}
      </div>

      <div ref={wrapRef} className="ds4-map" style={{ aspectRatio: `${bw} / ${bh}`, maxWidth: `calc(68vh * ${(bw / bh).toFixed(3)})` }}>
        <svg ref={svgRef} viewBox={`${bx} ${by} ${bw} ${bh}`} role="img" aria-label={`${view.name}の地図`} onClick={onMap}>
          {D.poster ? (
            <image href={posterSrc(D.poster.wide.src)} x={D.poster.wide.x0} y={D.poster.wide.y0} width={D.poster.wide.w}
              height={D.poster.wide.h} preserveAspectRatio="none" className="ds4-poster" />
          ) : null}
          {DISTRICTS4.map((d) => (
            <rect key={d.id} x={d.x0} y={0} width={d.x1 - d.x0} height={D.world.h} className={`ds4-tint is-${d.id}`} />
          ))}
          {DISTRICTS4.slice(1).map((d) => (
            <line key={d.id} x1={d.x0} y1={LAND[1]} x2={d.x0} y2={LAND[1] + LAND[3]} className="ds4-edge"
              strokeWidth={u(2)} strokeDasharray={`${u(8)} ${u(6)}`} />
          ))}

          {/* Ver.4 で足した道と面（石畳）。宿が建つ所の古い市場は雪で覆い、宿の台所の古い井戸とぶどう棚は石畳で覆う */}
          <defs>
            <pattern id="ds4-cob" patternUnits="userSpaceOnUse" width={84} height={44}>
              <rect width={84} height={44} className="ds4-cob-base" />
              <image href="/game/prop/paving-1.webp" x={-2} y={-1} width={88} height={46} preserveAspectRatio="none" />
            </pattern>
          </defs>
          {OLD_MARKET ? <ellipse cx={OLD_MARKET.x} cy={OLD_MARKET.y - 40} rx={OLD_MARKET.rx + 20} ry={OLD_MARKET.ry + 90} className="ds4-snow" /> : null}
          <ellipse cx={D.kitchen.x} cy={D.kitchen.y} rx={D.kitchen.rx} ry={D.kitchen.ry} className="ds4-area" fill="url(#ds4-cob)" />
          {NEW_PATHS.map((p) => (
            <polyline key={p.id} points={p.pts.map((q) => q.join(",")).join(" ")} className="ds4-lane" stroke="url(#ds4-cob)" strokeWidth={p.w} />
          ))}
          {NEW_AREAS.map((a) => (
            <ellipse key={a.id} cx={a.x} cy={a.y} rx={a.rx} ry={a.ry} fill="url(#ds4-cob)"
              className={`ds4-area${a.id.startsWith("rest-") ? " is-rest" : a.id.startsWith("eats-") ? " is-eats" : ""}`} />
          ))}

          {/* 市場の屋台（宿の西どなりへ寄せた）・宿・コンロの置き場 */}
          {D.market.stalls.map(([x, y], i) => (
            <Pic key={`st${i}`} k={`market-stall-${(i % 3) + 1}`} x={x} y={y} w={95} />
          ))}
          {D.inn ? <Pic k={D.inn.art} x={D.inn.x} y={D.inn.y} w={D.inn.footprint.w + 30} /> : null}
          {STOVES4.map(([x, y], i) =>
            i < stoves ? (
              <image key={`sv${i}`} href={`/game/stove/stove-${i + 1}-closed.webp`} x={x - 26} y={y - 60} width={52} height={60} />
            ) : (
              <ellipse key={`sv${i}`} cx={x} cy={y - 12} rx={26} ry={16} className="ds4-slot" strokeWidth={u(1.5)} />
            ),
          )}
          {/* 編集所（引きの絵の種の小屋の上に重ねる）と、Ver.4 で足した飾り（店構え・ベンチ・停留所・展望台・揺する木・掘る所） */}
          {STUDIO && studioW ? <Pic k={STUDIO.art} x={STUDIO.x} y={STUDIO.y} w={studioW} /> : null}
          {NEW_DECOR.map((p, i) => <Pic key={`n${i}`} k={p.art} x={p.x} y={p.y} w={decorW(p.art)} flip={p.flip} />)}
          {/* 島に立つ NPC（島の上と同じ縮尺。足元が立ち位置） */}
          {NPCS.map(({ id, at: [x, y], w }) => (
            <Pic key={id} k={id} x={x} y={y} w={w} />
          ))}

          {/* 採集の場所（出ているものは食材の絵） */}
          {(viewId === "all" ? [] : DESTS.filter((d) => d.kind === "gather" && inBox(d.at, view.box))).map((d) => {
            const p = out.get(d.key);
            return p ? (
              <g key={d.key} className="ds4-gather">
                <circle cx={d.at[0]} cy={d.at[1]} r={u(13)} />
                <image href={materialArt(p.food as MaterialId)} x={d.at[0] - u(11)} y={d.at[1] - u(11)} width={u(22)} height={u(22)} />
              </g>
            ) : (
              <circle key={d.key} cx={d.at[0]} cy={d.at[1]} r={u(5)} className="ds4-gather-off" />
            );
          })}

          {/* 展望台 */}
          <g className={`ds4-deck${ready ? "" : " is-blind"}`}>
            <circle cx={DECK4[0]} cy={DECK4[1]} r={u(10)} strokeWidth={u(2.5)} />
            <circle cx={DECK4[0]} cy={DECK4[1]} r={u(4)} />
          </g>

          {/* 名前 */}
          {shown.filter((d) => d.kind !== "gather" && d.kind !== "start" && (viewId !== "all" || ALL_LABELS.has(d.key))).map((d) => {
            const side = LABEL_AT[d.key];
            const dx = side === "right" || side === "upright" ? u(14) : side === "left" ? -u(14) : 0;
            const dy = side === "below" ? u(26) : side === "upright" ? -u(8) : side ? u(5) : -u(14) - headOn(d.at);
            return (
              <text key={`t-${d.key}`} x={d.at[0] + dx} y={d.at[1] + dy} fontSize={fs} strokeWidth={u(3.5)}
                className={`ds4-lb${side === "right" || side === "upright" ? " is-start" : side === "left" ? " is-end" : ""}`}>
                {label(d)}
              </text>
            );
          })}
          {viewId === "all"
            ? DISTRICTS4.map((d) => (
                <text key={`dn-${d.id}`} x={(Math.max(d.x0, LAND[0]) + Math.min(d.x1, LAND[0] + LAND[2])) / 2} y={LAND[1] + u(26)}
                  fontSize={u(17)} strokeWidth={u(4)} className="ds4-lb is-district">
                  {d.name}
                </text>
              ))
            : null}

          {/* いまここ */}
          <g className="ds4-me" style={{ transform: `translate(${pos[0]}px, ${pos[1]}px)`, transition: walk ? `transform ${walk.ms}ms linear` : "none" }}>
            <circle r={u(11)} strokeWidth={u(3)} />
            <circle r={u(4)} className="ds4-me-c" />
          </g>
        </svg>
      </div>

      <div className="ds4-here" role="status">
        {walk ? (
          <p className="ds4-now">{label(walk.to)}へ歩いています（歩いて {walk.sec} 秒）</p>
        ) : (
          <p className="ds4-now">
            いま: {label(here)}<span className="ds4-dist">{NAME_OF[here.district]}</span>
          </p>
        )}
        {resting ? (
          <p className="ds4-rest">
            ベンチで休んでいます。スタミナ {v.stamina.v}/{v.stamina.max}
            {v.stamina.nextAt ? `・次の1つ ${clock(v.stamina.nextAt)}` : ""}
          </p>
        ) : null}
        {at?.kind === "deck" && !ready ? <p className="ds4-say">まだ、遠くに何も見えません</p> : null}
        {atStreet ? (
          <p className="ds4-say">
            空席 {atStreet.seats.filter((x) => x.free).length}/{atStreet.seats.length}
          </p>
        ) : null}
        {at?.gather && !atPoint ? <p className="ds4-say">いまは何も採れません</p> : null}
        {msg ? <p className="ds4-msg">{msg}</p> : null}
        <div className="lv4-row">
          {atPoint ? (
            <button type="button" className="lv4-btn is-gold" disabled={busy || (atPoint.kind === "shake" && !v.gather.canShake)}
              onClick={() => void take(atPoint.id)}>
              {foodName(atPoint.food)}を{VERB[atPoint.verb]}
            </button>
          ) : null}
          {resting ? (
            <button type="button" className="lv4-btn is-sub" disabled={busy}
              onClick={() => void send({ type: "rest.stop" }).then((r) => setMsg(r.ok ? null : `立てませんでした（${r.why}）`))}>
              立つ
            </button>
          ) : null}
        </div>
      </div>

      <ul className="ds4-dests" aria-label="行き先">
        {list.map(({ d, s }) => (
          <li key={d.key}>
            <button type="button" className={`ds4-dest is-${d.kind}${d.key === here.key ? " is-here" : ""}`}
              disabled={busy || !!walk || d.key === here.key} onClick={() => void go(d)}>
              <span className="ds4-dn">{label(d)}</span>
              <span className="ds4-ds">{d.key === here.key ? "いまここ" : `歩いて ${s} 秒`}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
