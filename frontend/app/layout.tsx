import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Speak2Score",
  description: "Подготовка к ЕГЭ",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <body>{children}</body> 
    </html>
  );
}