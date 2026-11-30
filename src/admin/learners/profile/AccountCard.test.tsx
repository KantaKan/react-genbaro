import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { AccountCard } from "./AccountCard";
import { adminApi } from "../../api";

vi.mock("../../api", () => ({
  adminApi: {
    cohorts: vi.fn().mockResolvedValue([{ cohort: 13, learners: 30, start_date: "" }, { cohort: 14, learners: 28, start_date: "" }]),
    updateLearner: vi.fn().mockResolvedValue(undefined),
  },
}));

const learner = { id: "u1", first_name: "Fern", last_name: "S", zoom_name: "", jsd_number: "GEN13_4", genmate_group: "2", email: "f@x.com", created_at: "", cohort_number: 13 };

describe("AccountCard", () => {
  it("saves only changed fields and moves cohort", async () => {
    const onSaved = vi.fn();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AccountCard learner={learner} onSaved={onSaved} />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Salesforce ID"), { target: { value: " a0X5g00000AbCdE " } });
    await screen.findByRole("option", { name: "JSD14" });
    fireEvent.change(screen.getByLabelText("Cohort"), { target: { value: "14" } });
    fireEvent.click(screen.getByRole("button", { name: "Move to JSD14" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(adminApi.updateLearner).toHaveBeenCalledWith("u1", { salesforce_id: "a0X5g00000AbCdE", cohort_number: 14 });
  });
});
