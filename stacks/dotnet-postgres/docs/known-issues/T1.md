# T1: `dotnet test` báo "Testing with VSTest target is no longer supported"

- **Nguyên nhân:** xUnit v3 chạy trên Microsoft Testing Platform. Với .NET 10 SDK, `dotnet test` phải bật chế độ này trong `global.json`
- **Cách sửa:** `"test": { "runner": "Microsoft.Testing.Platform" }` trong `global.json`. Cú pháp lệnh cũng đổi: `dotnet test --project <đường dẫn>`, lọc bằng `--filter-method`
- **Phòng tránh:** [Tự động] Khung đã có cấu hình này. [Ghi nhớ] Không thêm lại `Microsoft.NET.Test.Sdk` hay `xunit.runner.visualstudio`
