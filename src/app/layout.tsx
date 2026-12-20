import type { Metadata } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "NitroClash | Play Free • Arcade Combat Racing",
  description:
    "Race through Skull Pass or fight for survival in Dust City. Play NitroClash free on your phone or desktop.",
  metadataBase: new URL("https://nitroclash.net"),
  openGraph: {
    title: "NitroClash | Play Free • Arcade Combat Racing",
    description:
      "Race through Skull Pass or fight for survival in Dust City. Play NitroClash free on your phone or desktop.",
    url: "https://nitroclash.net",
    siteName: "NitroClash",
    images: [
      {
        url: "/arena/havoc.webp",
        width: 1860,
        height: 846,
        alt: "NitroClash Banner",
      },
    ],
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "NitroClash | Play Free • Arcade Combat Racing",
    description:
      "Race through Skull Pass or fight for survival in Dust City. Play NitroClash free on your phone or desktop.",
    creator: "@nitroclashnet",
    images: ["/arena/havoc.webp"],
  },
  icons: {
    icon: "/img/favicon.jpeg",
    shortcut: "/img/favicon.jpeg",
    apple: "/img/favicon.jpeg",
  },
  manifest: "/manifest.json",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className={`antialiased bg-black text-white`}>{children}</body>
    </html>
  );
}
