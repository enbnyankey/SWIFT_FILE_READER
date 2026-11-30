import { Poppins } from "next/font/google";
import "./globals.css";
import AppShell from './components/AppShell';
import AppToaster from './components/AppToaster';

// The app's typeface (globals.css: --font-sans / --font-mono -> var(--font-poppins)).
// Next downloads it at build time and serves it from this site, so browsers need no internet.
// Weights: the ones the pages use - normal, medium, semibold, bold.
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata = {
  title: "MX File Monitoring & Print",
  description: "Upload, process, print, and send email notifications for MX files",
};

export default function RootLayout({ children }) {
  return (
    // The font variable goes on <html>: globals.css resolves --font-sans from it at :root.
    <html lang="en" suppressHydrationWarning className={poppins.variable}>
      <body
        suppressHydrationWarning
        className="antialiased"
      >
        <AppShell>{children}</AppShell>
        <AppToaster />
      </body>
    </html>
  );
}
