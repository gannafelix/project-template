---
paths:
  - "**/*.cs"
  - "**/*.csproj"
  - "**/*.xaml"
---

# When writing C#

Details: `docs/stack/csharp-standards.md`.

- Nullable is on, warnings are errors. No `!` (null-forgiving) to get past them: check for null or change the type. No `#pragma warning disable`, `[SuppressMessage]`, or additions to `<NoWarn>`; if one is unavoidable, write the reason right next to it.
- `Core` does not reference ASP.NET Core, EF Core or WPF; it does not call `DateTime.Now`/`UtcNow` (take `DateTimeOffset now` or `TimeProvider`). Time is `DateTimeOffset` in UTC.
- Types used only inside one feature are `internal`; only the part other features may use is `public`. Classes that are not inherited are `sealed`.
- Strong types: ids and business values are `readonly record struct` (`OrderId`, `Money`), states are `enum`. Money is `long` cents or `decimal`, not `double`.
- Async functions take and pass on a `CancellationToken`. No `.Result`, `.Wait()`, `async void` (except WPF event handlers).
- Expected business errors return a typed result; do not throw exceptions for control flow.
- xUnit v3 tests: method names read like sentences (`Split_needs_at_least_one_part`). A test that checks a BR rule puts the code in `DisplayName`: `[Fact(DisplayName = "BR-012: ...")]`.
