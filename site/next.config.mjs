import { dirname } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const flightUrl = createRequire(import.meta.url)("./build/flightUrl.cjs");

/* 書き出した時刻は、**この1回の書き出しで1つ**にする。設定は手分けする子の処理でも読み直されるので、読むたびに時計を見ると、
   配った版の印（`app/built.json`）と束に焼いた印がずれ、出したばかりの画面を古いと読む（決定の記録 0113）。
   環境に置けば、子の処理は同じ字を受け取る */
process.env.NEXT_PUBLIC_BUILT_AT ||= new Date().toISOString();

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  trailingSlash: false,
  images: { unoptimized: true },
  reactStrictMode: true,
  // 開発サーバを動かしたまま書き出しを確かめたいときは、
  //   NEXT_DIST_DIR=.next-verify npm run build
  // とすると .next を壊さずに済む。
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // リポジトリ直下にも package-lock.json があるので、Next が作業の根を
  // 取り違えて警告を出す。ここを site に固定して、書き出しの追跡を
  // この中だけで完結させる。
  outputFileTracingRoot: dirname(fileURLToPath(import.meta.url)),
  // 並列で何人も dev サーバを立てていると、Next が tsconfig.json の include を
  // 書き換え合って、消えた型ファイルを掴んだままビルドが落ちる。
  // 型は別に `npx tsc --noEmit` で見ているので、そのときだけ逃がせるようにする。
  typescript: { ignoreBuildErrors: process.env.NEXT_SKIP_TS === "1" },
  /* lint は `npm run lint` で別に回す。書き出しに混ぜると、道具が在る箱だけで書き出しが止まり、配信中の直しが出せなくなる */
  eslint: { ignoreDuringBuilds: true },
  /* 書き出した時刻。**焼いた HTML が「いつの答えか」を持たせるため。**
     `output: "export"` なので、企画が終わったかどうかは焼いた時点の答えしか
     持てない。持たせずに「全部これから」で焼くと、**去年終わった企画まで
     ずっと「これからの企画」に並ぶ**（あやと 2026-09-10。9月6日に終わった
     フード＆ワイン祭りが、9月10日の HTML でもそう並んでいた）。
     ここで埋めた値はサーバ側とブラウザ側の両方に**同じ文字**で入るので、
     最初の1枚がずれない。画面が出たあとは、本物の今日で数え直す。

     **外から渡せるようにしてある。** 焼いた答えと今日の答えがずれる日を作らないと、
     水あわせが落ちているかどうかを**差し込み無しの本物の時計で**確かめられない
     （時計を差し込むと、差し込みそのものが原因のずれと見分けがつかない。
     `docs/island-standards.md` 13／`docs/island-misses.md` #30）。
       NEXT_PUBLIC_BUILT_AT=2026-09-25T00:00:00Z NEXT_DIST_DIR=.next-x npx next build */
  env: { NEXT_PUBLIC_BUILT_AT: process.env.NEXT_PUBLIC_BUILT_AT },
  /* 面を移る道の、取りにいくのが落ちたときの1行を直す（字だけの画面へ運ばれる不具合。`build/flightUrl.cjs`）。
     直しが当たらなければビルドが落ちる */
  webpack(config, { isServer, dev }) {
    if (!isServer && !dev) {
      config.module.rules.push({ test: flightUrl.FILE, use: [{ loader: fileURLToPath(new URL("./build/flightUrl.cjs", import.meta.url)) }] });
      config.plugins.push(new flightUrl.FlightUrlPlugin());
    }
    return config;
  },
};

export default nextConfig;
