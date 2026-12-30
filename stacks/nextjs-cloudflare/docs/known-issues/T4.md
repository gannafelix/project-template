# T4: Ép kiểu `env as unknown as X` bị báo thừa

- **Nguyên nhân:** Kiểu `env` đã sinh tự động từ `cloudflare.config.ts`
- **Cách sửa:** Dùng `env.HYPERDRIVE` trực tiếp; chạy `cf workers types`
- **Phòng tránh:** [Tự động] Script `typegen` chạy trước typecheck
