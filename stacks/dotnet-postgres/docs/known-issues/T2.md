# T2: Test server lỗi "Docker is either not running or misconfigured"

- **Nguyên nhân:** Testcontainers cần Docker đang chạy
- **Cách sửa:** Windows: mở Docker Desktop rồi chạy lại
- **Phòng tránh:** [Ghi nhớ] Chỉ sửa `Core` thì chạy `dotnet test --project tests/Core.Tests` (không cần Docker)
