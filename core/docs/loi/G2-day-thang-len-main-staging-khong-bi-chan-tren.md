# G2: Đẩy thẳng lên `main`/`staging` không bị chặn trên GitHub

- **Nguyên nhân:** Repo private gói GitHub Free không có branch protection hay rulesets (API trả 403)
- **Cách sửa:** Hook `pre-push` từ chối push lên `main`/`staging`
- **Phòng tránh:** [Tự động] Hook `pre-push`, nhưng chỉ có tác dụng trên máy đã cài hook. Muốn chặn thật trên server thì nâng gói GitHub
