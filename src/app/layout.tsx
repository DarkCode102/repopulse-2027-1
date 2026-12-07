import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RepoPulse 2027.1 — GitHub Repo Analyzer & LLM Connector",
  description:
    "Analyze GitHub repository usefulness, system clone compatibility, damaged/error files, recent file diffs, and connect any LLM.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">
        {children}
      </body>
    </html>
  );
}
