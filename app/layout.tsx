import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Global Polo Handicap Database",
  description: "Polo-Handicaps aller nationalen Komitees an einem Ort.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="min-h-screen bg-white text-slate-900 antialiased">{children}</body>
    </html>
  );
}
