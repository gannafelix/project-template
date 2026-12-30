# R4: Class Tailwind như `text-accent-ink` không có tác dụng

- **Nguyên nhân:** Token chưa khai báo trong `@theme inline` ở `globals.css`
- **Cách sửa:** Thêm `--color-<tên>: var(--<tên>)`
- **Phòng tránh:** [Tự động] Script kiểm token chạy trong `pnpm lint`; axe bắt lỗi tương phản
