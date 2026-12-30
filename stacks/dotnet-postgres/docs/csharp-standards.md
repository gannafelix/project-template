# C# standards (stack dotnet-postgres)

> Adds to `docs/06-coding-standards.md`. Machines already block most things (analyzers, `.globalconfig`, `dotnet format`);
> this file covers what machines cannot block and the reasons behind the rules.

## 1. Types and null

- Nullable is on for every project. `string?` means it may be missing; do not use `!` to silence a warning, check for null or change the type.
- Ids and business values use a `readonly record struct` with validation in the constructor (`OrderId`, `Money`, `ContainerNumber`): one id cannot be passed by mistake where another is expected.
- States are an `enum`; a `switch` expression over an enum must handle every value (analyzer CS8509 reports missing ones).
- Money: `long` cents (like `Money`) or `decimal`. No `double`, `float`.
- Time: `DateTimeOffset` stored in UTC, converted to a time zone only for display. Dates without a time: `DateOnly`.

## 2. Functions and classes

- Classes not designed for inheritance are `sealed`. Types used only inside the feature are `internal`.
- Primary constructors (`class X(IDep dep)`) for services that receive dependencies through DI.
- Pure functions in `Core` are `static` or methods of a value type; they do not take `DbContext`, `HttpContext` or `ILogger`.
- Expected business errors (no room left, wrong state) return a typed result (for example `record Rejected(string Reason)`); exceptions are for programming errors and infrastructure errors.

## 3. Async

- Every I/O function is `async Task`/`ValueTask`, takes a `CancellationToken` and passes it on (CA2016 is an error).
- No `.Result`, `.Wait()`, `async void` (except WPF event handlers). No `Task.Run` in ASP.NET Core to "run in the background": use `BackgroundService`.

## 4. WPF app

- Code in `*.xaml.cs` only assigns data and forwards events; decisions (when to raise an alarm, time calculations) call functions in `Core`.
- Classes generated from XAML are `public` (WPF generates the `partial` part as `public`).
- Call the API with one shared `HttpClient`; do not block the UI thread (`await`, no `.Result`).

## 5. Not allowed

- `#pragma warning disable`, `[SuppressMessage]`, adding codes to `<NoWarn>` to get past a warning. If a rule is wrong for the whole project, change `.globalconfig` and give the reason in the PR.
- `dynamic`, reflection to call the project's own code, `unsafe`.
- Reading `Environment.GetEnvironmentVariable` or `IConfiguration` outside `Program.cs` and options classes.
