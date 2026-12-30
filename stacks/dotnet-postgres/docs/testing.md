# Testing in this stack

> General standards (case design, test levels, security cases): `docs/12-testing-standards.md`. This file only covers the
> stack's tools, file locations and run commands. The `test-design` skill reads this file before writing tests.

| Type                         | Location                                                                                       | Tools, commands                                                                                                                                        |
| ---------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit (pure logic)            | `tests/Core.Tests/<Feature>/`                                                                  | xUnit v3; `dotnet test --project tests/Core.Tests` (fast, no Docker needed)                                                                            |
| Integration (real HTTP + DB) | `tests/Server.Tests/<Feature>/`                                                                | `WebApplicationFactory<Program>` + Testcontainers PostgreSQL (`PostgresFixture`): each test calls `postgres.CreateApp()` to get its own empty database |
| Smoke                        | `tests/Server.Tests/HealthTests.cs`; after a deploy: `curl -fsS https://<domain>/health/ready` | `dotnet test --project tests/Server.Tests --filter-method "*Health*"`                                                                                  |
| Sanity (quick filter)        |                                                                                                | `dotnet test --project <project> --filter-method "*<part of the name>*"`                                                                               |
| Property                     | Next to the pure module's unit tests                                                           | FsCheck (`FsCheck.Xunit.v3`, add it with the first business logic)                                                                                     |
| Mutation                     | `tests/Core.Tests/stryker-config.json`                                                         | Stryker.NET; `cd tests/Core.Tests && dotnet stryker` (runner `mtp`). CI runs it weekly (`.github/workflows/mutation.yml`)                              |
| Load                         | Outside the test repo, record the results in the PR or `docs/`                                 | k6 or `bombardier` against a `dotnet run -c Release` build, not production                                                                             |

- **Docker must be running** for `tests/Server.Tests` (and therefore for `commands.check`). The Stop hook runs only `Core.Tests`, so it does not need Docker.
- A test that checks a business rule puts the BR code in `DisplayName` so `scripts/check-docs.mjs` sees it: `[Fact(DisplayName = "BR-012: orders from 2 million get 10% off")]`.
- Security cases are integration tests: every endpoint has cases for missing/wrong authentication, wrong role, access to another person's id, wrong body type, body over 64 KB; errors must be `application/problem+json` with the right status code and reveal no details.
- Pure code takes the current time as a parameter (`DateTimeOffset now` or `TimeProvider`; tests use `FakeTimeProvider`). Tests do not depend on real time or run order (xUnit runs test classes in parallel).
- Cancelling running tests: pass `TestContext.Current.CancellationToken` to every async call (analyzer xUnit1051 reminds you).
- **Fast loop while editing** (run `commands.check` only once, at the end): `dotnet watch test --project tests/Core.Tests`.
