import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, EnvelopeSimple, Phone, XCircle } from '@phosphor-icons/react';
import { apiFetch, ApiError, buildQueryString } from '../lib/api';
import { formatDateDisplay, resolveMediaUrl, SLOT_LABELS } from '../lib/format';
import { useToast } from '../context/ToastContext';
import { BookingStatus, CustomerBookingRequest } from '../types';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';

export function CustomerBookingsPage() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<CustomerBookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');
  const [contactModalItem, setContactModalItem] = useState<CustomerBookingRequest | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CustomerBookingRequest | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString({ status: statusFilter });
      const res = await apiFetch<CustomerBookingRequest[]>(`/api/customer/venue-booking-requests${qs}`);
      setRequests(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load requests.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, showToast]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await apiFetch(`/api/customer/venue-booking-requests/${cancelTarget.id}/cancel`, {
        method: 'PATCH',
        body: JSON.stringify({ reason: cancelReason || undefined })
      });
      showToast('Booking request cancelled.', 'success');
      setCancelTarget(null);
      setCancelReason('');
      loadBookings();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not cancel request.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 border-b border-[#EAEAEA] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-normal text-[#111111] sm:text-4xl">My Booking Requests</h1>
          <p className="mt-1 text-sm text-[#787774]">
            Track inquiry status, confirm reservation milestones, and coordinate directly with venue partners.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['', 'Pending', 'Accepted', 'Rejected', 'Cancelled'] as const).map((status) => (
            <button
              key={status || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                statusFilter === status
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : 'border-[#EAEAEA] bg-white text-[#4E4D49] hover:border-[#111111]'
              }`}
            >
              {status || 'All'}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 space-y-4">
        {loading ? (
          <div className="h-44 animate-pulse rounded-xl border border-[#EAEAEA] bg-white" />
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck className="h-5 w-5" />}
            title="No booking requests yet"
            description="Explore available venues and submit a booking request to track its progress here."
            action={
              <Link
                to="/"
                className="inline-block rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white"
              >
                Discover Venues
              </Link>
            }
          />
        ) : (
          requests.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[#EAEAEA] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex gap-4">
                  <img
                    src={resolveMediaUrl(item.venue?.coverPhotoUrl)}
                    alt={item.venue?.name || 'Venue'}
                    className="hidden h-20 w-28 shrink-0 rounded-lg border border-[#EAEAEA] object-cover sm:block"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code text-xs text-[#787774]">
                        {item.requestNumber}
                      </span>
                      <Badge label={item.status} />
                      {item.isConfirmedBooking && (
                        <span className="text-xs font-semibold text-[#346538]">
                          Confirmed Reservation
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-lg font-semibold text-[#111111]">
                      {item.venue ? (
                        <Link to={`/venues/${item.venue.slug || item.venue.id}`} className="hover:underline">
                          {item.venue.name}
                        </Link>
                      ) : (
                        'Venue'
                      )}
                    </h3>
                    <p className="text-sm text-[#4E4D49]">
                      {item.space?.name} &middot; {formatDateDisplay(item.eventDate)} &middot;{' '}
                      {SLOT_LABELS[item.slotCode]}
                    </p>
                    <p className="mt-1 text-xs text-[#787774]">
                      {item.eventType} &middot; {item.estimatedGuestCount} guests
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {item.venueContact && (
                    <button
                      type="button"
                      onClick={() => setContactModalItem(item)}
                      className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
                    >
                      Contact Venue
                    </button>
                  )}
                  {(item.status === 'Pending' || item.status === 'Accepted') && (
                    <button
                      type="button"
                      onClick={() => setCancelTarget(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#9F2F2D]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#9F2F2D] hover:bg-[#FDEBEC]"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Cancel Request
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-4 rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] p-3.5 text-xs text-[#4E4D49]">
                <strong className="text-[#111111]">Next steps:</strong> {item.nextStepGuidance}
                {item.partnerResponseNote && (
                  <p className="mt-1.5 text-[#111111]">
                    <strong>Venue note:</strong> {item.partnerResponseNote}
                  </p>
                )}
                {item.rejectionReason && (
                  <p className="mt-1.5 text-[#9F2F2D]">
                    <strong>Decline reason:</strong> {item.rejectionReason}
                  </p>
                )}
                {item.statusHistory?.length > 0 && (
                  <div className="mt-2.5 border-t border-[#EAEAEA] pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedHistoryId((prev) => (prev === item.id ? null : item.id))
                      }
                      className="text-[11px] font-semibold text-[#111111] underline"
                    >
                      {expandedHistoryId === item.id
                        ? 'Hide status history'
                        : `View status history (${item.statusHistory.length})`}
                    </button>
                    {expandedHistoryId === item.id && (
                      <ul className="mt-2 space-y-1.5">
                        {item.statusHistory.map((h, idx) => (
                          <li key={idx} className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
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
            </div>
          ))
        )}
      </div>

      {/* Contact Venue Modal */}
      <Modal
        open={Boolean(contactModalItem)}
        onClose={() => setContactModalItem(null)}
        title="Venue Partner Contact"
        subtitle={contactModalItem?.venue?.name}
      >
        {contactModalItem?.venueContact && (
          <div className="space-y-3 text-sm">
            <div>
              <span className="text-xs text-[#787774]">Hospitality Partner</span>
              <p className="font-semibold text-[#111111]">
                {contactModalItem.venueContact.businessName} ({contactModalItem.venueContact.contactName})
              </p>
            </div>
            <div className="flex items-center gap-2 text-[#111111]">
              <Phone className="h-4 w-4 text-[#787774]" />
              <span>{contactModalItem.venueContact.contactPhone}</span>
            </div>
            <div className="flex items-center gap-2 text-[#111111]">
              <EnvelopeSimple className="h-4 w-4 text-[#787774]" />
              <span>{contactModalItem.venueContact.contactEmail}</span>
            </div>
            <p className="rounded-lg bg-[#F7F6F3] p-3 text-xs text-[#4E4D49]">
              Reference your request ID <span className="font-mono-code font-semibold">{contactModalItem.requestNumber}</span> when coordinating arrangements.
            </p>
          </div>
        )}
      </Modal>

      {/* Cancel Confirmation Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Booking Request"
        subtitle={cancelTarget ? `Request ${cancelTarget.requestNumber}` : undefined}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#4E4D49]">
            {cancelTarget?.status === 'Accepted'
              ? 'This reservation is currently Accepted. Cancelling it will release the reserved date and slot immediately.'
              : 'Are you sure you want to withdraw this booking request?'}
          </p>
          <div>
            <label className="block text-xs font-medium text-[#4E4D49]">
              Reason (optional)
            </label>
            <textarea
              rows={2}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Schedule change or alternate arrangement"
              className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCancelTarget(null)}
              className="rounded-lg border border-[#EAEAEA] px-4 py-2 text-sm font-medium text-[#111111]"
            >
              Keep Request
            </button>
            <button
              type="button"
              disabled={cancelling}
              onClick={handleConfirmCancel}
              className="rounded-lg bg-[#9F2F2D] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
