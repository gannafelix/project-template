# D1: PR cập nhật phiên bản của Dependabot đỏ ngay ở bước cài đặt với lockfile cố định (lockfile lệch)

- **Nguyên nhân:** Dependabot sửa file khai báo nhưng không sinh đúng lockfile của trình quản lý gói; tách theo thư mục nên cùng một gói thành nhiều PR lệch nhau
- **Cách sửa:** Không gộp PR của Dependabot. Gom các bản nâng vào một nhánh của mình, cài lại, kiểm thử; PR của Dependabot tự đóng khi `staging` đã có phiên bản mới
- **Phòng tránh:** [Tự động] CI cài với lockfile cố định nên PR sai đỏ ngay. Cấu hình Dependabot gom cùng một gói ở mọi thư mục vào một PR
