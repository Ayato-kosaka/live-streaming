/**
 * **音の大きさと束の表。**（決定の記録 0118・`docs/island-game-v4-screens.md` 17章）
 *
 * 大きさは「押す音」を 0 とした dB で決める。短い音は、耳の感じ方の重み（K特性。ITU-R BS.1770）を掛けて 50ms の窓で測った
 * いちばん大きい所を、続く音（まわりの音・曲）は全体の平均を物差しにする（`dsp.ts` の `loud`）。作った波形を全部この物差しで
 * そろえてから、下の dB を掛けるので、音の作りを直しても大きさは動かない。
 *
 * 数はここにだけ書く（つまみの始めの値だけは、はじめの束に入る `store.ts` が持つ）。
 */
import { VOL0, type Kind } from "./store";

/** 束。音はどれか1つの束を通って出る */
export type Bus = "ui" | "near" | "voice" | "amb" | "music" | "jingle";
export const BUSES: readonly Bus[] = ["ui", "near", "voice", "amb", "music", "jingle"];

/** つまみ1本が動かす束。押す音と足音は「まわりの音」に入れる（3本とも0にしたら、何も鳴らない） */
export const KIND_BUS: Readonly<Record<Kind, readonly Bus[]>> = {
  music: ["music", "jingle"],
  amb: ["amb", "near", "ui"],
  voice: ["voice"],
};
/**
 * つまみの値を、掛ける倍率にする。始めの値がちょうど表の大きさ（1倍）で、0 で無音
 * @param kind つまみ
 * @param v 0〜1
 * @return 倍率
 */
export const volGain = (kind: Kind, v: number): number => (Math.max(0, Math.min(1, v)) / (VOL0[kind] / 100)) ** 2;

/** 押す音（0dB）の実際の大きさ（dBFS。50ms の窓）。つまみをいちばん上にしても、押す音ひとつの山が −1dB に収まる所 */
export const UI0 = -18;

/** 束の基準（押す音を 0 とした dB）。音ごとの差は `cues.ts` の表 */
export const LEVEL = { ui: 0, jingle: -2, pick: -3, voice: -7, step: -13, music: -18, amb: -24 } as const;

/** 出口。山を押さえる線。`knee` は 0 に固定する（初期値の 30 だと、ひとりでに掛かる持ち上げの量がブラウザの実装で変わる） */
export const LIMIT = { threshold: -10, ratio: 4, attack: 0.003, release: 0.15, knee: 0 } as const;
/**
 * `DynamicsCompressor` がひとりでに足す持ち上げ（Web Audio の仕様: いちばん大きい音の縮みの逆数の 0.6 乗）を打ち消す倍率。
 * これで、線より小さい音は入れたままの大きさで出る。線より上は 1/4 なので、合計が +26dB まで重ならない限り −1dB を超えない
 */
export const LIMIT_TRIM = 10 ** ((0.6 * (LIMIT.threshold - LIMIT.threshold / LIMIT.ratio)) / 20);

/** 同時に鳴らす数（歩く画面の段ごと。段2・3は軽い端末） */
export const VOICES: readonly [number, number, number, number] = [16, 16, 8, 8];

/** 1回の操作で鳴るのは1つ。この時間のうちに重なった音は、強いほう1つだけにする（ミリ秒） */
export const ONE_MS = 60;
/** 指がこれより動いたら、押したのではなくなぞった（CSS の px） */
export const SLIP_PX = 8;
/** 裏に回ったとき・消したときに絞る長さ、動画が鳴るときに絞る長さと戻す長さ（ミリ秒） */
export const FADE = { hide: 80, hush: 300, back: 600 } as const;
/** 戻ってからこれだけたっても音の時計が進まなければ、次に触ったときに口を作り直す（ミリ秒） */
export const REVIVE_MS = 300;
/** 作ったばかりの口が、これだけ待っても動き出さなければ、次に触ったときに作り直す（ミリ秒。遅い端末の動き出しを待つ） */
export const START_MS = 2000;
/** 島を見わたしているあいだのまわりの音 */
export const FAR_VIEW = { db: -8, hz: 900, ms: 400 } as const;

/** dB → 倍率 */
export const amp = (db: number): number => 10 ** (db / 20);

/**
 * **曲と節を島に流すか。** オーナーが聴き比べて決めるまで、切のまま（決定の記録 0118）。
 * `music` は曲、`jingle` は祝いの節。つまみの「音楽」も、どちらかが入るまで画面に出さない（動かしても何も変わらないつまみを出さない）
 */
export const PLAY_MUSIC: Readonly<{ music: boolean; jingle: boolean }> = { music: false, jingle: false };
