# D3: Plugin ESLint không cài được (`ERESOLVE`)

- **Nguyên nhân:** Plugin chưa hỗ trợ bản ESLint đang dùng (`peerDependencies`)
- **Cách sửa:** Không dùng plugin đó; kiểm tiếp cận bằng axe trong Playwright
- **Phòng tránh:** [Ghi nhớ] Xem `peerDependencies` trước khi thêm plugin
