# T5: CI (máy mới clone) báo "Unsafe member access .HYPERDRIVE on a type that cannot be resolved", máy dev thì không

- **Nguyên nhân:** Kiểu `env` sinh vào `.cloudflare/` (gitignore). Lint chạy trước typecheck nên chưa có kiểu
- **Cách sửa:** Chạy `pnpm typegen` trước `pnpm lint`
- **Phòng tránh:** [Tự động] `pnpm check` và CI chạy `typegen` trước lint
