import { describe, expect, it } from "vitest";
import {
  courseRowText,
  calendarRows,
  heroEvents,
  kompetisiCount,
  levelText,
  pendingCount,
  pickShipment,
  shipmentSteps,
  shopVisible,
} from "./student-home";
import type { Order, OrderItem, Product, PublicEdition, PublicEvent, RegistrationListItem } from "./types";

const NOW = Date.parse("2026-11-26T10:00:00Z");
const iso = (offsetMin: number) => new Date(NOW + offsetMin * 60_000).toISOString();

function reg(over: Partial<RegistrationListItem> = {}): RegistrationListItem {
  return {
    id: "r1", student_id: "s1", exam_id: "e1", token: "t", card_key: null, checked_in_at: null,
    attempts_used: 0, status: "registered", created_at: iso(-1000), exam_title: "Exam",
    scheduled_at: null, scheduled_end_at: null, is_free: false, requires_checkin: false,
    check_in_window_minutes: null, duration_minutes: 60, session_id: null, max_attempts: 1,
    navigation_policy: "free", timer_mode: "overall", section_count: 1, question_count: 10,
    sections_duration_minutes: null, competition_result: null, ...over,
  };
}

function item(product_type: string): OrderItem {
  return { id: "i", order_id: "o", product_id: "p", product_type, name: "n", unit_price: 1, qty: 1, jumlah: 1 };
}

function order(over: Partial<Order> = {}): Order {
  return {
    id: "o1", student_id: "s1", status: "processing", subtotal: 1, discount: 0, shipping_cost: 0, total: 1,
    created_at: iso(-100), items: [item("book")], ...over,
  } as Order;
}

describe("kompetisiCount", () => {
  it("counts startable and in-progress cards only", () => {
    const regs = [
      reg({ id: "a" }),
      reg({ id: "b", status: "in_progress" }),
      reg({ id: "c", status: "submitted" }),
      reg({ id: "d", scheduled_at: iso(60), scheduled_end_at: iso(120) }),
      reg({ id: "e", scheduled_at: iso(-120), scheduled_end_at: iso(-60) }),
    ];
    expect(kompetisiCount(regs, NOW)).toBe(2);
  });
});

describe("pendingCount", () => {
  it("counts payment_pending orders", () => {
    expect(pendingCount([order({ status: "payment_pending" }), order({ status: "paid" }), order({ status: "payment_pending" })])).toBe(2);
    expect(pendingCount([])).toBe(0);
  });
});

describe("pickShipment", () => {
  it("picks the newest processing/shipped order with a physical item", () => {
    const older = order({ id: "old", created_at: iso(-300) });
    const newer = order({ id: "new", status: "shipped", created_at: iso(-10) });
    expect(pickShipment([older, newer])?.id).toBe("new");
  });
  it("excludes digital-only orders", () => {
    expect(pickShipment([order({ items: [item("exam"), item("course")] })])).toBeNull();
  });
  it("hides completed and other statuses", () => {
    expect(pickShipment([order({ status: "completed" }), order({ status: "paid" })])).toBeNull();
  });
  it("returns null for no orders", () => {
    expect(pickShipment([])).toBeNull();
  });
});

describe("shipmentSteps", () => {
  it("marks packed reached with a null date while processing", () => {
    const steps = shipmentSteps(order({ status: "processing", paid_at: iso(-50) }));
    expect(steps.map((s) => [s.key, s.reached])).toEqual([
      ["paid", true], ["packed", true], ["shipped", false], ["delivered", false],
    ]);
    expect(steps[1].date).toBeNull();
    expect(steps[0].date).toBe(iso(-50));
  });
  it("shipped reaches shipped with its date but not delivered", () => {
    const steps = shipmentSteps(order({ status: "shipped", paid_at: iso(-50), shipped_at: iso(-5) }));
    expect(steps[2]).toMatchObject({ key: "shipped", reached: true, date: iso(-5) });
    expect(steps[3].reached).toBe(false);
  });
  it("completed reaches everything", () => {
    const steps = shipmentSteps(order({ status: "completed", completed_at: iso(-1) }));
    expect(steps.every((s) => s.reached)).toBe(true);
    expect(steps[3].date).toBe(iso(-1));
  });
});

function edition(over: Partial<PublicEdition> = {}): PublicEdition {
  return {
    product_id: "p1", exam_ids: ["e1"], title: "T", stages: ["SD"], grade_min: 4, grade_max: 6, price: 1000,
    image_url: "", phase: "open", scheduled_at: null, scheduled_end_at: null, available_until: null, ...over,
  };
}
function event(name: string, eds: PublicEdition[]): PublicEvent {
  return {
    slug: name, name, short_name: null, scope: null, subjects: [], tone: "ember", illustration: "ill-" + name,
    logo_url: "", official_url: null, full_name: "", tagline: "", levels_label: "", story: [], rounds: [],
    categories: [], facts: [], schedule: [], open_editions: eds,
  };
}

describe("heroEvents", () => {
  it("one slide per event in API order, skipping events with no editions", () => {
    const slides = heroEvents(
      [
        event("B", [edition({ product_id: "b1", image_url: "x.png", phase: "live" })]),
        event("A", [edition({ product_id: "a1" }), edition({ product_id: "a2" })]),
        event("C", []),
      ],
      [],
    );
    expect(slides.map((s) => s.slug)).toEqual(["B", "A"]);
    expect(slides[0]).toMatchObject({ eventName: "B", phase: "live", imageUrl: "x.png", illustration: "ill-B", tone: "ember" });
    expect(slides[1].imageUrl).toBeNull();
  });
  it("is live when any remaining edition is live", () => {
    const eds = [edition({ product_id: "a1", phase: "open" }), edition({ product_id: "a2", phase: "live" })];
    expect(heroEvents([event("A", eds)], [])[0].phase).toBe("live");
  });
  it("drops an edition only when every exam is registered, and the event when none remain", () => {
    const eds = [
      edition({ product_id: "all", exam_ids: ["e1", "e2"] }),
      edition({ product_id: "partial", exam_ids: ["e1", "e3"], phase: "live" }),
    ];
    const regs = [reg({ exam_id: "e1" }), reg({ id: "r2", exam_id: "e2" })];
    expect(heroEvents([event("A", eds)], regs)[0].phase).toBe("live");
    expect(heroEvents([event("A", [eds[0]])], regs)).toEqual([]);
  });
});

describe("heroEvents upcoming", () => {
  const ms = (state: string) => [{ label: "x", starts_on: "2027-01-01", ends_on: null, state }];
  const ev = (slug: string, schedule: PublicEvent["schedule"], eds: PublicEdition[] = []) => ({ ...event(slug, eds), schedule });
  it("adds an event with nothing open but a pending milestone as soon, after the open ones, and skips past events", () => {
    const slides = heroEvents(
      [ev("S", ms("upcoming")), ev("P", ms("done")), ev("N", []), ev("O", ms("ongoing"), [edition({ product_id: "o1" })])],
      [],
    );
    expect(slides.map((s) => [s.slug, s.phase])).toEqual([["O", "open"], ["S", "soon"]]);
  });
});

describe("levelText", () => {
  it("formats stage with a grade range", () => expect(levelText(["SD"], 4, 6, "Kelas")).toBe("SD · Kelas 4–6"));
  it("uses a single grade when min equals max", () => expect(levelText(["SMP"], 5, 5, "Kelas")).toBe("SMP · Kelas 5"));
  it("uses the lone bound", () => {
    expect(levelText([], 4, null, "Kelas")).toBe("Kelas 4");
    expect(levelText([], null, 6, "Kelas")).toBe("Kelas 6");
  });
  it("joins several stages with a slash", () => expect(levelText(["SD", "SMP"], null, null, "Kelas")).toBe("SD/SMP"));
  it("is empty when nothing is set", () => expect(levelText([], null, null, "Kelas")).toBe(""));
});

describe("calendarRows", () => {
  const ms = (label: string, starts_on: string, state: string, ends_on: string | null = null) => ({ label, starts_on, ends_on, state });
  const ev = (slug: string, schedule: PublicEvent["schedule"], eds: PublicEdition[] = [], short: string | null = null) => ({
    ...event(slug, eds),
    short_name: short,
    schedule,
  });

  it("orders live, open, soon (by date) and closed last, using short_name", () => {
    const rows = calendarRows([
      ev("closed", [ms("Final", "2026-05-01", "done")]),
      ev("soonLate", [ms("Babak", "2027-03-01", "upcoming")]),
      ev("soonEarly", [ms("Babak", "2027-01-01", "upcoming")]),
      ev("open", [ms("Daftar", "2026-11-01", "ongoing")], [edition({ phase: "open" })], "OPN"),
      ev("live", [ms("Ujian", "2026-11-20", "ongoing")], [edition({ phase: "open" }), edition({ phase: "live" })]),
    ]);
    expect(rows.map((r) => r.slug)).toEqual(["live", "open", "soonEarly", "soonLate"]);
    expect(rows.map((r) => r.phase)).toEqual(["live", "open", "soon", "soon"]);
    expect(rows[1].name).toBe("OPN");
  });
  it("keeps closed events last and newest first when they fit the cap", () => {
    const rows = calendarRows([
      ev("old", [ms("Final", "2026-01-01", "done")]),
      ev("new", [ms("Final", "2026-06-01", "done")]),
    ]);
    expect(rows.map((r) => r.slug)).toEqual(["new", "old"]);
  });
  it("marks an event with no open editions but an ongoing milestone as ongoing, between open and soon", () => {
    const rows = calendarRows([
      ev("soon", [ms("Babak", "2027-01-01", "upcoming")]),
      ev("going", [ms("Babak", "2026-11-20", "ongoing")]),
      ev("open", [ms("Daftar", "2026-11-01", "ongoing")], [edition({ phase: "open" })]),
    ]);
    expect(rows.map((r) => [r.slug, r.phase])).toEqual([["open", "open"], ["going", "ongoing"], ["soon", "soon"]]);
  });
  it("sorts closed events without a date after dated closed ones", () => {
    const rows = calendarRows([
      ev("nodate", []),
      ev("old", [ms("Final", "2026-01-01", "done")]),
      ev("new", [ms("Final", "2026-06-01", "done")]),
    ]);
    expect(rows.map((r) => r.slug)).toEqual(["new", "old", "nodate"]);
  });
  it("picks the ongoing entry over an earlier upcoming-sorted one, else the next upcoming, else the last done", () => {
    const [a, b, c] = calendarRows([
      ev("a", [ms("Daftar", "2026-10-01", "done"), ms("Babak 1", "2026-11-20", "ongoing"), ms("Final", "2026-12-20", "upcoming")]),
      ev("b", [ms("Daftar", "2026-10-01", "done"), ms("Final", "2026-12-20", "upcoming")]),
      ev("c", [ms("Daftar", "2026-01-01", "done", "2026-01-10")]),
    ].map((e, i) => (i < 2 ? { ...e, open_editions: [edition()] } : e)));
    expect([a.date, a.label]).toEqual(["2026-11-20", "Babak 1"]);
    expect([b.date, b.label]).toEqual(["2026-12-20", "Final"]);
    expect([c.date, c.label]).toEqual(["2026-01-10", "Daftar"]);
  });
  it("handles events without a schedule and caps at 4", () => {
    const rows = calendarRows(Array.from({ length: 6 }, (_, i) => ev("e" + i, [])));
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatchObject({ date: null, label: null, phase: "closed" });
  });
});

describe("courseRowText", () => {
  it("shows the next lesson and rounds percent", () => {
    expect(courseRowText({ progress: 0.334, done_lessons: 2, total_lessons: 6 })).toEqual({ percent: 33, lesson: 3, total: 6, done: false });
  });
  it("clamps lesson to total and flags done at a full fraction", () => {
    expect(courseRowText({ progress: 1, done_lessons: 6, total_lessons: 6 })).toEqual({ percent: 100, lesson: 6, total: 6, done: true });
  });
});

function prod(over: Partial<Product>): Product {
  return { id: "p", type: "book", name: "n", price: 1, ...over };
}

describe("shopVisible", () => {
  it("hides fully-owned courses and sold-out physical products only", () => {
    const ids = (ps: Product[]) => ps.filter((p) => shopVisible(p, ["c1"])).map((p) => p.id);
    expect(
      ids([
        prod({ id: "owned", type: "course", course_ids: ["c1"] }),
        prod({ id: "partial", type: "course", course_ids: ["c1", "c2"] }),
        prod({ id: "nocourses", type: "course" }),
        prod({ id: "soldout", type: "book", stock: 0 }),
        prod({ id: "ok", type: "medal", stock: 3 }),
      ]),
    ).toEqual(["partial", "nocourses", "ok"]);
  });
});
