import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kudumbam — Interactive Family Tree",
  description:
    "Explore how you are related to everyone in your family with editable Tamil kinship labels and clean in-law branches.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
