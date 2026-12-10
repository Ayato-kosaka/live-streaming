"""**カードの絵を 16:9 に切る道具（`python/card_crop.py`）が、落ちるときに落ちるか。**

    python3 python/card_crop_selftest.py

終了コード 0=通った / 1=落ちた / **2=数えるものが無い**（`docs/island-standards.md` §15）。

| 節 | 守り | 崩れると |
| --- | --- | --- |
| 切る位置 | 3:2・縦長・横長の絵を、CSS の `object-fit: cover` と `object-position` と同じ所で切る（小数のまま） | カードの見た目が変わる（顔が切れる・半画素ずれる） |
| 16:9 | もう 16:9 の絵は対象にしない | 要らない版が public に増える |
| 名前 | `-960.webp` から `-card-960` / `-card-480` | 面が指す道が合わない |
| 本物 | 表（`cardCrops.json`）が今のカードの材料と合い、置いた絵が 16:9 | 材料を直した日に、切った版が古いまま・無いまま |
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import card_crop as cc  # noqa: E402

bad: list[str] = []


def eq(name, got, want):
    if got != want:
        bad.append(f"{name}: {got} != {want}")


eq("3:2 中央", cc.crop_box(960, 640, None), (0, 50.0, 960, 590.0))
eq("3:2 pos 30%", cc.crop_box(960, 640, "50% 30%"), (0, 30.0, 960, 570.0))
eq("縦長 中央", cc.crop_box(960, 1280, None), (0, 370.0, 960, 910.0))
eq("縦長 pos 上", cc.crop_box(960, 1280, "50% 0%"), (0, 0.0, 960, 540.0))
eq("横長 中央", cc.crop_box(1920, 800, None), (1920 / 2 - 800 * 16 / 9 / 2, 0, 1920 / 2 + 800 * 16 / 9 / 2, 800))
eq("半画素", cc.crop_box(960, 639, None)[1], 49.5)
eq("16:9", [cc.is_16x9(960, 540), cc.is_16x9(960, 639)], [True, False])
eq("名前", cc.variant("/a/b-960.webp", 480), "/a/b-card-480.webp")
try:
    cc.crop_box(960, 640, "center")
    bad.append("読めない object-position を通した")
except ValueError:
    pass

ts = cc.targets()
if not ts:
    print("card_crop_selftest: カードの絵が0枚（置き場が動いた）", file=sys.stderr)
    sys.exit(2)
rc = cc.main(["--check"])
if rc:
    bad.append("--check が落ちた（python3 python/card_crop.py で焼き直す）")
print("\n".join(bad) or f"通った（カードの絵 {len(ts)}枚）")
sys.exit(1 if bad else 0)
