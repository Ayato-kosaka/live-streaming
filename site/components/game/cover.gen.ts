/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "a6229ca349583ef2",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "ff305d9343",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRv4AAABXRUJQVlA4IPIAAABQBgCdASoUAB8APu1qq08ppiOiMBgIATAdiWgAtvrb7/7NBbixgBaGb4A2iRgFvwchpngBi2JM5E28cAD+1RNMBcEj4v7IbBKgYcfcW0uFg12H+Rxt+XsNZhCNGUMF2Uks9tXOSlA9ZhVhfCJt2pbu495tHGH/Q1B/prY+kCF5yeKYwTO0bObylxQZaLalj1ftz78+AdJfXhto3mi5Sfxdzgn3IUfh78UWeoKHfNXWplqwh23bDr7vCx/i0vgHgICMj9rifNciNoICH2VcE4OQJXpKLnqXD4eB5/90NULSh3bwzrxFp2fvsYoMm0s2DoAAAA==",
    wide: "data:image/webp;base64,UklGRnwAAABXRUJQVlA4IHAAAADQAwCdASoUAAsAPu1iqU2ppaQiMAgBMB2JbACw7B0lHdylfNOi4AAA/pgt73sOrYtOt42XrH9uMr3NpalTE01g0GxDSdadD2ZQnZNgAvi8dwCoq1rIbdBj1HUbW7Hd+mX9m48wO/jL6+QQrcH5gAAA",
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
