"""曲の長さ: 声なしで曲に乗せる回（登録者の節目など）の尺が、曲の使える切り出しの長さを越えていないか。

様式に `music_clip_sec`（媒体の音源で付けられる曲の切り出しの秒）を書いた回だけを見る。書いていない回は対象外で合格。
帳面 F-108 の2回目（あやと 2026-12-04 #1551「前回と同じ長さになると思うよ。前回と同じように文量を削らずに」）:
k2k-p4-v1 は「1段落を読み切れる長さ」から尺を決めて 71秒にし、曲（23秒の切り出し）より長くなっていた。
長文は読み切らせる長さで出すのではなく、曲の長さの中で段落を重ねて流す。
"""
from __future__ import annotations

from common import FAIL, PASS, Ctx, result

SLACK_SEC = 0.3   # 曲の終わりの余韻・AAC の詰め物ぶんの遊び


def check(ctx: Ctx) -> dict:
    clip = (ctx.style or {}).get("music_clip_sec")
    dur = float((ctx.probe.get("format") or {}).get("duration") or 0)
    m = {"duration_sec": round(dur, 3), "music_clip_sec": clip}
    th = {"duration_le_music_clip_sec_plus": SLACK_SEC}
    if clip is None:
        return result("music_len", "曲の長さ", PASS, "対象外（様式に music_clip_sec が無い＝曲に乗せる回ではない）",
                      measured=m, thresholds=th)
    if dur <= float(clip) + SLACK_SEC:
        return result("music_len", "曲の長さ", PASS, f"尺 {dur:.2f}秒 ≤ 曲の切り出し {float(clip):.1f}秒",
                      measured=m, thresholds=th)
    return result("music_len", "曲の長さ", FAIL, f"尺 {dur:.2f}秒 が曲の切り出し {float(clip):.1f}秒 を越える",
                  measured=m, thresholds=th,
                  problems=[f"尺 {dur:.2f}秒 > 曲 {float(clip):.1f}秒。字は削らず、曲の長さの中で段落を重ねて流す（F-108）"])
