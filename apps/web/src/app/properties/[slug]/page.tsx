'use client';

import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { BedDouble, CheckCircle2, MapPin, ShieldCheck, Users } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';

interface RoomType {
  id: string;
  name: string;
  description: string;
  maxOccupancy: number;
  bedConfiguration: string;
  sizeSqm: number;
  baseRateMinor: number;
  physicalRooms: Array<{ id: string }>;
}

interface PropertyDetail {
  id: string;
  name: string;
  description: string;
  address: string;
  checkInTime: string;
  checkOutTime: string;
  destination: { name: string; country: string };
  cancellationPolicy: { name: string; description: string };
  images: Array<{ id: string; url: string; altText: string }>;
  amenities: Array<{ amenity: { id: string; name: string } }>;
  roomTypes: RoomType[];
}

export default function PropertyDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [checkIn, setCheckIn] = useState('2027-02-10');
  const [checkOut, setCheckOut] = useState('2027-02-13');
  const [guests, setGuests] = useState(2);
  const [holdingId, setHoldingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data: property, isLoading } = useQuery({
    queryKey: ['property', slug],
    queryFn: () => apiFetch<PropertyDetail>(`/properties/${slug}`),
  });

  const handleReserveRoom = async (roomTypeId: string) => {
    setErrorMsg(null);
    setHoldingId(roomTypeId);
    try {
      const result = await apiFetch<{ hold: { id: string } }>('/holds', {
        method: 'POST',
        body: JSON.stringify({ roomTypeId, checkIn, checkOut, roomCount: 1, guests }),
      });
      router.push(`/checkout/${result.hold.id}`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Please sign in first to hold a room.');
      setHoldingId(null);
    }
  };

  if (isLoading || !property) {
    return <div className="mx-auto max-w-6xl p-8">Loading property details...</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-1 text-sm font-semibold text-accent">
            <MapPin className="h-4 w-4" /> {property.destination.name}, {property.destination.country}
          </p>
          <h1 className="mt-1 font-heading text-3xl font-extrabold">{property.name}</h1>
          <p className="mt-1 text-sm text-slate-500">{property.address}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
          <p className="font-semibold text-primary">{property.cancellationPolicy.name}</p>
          <p className="text-slate-500">Check-in {property.checkInTime} • Check-out {property.checkOutTime}</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {property.images.map((img) => (
          <img key={img.id} src={img.url} alt={img.altText} className="h-64 w-full rounded-2xl object-cover" />
        ))}
      </div>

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
            <h2 className="font-heading text-xl font-bold">Available Room Types & Comparison</h2>
            {errorMsg && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-danger">
                {errorMsg}
              </div>
            )}
            <div className="mt-4 space-y-4">
              {property.roomTypes.map((rt) => (
                <div key={rt.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
                  <div>
                    <h3 className="font-heading text-lg font-bold">{rt.name}</h3>
                    <p className="mt-1 text-xs text-slate-500">{rt.description}</p>
                    <div className="mt-2 flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1"><BedDouble className="h-3.5 w-3.5 text-primary" /> {rt.bedConfiguration}</span>
                      <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5 text-primary" /> Up to {rt.maxOccupancy} guests</span>
                      <span>{rt.sizeSqm} m²</span>
                      <span>{rt.physicalRooms.length} physical rooms</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-extrabold text-primary">{formatMoney(rt.baseRateMinor)}</p>
                    <p className="text-xs text-slate-500">per night (excl. taxes)</p>
                    <button
                      type="button"
                      disabled={holdingId === rt.id || rt.physicalRooms.length === 0}
                      onClick={() => handleReserveRoom(rt.id)}
                      className="mt-3 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                      {holdingId === rt.id ? 'Creating Hold...' : 'Hold & Reserve'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 h-fit dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-heading font-bold">Select Stay Dates</h3>
          <div className="mt-4 space-y-3 text-sm">
            <label className="block">
              <span className="text-xs font-semibold text-slate-500">Check-in</span>
              <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-500">Check-out</span>
              <input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            </label>
            <label className="block">
              <span className="text-xs font-semibold text-slate-500">Guests</span>
              <input type="number" min={1} max={10} value={guests} onChange={(e) => setGuests(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
            </label>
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
