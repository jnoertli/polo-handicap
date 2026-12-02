/** @type {import('next').NextConfig} */
const nextConfig = {
  // PDF/Word-Leser nicht bündeln, sondern zur Laufzeit aus node_modules laden
  serverExternalPackages: ["pdfjs-dist", "mammoth", "exceljs"],
};
export default nextConfig;
