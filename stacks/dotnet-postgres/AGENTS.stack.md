<!-- DOCS -->

| Project structure, Program.cs, configuration, request flow | `docs/stack/architecture.md` |
| Writing C# | `docs/stack/csharp-standards.md` |
| Touching the database (EF Core, migrations, PostgreSQL) | `docs/stack/database-standards.md` |
| Deployment: Docker Compose, Caddy, Ubuntu, backups | `docs/stack/deployment.md` |
| Headers, secrets, login, logs | `docs/stack/security.md` |
<!-- RULES -->

C# .NET 10: ASP.NET Core (minimal API) + EF Core + PostgreSQL, WPF Windows app, xUnit v3 + Testcontainers. The server runs in Docker Compose behind Caddy on Ubuntu.

- Dependency direction: `Server` → `Core`, `Desktop` → `Core`. `Core` is pure logic: no references to ASP.NET Core, EF Core or WPF, no reading the system clock (take `DateTimeOffset now` or `TimeProvider`). Rules shared by the server and the Windows app live in `Core`, written once.
- Features live in `src/Server/Features/<FeatureName>/` (endpoints, EF configuration, `README.md`), their pure logic in `src/Core/<FeatureName>/`. Types used only inside the feature are `internal`.
- Warnings are build errors (`TreatWarningsAsErrors`). No `#pragma warning disable`, no `[SuppressMessage]`, no adding codes to `<NoWarn>` to get past them; if one is unavoidable, write the reason right next to it.
- Every schema change is a new migration: `dotnet ef migrations add <Name> --project src/Server`. Do not edit a migration already in `staging`.
- Server tests need Docker running (Testcontainers starts a real PostgreSQL). When only `Core` changed: `dotnet test --project tests/Core.Tests` is faster.
- Secrets only through environment variables (`.env` on the server) or `dotnet user-secrets` on a dev machine. `appsettings*.json` holds no real secrets.
- Detailed rules for writing C#, endpoints and database code are in `.claude/rules/` (Claude loads them automatically when it touches a matching file) and `docs/stack/`.
