# C5: Test qua trên dev server nhưng hỏng trên bản build

- **Nguyên nhân:** Bản build khác dev (cache, prefetch, tối ưu)
- **Cách sửa:** Viết test không phụ thuộc hành vi riêng của dev; test buộc phải chạy dev thì gắn thẻ riêng
- **Phòng tránh:** [Tự động] CI chạy E2E trên bản build
