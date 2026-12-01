import { computeCardState } from "@/lib/exam-card-state";
import { isPhysicalType } from "@/lib/shipping";
import type { EventIllustration, EventTone, Order, OrderItem, Product, ProductType, PublicEvent, PublicMilestone, RegistrationListItem } from "@/lib/types";

const LIVE_KINDS = ["start", "checkin", "in_progress"];

export function kompetisiCount(regs: RegistrationListItem[], now: number): number {
  return regs.filter((r) => LIVE_KINDS.includes(computeCardState(r, now).kind)).length;
}

export function pendingCount(orders: Order[]): number {
  return orders.filter((o) => o.status === "payment_pending").length;
}

export function physicalItems(order: Order): OrderItem[] {
  return (order.items ?? []).filter((i) => isPhysicalType(i.product_type as ProductType));
}

const time = (s?: string) => (s ? new Date(s).getTime() : 0);

export function pickShipment(orders: Order[]): Order | null {
  const eligible = orders.filter(
    (o) => (o.status === "processing" || o.status === "shipped") && physicalItems(o).length > 0,
  );
  return eligible.reduce<Order | null>((best, o) => (!best || time(o.created_at) > time(best.created_at) ? o : best), null);
}

export type ShipmentStepKey = "paid" | "packed" | "shipped" | "delivered";

export function shipmentSteps(order: Order): { key: ShipmentStepKey; reached: boolean; date: string | null }[] {
  const level = order.status === "completed" ? 3 : order.status === "shipped" ? 2 : order.status === "processing" ? 1 : 0;
  const dates: (string | null)[] = [order.paid_at ?? null, null, order.shipped_at ?? null, order.completed_at ?? null];
  return (["paid", "packed", "shipped", "delivered"] as const).map((key, i) => ({
    key,
    reached: dates[i] !== null || level >= i,
    date: dates[i],
  }));
}

export interface HeroSlide {
  slug: string;
  eventName: string;
  phase: "open" | "live" | "soon";
  blurb: string;
  imageUrl: string | null;
  illustration: EventIllustration;
  tone: EventTone;
}

export function heroEvents(events: PublicEvent[], regs: RegistrationListItem[]): HeroSlide[] {
  const registered = new Set(regs.map((r) => r.exam_id));
  const slides = events.flatMap((ev): HeroSlide[] => {
    const open = ev.open_editions.filter((ed) => !(ed.exam_ids.length > 0 && ed.exam_ids.every((id) => registered.has(id))));
    const upcoming = ev.open_editions.length === 0 && (ev.schedule ?? []).some((m) => m.state !== "done");
    if (open.length === 0 && !upcoming) return [];
    return [
      {
        slug: ev.slug,
        eventName: ev.name,
        phase: upcoming ? "soon" : open.some((ed) => ed.phase === "live") ? "live" : "open",
        blurb: ev.tagline || ev.levels_label,
        imageUrl: open.find((ed) => ed.image_url)?.image_url || null,
        illustration: ev.illustration as EventIllustration,
        tone: ev.tone as EventTone,
      },
    ];
  });
  return [...slides.filter((s) => s.phase !== "soon"), ...slides.filter((s) => s.phase === "soon")];
}

export function levelText(stages: string[], gradeMin: number | null, gradeMax: number | null, gradeWord: string): string {
  const stage = stages.join("/");
  let grade = "";
  if (gradeMin != null && gradeMax != null) {
    grade = gradeMin === gradeMax ? `${gradeWord} ${gradeMin}` : `${gradeWord} ${gradeMin}–${gradeMax}`;
  } else if (gradeMin != null || gradeMax != null) {
    grade = `${gradeWord} ${gradeMin ?? gradeMax}`;
  }
  return [stage, grade].filter(Boolean).join(" · ");
}

export type CalendarPhase = "live" | "open" | "ongoing" | "soon" | "closed";

export interface CalendarRow {
  slug: string;
  name: string;
  phase: CalendarPhase;
  date: string | null;
  label: string | null;
}

const MAX_CALENDAR_ROWS = 4;
const PHASE_ORDER: Record<CalendarPhase, number> = { live: 0, open: 1, ongoing: 2, soon: 3, closed: 4 };

function calendarEntry(schedule: PublicMilestone[]): { date: string; label: string } | null {
  const sorted = [...schedule].sort((a, b) => a.starts_on.localeCompare(b.starts_on));
  const entry = sorted.find((m) => m.state === "ongoing") ?? sorted.find((m) => m.state !== "done");
  if (entry) return { date: entry.starts_on, label: entry.label };
  const last = sorted[sorted.length - 1];
  return last ? { date: last.ends_on ?? last.starts_on, label: last.label } : null;
}

export function calendarRows(events: PublicEvent[]): CalendarRow[] {
  const rows = events.map((ev): CalendarRow => {
    const entry = calendarEntry(ev.schedule ?? []);
    const phase: CalendarPhase = ev.open_editions.some((ed) => ed.phase === "live")
      ? "live"
      : ev.open_editions.length > 0
        ? "open"
        : (ev.schedule ?? []).some((m) => m.state === "ongoing")
          ? "ongoing"
          : (ev.schedule ?? []).some((m) => m.state !== "done")
            ? "soon"
            : "closed";
    return { slug: ev.slug, name: ev.short_name ?? ev.name, phase, date: entry?.date ?? null, label: entry?.label ?? null };
  });
  const byDate = (a: CalendarRow, b: CalendarRow) => (a.date ?? "9999").localeCompare(b.date ?? "9999");
  const newestFirst = (a: CalendarRow, b: CalendarRow) => (!a.date || !b.date ? byDate(a, b) : byDate(b, a));
  return rows
    .sort((a, b) => PHASE_ORDER[a.phase] - PHASE_ORDER[b.phase] || (a.phase === "closed" ? newestFirst(a, b) : byDate(a, b)))
    .slice(0, MAX_CALENDAR_ROWS);
}

// progress is a 0–1 fraction (service/student.go).
export function courseRowText(c: { progress: number; done_lessons: number; total_lessons: number }) {
  return {
    percent: Math.round(c.progress * 100),
    lesson: Math.min(c.done_lessons + 1, c.total_lessons),
    total: c.total_lessons,
    done: c.progress >= 1,
  };
}

export function shopVisible(p: Product, enrolledCourseIds: string[]): boolean {
  if (p.type === "course") return !(p.course_ids?.length && p.course_ids.every((id) => enrolledCourseIds.includes(id)));
  return p.stock !== 0;
}
