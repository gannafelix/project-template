# B6: Sau khi đổi biểu thức cột generated, tìm kiếm chậm hẳn

- **Nguyên nhân:** drizzle-kit sinh `DROP COLUMN` + `ADD COLUMN`; drop cột kéo theo index trên cột, và drizzle-kit **không** tạo lại
- **Cách sửa:** Thêm tay `CREATE INDEX …` vào file migration ngay sau `ADD COLUMN`
- **Phòng tránh:** [Ghi nhớ] Đổi cột generated thì đọc kỹ SQL sinh ra, kiểm `pg_indexes` sau khi migrate
