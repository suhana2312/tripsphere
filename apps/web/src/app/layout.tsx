import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { Providers } from '@/components/Providers';
import { Navbar } from '@/components/Navbar';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta' });

export const metadata: Metadata = {
  title: 'TripSphere — Travel Search, Hotel Inventory & Reservation Platform',
  description: 'Discover curated stays, real-time room inventory, and transparent pricing.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <Providers>
          <Navbar />
          <main>{children}</main>
          <footer className="mt-20 border-t border-slate-200 bg-secondary py-10 text-slate-300 dark:border-slate-800">
            <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:flex-row sm:px-6">
              <div>
                <p className="font-heading text-lg font-bold text-white">TripSphere</p>
                <p className="mt-1 text-xs text-slate-400">
                  Educational Travel Search & Reservation Platform. Synthetic demonstration data & sandbox payments only.
                </p>
              </div>
              <div className="flex gap-6 text-xs">
                <a href="/search" className="hover:text-white">Search</a>
                <a href="/account" className="hover:text-white">Traveler Account</a>
                <a href="/portals" className="hover:text-white">Staff Portals</a>
              </div>
            </div>
          </footer>
        </Providers>
      </body>
    </html>
  );
}
