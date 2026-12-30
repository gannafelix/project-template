# D5: `pnpm install` báo build script của `workerd`, `esbuild` bị chặn

- **Nguyên nhân:** pnpm mới mặc định chặn script cài đặt
- **Cách sửa:** Khai báo `allowBuilds` trong `pnpm-workspace.yaml`
- **Phòng tránh:** [Tự động] Đã cấu hình trong template
