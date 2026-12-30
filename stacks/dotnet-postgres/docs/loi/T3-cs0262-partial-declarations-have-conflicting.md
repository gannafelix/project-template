# T3: `CS0262: Partial declarations ... have conflicting accessibility modifiers` ở app WPF

- **Nguyên nhân:** WPF sinh phần `partial` của lớp trong XAML là `public`
- **Cách sửa:** Đặt lớp trong `*.xaml.cs` (`App`, cửa sổ) cũng là `public`
- **Phòng tránh:** [Tự động] Trình biên dịch báo ngay
