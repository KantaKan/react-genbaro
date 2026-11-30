import { useState } from "react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { BadgeSticker } from "@/components/badge/BadgeSticker";
import { userService } from "@/application/services/userService";
import type { Badge } from "@/domain/types";

const MAX_PINS = 3;

type Props = { badge: Badge; meId: string; pinned: string[]; holders: number; onClose: () => void; onSaved: () => void };

export function BadgeSheet({ badge, meId, pinned, holders, onClose, onSaved }: Props) {
  const [busy, setBusy] = useState(false);
  const id = badge._id ?? "";
  const isPinned = pinned.includes(id);
  const full = !isPinned && pinned.length >= MAX_PINS;
  const earned = new Date(badge.awardedAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Bangkok" });

  const togglePin = async () => {
    setBusy(true);
    try {
      await userService.updateUserPersonalDetails(meId, { pinned_badge_ids: isPinned ? pinned.filter((p) => p !== id) : [...pinned, id] });
      toast.success(isPinned ? "Unpinned" : "Pinned to your card");
      onSaved();
    } catch {
      toast.error("Couldn't update your pins");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-3xl pb-8">
        <div className="mx-auto mb-4 mt-1 h-1 w-9 rounded-full bg-muted" />
        <div className="grid place-items-center py-4">
          <div className="scale-150">
            <BadgeSticker name={badge.name} emoji={badge.emoji || undefined} imageUrl={badge.imageUrl || undefined} color={badge.color || undefined} />
          </div>
        </div>
        <SheetTitle className="mt-4 text-center text-lg">{badge.name}</SheetTitle>
        <SheetDescription className="text-center">{badge.givenBy ? `From ${badge.givenBy} · ${earned}` : `Earned ${earned}`}</SheetDescription>
        {badge.note && <p className="mt-3 rounded-2xl bg-muted px-4 py-3 text-center text-sm">{`“${badge.note}”`}</p>}
        {holders > 0 && <p className="mt-3 text-center text-sm text-muted-foreground">{`${holders} classmate${holders === 1 ? " has" : "s have"} this too`}</p>}
        {id && (
          <div className="mt-5 grid gap-1.5">
            <button type="button" disabled={busy || full} onClick={togglePin} className="rounded-full bg-foreground py-2.5 text-sm font-semibold text-background disabled:opacity-40">
              {isPinned ? "Unpin" : "Pin to my card"}
            </button>
            {full && <p className="text-center text-xs text-muted-foreground">{`Unpin one first (${MAX_PINS} max)`}</p>}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
