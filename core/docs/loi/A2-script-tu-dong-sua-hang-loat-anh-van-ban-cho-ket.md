# A2: Script tự động sửa hàng loạt (ảnh, văn bản) cho kết quả sai ở vài chỗ dù log báo thành công

- **Nguyên nhân:** Script dựa vào heuristic; log không cho thấy kết quả thật
- **Cách sửa:** Thu hẹp phạm vi xử lý theo từng trường hợp, chạy lại
- **Phòng tránh:** [Ghi nhớ] Chạy chế độ thử (không ghi) trước, rồi **xem từng kết quả** chứ không chỉ đọc log. Script luôn đọc từ bản gốc để chạy lại không bị sửa chồng
