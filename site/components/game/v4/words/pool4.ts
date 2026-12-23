/**
 * **話す人ごとの、言葉の束を組む**（表 `*.data.ts` → `pick4.ts` の `Word4`）。
 *
 * 住人は「その人だけが話すこと」＋「誰でも話せる旅の話」＋「あいさつ・気づき・続けて話したとき」。案内役は自分の表だけ。
 * **旅の話の id は、出来事の鍵で作る**（`c.<src>`）。口調が違っても、その人だけの話でも、案内役の話でも同じになるので、
 * だれかから聞いた出来事は、その日も、そのあと 14 日も、ほかの人から聞かない。
 */

import { COMMON4 } from "./common.data";
import { FOLK4 } from "./folk.data";
import { DOW4, HELLO4, PRE4, TURN4 } from "./hello.data";
import { NOTICE4 } from "./notice.data";
import { NPC4, type Npc4, type NpcId4 } from "./npc.data";
import { PRIO4, type Kind4, type When4, type Word4 } from "./pick4";
import { BAND_FROM4, type Band4 } from "./clock4";
import { ACCENT4, TONE_BACK4, TONE_OF4, type Tone4 } from "./tones.data";

const BANDS: readonly Band4[] = BAND_FROM4.map(([, b]) => b);
/** 時期ごとの優先（当日の出来事・きのうの自分・14日後の思い出） */
const PHASE_PRIO = { "0": PRIO4.event, "1": PRIO4.yesterday, "14": PRIO4.clock + 5 } as const;
/** 続けて話したときの短い言葉は、日をまたいだらまた言ってよい */
const TURN_COOL = 1;

/** 気づきの言葉は、別の出来事が続いた週でも、同じ言い方を7日のうちに2度しない */
const EV_COOL = 7;

/** 住人の口調の型（表に無い人は「ふつう」） */
export const toneOf4 = (icon: string): Tone4 => TONE_OF4[icon] ?? "plain";
/** 案内役か */
export const isNpc4 = (who: string): who is NpcId4 => who in NPC4;

/** その口調の言い方（無ければ、借りる型の言い方。元気な人は、借りた言い切りに「！」を付ける） */
const sayAs = (say: Partial<Record<Tone4, string>>, tone: Tone4): string | undefined => say[tone] ?? cheer(say[TONE_BACK4[tone]], tone);
const cheer = <T extends string | undefined>(t: T, tone: Tone4) => (t && tone === "lively" ? t.replace(/([^！？か])$/u, "$1！") : t);
/** その人の語尾のくせを付ける */
const accent = (icon: string, text: string) => (ACCENT4[icon] ? text.replace(...ACCENT4[icon]) : text);
/** 旅の話の id（出来事ごとに1つ） */
const tripId = (src: string) => `c.${src}`;

const word = (id: string, kind: Kind4, prio: number, text: string, more: { when?: When4; cool?: number; once?: string; src?: string } = {}): Word4 => ({
  id,
  who: "any",
  kind,
  prio,
  text,
  ...more,
});

function npcPool(who: NpcId4, n: Npc4): Word4[] {
  const id = (s: string) => `${who.slice(4)}.${s}`;
  return [
    ...n.own.map((t, i) => word(id(`o${i}`), "own", PRIO4.own, t)),
    ...n.trip.map(([t, src]) => word(tripId(src), "trip", PRIO4.own, t, { src })),
    ...n.guide.map((t, i) => word(id(`g${i}`), "guide", PRIO4.guide, t)),
    /* 案内役の時刻のあいさつは1つの帯に1本。毎日会う人なので、2日あけてまた言う */
    ...BANDS.map((b) => word(id(`h.${b}`), "clock", PRIO4.clock, n.hello[b], { when: { band: [b] }, cool: NPC_HELLO_COOL })),
    ...(["again", "bye", "quick"] as const).flatMap((k) => n[k].map((t, i) => word(id(`${k}${i}`), k, PRIO4.clock, t, { cool: TURN_COOL }))),
    ...n.notice.map((e, i) => word(id(`e${i}`), "event", PHASE_PRIO[e.phase], e.text, { when: { event: e.event, phase: e.phase }, cool: EV_COOL })),
  ];
}
/** 案内役の時刻のあいさつを、また言ってよくなるまでの日数 */
export const NPC_HELLO_COOL = 8;

function folkPool(icon: string): Word4[] {
  const tone = toneOf4(icon);
  const back = TONE_BACK4[tone];
  const me = FOLK4.find((f) => f.icon === icon);
  const out: Word4[] = [];
  if (me) {
    me.trip.forEach(([t, src]) => out.push(word(tripId(src), "own", PRIO4.own, t, { src })));
    out.push(word(`p${me.no}.s`, "isle", PRIO4.trip, me.isle), word(`p${me.no}.g`, "guide", PRIO4.guide, me.guide));
  }
  for (const c of COMMON4) {
    if (me?.trip.some(([, src]) => src === c.src)) continue; // 自分の言い方を持つ出来事
    const t = sayAs(c.say, tone);
    if (t) out.push(word(tripId(c.src), "trip", PRIO4.trip, t, { src: c.src }));
  }
  for (const b of BANDS) HELLO4[b][tone].forEach((t, i) => out.push(word(`h.${b}.${tone}.${i}`, "clock", PRIO4.clock, t, { when: { band: [b] } })));
  DOW4.forEach((d, i) => {
    const t = sayAs(d, tone);
    if (t) out.push(word(`w${i}.${back}`, "clock", PRIO4.clock, t, { when: { dow: [i] }, once: "dow" }));
  });
  PRE4.forEach((p, i) => {
    const t = sayAs(p, tone);
    if (t) out.push(word(`n${i}`, "clock", PRIO4.clock, t, { when: { band: ["pre"], night: true }, once: "pre" }));
  });
  for (const k of ["again", "bye", "quick"] as const) TURN4[k][tone].forEach((t, i) => out.push(word(`${k}.${tone}.${i}`, k, PRIO4.clock, t, { cool: TURN_COOL })));
  for (const n of NOTICE4) {
    if (n.tone !== back) continue;
    n.text.forEach((t, i) => out.push(word(`e.${n.event}.${n.phase}.${back}.${i}`, "event", PHASE_PRIO[n.phase], cheer(t, tone), { when: { event: n.event, phase: n.phase }, cool: EV_COOL })));
  }
  return out.map((w) => ({ ...w, text: accent(icon, w.text) }));
}

const pools = new Map<string, readonly Word4[]>();

/**
 * その人が話せる言葉の全部（1度組んだら使い回す）。
 * @param who 住人の `icon` か、案内役の id
 * @return 言葉
 */
export function poolOf4(who: string): readonly Word4[] {
  let p = pools.get(who);
  if (!p) {
    p = isNpc4(who) ? npcPool(who, NPC4[who]) : folkPool(who);
    pools.set(who, p);
  }
  return p;
}
