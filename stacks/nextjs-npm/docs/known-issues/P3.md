# P3: Giả header bằng `extraHTTPHeaders` thì dịch vụ bên thứ ba (widget, bản đồ) từ chối request

- **Nguyên nhân:** Header gắn vào MỌI request, kể cả request ra ngoài
- **Cách sửa:** Chỉ gắn header cho request tới trang mình bằng `context.route` lọc theo origin
- **Phòng tránh:** [Ghi nhớ] Giả header trong e2e thì lọc theo origin
