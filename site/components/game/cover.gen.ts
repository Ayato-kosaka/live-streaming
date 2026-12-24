/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "c9ad0cafb91ea45d",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "1c0b693652",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRv4AAABXRUJQVlA4IPIAAADwBgCdASoUAB8APu1qq08ppiOiMBgIATAdiWgAsR8jL/7NBbPxgVsKBfjxMc5IpnnqqQkHOIrxGxDfX3WXu/wgAP7VE0wFwSM4Smw0NdcuF/ozpIrLHNchv6CHhwiQSwid0YcqBw+kC2PqPiJ2MT9KPOglUb9lGssFjompiTLMfV/Y/9iucZTK6wktFgoMtTFSx6v4AueskuHPrucwfLdLiGcCrL1etzjTwWXJ6CTr5Y80QhGw7aFMNpVfKUTsW1NqLgnhbMdVJW/WKV9uNN2ET39VHw5JwRnlaSb1iGqFpP4hEmvINR5flmDuSgKfg/AAAA==",
    wide: "data:image/webp;base64,UklGRnwAAABXRUJQVlA4IHAAAADQAwCdASoUAAsAPu1iqk2ppaQiMAgBMB2JbACw7B0lHdylfNOi4AAA/pgt73sOrYtOt42XrH9uMr3NpalTE01g0GxDSdadD2ZQnZNgAvi8dwCoq1rIbdBj1HUbW7Hd+mX9m48wO/jL6+QQrcH5gAAA",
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
