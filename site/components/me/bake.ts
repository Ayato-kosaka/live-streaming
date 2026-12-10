import type { CharacterUpload } from "@/lib/api";

/* 机でキャラクターの絵を焼く道具。図鑑（`Characters.tsx`）と棚（`DeskWardrobe.tsx`）が使う。
   **焼き方は1か所に置く**（2か所に写すと、片方だけ webp の逃げ先が古くなる）。 */

/** 置いておく幅。Functions 側の `WIDTHS` と同じ並び。 */
export const WIDTHS = [128, 256, 640];

/** `full` の長辺の上限。**ここから両方の版を落として使う**ので、粗くしない。 */
const FULL_LONG = 2048;

/** 絵の役どころ。 */
export type Role = "plain" | "scene";
export const ROLE_NAME: Record<Role, string> = {
  plain: "背景なし",
  scene: "背景あり",
};

/**
 * 1枚を、幅ごとに焼く。
 *
 * ## `stamp.ts` の `shrink` を使わない理由
 *
 * あちらは webp が出ない端末で **jpeg に落とす**。旅の写真ならそれでいいが、
 * **背景なしの絵は透明を持っている。** jpeg に落ちた瞬間に背景が黒か白で
 * 塗り潰されて、島に「四角い板を背負った住人」が並ぶ。
 * だから、webp が出ないときの逃げ先を役どころで変える。
 *
 *   背景なし → png（透明が残る。絵が平らなので、写真ほど太らない）
 *   背景あり → jpeg（透明を持たないので、軽いほうを取る）
 *
 * ## 1回だけ解いて、そこから全部の幅を焼く
 *
 * 幅ごとに `createImageBitmap` を呼ぶと、4MB の元絵を4回解くことになる。
 * 走っている車の中の iPhone でそれをやると、目に見えて待つ。
 */
export async function bake(
  file: File,
  role: Role,
): Promise<CharacterUpload | null> {
  let src: ImageBitmap | HTMLImageElement | null = null;
  try {
    /* スマホの縦写真は Exif の回転を持ったまま入ってくる。
       素朴に描くと倒れる（`stamp.ts` の `shrink` と同じ）。 */
    src = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    src = await new Promise<HTMLImageElement | null>((ok) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => ok(null);
      im.src = URL.createObjectURL(file);
    });
  }
  if (!src) return null;
  const sw = "width" in src ? src.width : 0;
  const sh = "height" in src ? src.height : 0;
  if (!sw || !sh) return null;

  /** 幅を決めて1枚焼く。返すのは base64 の中身だけ（data: の頭は落とす）。 */
  const one = (targetW: number): string | null => {
    const k = sw > targetW ? targetW / sw : 1;
    const w = Math.max(1, Math.round(sw * k));
    const h = Math.max(1, Math.round(sh * k));
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    if (!g) return null;
    g.drawImage(src as CanvasImageSource, 0, 0, w, h);
    let url = cv.toDataURL("image/webp", 0.92);
    if (!url.startsWith("data:image/webp")) {
      url = cv.toDataURL(role === "plain" ? "image/png" : "image/jpeg", 0.9);
    }
    return url.slice(url.indexOf(",") + 1);
  };

  /* `full` は長辺で抑える。縦長の絵を幅で抑えると、縦が 2048 を大きく
     超えて Functions 側の 8MB に当たることがある。 */
  const fullK = Math.max(sw, sh) > FULL_LONG ? FULL_LONG / Math.max(sw, sh) : 1;
  const full = one(Math.max(1, Math.round(sw * fullK)));
  if (!full) return null;

  const sizes: Record<string, string> = {};
  for (const w of WIDTHS) {
    /* **元より大きい幅は焼かない。** 引き伸ばしたものを置いても、
       置き場と回線を食うだけで、見た目は元のままより悪くなる。 */
    if (sw <= w) continue;
    const b = one(w);
    if (b) sizes[String(w)] = b;
  }
  return {
    full,
    sizes,
    w: Math.max(1, Math.round(sw * fullK)),
    h: Math.max(1, Math.round(sh * fullK)),
  };
}
