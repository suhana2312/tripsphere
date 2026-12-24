'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CalendarDays, Lock, MapPin, Plus, XCircle } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';

interface ReservationItem {
  id: string;
  bookingReference: string;
  status: string;
  checkIn: string;
  checkOut: string;
  totalAmountMinor: number;
  property: { name: string; destination?: { name: string }; cancellationPolicy?: { name: string; description: string } };
  refund?: { amountMinor: number; penaltyMinor: number; status: string };
}

interface Itinerary {
  id: string;
  title: string;
  items: Array<{ id: string; title: string; category: string; location?: string; startsAt: string }>;
}

export default function TravelerAccountPage() {
  const qc = useQueryClient();
  const [filterStatus, setFilterStatus] = useState<'ALL' | 'CONFIRMED' | 'CANCELLED' | 'PENDING_PAYMENT'>('ALL');
  const [cancelTarget, setCancelTarget] = useState<ReservationItem | null>(null);
  const [cancelReason, setCancelReason] = useState('Change of travel plans');
  const [newActivity, setNewActivity] = useState({ itineraryId: '', title: '', location: '', startsAt: '2027-04-11T10:00' });

  const { data: me, isLoading: authLoading, error: authError } = useQuery({
    queryKey: ['auth-me'],
    queryFn: () => apiFetch<{ id: string; email: string; fullName: string; roles: string[] }>('/auth/me'),
    retry: false,
  });

  const { data: reservations = [] } = useQuery({
    queryKey: ['my-reservations'],
    queryFn: () => apiFetch<ReservationItem[]>('/reservations'),
    enabled: Boolean(me),
  });

  const { data: itineraries = [] } = useQuery({
    queryKey: ['my-itineraries'],
    queryFn: () => apiFetch<Itinerary[]>('/itineraries'),
    enabled: Boolean(me),
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ['my-notifications'],
    queryFn: () => apiFetch<Array<{ id: string; subject: string; body: string; status: string }>>('/notifications'),
    enabled: Boolean(me),
  });

  if (authLoading) return <div className="mx-auto max-w-6xl p-8">Verifying session...</div>;

  if (authError || !me) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Lock className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-3 font-heading text-2xl font-bold">Sign In Required</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
          Your traveler account, bookings, and itinerary are protected. Please sign in to continue.
        </p>
        <Link href="/auth/login?next=/account" className="mt-5 inline-block rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white">
          Sign In
        </Link>
      </div>
    );
  }

  const filtered = reservations.filter((r) => filterStatus === 'ALL' || r.status === filterStatus);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    await apiFetch(`/reservations/${cancelTarget.id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason: cancelReason }),
    });
    setCancelTarget(null);
    qc.invalidateQueries({ queryKey: ['my-reservations'] });
    qc.invalidateQueries({ queryKey: ['my-notifications'] });
  };

  const handleAddActivity = async (e: React.FormEvent, itineraryId: string) => {
    e.preventDefault();
    if (!newActivity.title.trim()) return;
    await apiFetch('/itineraries', {
      method: 'POST',
      body: JSON.stringify({
        itineraryId,
        title: newActivity.title,
        category: 'ACTIVITY',
        location: newActivity.location,
        startsAt: new Date(newActivity.startsAt).toISOString(),
      }),
    });
    setNewActivity({ itineraryId: '', title: '', location: '', startsAt: '2027-04-11T10:00' });
    qc.invalidateQueries({ queryKey: ['my-itineraries'] });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-extrabold">Welcome, {me.fullName}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-300">{me.email} • Authenticated Traveler Account</p>
        </div>
        <div className="flex gap-2">
          {(['ALL', 'CONFIRMED', 'PENDING_PAYMENT', 'CANCELLED'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setFilterStatus(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${filterStatus === s ? 'bg-primary text-white' : 'border border-slate-200 dark:border-slate-700'}`}
            >
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>

      {/* Reservations */}
      <section>
        <h2 className="font-heading text-xl font-bold">My Reservations ({filtered.length})</h2>
        <div className="mt-4 space-y-3">
          {filtered.map((r) => (
            <div key={r.id} className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900">
              <div>
                <Link href={`/booking/${r.id}`} className="font-mono text-xs font-bold text-primary hover:underline">
                  {r.bookingReference}
                </Link>
                <span className="ml-2 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-slate-800">{r.status}</span>
                <h3 className="mt-1 font-heading font-bold">{r.property.name}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-300">
                  {r.property.destination?.name} • {r.checkIn.slice(0, 10)} → {r.checkOut.slice(0, 10)}
                </p>
                {r.refund && (
                  <p className="mt-1 text-xs font-semibold text-success">
                    Refund {r.refund.status}: {formatMoney(r.refund.amountMinor)} (Penalty: {formatMoney(r.refund.penaltyMinor)})
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold">{formatMoney(r.totalAmountMinor)}</span>
                <Link href={`/booking/${r.id}`} className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold dark:border-slate-700">
                  Details
                </Link>
                {(r.status === 'CONFIRMED' || r.status === 'PENDING_PAYMENT') && (
                  <button
                    type="button"
                    onClick={() => setCancelTarget(r)}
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

      {cancelTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 dark:bg-slate-900">
            <h3 className="font-heading text-lg font-bold">Confirm Booking Cancellation</h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-300">
              Booking {cancelTarget.bookingReference} • Policy: {cancelTarget.property.cancellationPolicy?.name}
            </p>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              {cancelTarget.property.cancellationPolicy?.description}
            </p>
            <label className="mt-4 block text-xs font-semibold">
              Cancellation Reason
              <input value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950" />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="rounded-lg border px-4 py-2 text-xs font-semibold">Keep Booking</button>
              <button type="button" onClick={confirmCancel} className="rounded-lg bg-danger px-4 py-2 text-xs font-semibold text-white">Confirm Cancel & Refund</button>
            </div>
          </div>
        </div>
      )}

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
              <form onSubmit={(e) => handleAddActivity(e, itin.id)} className="mt-4 flex flex-wrap gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                <input
                  placeholder="Add activity..."
                  value={newActivity.title}
                  onChange={(e) => setNewActivity({ ...newActivity, itineraryId: itin.id, title: e.target.value })}
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <input
                  placeholder="Location"
                  value={newActivity.location}
                  onChange={(e) => setNewActivity({ ...newActivity, location: e.target.value })}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
                />
                <button type="submit" className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white">
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </form>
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
              <p className="font-semibold">{n.subject} <span className="ml-2 text-xs text-primary">[{n.status}]</span></p>
              <p className="text-xs text-slate-500 dark:text-slate-300">{n.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
