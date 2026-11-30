import { useState, useMemo } from "react";
import { Link2, Edit3, Check, X, AlertCircle, ArrowUpDown, UserMinus, UserX, UserCheck, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { attendanceService } from "@/application/services/attendanceService";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface User {
  _id: string;
  first_name: string;
  last_name: string;
  email?: string;
  jsd_number?: string;
  salesforce_id?: string;
  attendance_status?: string;
}

interface SalesforceIDManagerProps {
  users: User[];
  onUpdate: (userId: string, newSalesforceId: string) => void;
  onAttendanceStatusUpdate?: (userId: string, status: string) => void;
}

interface RowState {
  editing: boolean;
  value: string;
  saving: boolean;
}

export function SalesforceIDManager({ users, onUpdate, onAttendanceStatusUpdate }: SalesforceIDManagerProps) {
  const [rowStates, setRowStates] = useState<Record<string, RowState>>({});
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [statusSaving, setStatusSaving] = useState<Record<string, boolean>>({});

  // Parse the trailing number from jsd_number (e.g. "GEN12_1" → 1, "GEN12_10" → 10)
  const jsdNum = (jsd?: string) => {
    if (!jsd) return 9999;
    const match = jsd.match(/GEN\d+_(\d+)/i);
    return match ? parseInt(match[1], 10) : 9999;
  };

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      const diff = jsdNum(a.jsd_number) - jsdNum(b.jsd_number);
      return sortDir === "asc" ? diff : -diff;
    });
  }, [users, sortDir]);

  const getState = (userId: string, current: string | undefined): RowState =>
    rowStates[userId] ?? { editing: false, value: current ?? "", saving: false };

  const startEdit = (userId: string, currentId: string | undefined) => {
    setRowStates((prev) => ({
      ...prev,
      [userId]: { editing: true, value: currentId ?? "", saving: false },
    }));
  };

  const cancelEdit = (userId: string) => {
    setRowStates((prev) => {
      const next = { ...prev };
      delete next[userId];
      return next;
    });
  };

  const saveEdit = async (userId: string) => {
    const state = rowStates[userId];
    if (!state) return;

    setRowStates((prev) => ({ ...prev, [userId]: { ...state, saving: true } }));

    try {
      await attendanceService.updateSalesforceID(userId, state.value.trim());
      onUpdate(userId, state.value.trim());
      toast.success("Salesforce ID updated!");
      cancelEdit(userId);
    } catch {
      toast.error("Failed to update Salesforce ID.");
      setRowStates((prev) => ({ ...prev, [userId]: { ...state, saving: false } }));
    }
  };

  const handleAttendanceStatusChange = async (userId: string, status: string) => {
    setStatusSaving((prev) => ({ ...prev, [userId]: true }));
    try {
      await attendanceService.updateAttendanceStatus(userId, status);
      if (onAttendanceStatusUpdate) {
        onAttendanceStatusUpdate(userId, status);
      }
      toast.success("Attendance status updated!");
    } catch {
      toast.error("Failed to update attendance status.");
    } finally {
      setStatusSaving((prev) => ({ ...prev, [userId]: false }));
    }
  };

  const noSalesforceId = users.filter((u) => !u.salesforce_id);

  const [paste, setPaste] = useState("");
  const [applying, setApplying] = useState(false);
  const byKey = new Map(users.flatMap((u) => [[u.email?.toLowerCase(), u], [u.jsd_number?.toLowerCase(), u]] as const).filter(([k]) => k));
  const pairs = paste
    .split(/\r?\n/)
    .map((l) => l.split(/[\t,;]+/).map((c) => c.trim().replace(/^"|"$/g, "")))
    .filter((c) => c.length >= 2 && c[0] && c[1])
    .map(([key, id]) => ({ key, id, user: byKey.get(key.toLowerCase()) }));
  const matched = pairs.filter((p) => p.user && p.user.salesforce_id !== p.id);
  const unmatched = pairs.filter((p) => !p.user);

  const applyPaste = async () => {
    setApplying(true);
    let ok = 0;
    for (const p of matched) {
      try {
        await attendanceService.updateSalesforceID(p.user!._id, p.id);
        onUpdate(p.user!._id, p.id);
        ok++;
      } catch {
        toast.error(`Failed: ${p.key}`);
      }
    }
    toast.success(`Updated ${ok} Salesforce ID${ok === 1 ? "" : "s"}`);
    setPaste("");
    setApplying(false);
  };

  const field = "w-full rounded-xl bg-l-sub px-3 py-2 text-body text-l-ink shadow-[0_0_0_1px_var(--l-hair)] outline-none placeholder:text-l-ink3 focus:shadow-[0_0_0_1.5px_var(--l-ink)]";
  const th = "px-4 py-2.5 text-left text-small font-medium text-l-ink3";
  const statusTone = (s?: string) =>
    s === "dropout" ? "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400" : s === "dismissed" ? "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400" : "bg-l-sub text-l-ink";

  return (
    <div className="overflow-hidden rounded-2xl bg-l-card shadow-[0_0_0_1px_var(--l-hair)]">
      <div className="flex items-center justify-between gap-3 border-b border-l-hair px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <Link2 className="h-4 w-4 text-l-ink3" />
          <div>
            <h3 className="text-body font-semibold text-l-ink">Salesforce IDs</h3>
            <p className="text-small text-l-ink3">Link learners to their Salesforce Learner IDs</p>
          </div>
        </div>
        {noSalesforceId.length > 0 && (
          <span className="flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-0.5 text-small font-medium text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
            <AlertCircle className="h-3 w-3" />
            {noSalesforceId.length} missing
          </span>
        )}
      </div>

      <div className="border-b border-l-hair px-4 py-3.5">
        <label htmlFor="sf-paste" className="text-small text-l-ink2">
          Paste from Salesforce: one learner per line, <code>email</code> or <code>JSD #</code>, then the Salesforce ID (comma or tab)
        </label>
        <textarea
          id="sf-paste"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          placeholder={"somchai@example.com, a0X5g00000AbCdE\nGEN13_2\ta0X5g00000FgHiJ"}
          className={`${field} mt-2 h-24 resize-none font-mono`}
        />
        {pairs.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-small">
            <span className="text-green-700 dark:text-green-400">{matched.length} to update</span>
            {unmatched.length > 0 && <span className="text-amber-700 dark:text-amber-400">{`${unmatched.length} not found: ${unmatched.map((p) => p.key).slice(0, 5).join(", ")}${unmatched.length > 5 ? "…" : ""}`}</span>}
            <button type="button" disabled={applying || matched.length === 0} onClick={applyPaste} className="ml-auto rounded-full bg-l-ink px-4 py-1.5 text-small font-semibold text-l-card disabled:opacity-40">
              {applying ? "Saving…" : `Apply ${matched.length}`}
            </button>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-l-hair">
              <th className={th}>
                <button
                  type="button"
                  onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
                  className="flex items-center gap-1.5 hover:text-l-ink"
                  title={`Sort ${sortDir === "asc" ? "descending" : "ascending"}`}
                >
                  JSD #
                  <ArrowUpDown className="h-3 w-3" />
                </button>
              </th>
              <th className={th}>Name</th>
              <th className={th}>Salesforce ID</th>
              <th className={th}>Status</th>
              <th className={th}>Action</th>
            </tr>
          </thead>
          <tbody>
            {sortedUsers.map((user) => {
              const state = getState(user._id, user.salesforce_id);
              const hasId = !!user.salesforce_id;

              return (
                <tr key={user._id} className={`border-b border-l-hair last:border-0 ${state.editing ? "bg-l-sub" : ""}`}>
                  <td className="px-4 py-2.5 font-mono text-small text-l-ink2">{user.jsd_number || "-"}</td>
                  <td className="px-4 py-2.5 text-body text-l-ink">
                    {user.first_name} {user.last_name}
                  </td>
                  <td className="px-4 py-2.5">
                    {state.editing ? (
                      <input
                        id={`sf-id-input-${user._id}`}
                        type="text"
                        aria-label={`Salesforce ID for ${user.first_name}`}
                        value={state.value}
                        onChange={(e) =>
                          setRowStates((prev) => ({
                            ...prev,
                            [user._id]: { ...state, value: e.target.value },
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit(user._id);
                          if (e.key === "Escape") cancelEdit(user._id);
                        }}
                        placeholder="a1gUZ00000..."
                        className={`${field} bg-l-card py-1.5 font-mono`}
                        autoFocus
                      />
                    ) : (
                      <span className={`font-mono text-small ${hasId ? "text-l-ink" : "text-l-ink3"}`}>{user.salesforce_id || "Not set"}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <Select
                      value={user.attendance_status || "active"}
                      onValueChange={(value) => handleAttendanceStatusChange(user._id, value)}
                      disabled={statusSaving[user._id]}
                    >
                      <SelectTrigger className={`h-8 w-[140px] border-0 text-small shadow-[0_0_0_1px_var(--l-hair)] ${statusTone(user.attendance_status)}`}>
                        <SelectValue placeholder="Active" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="active">
                          <div className="flex items-center gap-2">
                            <UserCheck className="h-3 w-3 text-green-600" />
                            Active
                          </div>
                        </SelectItem>
                        <SelectItem value="dropout">
                          <div className="flex items-center gap-2">
                            <UserMinus className="h-3 w-3 text-red-600" />
                            Dropout
                          </div>
                        </SelectItem>
                        <SelectItem value="dismissed">
                          <div className="flex items-center gap-2">
                            <UserX className="h-3 w-3 text-amber-600" />
                            Dismissed
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-4 py-2.5">
                    {state.editing ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          id={`sf-save-${user._id}`}
                          onClick={() => saveEdit(user._id)}
                          disabled={state.saving}
                          className="grid h-7 w-7 place-items-center rounded-[9px] bg-l-ink text-l-card disabled:opacity-40"
                          title="Save"
                          aria-label="Save"
                        >
                          {state.saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => cancelEdit(user._id)}
                          className="grid h-7 w-7 place-items-center rounded-[9px] text-l-ink2 shadow-[0_0_0_1px_var(--l-hair)] hover:text-l-ink"
                          title="Cancel"
                          aria-label="Cancel"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        id={`sf-edit-${user._id}`}
                        onClick={() => startEdit(user._id, user.salesforce_id)}
                        className="flex items-center gap-1.5 rounded-full px-3 py-1 text-small font-semibold text-l-ink2 shadow-[0_0_0_1px_var(--l-hair)] hover:text-l-ink"
                      >
                        <Edit3 className="h-3 w-3" />
                        {hasId ? "Edit" : "Set ID"}
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {users.length === 0 && <p className="py-10 text-center text-small text-l-ink3">No learners found for this cohort.</p>}
    </div>
  );
}
