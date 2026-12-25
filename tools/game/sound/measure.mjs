/**
 * **作った音を、数で確かめる表。** 耳では聴けないので、依頼の数（長さ・高さ・帯）と、割れ・ぷつ音・大きさを波形から測る。
 *
 *     nice -n 19 node tools/game/sound/measure.mjs            # 表を出す
 *     nice -n 19 node tools/game/sound/measure.mjs --json     # 機械で読む形
 *
 * 終了コード 0=全部合っている / 1=外れた行がある
 *
 * 狙いの数は `WANT`（依頼の数を写したもの。`cues.ts` の作りとは別に書き、作りを直してもこちらは動かさない）。
 */
import { fileURLToPath } from "node:url";
import { world } from "./load.mjs";
import { centroid, db, near, peak, share, tallest } from "./wav.mjs";

/**
 * 依頼の数。`ms` 長さ／`band` この帯に強さの `in` 割以上／`tones` この高さに山がある（±3%）／`glide` 始めと終わりの高さ／
 * `db` 押す音を 0 とした大きさ
 */
export const WANT = {
  "step.snow": { ms: 130, band: [1200, 4500], in: 0.85, db: -13 },
  "step.cobble": { ms: 70, tones: [1700, 3100], db: -13 },
  "step.pave": { ms: 60, tones: [900, 2200], db: -13 },
  "step.board": { ms: 110, tones: [160, 320], db: -13 },
  "step.gravel": { ms: 130, band: [1200, 6500], in: 0.85, db: -13 },
  shake: { ms: 260, band: [1500, 6000], in: 0.8, db: -3 },
  dig: { ms: 110, band: [80, 2600], in: 0.85, db: -3 },
  pick: { ms: 60, band: [1800, 5500], in: 0.85, db: -3 },
  fall: { ms: 280, glide: [1250, 520], db: -9 },
  land: { ms: 90, db: -3 },
  get: { ms: 160, tones: [587.33, 880], db: -3 },
  first: { ms: 320, tones: [587.33, 698.46, 880, 1174.66], db: -3 },
  deny: { ms: 90, glide: [200, 160], db: -10 },
  "ui.press": { ms: 35, tones: [1400], db: 0 },
  "ui.decide": { ms: 70, tones: [783.99], db: 0 },
  "ui.close": { ms: 60, tones: [587.33], db: -3 },
  "say.bird": { ms: 110, glide: [1400, 1600], top: 1900, db: -7 },
  "say.nextlevel": { ms: 90, glide: [330, 392], db: -7 },
  "say.takashi": { ms: 90, glide: [220, 196], db: -7 },
  "say.chef": { ms: 90, glide: [175, 208], db: -7 },
  "say.fred": { ms: 90, glide: [294, 349], db: -7 },
  "cook.now1": { tones: [880, 1320] },
  "cook.now2": { tones: [1046.5, 1569.75] },
  "cook.now3": { tones: [1174.66, 1762] },
  "cook.now4": { tones: [1396.91, 2095.4] },
  "cook.now5": { tones: [1567.98, 2352] },
  "cook.now6": { tones: [1760, 2640] },
};
/** 輪: 強さの帯と、束の基準の大きさ */
export const WANT_LOOP = { wind: { band: [150, 1600], db: -24 }, water: { band: [250, 2600], db: -18 }, market: { band: [80, 2200], db: -20 }, hearth: { band: [90, 4800], db: -20 } };

/**
 * スマホの内蔵スピーカーで残る大きさの線。`hz` より上だけで測り直して、`lose` dB を超えて小さくならない。足音は、同じ条件の
 * いちばん近い水の音より `over` dB 以上大きい（桟橋・橋は水のそばに在る）。
 * **450Hz という境は推定**（機種で違う。実機では確かめていない）
 */
export const SMALL = { hz: 450, lose: 6, over: 2 };
/** `SMALL.hz` より下を切る（24dB/oct） */
const small = (x, sr, biquad) => {
  const a = biquad("hp", SMALL.hz, 0.54, sr);
  const b = biquad("hp", SMALL.hz, 1.31, sr);
  return x.map((v) => b(a(v)));
};

/** 短い区間の高さ（自分とのずれの重なりから。純音に近い音だけ） */
export function pitch(x, sr, lo, hi) {
  let best = -Infinity;
  let at = 0;
  const score = (lag) => {
    let a = 0;
    let b = 0;
    let c = 0;
    for (let i = 0; i + lag < x.length; i++) {
      a += x[i] * x[i + lag];
      b += x[i] ** 2;
      c += x[i + lag] ** 2;
    }
    return a / Math.sqrt(b * c + 1e-20);
  };
  const s = [];
  for (let lag = Math.floor(sr / hi); lag <= Math.ceil(sr / lo); lag++) s[lag] = score(lag);
  for (let lag = Math.floor(sr / hi) + 1; lag < Math.ceil(sr / lo); lag++) {
    if (s[lag] > best + 1e-4 && s[lag] >= s[lag - 1] && s[lag] >= s[lag + 1]) {
      best = s[lag];
      at = lag + (s[lag - 1] - s[lag + 1]) / (2 * (s[lag - 1] - 2 * s[lag] + s[lag + 1]) || 1);
    }
  }
  return at ? sr / at : 0;
}

/** 音1つを測る */
export function look(x, sr, loud) {
  const half = Math.round(0.002 * sr);
  return {
    ms: (x.length / sr) * 1000,
    peak: db(peak(x)),
    loud,
    hz: centroid(x, sr),
    head: Math.abs(x[0]),
    tail: peak(x.slice(-2)),
    /* 始めと終わりの 2ms の中でいちばん大きい段（隣どうしの差） */
    step: Math.max(...[x.slice(0, half), x.slice(-half)].map((s) => s.reduce((m, v, i) => (i ? Math.max(m, Math.abs(v - s[i - 1])) : m), 0))),
    clip: x.reduce((n, v) => n + (Math.abs(v) >= 0.999 ? 1 : 0), 0),
  };
}

/**
 * 表の音を全部測って、外れを並べる
 * @param {(name: string) => any} load `load.mjs` の `world()`
 * @return {{rows: object[], bad: string[]}} 測った値と、外れ
 */
export function checkAll(load) {
  const { CUES, LOOPS } = load("cues");
  const { cueWave, loopWave } = load("bank");
  const { loud, LOUD_MS, biquad } = load("dsp");
  const { UI0 } = load("mix");
  const rows = [];
  const bad = [];
  const no = (id, why) => bad.push(`${id}: ${why}`);
  for (const [id, d] of Object.entries(CUES)) {
    const w = WANT[id] ?? {};
    for (let v = 0; v < (d.vary ?? 1); v++) {
      const { x, sr } = cueWave(id, v);
      const m = look(x, sr, loud(x, sr, LOUD_MS) - UI0);
      const row = { id: `${id}#${v}`, ...m, small: loud(small(x, sr, biquad), sr, LOUD_MS) - UI0 };
      rows.push(row);
      if (!(Math.abs(m.ms - (w.ms ?? d.spec.ms)) <= 1)) no(row.id, `長さ ${m.ms.toFixed(1)}ms（狙い ${w.ms ?? d.spec.ms}）`);
      if (!(Math.abs(m.loud - (w.db ?? d.db)) <= 0.5)) no(row.id, `大きさ ${m.loud.toFixed(1)}dB（狙い ${w.db ?? d.db}）`);
      if (!(m.loud - row.small <= SMALL.lose)) no(row.id, `${SMALL.hz}Hz より上だけでは ${row.small.toFixed(1)}dB（${(m.loud - row.small).toFixed(1)}dB 小さくなる。線は ${SMALL.lose}）`);
      if (!(m.peak <= -4.9)) no(row.id, `山 ${m.peak.toFixed(1)}dBFS（−4.9 まで。つまみを上げきると +3.9 されるため）`);
      if (m.clip) no(row.id, `割れ ${m.clip}`);
      if (!(m.head <= 1e-3 && m.tail <= 1e-3)) no(row.id, `始まりか終わりが 0 でない（${m.head.toFixed(4)}・${m.tail.toFixed(4)}）`);
      if (w.band) {
        row.share = share(x, sr, ...w.band);
        if (!(row.share >= w.in)) no(row.id, `${w.band.join("〜")}Hz に入る強さ ${(row.share * 100).toFixed(0)}%（狙い ${w.in * 100}% 以上）`);
        if (!(m.hz >= w.band[0] && m.hz <= w.band[1])) no(row.id, `中心 ${m.hz.toFixed(0)}Hz が帯の外`);
      }
      for (const hz of w.tones ?? []) {
        const at = near(x, sr, hz, 0.05);
        (row.tones ??= []).push(Math.round(at.hz));
        if (Math.abs(at.hz / hz - 1) > 0.035 || at.db < -14) no(row.id, `${hz}Hz の山が無い（いちばん近い山 ${at.hz.toFixed(0)}Hz・${at.db.toFixed(1)}dB）`);
      }
      if (w.glide) {
        const n = x.length;
        /* 始めは立ち上がりのあと、終わりは消えかけの前を測る */
        const win = Math.round(Math.min(n * 0.22, (6 * sr) / Math.min(...w.glide)));
        const lo = Math.min(...w.glide) * 0.7;
        const hi = Math.max(...w.glide, w.top ?? 0) * 1.35;
        const a = pitch(x.slice(Math.round(n * 0.04), Math.round(n * 0.04) + win), sr, lo, hi);
        const b = pitch(x.slice(n - win - Math.round(n * 0.03), n - Math.round(n * 0.03)), sr, lo, hi);
        row.glide = [Math.round(a), Math.round(b)];
        /* 滑る途中を窓で測るので、ずれは広めに見る */
        if (Math.abs(a / w.glide[0] - 1) > 0.13) no(row.id, `始めの高さ ${a.toFixed(0)}Hz（狙い ${w.glide[0]}）`);
        if (Math.abs(b / w.glide[1] - 1) > 0.13) no(row.id, `終わりの高さ ${b.toFixed(0)}Hz（狙い ${w.glide[1]}）`);
        if (w.top) {
          const c = pitch(x.slice(Math.round(n * 0.4), Math.round(n * 0.52)), sr, lo, hi);
          row.top = Math.round(c);
          if (Math.abs(c / w.top - 1) > 0.06) no(row.id, `まん中の高さ ${c.toFixed(0)}Hz（狙い ${w.top}）`);
        }
      }
    }
  }
  for (const [id, d] of Object.entries(LOOPS)) {
    const w = WANT_LOOP[id];
    const { x, sr } = loopWave(id);
    const m = look(x, sr, loud(x, sr) - UI0);
    const row = { id: `loop.${id}`, ...m, small: loud(small(x, sr, biquad), sr) - UI0, share: share(x, sr, ...w.band) };
    /* つなぎ目: 終わりの1粒と頭の1粒の段が、ふだんの隣どうしの段の範囲に収まるか。前後 10ms の大きさの差 */
    const gap = Math.abs(x[0] - x[x.length - 1]);
    let usual = 0;
    for (let i = 1; i < x.length; i++) usual = Math.max(usual, Math.abs(x[i] - x[i - 1]));
    row.seam = gap / usual;
    row.head = row.tail = 0;
    rows.push(row);
    if (!(Math.abs(m.ms - d.spec.ms) <= 1)) no(row.id, `長さ ${m.ms.toFixed(1)}ms`);
    if (!(Math.abs(m.loud - w.db) <= 0.5)) no(row.id, `大きさ ${m.loud.toFixed(1)}dB（狙い ${w.db}）`);
    if (m.clip || !(m.peak <= -12)) no(row.id, `山 ${m.peak.toFixed(1)}dBFS（−12 まで）・割れ ${m.clip}`);
    if (!(row.seam <= 1)) no(row.id, `つなぎ目の段が、ふだんの段の ${row.seam.toFixed(2)} 倍`);
    if (!(row.share >= 0.9)) no(row.id, `${w.band.join("〜")}Hz に入る強さ ${(row.share * 100).toFixed(0)}%`);
  }
  const water = rows.find((r) => r.id === "loop.water").small;
  for (const r of rows) {
    if (r.id.startsWith("step.") && !(r.small >= water + SMALL.over)) no(r.id, `${SMALL.hz}Hz より上だけでは ${r.small.toFixed(1)}dB で、水（${water.toFixed(1)}dB）に埋もれる`);
  }
  return { rows, bad };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { rows, bad } = checkAll(world());
  if (process.argv.includes("--json")) console.log(JSON.stringify({ rows, bad }));
  else {
    console.log("音              長さ   山dBFS  大きさ(押す=0)  450Hzより上  中心Hz  帯の割合  高さ");
    for (const r of rows) {
      console.log([r.id.padEnd(15), `${r.ms.toFixed(0)}ms`.padStart(7), r.peak.toFixed(1).padStart(7), r.loud.toFixed(1).padStart(8), r.small.toFixed(1).padStart(12), r.hz.toFixed(0).padStart(10), r.share ? `${(r.share * 100).toFixed(0)}%`.padStart(7) : "      -", [r.tones?.join("・"), r.glide?.join("→"), r.seam !== undefined ? `つなぎ目 ${r.seam.toFixed(2)}` : ""].filter(Boolean).join(" ")].join(" "));
    }
    console.log(bad.length ? `\n外れ ${bad.length}\n  ✕ ${bad.join("\n  ✕ ")}` : `\n${rows.length} 本とも、依頼の数に合っている`);
  }
  process.exit(bad.length ? 1 : 0);
}
