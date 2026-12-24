'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, MapPin, Search, Users } from 'lucide-react';

function addDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function SearchBar({
  initialDestination = '',
  initialCheckIn,
  initialCheckOut,
  initialGuests = 2,
  initialRooms = 1,
}: {
  initialDestination?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  initialGuests?: number;
  initialRooms?: number;
}) {
  const router = useRouter();
  const [destination, setDestination] = useState(initialDestination);
  const [checkIn, setCheckIn] = useState(initialCheckIn || addDays(7));
  const [checkOut, setCheckOut] = useState(initialCheckOut || addDays(10));
  const [guests, setGuests] = useState(initialGuests);
  const [rooms, setRooms] = useState(initialRooms);
  const [validationError, setValidationError] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (checkIn < today) {
      setValidationError('Check-in date cannot be in the past.');
      return;
    }
    if (checkOut <= checkIn) {
      setValidationError('Check-out date must be strictly after check-in date.');
      return;
    }
    if (!Number.isInteger(guests) || guests < 1 || !Number.isInteger(rooms) || rooms < 1) {
      setValidationError('Guests and rooms must be at least 1.');
      return;
    }

    const params = new URLSearchParams();
    if (destination.trim()) params.set('destination', destination.trim());
    params.set('checkIn', checkIn);
    params.set('checkOut', checkOut);
    params.set('guests', String(guests));
    params.set('rooms', String(rooms));
    router.push(`/search?${params.toString()}`);
  };

  return (
    <div className="rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-5">
        <label className="flex flex-col text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
          Destination
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
            <MapPin className="h-4 w-4 text-primary" />
            <input
              type="text"
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Kyoto, Lisbon, Banff..."
              className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white"
            />
          </div>
        </label>

        <label className="flex flex-col text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
          Check-in
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
            <Calendar className="h-4 w-4 text-primary" />
            <input
              type="date"
              min={today}
              value={checkIn}
              onChange={(e) => setCheckIn(e.target.value)}
              className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white dark:[color-scheme:dark]"
            />
          </div>
        </label>

        <label className="flex flex-col text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
          Check-out
          <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
            <Calendar className="h-4 w-4 text-primary" />
            <input
              type="date"
              min={checkIn}
              value={checkOut}
              onChange={(e) => setCheckOut(e.target.value)}
              className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white dark:[color-scheme:dark]"
            />
          </div>
        </label>

        <div className="flex gap-2">
          <label className="flex flex-1 flex-col text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
            Guests
            <div className="mt-1 flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-2 dark:border-slate-700">
              <Users className="h-4 w-4 text-primary" />
              <input
                type="number"
                min={1}
                max={40}
                value={guests}
                onChange={(e) => setGuests(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white"
              />
            </div>
          </label>
          <label className="flex flex-1 flex-col text-left text-xs font-semibold text-slate-600 dark:text-slate-300">
            Rooms
            <div className="mt-1 flex items-center rounded-lg border border-slate-200 px-2 py-2 dark:border-slate-700">
              <input
                type="number"
                min={1}
                max={10}
                value={rooms}
                onChange={(e) => setRooms(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white"
              />
            </div>
          </label>
        </div>

        <button
          type="submit"
          className="flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 font-semibold text-white transition hover:bg-blue-700"
        >
          <Search className="h-4 w-4" />
          Search Stays
        </button>
      </form>
      {validationError && (
        <p role="alert" className="mt-2 text-left text-xs font-semibold text-danger">
          {validationError}
        </p>
      )}
    </div>
  );
}
