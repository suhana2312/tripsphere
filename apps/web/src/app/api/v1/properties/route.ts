import { NextResponse } from 'next/server';
import { DEMO_PROPERTIES, getAvailablePhysicalRoomIds, loadState, validateBookingDates } from '@/lib/serverStore';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const destination = (searchParams.get('destination') || '').trim().toLowerCase();
  const category = (searchParams.get('category') || '').trim().toUpperCase();
  const policy = (searchParams.get('policy') || '').trim().toLowerCase();
  const amenity = (searchParams.get('amenity') || '').trim().toLowerCase();
  const minRating = Number(searchParams.get('minRating') || 0);
  const maxPrice = Number(searchParams.get('maxPrice') || 0);
  const sortBy = searchParams.get('sort') || 'relevance';
  const roomsNeeded = Number(searchParams.get('rooms') || 1);
  const guestsNeeded = Number(searchParams.get('guests') || 2);
  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';

  if (checkIn || checkOut) {
    const dateErr = validateBookingDates(checkIn, checkOut);
    if (dateErr) {
      return NextResponse.json({ success: false, error: { code: 'INVALID_DATES', message: dateErr } }, { status: 400 });
    }
  }
  if (!Number.isInteger(roomsNeeded) || roomsNeeded < 1 || !Number.isInteger(guestsNeeded) || guestsNeeded < 1) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_COUNTS', message: 'Guests and rooms must be positive integers.' } },
      { status: 400 }
    );
  }

  const state = await loadState();

  const enriched = DEMO_PROPERTIES.map((p) => {
    const totalAvailableRooms = p.roomTypes.reduce((sum, rt) => {
      if (checkIn && checkOut) {
        return sum + getAvailablePhysicalRoomIds(state, rt.id, checkIn, checkOut).length;
      }
      const blocked = state.inventoryOverrides[rt.id]?.blockedUnits ?? 0;
      return sum + Math.max(0, rt.physicalRooms.length - blocked);
    }, 0);
    const maxCap = Math.max(...p.roomTypes.map((r) => r.maxOccupancy));
    return { ...p, availableRoomsCount: totalAvailableRooms, maxRoomOccupancy: maxCap };
  });

  const filtered = enriched.filter((p) => {
    if (destination && !p.destination.name.toLowerCase().includes(destination) && !p.name.toLowerCase().includes(destination)) return false;
    if (category && p.category !== category) return false;
    if (policy && !p.cancellationPolicy.name.toLowerCase().includes(policy)) return false;
    if (amenity && !p.amenities.some((a) => a.amenity.name.toLowerCase().includes(amenity))) return false;
    if (minRating && Number(p.demoRating) < minRating) return false;
    if (maxPrice && p.roomTypes[0].baseRateMinor > maxPrice) return false;
    if (p.availableRoomsCount < roomsNeeded) return false;
    if (p.maxRoomOccupancy * roomsNeeded < guestsNeeded) return false;
    return true;
  });

  if (sortBy === 'price_asc') filtered.sort((a, b) => a.roomTypes[0].baseRateMinor - b.roomTypes[0].baseRateMinor);
  else if (sortBy === 'price_desc') filtered.sort((a, b) => b.roomTypes[0].baseRateMinor - a.roomTypes[0].baseRateMinor);
  else if (sortBy === 'rating') filtered.sort((a, b) => Number(b.demoRating) - Number(a.demoRating));

  return NextResponse.json({ success: true, data: filtered, meta: { total: filtered.length } });
}
