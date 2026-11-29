import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./page";

vi.mock("@/components/landing/Landing", () => ({ Landing: () => <div data-testid="landing" /> }));
vi.mock("@/stores/auth", () => ({ useAuthStore: (sel: (s: { token: string }) => unknown) => sel({ token: "t" }) }));

describe("HomePage (/)", () => {
  it("shows the landing even when signed in", () => {
    render(<HomePage />);
    expect(screen.getByTestId("landing")).toBeInTheDocument();
  });
});
