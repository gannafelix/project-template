# W5: ESLint báo hàng loạt lỗi trong `.next/types/routes.d.ts`; `pnpm check` đỏ vì `next-env.d.ts`

- **Nguyên nhân:** vinext tự sinh file kiểu vào `.next/`; dev server viết lại `next-env.d.ts`
- **Cách sửa:** Bỏ qua `**/.next/**`, `**/.vinext/**`, `**/.cloudflare/**`, `next-env.d.ts` trong ESLint và `.prettierignore`
- **Phòng tránh:** [Tự động] File hoặc thư mục tự sinh mới thì thêm vào danh sách bỏ qua
