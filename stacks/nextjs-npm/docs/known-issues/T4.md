# T4: Máy mới clone hoặc CI báo "Cannot find name 'PageProps'" ở typecheck, máy dev thì không

- **Nguyên nhân:** Helper kiểu route (`PageProps`, `LayoutProps`) do Next sinh vào `.next/` khi chạy `next dev`, `next build` hoặc `next typegen`; máy mới chưa có
- **Cách sửa:** Chạy `next typegen` trước `tsc --noEmit`
- **Phòng tránh:** [Tự động] Script `typecheck` chạy `next typegen` trước
