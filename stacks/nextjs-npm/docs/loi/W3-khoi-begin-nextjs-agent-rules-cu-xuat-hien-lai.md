# W3: Khối `<!-- BEGIN:nextjs-agent-rules -->` cứ xuất hiện lại trong `AGENTS.md` sau mỗi lần `next dev`, dù đã xóa

- **Nguyên nhân:** `next dev` tự viết lại khối này
- **Cách sửa:** Giữ nguyên khối và commit cùng thay đổi
- **Phòng tránh:** [Ghi nhớ] Không xóa khối đó; nội dung của nó (đọc docs trong `node_modules/next/dist/docs/`) là quy tắc của stack
