import type { Metadata } from "next";
import "@fontsource/quicksand/700.css";
import "@fontsource/roboto-slab/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "HandicAPP – by Standing Rock",
  description: "Every official handicap of a polo player, worldwide.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de">
      <body className="min-h-screen text-slate-900 antialiased">{children}</body>
    </html>
  );
}
