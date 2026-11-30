import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AwardBadgeSheet } from "./award-badge-button";
import { api } from "@/infrastructure/api";

vi.mock("@/infrastructure/api", () => ({ api: { post: vi.fn() } }));

const open = (onAwarded = vi.fn()) => {
  render(<AwardBadgeSheet userIds={["u1", "u2"]} open onOpenChange={() => {}} onAwarded={onAwarded} />);
  return onAwarded;
};

describe("AwardBadgeSheet", () => {
  beforeEach(() => vi.mocked(api.post).mockReset().mockResolvedValue({ data: { successCount: 2, failCount: 0 } }));

  it("awards a picked badge to everyone selected in one call", async () => {
    const onAwarded = open();
    fireEvent.click(screen.getByRole("button", { name: /Problem Solver/ }));
    fireEvent.change(screen.getByLabelText("Why"), { target: { value: "  Fixed the build  " } });
    fireEvent.click(screen.getByRole("button", { name: "Award to 2" }));
    await waitFor(() => expect(onAwarded).toHaveBeenCalled());
    expect(api.post).toHaveBeenCalledWith("/admin/badges/bulk", expect.objectContaining({ userIds: ["u1", "u2"], name: "Problem Solver", emoji: "🐛", note: "Fixed the build" }));
  });

  it("makes a new badge from name, emoji and color", async () => {
    open();
    fireEvent.click(screen.getByRole("tab", { name: "Make a new one" }));
    expect(screen.getByRole("button", { name: "Award to 2" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Demo day hero" } });
    fireEvent.click(screen.getByRole("button", { name: "🏆" }));
    fireEvent.click(screen.getByRole("button", { name: "Color #22c55e" }));
    fireEvent.click(screen.getByRole("button", { name: "Award to 2" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/badges/bulk", expect.objectContaining({ name: "Demo day hero", type: "Demo day hero", emoji: "🏆", color: "#22c55e", imageUrl: "" })),
    );
  });

  it("warns when a picture link doesn't load", async () => {
    const real = window.Image;
    window.Image = class { onload?: () => void; onerror?: () => void; set src(_: string) { setTimeout(() => this.onerror?.()); } } as unknown as typeof Image;
    open();
    fireEvent.click(screen.getByRole("tab", { name: "Make a new one" }));
    fireEvent.change(screen.getByLabelText("Picture link"), { target: { value: "https://drive.google.com/file/x/view" } });
    expect(await screen.findByText(/Can't load this link/)).toBeInTheDocument();
    window.Image = real;
  });
});
