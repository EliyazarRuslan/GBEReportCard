import type { Metadata } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import Image from 'next/image';
import Link from 'next/link';
import ChatWidget from '@/components/ChatWidget';
import { NavLinks } from '@/components/NavLinks';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-fraunces',
  display: 'swap',
  axes: ['opsz'],
});

export const metadata: Metadata = {
  title: 'Customer Report Card',
  description: 'Goldbell vehicle performance and benchmark dashboard',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`}>
      <body>
        <header className="no-print sticky top-0 z-30 border-b border-rule bg-[rgb(252_250_246/0.86)] backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1680px] items-center gap-4 px-4 sm:gap-6 sm:px-6 lg:px-10">
            <Link href="/" className="flex items-center gap-3" aria-label="Customer Report Card home">
              <Image src="/goldbell-logo.svg" alt="Goldbell" width={22} height={26} priority />
              <span className="figure whitespace-nowrap text-[17px] font-semibold text-ink max-sm:sr-only">Report Card</span>
            </Link>
            <span className="h-5 w-px bg-rule" aria-hidden />
            <NavLinks />
            <span className="ml-auto hidden text-xs text-ink-3 md:inline">Engineering Services · Maximo</span>
          </div>
          <div className="brass-rail" aria-hidden />
        </header>
        <main className="mx-auto max-w-[1680px] px-4 pb-24 pt-8 sm:px-6 lg:px-10">{children}</main>
        <ChatWidget />
      </body>
    </html>
  );
}
