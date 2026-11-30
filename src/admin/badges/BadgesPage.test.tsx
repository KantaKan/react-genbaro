import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "react-query";
import { BadgesPage } from "./BadgesPage";
import { api } from "@/infrastructure/api";

vi.mock("@/infrastructure/api", () => ({ api: { get: vi.fn(), put: vi.fn(), post: vi.fn() } }));
vi.mock("../shell/AdminShell", () => ({ useAdminHeader: () => {} }));
vi.mock("../shell/useCohort", () => ({ useCohort: () => [13, () => {}] }));

const rows = [
  { name: "Hackathon", emoji: "🚀", imageUrl: "https://ok.test/h.png", color: "#6366f1", holders: 12, last_awarded: "2026-11-30T00:00:00Z" },
  { name: "Pitch Night", emoji: "🎤", imageUrl: "https://broken.test/p.png", color: "#f97316", holders: 9, last_awarded: "2026-11-03T00:00:00Z" },
  { name: "Kindness", emoji: "", imageUrl: "", color: "#ec4899", holders: 3, last_awarded: "2026-10-20T00:00:00Z" },
];

const go = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BadgesPage />
    </QueryClientProvider>,
  );

describe("BadgesPage", () => {
  beforeEach(() => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: rows } });
    vi.mocked(api.put).mockResolvedValue({ data: { data: { updated: 9 } } });
    window.Image = class {
      onload?: () => void;
      onerror?: () => void;
      set src(u: string) {
        setTimeout(() => (u.includes("broken") ? this.onerror?.() : this.onload?.()));
      }
    } as unknown as typeof Image;
  });

  it("lists badges with holders and flags pictures that don't load", async () => {
    go();
    expect(await screen.findByText("Hackathon")).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith("/admin/badges?cohort=13");
    expect(screen.getByText("12")).toBeInTheDocument();
    expect(await screen.findByText("Doesn't load")).toBeInTheDocument();
    expect(screen.getByText("Emoji only")).toBeInTheDocument();
    expect(await screen.findByText("1 badge has a picture that doesn't load")).toBeInTheDocument();
  });

  it("fixes a picture for every holder", async () => {
    go();
    fireEvent.click(await screen.findByRole("button", { name: "Fix picture for Pitch Night" }));
    fireEvent.change(screen.getByLabelText("New picture link for Pitch Night"), { target: { value: "https://ok.test/p2.png" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith("/admin/badges/picture", { cohort: 13, name: "Pitch Night", imageUrl: "https://ok.test/p2.png" }));
  });
});
