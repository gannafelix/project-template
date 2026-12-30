# C3: Test giới hạn theo thời gian lúc qua lúc hỏng

- **Nguyên nhân:** Bộ đếm theo cửa sổ cố định; request vắt qua ranh giới cửa sổ được thêm hạn mức
- **Cách sửa:** Kiểm tra kết quả theo khoảng thay vì so bằng đúng một số
- **Phòng tránh:** [Ghi nhớ] Test bộ giới hạn theo thời gian thì kiểm tra theo khoảng
