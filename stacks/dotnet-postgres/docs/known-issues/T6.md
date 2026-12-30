# T6: Build app WPF lỗi `NETSDK1100` trên Linux

- **Nguyên nhân:** Thiếu `EnableWindowsTargeting`
- **Cách sửa:** Đặt `EnableWindowsTargeting` trong `Directory.Build.props`. Build được nhưng không chạy được app WPF trên Linux
- **Phòng tránh:** [Tự động] `Directory.Build.props` của khung đã có. [Ghi nhớ] Test logic của app đặt ở `Core.Tests`
