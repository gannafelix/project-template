# B3: `percentile_cont` hoặc `sum` trả về chuỗi

- **Nguyên nhân:** Postgres trả `numeric`, driver chuyển thành chuỗi
- **Cách sửa:** Ép kiểu trong SQL: `::float8` hoặc `::int`
- **Phòng tránh:** [Ghi nhớ]
