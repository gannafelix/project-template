# D4: (Phòng ngừa) Nhiều PR của Dependabot nâng các gói đi cùng nhau (`next` và `eslint-config-next`, `react` và `react-dom`) tách rời, từng PR đỏ hoặc lệch phiên bản

- **Nguyên nhân:** Dependabot mặc định mở một PR cho mỗi gói
- **Cách sửa:** Gom các bản nâng vào một nhánh của mình, `npm install`, chạy `npm run check` và e2e; PR của Dependabot tự đóng khi nhánh đích đã có bản mới
- **Phòng tránh:** [Tự động] `dependabot.yml` dùng `groups` gom các gói đi cùng nhau. CI chạy `npm ci` (lockfile lệch là đỏ)
