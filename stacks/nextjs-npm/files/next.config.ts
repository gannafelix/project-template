import type { NextConfig } from "next";
import { securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  // Do not advertise the framework in use (docs/stack/security.md section 5).
  poweredByHeader: false,
  headers() {
    const mode = process.env.NODE_ENV === "development" ? "development" : "production";
    return Promise.resolve([{ source: "/:path*", headers: securityHeaders({ mode }) }]);
  },
};

export default nextConfig;
