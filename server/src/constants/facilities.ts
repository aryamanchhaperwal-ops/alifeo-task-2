export const CANONICAL_FACILITIES = [
  { slug: 'parking', label: 'Dedicated Parking' },
  { slug: 'ac', label: 'Air Conditioning' },
  { slug: 'wifi', label: 'High-Speed Wi-Fi' },
  { slug: 'catering', label: 'In-House Catering' },
  { slug: 'av_equipment', label: 'AV & Sound System' },
  { slug: 'stage', label: 'Stage & Lighting' },
  { slug: 'outdoor_lawn', label: 'Outdoor Lawn / Terrace' },
  { slug: 'wheelchair_accessible', label: 'Wheelchair Accessible' },
  { slug: 'power_backup', label: 'Full Power Backup' },
  { slug: 'bridal_suite', label: 'Green Room / Bridal Suite' },
  { slug: 'valet', label: 'Valet Service' },
  { slug: 'alcohol_permitted', label: 'Bar / Beverage Service' }
] as const;

export const FACILITY_SLUGS = CANONICAL_FACILITIES.map((f) => f.slug);

export const DEFAULT_EVENT_TYPES = [
  'Wedding',
  'Reception',
  'Corporate Offsite',
  'Conference',
  'Product Launch',
  'Birthday & Private Party',
  'Exhibition & Gala',
  'Workshop & Seminar'
] as const;
