# T1: `FormEvent` bị báo deprecated

- **Nguyên nhân:** React 19 không còn kiểu này
- **Cách sửa:** Dùng `<form action={fn}>` nhận `FormData`
- **Phòng tránh:** [Tự động] `no-deprecated`
