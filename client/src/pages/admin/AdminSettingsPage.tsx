import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiError } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { AuditLogEntry, SupportSettings } from '../../types';
import { AdminLayout } from './AdminLayout';

export function AdminSettingsPage() {
  const { showToast } = useToast();
  const [settings, setSettings] = useState<SupportSettings | null>(null);
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [sRes, lRes] = await Promise.all([
        apiFetch<SupportSettings>('/api/admin/settings'),
        apiFetch<AuditLogEntry[]>('/api/admin/audit-logs?limit=25')
      ]);
      setSettings(sRes.data);
      setLogs(lRes.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load settings.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          supportEmail: settings.supportEmail,
          supportPhone: settings.supportPhone,
          supportHours: settings.supportHours,
          defaultCurrency: settings.defaultCurrency,
          maxAdvanceDays: Number(settings.maxAdvanceDays ?? 540),
          bookingPolicyNotice: settings.bookingPolicyNotice
        })
      });
      showToast('Operational settings saved & audit logged.', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout>
      <div className="space-y-8">
        {/* Platform Settings */}
        <section className="rounded-xl border border-[#EAEAEA] bg-white p-6">
          <h2 className="text-2xl font-normal text-[#111111]">Support & Operational Settings</h2>
          {settings && (
            <form onSubmit={handleSaveSettings} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Support Email</label>
                  <input
                    type="email"
                    required
                    value={settings.supportEmail}
                    onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Support Phone</label>
                  <input
                    type="text"
                    required
                    value={settings.supportPhone}
                    onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Support Hours</label>
                  <input
                    type="text"
                    required
                    value={settings.supportHours}
                    onChange={(e) => setSettings({ ...settings, supportHours: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Default Currency</label>
                  <input
                    type="text"
                    required
                    value={settings.defaultCurrency}
                    onChange={(e) => setSettings({ ...settings, defaultCurrency: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E4D49]">Max Advance Horizon (days)</label>
                  <input
                    type="number"
                    min={30}
                    max={1095}
                    value={settings.maxAdvanceDays ?? 540}
                    onChange={(e) => setSettings({ ...settings, maxAdvanceDays: Number(e.target.value) })}
                    className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E4D49]">Booking Policy Notice</label>
                <textarea
                  rows={2}
                  value={settings.bookingPolicyNotice}
                  onChange={(e) => setSettings({ ...settings, bookingPolicyNotice: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#111111] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </button>
            </form>
          )}
        </section>

        {/* Audit Trail */}
        <section className="rounded-xl border border-[#EAEAEA] bg-white p-6">
          <h2 className="text-2xl font-normal text-[#111111]">Administrative Audit Trail</h2>
          <p className="mt-1 text-xs text-[#787774]">
            Immutable log of all partner verifications, venue moderation, taxonomy updates, and settings changes.
          </p>

          <div className="mt-5 space-y-2.5">
            {logs.map((log) => (
              <div key={log.id} className="rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-code font-semibold text-[#111111]">{log.action}</span>
                  <span className="font-mono-code text-[#787774]">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-[#4E4D49]">
                  Target: <strong>{log.targetEntityType}</strong> ({log.targetEntityId}) &middot; Actor:{' '}
                  {log.actorId?.email || log.actorRole}
                </p>
                {log.reason && <p className="mt-0.5 text-[#787774]">Reason: {log.reason}</p>}
              </div>
            ))}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
