
import type { Metadata } from "next";
import "@/styles/globals.css";
// Shared styles load in one deterministic order across route transitions.
import "@/styles/components/badge.css";
import "@/styles/components/button.css";
import "@/styles/components/card.css";
import "@/styles/components/input.css";
import "@/styles/components/link.css";
import "@/styles/components/modal.css";
import "@/styles/components/notification-menu.css";
import "@/styles/components/state-blocks.css";
import "@/styles/components/table.css";
import "@/styles/layouts/dashboard.css";
import "@/styles/layouts/public-shell.css";
import "@/styles/layouts/sidebar.css";
import "@/styles/pages/admin.css";
import "@/styles/pages/auth.css";
import "@/styles/pages/home.css";
import "@/styles/pages/workspace.css";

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
