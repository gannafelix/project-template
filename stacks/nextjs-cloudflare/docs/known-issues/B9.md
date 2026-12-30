# B9: `Failed query: … coalesce("n", 0)` khi join hai subquery đếm

- **Nguyên nhân:** Hai subquery cùng đặt `count().as("n")`; Drizzle viết cột subquery chỉ bằng tên, Postgres báo cột mơ hồ
- **Cách sửa:** Đặt tên cột đếm khác nhau cho từng subquery
- **Phòng tránh:** [Ghi nhớ]
