# T2: `String(form.get("x"))` bị báo lỗi

- **Nguyên nhân:** `form.get` có thể trả về `File`
- **Cách sửa:** Hàm `readText(form, key)` kiểm tra `typeof === "string"`
- **Phòng tránh:** [Tự động] `no-base-to-string`
