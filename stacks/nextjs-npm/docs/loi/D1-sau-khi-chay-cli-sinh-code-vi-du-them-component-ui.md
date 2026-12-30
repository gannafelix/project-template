# D1: Sau khi chạy CLI sinh code (ví dụ thêm component UI), file import `from "cn"` và một **package npm lạ tên `cn`** được tự cài

- **Nguyên nhân:** CLI hiểu nhầm alias của dự án (`@/lib/utils`)
- **Cách sửa:** Gỡ package lạ, sửa import về `@/lib/utils`
- **Phòng tránh:** [Ghi nhớ] Sau mỗi lần chạy CLI sinh code: xem `git diff package.json`, grep import lạ. Không chấp nhận dependency chưa kiểm tra
