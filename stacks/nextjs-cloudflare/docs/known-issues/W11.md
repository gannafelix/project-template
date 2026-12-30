# W11: Dev server không bật: _"Failed to load url /features/... Does the file exist?"_ (file có thật)

- **Nguyên nhân:** `cloudflare.config.ts` và `worker/index.ts` cùng import một module của app; config và Vite của worker phân giải đường dẫn khác nhau
- **Cách sửa:** Không import code của app trong `cloudflare.config.ts`; ghi giá trị trực tiếp, chú thích trỏ tới nơi dùng chung
- **Phòng tránh:** [Ghi nhớ] `cloudflare.config.ts` chỉ chứa hằng số và cấu hình. Hằng số cần ở cả runtime thì để hai nơi, chú thích "PHẢI khớp" ở cả hai
