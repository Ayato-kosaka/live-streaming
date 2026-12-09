/**
 * **島の畑の決まり（描き手と板が同じ関数を読む）。** 決定の記録 0066 段3〜5・`docs/island-game.md` G-105〜G-107。
 *
 * - 区画の見せ方（`bedLooks`）: 開いた区画は木枠の畝、次に開く1つは雪をかぶった木枠に赤いリボンの杭、残りは雪の低い畝
 * - 育ちの段（`farmStage`）: 植えた時刻と実る時刻から、画面が読むたびに決める（G-91。口は書かない）。
 *   待ち時間は作物ごとに違うので、割合で切る（`FARM_CUTS`）
 * - 決めるボタン（`farmAction`）: 実った区画があれば「収穫する」、空いた区画があれば「植える」、それ以外は「畑を見る」
 *
 * 置き場（どの区画が地図のどこか）は `layout.ts` の `fieldAt`。ここは置き場を持たない。
 * 確かめは `site/selftest/farm_selftest.mjs`（段の切れ目と、決めるボタンの順）
 */

import { FIELDS, isOpen, type FarmJob } from "@/content/game";

/** 育ちの段の切れ目（待ち時間のうちの割合）。植えた 0〜1/3 → 育つ 1/3〜2/3 → 育つ（作物が分かる）2/3〜実る */
export const FARM_CUTS = [1 / 3, 2 / 3] as const;

/** 育ちの段。sown 植えた・grow 育つ（どの作物も同じ芽）・crop 育つ（作物が分かる）・ripe 実る */
export type FarmStage = "sown" | "grow" | "crop" | "ripe";

/** 区画1つの育ちの段（実る時刻を過ぎたら実る。時計が植えた時刻より前でも「植えた」） */
export function farmStage(job: Pick<FarmJob, "startedAt" | "endsAt">, now: number): FarmStage {
  if (now >= job.endsAt) return "ripe";
  const t = (now - job.startedAt) / Math.max(1, job.endsAt - job.startedAt);
  if (t < FARM_CUTS[0]) return "sown";
  if (t < FARM_CUTS[1]) return "grow";
  return "crop";
}

/** 区画の見せ方。open 開いた（木枠の畝）・next 次に開く1つ（雪の木枠と赤いリボンの杭）・ridge まだ（雪の低い畝） */
export type BedLook = "open" | "next" | "ridge";

/**
 * 開いた区画の id（`FIELDS` の順 = 門の前に近い順）。ログインしている人は自分のくらし（口の `farm` は開いた区画だけを持つ）、
 * していない人は島で開いた施設（島の `open`。島クエストで開く。G-120・G-121。開いた数は本物。G-36）。
 * 収穫の回数では開かない（第2版で、施設は島クエストを満たした時刻で開く）
 */
export function openFields(farm: Readonly<Record<string, unknown>> | null | undefined, islandOpen: Readonly<Record<string, number>>): string[] {
  if (farm) return FIELDS.filter((f) => f.id in farm).map((f) => f.id);
  return FIELDS.filter((f) => isOpen(f, islandOpen)).map((f) => f.id);
}

/** 区画ごとの見せ方。開いていない区画のうち、`FIELDS` の順で最初の1つだけが「次」 */
export function bedLooks(open: readonly string[]): Record<string, BedLook> {
  const out: Record<string, BedLook> = {};
  let next = false;
  for (const f of FIELDS) {
    if (open.includes(f.id)) out[f.id] = "open";
    else if (!next) {
      out[f.id] = "next";
      next = true;
    } else out[f.id] = "ridge";
  }
  return out;
}

/** 決めるボタンの行き先 */
export type FarmAction = { kind: "harvest"; fields: string[] } | { kind: "plant"; field: string } | { kind: "look" };

/**
 * 決めるボタン（決定の記録 0066 段4）。上から最初に当てはまる1つ:
 *
 * 1. 自分の区画に実ったものが1つでもある → 収穫する（実った区画を全部。`FIELDS` の順に1つずつ送る。1つの操作は1つの取引。G-92）
 * 2. 空いた区画がある → 植える（押した区画が空いていればその区画、無ければ門にいちばん近い空いた区画）
 * 3. それ以外（全部育っている・まだ使えない区画を押した）→ 畑を見る
 */
export function farmAction(farm: Readonly<Record<string, FarmJob | null>>, pressed: string | null, now: number): FarmAction {
  const open = FIELDS.filter((f) => f.id in farm).map((f) => f.id);
  const ripe = open.filter((id) => {
    const job = farm[id];
    return !!job && now >= job.endsAt;
  });
  if (ripe.length) return { kind: "harvest", fields: ripe };
  const empty = open.filter((id) => !farm[id]);
  if (empty.length) return { kind: "plant", field: pressed && empty.includes(pressed) ? pressed : empty[0] };
  return { kind: "look" };
}

/** 決めるボタンの字（段4）。字の持ち主はここ（板の見出しは `words.ts` の `NAMES.farm`） */
export const FARM_ACTION_LABEL: Record<FarmAction["kind"], string> = {
  harvest: "収穫する",
  plant: "植える",
  look: "畑を見る",
};
