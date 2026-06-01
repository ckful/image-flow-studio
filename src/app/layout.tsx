import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Image Flow Studio",
  description: "私人工作流式 AI 生图工作台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
