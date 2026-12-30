import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { formatVnd } from "./money.ts";

describe("formatVnd", () => {
  it("formats in the Vietnamese style", () => {
    expect(formatVnd(1_500_000)).toBe("1.500.000 ₫");
    expect(formatVnd(0)).toBe("0 ₫");
  });

  it("rejects fractional and negative numbers", () => {
    expect(() => formatVnd(1.5)).toThrow(RangeError);
    expect(() => formatVnd(-1)).toThrow(RangeError);
  });

  // Property test (docs/12 section 3): fast-check generates hundreds of random numbers and shrinks a failure to the
  // smallest case.
  it("for every non-negative integer: removing the separators gives back the original number", () => {
    fc.assert(
      fc.property(fc.maxSafeNat(), (amount) => {
        expect(Number(formatVnd(amount).replace(/\D/g, ""))).toBe(amount);
      }),
    );
  });
});
