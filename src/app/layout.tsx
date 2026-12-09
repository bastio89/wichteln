import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import Link from "next/link";
import { FxProvider } from "@/components/fx/FxProvider";
import { FxToggles } from "@/components/fx/FxToggles";
import { Snowfall } from "@/components/fx/Snowfall";
import { Logo } from "@/components/ui/Logo";
import { ServiceWorker } from "@/components/ServiceWorker";
import "./globals.css";

export const dynamic = "force-dynamic";

const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["400", "600", "700", "800"] });

export const metadata: Metadata = {
  title: { default: "Wichtelwerk", template: "%s · Wichtelwerk" },
  description: "Wichteln mit Familie und Freunden – mit Rubbellos, Live-Show, Wunschlisten und großer Auflösung.",
  applicationName: "Wichtelwerk",
  appleWebApp: { capable: true, title: "Wichtelwerk", statusBarStyle: "black-translucent" },
  icons: { icon: "/icon.svg", apple: "/icons/apple-touch-icon.png" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0b1a36",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="de" className={`${fredoka.variable} ${nunito.variable}`}>
      <body className="antialiased">
        <FxProvider>
          <Snowfall />
          <div className="safe-area relative z-10 flex min-h-dvh flex-col">
            <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 pt-4 pb-2 sm:px-6 print:hidden">
              <Logo />
              <div className="flex items-center gap-2">
                <FxToggles />
                <Link href="/konto" className="btn btn-ghost-dark btn-sm">
                  Konto
                </Link>
              </div>
            </header>
            <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 sm:px-6">{children}</main>
            <footer className="px-6 pb-6 text-center text-xs leading-relaxed text-on-dark/50 print:hidden">
              <span className="block sm:inline">Wichtelwerk · mit ❤️ und viel Glühwein gebaut</span>{" "}
              <span className="block sm:inline">von Sebastian Oczachowski</span>
            </footer>
          </div>
        </FxProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
