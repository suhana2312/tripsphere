'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Clock, CreditCard, ShieldAlert, XCircle } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';

interface HoldDetail {
  id: string;
  status: string;
  expiresAt: string;
  checkIn: string;
  checkOut: string;
  roomCount: number;
  guests: number;
  roomType: { name: string; property: { name: string; cancellationPolicy: { name: string; description: string } } };
  quotation: {
    id: string;
    ruleVersion: string;
    baseSubtotalMinor: number;
    seasonalDeltaMinor: number;
    weekendDeltaMinor: number;
    occupancyDeltaMinor: number;
    extraGuestMinor: number;
    discountMinor: number;
    taxMinor: number;
    serviceFeeMinor: number;
    totalMinor: number;
    currency: string;
  };
}

export default function CheckoutPage() {
  const { holdId } = useParams<{ holdId: string }>();
  const router = useRouter();
  const [guestName, setGuestName] = useState('Maya Lin');
  const [guestEmail, setGuestEmail] = useState('traveler@tripsphere.local');
  const [secondsLeft, setSecondsLeft] = useState<number>(600);
  const [submitting, setSubmitting] = useState(false);
  const [pendingReservationId, setPendingReservationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: hold, isLoading, error: loadError } = useQuery({
    queryKey: ['hold', holdId],
    queryFn: () => apiFetch<HoldDetail>(`/holds/${holdId}`),
    retry: false,
  });

  useEffect(() => {
    if (!hold?.expiresAt) return;
    const updateTimer = () => {
      const diff = Math.max(0, Math.floor((new Date(hold.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [hold?.expiresAt]);

  const handleCheckout = async (outcome: 'succeeded' | 'failed') => {
    if (secondsLeft <= 0) {
      setError('Inventory hold has expired. Please check availability again.');
      return;
    }
    if (!guestName.trim() || !guestEmail.includes('@')) {
      setError('Please enter a valid primary guest name and email.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      let reservationId = pendingReservationId;
      if (!reservationId) {
        const reservation = await apiFetch<{ id: string }>('/reservations', {
          method: 'POST',
          body: JSON.stringify({
            holdId,
            guests: [{ fullName: guestName.trim(), email: guestEmail.trim(), isPrimary: true }],
          }),
        });
        reservationId = reservation.id;
        setPendingReservationId(reservationId);
      }

      await apiFetch('/payments/intent', {
        method: 'POST',
        body: JSON.stringify({ reservationId, outcome }),
      });
      router.push(`/booking/${reservationId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment processing failed.');
      setSubmitting(false);
    }
  };

  if (loadError) {
    return (
      <div className="mx-auto max-w-2xl p-8 text-center">
        <p className="font-heading text-xl font-bold text-danger">Unable to Load Inventory Hold</p>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{loadError instanceof Error ? loadError.message : 'Unauthorized or expired hold.'}</p>
        <Link href="/search" className="mt-4 inline-block rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-white">Return to Search</Link>
      </div>
    );
  }

  if (isLoading || !hold) return <div className="mx-auto max-w-4xl p-8">Loading authoritative hold & quotation...</div>;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const expired = secondsLeft <= 0 || hold.status !== 'ACTIVE';
  const q = hold.quotation;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-4 flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-300">
        <span className="text-primary">1. Stay Review</span> →
        <span className="text-primary">2. Guest Details</span> →
        <span className="text-primary">3. Sandbox Payment</span> →
        <span>4. Confirmation</span>
      </div>

      <div className={`flex items-center justify-between rounded-2xl p-4 text-sm font-semibold ${expired ? 'bg-red-50 text-danger' : secondsLeft < 120 ? 'bg-orange-50 text-highlight' : 'bg-blue-50 text-primary'}`}>
        <span className="flex items-center gap-2">
          {expired ? <ShieldAlert className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
          {expired ? 'Inventory Hold Expired — Please search availability again' : 'Opaque Server-Synchronized Inventory Hold Active'}
        </span>
        {!expired && (
          <span className="font-mono text-base font-bold">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </span>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
        <div className="md:col-span-2 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="font-heading text-2xl font-bold">Guest Details & Payment Simulator</h1>
          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-danger">
              {error}
            </div>
          )}

          <label className="block text-sm">
            <span className="font-semibold">Primary Guest Full Name</span>
            <input required value={guestName} onChange={(e) => setGuestName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Confirmation Email</span>
            <input required type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          </label>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <p className="flex items-center gap-2 font-bold text-slate-800 dark:text-white">
              <CreditCard className="h-4 w-4 text-primary" /> Local Payment Simulator / Stripe Test Mode (No Real Card Charged)
            </p>
            <p className="mt-1">
              If a payment attempt fails, your inventory hold remains active until the timer reaches 00:00 so you can retry payment safely.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={expired || submitting}
              onClick={() => handleCheckout('succeeded')}
              className="flex-1 rounded-xl bg-primary py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Processing...' : pendingReservationId ? `Retry Payment ${formatMoney(q.totalMinor)}` : `Pay ${formatMoney(q.totalMinor)} (Sandbox Success)`}
            </button>
            <button
              type="button"
              disabled={expired || submitting}
              onClick={() => handleCheckout('failed')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-300 px-4 py-3 text-sm font-semibold text-danger hover:bg-red-50 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" /> Simulate Payment Failure
            </button>
          </div>

          {expired && (
            <Link href="/search" className="inline-block rounded-xl bg-secondary px-4 py-2 text-xs font-semibold text-white">
              Check Availability Again
            </Link>
          )}
        </div>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 h-fit dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-heading font-bold">{hold.roomType.property.name}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-300">{hold.roomType.name}</p>
          <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
            {hold.checkIn} → {hold.checkOut} • {hold.roomCount} room(s) • {hold.guests} guest(s)
          </p>
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <div className="flex justify-between"><span>Base Subtotal</span><span>{formatMoney(q.baseSubtotalMinor, q.currency)}</span></div>
            {q.weekendDeltaMinor > 0 && (
              <div className="flex justify-between"><span>Weekend Adjustment (1.15×)</span><span>+{formatMoney(q.weekendDeltaMinor, q.currency)}</span></div>
            )}
            {q.seasonalDeltaMinor > 0 && (
              <div className="flex justify-between"><span>Seasonal Adjustment</span><span>+{formatMoney(q.seasonalDeltaMinor, q.currency)}</span></div>
            )}
            {q.occupancyDeltaMinor > 0 && (
              <div className="flex justify-between"><span>Occupancy Surge</span><span>+{formatMoney(q.occupancyDeltaMinor, q.currency)}</span></div>
            )}
            {q.extraGuestMinor > 0 && (
              <div className="flex justify-between"><span>Extra Guest Fee</span><span>+{formatMoney(q.extraGuestMinor, q.currency)}</span></div>
            )}
            {q.discountMinor > 0 && (
              <div className="flex justify-between text-success"><span>Discounts</span><span>-{formatMoney(q.discountMinor, q.currency)}</span></div>
            )}
            <div className="flex justify-between"><span>Taxes (12%)</span><span>{formatMoney(q.taxMinor, q.currency)}</span></div>
            <div className="flex justify-between"><span>Service Fee</span><span>{formatMoney(q.serviceFeeMinor, q.currency)}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-extrabold text-primary dark:border-slate-800">
              <span>Total</span>
              <span>{formatMoney(q.totalMinor, q.currency)}</span>
            </div>
          </div>
          <p className="mt-3 text-[11px] text-slate-400">
            Quote {q.id} • Rule {q.ruleVersion} • {hold.roomType.property.cancellationPolicy.name}
          </p>
        </aside>
      </div>
    </div>
  );
}
