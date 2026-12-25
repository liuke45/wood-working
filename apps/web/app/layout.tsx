import type { ReactNode } from "react";
import "./styles.css";
import "./mu-v2.css";
import "./workspace.css";
export const metadata = {
  title: "木序 MU XU · 日常木作",
  description: "从家里的真实尺寸出发，探索自然、实用的实木家具。",
};
export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
