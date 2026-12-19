import type { Metadata } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";

const font = Be_Vietnam_Pro({
  subsets: ["vietnamese", "latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Quản lý phòng Marketing",
  description: "Phần mềm quản lý phòng marketing: dự án, công việc, nội dung, chiến dịch, sự kiện và báo cáo.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={font.className}>
      <body>{children}</body>
    </html>
  );
}
