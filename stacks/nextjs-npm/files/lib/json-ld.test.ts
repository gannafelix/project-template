import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { serializeJsonLd } from "./json-ld";

describe("serializeJsonLd", () => {
  it('escapes "<" so a value cannot close the script tag', () => {
    const payload = { name: "</script><img src=x onerror=alert(1)>" };
    const json = serializeJsonLd(payload);
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual(payload);
  });

  // Property-based test (docs/12 section 3): fast-check generates hundreds of random JSON values and shrinks a failure
  // to the smallest case.
  it('for every JSON value: no "<" left and it parses back the same as plain JSON.stringify', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (value) => {
        const json = serializeJsonLd(value);
        expect(json).not.toContain("<");
        expect(JSON.parse(json)).toEqual(JSON.parse(JSON.stringify(value)));
      }),
    );
  });
});
