import type { Metadata } from "next";
import { Inter, Cormorant_Garamond, Cardo, Alex_Brush, Imperial_Script } from "next/font/google";
import "./globals.css";

// Admin UI
const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

// Guest pages, matched to the invitation:
// Cormorant Garamond (headings + body), Cardo (addresses),
// Alex Brush (couple names)
// and Imperial Script, the closest free script to Slight (flowing lines).
const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-display",
});
const cardo = Cardo({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-address",
});
const alexBrush = Alex_Brush({ subsets: ["latin"], weight: "400", variable: "--font-couple" });
const imperialScript = Imperial_Script({ subsets: ["latin"], weight: "400", variable: "--font-script" });

export const metadata: Metadata = {
  title: "Wedding RSVP",
  description: "Celebrate love with us",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const fontVariables = [inter, cormorant, cardo, alexBrush, imperialScript]
    .map((font) => font.variable)
    .join(" ");

  return (
    <html lang="en" className={fontVariables}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
