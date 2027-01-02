import type { Metadata } from "next";
import {
  Courier_Prime,
  Libre_Baskerville,
  Shippori_Mincho,
  UnifrakturMaguntia,
} from "next/font/google";
import "./globals.css";

const libreBaskerville = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-libre-baskerville",
  display: "swap",
});

const shipporiMincho = Shippori_Mincho({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-shippori-mincho",
  display: "swap",
});

const unifrakturMaguntia = UnifrakturMaguntia({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-blackletter",
  display: "swap",
});

const courierPrime = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-courier-prime",
  display: "swap",
});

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
    <html
      lang="ja"
      className={`${libreBaskerville.variable} ${shipporiMincho.variable} ${unifrakturMaguntia.variable} ${courierPrime.variable}`}
    >
      <body className="font-sans antialiased selection:bg-foreground/20 selection:text-foreground">
        {children}
      </body>
    </html>
  );
}
