/**
 * **コンロの合図の音**（#384 ⑪「タッチしないといけないのに気づかない」）。合図が出たコンロが光って揺れるのに
 * 合わせて、短い2音を1回鳴らす。音のファイルを持たず、その場で WebAudio で作る（`components/roulette/Wheel.tsx`
 * の刻みの音と同じ手）。
 *
 * - 端末は、人が押すまで音を出させない。火にかけるボタン（人の操作）で `unlockChime4` を呼び、そこで鳴らす口を開く
 * - 音が出せない端末・開いていない口では、黙って何もしない（光と揺れだけで分かるようにしてある）
 */

let ac: AudioContext | null = null;

/** 鳴らす口を開く（人が押したときに呼ぶ） */
export function unlockChime4(): void {
  try {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    ac = ac ?? new Ctor();
    if (ac.state === "suspended") void ac.resume();
  } catch {
    ac = null;
  }
}

/** 合図の音（明るい2音・0.25秒）。口が開いていなければ鳴らさない */
export function chime4(): void {
  if (!ac || ac.state !== "running") return;
  try {
    const t0 = ac.currentTime;
    for (const [i, hz] of [880, 1318.5].entries()) {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      const t = t0 + i * 0.09;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.09, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(gain).connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  } catch {
    /* 音が出せない端末では、光と揺れだけ */
  }
}
