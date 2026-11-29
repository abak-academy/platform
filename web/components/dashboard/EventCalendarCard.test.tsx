import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { EventCalendarCard } from "./EventCalendarCard";
import { edition, event } from "@/components/events/fixtures";

const ms = (label: string, starts_on: string, state: string) => ({ label, starts_on, ends_on: null, state });

describe("EventCalendarCard", () => {
  it("renders one row per event with date tile, stage label, phase chip and a link to /event", () => {
    render(
      <EventCalendarCard
        events={[
          event({ slug: "esolio", name: "ESOLIO", short_name: "ESO", schedule: [ms("Babak Final", "2026-12-05", "upcoming")] }),
          event({ slug: "ikmc", name: "IKMC", schedule: [ms("Pendaftaran", "2026-11-01", "ongoing")], open_editions: [edition({ phase: "live" })] }),
        ]}
      />,
    );
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("IKMC")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Sedang berlangsung")).toBeInTheDocument();
    expect(within(rows[0]).getByTestId("event-date")).toHaveTextContent(/1\s*nov/i);
    expect(within(rows[1]).getByText("ESO")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Babak Final")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Segera")).toBeInTheDocument();
    expect(within(rows[1]).getByRole("link")).toHaveAttribute("href", "/event#esolio");
    expect(screen.getByRole("link", { name: "Lihat semua" })).toHaveAttribute("href", "/event");
  });

  it("shows no per-exam start or result buttons", () => {
    render(<EventCalendarCard events={[event({ schedule: [ms("Daftar", "2026-12-05", "upcoming")] })]} />);
    expect(screen.queryByText("Mulai")).not.toBeInTheDocument();
    expect(screen.queryByText("Lihat hasil")).not.toBeInTheDocument();
  });

  it("caps at four rows", () => {
    render(<EventCalendarCard events={Array.from({ length: 6 }, (_, i) => event({ slug: "e" + i, name: "Ev" + i }))} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("shows the empty state linking to /event", () => {
    render(<EventCalendarCard events={[]} />);
    expect(screen.getByText("Belum ada event terjadwal.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lihat event" })).toHaveAttribute("href", "/event");
  });

  it("shows skeletons while loading and an error message on failure", () => {
    const { rerender } = render(<EventCalendarCard events={[]} isLoading />);
    expect(screen.getByTestId("events-loading")).toBeInTheDocument();
    rerender(<EventCalendarCard events={[]} isError />);
    expect(screen.queryByTestId("events-loading")).not.toBeInTheDocument();
    expect(screen.queryByText("Belum ada event terjadwal.")).not.toBeInTheDocument();
    expect(screen.getByText("Gagal memuat dashboard.")).toBeInTheDocument();
  });

  it("labels an ongoing event without open editions as Berlangsung", () => {
    render(<EventCalendarCard events={[event({ schedule: [ms("Babak 1", "2026-11-20", "ongoing")] })]} />);
    expect(screen.getByText("Berlangsung")).toBeInTheDocument();
  });
});
