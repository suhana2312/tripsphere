import { PrismaClient, PropertyCategory, RoleName, ReservationStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const DESTINATIONS = [
  { name: 'Kyoto', slug: 'kyoto', country: 'Japan', region: 'Asia', lat: 35.0116, lon: 135.7681, tz: 'Asia/Tokyo', popular: true, img: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Lisbon', slug: 'lisbon', country: 'Portugal', region: 'Europe', lat: 38.7223, lon: -9.1393, tz: 'Europe/Lisbon', popular: true, img: 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Reykjavik', slug: 'reykjavik', country: 'Iceland', region: 'Europe', lat: 64.1466, lon: -21.9426, tz: 'Atlantic/Reykjavik', popular: true, img: 'https://images.unsplash.com/photo-1504829857797-ddff29c27927?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Banff', slug: 'banff', country: 'Canada', region: 'North America', lat: 51.1784, lon: -115.5708, tz: 'America/Edmonton', popular: true, img: 'https://images.unsplash.com/photo-1503614472-8c93d56e92ce?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Marrakech', slug: 'marrakech', country: 'Morocco', region: 'Africa', lat: 31.6295, lon: -7.9811, tz: 'Africa/Casablanca', popular: true, img: 'https://images.unsplash.com/photo-1597212618440-806262de4f6b?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Queenstown', slug: 'queenstown', country: 'New Zealand', region: 'Oceania', lat: -45.0312, lon: 168.6626, tz: 'Pacific/Auckland', popular: true, img: 'https://images.unsplash.com/photo-1507699622108-4be3abd695ad?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Amalfi Coast', slug: 'amalfi-coast', country: 'Italy', region: 'Europe', lat: 40.6333, lon: 14.6029, tz: 'Europe/Rome', popular: false, img: 'https://images.unsplash.com/photo-1533104816931-20fa691ff6ca?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Santorini', slug: 'santorini', country: 'Greece', region: 'Europe', lat: 36.3932, lon: 25.4615, tz: 'Europe/Athens', popular: true, img: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Zurich', slug: 'zurich', country: 'Switzerland', region: 'Europe', lat: 47.3769, lon: 8.5417, tz: 'Europe/Zurich', popular: false, img: 'https://images.unsplash.com/photo-1515488764276-beab7607c1e6?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Cape Town', slug: 'cape-town', country: 'South Africa', region: 'Africa', lat: -33.9249, lon: 18.4241, tz: 'Africa/Johannesburg', popular: false, img: 'https://images.unsplash.com/photo-1580060839134-75a5edca2e99?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Cusco', slug: 'cusco', country: 'Peru', region: 'South America', lat: -13.5319, lon: -71.9675, tz: 'America/Lima', popular: false, img: 'https://images.unsplash.com/photo-1526392060635-9d6019884377?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Bali', slug: 'bali', country: 'Indonesia', region: 'Asia', lat: -8.3405, lon: 115.092, tz: 'Asia/Makassar', popular: true, img: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Vancouver', slug: 'vancouver', country: 'Canada', region: 'North America', lat: 49.2827, lon: -123.1207, tz: 'America/Vancouver', popular: false, img: 'https://images.unsplash.com/photo-1559511260-66a654ae982a?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Edinburgh', slug: 'edinburgh', country: 'United Kingdom', region: 'Europe', lat: 55.9533, lon: -3.1883, tz: 'Europe/London', popular: false, img: 'https://images.unsplash.com/photo-1506377585622-bedcbb027afc?auto=format&fit=crop&w=1200&q=80' },
  { name: 'Sedona', slug: 'sedona', country: 'United States', region: 'North America', lat: 34.8697, lon: -111.761, tz: 'America/Phoenix', popular: false, img: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=80' },
];

const CATEGORIES: PropertyCategory[] = ['HOTEL', 'RESORT', 'BOUTIQUE', 'APARTMENT', 'VILLA', 'ECO_LODGE'];

const AMENITIES = [
  { code: 'wifi', name: 'High-Speed Wi-Fi', category: 'Connectivity' },
  { code: 'pool', name: 'Infinity Pool', category: 'Wellness' },
  { code: 'spa', name: 'Thermal Spa', category: 'Wellness' },
  { code: 'breakfast', name: 'Artisanal Breakfast', category: 'Dining' },
  { code: 'gym', name: '24/7 Fitness Studio', category: 'Wellness' },
  { code: 'parking', name: 'EV Charging & Parking', category: 'Transport' },
  { code: 'airport_shuttle', name: 'Airport Transfer', category: 'Transport' },
  { code: 'workspace', name: 'Dedicated Workspace', category: 'Business' },
  { code: 'pet_friendly', name: 'Pet Friendly', category: 'Policies' },
  { code: 'ocean_view', name: 'Scenic Panorama View', category: 'Features' },
];

const PROPERTY_PREFIXES = [
  'Horizon', 'Azure', 'Solstice', 'Harborview', 'Canopy', 'Meridian', 'Alder', 'Vesper',
  'Lumina', 'Cedar', 'Opal', 'Terra', 'driftwood', 'Saffron', 'Kestrel', 'Atlas', 'Boreal',
];

async function main() {
  console.log('Seeding TripSphere PostgreSQL database...');

  // 1. Roles
  const roleEntries = [
    { name: RoleName.TRAVELER, description: 'End-user traveler searching and booking stays' },
    { name: RoleName.PROPERTY_MANAGER, description: 'Manages assigned properties, inventory, and rates' },
    { name: RoleName.SUPPORT_AGENT, description: 'Investigates bookings, cancellations, and refunds' },
    { name: RoleName.ADMIN, description: 'Platform administrator with full operational access' },
  ];
  for (const r of roleEntries) {
    await prisma.role.upsert({ where: { name: r.name }, update: {}, create: r });
  }
  const roles = await prisma.role.findMany();
  const roleMap = new Map(roles.map((r) => [r.name, r.id]));

  // 2. Demo users (synthetic)
  const passwordHash = await bcrypt.hash('TripSphere!2026', 10);
  const demoUsers = [
    { email: 'traveler@tripsphere.local', fullName: 'Maya Lin (Demo Traveler)', role: RoleName.TRAVELER },
    { email: 'manager@tripsphere.local', fullName: 'Julian Vance (Demo Property Manager)', role: RoleName.PROPERTY_MANAGER },
    { email: 'support@tripsphere.local', fullName: 'Elena Rostova (Demo Support Agent)', role: RoleName.SUPPORT_AGENT },
    { email: 'admin@tripsphere.local', fullName: 'Marcus Sterling (Demo Admin)', role: RoleName.ADMIN },
  ];

  const createdUsers: Record<string, string> = {};
  for (const u of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: u.email },
      update: { fullName: u.fullName, emailVerified: true },
      create: {
        email: u.email,
        passwordHash,
        fullName: u.fullName,
        emailVerified: true,
        phone: '+1-555-0100',
      },
    });
    createdUsers[u.role] = user.id;
    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: roleMap.get(u.role)! } },
      update: {},
      create: { userId: user.id, roleId: roleMap.get(u.role)! },
    });
  }

  // 3. Pricing rule
  await prisma.pricingRule.upsert({
    where: { version: '2026.1.0' },
    update: {},
    create: {
      version: '2026.1.0',
      weekendMultiplier: 1.15,
      extraGuestFeeMinor: 2500,
      losThresholdNights: 5,
      losDiscountPercent: 10.0,
      taxRatePercent: 12.0,
      serviceFeeMinor: 1500,
      isActive: true,
    },
  });

  // 4. Cancellation policies
  const policiesData = [
    { name: 'Flexible 24h', freeCancelHoursBefore: 24, penaltyPercent: 0, description: 'Full refund up to 24 hours before check-in.' },
    { name: 'Moderate 72h', freeCancelHoursBefore: 72, penaltyPercent: 25, description: 'Free cancellation up to 72 hours before check-in; 25% penalty afterwards.' },
    { name: 'Strict Non-Refundable', freeCancelHoursBefore: 0, penaltyPercent: 100, description: 'Non-refundable rate; 100% penalty upon cancellation.' },
  ];
  const policyIds: string[] = [];
  for (const p of policiesData) {
    const pol = await prisma.cancellationPolicy.upsert({
      where: { name: p.name },
      update: {},
      create: p,
    });
    policyIds.push(pol.id);
  }

  // 5. Amenities
  const amenityIds: string[] = [];
  for (const a of AMENITIES) {
    const am = await prisma.amenity.upsert({
      where: { code: a.code },
      update: {},
      create: a,
    });
    amenityIds.push(am.id);
  }

  // 6. 15 Destinations
  const destRecords = [];
  for (const d of DESTINATIONS) {
    const dest = await prisma.destination.upsert({
      where: { slug: d.slug },
      update: {},
      create: {
        name: d.name,
        slug: d.slug,
        country: d.country,
        region: d.region,
        description: `Discover curated stays, local culture, and scenic viewpoints in ${d.name}, ${d.country}.`,
        latitude: d.lat,
        longitude: d.lon,
        timezone: d.tz,
        imageUrl: d.img,
        isPopular: d.popular,
      },
    });
    destRecords.push(dest);
  }

  // 7. 50 Properties + 150 RoomTypes + PhysicalRooms + 60 days inventory
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  let firstPropertyId = '';
  let firstRoomTypeId = '';

  for (let i = 0; i < 50; i++) {
    const dest = destRecords[i % destRecords.length];
    const category = CATEGORIES[i % CATEGORIES.length];
    const prefix = PROPERTY_PREFIXES[i % PROPERTY_PREFIXES.length];
    const propName = `${prefix} ${dest.name} ${category === 'ECO_LODGE' ? 'Lodge' : category.charAt(0) + category.slice(1).toLowerCase()} #${i + 1}`;
    const slug = `${dest.slug}-${prefix.toLowerCase()}-${i + 1}`;

    const prop = await prisma.property.upsert({
      where: { slug },
      update: {},
      create: {
        destinationId: dest.id,
        name: propName,
        slug,
        category,
        description: `Synthetic demonstration property in ${dest.name}. Designed for travelers seeking reliable hospitality, modern amenities, and transparent pricing.`,
        address: `${100 + i} Promenade Way, ${dest.name}, ${dest.country}`,
        latitude: Number(dest.latitude) + ((i % 5) - 2) * 0.012,
        longitude: Number(dest.longitude) + ((i % 7) - 3) * 0.012,
        starRating: 3 + (i % 3),
        demoRating: Number((4.1 + (i % 9) * 0.09).toFixed(2)),
        isFeatured: i < 8,
        cancellationPolicyId: policyIds[i % policyIds.length],
        externalProviderRef: `MOCK-EXT-${1000 + i}`,
      },
    });

    if (i === 0) firstPropertyId = prop.id;

    // Assign first 15 properties to demo property manager
    if (i < 15) {
      await prisma.propertyStaffAssignment.upsert({
        where: { propertyId_userId: { propertyId: prop.id, userId: createdUsers[RoleName.PROPERTY_MANAGER] } },
        update: {},
        create: { propertyId: prop.id, userId: createdUsers[RoleName.PROPERTY_MANAGER] },
      });
    }

    // Property images (2 per property)
    const existingImgs = await prisma.propertyImage.count({ where: { propertyId: prop.id } });
    if (existingImgs === 0) {
      await prisma.propertyImage.createMany({
        data: [
          { propertyId: prop.id, url: dest.imageUrl, altText: `${prop.name} exterior`, sortOrder: 0, isPrimary: true },
          { propertyId: prop.id, url: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80', altText: `${prop.name} suite`, sortOrder: 1, isPrimary: false },
        ],
      });
    }

    // Attach 5 amenities per property
    for (let a = 0; a < 5; a++) {
      const amenityId = amenityIds[(i + a) % amenityIds.length];
      await prisma.propertyAmenity.upsert({
        where: { propertyId_amenityId: { propertyId: prop.id, amenityId } },
        update: {},
        create: { propertyId: prop.id, amenityId },
      });
    }

    // Seasonal offer rate plan for featured/even properties
    if (i % 2 === 0) {
      const validFrom = new Date(today);
      const validTo = new Date(today);
      validTo.setUTCDate(validTo.getUTCDate() + 90);
      await prisma.ratePlan.upsert({
        where: { propertyId_code: { propertyId: prop.id, code: 'SEASONAL15' } },
        update: {},
        create: {
          propertyId: prop.id,
          name: 'Early Escape Seasonal Offer',
          code: 'SEASONAL15',
          discountPercent: 15,
          isOffer: true,
          validFrom,
          validTo,
          isActive: true,
        },
      });
    }

    // 3 RoomTypes per property => 150 total room types
    const roomTiers = [
      { name: 'Standard Sanctuary Room', adults: 2, children: 1, occ: 3, bed: '1 Queen Bed', sqm: 26, rate: 14000 + (i % 6) * 1500 },
      { name: 'Deluxe Panorama King', adults: 2, children: 2, occ: 4, bed: '1 King Bed', sqm: 36, rate: 21000 + (i % 6) * 2000 },
      { name: 'Executive Horizon Suite', adults: 4, children: 2, occ: 5, bed: '2 Queen Beds', sqm: 54, rate: 32000 + (i % 6) * 2500 },
    ];

    for (let rIdx = 0; rIdx < roomTiers.length; rIdx++) {
      const tier = roomTiers[rIdx];
      const existingRt = await prisma.roomType.findFirst({ where: { propertyId: prop.id, name: tier.name } });
      const rt =
        existingRt ??
        (await prisma.roomType.create({
          data: {
            propertyId: prop.id,
            name: tier.name,
            description: `${tier.name} with curated synthetic furnishings and climate control.`,
            maxAdults: tier.adults,
            maxChildren: tier.children,
            maxOccupancy: tier.occ,
            bedConfiguration: tier.bed,
            sizeSqm: tier.sqm,
            baseRateMinor: tier.rate,
            currency: 'USD',
          },
        }));

      if (i === 0 && rIdx === 0) firstRoomTypeId = rt.id;

      // 3 physical rooms per roomType
      const existingPhys = await prisma.physicalRoom.count({ where: { roomTypeId: rt.id } });
      if (existingPhys === 0) {
        await prisma.physicalRoom.createMany({
          data: [1, 2, 3].map((unit) => ({
            roomTypeId: rt.id,
            roomNumber: `${rIdx + 1}0${unit}`,
            floor: rIdx + 1,
          })),
        });
      }

      // 45 days of date-based inventory
      const existingInv = await prisma.roomInventoryByDate.count({ where: { roomTypeId: rt.id } });
      if (existingInv === 0) {
        const invRows = [];
        for (let d = 0; d < 45; d++) {
          const dt = new Date(today);
          dt.setUTCDate(dt.getUTCDate() + d);
          invRows.push({ roomTypeId: rt.id, inventoryDate: dt, totalUnits: 3, blockedUnits: 0 });
        }
        await prisma.roomInventoryByDate.createMany({ data: invRows });
      }
    }
  }

  // 8. Sample reservation & itinerary for demo traveler
  const checkIn = new Date(today);
  checkIn.setUTCDate(checkIn.getUTCDate() + 14);
  const checkOut = new Date(today);
  checkOut.setUTCDate(checkOut.getUTCDate() + 17);

  await prisma.reservation.upsert({
    where: { bookingReference: 'TRP-DEMO-2026-0001' },
    update: {},
    create: {
      bookingReference: 'TRP-DEMO-2026-0001',
      userId: createdUsers[RoleName.TRAVELER],
      propertyId: firstPropertyId,
      checkIn,
      checkOut,
      status: ReservationStatus.CONFIRMED,
      totalAmountMinor: 52500,
      currency: 'USD',
      confirmedAt: new Date(),
      rooms: {
        create: [{ roomTypeId: firstRoomTypeId, quantity: 1, nightlyAvgMinor: 15000 }],
      },
      guests: {
        create: [{ fullName: 'Maya Lin', email: 'traveler@tripsphere.local', isPrimary: true }],
      },
    },
  });

  const existingItin = await prisma.itinerary.findFirst({ where: { userId: createdUsers[RoleName.TRAVELER] } });
  if (!existingItin) {
    await prisma.itinerary.create({
      data: {
        userId: createdUsers[RoleName.TRAVELER],
        title: 'Kyoto Autumn Cultural Escape',
        startDate: checkIn,
        endDate: checkOut,
        items: {
          create: [
            { title: 'Check-in at Horizon Kyoto', category: 'STAY', location: 'Kyoto, Japan', startsAt: checkIn, notes: 'Booking Ref: TRP-DEMO-2026-0001' },
            { title: 'Fushimi Inari Morning Walk', category: 'ACTIVITY', location: 'Fushimi Ward, Kyoto', startsAt: new Date(checkIn.getTime() + 86400000), notes: 'Arrive before 08:00 for quiet trails' },
          ],
        },
      },
    });
  }

  console.log('Seed completed: 4 roles, 4 demo users, 15 destinations, 50 properties, 150 room types.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
