/**
 * **トップページの表紙が、最初の1枚から描いたあとまで同じ島か**を、1つの端末で見る（巡回 `game_tour.mjs` の表紙の段が使う）。
 *
 * 表紙は、焼いた1枚（`site/public/game/poster/`）を先に出し、描き手が届いたら同じ場所に描いた島へ入れ替える。2026-12-19 に
 * 島の版を替えたとき、1枚だけ前の版のまま残り、読み込みが済むと島がまるごと替わった。巡回は島に降りたあとしか撮って
 * おらず、誰も気づかなかった。
 *
 * 1. 描き手の束（`_next/static/chunks/`）を止めて開き、最初の1枚を撮る（遅い回線の人が見る画）
 * 2. 同じ端末で止めずに開き、描き手が描き終わったところ（`data-live`）を撮る
 * 3. 入れ替わりの 0.2秒を CDP で遅くして何こまか撮り、途中で島が透けない（後ろの海の青が出ない）ことも見る
 * 4. 2枚を重ねて、島の枠の中の画素の差・ずれ・名札の動き・名札が家の上に在るか・押すと届く先を数える
 *
 * 住人・遊ぶ人・ほかの人は描いたあとにだけ居るので、差は 0 にならない。境は `LIMIT`（対照は版の違う島の2枚。2026-12-23 に測った）。
 */

/** 境: 島の枠の中で、色が大きく違う升（8px）の割合・重ねたときのずれ（px）・名札の動き（px）・名札と家の間（px） */
export const LIMIT = { diff: 0.12, shift: 1, plate: 2, gap: 24 };

const FRAME = ".gi-frame";
/** 入れ替わりの途中を撮るあいだの、動きの速さ（0.2秒 → 20秒）と、撮るこまの数の上限 */
const SLOW = 0.01;
const SWAP_SHOTS = 8;

/** 島の枠の中を読む（名札の箱・家の箱・押したときに当たる入口） */
const readDoors = (page) =>
  page.evaluate((F) => {
    const f = document.querySelector(F);
    const o = f.getBoundingClientRect();
    const box = (r) => [r.x - o.x, r.y - o.y, r.right - o.x, r.bottom - o.y].map((v) => Math.round(v * 10) / 10);
    return {
      frame: [Math.round(o.x), Math.round(o.y), Math.round(o.width), Math.round(o.height)],
      live: f.dataset.live === "1",
      doors: [...f.querySelectorAll(".gi-door")].map((a) => {
        const s = getComputedStyle(a);
        const v = (k) => parseFloat(s.getPropertyValue(k)) || 0;
        const p = a.querySelector(".gi-plate");
        const r = p.getBoundingClientRect();
        const shown = r.width > 0 && getComputedStyle(p).visibility !== "hidden" && getComputedStyle(p).display !== "none";
        const at = (x, y) => document.elementFromPoint(x, y)?.closest(".gi-door")?.dataset.door ?? null;
        const hr = a.getBoundingClientRect();
        return { id: a.dataset.door, href: a.getAttribute("href"), plate: shown ? box(r) : null, house: [v("--hx"), v("--hy"), v("--hx") + v("--hw"), v("--hy") + v("--hh")], hit: shown ? at(r.x + r.width / 2, r.y + r.height / 2) : null, houseHit: at(hr.x + hr.width / 2, hr.y + hr.height / 2) };
      }),
    };
  }, FRAME);

/**
 * 2枚の画を重ねる。
 * @param {import("playwright-core").Page} page 計算に使う画面（何が開いていてもよい）
 * @param {Buffer} a 最初の1枚
 * @param {Buffer} b 描いたあと
 * @param {number[]} frame 島の枠（CSS px）
 * @param {number} dpr 画の倍率
 * @return {Promise<{diff: number, dx: number, dy: number}>} 違う升の割合・いちばん合うずれ（px）
 */
export function overlay(page, a, b, frame, dpr) {
  return page.evaluate(
    async ([x, y, [fx, fy, fw, fh], k]) => {
      const H = Math.min(fh, innerHeight - fy);
      const read = async (s) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob());
        const c = new OffscreenCanvas(fw, H);
        const g = c.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(img, fx * k, fy * k, fw * k, H * k, 0, 0, fw, H);
        return g.getImageData(0, 0, fw, H).data;
      };
      const [p, q] = [await read(x), await read(y)];
      const M = 6;
      const sad = (dx, dy) => {
        let t = 0;
        for (let v = M; v < H - M; v += 3) for (let u = M; u < fw - M; u += 3) {
          const i = (v * fw + u) * 4;
          const j = ((v + dy) * fw + u + dx) * 4;
          t += Math.min(60, Math.abs(p[i] - q[j]) + Math.abs(p[i + 1] - q[j + 1]) + Math.abs(p[i + 2] - q[j + 2]));
        }
        return t;
      };
      let best = [Infinity, 0, 0];
      for (let dy = -M; dy <= M; dy++) for (let dx = -M; dx <= M; dx++) {
        const t = sad(dx, dy);
        if (t < best[0]) best = [t, dx, dy];
      }
      const S = 8;
      let n = 0;
      let off = 0;
      for (let v = 0; v + S <= H; v += S) for (let u = 0; u + S <= fw; u += S) {
        let t = 0;
        for (let yy = 0; yy < S; yy++) for (let xx = 0; xx < S; xx++) {
          const i = ((v + yy) * fw + u + xx) * 4;
          t += Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2]));
        }
        n++;
        if (t / (S * S) > 24) off++;
      }
      return { diff: off / n, dx: best[1], dy: best[2] };
    },
    [a.toString("base64"), b.toString("base64"), frame, dpr],
  );
}

/**
 * 測った数から、合わないところを1行ずつ出す（画面を知らない）。
 * @param {{first: object, after: object, lay: object, swap?: {diff: number, seen: number}}} m 最初の1枚・描いたあとの名札と、重ねた差。`swap` は入れ替わりの途中でいちばん違ったこま
 * @return {string[]} 合わないところ（無ければ空）
 */
export function coverBad({ first, after, lay, swap }) {
  const bad = [];
  if (swap && swap.diff > LIMIT.diff) bad.push(`入れ替わりの途中で、島が透けて瞬く（違う升 ${(swap.diff * 100).toFixed(1)}%）`);
  if (lay.diff > LIMIT.diff) bad.push(`最初の1枚と描いたあとの島が違う（違う升 ${(lay.diff * 100).toFixed(1)}%。境 ${LIMIT.diff * 100}%）`);
  if (Math.abs(lay.dx) > LIMIT.shift || Math.abs(lay.dy) > LIMIT.shift) bad.push(`島の位置がずれる（${lay.dx}, ${lay.dy} px）`);
  for (const d of first.doors) {
    const e = after.doors.find((x) => x.id === d.id);
    if (!e) {
      bad.push(`入口「${d.id}」が、描いたあとに無い`);
      continue;
    }
    if (!!d.plate !== !!e.plate) bad.push(`名札「${d.id}」が、描いたあとに${e.plate ? "出る" : "消える"}`);
    if (d.plate && e.plate) {
      const mv = Math.max(...d.plate.map((v, i) => Math.abs(v - e.plate[i])));
      if (mv > LIMIT.plate) bad.push(`名札「${d.id}」が ${mv.toFixed(1)}px 動く`);
      if (e.hit !== d.id) bad.push(`名札「${d.id}」のまん中を押しても、その入口に当たらない（${e.hit ?? "ほかの物"}）`);
      const [x0, y0, x1, y1] = e.house;
      const [a0, b0, a1, b1] = e.plate;
      const gx = Math.max(0, x0 - a1, a0 - x1);
      const gy = Math.max(0, y0 - b1, b0 - y1);
      if (Math.hypot(gx, gy) > LIMIT.gap) bad.push(`名札「${d.id}」が家から ${Math.hypot(gx, gy).toFixed(0)}px 離れている`);
    }
    for (const [when, x] of [["最初の1枚", d], ["描いたあと", e]]) if (x.houseHit !== d.id) bad.push(`${when}で、入口「${d.id}」の家のまん中を押しても、その入口に当たらない（${x.houseHit ?? "ほかの物"}）`);
    if (!e.href) bad.push(`入口「${d.id}」の行き先が無い`);
  }
  return bad;
}

/**
 * 1つの端末で、最初の1枚と描いたあとを撮って比べる。
 * @param {object} o 道具
 * @param {() => Promise<import("playwright-core").BrowserContext>} o.open 口の代わりを付けた、まっさらな端末を開く
 * @param {string} o.url 表紙の道
 * @param {number} o.dpr 画の倍率
 * @param {(kind: "first" | "swap" | "after", png: Buffer) => void} o.save 画を残す
 * @return {Promise<object>} 測った数と、合わないところ（`bad`）
 */
export async function coverLook({ open, url, dpr, save }) {
  const still = async (page) => {
    await page.waitForFunction(() => {
      const i = document.querySelector(".gi-poster img");
      return !!i?.complete && i.naturalWidth > 0;
    }, null, { timeout: 60_000 });
    /* 絵は届いても、塗られるのは1こま遅れる（`decoding="async"`）。混んだ箱で、島の無い青い1枚を撮って「違う」と言った */
    await page.evaluate(async () => {
      await document.querySelector(".gi-poster img").decode();
      await document.fonts.ready;
      await Promise.all([...document.querySelectorAll(".gi-frame img")].filter((i) => i.currentSrc && i.loading !== "lazy").map((i) => i.decode().catch(() => {})));
      for (let i = 0; i < 2; i++) await new Promise((ok) => requestAnimationFrame(ok));
    });
    await page.waitForTimeout(400);
  };
  const c1 = await open();
  await c1.route(/\/_next\/static\/chunks\/.*\.js/, (r) => r.abort());
  const p1 = await c1.newPage();
  await p1.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await still(p1);
  const first = await readDoors(p1);
  const a = await p1.screenshot({ timeout: 60_000 });
  save("first", a);
  await c1.close();

  const c2 = await open();
  const p2 = await c2.newPage();
  await p2.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await still(p2);
  const cdp = await c2.newCDPSession(p2);
  await cdp.send("Animation.enable");
  await cdp.send("Animation.setPlaybackRate", { playbackRate: SLOW });
  /* 触らずに待つ（スマホは、表紙を見て12秒で描き手が起きる） */
  await p2.waitForSelector(`${FRAME}[data-live]`, { state: "attached", timeout: 150_000 });
  /* 入れ替わりの途中のこま。`seen` は、描いた島が出きる前に撮れた数（0 なら、途中は見られていない） */
  const swap = { diff: 0, seen: 0 };
  let mid = null;
  for (let i = 0; i < SWAP_SHOTS; i++) {
    const world = () => p2.evaluate(() => Number(getComputedStyle(document.querySelector(".gi-world")).opacity));
    const w0 = await world();
    if (w0 >= 0.98) break;
    const s = await p2.screenshot({ timeout: 60_000 });
    const { diff } = await overlay(p2, a, s, first.frame, dpr);
    if (w0 > 0.05) swap.seen++;
    if (!mid || diff > swap.diff) [mid, swap.diff] = [s, diff];
  }
  if (mid) save("swap", mid);
  await cdp.send("Animation.setPlaybackRate", { playbackRate: 1 });
  await p2.waitForTimeout(2500);
  const after = await readDoors(p2);
  const b = await p2.screenshot({ timeout: 60_000 });
  save("after", b);
  const lay = await overlay(p2, a, b, first.frame, dpr);
  await c2.close();
  const m = { first, after, lay, swap };
  return { ...m, bad: coverBad(m) };
}
