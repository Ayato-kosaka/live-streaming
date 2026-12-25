/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "4bd5508ffc44bb73",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "992a49a46a",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvwAAABXRUJQVlA4IPAAAADQBQCdASoUAB8APu1iqU2ppaOiMAgBMB2JZgCpJzFv/qYyUBL1QrrOorJeFuP5BaZ9s4KYaa/oAP7GAWReT1GnLC5OXwp/74lOisc5p95V3WTfOeYEvBPg2W5fDjlJCEozRZBG8wErbVN04mJS3MFtJzFlt5l7PEZs9nj6T2WDrcj259XwQg4pQ1EHFKAWuLeMrzuDX4AvO3/DdPPgDD4AflVzVA98BfPpemd9dxe1bDpVeWEIqnIxEBlNnaUgBsBaV46F8eupK+6V7RzkPKC+pfz30dTcw27I54clFqU21yQIM+ea5xXaqPIU68ARwAA=",
    wide: "data:image/webp;base64,UklGRoIAAABXRUJQVlA4IHYAAAAQBACdASoUAAsAPu1kqU2ppaQiMAgBMB2JbAC06B0bP+aHoKLhwyybAAD+mDHzHNVGyApcYxpUCKBDmYhNRPXBwiCzapdOUlhI1MI7R1KExb+64TPFaXFcBTvNrom1S4mAAVJzk+2mk/H7StRg/5aXzNr6AAAA",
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
