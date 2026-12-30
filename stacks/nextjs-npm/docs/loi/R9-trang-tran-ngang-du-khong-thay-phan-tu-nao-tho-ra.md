# R9: Trang tràn ngang dù không thấy phần tử nào thò ra

- **Nguyên nhân:** Nhãn `sr-only` (`position: absolute`) trong hàng cuộn ngang không có cha `relative`: thoát vùng cắt
- **Cách sửa:** Cho ô bọc nhãn `relative`
- **Phòng tránh:** [Tự động] Test e2e tràn ngang; tìm thủ phạm bằng phần tử có `getBoundingClientRect().right` lớn nhất
