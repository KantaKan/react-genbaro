import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { StreakBadgesCard } from "./StreakBadgesCard";
import type { Badge } from "@/domain/types";

vi.mock("framer-motion", async (o) => ({ ...(await o<object>()) }));

const badge = (name: string, awardedAt: string, o: Partial<Badge> = {}): Badge => ({ type: "custom", name, emoji: "⭐", awardedAt, ...o });
const renderCard = (badges: Badge[]) =>
  render(
    <MemoryRouter>
      <StreakBadgesCard badges={badges} perfectWeek={false} weekOnTime={3} />
    </MemoryRouter>
  );

describe("StreakBadgesCard", () => {
  it("is just badges: the streak lives in the plant card", () => {
    render(
      <MemoryRouter>
        <StreakBadgesCard badges={[]} perfectWeek={false} weekOnTime={0} />
      </MemoryRouter>
    );
    expect(screen.queryByText(/day streak/)).not.toBeInTheDocument();
    expect(screen.getByText("Badges you earn show up here.")).toBeInTheDocument();
  });

  it("shows the real badges, newest first, with their emoji or picture", () => {
    renderCard([
      badge("First week", "2026-07-03T00:00:00Z", { emoji: "🌱" }),
      badge("Bug hunter", "2026-08-20T00:00:00Z", { emoji: "🐛" }),
      badge("Demo star", "2026-09-01T00:00:00Z", { emoji: "", imageUrl: "https://example.com/star.png", style: "image" }),
    ]);
    const names = screen.getAllByRole("img").map((b) => b.getAttribute("aria-label"));
    expect(names.slice(0, 3)).toEqual(["Demo star", "Bug hunter", "First week"]);
    expect(screen.getByText("🐛")).toBeInTheDocument();
    expect(document.querySelector('img[src="https://example.com/star.png"]')).not.toBeNull();
  });

  it("links to every badge when there are more than fit", () => {
    renderCard(Array.from({ length: 9 }, (_, i) => badge(`Badge ${i}`, `2026-08-${String(10 + i).padStart(2, "0")}T00:00:00Z`)));
    expect(screen.getByRole("link", { name: "See all 9 badges" })).toHaveAttribute("href", "/learner/my-profile");
    expect(screen.getAllByRole("img")).toHaveLength(8);
  });

  it("invites you to earn one when there are none yet", () => {
    renderCard([]);
    expect(screen.getByText("Badges you earn show up here.")).toBeInTheDocument();
  });

  it("celebrates a badge from the last 3 days until dismissed", () => {
    localStorage.clear();
    const fresh = badge("Hackathon", new Date(Date.now() - 3600_000).toISOString(), { _id: "b1", givenBy: "Fia", note: "Clearest demo" });
    const { unmount } = renderCard([fresh, badge("Old one", "2026-01-01T00:00:00Z", { _id: "b0" })]);
    expect(screen.getByText("New badge from Fia")).toBeInTheDocument();
    expect(screen.getByText("“Clearest demo”")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText("New badge from Fia")).toBeNull();
    unmount();
    renderCard([fresh]);
    expect(screen.queryByText("New badge from Fia")).toBeNull();
  });

  it("does not celebrate old badges", () => {
    localStorage.clear();
    renderCard([badge("Old one", "2026-01-01T00:00:00Z", { _id: "b0", givenBy: "Fia" })]);
    expect(screen.queryByText(/New badge/)).toBeNull();
  });
});
