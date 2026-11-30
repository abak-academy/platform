import { describe, expect, it } from "vitest";
import { formatRating, formatSoldCount } from "./format";

describe("formatRating", () => {
  it("uses a decimal comma with one decimal", () => {
    expect(formatRating(4.6)).toBe("4,6");
    expect(formatRating(5)).toBe("5,0");
  });
});

describe("formatSoldCount", () => {
  it("keeps exact numbers under 1000 and compacts above", () => {
    expect(formatSoldCount(10)).toBe("10");
    expect(formatSoldCount(99)).toBe("99");
    expect(formatSoldCount(999)).toBe("999");
    expect(formatSoldCount(1000)).toBe("1 rb");
    expect(formatSoldCount(1250)).toBe("1,2 rb");
    expect(formatSoldCount(10000)).toBe("10 rb");
  });
});
