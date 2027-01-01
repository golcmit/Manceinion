import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Manceinion — Hogwarts Archives",
  description:
    "複数人の創作者が安全にキャラクター設定・学年度・タイムラインを共有管理できるアーカイブ基盤",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="antialiased selection:bg-gold/30 selection:text-foreground">
        {children}
      </body>
    </html>
  );
}
