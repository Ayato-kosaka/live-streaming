"""島のくらし（ゲーム）Ver.4 の切り替えの前に、**移す件数を数える。読むだけ。値は出さない。**

なぜ要るか。次の版の移行の仕様（`docs/island-game-v4-migration.md`）は、切り替えの前に
移す件数を数え、失うものが無いことを確かめてから切り替える（`docs/island-game-v4.md` V-X07-5）。
差分監査（`docs/island-game-v4-gap.md` 3.3）が「数えていない」としていた件数を、ここで数える。

    Actions > 管理スクリプトを実行 > script = game_v4_census   ARGS = {}

**このリポジトリは公開で、Actions のログも誰でも読める。** 出すのは件数・分位・中身の id
（素材・料理・ペット・施設・名所の id。`site/content/game.ts` に公開で在るもの）だけ。
uid・書類 ID・名前・チャンネル・ジュエルの数の合計（投げ銭の額に戻せる）は1つも出さない。
**書かない。** Firestore は `readonly()` で包み、書く口を叩いたら止まる。

いまの中身の一覧（素材・料理・ペット・施設の id とレベルの表）は、`functions/src/game/rules.gen.ts` を
node で読んで取る（写しを持たない。`lifeOf` が「一覧に無い鍵」を落とすのと同じ一覧で数えるため）。
"""

import json
import subprocess
import sys
import time
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent.parent
RULES = ROOT / "functions" / "src" / "game" / "rules.gen.ts"

TAG = "件数|"
HOUR = 3_600_000
DAY = 24 * HOUR

# 遊ぶ人の書類に、いまの口（`reducer.ts` の `Life`・`store.ts`）が書く欄。これ以外の欄は「知らない欄」として名前を数える
KNOWN = (
    "island", "uid", "made", "coins", "bag", "bagAt", "recipes", "seen", "cooked", "xp", "dex",
    "seeds", "hens", "stoves", "farm", "fert", "farmN", "wear", "pets", "petState", "walkAt",
    "rares", "tutorial", "deck", "ads", "stall", "adTicket", "jewelDebt", "jewelMonth", "ops",
    "rev", "updatedAt", "errand", "orders", "shelf",
)

_PROBE = """
const m = await import(process.argv[1]);
console.log(JSON.stringify({
  materials: m.MATERIALS.map((x) => x.id),
  crops: m.cropOrder(),
  recipes: m.GAME_RECIPES.map((x) => x.slug),
  rares: m.RARE_ITEMS.map((x) => x.id),
  pets: m.PETS.map((x) => x.id),
  tiers: m.ERRAND_TIERS.map((x) => x.id),
  stoves: m.STOVES.map((x) => x.id),
  fields: m.FIELDS.map((x) => x.id),
  hens: m.HENS.map((x) => x.id),
  hobbies: m.HOBBIES.map((h) => [h.id, h.max]),
  levelXp: m.LEVEL_XP,
  starterSeeds: m.starterSeeds(),
  seedPrice: Object.fromEntries(m.cropOrder().map((c) => [c, m.seedPrice(c)])),
  fertPrice: m.fertilizerPrice(),
}));
"""


def content(rules: Path = RULES) -> dict:
    """いまの中身の一覧を、`rules.gen.ts` から node で読む（型を剥がして import する。Node 22.6 以降）。"""
    out = subprocess.run(
        ["node", "--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", _PROBE,
         str(rules)],
        check=True, capture_output=True, text=True, timeout=60,
    ).stdout
    return json.loads(out)


def num(v) -> float | None:
    """数として読めるときだけ数を返す（真偽は数にしない）。"""
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    return float(v)


def quant(xs) -> str:
    """件数と分位（中央・90%・99%・最大）。**1人を指す値にならないよう、件数が5未満なら分位を出さない。**"""
    v = sorted(x for x in xs if x is not None)
    n = len(v)
    if n == 0:
        return "n=0"
    if n < 5:
        return f"n={n} (5件未満のため分位は出さない)"

    def at(p):
        return int(v[min(n - 1, int(p * (n - 1) + 0.5))])

    return f"n={n} p50={at(0.5)} p90={at(0.9)} p99={at(0.99)} max={int(v[-1])}"


def level(xp: float, table: list, cap: int) -> int:
    """いまの表で読む趣味のレベル（`hobbyLevel` と同じ: 表の要る数を満たした段の数、上限で止める）。"""
    return min(sum(1 for need in table if xp >= need), cap)


def left_bucket(ends: float | None, now: float) -> str:
    """終わるまでの残り時間の帯。"""
    if ends is None:
        return "時刻なし"
    d = ends - now
    if d <= 0:
        return "済み"
    if d < HOUR:
        return "1時間未満"
    if d < 4 * HOUR:
        return "1〜4時間"
    if d < 8 * HOUR:
        return "4〜8時間"
    return "8時間以上"


def ago_bucket(at: float | None, now: float) -> str:
    """最後に書いた時刻からの経過の帯（遊んでいる人の数の目安）。"""
    if at is None:
        return "時刻なし"
    d = now - at
    for lim, name in ((DAY, "1日以内"), (7 * DAY, "7日以内"), (30 * DAY, "30日以内"), (90 * DAY, "90日以内")):
        if d <= lim:
            return name
    return "90日より前"


def fmt(c: Counter) -> str:
    """数え札を1行に（鍵の順）。"""
    return " ".join(f"{k}={c[k]}" for k in sorted(c)) or "なし"


def players(docs, c: dict, now: float) -> tuple[list[str], set]:
    """遊ぶ人の書類（`gamePlayers/{島}_{uid}`）を数える。docs は (書類ID, 中身) の並び。

    返すのは出す行と、始めた人の書類 ID の集まり（ジュエルの突き合わせにだけ使い、出さない）。
    """
    out = []
    mats, crops = set(c["materials"]), set(c["crops"])
    recipes, pets, rares = set(c["recipes"]), set(c["pets"]), set(c["rares"])
    hobby_max = dict(c["hobbies"])
    starter = set(c["starterSeeds"])
    total = 0
    started = set()
    island = Counter()
    id_shape_bad = 0
    present = Counter()
    unknown_fields = Counter()
    coins, coins_pos = [], 0
    bag_holders, bag_units, bag_keys = Counter(), Counter(), Counter()
    drop = Counter()          # いまの `lifeOf` が読むときに落とす鍵（`reducer.ts` 480〜580行）
    dish_units = []
    recipes_n, seen_n, cooked_n, cooked_total = [], [], [], 0
    xp_pos, xp_vals, lv = Counter(), {}, {}
    dex_pre = Counter()
    seeds_paid_holders, seeds_paid = 0, Counter()
    refund_seeds, refund_fert = [], []
    fert_holders, fert_total = 0, 0
    farm_n_pos = 0
    jobs = {"hens": Counter(), "stoves": Counter(), "farm": Counter()}
    jobs_docs = Counter()
    hen_tier = Counter()
    farm_crop, farm_fert = Counter(), 0
    stove_dish = Counter()
    wear_kind, wear_pet, wear_moved = Counter(), 0, 0
    pets_n, pet_kind = [], Counter()
    sick, full_vals, full_zero = 0, [], 0
    rares_holders, rares_units = 0, 0
    tut = Counter()
    deck_drawn = []
    today_ads, today_stall = 0, 0
    ticket, ticket_live = 0, 0
    debt = 0
    ops_n, rev_n = [], []
    active = Counter()
    legacy = Counter()
    today = time.strftime("%Y-%m-%d", time.gmtime((now + 9 * HOUR - 4 * HOUR) / 1000))   # `adDay` と同じ切り方

    for doc_id, d in docs:
        total += 1
        d = d or {}
        for k in d:
            if k in KNOWN:
                present[k] += 1
            else:
                unknown_fields[k] += 1
        isl = d.get("island")
        island[isl if isinstance(isl, str) else "（字でない）"] += 1
        if not (isinstance(isl, str) and isinstance(d.get("uid"), str) and doc_id == f"{isl}_{d['uid']}"):
            id_shape_bad += 1
        for k in ("errand", "orders", "shelf", "jewelMonth"):
            if k in d:
                legacy[k] += 1
        if num(d.get("jewelDebt")) and num(d.get("jewelDebt")) > 0:
            debt += 1
        if num(d.get("made")) is None:
            continue                      # まだ始めていない（ジュエルの欄だけ先に在る）
        started.add(doc_id)
        active[ago_bucket(num(d.get("updatedAt")), now)] += 1

        cv = num(d.get("coins")) or 0
        coins.append(cv)
        coins_pos += cv > 0

        bag = d.get("bag") if isinstance(d.get("bag"), dict) else {}
        dish_u = 0
        for k, n in bag.items():
            n = num(n) or 0
            pre = k.split(":", 1)[0] + ":" if ":" in k else "（形の違う鍵）"
            bag_units[pre] += int(n)
            bag_keys[pre] += 1
            if k == "m:veg":
                drop["bag m:veg（野菜に配り直す）"] += 1
            elif k.startswith("m:") and k[2:] not in mats:
                drop["bag m:（一覧に無い素材）"] += 1
            if k.startswith("d:"):
                dish_u += int(n)
                if k[2:] not in recipes:
                    drop["bag d:（一覧に無い料理。lifeOf は落とさない）"] += 1
        for pre in {(k.split(":", 1)[0] + ":") if ":" in k else "（形の違う鍵）" for k in bag}:
            bag_holders[pre] += 1
        dish_units.append(dish_u if dish_u else None)

        recipes_n.append(len(d.get("recipes") or []))
        seen_n.append(len(d.get("seen") or []))
        ck = d.get("cooked") if isinstance(d.get("cooked"), dict) else {}
        cooked_n.append(len([1 for v in ck.values() if (num(v) or 0) > 0]))
        cooked_total += int(sum(num(v) or 0 for v in ck.values()))

        xp = d.get("xp") if isinstance(d.get("xp"), dict) else {}
        for h, v in xp.items():
            v = num(v) or 0
            if h not in hobby_max:
                drop[f"xp.{h}（一覧に無い趣味）"] += 1
                continue
            if v > 0:
                xp_pos[h] += 1
            xp_vals.setdefault(h, []).append(v)
            lv.setdefault(h, Counter())[level(v, c["levelXp"], hobby_max[h])] += 1

        dex = d.get("dex") if isinstance(d.get("dex"), dict) else {}
        for k in dex:
            dex_pre[k.split(":", 1)[0] + ":" if ":" in k else "（形の違う鍵）"] += 1

        seeds = [s for s in (d.get("seeds") or []) if isinstance(s, str)]
        paid = [s for s in seeds if s not in starter]
        for s in seeds:
            if s not in crops:
                drop["seeds（一覧に無い作物）"] += 1
        if paid:
            seeds_paid_holders += 1
            for s in paid:
                seeds_paid[s] += 1
        refund_seeds.append(sum(c["seedPrice"].get(s, 0) for s in paid if s in crops))
        fv = num(d.get("fert")) or 0
        if fv > 0:
            fert_holders += 1
            fert_total += int(fv)
        refund_fert.append(int(fv) * c["fertPrice"])
        farm_n_pos += (num(d.get("farmN")) or 0) > 0

        for field, ids in (("hens", set(c["hens"])), ("stoves", set(c["stoves"])), ("farm", set(c["fields"]))):
            m = d.get(field) if isinstance(d.get(field), dict) else {}
            if field == "hens" and not m and isinstance(d.get("errand"), dict):
                m = {c["hens"][0]: d["errand"]}          # 第1版の1件（`lifeOf` と同じ読み替え）
            any_job = False
            for sid, j in m.items():
                if not isinstance(j, dict):
                    continue
                any_job = True
                jobs[field][left_bucket(num(j.get("endsAt")), now)] += 1
                if sid not in ids:
                    drop[f"{field}（一覧に無い置き場）"] += 1
                if field == "hens":
                    hen_tier[str(j.get("tier"))] += 1
                elif field == "stoves":
                    stove_dish[str(j.get("slug"))] += 1
                else:
                    farm_crop[str(j.get("crop"))] += 1
                    farm_fert += j.get("fert") is True
                    if j.get("crop") not in crops:
                        drop["farm（一覧に無い作物）"] += 1
            jobs_docs[field] += any_job

        w = d.get("wear") if isinstance(d.get("wear"), dict) else {}
        dish = w.get("dish")
        if isinstance(dish, str) and dish:
            wear_kind["料理" if dish in recipes else "めずらしい品" if dish in rares else "一覧に無い"] += 1
        if isinstance(w.get("pet"), str) and w.get("pet"):
            wear_pet += 1
        if any(isinstance(w.get(k), (int, float)) for k in ("x", "y", "s")):
            wear_moved += 1

        pl = [p for p in (d.get("pets") or []) if isinstance(p, str)]
        pets_n.append(len(pl))
        for p in pl:
            pet_kind[p] += 1
            if p not in pets:
                drop["pets（一覧に無いペット）"] += 1
        ps = d.get("petState") if isinstance(d.get("petState"), dict) else {}
        for p in pl:
            s = ps.get(p) if isinstance(ps.get(p), dict) else {}
            sick += s.get("sick") is True
            fvv = num(s.get("full"))
            full_vals.append(fvv)
            full_zero += fvv is not None and fvv <= 0

        rr = d.get("rares") if isinstance(d.get("rares"), dict) else {}
        if rr:
            rares_holders += 1
            rares_units += int(sum(num(v) or 0 for v in rr.values()))

        t = d.get("tutorial") if isinstance(d.get("tutorial"), dict) else {}
        for k in ("cook", "errand"):
            tut[f"{k}=まだ"] += t.get(k) is True
        dk = d.get("deck") if isinstance(d.get("deck"), dict) else {}
        deck_drawn.append(num(dk.get("drawn")))
        today_ads += isinstance(d.get("ads"), dict) and d["ads"].get("day") == today
        today_stall += isinstance(d.get("stall"), dict) and d["stall"].get("day") == today
        tk = d.get("adTicket")
        if isinstance(tk, dict):
            ticket += 1
            ticket_live += (num(tk.get("exp")) or 0) > now
        ops_n.append(len(d.get("ops") or []))
        rev_n.append(num(d.get("rev")))

    n_started = len(started)
    out.append(f"遊ぶ人の書類: 全部={total} 始めた={n_started} 始めていない（ジュエルの欄だけ）={total - n_started}")
    out.append(f"遊ぶ人の書類: 島の字ごと {fmt(island)} / 書類IDが「島_uid」の形でない={id_shape_bad}")
    out.append(f"遊ぶ人の書類: 最後に書いた時刻（始めた人） {fmt(active)}")
    out.append(f"欄の在る件数: {fmt(present)}")
    out.append(f"知らない欄の名前と件数: {fmt(unknown_fields)}")
    out.append(f"古い欄の残り: {fmt(legacy)}")
    out.append(f"コイン: 1以上={coins_pos} 合計={int(sum(coins))} {quant(coins)}")
    out.append(f"持ち物: 持っている人 {fmt(bag_holders)} / 個数の合計 {fmt(bag_units)} / 鍵の数 {fmt(bag_keys)}")
    out.append(f"持ち物の料理（品質が無い）: 持っている人と個数 {quant(dish_units)}")
    out.append(f"レシピ: {quant(recipes_n)} / 図鑑で見た料理: {quant(seen_n)}")
    out.append(f"作った料理: 種類 {quant(cooked_n)} / 作った回数の合計={cooked_total}")
    for h in sorted(xp_vals):
        out.append(f"経験値 {h}: 1以上={xp_pos[h]} {quant(xp_vals[h])} / いまの表のレベル {fmt(lv[h])}")
    out.append(f"図鑑の鍵: {fmt(dex_pre)}")
    out.append(f"種の袋（はじめの作物の外）: 買った人={seeds_paid_holders} 作物ごと {fmt(seeds_paid)}")
    out.append(f"払い戻しの見込み（いまの値段の表）: 種の袋 合計={sum(refund_seeds)} コイン {quant([x or None for x in refund_seeds])}")
    out.append(f"肥料: 持っている人={fert_holders} 個数の合計={fert_total} 払い戻し 合計={sum(refund_fert)} コイン")
    out.append(f"収穫の回数（farmN）が1以上={farm_n_pos}")
    for field, name in (("hens", "出かけ中の野鳥冒険"), ("stoves", "調理中"), ("farm", "畑で育っている")):
        out.append(f"{name}: 書類={jobs_docs[field]} 用事={sum(jobs[field].values())} 残り {fmt(jobs[field])}")
    out.append(f"野鳥冒険の長さ: {fmt(hen_tier)} / 畑の作物: {fmt(farm_crop)} 肥料を使った={farm_fert}")
    out.append(f"調理中の料理: 種類={len(stove_dish)} 皿={sum(stove_dish.values())}")
    out.append(f"着せ替え: 持たせた品 {fmt(wear_kind)} / 連れているペット={wear_pet} / 位置か大きさの欄あり={wear_moved}")
    out.append(f"ペット: 迎えた数 {quant(pets_n)} / ペットごと {fmt(pet_kind)}")
    out.append(f"ペットの様子: 病気={sick} 満腹度0={full_zero} 満腹度 {quant(full_vals)}")
    out.append(f"めずらしい品: 持っている人={rares_holders} 個数の合計={rares_units}")
    out.append(f"チュートリアルの印: {fmt(tut)}")
    out.append(f"冒険の山札: めくった数 {quant(deck_drawn)}")
    out.append(f"今日の分（adDay）: 広告={today_ads} 売店={today_stall} / 広告の券あり={ticket} 期限内={ticket_live}")
    out.append(f"返金で負になったジュエル（jewelDebt>0）={debt}")
    out.append(f"操作の控え: {quant(ops_n)} / 書いた回数: {quant(rev_n)}")
    out.append(f"読むときに落ちる鍵（いまの lifeOf と一覧）: {fmt(drop)}")
    return out, started


def jewels(rows, started: set, now: float) -> list[str]:
    """ジュエルの台帳（`gamePlayers/*/jewels`）を数える。rows は (親の書類ID, 中身) の並び。

    **数の合計は出さない**（投げ銭のぶんは ¥100 ごとに1つなので、合計が額に戻る）。件数だけ。
    """
    total = 0
    parents, parents_unstarted = set(), set()
    src, state = Counter(), Counter()
    expiring = Counter()
    for parent, g in rows:
        total += 1
        g = g or {}
        parents.add(parent)
        if parent not in started:
            parents_unstarted.add(parent)
        src[str(g.get("source"))] += 1
        if g.get("revoked") is True:
            state["取り消し"] += 1
        if "cutAt" in g:
            state["一部の返金で減らした"] += 1
        if g.get("usable") is True:
            state["使える"] += 1
            exp = num(g.get("expiresAt"))
            if exp is not None:
                if exp <= now:
                    expiring["期限切れ（usable のまま）"] += 1
                elif exp <= now + DAY:
                    expiring["1日以内に期限"] += 1
                elif exp <= now + 7 * DAY:
                    expiring["7日以内に期限"] += 1
                elif exp <= now + 30 * DAY:
                    expiring["30日以内に期限"] += 1
                else:
                    expiring["30日より先"] += 1
    return [
        f"ジュエルの台帳: 件数={total} 持っている人={len(parents)} うちゲームを始めていない人={len(parents_unstarted)}",
        f"ジュエルの出どころ: {fmt(src)}",
        f"ジュエルの状態: {fmt(state)}",
        f"使えるジュエルの期限: {fmt(expiring)}",
    ]


def islands(docs, shards) -> list[str]:
    """島の開き（`gameIsland/{島}`）と数え札を数える。出すのは施設・名所・島クエストの id と数だけ。"""
    out = []
    for isl, d in docs:
        d = d or {}
        cooks = d.get("cooks") if isinstance(d.get("cooks"), dict) else {}
        errands = d.get("errands") if isinstance(d.get("errands"), dict) else {}
        harvests = d.get("harvests") if isinstance(d.get("harvests"), dict) else {}
        out.append(f"島 {isl}: 料理の皿={int(sum(num(v) or 0 for v in cooks.values()))}（{len(cooks)}種）"
                   f" 冒険 {fmt(Counter({k: int(num(v) or 0) for k, v in errands.items()}))}"
                   f" 収穫={int(sum(num(v) or 0 for v in harvests.values()))}（{len(harvests)}種）")
        op = d.get("open") if isinstance(d.get("open"), dict) else {}
        out.append(f"島 {isl}: 開いた施設と建った名所={len(op)} id={','.join(sorted(op)) or 'なし'}")
        base = d.get("base") if isinstance(d.get("base"), dict) else {}
        crop_q = sorted(q for q, need in base.items() if isinstance(need, dict) and any(k.startswith("c:") for k in need))
        out.append(f"島 {isl}: 始まった島クエストと置かれた名所={len(base)} うち中身に作物を含む={len(crop_q)}"
                   f" id={','.join(crop_q) or 'なし'}")
        out.append(f"島 {isl}: base の id={','.join(sorted(base)) or 'なし'}")
        people = d.get("people") if isinstance(d.get("people"), dict) else {}
        out.append(f"島 {isl}: 始まったときの人数 {quant([num(v) for v in people.values()])}"
                   f" / first={'あり' if num(d.get('first')) else 'なし'} rolledAt={'あり' if num(d.get('rolledAt')) else 'なし'}")
    by = {}
    for isl, d in shards:
        d = d or {}
        s = by.setdefault(isl, {"n": 0, "act": set(), "c": 0, "e": 0, "h": 0})
        s["n"] += 1
        act = d.get("active") if isinstance(d.get("active"), dict) else {}
        s["act"].update(act)                     # uid の集まり。数えるだけで出さない
        for f, k in (("cooks", "c"), ("errands", "e"), ("harvests", "h")):
            m = d.get(f) if isinstance(d.get(f), dict) else {}
            s[k] += int(sum(num(v) or 0 for v in m.values()))
    for isl, s in sorted(by.items()):
        out.append(f"島 {isl} の数え札: 札={s['n']} 遊んだ人={len(s['act'])} 料理={s['c']} 冒険={s['e']} 収穫={s['h']}")
    return out


def listings(docs, c: dict, now: float) -> list[str]:
    """市場の出品（`gameListings`）を数える。出した人は人数だけ。"""
    mats, recipes = set(c["materials"]), set(c["recipes"])
    total = 0
    status, live = Counter(), Counter()
    sellers, live_sellers = set(), set()
    pre = Counter()
    for _, d in docs:
        d = d or {}
        total += 1
        status[str(d.get("status"))] += 1
        seller = d.get("seller")
        if isinstance(seller, str):
            sellers.add(seller)
        key = d.get("key") if isinstance(d.get("key"), str) else ""
        if d.get("live") is True:
            live["live"] += 1
            if isinstance(seller, str):
                live_sellers.add(seller)
            if (num(d.get("left")) or 0) > 0:
                live["残りあり"] += 1
            if (num(d.get("proceeds")) or 0) > 0:
                live["受け取っていない売り上げあり"] += 1
            if d.get("status") == "open" and (num(d.get("expiresAt")) or 0) <= now:
                live["期限を過ぎた open"] += 1
            p = key.split(":", 1)[0] + ":" if ":" in key else "（形の違う鍵）"
            pre[p] += 1
            if key.startswith("m:") and key[2:] not in mats:
                live["一覧に無い素材"] += 1
            if key.startswith("d:") and key[2:] not in recipes:
                live["一覧に無い料理"] += 1
    return [
        f"市場の出品: 全部={total} 状態ごと {fmt(status)} 出した人={len(sellers)}",
        f"市場の出品（まだ戻っていない live）: {fmt(live)} 出した人={len(live_sellers)} 品の種類 {fmt(pre)}",
    ]


def leaks(lines: list[str], secrets) -> list[str]:
    """出す行に、出してはいけない字（uid・書類 ID）が混ざっていないか。混ざった行を返す。"""
    s = [x for x in secrets if isinstance(x, str) and len(x) >= 4]
    return [ln for ln in lines if any(x in ln for x in s)]


def main() -> int:
    from _fs import db, log, notice, readonly

    now = time.time() * 1000
    c = content()
    fs = readonly(db())
    log.info("%s中身の一覧: 素材=%d 料理=%d めずらしい品=%d ペット=%d 野鳥=%d かまど=%d 畑=%d",
             TAG, len(c["materials"]), len(c["recipes"]), len(c["rares"]), len(c["pets"]),
             len(c["hens"]), len(c["stoves"]), len(c["fields"]))

    pdocs = [(s.id, s.to_dict()) for s in fs.collection("gamePlayers").stream()]
    secrets = set()
    for i, d in pdocs:
        secrets.add(i)
        if isinstance((d or {}).get("uid"), str):
            secrets.add(d["uid"])
    lines, started = players(pdocs, c, now)

    jrows = []
    for s in fs.collection_group("jewels").stream():
        parent = s.reference.parent.parent
        if parent is None or parent.parent.id != "gamePlayers":
            continue
        jrows.append((parent.id, s.to_dict()))
    lines += jewels(jrows, started, now)

    idocs = [(s.id, s.to_dict()) for s in fs.collection("gameIsland").stream()]
    sh = []
    for isl, _ in idocs:
        sh += [(isl, s.to_dict()) for s in fs.collection("gameIsland").document(isl).collection("shards").stream()]
    for _, d in sh:
        act = (d or {}).get("active")
        if isinstance(act, dict):
            secrets.update(act)
    lines += islands(idocs, sh)

    ldocs = [(s.id, s.to_dict()) for s in fs.collection("gameListings").stream()]
    for i, d in ldocs:
        secrets.add(i)
        if isinstance((d or {}).get("seller"), str):
            secrets.add(d["seller"])
    lines += listings(ldocs, c, now)

    walk = 0
    walk_dish = 0
    for s in fs.collection_group("walkers").stream():
        walk += 1
        walk_dish += bool((s.to_dict() or {}).get("dish"))
        secrets.add(s.id)
    passes = sum(1 for _ in fs.collection("gameWalkPass").stream())
    chars = 0
    chars_dish = 0
    for s in fs.collection("islandCharacter").stream():
        chars += 1
        w = (s.to_dict() or {}).get("wearing")
        chars_dish += isinstance(w, dict) and bool(w.get("dish"))
    lines.append(f"近景の位置の印: walkers={walk} うち品あり={walk_dish} 通行証={passes}")
    lines.append(f"キャラクター: 書類={chars} うち持つ料理（wearing.dish）あり={chars_dish}")

    bad = leaks(lines, secrets)
    if bad:
        log.error("%s出す行に、人を指す字が混ざりました。%d 行。1行も出さずに止めます", TAG, len(bad))
        return 2
    for ln in lines:
        log.info("%s%s", TAG, ln)
    notice(f"game_v4_census: {lines[0]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
