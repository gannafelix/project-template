# R5: Trang gọi `notFound()` nhưng trả mã 200

- **Nguyên nhân:** Có `loading.tsx` bọc route: trang bắt đầu stream với mã 200 trước khi `notFound()` chạy
- **Cách sửa:** Không đặt `loading.tsx` ở route có `notFound()`; dùng `<Suspense>` bên trong trang hoặc route group
- **Phòng tránh:** [Tự động] Test e2e "không tồn tại trả 404"
