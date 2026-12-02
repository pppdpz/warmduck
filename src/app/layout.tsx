import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/react";
import "./globals.css";

export const metadata: Metadata = {
  title: "WarmDuck 暖鸭 · 雅思口语爆改与专属闪卡",
  description:
    "免登录开练，支持中英夹杂输入，一键把你的雅思表达升级到 7.5+ 并沉淀专属记忆闪卡。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
