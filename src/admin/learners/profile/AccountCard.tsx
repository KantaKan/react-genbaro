import { useState } from "react";
import { useQuery } from "react-query";
import { toast } from "sonner";
import { adminApi } from "../../api";
import type { Overview } from "../../wellbeing";

type Learner = Overview["learner"];

const input = "w-full rounded-xl bg-l-sub px-3 py-2 text-body text-l-ink shadow-[0_0_0_1px_var(--l-hair)] outline-none focus:shadow-[0_0_0_1.5px_var(--l-ink)]";

export function AccountCard({ learner, onSaved }: { learner: Learner; onSaved: () => void }) {
  const cohorts = useQuery(["admin-cohorts"], () => adminApi.cohorts(), { staleTime: 5 * 60_000, retry: false });
  const start = { salesforce_id: learner.salesforce_id ?? "", jsd_number: learner.jsd_number ?? "", genmate_group: learner.genmate_group ?? "", cohort_number: learner.cohort_number };
  const [f, setF] = useState(start);
  const [busy, setBusy] = useState(false);
  const changed = Object.fromEntries(
    Object.entries(f)
      .map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])
      .filter(([k, v]) => v !== start[k as keyof typeof start]),
  );
  const moving = f.cohort_number !== start.cohort_number;
  const options = [...new Set([start.cohort_number, ...(cohorts.data ?? []).map((c) => c.cohort)])].sort((a, b) => b - a);

  const save = async () => {
    setBusy(true);
    try {
      await adminApi.updateLearner(learner.id, changed);
      toast.success(moving ? `Moved to JSD${f.cohort_number}` : "Saved");
      onSaved();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save");
    } finally {
      setBusy(false);
    }
  };

  const field = (key: "salesforce_id" | "jsd_number" | "genmate_group", label: string, placeholder: string) => (
    <label className="grid gap-1 text-small text-l-ink3">
      {label}
      <input value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })} placeholder={placeholder} className={input} />
    </label>
  );

  return (
    <section className="rounded-2xl p-4 shadow-[0_0_0_1px_var(--l-hair)]">
      <h4 className="text-body font-semibold">Account</h4>
      <div className="mt-2 grid gap-2.5">
        {field("salesforce_id", "Salesforce ID", "Not set")}
        {field("jsd_number", "Learner #", "GEN13_1")}
        {field("genmate_group", "GenMate group", "–")}
        <label className="grid gap-1 text-small text-l-ink3">
          Cohort
          <select value={f.cohort_number} onChange={(e) => setF({ ...f, cohort_number: Number(e.target.value) })} className={input}>
            {options.map((c) => (
              <option key={c} value={c}>{`JSD${c}`}</option>
            ))}
          </select>
        </label>
        {moving && <p className="text-small text-amber-700 dark:text-amber-400">{`Past attendance stays under JSD${start.cohort_number}. Check their learner # and group for JSD${f.cohort_number}.`}</p>}
      </div>
      <button type="button" disabled={busy || Object.keys(changed).length === 0} onClick={save} className="mt-3 rounded-full bg-l-ink px-4 py-1.5 text-small font-semibold text-l-card disabled:opacity-40">
        {moving ? `Move to JSD${f.cohort_number}` : "Save"}
      </button>
    </section>
  );
}
