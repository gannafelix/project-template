# D5: CI báo _"Unable to resolve action"_ hoặc chạy nhầm code ở bước `uses: …@<sha>`

- **Nguyên nhân:** SHA của action do AI tự gõ hoặc nhớ lại, không có thật (hoặc trỏ sang commit khác với phiên bản ghi ở chú thích)
- **Cách sửa:** Lấy SHA thật: `gh api repos/<owner>/<action>/commits/<tag> --jq .sha`, ghi kèm chú thích `# vX.Y.Z`
- **Phòng tránh:** [Ghi nhớ] **Không bao giờ gõ SHA từ trí nhớ.** Chép từ CI của stack (đã kiểm) hoặc tra bằng `gh api`; Dependabot tự cập nhật về sau
