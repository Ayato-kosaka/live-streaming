/**
 * 島の案内役「カモメのミナト」。
 *
 * パリからずっとあやとについてきているカモメ、という設定。
 * 絵は島の部品と同じ注文書（`.claude/skills/chatgpt-image/sprites/world.json` の g1）で描く（決定の記録 0168）。
 */

export const GUIDE_NAME = "ミナト";

/** 羽ばたきの有無。空を飛んでいるときは wing="fly"。 */
export function Gull({
  size = 64,
  wing = "rest",
  className,
}: {
  size?: number;
  wing?: "rest" | "fly";
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className={className}
      src={wing === "fly" ? "/sprites/guide-bird-fly.webp" : "/sprites/guide-bird.webp"}
      width={size}
      height={size}
      alt=""
      aria-hidden
      decoding="async"
      draggable={false}
      style={{ objectFit: "contain" }}
    />
  );
}

/**
 * 案内役のひとこと。島の上や各ページの頭に出す。
 * 文はぜんぶ「ミナトが話している」つもりで書く。
 */
export function GuideSay({
  children,
  size = 56,
  className = "",
}: {
  children: React.ReactNode;
  size?: number;
  className?: string;
}) {
  return (
    <div className={`gsay ${className}`}>
      <span className="gsay-bird">
        <Gull size={size} />
      </span>
      <p className="gsay-bubble">{children}</p>
    </div>
  );
}
