import { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiError, buildQueryString } from '../../lib/api';
import { formatCurrency, resolveMediaUrl } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { PartnerVenue, VenueApprovalStatus } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { AdminLayout } from './AdminLayout';

interface AdminVenueItem extends PartnerVenue {
  partnerId?: { businessName: string; verificationStatus: string } | null;
}

export function AdminVenuesPage() {
  const { showToast } = useToast();
  const [venues, setVenues] = useState<AdminVenueItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<VenueApprovalStatus | ''>('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const [inspectVenue, setInspectVenue] = useState<AdminVenueItem | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    venue: AdminVenueItem;
    action: 'approve' | 'reject' | 'pause' | 'edit';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPrice, setEditPrice] = useState('');
  const [saving, setSaving] = useState(false);

  const loadVenues = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString({ approvalStatus: statusFilter, q });
      const res = await apiFetch<AdminVenueItem[]>(`/api/admin/venues${qs}`);
      setVenues(res.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load venues.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q, showToast]);

  useEffect(() => {
    loadVenues();
  }, [loadVenues]);

  const handleAction = async () => {
    if (!actionTarget) return;
    setSaving(true);
    try {
      const body =
        actionTarget.action === 'edit'
          ? {
              action: 'edit',
              updates: {
                name: editName,
                description: editDescription,
                pricingGuidance: {
                  ...actionTarget.venue.pricingGuidance,
                  startingPrice: Number(editPrice)
                }
              }
            }
          : {
              action: actionTarget.action,
              reason: reason || undefined,
              isPublished: actionTarget.action === 'approve' ? true : false
            };

      await apiFetch(`/api/admin/venues/${actionTarget.venue.id}`, {
        method: 'PATCH',
        body: JSON.stringify(body)
      });
      showToast('Venue moderation action applied and logged.', 'success');
      setActionTarget(null);
      setReason('');
      loadVenues();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to update venue.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search venue name or city..."
          className="w-full rounded-lg border border-[#EAEAEA] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#111111] sm:max-w-xs"
        />
        <div className="flex flex-wrap gap-1.5">
          {(['', 'PendingReview', 'Approved', 'Paused', 'Rejected', 'Draft'] as const).map((s) => (
            <button
              key={s || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                statusFilter === s
                  ? 'border-[#111111] bg-[#111111] text-white'
                  : 'border-[#EAEAEA] bg-white text-[#4E4D49]'
              }`}
            >
              {s || 'All'}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-44 animate-pulse rounded-xl border border-[#EAEAEA] bg-white" />
      ) : (
        <div className="space-y-3">
          {venues.map((v) => (
            <div
              key={v.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-[#EAEAEA] bg-white p-5 sm:flex-row sm:items-center"
            >
              <div className="flex gap-4">
                <img
                  src={resolveMediaUrl(v.photos?.[0]?.url)}
                  alt={v.name}
                  className="h-16 w-24 shrink-0 rounded-lg border border-[#EAEAEA] object-cover"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold text-[#111111]">{v.name}</h3>
                    <Badge label={v.approvalStatus} />
                    <Badge label={v.isPublished ? 'Published' : 'Hidden'} tone={v.isPublished ? 'green' : 'neutral'} />
                  </div>
                  <p className="mt-1 text-xs text-[#4E4D49]">
                    {v.address.cityName} &middot; Partner: {v.partnerId?.businessName || 'Unknown'} &middot;{' '}
                    From {formatCurrency(v.pricingGuidance.startingPrice, v.pricingGuidance.currency)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setInspectVenue(v)}
                  className="rounded-lg border border-[#EAEAEA] px-3 py-1.5 text-xs font-medium text-[#111111]"
                >
                  Inspect
                </button>
                {v.approvalStatus !== 'Approved' && (
                  <button
                    type="button"
                    onClick={() => setActionTarget({ venue: v, action: 'approve' })}
                    className="rounded-lg bg-[#346538] px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Approve & Publish
                  </button>
                )}
                {v.approvalStatus === 'Approved' && (
                  <button
                    type="button"
                    onClick={() => setActionTarget({ venue: v, action: 'pause' })}
                    className="rounded-lg border border-[#956400]/30 px-3 py-1.5 text-xs font-medium text-[#956400]"
                  >
                    Pause
                  </button>
                )}
                {v.approvalStatus === 'PendingReview' && (
                  <button
                    type="button"
                    onClick={() => setActionTarget({ venue: v, action: 'reject' })}
                    className="rounded-lg border border-[#9F2F2D]/30 px-3 py-1.5 text-xs font-medium text-[#9F2F2D]"
                  >
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditName(v.name);
                    setEditDescription(v.description);
                    setEditPrice(String(v.pricingGuidance.startingPrice));
                    setActionTarget({ venue: v, action: 'edit' });
                  }}
                  className="rounded-lg border border-[#EAEAEA] px-3 py-1.5 text-xs font-medium text-[#111111]"
                >
                  Edit Listing
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Venue Inspection Modal */}
      <Modal
        open={Boolean(inspectVenue)}
        onClose={() => setInspectVenue(null)}
        title={inspectVenue?.name || 'Venue Inspection'}
        maxWidthClass="max-w-2xl"
      >
        {inspectVenue && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {inspectVenue.photos.map((ph, idx) => (
                <img
                  key={idx}
                  src={resolveMediaUrl(ph.url)}
                  alt={ph.caption || inspectVenue.name}
                  className="h-28 w-full rounded-lg border border-[#EAEAEA] object-cover"
                />
              ))}
            </div>
            <p className="text-[#4E4D49]">{inspectVenue.description}</p>
            <div className="rounded-lg bg-[#FBFBFA] p-3 text-xs">
              <p>
                <strong>Address:</strong> {inspectVenue.address.line1}, {inspectVenue.address.cityName},{' '}
                {inspectVenue.address.state}
              </p>
              <p className="mt-1">
                <strong>Coordinates:</strong> [{inspectVenue.location.coordinates.join(', ')}]
              </p>
              <p className="mt-1">
                <strong>Facilities:</strong> {inspectVenue.facilities.join(', ') || 'None'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Moderation Modal */}
      <Modal
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={
          actionTarget ? `${actionTarget.action.toUpperCase()} Venue: ${actionTarget.venue.name}` : ''
        }
      >
        {actionTarget && (
          <div className="space-y-4">
            {actionTarget.action === 'edit' ? (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Venue Name</label>
                  <input
                    type="text"
                    minLength={3}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Description</label>
                  <textarea
                    rows={3}
                    minLength={20}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">
                    Starting Price ({actionTarget.venue.pricingGuidance.currency})
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#4E4D49]">
                  Moderation Reason {actionTarget.action === 'approve' ? '(optional)' : '(required)'}
                </label>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionTarget(null)}
                className="rounded-lg border border-[#EAEAEA] px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  saving ||
                  ((actionTarget.action === 'reject' || actionTarget.action === 'pause') &&
                    reason.trim().length < 3)
                }
                onClick={handleAction}
                className="rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Confirm'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
