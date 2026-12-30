import { describe, expect, it } from "vitest";
import { buildCsp, securityHeaders } from "./security-headers";

const directive = (csp: string, name: string) => csp.split("; ").find((part) => part.startsWith(`${name} `));

describe("buildCsp", () => {
  it("blocks plugins, changing <base>, submitting forms to other sites and being embedded by unknown sites", () => {
    const csp = buildCsp({ mode: "production" });
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(directive(csp, "frame-src")).toBe("frame-src 'none'");
  });

  it("only dev has unsafe-eval", () => {
    expect(buildCsp({ mode: "production" })).not.toContain("'unsafe-eval'");
    expect(directive(buildCsp({ mode: "development" }), "script-src")).toContain("'unsafe-eval'");
  });

  it("adds external hosts to the right directive, drops 'none' once there is a host", () => {
    const csp = buildCsp({ mode: "production", hosts: { "frame-src": ["https://www.google.com"] } });
    expect(directive(csp, "frame-src")).toBe("frame-src https://www.google.com");
    expect(directive(csp, "script-src")).not.toContain("google");
  });
});

describe("securityHeaders", () => {
  it("has all required headers", () => {
    const keys = securityHeaders({ mode: "production" }).map((header) => header.key);
    expect(keys).toEqual(
      expect.arrayContaining(["Content-Security-Policy", "X-Content-Type-Options", "Strict-Transport-Security"]),
    );
  });
});
