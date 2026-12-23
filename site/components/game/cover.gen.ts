/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "776108e528144455",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "2a6b639422",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvwAAABXRUJQVlA4IPAAAADQBgCdASoUAB8APu1qq08ppiOiMBgIATAdiWgAtvrb7/6lA+McULfQg4A2iRgFvwchpngBbdyTtF4XgIDU6wAA/tUTTAXCX2bgYY5HZMil2P/CCIUknUvFGDbkTAHxGaRhVfcZjrbCJ7PB7zaMyfZdFo85U4GUHrjhGqES96Nj6QIXnKjbgbcC+UdFtrY8Ytss2JP/GVz1kl2G9+SrshZ2vPsuBXlCdZSCYGSiMIZdLwZQi9/z4dwQTYZVbPPF3NccTW6DLYGQFRoi2trjTdhGuLTrvo3SlTeB6f7L1zoQfCyCdGaU9GQMziZ4LoFtIAA=",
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
