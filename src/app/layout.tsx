import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Percetakan Monitoring Sistem", template: "%s | Percetakan Monitoring Sistem" },
  description: "Sistem monitoring order, budget, dan nota percetakan",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">{children}</body>
    </html>
  );
}
