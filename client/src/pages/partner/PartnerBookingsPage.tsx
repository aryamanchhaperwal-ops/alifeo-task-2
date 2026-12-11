import { useCallback, useEffect, useState } from 'react';
import { Check, ClipboardText, Flag, X } from '@phosphor-icons/react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch, ApiError, buildQueryString } from '../../lib/api';
import { formatDateDisplay, SLOT_LABELS } from '../../lib/format';
import { BookingStatus, PartnerBookingRequest } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { PartnerLayout } from './PartnerLayout';

export function PartnerBookingsPage() {
  const { partnerProfile } = useAuth();
  const { showToast } = useToast();

  const [requests, setRequests] = useState<PartnerBookingRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');
  const [followUpOnly, setFollowUpOnly] = useState(false);

  // Action modal
  const [actionModal, setActionModal] = useState<{
    item: PartnerBookingRequest;
    action: 'accept' | 'reject' | 'follow_up' | 'cancel';
  } | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    if (!partnerProfile) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const qs = buildQueryString({
        status: statusFilter,
        followUpRequired: followUpOnly ? 'true' : undefined
      });
      const res = await apiFetch<PartnerBookingRequest[]>(`/api/partner/venue-booking-requests${qs}`);
      setRequests(res.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load requests.', 'error');
    } finally {
      setLoading(false);
    }
  }, [partnerProfile, statusFilter, followUpOnly, showToast]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleConfirmAction = async () => {
    if (!actionModal) return;
    setSubmitting(true);
    try {
      const { item, action } = actionModal;
      const body =
        action === 'accept'
          ? { action: 'accept', partnerResponseNote: noteInput || undefined }
          : action === 'reject'
          ? { action: 'reject', reason: noteInput }
          : action === 'cancel'
          ? { action: 'cancel', reason: noteInput || undefined }
          : {
              action: 'follow_up',
              followUpRequired: !item.followUpRequired,
              followUpNote: noteInput || undefined
            };

      await apiFetch(`/api/partner/venue-booking-requests/${item.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body)
      });

      showToast(
        action === 'accept'
          ? 'Booking request accepted and space slot locked.'
          : action === 'reject'
          ? 'Booking request declined.'
          : action === 'cancel'
          ? 'Booking cancelled and slot released.'
          : 'Follow-up status updated.',
        'success'
      );
      setActionModal(null);
      setNoteInput('');
      loadRequests();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Action failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PartnerLayout>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-normal text-[#111111]">Incoming Booking Requests</h2>
          <p className="text-sm text-[#787774]">
            Accepting a request atomically locks the venue space slot and rejects overlapping inquiries.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['', 'Pending', 'Accepted', 'Rejected', 'Cancelled'] as const).map((status) => (
            <button
              key={status || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                statusFilter === status
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : 'border-[#EAEAEA] bg-white text-[#4E4D49]'
              }`}
            >
              {status || 'All'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFollowUpOnly((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-md border px-3 py-1.5 text-xs font-medium ${
              followUpOnly
                ? 'border-[#956400] bg-[#FBF3DB] text-[#956400]'
                : 'border-[#EAEAEA] bg-white text-[#4E4D49]'
            }`}
          >
            <Flag className="h-3.5 w-3.5" />
            Follow-up
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-44 animate-pulse rounded-xl border border-[#EAEAEA] bg-white" />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={<ClipboardText className="h-5 w-5" />}
          title="No booking requests match"
          description="Incoming customer inquiries for your venues will appear here."
        />
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className="rounded-xl border border-[#EAEAEA] bg-white p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-code text-xs text-[#787774]">{req.requestNumber}</span>
                    <Badge label={req.status} />
                    {req.followUpRequired && (
                      <Badge label="Follow-Up" tone="amber" />
                    )}
                  </div>
                  <h3 className="mt-1.5 text-base font-semibold text-[#111111]">
                    {req.venueId?.name} &middot; {req.spaceId?.name}
                  </h3>
                  <p className="text-sm text-[#4E4D49]">
                    {formatDateDisplay(req.eventDate)} &middot; {SLOT_LABELS[req.slotCode]} &middot;{' '}
                    {req.eventType} ({req.estimatedGuestCount} guests)
                  </p>
                  <p className="mt-2 text-xs text-[#111111]">
                    <strong>Customer:</strong> {req.customerContact.name} &middot;{' '}
                    {req.customerContact.email} &middot; {req.customerContact.phone}
                  </p>
                  {req.customerMessage && (
                    <p className="mt-1 rounded bg-[#FBFBFA] px-3 py-2 text-xs text-[#4E4D49]">
                      “{req.customerMessage}”
                    </p>
                  )}
                  {req.followUpNote && (
                    <p className="mt-1 text-xs text-[#956400]">
                      <strong>Follow-up note:</strong> {req.followUpNote}
                    </p>
                  )}
                  {req.statusHistory?.length > 0 && (
                    <div className="mt-2.5 border-t border-[#EAEAEA] pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId((prev) => (prev === req.id ? null : req.id))
                        }
                        className="text-[11px] font-semibold text-[#111111] underline"
                      >
                        {expandedHistoryId === req.id
                          ? 'Hide status history'
                          : `Status history (${req.statusHistory.length})`}
                      </button>
                      {expandedHistoryId === req.id && (
                        <ul className="mt-2 space-y-1 text-[11px] text-[#4E4D49]">
                          {req.statusHistory.map((h, idx) => (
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

                <div className="flex flex-wrap gap-2">
                  {req.status === 'Pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setActionModal({ item: req, action: 'accept' });
                          setNoteInput('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#346538] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActionModal({ item: req, action: 'reject' });
                          setNoteInput('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#9F2F2D]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#9F2F2D] hover:bg-[#FDEBEC]"
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </>
                  )}
                  {req.status === 'Accepted' && (
                    <button
                      type="button"
                      onClick={() => {
                        setActionModal({ item: req, action: 'cancel' });
                        setNoteInput('');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#9F2F2D]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#9F2F2D] hover:bg-[#FDEBEC]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Cancel Booking
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActionModal({ item: req, action: 'follow_up' });
                      setNoteInput(req.followUpNote || '');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-medium text-[#4E4D49] hover:text-[#111111]"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {req.followUpRequired ? 'Clear Follow-up' : 'Mark Follow-up'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={
          actionModal?.action === 'accept'
            ? 'Accept Booking Request'
            : actionModal?.action === 'reject'
            ? 'Decline Booking Request'
            : actionModal?.action === 'cancel'
            ? 'Cancel Accepted Booking'
            : 'Update Follow-Up Flag'
        }
        subtitle={actionModal ? `Request ${actionModal.item.requestNumber}` : undefined}
      >
        {actionModal && (
          <div className="space-y-4">
            <p className="text-sm text-[#4E4D49]">
              {actionModal.action === 'accept'
                ? 'Confirming this request will immediately lock this space and slot in your availability calendar.'
                : actionModal.action === 'reject'
                ? 'Provide a clear reason for declining this inquiry.'
                : actionModal.action === 'cancel'
                ? 'Cancelling an Accepted booking immediately frees the space slot back to Available.'
                : 'Add or update internal follow-up notes for your team.'}
            </p>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">
                {actionModal.action === 'accept'
                  ? 'Message to customer (optional)'
                  : actionModal.action === 'reject'
                  ? 'Rejection reason (required)'
                  : actionModal.action === 'cancel'
                  ? 'Cancellation reason (optional)'
                  : 'Follow-up note'}
              </label>
              <textarea
                rows={3}
                required={actionModal.action === 'reject'}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="rounded-lg border border-[#EAEAEA] px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  submitting ||
                  (actionModal.action === 'reject' && noteInput.trim().length < 3)
                }
                onClick={handleConfirmAction}
                className="rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {submitting ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PartnerLayout>
  );
}
