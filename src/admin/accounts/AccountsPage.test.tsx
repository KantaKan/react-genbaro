import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter } from "react-router-dom";
import { AccountsPage, parsePaste, type Account } from "./AccountsPage";
import { api } from "@/infrastructure/api";
import { attendanceService } from "@/application/services/attendanceService";
import { deleteUserById } from "@/lib/api";

vi.mock("@/infrastructure/api", () => ({ api: { get: vi.fn(), post: vi.fn() } }));
vi.mock("@/application/services/attendanceService", () => ({ attendanceService: { updateSalesforceID: vi.fn().mockResolvedValue(undefined), updateAttendanceStatus: vi.fn().mockResolvedValue(undefined) } }));
vi.mock("@/lib/api", () => ({ deleteUserById: vi.fn().mockResolvedValue(undefined) }));
vi.mock("../shell/AdminShell", () => ({ useAdminHeader: () => {} }));
vi.mock("../shell/useCohort", () => ({ useCohort: () => [13, () => {}] }));
vi.mock("../api", () => ({ adminApi: { cohorts: vi.fn().mockResolvedValue([{ cohort: 13 }, { cohort: 14 }]), updateLearner: vi.fn().mockResolvedValue(undefined) } }));

const P = (o: Partial<Account>): Account => ({ _id: "x", first_name: "X", email: "x@m.com", cohort_number: 13, ...o });
const people = [
  P({ _id: "1", first_name: "Fern", email: "fern@m.com", jsd_number: "GEN13_1", salesforce_id: "a0X1" }),
  P({ _id: "2", first_name: "Bank", email: "bank@m.com", jsd_number: "GEN13_2" }),
  P({ _id: "3", first_name: "Ton", email: "ton@m.com", jsd_number: "GEN13_3" }),
  P({ _id: "4", first_name: "Mew", email: "mew@m.com", jsd_number: "GEN13_4", attendance_status: "dropout" }),
];

const go = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AccountsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("parsePaste", () => {
  it("matches by email or JSD #, flags misses and unchanged rows", () => {
    const r = parsePaste('Fern@m.com, a0X1\nbank@m.com\ta0X2\n"GEN13_3";a0X3\nnobody@m.com, a0X9\njunk', people);
    expect(r.map((x) => [x.key, x.kind])).toEqual([["Fern@m.com", "same"], ["bank@m.com", "update"], ["GEN13_3", "update"], ["nobody@m.com", "miss"]]);
  });
});

describe("AccountsPage", () => {
  beforeEach(() => vi.mocked(api.get).mockResolvedValue({ data: { data: { users: people } } }));

  it("shows active learners and how many still need a Salesforce ID", async () => {
    go();
    expect(await screen.findByText("2 active learners still need a Salesforce ID")).toBeInTheDocument();
    expect(screen.queryByText("Mew")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Dropped/ }));
    expect(screen.getByText("Mew")).toBeInTheDocument();
  });

  it("fills IDs one by one: Enter saves and jumps to the next missing", async () => {
    go();
    fireEvent.click(await screen.findByRole("button", { name: "Fill one by one" }));
    const first = screen.getByLabelText("Salesforce ID for Bank");
    fireEvent.change(first, { target: { value: " a0X2 " } });
    fireEvent.keyDown(first, { key: "Enter" });
    await waitFor(() => expect(attendanceService.updateSalesforceID).toHaveBeenCalledWith("2", "a0X2"));
    expect(await screen.findByLabelText("Salesforce ID for Ton")).toHaveFocus();
  });

  it("deletes only after typing delete", async () => {
    go();
    fireEvent.click(await screen.findByLabelText("Select Bank"));
    const bar = screen.getByRole("toolbar", { name: "Bulk actions" });
    fireEvent.click(within(bar).getByRole("button", { name: "Delete" }));
    const del = await screen.findByRole("button", { name: "Delete" , hidden: false });
    expect(del).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Type delete to confirm"), { target: { value: "delete" } });
    fireEvent.click(del);
    await waitFor(() => expect(deleteUserById).toHaveBeenCalledWith("2"));
  });
});
