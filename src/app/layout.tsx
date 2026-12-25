import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const inter = Inter({ variable: "--font-app", subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "Здоровье",
  description: "Питание, вес, тренировки, замеры и анализы в одном месте",
  appleWebApp: { capable: true, title: "Здоровье", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#08080a",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Тема хранится в cookie: dark (по умолчанию), light или system.
  const saved = (await cookies()).get("theme")?.value;
  const theme = saved === "light" || saved === "system" ? saved : "dark";
  return (
    <html lang="ru" data-theme={theme} className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
