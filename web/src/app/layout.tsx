import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import { StudioProvider } from "@/context/StudioContext";
import "./globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "studio-ai · AI Art & Photography Studio",
  description:
    "Phòng tối nhiếp ảnh AI chuyên nghiệp: xử lý hàng loạt, 13 phong cách nghệ thuật, biểu đồ Tone Curve, Color Mixer HSL và hậu kì chuẩn Lightroom.",
  applicationName: "studio-ai",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "studio AI",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
  themeColor: "#0B0C0E",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="bg-[#0B0C0E] text-[#F5F7FA] antialiased selection:bg-[#F5A623] selection:text-[#0B0C0E]">
        <StudioProvider>{children}</StudioProvider>
      </body>
    </html>
  );
}
