# B2: Kết quả đếm qua `leftJoin` có kiểu `number` nhưng giá trị thật là `NULL`

- **Nguyên nhân:** Drizzle không đánh dấu nullable cho cột của subquery được left join
- **Cách sửa:** `sql<number>\`coalesce(${x}, 0)::int\``
- **Phòng tránh:** [Ghi nhớ] Mọi phép đếm/tổng qua `leftJoin` phải `coalesce`
