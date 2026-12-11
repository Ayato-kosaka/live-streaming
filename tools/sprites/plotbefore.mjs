#!/usr/bin/env node
/**
 * **名所の「建つ前」の姿を焼く。** 島の上の工事中の姿（`<id>:plan`）と、建設クエストの一覧の「まだ」の札（`<id>:before`）で
 * 同じ1枚を使う（decisions2 1-2・レビュー第1周）。
 *
 * 名所の絵は「建った姿」だけを描いている（配信の画を参考にした1枚）。建つ前を別に描くと、同じ建物の絵が2枚になり、
 * 見分けの決め手（銅像・観覧車の形）がずれる。そこで、建った絵を**建物の色を3割だけ残した淡い姿（濃さ 62%）**にし、
 * 足元のまん中に**木の足場**（`plot/scaffold.webp`。背の 55%・建物の幅の 55% まで。大きすぎると建物の見分けの決め手を隠す）を重ねる。形で「観覧車だ」「砦だ」と読め、
 * 7か所が同じ箱に見えない。前は青灰の塗りと点線の縁で、縮めると「絵の読み込みに失敗した」ように見えた。
 * その次のセピアの影（濃さ 40%）はクリーム白で雪原と同じ色になり、足場も建物の幅の 1/5〜1/10 しかなく、
 * 何が建つのか読めなかった（第3周・デザインの高）。
 * 名所ごとの工事の絵（依頼書の `*-plan`）が描けたら、その絵が `<id>:plan` を上書きする（この道具は `:plan` が
 * 足場の共有の絵のときだけ書き換える）。
 *
 *   node tools/sprites/plotbefore.mjs          # 建った絵の在る予定地を全部
 *   node tools/sprites/plotbefore.mjs statue-bridge
 *
 * 建った絵の無い予定地は焼かない（一覧では足場の絵、島には出さない。`art.ts` の `plotListArt`）。
 * 焼いたら `python3 tools/game/art_lo.py` で小さい写し・中くらいの写し（目録の `lo`・`md`）も焼き直す（書き直した行は `lo`・`md` を持たない）。
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
const sharp = createRequire(join(ROOT, "site") + "/")("sharp");
const PUB = join(ROOT, "site", "public");
const MANIFEST = join(PUB, "game", "art.json");

/** 建つ前の色: 建物の色を `GHOST_SAT` だけ残し、少し沈めて雪原（白）から浮かせる。濃さは `GHOST_A` */
const GHOST_SAT = 0.3;
const GHOST_DIM = 0.84;
const GHOST = (r, g, b) => {
  const l = 0.3 * r + 0.59 * g + 0.11 * b;
  return [r, g, b].map((c) => Math.max(0, Math.min(255, Math.round((l + GHOST_SAT * (c - l)) * GHOST_DIM + 8))));
};
const GHOST_A = 0.62;
/** 足場の背（建った絵の背に対する割合）と、横幅の上限（建った絵の横幅に対する割合） */
const SCAFFOLD_H = 0.55;
const SCAFFOLD_W = 0.55;
const SCAFFOLD = join(PUB, "game", "plot", "scaffold.webp");
/** 島の上の名所の倍率（`art.ts` の K_PLOT）。目録に `k` の無い絵はこの倍率で描かれる */
const K_PLOT = 0.17;

const art = JSON.parse(readFileSync(MANIFEST, "utf8"));
const want = process.argv.slice(2);
const ids = Object.keys(art)
  .filter((k) => k.endsWith(":built"))
  .map((k) => k.slice(0, -":built".length))
  .filter((id) => !want.length || want.includes(id));

for (const id of ids) {
  const e = art[`${id}:built`];
  const src = join(PUB, e.src);
  if (!existsSync(src)) {
    console.log(`skip ${id}: 絵が無い（${e.src}）`);
    continue;
  }
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info;
  const out = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) {
    const o = i * 4;
    const a = data[o + 3];
    if (!a) continue;
    const [r, g, b] = GHOST(data[o], data[o + 1], data[o + 2]);
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = Math.round(a * GHOST_A);
  }
  /* 足場: 足元（anchor）のまん中に、背の半分ほど */
  const sm = await sharp(SCAFFOLD).metadata();
  let sh = Math.round(H * SCAFFOLD_H);
  let sw = Math.round((sm.width / sm.height) * sh);
  if (sw > W * SCAFFOLD_W) {
    sw = Math.round(W * SCAFFOLD_W);
    sh = Math.round((sm.height / sm.width) * sw);
  }
  const scaf = await sharp(SCAFFOLD).resize(sw, sh).png().toBuffer();
  const footX = Math.round(W * e.anchor[0]);
  const footY = Math.round(H * e.anchor[1]);
  const left = Math.max(0, Math.min(W - sw, footX - Math.round(sw / 2)));
  const top = Math.max(0, Math.min(H - sh, footY - sh + Math.round(sh * 0.02)));
  const rel = e.src.replace(/-built\.webp$/, "-before.webp");
  await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .composite([{ input: scaf, left, top }])
    .webp({ quality: 82, alphaQuality: 90 })
    .toFile(join(PUB, rel));
  const k = e.k ?? K_PLOT;
  art[`${id}:before`] = { src: rel, w: e.w, h: e.h, anchor: e.anchor, ...(e.k ? { k: e.k } : {}), state: "before" };
  /* 島の上の工事中の姿。名所ごとの工事の絵がまだ無い（足場の共有の絵の）ときだけ、この1枚にする */
  const plan = art[`${id}:plan`];
  if (!plan || /\/plot\/scaffold\.webp$/.test(plan.src) || plan.src === rel) {
    art[`${id}:plan`] = { src: rel, w: e.w, h: e.h, anchor: e.anchor, k, state: "plan" };
  }
  console.log(`ok ${id} → ${rel} (${W}x${H})`);
}

/* 目録は鍵の順で書き戻す（ほかの道具と同じ並び） */
const sorted = Object.fromEntries(Object.keys(art).sort().map((k) => [k, art[k]]));
writeFileSync(MANIFEST, JSON.stringify(sorted, null, 1) + "\n");
