# Security (stack dotnet-postgres)

> General principles: `docs/13-security-standards.md`. This file covers how to do it on ASP.NET Core.

## 1. Login and authorization

- The skeleton has no endpoint that needs login yet. When adding one: use an official library (`Microsoft.Identity.Web` for Microsoft/Entra ID accounts, or ASP.NET Core Identity), do not write your own.
- Deny by default: `builder.Services.AddAuthorizationBuilder().SetFallbackPolicy(...RequireAuthenticatedUser())`; public endpoints (health) explicitly say `.AllowAnonymous()`.
- Role-based permissions use named policies (`.RequireAuthorization("Manager")`); do not check role strings here and there in endpoints.
- Data-based permission checks (does this record belong to this person) go in the endpoint, before reading the details.

## 2. Input and errors

- Body at most 64 KB (`MaxRequestBodySize` in `Program.cs`); if an upload endpoint needs more, set it for that endpoint only.
- Bind to typed records, validate at the edge, return `Results.ValidationProblem`.
- 500 errors go through `UseExceptionHandler` + `ProblemDetails`: never return a stack trace or exception message to the client.

## 3. Headers

- The server sets `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` (`SecurityHeaders.cs`). HSTS is set in Caddy.
- Behind Caddy: `UseForwardedHeaders` lets the server know the real IP and scheme. Trust headers only from the gateway of the Compose network (`ForwardedHeaders__KnownProxies`, `docker-compose.yml` fixes the subnet `172.30.250.0/24`, gateway `.1`): Caddy's requests through port `127.0.0.1:8080` enter the container from that address. Other containers (`db`) have other addresses, so they cannot fake the IP or `https`. When this variable is not set (dev machine, tests), only loopback is trusted. When changing the subnet, change both the gateway and the variable (`ForwardedHeadersSetup.cs`, `ForwardedHeadersTests.cs`).
- With a web UI: add a suitable `Content-Security-Policy`, and CSRF protection (antiforgery) for forms that use cookies.

## 4. Secrets

- No secrets in `appsettings*.json`, code or images. Production: `.env` (permissions 600) through `env_file`. Dev machine: `dotnet user-secrets` (the Server project already has a `UserSecretsId`).
- The PostgreSQL password in `appsettings.Development.json` is only for the dev container on `127.0.0.1`; it is not a secret.
- API keys of external services (Microsoft Graph, other providers): environment variables, read through an options class, never written to the log.

## 5. Logs

- Do not log passwords, tokens, email content or personal data. Log the id, not the whole object.
- Keep `Microsoft.EntityFrameworkCore.Database.Command` at `Warning` in production (the default in `appsettings.json`) so query parameters are not exposed; do not turn on `EnableSensitiveDataLogging` outside a dev machine.

## 6. Dependencies

- `NuGetAudit` (in `Directory.Build.props`) turns `dotnet restore` red when a package, including a transitive one, has a vulnerability of moderate or higher.
- `.github/workflows/audit.yml` checks again every week even when the code does not change. Dependabot opens package update PRs into `staging`.
