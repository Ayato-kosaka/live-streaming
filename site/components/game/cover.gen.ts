/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "878710bda022e714",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "c2c6e93489",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvgAAABXRUJQVlA4IOwAAADQBQCdASoUAB8APu1mqU2ppaQiMAgBMB2JaACxHyMvgHgDKoGyQmGhkYaGF0B7UxkFbQJrV6sAAP7GAWQHOC+UGor4lR+y5h+3NZrQXu96mJCwss88+a9TtCjRiMoTMj44WNk8rXGCAKgdJnmrzFvYsdZSWL9lQ2dkJr66GpM5IQSUQcUcQcUmR7w9+ALzt+j56/W+quvq3xJCXKrBuBhBMMn8P8MRs1jha/YlmnMdBp/eG5SBvxSQxHiLAX5Kr5JViMhFvOwDLRQQbC4Zx4nsjxJ3Ts4FM0sw9rn6hvJ/fPWcs/ZidkQE/MQQAA==",
    wide: "data:image/webp;base64,UklGRoAAAABXRUJQVlA4IHQAAADwAwCdASoUAAsAPu1iqU2ppaQiMAgBMB2JbAC0/QAAKFw6lRXNi8KgAP6YLe97Dq2LXE6q+pZ21RSrxP/HyfHyeAw8QcxziiJjYPEbiQLT7XsZcP8ciFK77SB544/7OcG2Mbv5Ocnx0I3fzxbhGkmUS2IIAA==",
  },
  /** 写っている、みんなの島の建ち具合: 建った名所・開いたコンロ・置かれた予定地 */
  built: [
    "white-stairs",
    "river-galleon",
    "queue-diner",
    "statue-bridge",
    "city-arch",
  ] as readonly string[],
  stoves: [
    "stove-2",
    "stove-3",
    "stove-4",
  ] as readonly string[],
  placed: [
    "white-stairs",
    "river-galleon",
    "queue-diner",
    "statue-bridge",
    "city-arch",
    "hill-fortress",
    "canyon-boathouse",
    "terrace-cafe",
    "honey-fair",
  ] as readonly string[],
} as const;
