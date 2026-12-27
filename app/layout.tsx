import type { Metadata } from "next";
import "@fontsource/roboto-slab/700.css";
import "@fontsource/jost/400.css";
import "@fontsource/jost/500.css";
import "@fontsource/jost/600.css";
import "@fontsource/jost/700.css";
import "./globals.css";

const base = (process.env.APP_URL ?? "").trim().replace(/\/+$/, "");
export const metadata: Metadata = {
  ...(/^https?:\/\//.test(base) ? { metadataBase: new URL(base) } : {}),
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
