import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BilikQal — Kadr öyrətmə və bilik saxlama sistemi",
  description:
    "Restoran və xidmət şirkətləri üçün videodan AI təlimat, test, bacarıq cədvəli və 30/60/90 gün adaptasiya sistemi.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="az">
      <body className="antialiased">{children}</body>
    </html>
  );
}
