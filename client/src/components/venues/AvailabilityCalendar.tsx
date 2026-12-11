import { CalendarBlank, CheckCircle, Clock, Prohibit } from '@phosphor-icons/react';
import { SlotAvailabilityItem, SlotCode, VenueAvailabilityResponse } from '../../types';
import { formatDateDisplay } from '../../lib/format';

export function AvailabilityCalendar({
  availability,
  selectedSpaceId,
  selectedDate,
  selectedSlot,
  onSelectSlot,
  loading
}: {
  availability: VenueAvailabilityResponse | null;
  selectedSpaceId: string;
  selectedDate: string;
  selectedSlot: SlotCode | '';
  onSelectSlot: (date: string, slot: SlotAvailabilityItem) => void;
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="rounded-xl border border-[#EAEAEA] bg-white p-6">
        <div className="h-5 w-48 animate-pulse rounded bg-[#F3F2EE]" />
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="h-24 animate-pulse rounded-lg bg-[#F7F6F3]" />
          <div className="h-24 animate-pulse rounded-lg bg-[#F7F6F3]" />
        </div>
      </div>
    );
  }

  const activeSpace = availability?.spaces.find((s) => s.spaceId === selectedSpaceId) ?? availability?.spaces[0];

  if (!activeSpace) {
    return (
      <div className="rounded-xl border border-[#EAEAEA] bg-white p-6 text-sm text-[#787774]">
        Select a venue space and date range to inspect live slot availability.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {activeSpace.dates.map((day) => (
        <div key={day.date} className="rounded-xl border border-[#EAEAEA] bg-white p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#111111]">
              <CalendarBlank className="h-4 w-4 text-[#787774]" />
              <span>{formatDateDisplay(day.date)}</span>
            </div>
            <span className="font-mono-code text-xs text-[#787774]">{day.date}</span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {day.slots.map((slot) => {
              const isSelected = selectedDate === day.date && selectedSlot === slot.slotCode;
              return (
                <button
                  key={slot.slotCode}
                  type="button"
                  disabled={!slot.available}
                  onClick={() => onSelectSlot(day.date, slot)}
                  className={`flex items-center justify-between rounded-lg border p-3 text-left transition ${
                    !slot.available
                      ? 'cursor-not-allowed border-[#EAEAEA] bg-[#F7F6F3] text-[#787774] opacity-70'
                      : isSelected
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#EAEAEA] bg-white text-[#111111] hover:border-[#111111]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{slot.label}</div>
                    <div
                      className={`font-mono-code mt-0.5 flex items-center gap-1 text-xs ${
                        isSelected ? 'text-white/80' : 'text-[#787774]'
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" />
                      {slot.startTime} – {slot.endTime}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-medium">
                    {slot.available ? (
                      <>
                        <CheckCircle
                          weight="fill"
                          className={`h-4 w-4 ${isSelected ? 'text-white' : 'text-[#346538]'}`}
                        />
                        <span>{isSelected ? 'Selected' : 'Available'}</span>
                      </>
                    ) : (
                      <>
                        <Prohibit className="h-4 w-4 text-[#9F2F2D]" />
                        <span>Unavailable</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
