/**
 * **バスの窓に乗っている人。** 島を歩く本人の姿（`../../look.ts` と同じ引き当て: 描いたキャラクターを持つ人はその絵、
 * 持たない人・ログインしていない人はあやと）。
 *
 * 押してから口に聞くと、待ちの画面に間に合わない。だから表紙を見ているあいだに1回だけ聞いて、この端末に控える
 * （人ごと・1日）。間に合わなければ、前に控えた姿かあやとで走り出す（途中で差し替えない）
 */

const KEY = "island-game:arrive-hero";
const DAY = 24 * 60 * 60 * 1000;

/** 窓に乗る人: 絵の id と、絵の中で描かれている範囲 `[左, 上, 幅, 高さ, 縦横比]`（`content/characterBox.ts` の形） */
export type Rider = { id: string; box: readonly [number, number, number, number, number] };
type Kept = { uid: string; rider: Rider | null; t: number };

function read(): Kept | null {
  try {
    const k = JSON.parse(window.localStorage.getItem(KEY) || "null") as Kept | null;
    return k && typeof k.uid === "string" ? k : null;
  } catch {
    return null;
  }
}

/**
 * この人の姿（控えが無い・別の人の控え・壊れた値なら null＝あやと）
 * @param uid ログインしている人。いなければ null。まだ分からないあいだ（開いてすぐ歩きにいくとき）は undefined で、控えの人とみなす
 */
export function heroOf(uid: string | null | undefined): Rider | null {
  const k = uid === null ? null : read();
  const r = k && (uid === undefined || k.uid === uid) ? k.rider : null;
  return r && typeof r.id === "string" && Array.isArray(r.box) && r.box.length === 5 && r.box.every((v) => v >= 0) ? r : null;
}

/** 聞き直しが要るか（控えが無い・別の人・1日より古い） */
export function heroStale(uid: string): boolean {
  const k = read();
  return !k || k.uid !== uid || Date.now() - k.t > DAY;
}

export function keepHero(uid: string, rider: Rider | null): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ uid, rider, t: Date.now() } satisfies Kept));
  } catch {
    /* 控えられない端末では、いつもあやと */
  }
}

/**
 * 窓の中に絵の枠を置く場所（窓に対する %）。頭のてっぺんを窓の上のふちから少し下に、体は窓の下へ隠す。
 * 横に広い絵は、窓からはみ出さない大きさまで縮め、足元が浮かないように下でそろえる
 * @param box 描かれている範囲
 * @param winAr 窓の横 ÷ 縦
 * @param cx 座る所のまん中（窓の左から。0〜1）
 * @param share 1人が使ってよい横幅（窓の幅を 1 とする）
 */
export function seatOf(box: Rider["box"], winAr: number, cx = 0.5, share = 0.92): { left: number; top: number; width: number; height: number } {
  const [x, y, w, h, ar] = box;
  /** 描かれた部分の横 ÷ 縦 */
  const fig = (w * ar) / h;
  /** 描かれた部分の背（窓の背を 1 とする） */
  const tall = Math.min(1.42, (winAr * share) / fig);
  const H = tall / h;
  const W = (H * ar) / winAr;
  const top = Math.max(0.09, 1.04 - tall);
  const pc = (v: number) => Math.round(v * 1000) / 10;
  return { left: pc(cx - (x + w / 2) * W), top: pc(top - y * H), width: pc(W), height: pc(H) };
}
