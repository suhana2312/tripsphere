'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarDays, MapPin, XCircle } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';

interface ReservationItem {
  id: string;
  bookingReference: string;
  status: string;
  checkIn: string;
  checkOut: string;
  totalAmountMinor: number;
  property: { name: string; destination: { name: string } };
  refunds: Array<{ amountMinor: number; status: string }>;
}

interface Itinerary {
  id: string;
  title: string;
  items: Array<{ id: string; title: string; category: string; location?: string; startsAt: string; notes?: string }>;
}

export default function TravelerAccountPage() {
  const qc = useQueryClient();

  const { data: reservations = [] } = useQuery({
    queryKey: ['my-reservations'],
    queryFn: () => apiFetch<ReservationItem[]>('/reservations'),
  });

  const { data: itineraries = [] } = useQuery({
    queryKey: ['my-itineraries'],
    queryFn: () => apiFetch<Itinerary[]>('/itineraries'),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ['my-notifications'],
    queryFn: () => apiFetch<Array<{ id: string; subject: string; body: string; status: string }>>('/notifications'),
  });

  const handleCancel = async (id: string) => {
    await apiFetch(`/reservations/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Traveler requested cancellation via account portal' }),
    });
    qc.invalidateQueries({ queryKey: ['my-reservations'] });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
      <h1 className="font-heading text-3xl font-extrabold">Traveler Account & Itinerary</h1>

      {/* Reservations */}
      <section>
        <h2 className="font-heading text-xl font-bold">My Reservations</h2>
        <div className="mt-4 space-y-3">
          {reservations.map((r) => (
            <div key={r.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
              <div>
                <span className="font-mono text-xs font-bold text-primary">{r.bookingReference}</span>
                <span className="ml-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-slate-800">{r.status}</span>
                <h3 className="mt-1 font-heading font-bold">{r.property.name}</h3>
                <p className="text-xs text-slate-500">
                  {r.property.destination.name} • {r.checkIn.slice(0, 10)} → {r.checkOut.slice(0, 10)}
                </p>
                {r.refunds[0] && (
                  <p className="mt-1 text-xs font-semibold text-success">
                    Refund {r.refunds[0].status}: {formatMoney(r.refunds[0].amountMinor)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-4">
                <span className="font-bold">{formatMoney(r.totalAmountMinor)}</span>
                {r.status === 'CONFIRMED' && (
                  <button
                    type="button"
                    onClick={() => handleCancel(r.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-danger hover:bg-red-50"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Cancel
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Chronological Itinerary */}
      <section>
        <h2 className="flex items-center gap-2 font-heading text-xl font-bold">
          <CalendarDays className="h-5 w-5 text-accent" /> Chronological Travel Timeline
        </h2>
        <div className="mt-4 space-y-6">
          {itineraries.map((itin) => (
            <div key={itin.id} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-heading text-lg font-bold">{itin.title}</h3>
              <ol className="mt-4 space-y-4 border-l-2 border-primary/30 pl-4">
                {itin.items.map((item) => (
                  <li key={item.id}>
                    <span className="text-xs font-bold text-primary">{new Date(item.startsAt).toLocaleString()} • {item.category}</span>
                    <p className="font-semibold">{item.title}</p>
                    {item.location && <p className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3 w-3" /> {item.location}</p>}
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* Notifications */}
      <section>
        <h2 className="flex items-center gap-2 font-heading text-xl font-bold">
          <Bell className="h-5 w-5 text-highlight" /> Notification Center
        </h2>
        <div className="mt-3 space-y-2">
          {notifications.map((n) => (
            <div key={n.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm dark:border-slate-800 dark:bg-slate-900">
              <p className="font-semibold">{n.subject}</p>
              <p className="text-xs text-slate-500">{n.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
