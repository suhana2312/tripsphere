'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, MapPin, Search, Users } from 'lucide-react';

export function SearchBar({ initialDestination = '' }: { initialDestination?: string }) {
  const router = useRouter();
  const [destination, setDestination] = useState(initialDestination);
  const [checkIn, setCheckIn] = useState('2027-02-10');
  const [checkOut, setCheckOut] = useState('2027-02-13');
  const [guests, setGuests] = useState(2);
  const [rooms, setRooms] = useState(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      destination,
      checkIn,
      checkOut,
      guests: String(guests),
      rooms: String(rooms),
    });
    router.push(`/search?${params.toString()}`);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-3 rounded-2xl bg-white p-4 shadow-xl ring-1 ring-slate-200 md:grid-cols-5 dark:bg-slate-900 dark:ring-slate-800"
    >
      <label className="flex flex-col text-left text-xs font-semibold text-slate-500">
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

      <label className="flex flex-col text-left text-xs font-semibold text-slate-500">
        Check-in
        <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
          <Calendar className="h-4 w-4 text-primary" />
          <input
            type="date"
            value={checkIn}
            onChange={(e) => setCheckIn(e.target.value)}
            className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white"
          />
        </div>
      </label>

      <label className="flex flex-col text-left text-xs font-semibold text-slate-500">
        Check-out
        <div className="mt-1 flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700">
          <Calendar className="h-4 w-4 text-primary" />
          <input
            type="date"
            value={checkOut}
            onChange={(e) => setCheckOut(e.target.value)}
            className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white"
          />
        </div>
      </label>

      <div className="flex gap-2">
        <label className="flex flex-1 flex-col text-left text-xs font-semibold text-slate-500">
          Guests
          <div className="mt-1 flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-2 dark:border-slate-700">
            <Users className="h-4 w-4 text-primary" />
            <input
              type="number"
              min={1}
              max={16}
              value={guests}
              onChange={(e) => setGuests(Number(e.target.value))}
              className="w-full bg-transparent text-sm text-slate-900 outline-none dark:text-white"
            />
          </div>
        </label>
        <label className="flex flex-1 flex-col text-left text-xs font-semibold text-slate-500">
          Rooms
          <div className="mt-1 flex items-center rounded-lg border border-slate-200 px-2 py-2 dark:border-slate-700">
            <input
              type="number"
              min={1}
              max={10}
              value={rooms}
              onChange={(e) => setRooms(Number(e.target.value))}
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
  );
}
