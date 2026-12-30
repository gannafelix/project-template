# R13: Test e2e giả IP bằng `extraHTTPHeaders: { "cf-connecting-ip": … }` thì widget chống bot của bên thứ ba từ chối

- **Nguyên nhân:** Header gắn vào MỌI request, kể cả request tới dịch vụ bên thứ ba, vốn từ chối header này do client tự đặt
- **Cách sửa:** Chỉ gắn header cho request tới trang mình bằng `context.route` lọc theo origin
- **Phòng tránh:** [Ghi nhớ] Giả header trong e2e thì lọc theo origin
