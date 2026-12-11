import { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiError, buildQueryString } from '../../lib/api';
import { formatDateDisplay, SLOT_LABELS } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { BookingStatus, City, PartnerBookingRequest, PartnerVenue } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { AdminLayout } from './AdminLayout';

export function AdminBookingsPage() {
  const { showToast } = useToast();
  const [bookings, setBookings] = useState<PartnerBookingRequest[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [venues, setVenues] = useState<PartnerVenue[]>([]);
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [cityId, setCityId] = useState('');
  const [venueId, setVenueId] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      apiFetch<City[]>('/api/meta/cities'),
      apiFetch<PartnerVenue[]>('/api/admin/venues?limit=100')
    ])
      .then(([cRes, vRes]) => {
        setCities(cRes.data);
        setVenues(vRes.data);
      })
      .catch(() => {});
  }, []);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString({ status, cityId, venueId, eventDate, q });
      const res = await apiFetch<PartnerBookingRequest[]>(`/api/admin/venue-booking-requests${qs}`);
      setBookings(res.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load bookings.', 'error');
    } finally {
      setLoading(false);
    }
  }, [status, cityId, venueId, eventDate, q, showToast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const resetFilters = () => {
    setQ('');
    setCityId('');
    setVenueId('');
    setEventDate('');
    setStatus('');
  };

  return (
    <AdminLayout>
      <div className="mb-6 rounded-xl border border-[#EAEAEA] bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search request # or customer..."
            className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
          />
          <select
            value={venueId}
            onChange={(e) => setVenueId(e.target.value)}
            className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
          >
            <option value="">All venues</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
          <select
            value={cityId}
            onChange={(e) => setCityId(e.target.value)}
            className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
          >
            <option value="">All cities</option>
            {cities.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={eventDate}
            onChange={(e) => setEventDate(e.target.value)}
            className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
          />
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as BookingStatus | '')}
            className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
          >
            <option value="">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Accepted">Accepted</option>
            <option value="Rejected">Rejected</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
        {(q || venueId || cityId || eventDate || status) && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-medium text-[#111111] underline"
            >
              Reset booking filters
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="h-44 animate-pulse rounded-xl border border-[#EAEAEA] bg-white" />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => (
            <div key={b.id} className="rounded-xl border border-[#EAEAEA] bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono-code text-xs text-[#787774]">{b.requestNumber}</span>
                  <Badge label={b.status} />
                </div>
                <span className="text-xs text-[#787774]">
                  Partner: {b.partnerId?.businessName || '—'}
                </span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-[#111111]">
                {b.venueId?.name} ({b.venueId?.address?.cityName}) &middot; {b.spaceId?.name}
              </p>
              <p className="text-xs text-[#4E4D49]">
                {formatDateDisplay(b.eventDate)} &middot; {SLOT_LABELS[b.slotCode]} &middot;{' '}
                {b.eventType} ({b.estimatedGuestCount} guests)
              </p>
              <p className="mt-1 text-xs text-[#787774]">
                Customer: {b.customerContact.name} ({b.customerContact.email})
              </p>
              {b.statusHistory?.length > 0 && (
                <div className="mt-2 border-t border-[#EAEAEA] pt-2">
                  <button
                    type="button"
                    onClick={() => setExpandedId((prev) => (prev === b.id ? null : b.id))}
                    className="text-[11px] font-semibold text-[#111111] underline"
                  >
                    {expandedId === b.id ? 'Hide status history' : `Status history (${b.statusHistory.length})`}
                  </button>
                  {expandedId === b.id && (
                    <ul className="mt-1.5 space-y-1 text-[11px] text-[#4E4D49]">
                      {b.statusHistory.map((h, idx) => (
                        <li key={idx} className="flex flex-wrap justify-between gap-2">
                          <span>
                            <strong>{h.toStatus}</strong> ({h.changedByRole})
                            {h.reason ? ` — ${h.reason}` : ''}
                          </span>
                          <span className="font-mono-code text-[#787774]">
                            {new Date(h.timestamp).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
