# B10: `column "created_at" must appear in the GROUP BY clause` dù đã `groupBy` đúng biểu thức

- **Nguyên nhân:** Múi giờ truyền dạng tham số: SELECT thành `$1`, GROUP BY thành `$4`, Postgres coi là hai biểu thức khác
- **Cách sửa:** Hằng số trong code viết bằng `sql.raw("'Asia/Ho_Chi_Minh'")` (không bao giờ `sql.raw` với dữ liệu người dùng)
- **Phòng tránh:** [Ghi nhớ] Biểu thức dùng ở cả SELECT và GROUP BY không được chứa tham số
