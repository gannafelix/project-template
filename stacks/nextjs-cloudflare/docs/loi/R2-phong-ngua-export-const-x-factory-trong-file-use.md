# R2: (Phòng ngừa) `export const x = factory()` trong file `"use server"`

- **Nguyên nhân:** File `"use server"` chỉ được export hàm async khai báo trực tiếp
- **Cách sửa:** Mỗi action là một `export async function`, gọi vào helper chung
- **Phòng tránh:** [Ghi nhớ]
