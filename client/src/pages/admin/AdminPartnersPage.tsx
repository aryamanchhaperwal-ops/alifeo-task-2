import { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiError, buildQueryString } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { PartnerVerificationStatus, VenuePartner } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { AdminLayout } from './AdminLayout';

export function AdminPartnersPage() {
  const { showToast } = useToast();
  const [partners, setPartners] = useState<VenuePartner[]>([]);
  const [statusFilter, setStatusFilter] = useState<PartnerVerificationStatus | ''>('');
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const [actionTarget, setActionTarget] = useState<{
    partner: VenuePartner;
    action: 'approve' | 'reject' | 'pause' | 'edit';
  } | null>(null);
  const [reason, setReason] = useState('');
  const [editBusinessName, setEditBusinessName] = useState('');
  const [editContactPhone, setEditContactPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const loadPartners = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString({ verificationStatus: statusFilter, q });
      const res = await apiFetch<VenuePartner[]>(`/api/admin/partners${qs}`);
      setPartners(res.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load partners.', 'error');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, q, showToast]);

  useEffect(() => {
    loadPartners();
  }, [loadPartners]);

  const handleAction = async () => {
    if (!actionTarget) return;
    setSaving(true);
    try {
      const body =
        actionTarget.action === 'edit'
          ? {
              action: 'edit',
              updates: {
                businessName: editBusinessName,
                contactPhone: editContactPhone
              }
            }
          : {
              action: actionTarget.action,
              reason: reason || undefined
            };
      await apiFetch(`/api/admin/partners/${actionTarget.partner.id || actionTarget.partner._id}`, {
        method: 'PATCH',
        body: JSON.stringify(body)
      });
      showToast('Partner record updated and audit logged.', 'success');
      setActionTarget(null);
      setReason('');
      loadPartners();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Action failed.', 'error');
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
          placeholder="Search partner business or email..."
          className="w-full rounded-lg border border-[#EAEAEA] bg-white px-3.5 py-2 text-sm outline-none focus:border-[#111111] sm:max-w-xs"
        />
        <div className="flex flex-wrap gap-1.5">
          {(['', 'Pending', 'Approved', 'Paused', 'Rejected'] as const).map((s) => (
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
          {partners.map((p) => (
            <div
              key={p._id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-[#EAEAEA] bg-white p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-[#111111]">{p.businessName}</h3>
                  <Badge label={p.verificationStatus} />
                </div>
                <p className="mt-1 text-xs text-[#4E4D49]">
                  {p.contactName} &middot; {p.contactEmail} &middot; {p.contactPhone}
                </p>
                <p className="mt-0.5 text-xs text-[#787774]">
                  {p.address.line1}, {p.address.city}, {p.address.state}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {p.verificationStatus !== 'Approved' && (
                  <button
                    type="button"
                    onClick={() => setActionTarget({ partner: p, action: 'approve' })}
                    className="rounded-lg bg-[#346538] px-3 py-1.5 text-xs font-medium text-white"
                  >
                    Approve
                  </button>
                )}
                {p.verificationStatus === 'Approved' && (
                  <button
                    type="button"
                    onClick={() => setActionTarget({ partner: p, action: 'pause' })}
                    className="rounded-lg border border-[#956400]/30 px-3 py-1.5 text-xs font-medium text-[#956400]"
                  >
                    Pause
                  </button>
                )}
                {p.verificationStatus === 'Pending' && (
                  <button
                    type="button"
                    onClick={() => setActionTarget({ partner: p, action: 'reject' })}
                    className="rounded-lg border border-[#9F2F2D]/30 px-3 py-1.5 text-xs font-medium text-[#9F2F2D]"
                  >
                    Reject
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditBusinessName(p.businessName);
                    setEditContactPhone(p.contactPhone);
                    setActionTarget({ partner: p, action: 'edit' });
                  }}
                  className="rounded-lg border border-[#EAEAEA] px-3 py-1.5 text-xs font-medium text-[#111111]"
                >
                  Edit
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={
          actionTarget
            ? `${actionTarget.action.toUpperCase()} Partner: ${actionTarget.partner.businessName}`
            : ''
        }
      >
        {actionTarget && (
          <div className="space-y-4">
            {actionTarget.action === 'edit' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Business Name</label>
                  <input
                    type="text"
                    value={editBusinessName}
                    onChange={(e) => setEditBusinessName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Contact Phone</label>
                  <input
                    type="text"
                    value={editContactPhone}
                    onChange={(e) => setEditContactPhone(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#4E4D49]">
                  Audit Reason {actionTarget.action === 'approve' ? '(optional)' : '(required)'}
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
