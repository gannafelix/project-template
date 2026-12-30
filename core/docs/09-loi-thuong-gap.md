# Sổ tay lỗi thường gặp: {{TEN_DU_AN}}

> Mỗi lỗi đã gặp được ghi lại để **không lặp lại**. Người và AI agent đều phải tra trước khi sửa một lỗi.

## Tra lỗi

Mỗi lỗi một file: lỗi chung ở [loi/](./loi/), lỗi của stack ở `docs/stack/loi/`. Tìm đúng lỗi rồi mới đọc, không đọc cả sổ:

```bash
node scripts/so-loi.mjs EADDRINUSE        # từ khóa hoặc cả câu thông báo lỗi, có dấu hay không đều được
node scripts/so-loi.mjs W9                # theo mã
node scripts/so-loi.mjs                   # mục lục: mọi mã, triệu chứng, file
```

Lỗi nhắc trong code và tài liệu là `docs/09 W9` (lỗi chung) hoặc `docs/stack/loi-thuong-gap.md W9` (lỗi của stack). Hai sổ
đánh số riêng nên có thể trùng mã.

## Ghi lỗi

**Khi gặp một lỗi mới** (mất trên 10 phút, hoặc có thể tái diễn):

1. Tra trước xem đã có chưa. Chưa có thì thêm file `docs/loi/<MÃ>-<ten-ngan>.md`, mã là số kế tiếp của nhóm (bảng cuối trang):

   ```markdown
   # W9: <triệu chứng, chép nguyên thông báo lỗi để lần sau tra ra>

   - **Nguyên nhân:** …
   - **Cách sửa:** …
   - **Phòng tránh:** [Ghi nhớ] …
   ```

2. Ưu tiên cách phòng tránh **tự động**, theo thứ tự: quy tắc lint → test → hook hoặc script → cuối cùng mới là ghi chú bằng chữ.
3. Nếu là quy tắc chung, cập nhật thêm vào `docs/06` hoặc tài liệu quy chuẩn của stack.
4. Lỗi riêng của công nghệ (framework, database, thư viện) thì ghi vào `docs/stack/loi/`, cùng dạng. Nhóm mới thì thêm chữ cái mới vào bảng nhóm.
5. `node scripts/check-docs.mjs` (chạy trong CI) chặn file sai dạng và trùng mã. Hai nhánh cùng lấy một mã thì nhánh gộp sau đổi sang số kế tiếp.

**Đánh dấu mức độ phòng tránh:**

- [Tự động] = đã có công cụ tự động chặn
- [Ghi nhớ] = mới chỉ ghi chú, phải tự nhớ

Mục [Ghi nhớ] là ứng viên để nâng thành [Tự động] (thêm lint, test hoặc hook) khi rà soát dự án.

**Nâng cấp bài học (bắt buộc):** chữ trong sổ chỉ được đọc khi có người nhớ mở ra, còn máy thì chặn mọi lần.

- Mục [Ghi nhớ] **bị mắc lại lần thứ hai** (người hay agent) thì phải nâng ngay trong lần sửa đó: thành quy tắc lint có thông báo chỉ cách sửa, test, hook, hoặc deny rule trong `.claude/settings.json`. Không tự động được thì thêm một dòng ngắn vào `AGENTS.md` ("Không được làm" hoặc mục "Stack"; quy tắc chỉ đúng cho một vùng file thì vào `.claude/rules/`), vì `AGENTS.md` luôn nằm trong ngữ cảnh của agent còn sổ này thì không.
- Cùng một góp ý review lặp lại ở 3 PR trở lên thì biến thành quy tắc lint hoặc kiểm tra trong CI, không góp ý tay lần thứ tư.
- Nâng xong thì đổi nhãn mục đó thành [Tự động] và ghi công cụ chặn nó.

## Nhóm

| Mã  | Nhóm                      |
| --- | ------------------------- |
| W   | Môi trường Windows, shell |
| A   | Công cụ của AI agent      |
| G   | Git                       |
| D   | Dependabot và phụ thuộc   |
| C   | CI chập chờn              |

<!-- Thêm nhóm lỗi mới (riêng của stack, nghiệp vụ…) bên dưới. -->
