import type { Metadata } from "next";
import "./globals.css";
import "./widget-sizes.css";

export const metadata: Metadata = {
  title: "Oh My Ambient",
  description: "A customizable ambient display for macOS.",
  icons: {
    icon: "/favicon.png",
    shortcut: "/favicon.png",
    apple: "/app-icon.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
