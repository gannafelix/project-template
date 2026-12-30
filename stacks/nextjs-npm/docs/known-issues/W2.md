# W2: ESLint báo hàng loạt lỗi trong `.next/types/…`; `npm run check` đỏ vì `next-env.d.ts` bị viết lại

- **Nguyên nhân:** Next tự sinh file kiểu vào `.next/` và viết lại `next-env.d.ts` khi chạy dev/build
- **Cách sửa:** Bỏ qua `.next/**`, `out/**`, `next-env.d.ts` trong ESLint và `.prettierignore`
- **Phòng tránh:** [Tự động] File hoặc thư mục tự sinh mới thì thêm vào danh sách bỏ qua
