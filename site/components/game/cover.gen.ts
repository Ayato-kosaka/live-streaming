/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "f4c3eb68df449592",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "7e9c9be14c",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvgAAABXRUJQVlA4IOwAAADQBQCdASoUAB8APu1kqU2ppaOiMAgBMB2JaACxHyMvgHgDKlmyQsuG5DaM2yfNF4H3fM7Lg0HgAP7GAWQHOCuUGor4lR+y5h+3NZrQXXpmB81WrNuxhRUt8eGYXq9xeqLZqPbC+5tjZylPmK9Ik5AW7Y4ACeIx/3h382N2B2ffY8rExQrExZta9j+Sjzt+j56/W+quvq3xHCXKrBuBhBMMn8P8MRs1jha7YlmnMdBp/eG5SBvxR43M+001oBgeRlmPylD9USpiodEqXEO30O9NReR/KVQt4V8qS5LX5XVbMXnem95FnRnMdVgAAA==",
    wide: "data:image/webp;base64,UklGRoIAAABXRUJQVlA4IHYAAADQAwCdASoUAAsAPu1iqU2ppaOiMAgBMB2JbAC06B0ZLKGYBo4KtwAA/pgt73sOrYtPR5L8sionDPeMyNBAU4jpWKehGdNDeE+ONmZyI9CYt/jIXnhy3HehaxpBsIc6LgonawiJ/YXZLce9Hnmvwlsgj3AAyAAA",
  },
  /** 写っている、みんなの島の建ち具合: 建った名所・開いたコンロ・置かれた予定地 */
  built: [
    "white-stairs",
    "river-galleon",
    "queue-diner",
  ] as readonly string[],
  stoves: [
    "stove-2",
    "stove-3",
  ] as readonly string[],
  placed: [
    "white-stairs",
    "river-galleon",
    "queue-diner",
    "statue-bridge",
    "city-arch",
    "hill-fortress",
    "canyon-boathouse",
  ] as readonly string[],
} as const;
