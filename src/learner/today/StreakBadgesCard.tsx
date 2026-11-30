import { useState } from "react";
import { Link } from "react-router-dom";
import type { Badge } from "@/domain/types";
import { Medal } from "./Medal";
import { BadgeSticker } from "@/components/badge/BadgeSticker";
import { Bone } from "@/components/LoadingSkeleton";

const MAX = 8; // two rows of four
const SEEN = "baro-seen-badge";
const FRESH_MS = 3 * 24 * 3600_000;

function readSeen() {
  try {
    return localStorage.getItem(SEEN);
  } catch {
    return null;
  }
}

export function StreakBadgesCard({ badges, perfectWeek, weekOnTime }: { badges: Badge[]; perfectWeek: boolean; weekOnTime: number }) {
  const newest = [...badges].sort((a, b) => (b.awardedAt > a.awardedAt ? 1 : b.awardedAt < a.awardedAt ? -1 : 0));
  const shown = newest.slice(0, MAX);
  const [seen, setSeen] = useState(readSeen);
  const latest = newest[0];
  const fresh = latest?._id && latest._id !== seen && Date.now() - new Date(latest.awardedAt).getTime() < FRESH_MS ? latest : null;
  const dismiss = () => {
    try {
      localStorage.setItem(SEEN, fresh!._id!);
    } catch {
      /* private mode */
    }
    setSeen(fresh!._id!);
  };
  return (
    <section className="l-card p-[22px]">
      {fresh && (
        <div className="-mx-1.5 -mt-1.5 mb-4 flex items-center gap-3 rounded-2xl bg-l-sub p-3 shadow-[0_0_0_1px_var(--l-hair)]">
          <BadgeSticker name={fresh.name} emoji={fresh.emoji || undefined} imageUrl={fresh.imageUrl || undefined} color={fresh.color || undefined} size="md" />
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold">{fresh.givenBy ? `New badge from ${fresh.givenBy}` : "You got a new badge"}</p>
            <p className="truncate text-small text-l-ink2">{fresh.note ? `“${fresh.note}”` : fresh.name}</p>
          </div>
          <button type="button" aria-label="Dismiss" onClick={dismiss} className="grid h-7 w-7 place-items-center rounded-full text-l-ink3 hover:bg-l-card hover:text-l-ink">
            ✕
          </button>
        </div>
      )}
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-title font-semibold">Badges</h3>
        {badges.length > MAX && (
          <Link to="/learner/my-profile" className="text-small font-medium text-l-ink2 hover:text-l-ink">
            See all {badges.length} badges
          </Link>
        )}
      </div>
      <p className="mt-0.5 text-small text-l-ink3">
        {badges.length ? `${badges.length} ${badges.length === 1 ? "badge" : "badges"} earned` : "Badges you earn show up here."}
      </p>
      <div className="mt-[18px] grid grid-cols-4 gap-x-1.5 gap-y-4">
        {shown.map((b) => (
          <BadgeSticker
            key={b._id ?? `${b.name}-${b.awardedAt}`}
            name={b.name}
            emoji={b.emoji || undefined}
            imageUrl={b.imageUrl || undefined}
            color={b.color || undefined}
            showName
            sub={new Date(b.awardedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
          />
        ))}
        {!perfectWeek && shown.length < MAX && <Medal name="Perfect week" sub={`${weekOnTime} of 5 days`} locked progress={Math.min(1, weekOnTime / 5)} />}
      </div>
    </section>
  );
}

export function StreakBadgesCardSkeleton() {
  return (
    <section className="l-card p-[22px]" aria-hidden>
      <Bone className="h-5 w-20" />
      <Bone className="mt-1.5 h-3.5 w-36" />
      <div className="mt-[18px] grid grid-cols-4 gap-x-1.5 gap-y-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-1.5">
            <Bone className="h-14 w-14 rounded-full" />
            <Bone className="h-3 w-12" />
          </div>
        ))}
      </div>
    </section>
  );
}
