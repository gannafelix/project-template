# D3: typescript-eslint báo không hỗ trợ bản TypeScript đang dùng

- **Nguyên nhân:** typescript-eslint chỉ hỗ trợ tới một bản TypeScript nhất định
- **Cách sửa:** Ghim TypeScript (ví dụ `~6.0.x`) ở mọi package
- **Phòng tránh:** [Tự động] Ghim phiên bản; chỉ nâng khi typescript-eslint hỗ trợ
