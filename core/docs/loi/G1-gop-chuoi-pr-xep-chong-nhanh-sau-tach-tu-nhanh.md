# G1: Gộp chuỗi PR xếp chồng (nhánh sau tách từ nhánh trước) bằng squash thì PR sau mang lại commit của PR trước, xung đột liên tục

- **Nguyên nhân:** Squash tạo commit mới, lịch sử nhánh sau không còn khớp
- **Cách sửa:** Gộp từ dưới lên bằng **merge commit**: đổi base PR kế tiếp sang `staging` rồi gộp
- **Phòng tránh:** [Ghi nhớ] `docs/11` mục 2. Tránh để chuỗi dài: gộp sau vài PR
