# R6: Phần tử `fixed` có `z-50` bị thanh trên cùng che

- **Nguyên nhân:** Nằm trong phần tử `sticky`, vốn tạo stacking context riêng
- **Cách sửa:** Gắn phần tử nổi vào `<body>` bằng `createPortal`
- **Phòng tránh:** [Ghi nhớ] Thanh, toast, lớp phủ toàn màn hình: luôn dùng portal
