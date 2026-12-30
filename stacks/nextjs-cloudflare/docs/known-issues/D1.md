# D1: Sau `shadcn add`, component import `from "cn"` và một **package npm lạ tên `cn`** được tự cài

- **Nguyên nhân:** CLI của shadcn hiểu nhầm alias `@/lib/utils` trong dự án vinext
- **Cách sửa:** Gỡ package `cn`, đổi import thành `@/lib/utils`
- **Phòng tránh:** [Ghi nhớ] Sau mỗi lần chạy CLI sinh code: xem `git diff package.json`, grep `from "cn"`. Không chấp nhận dependency lạ chưa kiểm tra
