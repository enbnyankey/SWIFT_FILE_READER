import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AppShell from './components/AppShell';
import AppToaster from './components/AppToaster';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "MX File Monitoring & Print",
  description: "Upload, process, print, and send email notifications for MX files",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <AppShell>{children}</AppShell>
        <AppToaster />
      </body>
    </html>
  );
}
