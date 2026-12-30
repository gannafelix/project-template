# T3: Lỗi "unsafe call/assignment" hàng loạt khi dùng thư viện

- **Nguyên nhân:** Package **chưa khai báo** trong `package.json` của workspace đó, TypeScript không tìm ra kiểu
- **Cách sửa:** `pnpm --filter <pkg> add <lib>`
- **Phòng tránh:** [Tự động] ESLint báo ngay. "type could not be resolved" nghĩa là thiếu dependency
