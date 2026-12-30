import { bindings, defineConfig, defineWorker } from "cf/config";

/** Local Postgres (docker-compose.yml). On Cloudflare, Hyperdrive holds the pool to the real DB. */
const LOCAL_DB = "postgres://app:app_local_only@localhost:54329/app";

export default defineConfig({
  worker: defineWorker({
    name: "app-web",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-28",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // Get the real id after creating it: `cf hyperdrive create app-db --connection-string <url>`.
      HYPERDRIVE: bindings.hyperdrive({
        id: "00000000000000000000000000000000",
        dev: { connectionString: LOCAL_DB },
      }),
    },
  }),
});
