import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "react-query";
import { toast } from "sonner";
import { api } from "@/infrastructure/api";
import { BadgeSticker } from "@/components/badge/BadgeSticker";
import { useAdminHeader } from "../shell/AdminShell";
import { useCohort } from "../shell/useCohort";

type Row = { name: string; emoji: string; imageUrl: string; color: string; holders: number; last_awarded: string };
type Pic = "loading" | "ok" | "bad" | "none";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });

function usePictures(rows: Row[]) {
  const [state, setState] = useState<Record<string, Pic>>({});
  const urls = rows.map((r) => r.imageUrl).join("\n");
  useEffect(() => {
    let live = true;
    for (const u of urls.split("\n").filter(Boolean)) {
      const img = new Image();
      img.onload = () => live && setState((s) => ({ ...s, [u]: "ok" }));
      img.onerror = () => live && setState((s) => ({ ...s, [u]: "bad" }));
      img.src = u;
    }
    return () => {
      live = false;
    };
  }, [urls]);
  return (u: string): Pic => (!u ? "none" : state[u] ?? "loading");
}

export function BadgesPage() {
  const [cohort] = useCohort();
  const qc = useQueryClient();
  const key = ["admin-badges", cohort];
  const list = useQuery(key, async () => (await api.get(`/admin/badges?cohort=${cohort}`)).data.data as Row[]);
  const rows = list.data ?? [];
  const pic = usePictures(rows);
  const [fixing, setFixing] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const broken = rows.filter((r) => pic(r.imageUrl) === "bad").length;
  const given = rows.reduce((n, r) => n + r.holders, 0);

  useAdminHeader({ title: "Badges", context: list.data ? `JSD${cohort} · ${rows.length} badges · ${given} holders` : "" });

  const save = async (name: string) => {
    try {
      const res = await api.put("/admin/badges/picture", { cohort, name, imageUrl: link.trim() });
      toast.success(`Updated ${res.data?.data?.updated ?? 0} learners`);
      setFixing(null);
      qc.invalidateQueries(key);
    } catch {
      toast.error("Couldn't update the picture. Use a direct https:// link.");
    }
  };

  const tag = (p: Pic) =>
    p === "bad" ? (
      <span className="rounded-full bg-red-50 px-2 py-0.5 text-micro font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-400">Doesn't load</span>
    ) : p === "ok" ? (
      <span className="rounded-full bg-green-50 px-2 py-0.5 text-micro font-semibold text-green-700 dark:bg-green-500/10 dark:text-green-400">Loads</span>
    ) : p === "none" ? (
      <span className="rounded-full bg-l-sub px-2 py-0.5 text-micro font-semibold text-l-ink3">Emoji only</span>
    ) : (
      <span className="text-micro text-l-ink3">Checking…</span>
    );

  return (
    <div>
      {broken > 0 && (
        <p className="mb-3 rounded-2xl bg-red-50 px-4 py-3 text-body text-red-700 shadow-[0_0_0_1px_rgba(220,38,38,.18)] dark:bg-red-500/10 dark:text-red-400">
          <b className="font-semibold">{`${broken} badge${broken > 1 ? "s have" : " has"} a picture that doesn't load`}</b>
          <span> · learners see the emoji instead</span>
        </p>
      )}
      <div className="overflow-x-auto rounded-2xl shadow-[0_0_0_1px_var(--l-hair)]">
        <table className="w-full border-separate border-spacing-0 text-body">
          <thead>
            <tr className="text-left text-small text-l-ink3">
              {["Badge", "Picture", "Holders", "Last given", ""].map((h) => (
                <th key={h} className="border-b border-l-hair px-3 py-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="hover:bg-l-sub">
                <td className="border-b border-l-hair px-3 py-2">
                  <div className="flex items-center gap-3">
                    <BadgeSticker name={r.name} emoji={r.emoji || undefined} imageUrl={r.imageUrl || undefined} color={r.color || undefined} size="md" />
                    <span className="font-semibold">{r.name}</span>
                  </div>
                </td>
                <td className="border-b border-l-hair px-3 py-2">
                  {fixing === r.name ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        autoFocus
                        aria-label={`New picture link for ${r.name}`}
                        value={link}
                        onChange={(e) => setLink(e.target.value)}
                        onKeyDown={(e) => e.key === "Escape" && setFixing(null)}
                        placeholder="https://… .png (empty = emoji only)"
                        className="w-64 rounded-xl bg-l-sub px-3 py-1.5 text-small text-l-ink shadow-[0_0_0_1px_var(--l-hair)] outline-none focus:shadow-[0_0_0_1.5px_var(--l-ink)]"
                      />
                      <button type="button" onClick={() => save(r.name)} className="rounded-full bg-l-ink px-3 py-1.5 text-small font-semibold text-l-card">Save</button>
                    </div>
                  ) : (
                    tag(pic(r.imageUrl))
                  )}
                </td>
                <td className="border-b border-l-hair px-3 py-2 tabular-nums text-l-ink2">{r.holders}</td>
                <td className="border-b border-l-hair px-3 py-2 text-l-ink2">{when(r.last_awarded)}</td>
                <td className="border-b border-l-hair px-3 py-2 text-right">
                  {fixing !== r.name && (
                    <button
                      type="button"
                      aria-label={`${pic(r.imageUrl) === "bad" ? "Fix" : "Change"} picture for ${r.name}`}
                      onClick={() => (setFixing(r.name), setLink(r.imageUrl))}
                      className={`rounded-full px-3 py-1 text-small font-semibold ${pic(r.imageUrl) === "bad" ? "bg-l-ink text-l-card" : "text-l-ink2 shadow-[0_0_0_1px_var(--l-hair)] hover:text-l-ink"}`}
                    >
                      {pic(r.imageUrl) === "bad" ? "Fix picture" : "Change picture"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {list.isLoading && <p className="px-4 py-8 text-center text-body text-l-ink3">Loading badges…</p>}
        {list.isError && <p className="px-4 py-8 text-center text-body text-red-600">Couldn't load badges. Refresh to try again.</p>}
        {list.isSuccess && rows.length === 0 && <p className="px-4 py-8 text-center text-body text-l-ink3">No badges given in this cohort yet.</p>}
      </div>
    </div>
  );
}
