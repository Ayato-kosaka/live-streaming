/**
 * **見本のチャンネル。** 住人の名簿（`site/content/residents.ts`）の1人ずつに、作りものの番号を振る。
 *
 * 名簿はチャンネルIDを持たない（決定の記録 0149）。撮る道具は「このチャンネルの人の絵はこれ」という
 * 対応が要るので、名簿の並び順から作る。**本物のチャンネルIDをここにも、道具にも書かない**
 * （このリポジトリは公開。`python/public_data_selftest.py` が見ている）。
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { must, readArray } from "./tsread.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));

/** 名簿の n 番目の人に振る番号。本物と同じ24文字で、ひと目で作りものと分かる形 */
export const fakeChannel = (n) => `UCmihon${String(n).padStart(17, "0")}`;

/** `[{ icon, channel }]`。チャットの出席が数えられる人（`linked`）だけ */
export const FOLK = must(
  readArray(readFileSync(join(HERE, "../../site/content/residents.ts"), "utf8"), "RESIDENTS", {
    keys: ["icon", "linked"],
    idKey: "icon",
  }),
  "residents.ts の RESIDENTS",
)
  .map((r, i) => ({ icon: r.icon, linked: r.linked, channel: fakeChannel(i + 1) }))
  .filter((r) => r.icon && r.linked)
  .map(({ icon, channel }) => ({ icon, channel }));

/** 見本のチャンネル → キャラクターの書類ID */
export const ICON_OF = new Map(FOLK.map((r) => [r.channel, r.icon]));

/**
 * この絵の人の、見本のチャンネル。名簿から居なくなっていたら、名簿の先頭の人（撮る道具を止めない）。
 * @param {string} icon キャラクターの書類ID
 */
export const channelOf = (icon) => (FOLK.find((r) => r.icon === icon) ?? FOLK[0]).channel;
