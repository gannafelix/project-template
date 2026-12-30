# R10: Lighthouse báo "thiếu meta description" dù curl thấy thẻ meta; bot AI không lấy được title

- **Nguyên nhân:** Next stream metadata xuống sau phần đầu HTML, chỉ đặt trong `<head>` cho vài bot đã biết
- **Cách sửa:** Đặt `htmlLimitedBots` cho mọi bot trong `next.config.ts`
- **Phòng tránh:** [Tự động] Test e2e "metadata nằm trong `<head>`"
