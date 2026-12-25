/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "19ef37addfe6f99c",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "af6f146d4d",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvgAAABXRUJQVlA4IOwAAAAQBgCdASoUAB8APu1iqU2ppaOiMAgBMB2JZgCxHuCv/s0FtHGADkhO1AqvADB2D3IvBkFbQJrV6sAA/sYBZAcJEI5mnE9jCMIL6Sd0GnCdZ1W8C5ytixWdw4kjOFNo2GLR0Suteq3OhDJ/5fnqGHzEHyNgdc0s+01W04GqwleIjriIO1iDilDT2T8JaLSl2G++LlvSX632jD7ruEbmgYag+6xCqABPjOMhJgwzX1CLHEeEE/LHlfQGmaxhOq3xwI0NK4tRFtj2z7cZfrhhHJu/5/C0wiOFByGe4ivDXEUbGSH+bdWmY8YGZxHIAA==",
    wide: "data:image/webp;base64,UklGRn4AAABXRUJQVlA4IHIAAADQAwCdASoUAAsAPu1iqk4ppaQiMAgBMB2JbAC06B0Z4QyFLuc+O6AA/pgx8xzVRsgKXGMaVAicyzuRReOOgc8G8cmcsaYU/Bq6qV4pd4r8P6nwqqcCo1XDK962ti4Yewgh/fd+sR7cSelYDmL5m19AAAA=",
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
