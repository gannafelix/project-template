# R15: Trang tràn ngang dù không thấy phần tử nào thò ra

- **Nguyên nhân:** Nhãn `sr-only` (`position: absolute`) trong hàng cuộn ngang không có `position`: lấy khối chứa ở tổ tiên xa, thoát vùng cắt
- **Cách sửa:** Cho ô bọc nhãn `relative`
- **Phòng tránh:** [Tự động] Test e2e "trang không tràn ngang trên điện thoại"; tìm thủ phạm bằng phần tử có `getBoundingClientRect().right` lớn nhất
