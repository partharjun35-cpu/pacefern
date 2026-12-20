import type { Metadata, Viewport } from "next";
import "@fontsource-variable/plus-jakarta-sans";
import "./globals.css";
import { Providers } from "@/components/providers";
import { themeInitScript } from "@/lib/theme";

const siteUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "").trim().replace(/\/+$/, "") || undefined;

export const metadata: Metadata = {
  metadataBase: siteUrl ? new URL(siteUrl) : undefined,
  title: {
    default: "Studyflow — Your AI-powered study workspace",
    template: "%s · Studyflow",
  },
  description:
    "Plan your timetable, prepare for exams, track progress and study smarter with an AI study assistant built for students.",
  applicationName: "Studyflow",
  openGraph: {
    title: "Studyflow — Your AI-powered study workspace",
    description:
      "Plan your timetable, prepare for exams, track progress and study smarter with an AI study assistant built for students.",
    type: "website",
    siteName: "Studyflow",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#08090d",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript() }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
