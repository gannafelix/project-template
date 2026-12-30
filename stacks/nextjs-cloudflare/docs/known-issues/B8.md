# B8: Lỗi `The "string" argument must be of type string … Received an instance of Date`

- **Nguyên nhân:** Truyền `Date` vào `sql\`…\``thô; client tạo với`fetch_types: false` nên postgres.js không biết kiểu tham số
- **Cách sửa:** Truyền `date.toISOString()` kèm `::timestamptz`. Toán tử Drizzle (`gt(col, date)`) thì không bị
- **Phòng tránh:** [Ghi nhớ] Ưu tiên toán tử của Drizzle
