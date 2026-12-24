'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, CheckCircle2, Download, FileText } from 'lucide-react';
import { apiFetch, formatMoney } from '@/lib/api';

interface ReservationDetail {
  id: string;
  bookingReference: string;
  status: string;
  checkIn: string;
  checkOut: string;
  roomCount: number;
  guestsCount: number;
  totalAmountMinor: number;
  currency: string;
  property: { name: string; address?: string; destination?: { name: string; country: string }; cancellationPolicy?: { name: string; description: string } };
  roomType: { name: string; bedConfiguration?: string };
  guests: Array<{ fullName: string; email: string }>;
  payment?: { providerIntentId: string; status: string; amountMinor: number };
  quotation: {
    baseSubtotalMinor: number;
    weekendDeltaMinor: number;
    taxMinor: number;
    serviceFeeMinor: number;
    discountMinor: number;
    totalMinor: number;
  };
}

export default function BookingConfirmationPage() {
  const { id } = useParams<{ id: string }>();

  const { data: booking, isLoading, error } = useQuery({
    queryKey: ['booking-detail', id],
    queryFn: () => apiFetch<ReservationDetail>(`/reservations/${id}`),
  });

  const handleDownload = () => {
    if (!booking) return;
    const blob = new Blob([JSON.stringify(booking, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${booking.bookingReference}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <div className="mx-auto max-w-3xl p-8">Loading booking confirmation...</div>;
  if (error || !booking) {
    return (
      <div className="mx-auto max-w-3xl p-8 text-center">
        <p className="font-heading text-xl font-bold text-danger">Reservation Not Accessible</p>
        <p className="mt-2 text-sm text-slate-500">{error instanceof Error ? error.message : 'Not found'}</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <CheckCircle2 className="h-8 w-8 text-success" />
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-success">Booking {booking.status}</p>
            <h1 className="font-heading text-2xl font-extrabold">Reference: {booking.bookingReference}</h1>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-sm sm:grid-cols-2 dark:border-slate-800">
          <div>
            <p className="text-xs text-slate-500">Property & Room</p>
            <p className="font-bold">{booking.property.name}</p>
            <p className="text-xs text-slate-500">{booking.roomType.name} • {booking.roomCount} room(s)</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Stay Dates & Guests</p>
            <p className="font-bold">{booking.checkIn} → {booking.checkOut}</p>
            <p className="text-xs text-slate-500">{booking.guests[0]?.fullName} ({booking.guests[0]?.email})</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Payment Verification</p>
            <p className="font-bold">{booking.payment?.status || 'PENDING'}</p>
            <p className="font-mono text-xs text-slate-500">{booking.payment?.providerIntentId}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Cancellation Policy</p>
            <p className="font-bold">{booking.property.cancellationPolicy?.name}</p>
            <p className="text-xs text-slate-500">{booking.property.cancellationPolicy?.description}</p>
          </div>
        </div>

        <div className="mt-6 space-y-1.5 rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-800">
          <div className="flex justify-between"><span>Base Subtotal</span><span>{formatMoney(booking.quotation.baseSubtotalMinor)}</span></div>
          {booking.quotation.weekendDeltaMinor > 0 && (
            <div className="flex justify-between"><span>Weekend Adjustment</span><span>+{formatMoney(booking.quotation.weekendDeltaMinor)}</span></div>
          )}
          <div className="flex justify-between"><span>Taxes</span><span>{formatMoney(booking.quotation.taxMinor)}</span></div>
          <div className="flex justify-between"><span>Service Fee</span><span>{formatMoney(booking.quotation.serviceFeeMinor)}</span></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 font-extrabold text-primary dark:border-slate-700">
            <span>Total Paid</span>
            <span>{formatMoney(booking.totalAmountMinor)}</span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" onClick={handleDownload} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800">
            <Download className="h-4 w-4" /> Download Confirmation
          </button>
          <Link href="/account" className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">
            <CalendarDays className="h-4 w-4" /> View My Trips & Itinerary
          </Link>
          <Link href="/search" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-700">
            <FileText className="h-4 w-4" /> Book Another Stay
          </Link>
        </div>
      </div>
    </div>
  );
}
