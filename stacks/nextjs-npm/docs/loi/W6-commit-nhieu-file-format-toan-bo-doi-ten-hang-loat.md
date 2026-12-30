# W6: Commit nhiều file (format toàn bộ, đổi tên hàng loạt) trên Windows: lint-staged báo _"The command line is too long"_, commit bị hủy

- **Nguyên nhân:** lint-staged nối đường dẫn tuyệt đối của mọi file đã stage vào một lệnh, vượt giới hạn ~8191 ký tự của Windows
- **Cách sửa:** `.lintstagedrc.mjs` dạng hàm: quá `MAX_FILES` thì chạy Prettier/ESLint trên cả thư mục
- **Phòng tránh:** [Tự động] Template dùng `.lintstagedrc.mjs`, không dùng `.lintstagedrc.json`
