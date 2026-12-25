/** 譜面と合図を、島と同じ波形で重ねて鳴らす計算（書き出し・自己テスト・音つきの動画が使う） */

/** 左右に振る（`StereoPannerNode` のモノラルの式と同じ） */
export const sides = (pan) => {
  const x = ((Math.max(-1, Math.min(1, pan)) + 1) / 2) * (Math.PI / 2);
  return [Math.cos(x), Math.sin(x)];
};

/** 左右2本の空の帯 */
export const tape = (sec, sr) => [new Float32Array(Math.ceil(sec * sr)), new Float32Array(Math.ceil(sec * sr))];

/**
 * 波形1つを帯に重ねる。標本化と速さが違えば、隣どうしのあいだを埋める
 * @param {Float32Array[]} ch 帯
 * @param {number} sr 帯の標本化
 * @param {{x: Float32Array, sr: number}} w 波形
 * @param {{at: number, gain?: number, pan?: number, rate?: number, until?: number}} o 秒・倍率・左右・速さ・途中で止める秒
 */
export function lay(ch, sr, w, { at, gain = 1, pan = 0, rate = 1, until = Infinity }) {
  const [l, r] = sides(pan);
  const step = (w.sr * rate) / sr;
  const from = Math.round(at * sr);
  const n = Math.min(Math.floor((w.x.length - 1) / step), ch[0].length - from);
  const end = Math.round(until * sr) - from;
  for (let i = Math.max(0, -from); i < n; i++) {
    const p = i * step;
    const k = Math.floor(p);
    const f = p - k;
    let v = (w.x[k] * (1 - f) + w.x[k + 1] * f) * gain;
    if (i > end) v *= Math.max(0, 1 - (i - end) / (0.008 * sr));
    ch[0][from + i] += v * l;
    ch[1][from + i] += v * r;
  }
}

/** 1秒あたりの音の数（全体の平均と、10秒の窓の最大） */
export function density(at, sec) {
  let max = 0;
  for (const t of at) max = Math.max(max, at.filter((u) => u >= t && u < t + 10).length / 10);
  return { mean: at.length / sec, max };
}

/** 曲1案 */
export function song(load, tune, sec, sr) {
  const { eventsOf, lapOf, noteOf } = load("music");
  const { makeSync } = load("bank");
  const waves = new Map();
  const wave = ({ key, def }) => waves.get(key) ?? waves.set(key, makeSync(def.spec, def.db, sr)).get(key);
  const ch = tape(sec, sr);
  const notes = [];
  const lead = 0.05;
  for (let base = lead; base < sec; base += lapOf(tune)) {
    for (const e of eventsOf(tune)) {
      const at = base + e.at;
      if (at >= sec - 0.1) continue;
      const n = noteOf(e.inst, e.midi, e.sec);
      lay(ch, sr, wave(n), { at, gain: e.vel, pan: e.pan, rate: n.rate });
      notes.push({ ...e, at });
    }
  }
  const fade = 4 * sr;
  for (const c of ch) for (let i = 0; i < fade; i++) c[c.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
  /* 消えていく所の音は、測るのに向かない */
  return { ch, notes: notes.filter((n) => n.at < sec - 4 && n.inst !== "shaker"), dense: density(notes.map((n) => n.at), sec) };
}

/** 節1案（小・大・章の終わり を並べる） */
export function jingle(load, set, sr) {
  const { jingleNotes, JINGLE } = load("score");
  const { noteOf } = load("music");
  const { makeSync } = load("bank");
  const sizes = ["small", "big", "end"];
  const ch = tape(0.05 + sizes.reduce((s, k) => s + JINGLE[k].ms / 1000 + 1.2, 0), sr);
  const notes = [];
  const marks = [];
  let t = 0.05;
  for (const size of sizes) {
    const one = tape(JINGLE[size].ms / 1000, sr);
    const { melody, under } = jingleNotes(size);
    for (const [list, inst, pan, k] of [[melody, set.lead, 0.1, 1], [under, set.under, -0.2, 0.7]]) {
      for (const [at, midi, sec, vel] of list) {
        const n = noteOf(inst, midi, Math.round(sec * 100) / 100);
        lay(one, sr, makeSync(n.def.spec, n.def.db, sr), { at, gain: vel * k, pan, rate: n.rate });
        if (list === melody) notes.push({ at: t + at, midi, sec, inst, part: "melody" });
      }
    }
    if (set.bell && size !== "small") {
      const last = melody.at(-1);
      const n = noteOf("bell", last[1] + 12, 1);
      lay(one, sr, makeSync(n.def.spec, n.def.db, sr), { at: last[0], gain: 0.7, pan: 0.3, rate: n.rate });
    }
    /* 決めた長さで必ず終わる。最後の 25% をなめらかに消す */
    const tail = Math.round(one[0].length * 0.25);
    for (const c of one) for (let i = 0; i < tail; i++) c[c.length - 1 - i] *= 0.5 - 0.5 * Math.cos((Math.PI * i) / tail);
    const from = Math.round(t * sr);
    one.forEach((c, k) => ch[k].set(c, from));
    marks.push({ size, at: t, ms: JINGLE[size].ms });
    t += JINGLE[size].ms / 1000 + 1.2;
  }
  return { ch, notes, marks };
}

/** 効果音の見本。合図を順に出して、島と同じ対応（`route.ts`）で鳴らす */
export function effects(load, sr) {
  const { routeOf } = load("route");
  const { CUES } = load("cues");
  const { cueWave } = load("bank");
  const list = [];
  const plays = [];
  let t = 0.2;
  const say = (label) => list.push([t, label]);
  let v = 0;
  const ev = (e, gap) => {
    for (const p of routeOf(e)) plays.push({ ...p, v: v++ % (CUES[p.id].vary ?? 1), at: t + (p.delay ?? 0) });
    t += gap;
  };
  for (const [ground, name] of [["snow", "雪を歩く"], ["cobble", "石畳を歩く"], ["pave", "舗道を歩く"], ["board", "板を歩く"], ["gravel", "砂利を歩く"], ["stairs", "石段を歩く"]]) {
    say(name);
    for (let i = 0; i < 8; i++) ev({ id: "step", ground }, 0.3);
    t += 0.5;
  }
  say("木を揺する → 落ちる → 着く → 手に入る");
  ev({ id: "shake1" }, 0.32);
  ev({ id: "shake2" }, 0.3);
  ev({ id: "fall" }, 0.28);
  ev({ id: "land" }, 0.35);
  ev({ id: "get" }, 1);
  say("掘る → 手に入る");
  ev({ id: "dig1" }, 0.3);
  ev({ id: "dig2" }, 0.35);
  ev({ id: "get" }, 1);
  say("拾う → 初めての品");
  ev({ id: "pick" }, 0.35);
  ev({ id: "first" }, 1.1);
  say("断る");
  ev({ id: "deny" }, 0.9);
  say("押す・決める・閉じる");
  for (const id of ["ui.press", "ui.decide", "ui.close"]) {
    plays.push({ id, v: 0, at: t });
    t += 0.5;
  }
  t += 0.4;
  say("火にかける → 前ぶれ → 合図（1台目・2台目・3台目）→ 押せた → できた");
  ev({ id: "cookStart", slot: 1 }, 1);
  plays.push({ id: "cook.soon", v: 0, at: t });
  t += CUES["cook.soon"].spec.ms / 1000;
  for (const k of [1, 2, 3]) {
    plays.push({ id: `cook.now${k}`, v: 0, at: t });
    t += 0.55;
  }
  ev({ id: "cookHit", slot: 2 }, 0.6);
  ev({ id: "cookDone", slot: 2 }, 1.2);
  say("お金（4・25・300 コイン）");
  for (const n of [4, 25, 300]) ev({ id: "coin", n }, 0.9);
  say("扉（木・鈴つき・シャッター）");
  for (const door of ["wood", "bell", "shutter"]) ev({ id: "open", door }, 1.2);
  say("バスの扉と発車");
  ev({ id: "busOut" }, 2.8);
  say("声（案内鳥・ニキ・タカシ・シェフ・フレッド）");
  for (const who of ["bird", "nextlevel", "takashi", "chef", "fred"]) ev({ id: "talkLine", who }, 0.6);
  const ch = tape(t + 0.3, sr);
  for (const p of plays) lay(ch, sr, cueWave(p.id, p.v), p);
  return { ch, list };
}

/**
 * **書き出した波形の中に、譜面どおりの高さと拍があるか。** 1音ずつ、鳴る前と後で、その高さの強さがどれだけ上がったかを見る。
 * 半音ずつの高さを並べて比べ、譜面の高さが、すぐ隣の半音より上がっていれば「合っている」。拍は、その高さの強さが
 * いちばん急に上がった時刻と、譜面の時刻の差。息と蛇腹の楽器は立ち上がりが遅いので、半分の強さに届くまでの長さを別に出す
 * @param {Float32Array[]} ch 左右
 * @param {number} sr 標本化
 * @param {{at: number, midi: number, inst: string, sec: number}[]} notes 譜面
 * @return {{all: number, hit: number, bad: string[], mid: number, max: number, timed: number, slow: number, held: number}} 数えた結果
 */
export function checkNotes(ch, sr, notes) {
  const x = new Float32Array(ch[0].length);
  for (let i = 0; i < x.length; i++) x[i] = (ch[0][i] + ch[1][i]) / 2;
  const hzOf = (m) => 440 * 2 ** ((m - 69) / 12);
  /* 1つの高さの強さ（Hann の窓を掛けた1点の変換） */
  const at = (t, len, hz) => {
    const from = Math.round(t * sr);
    const n = Math.round(len * sr);
    let re = 0;
    let im = 0;
    for (let i = 0; i < n; i++) {
      const v = (x[from + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
      const p = (2 * Math.PI * hz * i) / sr;
      re += v * Math.cos(p);
      im += v * Math.sin(p);
    }
    return (2 * Math.hypot(re, im)) / n;
  };
  const bad = [];
  const off = [];
  const held = [];
  let hit = 0;
  for (const n of notes) {
    /* 低い音ほど、半音を見分けるのに長い窓が要る */
    const len = Math.min(0.42, Math.max(0.16, 14 / hzOf(n.midi)));
    const soft = n.inst === "accordion" || n.inst === "clarinet" ? 0.05 : 0.01;
    const rise = (m) => at(n.at + soft, len, hzOf(m)) - at(n.at - len, len, hzOf(m)) * 0.9;
    const me = rise(n.midi);
    const others = [-1, 1].map((d) => rise(n.midi + d));
    const ok = me > 0 && me > Math.max(...others);
    if (ok) hit++;
    else bad.push(`${n.at.toFixed(2)}秒 ${n.inst} ${n.midi}: 譜面の高さが立ち上がっていない`);
    if (!ok) continue;
    if (soft > 0.01) {
      const curve = [];
      for (let d = -0.04; d <= 0.26; d += 0.005) curve.push([d, at(n.at + d - 0.015, 0.03, hzOf(n.midi))]);
      const top = Math.max(...curve.map((c) => c[1]));
      held.push(curve.find((c) => c[1] >= top / 2)[0] * 1000);
      continue;
    }
    /* 拍: 短い窓を 2ms ずつずらして、いちばん急に上がる所 */
    const w = Math.max(0.012, 3 / hzOf(n.midi));
    let best = -Infinity;
    let when = 0;
    for (let d = -0.06; d <= 0.06; d += 0.002) {
      const g = at(n.at + d, w, hzOf(n.midi)) - at(n.at + d - w, w, hzOf(n.midi));
      if (g > best) {
        best = g;
        when = d;
      }
    }
    off.push(Math.abs(when) * 1000);
  }
  off.sort((a, b) => a - b);
  held.sort((a, b) => a - b);
  return { timed: off.length, held: held.length, slow: held[Math.floor(held.length / 2)] ?? 0, all: notes.length, hit, bad, mid: off[Math.floor(off.length / 2)] ?? 0, max: off.at(-1) ?? 0 };
}
