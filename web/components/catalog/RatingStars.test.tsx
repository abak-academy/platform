import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { RatingStars, StarPicker } from "./RatingStars";

describe("RatingStars", () => {
  it("labels the value with a decimal comma and fills partially", () => {
    render(<RatingStars value={4.6} />);
    expect(screen.getByRole("img", { name: "Rating 4,6 dari 5" })).toBeInTheDocument();
    const widths = screen.getAllByTestId("star-fill").map((e) => (e as HTMLElement).style.width);
    expect(widths).toEqual(["100%", "100%", "100%", "100%", "60%"]);
  });

  it("clamps out-of-range values", () => {
    render(<RatingStars value={0} />);
    expect(screen.getAllByTestId("star-fill").every((e) => (e as HTMLElement).style.width === "0%")).toBe(true);
  });
});

describe("StarPicker", () => {
  it("selects on click and moves with arrow keys", async () => {
    const onChange = vi.fn();
    render(<StarPicker value={3} onChange={onChange} label="Rating Anda" />);
    expect(screen.getByRole("radio", { name: "3 bintang" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "5 bintang" }));
    expect(onChange).toHaveBeenLastCalledWith(5);
    fireEvent.keyDown(screen.getByRole("radio", { name: "3 bintang" }), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith(4);
  });
});
