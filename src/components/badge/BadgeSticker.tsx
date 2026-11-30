import { useState } from "react";
import { cn } from "@/lib/utils";

export type BadgeStickerProps = {
  name: string;
  emoji?: string;
  imageUrl?: string;
  color?: string;
  size?: "lg" | "md" | "sm";
  showName?: boolean;
  sub?: string;
  title?: string;
  className?: string;
};

const PX = { lg: 68, md: 40, sm: 24 } as const;

export function BadgeSticker({ name, emoji, imageUrl, color = "#6366f1", size = "lg", showName, sub, title, className }: BadgeStickerProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const s = PX[size];
  const edge = Math.max(1, Math.round(s * 0.035));
  const cut = `drop-shadow(${edge}px 0 0 #fff) drop-shadow(-${edge}px 0 0 #fff) drop-shadow(0 ${edge}px 0 #fff) drop-shadow(0 -${edge}px 0 #fff) drop-shadow(0 ${Math.round(s * 0.05)}px ${Math.round(s * 0.08)}px rgba(0,0,0,.22))`;
  const showPic = !!imageUrl && imageUrl !== failed;

  const sticker = (
    <span
      role="img"
      aria-label={name}
      title={title ?? name}
      className={cn("group relative grid shrink-0 place-items-center motion-safe:transition-transform motion-safe:duration-300 motion-safe:hover:-translate-y-[3px] motion-safe:hover:scale-[1.04]", !showName && className)}
      style={{ width: s, height: s }}
    >
      {size !== "sm" && <span aria-hidden className="absolute inset-[8%] rounded-full opacity-[.16]" style={{ background: color }} />}
      <span className="relative grid place-items-center" style={{ filter: cut }}>
        {showPic ? (
          <img src={imageUrl} alt="" onError={() => setFailed(imageUrl)} className="rounded-[26%] object-cover" style={{ width: s * 0.78, height: s * 0.78 }} />
        ) : emoji ? (
          <span className="leading-none" style={{ fontSize: s * 0.62 }}>
            {emoji}
          </span>
        ) : (
          <span className="grid place-items-center rounded-full font-bold text-white" style={{ width: s * 0.74, height: s * 0.74, background: color, fontSize: s * 0.38 }}>
            {name.slice(0, 1).toUpperCase() || "?"}
          </span>
        )}
      </span>
      <span aria-hidden className="pointer-events-none absolute inset-[6%] overflow-hidden rounded-full motion-reduce:hidden">
        <span className="absolute inset-0 -translate-x-full bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,.55)_50%,transparent_65%)] group-hover:translate-x-full group-hover:transition-transform group-hover:duration-1000" />
      </span>
    </span>
  );

  if (!showName) return sticker;
  return (
    <span className={cn("flex flex-col items-center gap-1.5 text-center", className)}>
      {sticker}
      <span className="max-w-full break-words text-small font-semibold leading-tight">{name}</span>
      {sub && <span className="text-micro opacity-60">{sub}</span>}
    </span>
  );
}
