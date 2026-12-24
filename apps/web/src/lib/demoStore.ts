export const DEMO_DESTINATIONS = [
  { id: 'd-kyoto', name: 'Kyoto', slug: 'kyoto', country: 'Japan', region: 'Asia', latitude: '35.0116', longitude: '135.7681', imageUrl: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80', isPopular: true },
  { id: 'd-lisbon', name: 'Lisbon', slug: 'lisbon', country: 'Portugal', region: 'Europe', latitude: '38.7223', longitude: '-9.1393', imageUrl: 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a?auto=format&fit=crop&w=1200&q=80', isPopular: true },
  { id: 'd-reykjavik', name: 'Reykjavik', slug: 'reykjavik', country: 'Iceland', region: 'Europe', latitude: '64.1466', longitude: '-21.9426', imageUrl: 'https://images.unsplash.com/photo-1504829857797-ddff29c27927?auto=format&fit=crop&w=1200&q=80', isPopular: true },
  { id: 'd-banff', name: 'Banff', slug: 'banff', country: 'Canada', region: 'North America', latitude: '51.1784', longitude: '-115.5708', imageUrl: 'https://images.unsplash.com/photo-1503614472-8c93d56e92ce?auto=format&fit=crop&w=1200&q=80', isPopular: true },
  { id: 'd-marrakech', name: 'Marrakech', slug: 'marrakech', country: 'Morocco', region: 'Africa', latitude: '31.6295', longitude: '-7.9811', imageUrl: 'https://images.unsplash.com/photo-1597212618440-806262de4f6b?auto=format&fit=crop&w=1200&q=80', isPopular: true },
  { id: 'd-queenstown', name: 'Queenstown', slug: 'queenstown', country: 'New Zealand', region: 'Oceania', latitude: '-45.0312', longitude: '168.6626', imageUrl: 'https://images.unsplash.com/photo-1507699622108-4be3abd695ad?auto=format&fit=crop&w=1200&q=80', isPopular: true },
  { id: 'd-santorini', name: 'Santorini', slug: 'santorini', country: 'Greece', region: 'Europe', latitude: '36.3932', longitude: '25.4615', imageUrl: 'https://images.unsplash.com/photo-1570077188670-e3a8d69ac5ff?auto=format&fit=crop&w=1200&q=80', isPopular: true },
  { id: 'd-bali', name: 'Bali', slug: 'bali', country: 'Indonesia', region: 'Asia', latitude: '-8.3405', longitude: '115.0920', imageUrl: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=1200&q=80', isPopular: true },
];

const CATEGORIES = ['HOTEL', 'RESORT', 'BOUTIQUE', 'APARTMENT', 'VILLA', 'ECO_LODGE'];
const PREFIXES = ['Horizon', 'Azure', 'Solstice', 'Harborview', 'Canopy', 'Meridian', 'Alder', 'Vesper'];

export const DEMO_PROPERTIES = Array.from({ length: 24 }, (_, i) => {
  const dest = DEMO_DESTINATIONS[i % DEMO_DESTINATIONS.length];
  const category = CATEGORIES[i % CATEGORIES.length];
  const prefix = PREFIXES[i % PREFIXES.length];
  const name = `${prefix} ${dest.name} ${category === 'ECO_LODGE' ? 'Lodge' : category.charAt(0) + category.slice(1).toLowerCase()} #${i + 1}`;
  const slug = `${dest.slug}-${prefix.toLowerCase()}-${i + 1}`;
  return {
    id: `prop-${i + 1}`,
    name,
    slug,
    category,
    description: `Synthetic demonstration property in ${dest.name}, ${dest.country}. Features real-time physical room inventory and transparent pricing powered by the FastAPI Travel Engine.`,
    address: `${100 + i} Promenade Way, ${dest.name}, ${dest.country}`,
    latitude: String(Number(dest.latitude) + ((i % 5) - 2) * 0.01),
    longitude: String(Number(dest.longitude) + ((i % 5) - 2) * 0.01),
    demoRating: (4.2 + (i % 8) * 0.09).toFixed(2),
    checkInTime: '15:00',
    checkOutTime: '11:00',
    isFeatured: i < 8,
    destination: dest,
    cancellationPolicy: {
      name: i % 3 === 0 ? 'Flexible 24h' : i % 3 === 1 ? 'Moderate 72h' : 'Strict Non-Refundable',
      description: i % 3 === 0 ? 'Full refund up to 24 hours before check-in.' : 'Policy-governed refund calculation.',
    },
    images: [
      { id: `img-${i}-1`, url: dest.imageUrl, altText: `${name} exterior` },
      { id: `img-${i}-2`, url: 'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80', altText: `${name} suite` },
    ],
    amenities: [
      { amenity: { id: 'am-1', name: 'High-Speed Wi-Fi' } },
      { amenity: { id: 'am-2', name: 'Thermal Spa' } },
      { amenity: { id: 'am-3', name: 'Artisanal Breakfast' } },
      { amenity: { id: 'am-4', name: 'Dedicated Workspace' } },
    ],
    ratePlans: i % 2 === 0 ? [{ name: 'Early Escape Seasonal Offer', discountPercent: '15' }] : [],
    roomTypes: [
      {
        id: `rt-${i + 1}-1`,
        name: 'Standard Sanctuary Room',
        description: 'Queen bed, city/garden outlook, climate control.',
        maxOccupancy: 3,
        bedConfiguration: '1 Queen Bed',
        sizeSqm: 26,
        baseRateMinor: 14500 + (i % 5) * 1500,
        physicalRooms: [{ id: `pr-${i}-1` }, { id: `pr-${i}-2` }, { id: `pr-${i}-3` }],
      },
      {
        id: `rt-${i + 1}-2`,
        name: 'Deluxe Panorama King',
        description: 'King bed, panoramic terrace, workspace.',
        maxOccupancy: 4,
        bedConfiguration: '1 King Bed',
        sizeSqm: 36,
        baseRateMinor: 21500 + (i % 5) * 2000,
        physicalRooms: [{ id: `pr-${i}-4` }, { id: `pr-${i}-5` }],
      },
    ],
  };
});

export const DEMO_RESERVATIONS = [
  {
    id: 'res-demo-1',
    bookingReference: 'TRP-DEMO-2026-0001',
    status: 'CONFIRMED',
    checkIn: '2027-02-10T00:00:00.000Z',
    checkOut: '2027-02-13T00:00:00.000Z',
    totalAmountMinor: 52500,
    property: { name: DEMO_PROPERTIES[0].name, destination: { name: 'Kyoto' } },
    refunds: [],
  },
];

export const DEMO_ITINERARIES = [
  {
    id: 'itin-1',
    title: 'Kyoto Autumn Cultural Escape',
    items: [
      { id: 'it-1', title: `Check-in at ${DEMO_PROPERTIES[0].name}`, category: 'STAY', location: 'Kyoto, Japan', startsAt: '2027-02-10T15:00:00.000Z' },
      { id: 'it-2', title: 'Fushimi Inari Morning Walk', category: 'ACTIVITY', location: 'Fushimi Ward, Kyoto', startsAt: '2027-02-11T08:00:00.000Z' },
    ],
  },
];
