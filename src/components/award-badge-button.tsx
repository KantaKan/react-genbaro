import { useEffect, useState } from "react";
import { Award } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/infrastructure/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BadgeSticker } from "@/components/badge/BadgeSticker";
import { cn } from "@/lib/utils";

type Draft = { name: string; emoji: string; imageUrl: string; color: string };

const PRESETS: Draft[] = [
  { name: "First Reflection", emoji: "✨", imageUrl: "", color: "#a855f7" },
  { name: "Consistent Reflector", emoji: "🔥", imageUrl: "", color: "#f97316" },
  { name: "Insightful Learner", emoji: "💡", imageUrl: "", color: "#eab308" },
  { name: "Problem Solver", emoji: "🐛", imageUrl: "", color: "#22c55e" },
  { name: "Great Teammate", emoji: "🤝", imageUrl: "", color: "#14b8a6" },
  { name: "Star Performer", emoji: "⭐", imageUrl: "", color: "#eab308" },
  { name: "Creative Thinker", emoji: "🎨", imageUrl: "", color: "#ec4899" },
  { name: "Helpful Collaborator", emoji: "🌟", imageUrl: "", color: "#6366f1" },
];
const EMOJIS = ["🏆", "🎯", "💎", "🔥", "⭐", "🚀", "💡", "🤝", "🎤", "🎨", "📚", "💪"];
const COLORS = ["#6366f1", "#22c55e", "#14b8a6", "#eab308", "#f97316", "#ef4444", "#ec4899", "#a855f7", "#71717a"];

function usePictureCheck(url: string) {
  const [state, setState] = useState<"idle" | "checking" | "ok" | "bad">("idle");
  useEffect(() => {
    if (!url) return setState("idle");
    setState("checking");
    let live = true;
    const img = new Image();
    img.onload = () => live && setState("ok");
    img.onerror = () => live && setState("bad");
    img.src = url;
    return () => {
      live = false;
    };
  }, [url]);
  return state;
}

type SheetProps = { userIds: string[]; open: boolean; onOpenChange: (o: boolean) => void; onAwarded?: () => void };

export function AwardBadgeSheet({ userIds, open, onOpenChange, onAwarded }: SheetProps) {
  const [tab, setTab] = useState<"pick" | "new">("pick");
  const [picked, setPicked] = useState(0);
  const [draft, setDraft] = useState<Draft>({ name: "", emoji: "🏆", imageUrl: "", color: COLORS[0] });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const pic = usePictureCheck(tab === "new" ? draft.imageUrl.trim() : "");
  const badge = tab === "pick" ? PRESETS[picked] : { ...draft, name: draft.name.trim(), imageUrl: draft.imageUrl.trim() };
  const n = userIds.length;

  const award = async () => {
    setBusy(true);
    try {
      const res = await api.post("/admin/badges/bulk", { userIds, type: badge.name, ...badge, note: note.trim() });
      const { successCount = 0, failCount = 0 } = res.data ?? {};
      if (successCount) toast.success(`Gave ${badge.name} to ${successCount} learner${successCount === 1 ? "" : "s"}`);
      if (failCount) toast.warning(`Couldn't give it to ${failCount} learner${failCount === 1 ? "" : "s"}`);
      if (!successCount) toast.error("No one got the badge. Try again.");
      onAwarded?.();
      onOpenChange(false);
    } catch {
      toast.error("Couldn't award the badge. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const tabCls = (on: boolean) => cn("rounded-md px-3 py-1 text-sm font-semibold", on ? "bg-background shadow-sm" : "text-muted-foreground");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Award a badge</SheetTitle>
          <SheetDescription>{`To ${n} learner${n === 1 ? "" : "s"}`}</SheetDescription>
        </SheetHeader>

        <div role="tablist" className="inline-flex w-fit rounded-lg bg-muted p-1">
          <button type="button" role="tab" aria-selected={tab === "pick"} className={tabCls(tab === "pick")} onClick={() => setTab("pick")}>
            Pick a badge
          </button>
          <button type="button" role="tab" aria-selected={tab === "new"} className={tabCls(tab === "new")} onClick={() => setTab("new")}>
            Make a new one
          </button>
        </div>

        {tab === "pick" ? (
          <div className="grid grid-cols-4 gap-1">
            {PRESETS.map((b, i) => (
              <button key={b.name} type="button" aria-label={b.name} aria-pressed={i === picked} onClick={() => setPicked(i)} className={cn("rounded-xl p-2 hover:bg-muted", i === picked && "bg-muted ring-2 ring-foreground")}>
                <BadgeSticker name={b.name} emoji={b.emoji} color={b.color} size="md" showName />
              </button>
            ))}
          </div>
        ) : (
          <div className="grid gap-3">
            <label className="grid gap-1 text-xs text-muted-foreground">
              Name
              <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Demo day hero" maxLength={40} />
            </label>
            <div className="grid gap-1 text-xs text-muted-foreground">
              Emoji
              <div className="flex flex-wrap gap-1">
                {EMOJIS.map((e) => (
                  <button key={e} type="button" aria-pressed={draft.emoji === e} onClick={() => setDraft({ ...draft, emoji: e })} className={cn("h-8 w-8 rounded-md bg-muted text-lg", draft.emoji === e && "bg-background ring-2 ring-foreground")}>
                    {e}
                  </button>
                ))}
              </div>
            </div>
            <label className="grid gap-1 text-xs text-muted-foreground">
              Picture link
              <Input value={draft.imageUrl} onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })} placeholder="Optional · direct link to a .png or .jpg" />
              {pic === "checking" && <span>Checking…</span>}
              {pic === "ok" && <span className="text-green-600">Picture loads</span>}
              {pic === "bad" && <span className="text-red-600">Can't load this link. The emoji shows instead. Drive / Canva share links don't work.</span>}
            </label>
            <div className="grid gap-1 text-xs text-muted-foreground">
              Color
              <div className="flex flex-wrap gap-1.5">
                {COLORS.map((c) => (
                  <button key={c} type="button" aria-label={`Color ${c}`} aria-pressed={draft.color === c} onClick={() => setDraft({ ...draft, color: c })} className={cn("h-6 w-6 rounded-full ring-offset-2 ring-offset-background", draft.color === c && "ring-2 ring-foreground")} style={{ background: c }} />
                ))}
              </div>
            </div>
          </div>
        )}

        <label className="grid gap-1 text-xs text-muted-foreground">
          Why (optional, they'll see it)
          <textarea aria-label="Why" value={note} onChange={(e) => setNote(e.target.value)} maxLength={280} rows={2} placeholder="Your demo was the clearest one today." className="resize-none rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </label>

        <div className="flex items-end justify-around rounded-xl bg-muted p-3 text-foreground">
          <BadgeSticker {...badge} name={badge.name || "Untitled"} showName />
          <BadgeSticker {...badge} name={badge.name || "Untitled"} size="md" />
          <BadgeSticker {...badge} name={badge.name || "Untitled"} size="sm" />
        </div>

        <div className="mt-auto flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" disabled={busy || !badge.name || !n} onClick={award}>
            {`Award to ${n}`}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function AwardBadgeButton({ userId, onBadgeAwarded }: { userId: string; onBadgeAwarded?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" className="gap-2" onClick={() => setOpen(true)}>
        <Award className="h-4 w-4" /> Award Badge
      </Button>
      {open && <AwardBadgeSheet userIds={[userId]} open onOpenChange={setOpen} onAwarded={onBadgeAwarded} />}
    </>
  );
}
