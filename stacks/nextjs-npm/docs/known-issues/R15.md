# R15: Hiệu ứng cuộn (ví dụ ScrollTrigger của GSAP) sai vị trí hoặc không chạy sau khi chuyển trang phía client; chạy đúng khi tải lại

- **Nguyên nhân:** Trigger tạo ngay khung hình mount, lúc bố cục trang mới chưa xong; trigger `once: true` tự xóa trong lúc thư viện đang tính lại
- **Cách sửa:** Tạo trigger sau khi bố cục xong (helper chờ khung hình kế tiếp), không dùng `once: true`; dọn hết (revert) khi unmount
- **Phòng tránh:** [Ghi nhớ] Thử mọi hiệu ứng bằng cả tải trang lẫn chuyển trang qua `<Link>`
