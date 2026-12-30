# R20: JS trang công khai to bất thường, có chunk chứa `zod` dù không file client nào import zod

- **Nguyên nhân:** File client import hằng số từ barrel của package dùng chung; barrel `export *` cả module gọi `z.object()` ở cấp module. Package không khai báo `sideEffects` thì bundler phải giữ mọi module được export lại
- **Cách sửa:** `"sideEffects": false` trong `package.json` của package thuần (ví dụ `packages/core`). Ví dụ một dự án giảm khoảng 24 KB gzip
- **Phòng tránh:** [Tự động] Test e2e `@build` ngân sách JS đỏ khi JS tăng quá 5 KB
