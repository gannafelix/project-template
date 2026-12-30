# R5: Trang gọi `notFound()` nhưng trả mã 200

- **Nguyên nhân:** Có `loading.tsx` bọc route: trang bắt đầu stream với mã 200 trước khi `notFound()` chạy
- **Cách sửa:** Chỉ đặt `loading.tsx` ở route không gọi `notFound()` (dùng route group)
- **Phòng tránh:** [Tự động] Test e2e "không tồn tại trả 404"
