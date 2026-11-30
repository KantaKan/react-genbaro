import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "react-query";
import { toast } from "sonner";
import { MoreHorizontal, Search } from "lucide-react";
import { api } from "@/infrastructure/api";
import { attendanceService } from "@/application/services/attendanceService";
import { deleteUserById } from "@/lib/api";
import { UserAvatar } from "@/components/user-avatar";
import { nicknames } from "@/learner/lib/name";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { SalesforceExportButton } from "@/components/salesforce-export";
import { AdminCohortGiftBoxDialog } from "@/components/admin-cohort-gift-box-dialog";
import { BulkRegisterDialog } from "@/components/bulk-register-dialog";
import { AwardBadgeSheet } from "@/components/award-badge-button";
import { AwardCareEnergyBulkDialog } from "@/components/award-care-energy-bulk-dialog";
import { BulkAttendanceDialog } from "@/components/bulk-attendance-dialog";
import { useAdminHeader } from "../shell/AdminShell";
import { useCohort } from "../shell/useCohort";
import { adminApi } from "../api";

export type Account = {
  _id: string;
  first_name: string;
  last_name?: string;
  email: string;
  zoom_name?: string;
  jsd_number?: string;
  genmate_group?: string;
  cohort_number: number;
  salesforce_id?: string;
  attendance_status?: string;
};
type Filter = "active" | "missing" | "dropped" | "all";
type Panel = { kind: "paste" } | { kind: "move" | "delete"; ids: string[] } | { kind: "badge" | "care" | "attendance" } | null;

const out = (a: Account) => !!a.attendance_status && a.attendance_status !== "active";
const field = "w-full rounded-xl bg-l-sub px-3 py-2 text-body text-l-ink shadow-[0_0_0_1px_var(--l-hair)] outline-none focus:shadow-[0_0_0_1.5px_var(--l-ink)]";

export function parsePaste(text: string, people: Account[]) {
  const byKey = new Map<string, Account>();
  for (const p of people) {
    if (p.email) byKey.set(p.email.toLowerCase(), p);
    if (p.jsd_number) byKey.set(p.jsd_number.toLowerCase(), p);
  }
  return text
    .split(/\r?\n/)
    .map((l) => l.split(/[\t,;]+/).map((c) => c.trim().replace(/^"|"$/g, "")))
    .filter((c) => c.length >= 2 && c[0] && c[1])
    .map(([key, id]) => {
      const who = byKey.get(key.toLowerCase());
      return { key, id, who, kind: !who ? ("miss" as const) : who.salesforce_id === id ? ("same" as const) : ("update" as const) };
    });
}

export function AccountsPage() {
  const [cohort] = useCohort();
  const qc = useQueryClient();
  const key = ["admin-accounts", cohort];
  const list = useQuery(key, async () => (await api.get(`/admin/users?cohort=${cohort}&role=learner&limit=1000`)).data.data.users as Account[]);
  const people = useMemo(() => list.data ?? [], [list.data]);
  const [filter, setFilter] = useState<Filter>("active");
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [registerOpen, setRegisterOpen] = useState(false);

  const patch = (id: string, p: Partial<Account>) => qc.setQueryData<Account[]>(key, (xs = []) => xs.map((x) => (x._id === id ? { ...x, ...p } : x)));
  const refresh = () => qc.invalidateQueries(key);
  const active = people.filter((p) => !out(p));
  const missing = active.filter((p) => !p.salesforce_id);
  const teams = [...new Set(people.map((p) => p.genmate_group?.trim()).filter((t): t is string => !!t))].sort();

  useAdminHeader({
    title: "Accounts",
    context: list.data ? `${active.length} active in JSD${cohort}` : "",
    actions: (
      <div className="flex flex-wrap gap-2">
        <SalesforceExportButton cohort={cohort} />
        <AdminCohortGiftBoxDialog cohort={cohort} learnerCount={people.length} teams={teams} />
        <Button onClick={() => setRegisterOpen(true)}>+ Register learners</Button>
      </div>
    ),
  });

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return people
      .filter((p) => (filter === "active" ? !out(p) : filter === "missing" ? !out(p) && !p.salesforce_id : filter === "dropped" ? out(p) : true))
      .filter((p) => !needle || [p.first_name, p.last_name, p.zoom_name, p.jsd_number, p.email, p.salesforce_id].join(" ").toLowerCase().includes(needle));
  }, [people, filter, q]);

  const saveSf = async (p: Account, value: string, next: boolean) => {
    const v = value.trim();
    setEditing(null);
    if (v === (p.salesforce_id ?? "")) return;
    try {
      await attendanceService.updateSalesforceID(p._id, v);
      patch(p._id, { salesforce_id: v });
      if (next && v) {
        const after = missing.filter((m) => m._id !== p._id);
        const n = after.find((m) => (m.jsd_number ?? "") > (p.jsd_number ?? "")) ?? after[0];
        if (n) setEditing(n._id);
      }
    } catch {
      toast.error(`Couldn't save ${p.first_name}'s Salesforce ID`);
    }
  };

  const setStatus = async (p: Account, status: string) => {
    const was = p.attendance_status || "active";
    try {
      await attendanceService.updateAttendanceStatus(p._id, status);
      patch(p._id, { attendance_status: status });
      toast(`${p.first_name} → ${status}`, {
        action: { label: "Undo", onClick: () => attendanceService.updateAttendanceStatus(p._id, was).then(() => patch(p._id, { attendance_status: was })) },
      });
    } catch {
      toast.error("Couldn't change the status");
    }
  };

  const toggle = (id: string) => setSel((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });
  const allOn = shown.length > 0 && shown.every((p) => sel.has(p._id));
  const chip = (k: Filter, label: string, n: number) => (
    <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)} className={`rounded-[9px] px-2.5 py-1 text-small font-semibold ${filter === k ? "bg-l-sub text-l-ink shadow-[0_0_0_1px_var(--l-hair)]" : "text-l-ink2"}`}>
      {label} <em className="text-micro not-italic text-l-ink3">{n}</em>
    </button>
  );
  const ids = [...sel];
  const done = () => {
    setSel(new Set());
    setPanel(null);
    refresh();
  };

  return (
    <div>
      {list.isSuccess && active.length > 0 && (
        <div className={`flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 shadow-[0_0_0_1px_var(--l-hair)] ${missing.length ? "bg-l-sub" : ""}`}>
          {missing.length ? (
            <>
              <span className="text-body">
                <b className="font-semibold">{`${missing.length} active learner${missing.length > 1 ? "s" : ""} still need a Salesforce ID`}</b>
                <span className="text-l-ink3"> · their rows export with a blank ID</span>
              </span>
              <span className="text-small tabular-nums text-l-ink3">{`${active.length - missing.length}/${active.length}`}</span>
              <span className="ml-auto flex gap-2">
                <button type="button" onClick={() => { setFilter("missing"); setEditing(missing[0]._id); }} className="rounded-full px-3.5 py-1.5 text-small font-semibold text-l-ink2 shadow-[0_0_0_1px_var(--l-hair)] hover:text-l-ink">
                  Fill one by one
                </button>
                <button type="button" onClick={() => setPanel({ kind: "paste" })} className="rounded-full bg-l-ink px-3.5 py-1.5 text-small font-semibold text-l-card">
                  Paste from Salesforce
                </button>
              </span>
            </>
          ) : (
            <span className="text-body text-l-ink2">✓ Every active learner has a Salesforce ID.</span>
          )}
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="flex min-w-[260px] items-center gap-2 rounded-[10px] bg-l-sub px-3 py-1.5 text-l-ink3 shadow-[0_0_0_1px_var(--l-hair)]">
          <Search className="h-4 w-4" strokeWidth={1.5} />
          <input aria-label="Search accounts" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, number, email, Salesforce ID…" className="w-full bg-transparent text-body text-l-ink outline-none" />
        </label>
        {chip("active", "Active", active.length)}
        {chip("missing", "No Salesforce ID", missing.length)}
        {chip("dropped", "Dropped", people.length - active.length)}
        {chip("all", "All", people.length)}
      </div>

      <div className="mt-3 overflow-x-auto rounded-2xl shadow-[0_0_0_1px_var(--l-hair)]">
        <table className="w-full border-separate border-spacing-0 text-body">
          <thead>
            <tr className="text-left text-small text-l-ink3">
              <th className="w-9 border-b border-l-hair px-3 py-2">
                <input type="checkbox" aria-label="Select all" checked={allOn} onChange={() => setSel(allOn ? new Set() : new Set(shown.map((p) => p._id)))} className="h-4 w-4 accent-zinc-900" />
              </th>
              {["Learner", "Group", "Salesforce ID", "Status", ""].map((h) => (
                <th key={h} className="border-b border-l-hair px-3 py-2 font-medium">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => {
              const n = nicknames(p.zoom_name, p.first_name);
              return (
                <tr key={p._id} className={`${sel.has(p._id) ? "bg-l-sub" : "hover:bg-l-sub"} ${out(p) ? "[&>td:not(:first-child)]:opacity-55" : ""}`}>
                  <td className="border-b border-l-hair px-3 py-2">
                    <input type="checkbox" aria-label={`Select ${n.en}`} checked={sel.has(p._id)} onChange={() => toggle(p._id)} className="h-4 w-4 accent-zinc-900" />
                  </td>
                  <td className="border-b border-l-hair px-3 py-2">
                    <div className="flex items-center gap-2.5">
                      <UserAvatar userId={p._id} name={n.en} className="h-[30px] w-[30px]" />
                      <div>
                        <Link to={`/admin/learners/${p._id}`} className="whitespace-nowrap font-semibold hover:underline">{n.th ? `${n.th} · ${n.en}` : n.en}</Link>
                        <small className="block text-xs text-l-ink3">{`#${p.jsd_number ?? "–"} · ${p.email}`}</small>
                      </div>
                    </div>
                  </td>
                  <td className="border-b border-l-hair px-3 py-2 font-semibold text-l-ink2">{p.genmate_group || "–"}</td>
                  <td className="border-b border-l-hair px-3 py-2">
                    {editing === p._id ? (
                      <input
                        autoFocus
                        aria-label={`Salesforce ID for ${n.en}`}
                        defaultValue={p.salesforce_id ?? ""}
                        placeholder="a0X5g0000…"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveSf(p, e.currentTarget.value, true);
                          if (e.key === "Escape") setEditing(null);
                        }}
                        onBlur={(e) => saveSf(p, e.currentTarget.value, false)}
                        className={`${field} w-48 py-1.5 font-mono text-small`}
                      />
                    ) : p.salesforce_id ? (
                      <button type="button" onClick={() => setEditing(p._id)} className="-mx-1.5 rounded-lg px-1.5 py-0.5 font-mono text-small hover:bg-l-sub hover:shadow-[0_0_0_1px_var(--l-hair)]">{p.salesforce_id}</button>
                    ) : (
                      <button type="button" onClick={() => setEditing(p._id)} className="rounded-full border border-dashed border-l-ink3 px-2.5 py-0.5 text-small font-semibold text-l-ink2 hover:border-solid hover:text-l-ink">+ Add ID</button>
                    )}
                  </td>
                  <td className="border-b border-l-hair px-3 py-2">
                    <select aria-label={`Status for ${n.en}`} value={p.attendance_status || "active"} onChange={(e) => setStatus(p, e.target.value)} className={`rounded-full px-2.5 py-1 text-small font-semibold shadow-[0_0_0_1px_var(--l-hair)] ${p.attendance_status === "dropout" ? "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400" : p.attendance_status === "dismissed" ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400" : "bg-l-sub text-l-ink"}`}>
                      <option value="active">Active</option>
                      <option value="dropout">Dropout</option>
                      <option value="dismissed">Dismissed</option>
                    </select>
                  </td>
                  <td className="border-b border-l-hair px-3 py-2 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger aria-label={`More for ${n.en}`} className="grid h-7 w-7 place-items-center rounded-lg text-l-ink3 hover:bg-l-sub hover:text-l-ink">
                        <MoreHorizontal className="h-4 w-4" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem asChild><Link to={`/admin/learners/${p._id}`}>View profile</Link></DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setPanel({ kind: "move", ids: [p._id] })}>Move to another cohort…</DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-red-600" onSelect={() => setPanel({ kind: "delete", ids: [p._id] })}>Delete account…</DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {list.isLoading && <p className="px-4 py-8 text-center text-body text-l-ink3">Loading accounts…</p>}
        {list.isError && <p className="px-4 py-8 text-center text-body text-red-600">Couldn't load accounts. Refresh to try again.</p>}
        {list.isSuccess && shown.length === 0 && <p className="px-4 py-8 text-center text-body text-l-ink3">No one matches.</p>}
      </div>

      {sel.size > 0 && (
        <div role="toolbar" aria-label="Bulk actions" className="fixed bottom-5 left-1/2 z-30 flex max-w-[calc(100vw-32px)] -translate-x-1/2 flex-wrap items-center gap-1.5 rounded-2xl bg-l-ink py-1.5 pl-4 pr-1.5 text-small text-l-card shadow-[0_14px_40px_-14px_rgba(0,0,0,.6)]">
          <b className="mr-1.5">{`${sel.size} selected`}</b>
          {([["badge", "Award badge"], ["care", "Care energy"], ["attendance", "Mark attendance"]] as const).map(([k, t]) => (
            <button key={k} type="button" onClick={() => setPanel({ kind: k })} className="rounded-full bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20">{t}</button>
          ))}
          <button type="button" onClick={() => setPanel({ kind: "move", ids })} className="rounded-full bg-white/10 px-3 py-1.5 font-semibold hover:bg-white/20">Move cohort…</button>
          <button type="button" onClick={() => setPanel({ kind: "delete", ids })} className="rounded-full bg-white/10 px-3 py-1.5 font-semibold text-red-300 hover:bg-white/20">Delete</button>
          <button type="button" aria-label="Clear selection" onClick={() => setSel(new Set())} className="rounded-full px-2.5 py-1.5 hover:bg-white/20">✕</button>
        </div>
      )}

      <PastePanel open={panel?.kind === "paste"} people={people} onClose={() => setPanel(null)} onSaved={(id, sf) => patch(id, { salesforce_id: sf })} />
      {(panel?.kind === "move" || panel?.kind === "delete") && <ChangePanel kind={panel.kind} who={people.filter((p) => panel.ids.includes(p._id))} cohort={cohort} onClose={() => setPanel(null)} onDone={done} />}
      <AwardBadgeSheet open={panel?.kind === "badge"} onOpenChange={(o) => !o && setPanel(null)} userIds={ids} onAwarded={() => setSel(new Set())} />
      <AwardCareEnergyBulkDialog isOpen={panel?.kind === "care"} onClose={() => setPanel(null)} userIds={ids} onSuccess={() => setSel(new Set())} />
      <BulkAttendanceDialog isOpen={panel?.kind === "attendance"} onClose={() => setPanel(null)} userIds={ids} onSuccess={() => setSel(new Set())} />
      <BulkRegisterDialog isOpen={registerOpen} onClose={() => setRegisterOpen(false)} onSuccess={refresh} defaultCohort={cohort} />
    </div>
  );
}

function PastePanel({ open, people, onClose, onSaved }: { open: boolean; people: Account[]; onClose: () => void; onSaved: (id: string, sf: string) => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const rows = parsePaste(text, people);
  const updates = rows.filter((r) => r.kind === "update");
  const misses = rows.filter((r) => r.kind === "miss");
  const apply = async () => {
    setBusy(true);
    let ok = 0;
    for (const r of updates) {
      try {
        await attendanceService.updateSalesforceID(r.who!._id, r.id);
        onSaved(r.who!._id, r.id);
        ok++;
      } catch {
        toast.error(`Couldn't save ${r.key}`);
      }
    }
    setBusy(false);
    toast.success(`Saved ${ok} Salesforce ID${ok === 1 ? "" : "s"}`);
    setText("");
    onClose();
  };
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full flex-col gap-3 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Paste from Salesforce</SheetTitle>
          <SheetDescription>Two columns from the Salesforce report: email (or JSD #) and Learner ID. One learner per line, comma or tab between.</SheetDescription>
        </SheetHeader>
        <textarea aria-label="Salesforce rows" value={text} onChange={(e) => setText(e.target.value)} placeholder={"somchai@example.com, a0X5g00000AbCdE\nGEN13_2\ta0X5g00000FgHiJ"} className="h-32 resize-none rounded-lg border border-input bg-background p-2.5 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        {rows.length > 0 && (
          <p className="text-sm">
            <span className="font-semibold text-green-600">{`${updates.length} will update`}</span>
            {rows.length - updates.length - misses.length > 0 && <span className="text-muted-foreground">{` · ${rows.length - updates.length - misses.length} already match`}</span>}
            {misses.length > 0 && <span className="text-amber-600">{` · ${misses.length} not found: ${misses.slice(0, 5).map((m) => m.key).join(", ")}${misses.length > 5 ? "…" : ""}`}</span>}
          </p>
        )}
        <ul className="flex-1 overflow-y-auto rounded-lg border text-sm">
          {updates.map((r) => (
            <li key={r.key} className="flex justify-between gap-2 border-b px-3 py-2 last:border-0">
              <span>{`${r.who!.first_name} ${r.who!.last_name ?? ""}`}</span>
              <code className="text-xs">{r.id}</code>
            </li>
          ))}
        </ul>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={busy || !updates.length} onClick={apply}>{updates.length ? `Save ${updates.length}` : "Nothing to save"}</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function ChangePanel({ kind, who, cohort, onClose, onDone }: { kind: "move" | "delete"; who: Account[]; cohort: number; onClose: () => void; onDone: () => void }) {
  const cohorts = useQuery(["admin-cohorts"], () => adminApi.cohorts(), { staleTime: 5 * 60_000, retry: false });
  const others = (cohorts.data ?? []).map((c) => c.cohort).filter((c) => c !== cohort).sort((a, b) => b - a);
  const [to, setTo] = useState<number | null>(null);
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const target = to ?? others[0];
  const names = who.map((p) => p.first_name).join(", ");
  const run = async () => {
    setBusy(true);
    let ok = 0;
    for (const p of who) {
      try {
        if (kind === "move") await adminApi.updateLearner(p._id, { cohort_number: target });
        else await deleteUserById(p._id);
        ok++;
      } catch {
        toast.error(`Couldn't ${kind} ${p.first_name}`);
      }
    }
    setBusy(false);
    toast.success(kind === "move" ? `Moved ${ok} to JSD${target}` : `Deleted ${ok} account${ok === 1 ? "" : "s"}`);
    onDone();
  };
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex w-full flex-col gap-3 sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{kind === "move" ? `Move ${who.length} learner${who.length > 1 ? "s" : ""}` : `Delete ${who.length} account${who.length > 1 ? "s" : ""}?`}</SheetTitle>
          <SheetDescription>{names}</SheetDescription>
        </SheetHeader>
        {kind === "move" ? (
          <>
            <label className="grid gap-1 text-xs text-muted-foreground">
              To cohort
              <select aria-label="To cohort" value={target ?? ""} onChange={(e) => setTo(Number(e.target.value))} className="rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground">
                {others.map((c) => <option key={c} value={c}>{`JSD${c}`}</option>)}
              </select>
            </label>
            <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">Past attendance stays counted in JSD{cohort}. Check their learner # and group afterwards. They see the new cohort next time they sign in.</p>
          </>
        ) : (
          <>
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">This removes their sign-in and reflections. It can't be undone. If they left the course, set their status to Dropout instead.</p>
            <label className="grid gap-1 text-xs text-muted-foreground">
              Type delete to confirm
              <Input aria-label="Type delete to confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </label>
          </>
        )}
        <div className="mt-auto flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant={kind === "delete" ? "destructive" : "default"} disabled={busy || (kind === "move" ? !target : confirm !== "delete")} onClick={run}>
            {kind === "move" ? `Move to JSD${target ?? ""}` : "Delete"}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
