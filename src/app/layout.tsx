import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import "../styles.css";
import "../views/repo-styles.css";
import "../views/feedback.css";

const DEFAULT_TITLE = "Archee Anything · Let anyone build anything.";
const DEFAULT_DESCRIPTION =
  "Open mechanical engineering platform: mechanisms, design calculations, 2D/3D drawings, multi-physics simulation, manufacturability, and real-world builds.";

export const metadata: Metadata = {
  metadataBase: new URL("https://anything.archee.studio"),
  title: {
    default: DEFAULT_TITLE,
    template: "%s",
  },
  description: DEFAULT_DESCRIPTION,
  openGraph: {
    title: DEFAULT_TITLE,
    type: "website",
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  icons: {
    icon: [{ url: "/favicon.svg?v=7", type: "image/svg+xml" }],
  },
  alternates: {
    canonical: "https://anything.archee.studio/",
  },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: "#f5f4f0",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <head>
        <meta name="cf-beacon-token" content="" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
