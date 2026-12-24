'use client';

import { Suspense, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { BedDouble, CheckCircle2, ChevronRight, Maximize2, MapPin, ShieldCheck, Users, X } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';
import { PropertyMap } from '@/components/PropertyMap';

function addDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

interface RoomType {
  id: string;
  name: string;
  description: string;
  maxOccupancy: number;
  bedConfiguration: string;
  sizeSqm: number;
  baseRateMinor: number;
  availableCount?: number;
  physicalRooms: Array<{ id: string }>;
}

interface PropertyDetail {
  id: string;
  name: string;
  slug: string;
  description: string;
  address: string;
  latitude: string;
  longitude: string;
  checkInTime: string;
  checkOutTime: string;
  destination: { name: string; country: string };
  cancellationPolicy: { name: string; description: string };
  images: Array<{ id: string; url: string; altText: string }>;
  amenities: Array<{ amenity: { id: string; name: string } }>;
  roomTypes: RoomType[];
}

function PropertyDetailContent() {
  const { slug } = useParams<{ slug: string }>();
  const sp = useSearchParams();
  const router = useRouter();

  const [checkIn, setCheckIn] = useState(sp.get('checkIn') || addDays(7));
  const [checkOut, setCheckOut] = useState(sp.get('checkOut') || addDays(10));
  const [guests, setGuests] = useState(Number(sp.get('guests') || 2));
  const [roomCount, setRoomCount] = useState(Number(sp.get('rooms') || 1));
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const { data: property, isLoading } = useQuery({
    queryKey: ['property', slug, checkIn, checkOut],
    queryFn: () =>
      apiFetch<PropertyDetail>(`/properties/${slug}?checkIn=${encodeURIComponent(checkIn)}&checkOut=${encodeURIComponent(checkOut)}`),
  });

  const handleReserveRoom = async (roomTypeId: string) => {
    setErrorMsg(null);
    if (checkIn < today) {
      setErrorMsg('Check-in date cannot be in the past.');
      return;
    }
    if (checkOut <= checkIn) {
      setErrorMsg('Check-out date must be strictly after check-in date.');
      return;
    }
    setHoldingId(roomTypeId);
    try {
      const result = await apiFetch<{ holdId: string }>('/holds', {
        method: 'POST',
        body: JSON.stringify({ roomTypeId, checkIn, checkOut, roomCount, guests }),
      });
      router.push(`/checkout/${result.holdId}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to create hold.';
      if (msg.toLowerCase().includes('authentication')) {
        router.push(`/auth/login?next=${encodeURIComponent(`/properties/${slug}?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}&rooms=${roomCount}`)}`);
        return;
      }
      setErrorMsg(msg);
      setHoldingId(null);
    }
  };

  if (isLoading || !property) {
    return <div className="mx-auto max-w-6xl p-8">Loading property details...</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-300">
        <Link href="/" className="hover:text-primary">Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <Link href={`/search?destination=${encodeURIComponent(property.destination.name)}&checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}&rooms=${roomCount}`} className="hover:text-primary">
          {property.destination.name}
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="font-semibold text-slate-900 dark:text-white">{property.name}</span>
      </nav>

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-1 text-sm font-semibold text-accent">
            <MapPin className="h-4 w-4" /> {property.destination.name}, {property.destination.country}
          </p>
          <h1 className="mt-1 font-heading text-3xl font-extrabold">{property.name}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">{property.address}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="font-semibold text-primary">{property.cancellationPolicy.name}</p>
          <p className="text-slate-500 dark:text-slate-300">Check-in {property.checkInTime} • Check-out {property.checkOutTime}</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {property.images.map((img) => (
          <button
            key={img.id}
            type="button"
            onClick={() => setLightboxUrl(img.url)}
            className="group relative overflow-hidden rounded-2xl text-left"
          >
            <img src={img.url} alt={img.altText} className="h-64 w-full object-cover transition group-hover:scale-105" />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-lg bg-slate-950/75 px-2.5 py-1 text-xs font-semibold text-white">
              <Maximize2 className="h-3.5 w-3.5" /> Fullscreen
            </span>
          </button>
        ))}
      </div>

      {lightboxUrl && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 p-4">
          <button type="button" onClick={() => setLightboxUrl(null)} aria-label="Close gallery" className="absolute right-6 top-6 rounded-full bg-white p-2 text-slate-900">
            <X className="h-5 w-5" />
          </button>
          <img src={lightboxUrl} alt="Property fullscreen" className="max-h-[85vh] max-w-full rounded-2xl object-contain" />
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <section>
            <h2 className="font-heading text-xl font-bold">About this property</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{property.description}</p>
          </section>

          <section>
            <h2 className="font-heading text-xl font-bold">Amenities</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {property.amenities.map(({ amenity }) => (
                <span key={amenity.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium dark:bg-slate-800">
                  <CheckCircle2 className="h-3.5 w-3.5 text-success" /> {amenity.name}
                </span>
              ))}
            </div>
          </section>

          <section>
            <h2 className="font-heading text-xl font-bold">Date-Specific Room Availability</h2>
            {errorMsg && (
              <div role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-danger">
                {errorMsg}
              </div>
            )}
            <div className="mt-4 space-y-4">
              {property.roomTypes.map((rt) => {
                const avail = rt.availableCount ?? rt.physicalRooms.length;
                const canFit = avail >= roomCount && guests <= rt.maxOccupancy * roomCount;
                return (
                  <div key={rt.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
                    <div>
                      <h3 className="font-heading text-lg font-bold">{rt.name}</h3>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">{rt.description}</p>
                      <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
                        <span className="inline-flex items-center gap-1"><BedDouble className="h-3.5 w-3.5 text-primary" /> {rt.bedConfiguration}</span>
                        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-primary" /> Max {rt.maxOccupancy}/room</span>
                        <span>{rt.sizeSqm} m²</span>
                        <span className={avail >= roomCount ? 'font-bold text-success' : 'font-bold text-danger'}>
                          {avail} available for selected dates
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-extrabold text-primary">{formatMoney(rt.baseRateMinor)}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-300">per room / night</p>
                      <button
                        type="button"
                        disabled={holdingId === rt.id || !canFit}
                        onClick={() => handleReserveRoom(rt.id)}
                        className="mt-3 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                      >
                        {holdingId === rt.id ? 'Creating Hold...' : !canFit ? 'Unavailable / Over Capacity' : `Hold ${roomCount} Room(s)`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section>
            <h2 className="mb-3 font-heading text-xl font-bold">Location Map</h2>
            <PropertyMap properties={[property]} />
          </section>
        </div>

        <aside className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-5 h-fit dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-heading font-bold">Stay Configuration</h3>
          <div className="mt-4 space-y-3 text-sm">
            <label className="block">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">Check-in</span>
              <input type="date" min={today} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:[color-scheme:dark]" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">Check-out</span>
              <input type="date" min={checkIn} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950 dark:[color-scheme:dark]" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">Guests</span>
                <input type="number" min={1} max={40} value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-300">Rooms</span>
                <input type="number" min={1} max={10} value={roomCount} onChange={(e) => setRoomCount(Math.max(1, Number(e.target.value) || 1))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
              </label>
            </div>
          </div>
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-success" />
            <span>{property.cancellationPolicy.description}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function PropertyDetailPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading property...</div>}>
      <PropertyDetailContent />
    </Suspense>
  );
}
