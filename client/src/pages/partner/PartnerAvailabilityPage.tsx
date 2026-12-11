import React, { useCallback, useEffect, useState } from 'react';
import { LockKey, LockKeyOpen, PhoneCall } from '@phosphor-icons/react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch, ApiError, buildQueryString } from '../../lib/api';
import { formatDateDisplay, getTodayDateInput } from '../../lib/format';
import {
  OfflineBlock,
  OfflineBlockType,
  PartnerVenue,
  SlotCode,
  VenueAvailabilityResponse
} from '../../types';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { PartnerLayout } from './PartnerLayout';

export function PartnerAvailabilityPage() {
  const { partnerProfile } = useAuth();
  const { showToast } = useToast();

  const [venues, setVenues] = useState<PartnerVenue[]>([]);
  const [selectedVenueId, setSelectedVenueId] = useState('');
  const [selectedSpaceId, setSelectedSpaceId] = useState('');
  const [startDate, setStartDate] = useState(getTodayDateInput());
  const [availability, setAvailability] = useState<VenueAvailabilityResponse | null>(null);
  const [offlineBlocks, setOfflineBlocks] = useState<OfflineBlock[]>([]);
  const [loading, setLoading] = useState(true);

  // Offline Block Modal
  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockDate, setBlockDate] = useState(getTodayDateInput());
  const [blockSlots, setBlockSlots] = useState<SlotCode[]>(['EVENING']);
  const [blockType, setBlockType] = useState<OfflineBlockType>('TelephoneBooking');
  const [referenceName, setReferenceName] = useState('');
  const [referencePhone, setReferencePhone] = useState('');
  const [notes, setNotes] = useState('');
  const [savingBlock, setSavingBlock] = useState(false);

  useEffect(() => {
    if (!partnerProfile) {
      setLoading(false);
      return;
    }
    apiFetch<PartnerVenue[]>('/api/partner/venues')
      .then((res) => {
        setVenues(res.data);
        if (res.data.length > 0) {
          setSelectedVenueId(res.data[0].id);
          if (res.data[0].spaces.length > 0) {
            setSelectedSpaceId(res.data[0].spaces[0].id);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [partnerProfile]);

  const loadAvailabilityAndBlocks = useCallback(async () => {
    if (!selectedVenueId || !startDate) return;
    const end = new Date(`${startDate}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 6);
    const endDate = end.toISOString().slice(0, 10);

    try {
      const qs = buildQueryString({
        startDate,
        endDate,
        spaceId: selectedSpaceId || undefined
      });
      const [avRes, blkRes] = await Promise.all([
        apiFetch<VenueAvailabilityResponse>(`/api/partner/venues/${selectedVenueId}/availability${qs}`),
        apiFetch<OfflineBlock[]>(`/api/partner/venues/${selectedVenueId}/offline-blocks`)
      ]);
      setAvailability(avRes.data);
      setOfflineBlocks(blkRes.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load availability.', 'error');
    }
  }, [selectedVenueId, selectedSpaceId, startDate, showToast]);

  useEffect(() => {
    loadAvailabilityAndBlocks();
  }, [loadAvailabilityAndBlocks]);

  const handleToggleSlot = async (
    spaceId: string,
    date: string,
    slotCode: SlotCode,
    currentStatus: string
  ) => {
    const nextStatus = currentStatus === 'Available' ? 'Unavailable' : 'Available';
    try {
      await apiFetch(`/api/partner/venues/${selectedVenueId}/availability`, {
        method: 'PUT',
        body: JSON.stringify({
          spaceId,
          date,
          slots: [{ slotCode, status: nextStatus }]
        })
      });
      showToast(`Marked ${slotCode} on ${date} as ${nextStatus}.`, 'success');
      loadAvailabilityAndBlocks();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Cannot update slot status.', 'error');
    }
  };

  const handleCreateOfflineBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVenueId || !selectedSpaceId || blockSlots.length === 0) return;
    setSavingBlock(true);
    try {
      await apiFetch(`/api/partner/venues/${selectedVenueId}/offline-blocks`, {
        method: 'POST',
        body: JSON.stringify({
          spaceId: selectedSpaceId,
          date: blockDate,
          slotCodes: blockSlots,
          blockType,
          referenceName: referenceName || undefined,
          referencePhone: referencePhone || undefined,
          notes: notes || undefined
        })
      });
      showToast('Offline booking block recorded; availability updated immediately.', 'success');
      setBlockModalOpen(false);
      setReferenceName('');
      setReferencePhone('');
      setNotes('');
      loadAvailabilityAndBlocks();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not record offline block.', 'error');
    } finally {
      setSavingBlock(false);
    }
  };

  const handleReleaseBlock = async (blockId: string) => {
    try {
      await apiFetch(`/api/partner/venues/${selectedVenueId}/offline-blocks/${blockId}/release`, {
        method: 'PATCH'
      });
      showToast('Offline block released and slots reopened.', 'success');
      loadAvailabilityAndBlocks();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to release block.', 'error');
    }
  };

  const activeVenue = venues.find((v) => v.id === selectedVenueId);
  const activeSpaceView =
    availability?.spaces.find((s) => s.spaceId === selectedSpaceId) ?? availability?.spaces[0];

  return (
    <PartnerLayout>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-normal text-[#111111]">Availability & Offline Bookings</h2>
          <p className="text-sm text-[#787774]">
            Manage per-space slots and record telephone or walk-in bookings to immediately block inventory.
          </p>
        </div>

        {selectedVenueId && selectedSpaceId && (
          <button
            type="button"
            onClick={() => {
              setBlockDate(startDate);
              setBlockModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white"
          >
            <PhoneCall className="h-4 w-4" />
            Record Offline Booking
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-[#4E4D49]">Venue</label>
          <select
            value={selectedVenueId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedVenueId(id);
              const v = venues.find((item) => item.id === id);
              setSelectedSpaceId(v?.spaces[0]?.id ?? '');
            }}
            className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
          >
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#4E4D49]">Space</label>
          <select
            value={selectedSpaceId}
            onChange={(e) => setSelectedSpaceId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
          >
            {(activeVenue?.spaces ?? []).map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#4E4D49]">7-Day Window Starting</label>
          <input
            type="date"
            min={getTodayDateInput()}
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
          />
        </div>
      </div>

      {/* 7-Day Slot Calendar */}
      {loading ? (
        <div className="mt-6 h-48 animate-pulse rounded-xl border border-[#EAEAEA] bg-white" />
      ) : activeSpaceView ? (
        <div className="mt-6 space-y-3">
          {activeSpaceView.dates.map((day) => (
            <div key={day.date} className="rounded-xl border border-[#EAEAEA] bg-white p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold text-[#111111]">
                  {formatDateDisplay(day.date)}
                </span>
                <span className="font-mono-code text-xs text-[#787774]">{day.date}</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {day.slots.map((slot) => {
                  const isLocked = slot.status === 'Booked' || slot.status === 'OfflineBlocked';
                  const isOverlap = slot.blockingReason === 'Overlap';
                  return (
                    <div
                      key={slot.slotCode}
                      className="flex flex-col justify-between rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] p-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#111111]">
                            {slot.label}
                          </span>
                          <Badge label={slot.status} />
                        </div>
                        <p className="font-mono-code mt-1 text-[11px] text-[#787774]">
                          {slot.startTime}–{slot.endTime}
                        </p>
                        {slot.note && (
                          <p className="mt-1 text-[11px] text-[#4E4D49]">{slot.note}</p>
                        )}
                      </div>

                      {!isLocked && !isOverlap && (
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleSlot(
                              activeSpaceView.spaceId,
                              day.date,
                              slot.slotCode,
                              slot.status
                            )
                          }
                          className="mt-3 inline-flex items-center justify-center gap-1 rounded border border-[#EAEAEA] bg-white py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                        >
                          {slot.status === 'Available' ? (
                            <>
                              <LockKey className="h-3.5 w-3.5" />
                              Mark Unavailable
                            </>
                          ) : (
                            <>
                              <LockKeyOpen className="h-3.5 w-3.5" />
                              Reopen Slot
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {/* Offline Blocks Log */}
      <div className="mt-10">
        <h3 className="text-lg font-semibold text-[#111111]">Offline & Telephone Blocks</h3>
        <div className="mt-3 space-y-2.5">
          {offlineBlocks.length === 0 ? (
            <p className="rounded-xl border border-[#EAEAEA] bg-white p-5 text-sm text-[#787774]">
              No offline booking blocks recorded for this venue.
            </p>
          ) : (
            offlineBlocks.map((blk) => (
              <div
                key={blk.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[#EAEAEA] bg-white p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-code text-xs font-semibold text-[#111111]">
                      {blk.date}
                    </span>
                    <Badge label={blk.status} />
                    <span className="text-xs font-medium text-[#4E4D49]">{blk.blockType}</span>
                  </div>
                  <p className="mt-1 text-xs text-[#4E4D49]">
                    Slots: {blk.slotCodes.join(', ')}
                    {typeof blk.spaceId === 'object' && blk.spaceId ? ` · ${blk.spaceId.name}` : ''}
                    {blk.referenceName ? ` · Ref: ${blk.referenceName}` : ''}
                    {blk.referencePhone ? ` (${blk.referencePhone})` : ''}
                  </p>
                  {blk.notes && <p className="mt-0.5 text-xs text-[#787774]">{blk.notes}</p>}
                </div>

                {blk.status === 'Active' && (
                  <button
                    type="button"
                    onClick={() => handleReleaseBlock(blk.id)}
                    className="rounded-lg border border-[#EAEAEA] px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
                  >
                    Release Block
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Create Offline Block Modal */}
      <Modal
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Record Offline / Telephone Booking"
        subtitle="Immediately blocks selected space slots from customer requests."
      >
        <form onSubmit={handleCreateOfflineBlock} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Date</label>
              <input
                type="date"
                required
                min={getTodayDateInput()}
                value={blockDate}
                onChange={(e) => setBlockDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Block Type</label>
              <select
                value={blockType}
                onChange={(e) => setBlockType(e.target.value as OfflineBlockType)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              >
                <option value="TelephoneBooking">Telephone Booking</option>
                <option value="WalkInBooking">Walk-In Booking</option>
                <option value="Maintenance">Maintenance</option>
                <option value="PrivateHold">Private Hold</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4E4D49]">Slots to Block</label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(['MORNING', 'AFTERNOON', 'EVENING', 'FULL_DAY'] as SlotCode[]).map((code) => {
                const active = blockSlots.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() =>
                      setBlockSlots((prev) =>
                        prev.includes(code)
                          ? prev.length > 1
                            ? prev.filter((c) => c !== code)
                            : prev
                          : [...prev, code]
                      )
                    }
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#EAEAEA] text-[#4E4D49]'
                    }`}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Client Name (optional)</label>
              <input
                type="text"
                value={referenceName}
                onChange={(e) => setReferenceName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Client Phone (optional)</label>
              <input
                type="tel"
                value={referencePhone}
                onChange={(e) => setReferencePhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4E4D49]">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBlockModalOpen(false)}
              className="rounded-lg border border-[#EAEAEA] px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingBlock}
              className="rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {savingBlock ? 'Blocking...' : 'Save Offline Block'}
            </button>
          </div>
        </form>
      </Modal>
    </PartnerLayout>
  );
}
