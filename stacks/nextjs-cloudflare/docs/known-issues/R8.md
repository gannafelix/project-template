# R8: Trang tràn ngang trên điện thoại

- **Nguyên nhân:** Hàng `overflow-x-auto` trong `<fieldset>`: fieldset mặc định `min-width: min-content`
- **Cách sửa:** Thêm `min-w-0` cho fieldset (hoặc cha flex/grid)
- **Phòng tránh:** [Tự động] Tự soát bằng ảnh chụp 390px
