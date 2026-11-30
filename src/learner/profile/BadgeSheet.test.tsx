import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BadgeSheet } from "./BadgeSheet";
import { userService } from "@/application/services/userService";
import type { Badge } from "@/domain/types";

vi.mock("@/application/services/userService", () => ({ userService: { updateUserPersonalDetails: vi.fn().mockResolvedValue(undefined) } }));

const b = (id: string, name: string): Badge => ({ _id: id, type: name, name, emoji: "⭐", awardedAt: "2026-11-07T00:00:00Z" });
const hack = b("b1", "Hackathon");

describe("BadgeSheet", () => {
  beforeEach(() => vi.mocked(userService.updateUserPersonalDetails).mockClear());

  it("shows when it was earned and how many classmates have it", () => {
    render(<BadgeSheet badge={hack} meId="me" pinned={[]} holders={3} onClose={() => {}} onSaved={() => {}} />);
    expect(screen.getByText("Hackathon")).toBeInTheDocument();
    expect(screen.getByText("Earned 7 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("3 classmates have this too")).toBeInTheDocument();
  });

  it("shows who gave it and why", () => {
    render(<BadgeSheet badge={{ ...hack, givenBy: "Fia", note: "Clearest demo" }} meId="me" pinned={[]} holders={0} onClose={() => {}} onSaved={() => {}} />);
    expect(screen.getByText("From Fia · 7 Nov 2026")).toBeInTheDocument();
    expect(screen.getByText("“Clearest demo”")).toBeInTheDocument();
  });

  it("pins it by sending only the pin list", async () => {
    const onSaved = vi.fn();
    render(<BadgeSheet badge={hack} meId="me" pinned={["b9"]} holders={0} onClose={() => {}} onSaved={onSaved} />);
    fireEvent.click(screen.getByRole("button", { name: "Pin to my card" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(userService.updateUserPersonalDetails).toHaveBeenCalledWith("me", { pinned_badge_ids: ["b9", "b1"] });
  });

  it("unpins a pinned badge", async () => {
    render(<BadgeSheet badge={hack} meId="me" pinned={["b1", "b9"]} holders={0} onClose={() => {}} onSaved={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Unpin" }));
    await waitFor(() => expect(userService.updateUserPersonalDetails).toHaveBeenCalledWith("me", { pinned_badge_ids: ["b9"] }));
  });

  it("allows at most 3 pins", () => {
    render(<BadgeSheet badge={hack} meId="me" pinned={["a", "b", "c"]} holders={0} onClose={() => {}} onSaved={() => {}} />);
    expect(screen.getByRole("button", { name: "Pin to my card" })).toBeDisabled();
    expect(screen.getByText("Unpin one first (3 max)")).toBeInTheDocument();
  });
});
