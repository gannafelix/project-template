# W7: Sau khi format toàn bộ, `git blame` chỉ còn thấy commit format

- **Nguyên nhân:** Commit format đổi gần như mọi dòng
- **Cách sửa:** Thêm hash commit đó vào `.git-blame-ignore-revs` (GitHub tự đọc); ở máy: `git config blame.ignoreRevsFile .git-blame-ignore-revs`
- **Phòng tránh:** [Ghi nhớ] Áp quy chuẩn lên dự án có sẵn: format toàn bộ trong **một commit riêng** rồi ghi vào file này
