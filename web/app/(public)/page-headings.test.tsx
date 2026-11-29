import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import EventPage from "./event/page";
import ProgramPage from "./program/page";
import CatalogPage from "./catalog/page";
import * as api from "@/lib/api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(""),
}));

function h1Class(Page: () => React.ReactElement) {
  vi.spyOn(api, "apiFetch").mockResolvedValue({ data: [] } as never);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
  const cls = screen.getByRole("heading", { level: 1 }).className;
  cleanup();
  return cls;
}

afterEach(() => vi.restoreAllMocks());

describe("public page headings", () => {
  it("Event, Program and Shop share the same h1 treatment", () => {
    const classes = [EventPage, ProgramPage, CatalogPage].map(h1Class);
    expect(classes[0]).toContain("type-display-xl");
    expect(new Set(classes).size).toBe(1);
  });
});
