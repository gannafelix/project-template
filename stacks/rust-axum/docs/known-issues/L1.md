# L1: File deploy chạy lỗi trên Linux dù đúng nội dung: script báo `/bin/sh^M: bad interpreter`, systemd hay Caddy đọc sai dòng, `.env` có giá trị dính `\r`

- **Nguyên nhân:** Clone hoặc sửa trên Windows với `core.autocrlf=true`, file có kết thúc dòng CRLF
- **Cách sửa:** Đổi file sang LF (`dos2unix` hoặc lưu lại bằng editor với LF), commit lại
- **Phòng tránh:** [Tự động] `.gitattributes` có `* text=auto eol=lf`: Git luôn checkout LF, trên mọi máy
