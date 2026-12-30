# R11: Build báo lỗi truy cập dữ liệu request (`params`, `searchParams`, `cookies()`) ngoài `<Suspense>`

- **Nguyên nhân:** Bật `cacheComponents`: dữ liệu request không được nằm trong khung prerender
- **Cách sửa:** Bọc phần đọc dữ liệu request trong `<Suspense>` (fallback cùng bố cục), hoặc chuyển phần dữ liệu cố định vào hàm có `"use cache"`
- **Phòng tránh:** [Ghi nhớ] Đọc `node_modules/next/dist/docs/01-app/01-getting-started/08-caching.md` trước khi viết trang động
