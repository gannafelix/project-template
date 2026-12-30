# R17: `pnpm e2e --workers=2` thì bước setup báo "Test timeout exceeded"

- **Nguyên nhân:** Dev server biên dịch trang và action lần đầu; setup đi qua nhiều trang mới, thêm worker thì tranh nhau biên dịch
- **Cách sửa:** Setup tự đặt `setup.setTimeout(180_000)`. Giữ `workers: 1` trên dev server
- **Phòng tránh:** [Ghi nhớ] Khi phát triển chạy theo nhóm (`--project`, `-g`); cả bộ để CI chạy
