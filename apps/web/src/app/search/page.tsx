'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { List, Map as MapIcon, SlidersHorizontal, XCircle } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { SearchBar } from '@/components/SearchBar';

interface PropertyItem {
  id: string;
  name: string;
  slug: string;
  category: string;
  demoRating: string;
  latitude: string;
  longitude: string;
  destination: { name: string; country: string };
  images: Array<{ url: string }>;
  roomTypes: Array<{ baseRateMinor: number }>;
  cancellationPolicy: { name: string };
}

function SearchContent() {
  const sp = useSearchParams();
  const router = useRouter();
  const destination = sp.get('destination') || '';
  const category = sp.get('category') || '';
  const minRating = sp.get('minRating') || '';
  const page = Number(sp.get('page') || 1);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const queryStr = new URLSearchParams({
    ...(destination ? { destination } : {}),
    ...(category ? { category } : {}),
    ...(minRating ? { minRating } : {}),
    page: String(page),
    limit: '12',
  }).toString();

  const { data: properties = [], isLoading } = useQuery({
    queryKey: ['search-properties', queryStr],
    queryFn: () => apiFetch<PropertyItem[]>(`/properties?${queryStr}`),
  });

  const updateFilter = (key: string, val: string) => {
    const next = new URLSearchParams(sp.toString());
    if (val) next.set(key, val);
    else next.delete(key);
    next.set('page', '1');
    router.push(`/search?${next.toString()}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <SearchBar initialDestination={destination} />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
            <SlidersHorizontal className="h-4 w-4 text-primary" /> Filters:
          </span>
          <select
            aria-label="Filter by category"
            value={category}
            onChange={(e) => updateFilter('category', e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Categories</option>
            <option value="HOTEL">Hotel</option>
            <option value="RESORT">Resort</option>
            <option value="BOUTIQUE">Boutique</option>
            <option value="APARTMENT">Apartment</option>
            <option value="VILLA">Villa</option>
            <option value="ECO_LODGE">Eco Lodge</option>
          </select>

          <select
            aria-label="Minimum rating"
            value={minRating}
            onChange={(e) => updateFilter('minRating', e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">Any Demo Rating</option>
            <option value="4.5">4.5★ & up (Demo)</option>
            <option value="4.0">4.0★ & up (Demo)</option>
          </select>

          {(destination || category || minRating) && (
            <button
              type="button"
              onClick={() => router.push('/search')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-danger hover:underline"
            >
              <XCircle className="h-3.5 w-3.5" /> Clear All Filters
            </button>
          )}
        </div>

        <div className="flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${viewMode === 'list' ? 'bg-primary text-white' : ''}`}
          >
            <List className="h-3.5 w-3.5" /> List
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold ${viewMode === 'map' ? 'bg-primary text-white' : ''}`}
          >
            <MapIcon className="h-3.5 w-3.5" /> Map
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-slate-300 p-10 text-center">
          <p className="font-heading text-lg font-bold">No properties match your filters</p>
          <p className="mt-1 text-sm text-slate-500">Try clearing filters or choosing another destination.</p>
        </div>
      ) : viewMode === 'map' ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-primary">OpenStreetMap Coordinates View ({properties.length} properties)</p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {properties.map((p) => (
              <Link key={p.id} href={`/properties/${p.slug}`} className="rounded-xl border border-slate-200 p-3 hover:border-primary dark:border-slate-700">
                <p className="font-bold">{p.name}</p>
                <p className="text-xs text-slate-500">{p.destination.name} • {Number(p.latitude).toFixed(3)}, {Number(p.longitude).toFixed(3)}</p>
                <p className="mt-1 text-xs font-semibold text-primary">{p.roomTypes[0] ? formatMoney(p.roomTypes[0].baseRateMinor) : ''}/night</p>
              </Link>
            ))}
          </div>
          <p className="mt-4 text-xs text-slate-400">Map attribution: © OpenStreetMap contributors</p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {properties.map((p) => (
            <Link
              key={p.id}
              href={`/properties/${p.slug}`}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
            >
              <img src={p.images[0]?.url || ''} alt={p.name} className="h-44 w-full object-cover" />
              <div className="p-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{p.destination.name}, {p.destination.country}</span>
                  <span>{p.cancellationPolicy?.name}</span>
                </div>
                <h2 className="mt-1 font-heading text-lg font-bold">{p.name}</h2>
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-bold text-primary">
                    {p.roomTypes[0] ? `${formatMoney(p.roomTypes[0].baseRateMinor)}/night` : 'N/A'}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">
                    Demo {p.demoRating}★
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading search...</div>}>
      <SearchContent />
    </Suspense>
  );
}
