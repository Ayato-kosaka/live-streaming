/**
 * **通りの入口の、小さな立て看板。**（VU-103）店の並ぶ通りの目印。その通りがデイリー依頼に名指されていれば、依頼の印を下げる
 * （どの店かは言わない。何に会えるかは、歩いて見つける）。字は書かない（近景の島に札を貼らない。`docs/island-design.md` 3章）
 */

import { Container, Graphics, Sprite, Texture } from "pixi.js";
import { iconSrc4 } from "../../screens/table4";
import type { Stage4 } from "../stage";

/** 通り → 立てる所（店の並びの端。車道・石段・扉の前を外す） */
const POSTS4: Readonly<Record<string, readonly [number, number]>> = { s1: [3625, 1700], s2: [1962, 1500], s3: [1788, 2372] };

export function post4(stage: Stage4, street: string): { asked: (on: boolean) => void; off: () => void } {
  const at = POSTS4[street];
  if (!at) return { asked: () => {}, off: () => {} };
  const box = new Container();
  box.position.set(at[0], at[1]);
  const g = new Graphics()
    .ellipse(0, 0, 11, 3.6)
    .fill({ color: 0x2a1c12, alpha: 0.24 })
    .roundRect(-2.2, -44, 4.4, 44, 1.6)
    .fill(0x9a6a3c)
    .stroke({ color: 0x4a2c17, width: 1.3 })
    .roundRect(-16, -50, 32, 25, 6)
    .fill(0xb9793f)
    .stroke({ color: 0x4a2c17, width: 1.6 })
    .roundRect(-13, -47, 26, 19, 4)
    .fill(0xfff6e2)
    .ellipse(0, -50.5, 13, 3)
    .fill(0xfdfdff);
  /* フォークとナイフ */
  g.moveTo(-5, -31).lineTo(-5, -39).moveTo(-7.4, -44).lineTo(-7.4, -40.6).quadraticCurveTo(-5, -37.6, -2.6, -40.6).lineTo(-2.6, -44).moveTo(-5, -44).lineTo(-5, -40).moveTo(5, -31).lineTo(5, -37).stroke({ color: 0x7a4a28, width: 1.8, cap: "round", join: "round" });
  g.moveTo(5, -44.4).quadraticCurveTo(9, -40, 5.6, -36.6).lineTo(5, -36.6).closePath().fill(0x7a4a28);
  const flag = new Container();
  flag.position.set(16, -52);
  flag.visible = false;
  const icon = new Sprite(Texture.EMPTY);
  icon.anchor.set(0.5);
  flag.addChild(new Graphics().circle(0, 0, 10.5).fill(0xfffaf0).stroke({ color: 0xd9780f, width: 2 }), icon);
  void stage.tex(iconSrc4("daily"), 15).then((t) => {
    if (!t || icon.destroyed) return;
    icon.texture = t;
    icon.setSize(15);
  });
  box.addChild(g, flag);
  const drop = stage.put(box, "things", at[1]);
  const stop = stage.tick((_dt, now, _l, calm) => {
    if (flag.visible) flag.scale.set(calm ? 1 : 1 + 0.05 * Math.sin(now * 0.004));
  });
  return {
    asked: (on) => void (flag.visible = on),
    off() {
      stop();
      drop();
    },
  };
}
