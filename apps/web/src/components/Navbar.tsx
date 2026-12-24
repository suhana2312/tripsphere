'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Compass, Menu, Moon, Sun, User, X } from 'lucide-react';
import { useTheme } from './Providers';

export function Navbar() {
  const { dark, toggle } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-heading text-xl font-bold text-primary">
          <Compass className="h-6 w-6 text-accent" />
          <span>TripSphere</span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium md:flex" aria-label="Primary Navigation">
          <Link href="/search" className="hover:text-primary">Explore Stays</Link>
          <Link href="/account" className="hover:text-primary">My Trips & Itinerary</Link>
          <Link href="/portals" className="hover:text-primary">Staff Portals</Link>
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggle}
            aria-label="Toggle color theme"
            className="rounded-lg border border-slate-200 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            {dark ? <Sun className="h-4 w-4 text-highlight" /> : <Moon className="h-4 w-4 text-secondary" />}
          </button>
          <Link
            href="/auth/login"
            className="hidden items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 sm:inline-flex"
          >
            <User className="h-4 w-4" />
            Sign In
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
            className="rounded-lg border border-slate-200 p-2 md:hidden dark:border-slate-700"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 md:hidden dark:border-slate-800 dark:bg-slate-950">
          <div className="flex flex-col gap-3 text-sm font-medium">
            <Link href="/search" onClick={() => setMobileOpen(false)}>Explore Stays</Link>
            <Link href="/account" onClick={() => setMobileOpen(false)}>My Trips & Itinerary</Link>
            <Link href="/portals" onClick={() => setMobileOpen(false)}>Staff Portals</Link>
            <Link href="/auth/login" onClick={() => setMobileOpen(false)} className="text-primary font-semibold">Sign In</Link>
          </div>
        </div>
      )}
    </header>
  );
}
