# R9: Lighthouse báo "thiếu meta description" dù curl thấy thẻ meta; bot AI không lấy được title

- **Nguyên nhân:** vinext (như Next 15.2+) stream metadata xuống cuối `<body>`, chỉ đặt trong `<head>` cho vài bot
- **Cách sửa:** `htmlLimitedBots: /.*/` trong `next.config.ts`
- **Phòng tránh:** [Tự động] Test e2e "metadata nằm trong <head>"
