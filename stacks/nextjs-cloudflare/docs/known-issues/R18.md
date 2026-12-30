# R18: Test e2e qua trên dev server nhưng hỏng trên bản build: không thấy trạng thái đang tải; `cache-control` là `no-store`; trang còn dữ liệu của test trước

- **Nguyên nhân:** Bản build khác dev: (1) tự prefetch link đang hiện, bấm là chuyển ngay; (2) lần đầu mở trang ISR (MISS) vinext trả `no-store`, lần sau (HIT) mới có `s-maxage`; (3) trang cache nên còn dữ liệu cũ
- **Cách sửa:** (1) Chặn request có header `Next-Router-Prefetch`, chỉ làm chậm request lúc bấm. (2) Mở trang hai lần, kiểm lần sau. (3) Test cần dữ liệu vừa tạo hiện ngay thì gắn thẻ `@dev-server`
- **Phòng tránh:** [Tự động] CI chạy `pnpm e2e:ci` (bản build + test `@dev-server`)
