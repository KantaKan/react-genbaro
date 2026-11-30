import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { BadgeSticker } from "./BadgeSticker";

const pic = () => document.querySelector("img");

describe("BadgeSticker", () => {
  it("shows the picture when there is one", () => {
    render(<BadgeSticker name="Hackathon" emoji="🚀" imageUrl="https://x.test/h.png" />);
    expect(screen.getByRole("img", { name: "Hackathon" })).toBeInTheDocument();
    expect(pic()).toHaveAttribute("src", "https://x.test/h.png");
    expect(screen.queryByText("🚀")).toBeNull();
  });

  it("falls back to the emoji when the picture fails", () => {
    render(<BadgeSticker name="Pitch" emoji="🎤" imageUrl="https://x.test/broken.png" />);
    fireEvent.error(pic()!);
    expect(pic()).toBeNull();
    expect(screen.getByText("🎤")).toBeInTheDocument();
  });

  it("falls back to the first letter when the picture fails and there is no emoji", () => {
    render(<BadgeSticker name="kindness" emoji="" imageUrl="https://x.test/broken.png" />);
    fireEvent.error(pic()!);
    expect(screen.getByText("K")).toBeInTheDocument();
  });

  it("treats an empty imageUrl as no picture", () => {
    render(<BadgeSticker name="Bug hunter" emoji="🐛" imageUrl="" />);
    expect(pic()).toBeNull();
    expect(screen.getByText("🐛")).toBeInTheDocument();
  });

  it("tries a new picture after the old one failed", () => {
    const { rerender } = render(<BadgeSticker name="Demo" emoji="⭐" imageUrl="https://x.test/old.png" />);
    fireEvent.error(pic()!);
    rerender(<BadgeSticker name="Demo" emoji="⭐" imageUrl="https://x.test/new.png" />);
    expect(pic()).toHaveAttribute("src", "https://x.test/new.png");
  });

  it("never renders a blank mark", () => {
    render(<BadgeSticker name="" />);
    expect(screen.getByText("?")).toBeInTheDocument();
  });

  it("shows the name and sub caption only when asked", () => {
    const { rerender } = render(<BadgeSticker name="Seedling" emoji="🌱" />);
    expect(screen.queryByText("Seedling")).toBeNull();
    rerender(<BadgeSticker name="Seedling" emoji="🌱" showName sub="7 Nov" />);
    expect(screen.getByText("Seedling")).toBeInTheDocument();
    expect(screen.getByText("7 Nov")).toBeInTheDocument();
  });

  it("uses the name as the hover title unless given one", () => {
    const { rerender } = render(<BadgeSticker name="Seedling" emoji="🌱" />);
    expect(screen.getByTitle("Seedling")).toBeInTheDocument();
    rerender(<BadgeSticker name="Seedling" emoji="🌱" title="Seedling · 7 Nov" />);
    expect(screen.getByTitle("Seedling · 7 Nov")).toBeInTheDocument();
  });
});
