# T6: "Cannot find name 'JsonWebKey'" ở typecheck của `packages/db` dù `packages/core` qua

- **Nguyên nhân:** `packages/db` typecheck luôn mã nguồn core nhưng không bật thư viện kiểu DOM
- **Cách sửa:** Trong core, tự khai báo kiểu cần dùng, không dùng kiểu riêng của DOM
- **Phòng tránh:** [Tự động] `pnpm check` typecheck mọi gói
