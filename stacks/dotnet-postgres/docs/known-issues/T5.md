# T5: Server không khởi động: "ConnectionStrings:Default is missing"

- **Nguyên nhân:** Ở máy dev, `dotnet run --project src/Server` tự đặt môi trường `Development` và đọc `appsettings.Development.json`. Chạy file `.dll` trực tiếp thì không
- **Cách sửa:** Đặt `ASPNETCORE_ENVIRONMENT=Development` hoặc biến `ConnectionStrings__Default`
- **Phòng tránh:** [Ghi nhớ] Ở máy dev thì chạy bằng `dotnet run`, không chạy thẳng file `.dll`
