import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

/** Fixed port: e2e and BRAND.url point to it. When adding a second app, use a different port. */
const DEV_PORT = 5174;

export default defineConfig({
  server: { port: DEV_PORT, strictPort: true },
  plugins: [
    vinext(),
    cloudflare({
      viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
    }),
  ],
});
