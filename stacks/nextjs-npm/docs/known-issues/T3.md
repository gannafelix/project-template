# T3: Lỗi "unsafe call/assignment" hàng loạt khi dùng thư viện

- **Nguyên nhân:** Package **chưa khai báo** trong `package.json` (chỉ có gián tiếp), TypeScript không tìm ra kiểu
- **Cách sửa:** `npm install <lib>`
- **Phòng tránh:** [Tự động] ESLint báo ngay. "type could not be resolved" nghĩa là thiếu dependency
