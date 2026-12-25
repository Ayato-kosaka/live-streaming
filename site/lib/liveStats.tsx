"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import {
  getState,
  type IslandLimits,
  type IslandState,
  type IslandStats,
  type ResidentShow,
} from "@/lib/api";
import { uidNow } from "@/lib/auth";
import { hereKey } from "@/lib/hereKey";
import type { Held, HeldArt } from "@/lib/held";
import { STATS_FALLBACK } from "@/content/site";

/**
 * サイトに出す数字を、Firestore の最新値に差し替える。
 *
 * 数字は毎日 BigQuery から集計して Firestore に入っているが、
 * 静的書き出しのページはビルド時の値を焼き込んでいるので、
 * そのままだと配信を何本やっても表示が増えない。
 * ここで一度だけ読みに行って、読めたら上書きする。
 *
 * 読み込みは1回だけ。ページを移っても同じ結果を使い回す。
 *
 * ## 落ちた結果も控えるが、**押されたときだけ捨てる**
 *
 * 前はここが `getState().catch(() => null)` を控えるだけだったので、
 * **最初の1回が落ちると、その面を閉じるまで二度と読みに行かなかった。**
 * 「もう一度よみこむ」を押しても同じ `null` が返るので、押すと必ず元に戻る
 * （`components/home/Latest.tsx`。押しどころが効かないのは、押しどころが
 * 無いのより悪い）。
 *
 * かといって、落ちるたびに勝手に読み直す作りにはしない。口が落ちている
 * あいだじゅう、10か所から叩き続けることになる。だから
 *
 * - **読めた結果は、いままでどおり使い回す**（捨てない）
 * - **落ちた結果も控える**ので、ひとりでには叩き直さない
 * - **`reloadState()` が呼ばれたときだけ**、落ちた控えを捨てて読み直す
 *
 * 読めた結果を捨てないのは、島に立つ人がここの数から選ばれているため。
 * 途中で入れ替えると、住人が目の前で入れ替わる。
 */
let cache: Promise<IslandState | null> | null = null;
/**
 * 直前の読みが「落ちた」で確定しているか。
 *
 * **読みに行っている最中は false。** ここを「読めていない」で持つと、
 * 返事を待っているあいだに押された1回が、もう1本の `/state` になる。
 */
let down = false;

const load = () => {
  if (!cache) {
    cache = getState().then(
      (s) => {
        down = false;
        return s;
      },
      () => {
        down = true;
        return null;
      },
    );
  }
  return cache;
};

/**
 * `/state` を1回だけ取ってきて、みんなで使い回す。
 *
 * 「いま島にいる人」（`lib/here.ts`）も、誰なのかを引くのにこれが要る。
 * 島の数字と同じものなので、別に取りにいかせない。
 *
 * ## 自分の行にだけ、本物の uid を入れ直す（#133）
 *
 * `/state` は uid を返さなくなった。他人の行に入っているのは潰した鍵
 * （`here`）で、それは**居場所を名前に結ぶためだけ**のもの。
 * ただし「自分が名簿に載っているか」を見る側（`components/live/Here.tsx`）は
 * 手元の uid と比べるので、**自分の行だけ**は本物に戻す。
 * 手元の uid は手元にあるものなので、これで新しく分かることは何も無い。
 *
 * **控えた中身は書き換えず、返すときに毎回作る。** 書き換えると、
 * ログインする前に読んだ控えが「自分の行の無い名簿」のまま固まって、
 * その人は島に立てなくなる（居場所を置く側が名簿を見て決めている）。
 */
export async function loadState(): Promise<IslandState | null> {
  const s = await load();
  if (!s?.residents?.length) return s;
  const me = uidNow();
  const mine = me ? await hereKey(me) : null;
  return {
    ...s,
    residents: s.residents.map((r) => ({
      ...r,
      uid: mine && r.here === mine ? (me as string) : r.here,
    })),
  };
}

/** 読み直しが届いた回数。面の側はこれが変わったら読み直す */
let gen = 0;
const subs = new Set<() => void>();
const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};

/**
 * 落ちたぶんだけ、もう一度読みに行く。**押されたときだけ呼ぶ。**
 *
 * - 読めているときは、控えをそのまま返す（**読めたものは捨てない**）
 * - 読みに行っている最中も、その約束を返す（二重に叩かない）
 * - 落ちて確定しているときだけ、控えを捨てて読み直す
 *
 * 届いたら、同じ便りを見ている面（数字・住人の名前）にも知らせる。
 * 押した面だけが直って、隣の数字が古いまま残ると、同じ面の中で
 * 言うことが割れる。
 */
export function reloadState(): Promise<IslandState | null> {
  if (!down) return load();
  cache = null;
  down = false;
  const p = load();
  void p.then((s) => {
    if (!s) return;
    gen += 1;
    for (const f of [...subs]) f();
  });
  return p;
}

/**
 * 読み直しが届いたことを受け取る番号。
 *
 * 焼いた HTML には読み直しなど無いので、サーバー側は必ず 0。
 * ここが変わった面だけが、`loadState()` を引き直す。
 */
function useStateGen(): number {
  return useSyncExternalStore(
    subscribe,
    () => gen,
    () => 0,
  );
}

export type StatKey = keyof typeof STATS_FALLBACK | "activeFriends";

/**
 * 字の長さの上限。**正はサーバー**（`GET /state` の `limits`）。
 *
 * **届くまでは空の表を返す。** ここで既定の数字を置かない——置いた瞬間に
 * 「同じ事実が2か所」へ戻る（それを畳むためにこの口を足した）。
 * 入力欄は `maxLength={limits.note}` のように書けばよく、
 * `undefined` のあいだはブラウザ側の上限が付かないだけで、
 * **上限そのものはサーバーが必ずかける。**
 *
 * `useLiveStats` と同じ `load()` を使うので、**往復は増えない。**
 * @return {Partial<IslandLimits>} 届いていれば中身、まだなら空
 */
export function useLimits(): Partial<IslandLimits> {
  const [limits, setLimits] = useState<Partial<IslandLimits> | null>(null);
  const gen = useStateGen();
  useEffect(() => {
    let alive = true;
    load().then((s) => {
      if (alive && s?.limits) setLimits(s.limits);
    });
    return () => {
      alive = false;
    };
  }, [gen]);
  return limits ?? {};
}

/** 焼き込みの値をまず返し、最新値が取れたら差し替える。 */
export function useLiveStats(): IslandStats {
  const [stats, setStats] = useState<Partial<IslandStats> | null>(null);
  /* 読み直しが届いたら引き直す。押した面（`Latest`）だけが新しくなって、
     すぐ上の数字が焼き込みのままだと、同じ面が2つの日付を言うことになる */
  const gen = useStateGen();
  useEffect(() => {
    let alive = true;
    load().then((s) => {
      if (alive && s?.stats) setStats(s.stats);
    });
    return () => {
      alive = false;
    };
  }, [gen]);
  return { ...(STATS_FALLBACK as IslandStats), ...(stats ?? {}) };
}

/**
 * 数字ひとつ。サーバ側では焼き込みの値を出しておき、
 * 最新値が取れたら静かに差し替える。
 */
export function LiveNumber({
  statKey,
  fallback,
  format = (n) => n.toLocaleString(),
}: {
  statKey: StatKey;
  /** 最新値が読めないときに出す値 */
  fallback: number;
  format?: (n: number) => string;
}) {
  const [n, setN] = useState<number | null>(null);
  const gen = useStateGen();
  useEffect(() => {
    let alive = true;
    load().then((s) => {
      const v = s?.stats ? (s.stats as Record<string, unknown>)[statKey] : undefined;
      if (alive && typeof v === "number") setN(v);
    });
    return () => {
      alive = false;
    };
  }, [statKey, gen]);
  return <>{format(n ?? fallback)}</>;
}

/**
 * 名前を出すと決めた住人の一覧。**鍵はキャラクターの絵**。
 * 出すか出さないかは本人が決めるので、ここに載る人は少ない。
 *
 * **絵を引くのはサーバー**（#133）。前はチャンネルIDが返ってきて、
 * ここで `content/residents.ts` の `channel` と突き合わせていた。
 * チャンネルIDは `youtube.com/channel/UC…` を開けば本人の顔と名前に
 * 直結する字で、**名前を出してよいと言った人が、チャンネルまで
 * 教えてよいと言ったわけではない。** 引き当ての正は本番の図鑑
 * （`docs/island-db.md` 3.3）なので、引いた答え（`icon`）だけをもらう。
 *
 * 図鑑に結ばれていない人は `icon` が無く、名前が出ないまま島にいる。
 * これは前（表に無いチャンネルの人）と同じ振る舞い。
 */
export function useResidentShow(): Map<string, ResidentShow> {
  const [m, setM] = useState<Map<string, ResidentShow>>(() => new Map());
  const gen = useStateGen();
  useEffect(() => {
    let alive = true;
    load().then((s) => {
      if (!alive || !s?.residents?.length) return;
      const next = new Map<string, ResidentShow>();
      for (const r of s.residents) if (r.icon) next.set(r.icon, r);
      setM(next);
    });
    return () => {
      alive = false;
    };
  }, [gen]);
  return m;
}

/**
 * 持たせている料理（決定の記録 0057）。**キャラクターの書類ID → 料理と位置。**
 *
 * 島・図鑑・カードは、これを見て絵の上に料理を重ねる（`components/ui/HeldDish.tsx`）。
 * `useResidentShow` と同じ `load()` を使うので、**往復は増えない。**
 *
 * **持っている人が1人も居なければ、何も変えない**（state を立て直さない）。
 * 持たせていない人の面は、前と1画素も変わらない（C-14）。
 * 本人の `/me` は、着替えの口が返す `wearing.dish` のほうが新しいので、そちらを先に見る。
 */
export function useHeld(): Map<string, Held> {
  const [m, setM] = useState<Map<string, Held>>(() => new Map());
  const gen = useStateGen();
  useEffect(() => {
    let alive = true;
    load().then(async (s) => {
      if (!alive || !s?.held) return;
      /* `held.ts` は料理の表（`content/game.ts`。約 100KB）を読む。ここは全面の頭（`Here`）が読む束なので、
         静かに import すると、島に関係ない面（/travel・/goods…）にも 11KB 運ばせる。持っている人が居るときだけ取る */
      const { heldOf } = await import("@/lib/held");
      if (!alive) return;
      const next = new Map<string, Held>();
      for (const [id, raw] of Object.entries(s.held)) {
        const h = heldOf(raw);
        if (h) next.set(id, h);
      }
      if (next.size) setM(next);
    });
    return () => {
      alive = false;
    };
  }, [gen]);
  return m;
}

/** 島に立つ住人の着せ替え（手に持つ絵と、連れて歩く子の id）。どちらもキャラクターの書類ID で引く */
export type Worn = { held: Map<string, HeldArt>; pets: Map<string, string> };

/**
 * **島に立つ住人が、着せ替えで選んだ品を持ち、選んだ子を連れる**（V-A03-1・決定の記録 0137）。Ver.4 の島が使う。
 *
 * `useHeld` は料理だけ（図鑑・カード・ふりかえり）。住人は人の姿で島に立つので、本人の画面・アラートと同じ品と子を出す。
 * 往復は増えない（同じ `load()`）。誰も着せ替えていなければ何も変えない
 */
export function useWorn(): Worn {
  const [m, setM] = useState<Worn>(() => ({ held: new Map(), pets: new Map() }));
  const gen = useStateGen();
  useEffect(() => {
    let alive = true;
    load().then(async (s) => {
      if (!alive || !(s?.held || s?.wear4)) return;
      const { wornOf } = await import("@/lib/held");
      if (!alive) return;
      const next = wornOf(s);
      if (next.held.size || next.pets.size) setM(next);
    });
    return () => {
      alive = false;
    };
  }, [gen]);
  return m;
}
