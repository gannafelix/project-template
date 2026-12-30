# R12: Test rate limit chạy riêng đếm đúng N, chạy cả bộ đếm nhiều hơn

- **Nguyên nhân:** Binding Rate Limiting đếm theo cửa sổ cố định 60 giây; request vắt qua ranh giới phút được thêm hạn mức
- **Cách sửa:** Gửi request đồng thời, kiểm khoảng [hạn mức, 2 × hạn mức]
- **Phòng tránh:** [Ghi nhớ] Test giới hạn theo thời gian thì kiểm theo khoảng
