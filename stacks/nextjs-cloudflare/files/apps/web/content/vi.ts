// ALL USER-FACING TEXT OF THE APP. Components do not hardcode text (ESLint blocks it), only use TEXT.<group>.<key>.
// - Group by screen/feature. Text with a changing number or name is written as a function.
// - Each group is its own constant: client components ("use client") import exactly the group they use (HOME_TEXT…),
//   not TEXT, so the bundler drops the other groups from the JS sent to the browser
//   (docs/stack/performance-standards.md).
import { BRAND } from "@app/core";

const META_TEXT = {
  title: BRAND.name,
  description: `${BRAND.name}: mô tả ngắn một câu về sản phẩm.`,
} as const;

export const HOME_TEXT = {
  heading: `Chào mừng đến ${BRAND.name}`,
  intro: "Dự án vừa dựng từ template. Đọc AGENTS.md trước khi bắt đầu.",
  samplePrice: (price: string) => `Giá mẫu: ${price}`,
} as const;

export const TEXT = {
  meta: META_TEXT,
  home: HOME_TEXT,
} as const;
