# P2: Test qua trên dev server nhưng hỏng trên bản build (hoặc ngược lại): không thấy trạng thái đang tải, trang còn dữ liệu cũ

- **Nguyên nhân:** Bản build khác dev: tự prefetch link đang hiện nên bấm là chuyển ngay; trang prerender/cache giữ dữ liệu lúc build
- **Cách sửa:** Chạy e2e trên bản build. Test trạng thái đang tải thì chặn request có header `Next-Router-Prefetch`, chỉ làm chậm request lúc bấm
- **Phòng tránh:** [Tự động] `npm run e2e` và CI chạy trên bản build
