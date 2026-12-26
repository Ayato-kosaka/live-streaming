"""`image_drop.py` が、取り違えた写真を消さないか。偽の一覧で見る。本番に触らない。"""

import sys
import types
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

STATE: dict = {}


def load():
    """`_fs`・`_owner` を偽物に替えて、道具を読み込む。"""
    fs = types.ModuleType("_fs")
    fs.args = lambda: STATE["args"]
    fs.db = lambda: None
    fs.log = types.SimpleNamespace(info=lambda *a: None, error=lambda *a: None)
    fs.need = lambda a, *ks: [a.get(k) for k in ks]
    own = types.ModuleType("_owner")
    own.API_BASE = "https://example.invalid"
    own.owner_token = lambda _db: "t"

    def call(method, path, _tok, body=None):
        STATE["calls"].append((method, path))
        for i in STATE["drops"](path.rsplit("/", 1)[1]):
            STATE["have"].pop(i, None)
        return {}

    own.call = call
    sys.modules["_fs"], sys.modules["_owner"] = fs, own
    import image_drop

    image_drop.listed = lambda: dict(STATE["have"])
    return image_drop


def run(mod, args, drops=lambda i: [i]):
    """1回まわす。(終了コード, 叩いた口の数, 残った写真)"""
    STATE.update(args=args, calls=[], drops=drops,
                 have={f"photo{n:03d}": f"2024-11-{n % 28 + 1:02d}" for n in range(30)})
    try:
        mod.main()
        rc = 0
    except SystemExit as e:
        rc = e.code
    return rc, len(STATE["calls"]), len(STATE["have"])


def main() -> int:
    m = load()
    ok = {"ids": ["photo003"], "days": ["2024-11-04"], "expect": 1}
    many = [f"photo{n:03d}" for n in range(11)]
    cases = [
        ("下見は消さない", run(m, ok), (0, 0, 30)),
        ("apply が字の true でも消さない", run(m, {**ok, "apply": "true"}), (0, 0, 30)),
        ("apply で、頼んだ1枚だけ消える", run(m, {**ok, "apply": True}), (0, 1, 29)),
        ("日が違えば消さない", run(m, {**ok, "days": ["2024-11-05"], "apply": True}), (1, 0, 30)),
        ("数が違えば消さない", run(m, {**ok, "expect": 2, "apply": True}), (1, 0, 30)),
        ("一覧に無ければ消さない", run(m, {**ok, "ids": ["photo999"], "apply": True}), (1, 0, 30)),
        ("11枚は断る", run(m, {"ids": many, "days": [f"2024-11-{n + 1:02d}" for n in range(11)],
                          "expect": 11, "apply": True}), (1, 0, 30)),
        ("ほかの写真まで消えたら赤い",
         run(m, {**ok, "apply": True}, lambda i: [i, "photo004"]), (1, 1, 28)),
    ]
    bad = 0
    for name, got, want in cases:
        print(("○ " if got == want else "× ") + name + ("" if got == want else f"  {got} ≠ {want}"))
        bad += got != want
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
