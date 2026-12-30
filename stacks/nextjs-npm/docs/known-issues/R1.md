# R1: Lint báo "Calling setState synchronously within an effect"

- **Nguyên nhân:** Dùng `useActionState` rồi gọi `setOpen(false)` trong `useEffect`
- **Cách sửa:** Gọi action trong `startTransition`, xử lý kết quả ngay trong hàm đó
- **Phòng tránh:** [Tự động] `react-hooks/set-state-in-effect`
