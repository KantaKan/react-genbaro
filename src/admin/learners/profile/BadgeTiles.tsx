import { useQueryClient } from "react-query";
import { AwardBadgeButton } from "@/components/award-badge-button";
import { BadgeSticker } from "@/components/badge/BadgeSticker";
import type { OverviewBadge } from "../../wellbeing";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });

export function BadgeTiles({ badges, userId }: { badges: OverviewBadge[]; userId: string }) {
  const qc = useQueryClient();
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
      {badges.map((b, i) => (
        <BadgeSticker key={b.id ?? i} name={b.name} emoji={b.emoji || undefined} imageUrl={b.image_url || undefined} color={b.color || undefined} size="sm" title={`${b.name} · ${when(b.awarded_at)}`} />
      ))}
      <span className="ml-1.5">
        <AwardBadgeButton userId={userId} onBadgeAwarded={() => qc.invalidateQueries(["admin-overview", userId])} />
      </span>
    </div>
  );
}
