import { PricingModel, SlotCode } from '../types';

export const FACILITY_LABELS: Record<string, string> = {
  parking: 'Dedicated Parking',
  ac: 'Air Conditioning',
  wifi: 'High-Speed Wi-Fi',
  catering: 'In-House Catering',
  av_equipment: 'AV & Sound System',
  stage: 'Stage & Lighting',
  outdoor_lawn: 'Outdoor Lawn / Terrace',
  wheelchair_accessible: 'Wheelchair Accessible',
  power_backup: 'Full Power Backup',
  bridal_suite: 'Green Room / Bridal Suite',
  valet: 'Valet Service',
  alcohol_permitted: 'Bar / Beverage Service'
};

export const SLOT_LABELS: Record<SlotCode, string> = {
  MORNING: 'Morning (08:00–13:00)',
  AFTERNOON: 'Afternoon (13:30–17:30)',
  EVENING: 'Evening (18:00–23:00)',
  FULL_DAY: 'Full Day (08:00–23:00)'
};

export const PRICING_MODEL_LABELS: Record<PricingModel, string> = {
  per_slot: 'per slot',
  per_day: 'per day',
  per_guest: 'per guest',
  custom: 'custom quote'
};

export function formatCurrency(amount: number, currency = 'INR'): string {
  try {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  const dt = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export function getTodayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return 'https://picsum.photos/seed/alifeo-fallback/1200/800';
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  const base = import.meta.env.VITE_API_BASE_URL || '';
  return `${base}${url}`;
}
