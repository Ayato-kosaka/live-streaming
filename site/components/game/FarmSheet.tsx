"use client";

/**
 * **畑。** 区画を1枚に並べ、使える区画ごとに「植える・待つ・収穫する」（決定の記録 0060）。
 * まだ使えない区画は、みんなであと何回収穫すると使えるかだけを出す（かまどと同じく、使えるようになるのは島で共有）。
 * 見出しの右に「？」（`words.ts` の `HELP.farm`）。
 *
 * **入口は島の畑**（決定の記録 0066 段4・8。メニューのタイルは無い）。島の畑で「植える」を押すと、その区画の「植える」の段で
 * 開き（`field`）、作物を1つ選ぶと植わって板が閉じる（地図の上の区画が「植えた」の絵になる）。「畑を見る」はこの一覧で開く
 *
 * **植えるのは手持ちの作物**（種の袋を買った作物だけ。G-112）。口に送るのは「どの区画に・どの作物を・肥料を使うか」だけ。
 * 待ち時間・返る数・豊作は口が決める（G-90）。ここは答えの `me` を映すだけ。確率や式は画面に出さない
 */

import { useState } from "react";
import { CROPS, FARM, FIELDS, cropOrder, fertilizerPrice, growMinutes, hobbyLevel, materialKey, questTotal } from "@/content/game";
import { cropArt, farmPlotArt } from "./art";
import { Panel } from "./Help";
import { Bar, Coin, Go, Pic, useClock, type Play } from "./ui";
import { GET_FROM, HELP, NAMES, haveWord, leftWord, materialName, minutesWord } from "./words";

/**
 * 種の小屋への導線（G-112）。まだ種の袋を買っていない作物があれば1行。種の小屋が島に在れば「行き方」（案内だけ。G-128）、
 * 絵が届いておらず島に建っていないあいだは、ここから種の小屋の板を開く（買えないまま園芸が止まらないように）
 */
function SeedNote({ p }: { p: Play }) {
  if (cropOrder().every((c) => (p.me.seeds ?? []).includes(c))) return null;
  const here = p.has?.("seedShed") ?? false;
  return (
    <p className="g-note">
      {NAMES.seed}で種の袋を買うと、植えられる作物がふえます。
      {here && p.guideTo ? (
        <button className="g-link" onClick={() => p.guideTo!("seedShed")}>
          {NAMES.route}
        </button>
      ) : (
        !here && (
          <button className="g-link" onClick={() => p.open("seed")}>
            {NAMES.seed}を見る
          </button>
        )
      )}
    </p>
  );
}

/** 肥料の袋の絵（絵の鍵 `farm-fertilizer`。届くまでは仮の絵） */
const FERT_ART = "/game/farm/fertilizer.webp";

export default function FarmSheet({ p, field: start }: { p: Play; field?: string }) {
  const t = useClock(p.now);
  /* 島の畑から「植える」で来たときは、その区画が空いていれば「植える」の段から開く */
  const from = start && p.me.farm && start in p.me.farm && !p.me.farm[start] ? start : null;
  const [pick, setPick] = useState<string | null>(from);
  const [useFert, setUseFert] = useState(false);
  const me = p.me;
  /* 口が畑を返す前の版（画面だけ先に出たとき）でも落ちない */
  const farm = me.farm ?? {};
  const fertN = me.fert ?? 0;
  const price = fertilizerPrice();

  const fertRow = (
    <li className="g-row gp-fert">
      <Pic src={FERT_ART} size={40} />
      <div className="g-row-main">
        <b className="g-name">肥料</b>
        <span className="g-sub">
          {haveWord(fertN)}・<Coin n={price} size={14} />
        </span>
      </div>
      <Go
        disabled={p.busy || me.coins < price || fertN >= FARM.fertilizer.maxHold}
        onClick={async () => {
          const res = await p.act({ type: "fert.buy", n: 1 });
          if (res.ok) p.say("肥料を1つ買ったよ");
        }}
      >
        買う
      </Go>
    </li>
  );

  if (pick) {
    const field = FIELDS.find((f) => f.id === pick)!;
    const fert = useFert && fertN > 0;
    return (
      <Panel title={`${field.name}に植える`} help={HELP.farm} helpName={NAMES.farm} onClose={from ? p.close : () => setPick(null)}>
        {fertN > 0 && (
          <label className="g-check gp-fert-use">
            <input type="checkbox" checked={fert} onChange={(e) => setUseFert(e.target.checked)} />
            肥料を使う（ときどき豊作になります）
          </label>
        )}
        <ul className="g-list">
          {CROPS.filter((c) => me.seeds.includes(c.id)).map((c) => {
            /* 植えられるのは種の袋を買った作物だけ（G-112）。育つ時間は園芸のレベルの時短つき（G-115） */
            const have = me.bag[materialKey(c.id)] ?? 0;
            return (
              <li key={c.id} className={have > 0 ? "g-row" : "g-row is-closed"}>
                <Pic src={cropArt(c.id)} size={44} dim={have <= 0} />
                <div className="g-row-main">
                  <b className="g-name">{materialName(c.id)}</b>
                  <span className="g-sub">
                    {minutesWord(growMinutes(c.id, hobbyLevel("farm", me.xp.farm ?? 0)))}・{haveWord(have)}
                  </span>
                </div>
                <Go
                  disabled={have <= 0 || p.busy}
                  onClick={async () => {
                    const res = await p.act({ type: "farm.plant", field: pick, crop: c.id, fert });
                    if (res.ok) {
                      p.say(`${materialName(c.id)}を植えたよ`);
                      /* 島の畑から来たときは板を閉じて、地図の上の区画を見せる */
                      if (from) p.close();
                      else setPick(null);
                    }
                  }}
                >
                  植える
                </Go>
              </li>
            );
          })}
        </ul>
        <p className="g-note">植える野菜や小麦は、{GET_FROM}で手に入ります。</p>
        <SeedNote p={p} />
      </Panel>
    );
  }

  /* まだ使えない畑は、次に開く1枚だけ数と帯を出し、その先は1行にまとめる（かまどと同じ形。レビュー r3 bugs。
     「あと 78回／258回／658回／1,458回」が並ぶと、いま使える畑が埋もれる） */
  const closed = FIELDS.filter((f) => !(f.id in farm));
  const later = closed.length - 1;
  return (
    <Panel title={NAMES.farm} help={HELP.farm} onClose={p.close}>
      <ul className="g-list">
        {fertRow}
        {FIELDS.map((f) => {
          const open = f.id in farm;
          const job = farm[f.id] ?? null;
          if (!open && f.id !== closed[0]?.id) return null;
          if (!open) {
            /* 島クエスト（G-117〜G-120）の進みを1本の帯に。中身の見せかたは画面の組み直しで決める */
            const { have, need } = p.island ? questTotal(f, p.island) : { have: 0, need: 0 };
            return (
              <li key={f.id} className="g-row is-closed">
                <Pic src={farmPlotArt("empty")} size={56} dim />
                <div className="g-row-main">
                  <b className="g-name">{f.name}</b>
                  <span className="g-sub">みんなで あと {Math.max(0, need - have).toLocaleString("ja-JP")} 集めると使えます</span>
                  <Bar have={have} need={need} />
                </div>
              </li>
            );
          }
          if (!job) {
            return (
              <li key={f.id} className="g-row">
                <Pic src={farmPlotArt("empty")} size={56} />
                <div className="g-row-main">
                  <b className="g-name">{f.name}</b>
                  <span className="g-sub">空いています</span>
                </div>
                <Go disabled={p.busy} onClick={() => setPick(f.id)}>
                  植える
                </Go>
              </li>
            );
          }
          const left = job.endsAt - t;
          return (
            <li key={f.id} className={left <= 0 ? "g-row is-done" : "g-row is-busy"}>
              <span className="gp-field-pic">
                <Pic src={farmPlotArt(left <= 0 ? "ripe" : "sprout")} size={56} />
                <Pic src={cropArt(job.crop)} size={28} />
              </span>
              <div className="g-row-main">
                <b className="g-name">{materialName(job.crop)}</b>
                <span className="g-sub">
                  {f.name}・{leftWord(left)}
                  {job.fert ? "・肥料つき" : ""}
                </span>
              </div>
              {left <= 0 && (
                <Go
                  tone="gold"
                  disabled={p.busy}
                  onClick={async () => {
                    const res = await p.act({ type: "farm.harvest", field: f.id });
                    if (res.ok) {
                      const n = res.got?.cards?.length ?? 0;
                      p.say(res.got?.bumper ? `豊作！ ${materialName(job.crop)}が${n}こ とれたよ` : `${materialName(job.crop)}が${n}こ とれたよ`);
                    }
                  }}
                >
                  収穫する
                </Go>
              )}
            </li>
          );
        })}
        {later > 0 && (
          <li className="g-row is-closed">
            <div className="g-row-main">
              <span className="g-sub">ほかに{later}枚。もっと先で使えるようになります</span>
            </div>
          </li>
        )}
      </ul>
      <SeedNote p={p} />
    </Panel>
  );
}
