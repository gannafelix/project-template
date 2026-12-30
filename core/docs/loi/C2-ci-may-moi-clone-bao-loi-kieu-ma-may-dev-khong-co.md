# C2: CI (máy mới clone) báo lỗi kiểu mà máy dev không có

- **Nguyên nhân:** File kiểu tự sinh nằm trong `.gitignore`; CI chạy lint trước khi sinh
- **Cách sửa:** Chạy bước sinh kiểu trước lint trong `commands.check` và CI
- **Phòng tránh:** [Tự động] `commands.check` tự sinh trước. [Ghi nhớ] Trước lần đẩy đầu: xóa thư mục tự sinh (`.next`, `target`…) rồi chạy `commands.check` như máy mới clone
