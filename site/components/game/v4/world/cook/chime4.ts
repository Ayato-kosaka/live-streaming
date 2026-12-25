/**
 * **コンロの合図の音**（#384 ⑪「タッチしないといけないのに気づかない」）。合図が出たコンロが光って揺れるのに合わせて、
 * 短い2音を1回鳴らす。
 *
 * **ここは薄い殻。** 音の作り・大きさ・消音は `v4/sound/` の1か所が持ち、ここは台所の画面から呼ぶ名前だけを残す
 * （音を鳴らす口を1つにする。決定の記録 0118）。前はここが自分の `AudioContext` を持ち、裏から戻ると鳴らなくなっていた。
 *
 * - `unlockChime4`: 端末は、人が押すまで音を出させない。火にかけるボタン（人の操作）で呼び、口を開く。作りかけの続きから入った
 *   ときのために、合図の鍋を押したときに呼んでもよい（何度呼んでも、口は1つ）
 * - `chime4`: コンロの番号（1〜6）で高さが変わる。3台が同時に煮えていても、耳でどのコンロか分かる。渡さなければ1台目の音
 * - `soon4`: 合図の少し前から「じゅわ」を小さく始め、合図の瞬間に終わらせる。見ていなくても近づきが分かる
 *
 * 音が出せない端末・消している人・まだ読めていないときは、黙って何もしない（光と揺れだけで分かるようにしてある）。
 */
import { CUES } from "../../sound/cues";
import { stoveCue, stovePan } from "../../sound/route";
import { openMouth, sound } from "../../sound/tap";

/** 鳴らす口を開く（人が押したときに呼ぶ） */
export function unlockChime4(): void {
  openMouth();
}

/** 合図の音（明るい2音）。`slot` はコンロの番号 */
export function chime4(slot?: number): void {
  sound()?.cue(stoveCue(slot), { pan: slot ? stovePan(slot) : 0 });
}

/**
 * 合図の前ぶれ。次の合図までの長さが分かった所で1回呼ぶ
 * @param slot コンロの番号
 * @param inMs 次の合図まで（ミリ秒）
 * @return 取り消す関数（火から下ろした・画面を閉じたとき）
 */
export function soon4(slot: number, inMs: number): () => void {
  const lead = CUES["cook.soon"].spec.ms;
  if (inMs < lead) return () => {};
  const id = setTimeout(() => sound()?.cue("cook.soon", { pan: stovePan(slot) }), inMs - lead);
  return () => clearTimeout(id);
}
