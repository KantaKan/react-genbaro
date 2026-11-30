import { useState } from "react";
import { Download, Calendar, Cloud, FileSpreadsheet, Table, Filter, Split, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { attendanceService } from "@/application/services/attendanceService";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const PRESET_RANGES = [
  { label: "Last 7 days", days: 7 },
  { label: "Last 14 days", days: 14 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 60 days", days: 60 },
];

function toDateString(date: Date): string {
  return date.toISOString().split("T")[0];
}

function getDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return toDateString(d);
}

const label = "flex items-center gap-1 text-xs font-medium text-muted-foreground";
const dateInput = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

function SalesforceExportForm({ cohort, onDone }: { cohort: number; onDone: () => void }) {
  const today = toDateString(new Date());
  const [startDate, setStartDate] = useState(getDaysAgo(7));
  const [endDate, setEndDate] = useState(today);
  const [format, setFormat] = useState("csv");
  const [structure, setStructure] = useState("daily");
  const [splitAMPM, setSplitAMPM] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [isExporting, setIsExporting] = useState(false);

  const applyPreset = (days: number) => {
    setStartDate(getDaysAgo(days));
    setEndDate(today);
  };

  const handleExport = async () => {
    if (!startDate || !endDate) {
      toast.error("Please select a start and end date.");
      return;
    }
    if (startDate > endDate) {
      toast.error("Start date must be before end date.");
      return;
    }

    setIsExporting(true);
    try {
      const blob = await attendanceService.exportAttendance(
        cohort, startDate, endDate, format, structure, splitAMPM, statusFilter
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `attendance_cohort${cohort}_${structure}_${startDate}_${endDate}.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("Export downloaded successfully!");
      onDone();
    } catch {
      toast.error("Failed to export. Please try again.");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <span className={label}>Quick select</span>
        <div className="grid grid-cols-2 gap-2">
          {PRESET_RANGES.map((preset) => (
            <Button key={preset.days} type="button" variant="outline" size="sm" className="justify-start gap-2" onClick={() => applyPreset(preset.days)}>
              <Calendar className="h-3 w-3 opacity-50" />
              {preset.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="grid gap-1">
          <span className={label}>Start date</span>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} max={endDate} className={dateInput} />
        </label>
        <label className="grid gap-1">
          <span className={label}>End date</span>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} min={startDate} max={today} className={dateInput} />
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1">
          <span className={label}>
            <FileSpreadsheet className="h-3 w-3" /> Format
          </span>
          <Select value={format} onValueChange={setFormat}>
            <SelectTrigger className="w-full" aria-label="Format">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="csv">CSV</SelectItem>
              <SelectItem value="xlsx">Excel (.xlsx)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <span className={label}>
            <Table className="h-3 w-3" /> Structure
          </span>
          <Select value={structure} onValueChange={setStructure}>
            <SelectTrigger className="w-full" aria-label="Structure">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily (per student per day)</SelectItem>
              <SelectItem value="summary">Summary (per student)</SelectItem>
              <SelectItem value="weekly">Weekly (per student per week)</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <span className={label}>
            <Split className="h-3 w-3" /> AM/PM columns
          </span>
          <Select value={splitAMPM ? "true" : "false"} onValueChange={(v) => setSplitAMPM(v === "true")}>
            <SelectTrigger className="w-full" aria-label="AM/PM columns">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="false">Combined daily status</SelectItem>
              <SelectItem value="true">Split AM/PM columns</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <span className={label}>
            <Filter className="h-3 w-3" /> Student filter
          </span>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full" aria-label="Student filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Students</SelectItem>
              <SelectItem value="active">Active Only</SelectItem>
              <SelectItem value="dropout">Dropout Only</SelectItem>
              <SelectItem value="dismissed">Dismissed Only</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-1 rounded-lg bg-muted px-4 py-3 text-xs leading-relaxed text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Structure:</span>{" "}
          {structure === "daily" ? "One row per student per day" : structure === "summary" ? "One row per student with totals" : "One row per student per week"}
        </p>
        <p>
          <span className="font-medium text-foreground">Format:</span> {format.toUpperCase()}
          {splitAMPM && " with split AM/PM columns"}
        </p>
      </div>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button id="salesforce-export-btn" type="button" onClick={handleExport} disabled={isExporting} className="gap-2">
          {isExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {isExporting ? "Generating..." : `Download ${format.toUpperCase()}`}
        </Button>
      </DialogFooter>
    </div>
  );
}

export function SalesforceExportButton({ cohort }: { cohort: number }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button id="salesforce-export-open-btn" variant="outline" className="gap-2">
          <Cloud className="h-4 w-4" /> Export Attendance
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Export Attendance</DialogTitle>
          <DialogDescription>{`Cohort ${cohort}`}</DialogDescription>
        </DialogHeader>
        {open && <SalesforceExportForm cohort={cohort} onDone={() => setOpen(false)} />}
      </DialogContent>
    </Dialog>
  );
}
