# T4: `dotnet format --verify-no-changes` đỏ trên CI nhưng xanh ở máy

- **Nguyên nhân:** Thường do xuống dòng CRLF: file tạo trước khi có `.gitattributes` vẫn CRLF trong index
- **Cách sửa:** `git add --renormalize .` rồi commit
- **Phòng tránh:** [Tự động] `.gitattributes` của lõi ép LF
