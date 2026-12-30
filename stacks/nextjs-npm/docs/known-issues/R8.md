# R8: Trang tràn ngang trên điện thoại

- **Nguyên nhân:** Hàng `overflow-x-auto` trong `<fieldset>` hoặc phần tử flex/grid: mặc định `min-width: min-content`
- **Cách sửa:** Thêm `min-w-0` cho phần tử cha
- **Phòng tránh:** [Tự động] Test e2e "trang không tràn ngang trên điện thoại"
