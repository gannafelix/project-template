# W8: Sau khi Prettier format, ESLint báo lại lỗi đã có `// eslint-disable-line`

- **Nguyên nhân:** Prettier tách dòng (ví dụ `try {} catch {}`) nên comment không còn nằm trên dòng có lỗi
- **Cách sửa:** Sửa gốc lỗi thay vì tắt quy tắc (ví dụ đọc `localStorage` bằng `useSyncExternalStore` thay vì `setState` trong `useEffect`)
- **Phòng tránh:** [Ghi nhớ] Không tắt quy tắc để cho qua (AGENTS.md)
