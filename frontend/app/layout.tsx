
import type { Metadata } from "next";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: {
    default: "CivicTrack | Community Issue Reporting",
    template: "%s | CivicTrack",
  },
  description:
    "CivicTrack is a community platform to report, track, and resolve local issues transparently.",
  applicationName: "CivicTrack",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        {children}
      </body>
    </html>
  );
}
