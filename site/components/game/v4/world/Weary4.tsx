"use client";

/**
 * **スタミナが足りないとき。**（VU-29-3。店の扉の前・塔の上で同じ1つ）いくつ足りないかと、足す道（持っている料理を食べる・休む場所への
 * 道）を、画面の下に出す。島は暗くしない。外を押す・戻る・Esc で閉じる
 */

import { useEffect, useRef } from "react";
import type { View4 } from "../api4";
import type { Goal4 } from "../goal4";
import { Tired4 } from "../screens/place/facility4";
import { InnerBack4 } from "../ui/inner4";
import { holdPick4 } from "./tier4";

export function Weary4({ view, cost, eat, route, onClose }: { view: View4; cost: number; eat: () => void; route: (to: Goal4) => void; onClose: () => void }) {
  useEffect(() => holdPick4(), []);
  /* 食べた・休んで足りた: ひとりでに閉じる */
  const live = useRef(onClose);
  live.current = onClose;
  const enough = view.stamina.v >= cost;
  useEffect(() => {
    if (enough) live.current();
  }, [enough]);
  return (
    <div className="w4-pick w4-weary" role="dialog" data-layer="pick" aria-label="スタミナが足りません">
      <InnerBack4 onClose={onClose} />
      <button type="button" className="w4-pick-out" aria-label="とじる" tabIndex={-1} onPointerDown={onClose} />
      <div className="w4-pick-box">
        <Tired4
          view={view}
          cost={cost}
          onEat={eat}
          onRoute={(to) => {
            onClose();
            route(to);
          }}
        />
      </div>
    </div>
  );
}
