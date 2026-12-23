/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "60a8d53fc2616696",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "d49280dfaa",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvoAAABXRUJQVlA4IO4AAADQBQCdASoUAB8APu1kqU2ppaQiMAgBMB2JaACpBf/s0Fs/GADkYV32eH7cEvbjiB7uKEEw66c4AP7GAWQHCJCOZpxPYwjCJxHc2G32PyONiVWBHidazyuLXniBZzOrQR2bX5mpvNzm1PKixDMrPnJzDht/RNvsX1IXnGRrVx2VYaO4n8+MmnaDUsh1lRXz1+t+BPsN98WyhvqqEqKLhvM+zxUKQXU6NJNQHKFq4izZPnIg+EY8O5Y8OSoD7s+xeOqEykyAuG9Fs+3GZ+MimKk2pYd8oAE9I371Te2p0ZzryAW1Zm8s7pitUv+yNQAA",
    wide: "data:image/webp;base64,UklGRoAAAABXRUJQVlA4IHQAAADwAwCdASoUAAsAPu1kqk4ppaQiMAgBMB2JbAC06B0bP+aHvxfZz8NgAP6YMfMc1UbIClxjGlQIoEOZiE1E9cHKHpeZPunKSiqxalCBFPOqmptw4R0JjUfKv2uibVLiaNW4gwD7aU19/f+VLIGKRXzgUQAAAA==",
  },
  /** 写っている、みんなの島の建ち具合: 建った名所・開いたコンロ・置かれた予定地 */
  built: [
    "white-stairs",
    "river-galleon",
  ] as readonly string[],
  stoves: [
    "stove-2",
    "stove-3",
  ] as readonly string[],
  placed: [
    "white-stairs",
    "river-galleon",
    "queue-diner",
  ] as readonly string[],
} as const;
