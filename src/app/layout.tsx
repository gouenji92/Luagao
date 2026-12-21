import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { SiteShell } from "@/components/SiteShell";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["vietnamese", "latin"],
  weight: ["500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Luagao ST25 Đồng Tiến — Cảm biến, AI & Truy xuất 'Hạt gạo tôi trồng'",
  description:
    "Hệ thống phần mềm, dữ liệu cảm biến, ảnh và AI hỗ trợ quyết định có cán bộ duyệt trong sản xuất lúa ST25 gắn với mô hình truy xuất 'Hạt gạo tôi trồng' tại xã Đồng Tiến, tỉnh Hà Tĩnh.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icons/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1B5E20",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${beVietnamPro.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen flex flex-col">
        {process.env.LUAGAO_LOCAL === "1" && process.env.STATIC_EXPORT !== "1"
          ? <main className="monitor-grid-bg min-h-screen">{children}</main>
          : <SiteShell>{children}</SiteShell>}
      </body>
    </html>
  );
}
