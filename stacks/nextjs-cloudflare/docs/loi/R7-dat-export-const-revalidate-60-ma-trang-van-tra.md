# R7: Đặt `export const revalidate = 60` mà trang vẫn trả `cache-control: no-store`

- **Nguyên nhân:** vinext chỉ cache route động (`[slug]`) khi có `generateStaticParams`; đọc `searchParams` làm trang thành động
- **Cách sửa:** Thêm `generateStaticParams` trả `[]` (render khi có người mở rồi cache, build không cần DB). Trang cần cache thì không đọc `searchParams`
- **Phòng tránh:** [Ghi nhớ] Sau khi thêm ISR, kiểm `curl -sI` thấy `s-maxage`
