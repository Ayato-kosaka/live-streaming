"use client";

import Link from "next/link";
import Icon from "@/components/ui/Icon";
import { useOwner } from "@/lib/auth";
import { hrefOf } from "@/content/kinds";

/**
 * 遊び方の面（`/play`）から、島のくらしの決まり（`/me/game-rules`）へのタイル。**オーナーでログインしているときだけ**出す。
 * 面は焼いたまま（索引に出す面）で、このタイルだけが画面が出てから足される
 */
export default function GameRulesLink() {
  if (!useOwner()) return null;
  return (
    <Link prefetch={false} className="tile" href={hrefOf("/me/game-rules")} style={{ ["--tile" as string]: "var(--roof-wood)" }}>
      <img className="tile-icon" src="/game/material/spice.webp" alt="" loading="lazy" decoding="async" />
      <span className="tile-text">
        <b>島のくらしの決まり</b>
        <i>管理者だけ。材料・レシピ・確率の表</i>
      </span>
      <Icon name="right" size={15} className="tile-go" />
    </Link>
  );
}
