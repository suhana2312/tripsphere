'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Building2, Sparkles, Tag } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { SearchBar } from '@/components/SearchBar';

interface Destination {
  id: string;
  name: string;
  slug: string;
  country: string;
  imageUrl: string;
  isPopular: boolean;
}

interface Property {
  id: string;
  name: string;
  slug: string;
  category: string;
  demoRating: string;
  isFeatured: boolean;
  destination: { name: string; country: string };
  images: Array<{ url: string; altText: string }>;
  roomTypes: Array<{ baseRateMinor: number }>;
  ratePlans: Array<{ name: string; discountPercent: string }>;
}

const CATEGORIES = ['HOTEL', 'RESORT', 'BOUTIQUE', 'APARTMENT', 'VILLA', 'ECO_LODGE'];

export default function HomePage() {
  const { data: destinations = [] } = useQuery({
    queryKey: ['destinations'],
    queryFn: () => apiFetch<Destination[]>('/destinations'),
  });

  const { data: properties = [] } = useQuery({
    queryKey: ['featured-properties'],
    queryFn: () => apiFetch<Property[]>('/properties?limit=8'),
  });

  return (
    <div>
      {/* Hero */}
      <section
        className="relative flex min-h-[480px] items-center justify-center bg-cover bg-center px-4 py-16 text-white"
        style={{
          backgroundImage:
            'linear-gradient(rgba(15, 23, 42, 0.62), rgba(15, 23, 42, 0.72)), url("https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1800&q=80")',
        }}
      >
        <div className="mx-auto w-full max-w-6xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/20 px-3 py-1 text-xs font-semibold text-teal-200 ring-1 ring-teal-400/30">
            <Sparkles className="h-3.5 w-3.5" /> Real-time Physical Room Inventory & Transparent Pricing
          </span>
          <h1 className="mt-4 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
            Find Your Next Sanctuary Across the Globe
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-200 sm:text-base">
            Compare verified room types, lock 10-minute inventory holds, and manage your chronological itinerary.
          </p>
          <div className="mt-8">
            <SearchBar />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-14 px-4 pt-12 sm:px-6">
        {/* Popular Destinations */}
        <section>
          <h2 className="font-heading text-2xl font-bold">Popular Destinations</h2>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {destinations.filter((d) => d.isPopular).slice(0, 8).map((dest) => (
              <Link
                key={dest.id}
                href={`/search?destination=${encodeURIComponent(dest.name)}`}
                className="group relative overflow-hidden rounded-2xl shadow-sm ring-1 ring-slate-200 dark:ring-slate-800"
              >
                <img src={dest.imageUrl} alt={dest.name} className="h-44 w-full object-cover transition duration-300 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                <div className="absolute bottom-3 left-3 text-white">
                  <p className="font-heading font-bold">{dest.name}</p>
                  <p className="text-xs text-slate-200">{dest.country}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Accommodation Categories */}
        <section>
          <h2 className="font-heading text-2xl font-bold">Browse by Category</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat}
                href={`/search?category=${cat}`}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm font-semibold transition hover:border-primary hover:text-primary dark:border-slate-800 dark:bg-slate-900"
              >
                <Building2 className="h-4 w-4 text-accent" />
                {cat.replace('_', ' ')}
              </Link>
            ))}
          </div>
        </section>

        {/* Featured Properties & Seasonal Offers */}
        <section>
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-2xl font-bold">Featured Properties & Seasonal Offers</h2>
            <Link href="/search" className="text-sm font-semibold text-primary hover:underline">View all</Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {properties.map((prop) => (
              <Link
                key={prop.id}
                href={`/properties/${prop.slug}`}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="relative">
                  <img
                    src={prop.images[0]?.url || 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=800&q=80'}
                    alt={prop.name}
                    className="h-44 w-full object-cover"
                  />
                  {prop.ratePlans[0] && (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-highlight px-2.5 py-1 text-xs font-bold text-white">
                      <Tag className="h-3 w-3" /> {prop.ratePlans[0].discountPercent}% Seasonal Offer
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <p className="text-xs font-semibold text-accent">{prop.destination.name}, {prop.destination.country}</p>
                  <h3 className="mt-1 truncate font-heading font-bold">{prop.name}</h3>
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span className="font-bold text-primary">
                      {prop.roomTypes[0] ? `${formatMoney(prop.roomTypes[0].baseRateMinor)}/night` : 'View rates'}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">
                      Demo {prop.demoRating}★
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
