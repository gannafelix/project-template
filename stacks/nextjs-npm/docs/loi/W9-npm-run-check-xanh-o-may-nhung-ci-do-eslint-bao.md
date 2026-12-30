# W9: `npm run check` xanh ở máy nhưng CI đỏ: ESLint báo _"Unsafe argument of type error typed"_, _"type that cannot be resolved"_ ở `page.tsx` có `PageProps`

- **Nguyên nhân:** Kiểu route (`PageProps`, `LayoutProps`) do `next typegen` sinh vào `.next/types` (gitignore). Máy dev đã có sẵn từ lần chạy trước, CI clone sạch thì chưa; `lint` chạy trước `typecheck` (bước có `next typegen`)
- **Cách sửa:** Trong `check`, chạy `typecheck` **trước** `lint`
- **Phòng tránh:** [Tự động] Script `check` của stack đã đúng thứ tự. Thử như CI: xóa `.next` rồi chạy `npm run check`
