'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Clock, CreditCard, ShieldAlert } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';

interface HoldDetail {
  id: string;
  status: string;
  expiresAt: string;
  checkIn: string;
  checkOut: string;
  roomType: { name: string; property: { name: string } };
  quotation: {
    baseSubtotalMinor: number;
    taxMinor: number;
    serviceFeeMinor: number;
    discountMinor: number;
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
  const [error, setError] = useState<string | null>(null);

  const { data: hold, isLoading } = useQuery({
    queryKey: ['hold', holdId],
    queryFn: () => apiFetch<HoldDetail>(`/holds/${holdId}`),
  });

  useEffect(() => {
    if (!hold?.expiresAt) return;
    const timer = setInterval(() => {
      const diff = Math.max(0, Math.floor((new Date(hold.expiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    }, 1000);
    return () => clearInterval(timer);
  }, [hold?.expiresAt]);

  const handleConfirmSandboxBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (secondsLeft <= 0) {
      setError('Inventory hold has expired. Please check availability again.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const reservation = await apiFetch<{ id: string; bookingReference: string }>('/reservations', {
        method: 'POST',
        headers: { 'Idempotency-Key': `res-${holdId}` },
        body: JSON.stringify({
          holdId,
          guests: [{ fullName: guestName, email: guestEmail, isPrimary: true }],
        }),
      });
      await apiFetch('/payments/intent', {
        method: 'POST',
        body: JSON.stringify({ reservationId: reservation.id }),
      });
      router.push('/account');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
      setSubmitting(false);
    }
  };

  if (isLoading || !hold) return <div className="mx-auto max-w-4xl p-8">Loading checkout...</div>;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const expired = secondsLeft <= 0 || hold.status !== 'ACTIVE';

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className={`flex items-center justify-between rounded-2xl p-4 text-sm font-semibold ${expired ? 'bg-red-50 text-danger' : 'bg-blue-50 text-primary'}`}>
        <span className="flex items-center gap-2">
          {expired ? <ShieldAlert className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
          {expired ? 'Inventory Hold Expired — Please search availability again' : 'Temporary Inventory Hold Active'}
        </span>
        {!expired && (
          <span className="font-mono text-base font-bold">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </span>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
        <form onSubmit={handleConfirmSandboxBooking} className="md:col-span-2 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h1 className="font-heading text-2xl font-bold">Guest Details & Sandbox Payment</h1>
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}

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
              <CreditCard className="h-4 w-4 text-primary" /> Stripe Sandbox Mode (No Real Card Charged)
            </p>
            <p className="mt-1">Creates a PENDING_PAYMENT reservation and initializes a sandbox PaymentIntent.</p>
          </div>

          <button
            type="submit"
            disabled={expired || submitting}
            className="w-full rounded-xl bg-primary py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? 'Processing...' : 'Create Reservation & Sandbox Payment'}
          </button>
        </form>

        <aside className="rounded-2xl border border-slate-200 bg-white p-5 h-fit dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-heading font-bold">{hold.roomType.property.name}</h2>
          <p className="text-xs text-slate-500">{hold.roomType.name}</p>
          <div className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <div className="flex justify-between"><span>Base Subtotal</span><span>{formatMoney(hold.quotation.baseSubtotalMinor)}</span></div>
            <div className="flex justify-between text-success"><span>Discounts</span><span>-{formatMoney(hold.quotation.discountMinor)}</span></div>
            <div className="flex justify-between"><span>Taxes</span><span>{formatMoney(hold.quotation.taxMinor)}</span></div>
            <div className="flex justify-between"><span>Service Fee</span><span>{formatMoney(hold.quotation.serviceFeeMinor)}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-extrabold text-primary dark:border-slate-800">
              <span>Total</span>
              <span>{formatMoney(hold.quotation.totalMinor)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
