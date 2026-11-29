"use client";

import { useState } from "react";
import { HOWTO, HOWTO_DEVICES, howtoFile, howtoOrder, type HowtoDevice } from "./help";

/**
 * 「困ったときはこちら」の中の「動画で見る」（#1480）。応援所を開いてから「届きました」までを、端末ごとに1本。
 *
 * - **開いた人の端末を先に出す**（並びの1つ目にして、その1本を選んでおく。`help.ts` の `howtoOrder`）
 * - **押すまで読まない。** 畳んであるあいだは `<video>` を描かない（ポスターも取りに行かない）。開いても `preload="none"` で、
 *   ポスター（1枚 50KB 前後）だけを出す。動画（1本 2MB まで）は再生を押したときに初めて落とす
 * - 音は無い（撮ったときから音の筋が無い）。字幕は動画の中に焼いてある
 *
 * 動画は `tools/tip/tip_devices.mjs` で撮ったもの（テストの支払い・端末の真似）。面の押しどころや字を変えたら撮り直して、
 * `site/public/tip/howto/` の8つを置き替える（道具の頭の説明）。
 */
export default function TipHowto() {
  const [open, setOpen] = useState(false);
  return (
    <details className="th-howto" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        動画で見る<small>（{HOWTO_DEVICES.map((d) => HOWTO[d].name).join("／")}）</small>
      </summary>
      {open && <HowtoBody />}
    </details>
  );
}

/**
 * 開いたときの中身。**開いてから描く**ので、端末の字（UA）を読んでも書き出しの HTML と食い違わない
 * （「困ったときはこちら」そのものも、開いてから描く）
 */
function HowtoBody() {
  const [order] = useState<HowtoDevice[]>(() => howtoOrder(navigator.userAgent, isTouchMac()));
  const [dev, setDev] = useState<HowtoDevice>(order[0]);
  return (
    <div className="th-howto-body">
      <div className="th-howto-devs" role="group" aria-label="どの端末の動画を見るか">
        {order.map((d) => (
          <button key={d} type="button" className="th-howto-dev" aria-pressed={d === dev} onClick={() => setDev(d)}>
            {HOWTO[d].name}
          </button>
        ))}
      </div>
      <HowtoVideo dev={dev} />
      <p className="th-howto-note">音は出ません。下の字幕を読みながら見てください。</p>
    </div>
  );
}

/** 1本。**押すまで読まない**（`preload="none"`・ポスター）。端末を替えたら、前の1本は捨てて描き直す */
export function HowtoVideo({ dev }: { dev: HowtoDevice }) {
  const v = HOWTO[dev];
  return (
    <video
      key={dev}
      className={`th-howto-video is-${dev}`}
      src={howtoFile(dev, "mp4")}
      poster={howtoFile(dev, "webp")}
      preload="none"
      controls
      muted
      playsInline
      width={v.w}
      height={v.h}
      aria-label={`${v.name}で、応援所を開いてから届くまでの動画`}
    />
  );
}

/** 字が Mac と名乗る iPad か（`lib/ask.ts` の `envOfThisDevice` と同じ見分けかた） */
function isTouchMac(): boolean {
  return typeof document !== "undefined" && "ontouchend" in document;
}
