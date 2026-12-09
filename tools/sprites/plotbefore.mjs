#!/usr/bin/env node
/**
 * **建設クエストの「まだ」の札に出す、建つ前の影絵を焼く。**（decisions2 1-2・統合 2026-12-09）
 *
 * 名所の絵は「建った姿」だけを描いている（配信の画を参考にした1枚）。建つ前の姿を別に描くと、
 * 同じ建物の絵が2枚になり、見分けの決め手（銅像・観覧車の形）がずれる。そこで、建った絵の輪郭だけを
 * 残した淡い青灰の塗りと、縁の点線を道具で焼き、`site/public/game/plot/<id>-before.webp` に置く。
 * 目録（`site/public/game/art.json`）には `<id>:before` の行を足す（同じ寸法・同じ足元）。
 *
 *   node tools/sprites/plotbefore.mjs          # 建った絵の在る予定地を全部
 *   node tools/sprites/plotbefore.mjs stone-bridge
 *
 * 建った絵の無い予定地は焼かない（一覧では足場の絵、島には出さない。`art.ts` の `plotListArt`）。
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

/** 塗り（淡い青灰）と縁（濃い青灰の点線） */
const FILL = [196, 208, 222];
const EDGE = [120, 138, 160];
/** 縁の太さ（px）と点線の刻み（px） */
const EDGE_W = 5;
const DASH = 14;
/** 塗りの濃さ（0〜1） */
const FILL_A = 0.78;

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
  const A = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) A[i] = data[i * 4 + 3] > 160 ? 1 : 0;
  /* 縁: 中の画素で、EDGE_W 以内に外の画素があるもの（距離は箱で近似） */
  const out = Buffer.alloc(W * H * 4);
  const outside = (x, y) => x < 0 || y < 0 || x >= W || y >= H || !A[y * W + x];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!A[i]) continue;
      let edge = false;
      for (let d = 1; d <= EDGE_W && !edge; d++) {
        if (outside(x - d, y) || outside(x + d, y) || outside(x, y - d) || outside(x, y + d)) edge = true;
      }
      const o = i * 4;
      if (edge) {
        /* 点線: 縁を斜めの刻みで間引く（向きに依らず点線に見える） */
        const on = Math.floor((x + y) / DASH) % 2 === 0;
        if (on) {
          out[o] = EDGE[0];
          out[o + 1] = EDGE[1];
          out[o + 2] = EDGE[2];
          out[o + 3] = 255;
        } else {
          out[o] = FILL[0];
          out[o + 1] = FILL[1];
          out[o + 2] = FILL[2];
          out[o + 3] = Math.round(255 * FILL_A);
        }
      } else {
        out[o] = FILL[0];
        out[o + 1] = FILL[1];
        out[o + 2] = FILL[2];
        out[o + 3] = Math.round(255 * FILL_A);
      }
    }
  }
  const rel = e.src.replace(/-built\.webp$/, "-before.webp");
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).webp({ quality: 82, alphaQuality: 90 }).toFile(join(PUB, rel));
  art[`${id}:before`] = { src: rel, w: e.w, h: e.h, anchor: e.anchor, state: "before" };
  console.log(`ok ${id} → ${rel} (${W}x${H})`);
}

/* 目録は鍵の順で書き戻す（ほかの道具と同じ並び） */
const sorted = Object.fromEntries(Object.keys(art).sort().map((k) => [k, art[k]]));
writeFileSync(MANIFEST, JSON.stringify(sorted, null, 1) + "\n");
