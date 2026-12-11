import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarBlank,
  CheckCircle,
  Info,
  MapPin,
  Users
} from '@phosphor-icons/react';
import { apiFetch, ApiError, buildQueryString } from '../lib/api';
import {
  FACILITY_LABELS,
  PRICING_MODEL_LABELS,
  SLOT_LABELS,
  formatCurrency,
  formatDateDisplay,
  getTodayDateInput,
  resolveMediaUrl
} from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { SlotAvailabilityItem, SlotCode, VenueAvailabilityResponse, VenueDetail } from '../types';
import { AvailabilityCalendar } from '../components/venues/AvailabilityCalendar';
import { VenueMap } from '../components/map/VenueMap';

function addDays(dateStr: string, days: number): string {
  const dt = new Date(`${dateStr}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function VenueDetailPage() {
  const { venueId } = useParams<{ venueId: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [venue, setVenue] = useState<VenueDetail | null>(null);
  const [loadingVenue, setLoadingVenue] = useState(true);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);

  const [selectedSpaceId, setSelectedSpaceId] = useState('');
  const [startDate, setStartDate] = useState(getTodayDateInput());
  const [availability, setAvailability] = useState<VenueAvailabilityResponse | null>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  // Booking Request Form
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<SlotCode | ''>('');
  const [eventType, setEventType] = useState('');
  const [estimatedGuestCount, setEstimatedGuestCount] = useState('');
  const [contactName, setContactName] = useState(user?.name ?? '');
  const [contactEmail, setContactEmail] = useState(user?.email ?? '');
  const [contactPhone, setContactPhone] = useState(user?.phone ?? '');
  const [customerMessage, setCustomerMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [submittedConfirmation, setSubmittedConfirmation] = useState<{
    requestNumber: string;
    eventDate: string;
    slotCode: SlotCode;
    spaceName: string;
    nextStepMessage: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setContactName((prev) => prev || user.name);
      setContactEmail((prev) => prev || user.email);
      setContactPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (!venueId) return;
    setLoadingVenue(true);
    apiFetch<VenueDetail>(`/api/venues/${venueId}`)
      .then((res) => {
        setVenue(res.data);
        if (res.data.spaces.length > 0) {
          setSelectedSpaceId(res.data.spaces[0].id);
          setEstimatedGuestCount(String(res.data.spaces[0].capacity.minGuests));
        }
        if (res.data.eventTypes.length > 0) {
          setEventType(res.data.eventTypes[0]);
        }
      })
      .catch((err) => {
        showToast(err instanceof Error ? err.message : 'Venue not found.', 'error');
      })
      .finally(() => setLoadingVenue(false));
  }, [venueId, showToast]);

  const fetchAvailability = useCallback(async () => {
    if (!venue || !selectedSpaceId || !startDate) return;
    setLoadingAvailability(true);
    try {
      const endDate = addDays(startDate, 4);
      const qs = buildQueryString({
        startDate,
        endDate,
        spaceId: selectedSpaceId
      });
      const res = await apiFetch<VenueAvailabilityResponse>(
        `/api/venues/${venue.id}/availability${qs}`
      );
      setAvailability(res.data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not fetch availability.', 'error');
    } finally {
      setLoadingAvailability(false);
    }
  }, [venue, selectedSpaceId, startDate, showToast]);

  useEffect(() => {
    fetchAvailability();
  }, [fetchAvailability]);

  const handleSelectSlot = (date: string, slot: SlotAvailabilityItem) => {
    if (!slot.available) return;
    setSelectedDate(date);
    setSelectedSlot(slot.slotCode);
    setFormError('');
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!venue) return;

    if (!user) {
      navigate('/login', { state: { from: `/venues/${venue.slug || venue.id}` } });
      return;
    }

    if (user.role !== 'customer') {
      setFormError('Only Customer accounts can submit booking requests.');
      return;
    }

    if (!selectedDate || !selectedSlot) {
      setFormError('Please select an available date and time slot from the calendar.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        requestNumber: string;
        eventDate: string;
        slotCode: SlotCode;
        spaceName: string;
        nextStepMessage: string;
      }>('/api/venue-booking-requests', {
        method: 'POST',
        body: JSON.stringify({
          venueId: venue.id,
          spaceId: selectedSpaceId,
          eventDate: selectedDate,
          slotCode: selectedSlot,
          eventType,
          estimatedGuestCount: Number(estimatedGuestCount),
          customerContact: {
            name: contactName,
            email: contactEmail,
            phone: contactPhone
          },
          customerMessage: customerMessage || undefined
        })
      });

      setSubmittedConfirmation(res.data);
      showToast('Booking request submitted for partner review.', 'success');
      fetchAvailability();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        if (err.status === 409) {
          fetchAvailability();
        }
      } else {
        setFormError('Could not submit booking request.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingVenue) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-96 animate-pulse rounded-xl border border-[#EAEAEA] bg-white" />
      </div>
    );
  }

  if (!venue) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h2 className="text-2xl font-normal text-[#111111]">Venue not found</h2>
        <Link to="/" className="mt-4 inline-block text-sm font-medium text-[#111111] underline">
          Return to venue discovery
        </Link>
      </div>
    );
  }

  const photos = venue.photos.length > 0 ? venue.photos : [{ url: '', caption: venue.name, order: 0 }];
  const activePhoto = photos[activePhotoIndex] ?? photos[0];
  const activeSpace = venue.spaces.find((s) => s.id === selectedSpaceId) ?? venue.spaces[0];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#787774] hover:text-[#111111]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to all venues
      </Link>

      {/* Header */}
      <div className="mt-4 flex flex-col gap-4 border-b border-[#EAEAEA] pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {venue.venueType && (
              <span className="rounded-full bg-[#F3F2EE] px-2.5 py-0.5 text-xs font-medium text-[#4E4D49]">
                {venue.venueType.name}
              </span>
            )}
            <span className="text-xs text-[#787774]">Managed by {venue.partner.businessName}</span>
          </div>
          <h1 className="mt-2 text-3xl font-normal text-[#111111] sm:text-5xl">{venue.name}</h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-[#4E4D49]">
            <MapPin className="h-4 w-4 text-[#787774]" />
            {venue.address.line1}, {venue.address.cityName}, {venue.address.state}
          </p>
        </div>

        <div className="text-left md:text-right">
          <p className="text-xs text-[#787774]">Starting guidance</p>
          <p className="text-2xl font-semibold text-[#111111]">
            {formatCurrency(venue.pricingGuidance.startingPrice, venue.pricingGuidance.currency)}
            <span className="ml-1.5 text-xs font-normal text-[#787774]">
              {PRICING_MODEL_LABELS[venue.pricingGuidance.pricingModel]}
            </span>
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-[#4E4D49] md:justify-end">
            <Users className="h-3.5 w-3.5 text-[#787774]" />
            {venue.capacity.minGuests}–{venue.capacity.maxGuests} total guests
          </p>
        </div>
      </div>

      {/* Gallery */}
      <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-[#EAEAEA] bg-[#F3F2EE] lg:col-span-9">
          <div className="aspect-[16/9] w-full">
            <img
              src={resolveMediaUrl(activePhoto.url)}
              alt={activePhoto.caption || venue.name}
              className="h-full w-full object-cover"
            />
          </div>
          {activePhoto.caption && (
            <div className="border-t border-[#EAEAEA] bg-white px-4 py-2 text-xs text-[#787774]">
              {activePhoto.caption}
            </div>
          )}
        </div>

        <div className="flex gap-2 overflow-x-auto lg:col-span-3 lg:flex-col lg:overflow-y-auto">
          {photos.map((photo, idx) => (
            <button
              key={photo.id || idx}
              type="button"
              onClick={() => setActivePhotoIndex(idx)}
              className={`shrink-0 overflow-hidden rounded-lg border transition ${
                idx === activePhotoIndex
                  ? 'border-[#111111] ring-1 ring-[#111111]'
                  : 'border-[#EAEAEA] opacity-75 hover:opacity-100'
              }`}
            >
              <img
                src={resolveMediaUrl(photo.url)}
                alt={photo.caption || `View ${idx + 1}`}
                className="h-20 w-32 object-cover lg:h-24 lg:w-full"
              />
            </button>
          ))}
        </div>
      </div>

      {/* Main Content + Sticky Booking Form */}
      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-10 lg:col-span-7">
          {/* Overview */}
          <section>
            <h2 className="text-2xl font-normal text-[#111111]">About this venue</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#4E4D49]">
              {venue.description}
            </p>
            {venue.pricingGuidance.priceNote && (
              <p className="mt-4 rounded-lg border border-[#EAEAEA] bg-white px-4 py-3 text-xs text-[#4E4D49]">
                <strong className="text-[#111111]">Pricing note:</strong> {venue.pricingGuidance.priceNote}
              </p>
            )}
          </section>

          {/* Facilities & Event Types */}
          <section className="grid grid-cols-1 gap-6 border-t border-[#EAEAEA] pt-8 sm:grid-cols-2">
            <div>
              <h3 className="text-sm font-semibold text-[#111111]">Facilities</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {venue.facilities.map((slug) => (
                  <span
                    key={slug}
                    className="rounded-md border border-[#EAEAEA] bg-white px-2.5 py-1 text-xs text-[#4E4D49]"
                  >
                    {FACILITY_LABELS[slug] ?? slug}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#111111]">Ideal Event Types</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {venue.eventTypes.map((et) => (
                  <span
                    key={et}
                    className="rounded-md bg-[#F3F2EE] px-2.5 py-1 text-xs font-medium text-[#111111]"
                  >
                    {et}
                  </span>
                ))}
              </div>
            </div>
          </section>

          {/* Spaces & Live Availability Calendar */}
          <section className="border-t border-[#EAEAEA] pt-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-normal text-[#111111]">Spaces & Availability</h2>
                <p className="mt-1 text-sm text-[#787774]">
                  Availability is maintained individually per venue space. Select a space and slot below.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#4E4D49]">View from date</label>
                <div className="mt-1 flex items-center gap-2">
                  <CalendarBlank className="h-4 w-4 text-[#787774]" />
                  <input
                    type="date"
                    min={getTodayDateInput()}
                    value={startDate}
                    onChange={(e) => {
                      setStartDate(e.target.value);
                      setSelectedDate('');
                      setSelectedSlot('');
                    }}
                    className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-1.5 text-sm outline-none focus:border-[#111111]"
                  />
                </div>
              </div>
            </div>

            {/* Space Selector */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {venue.spaces.map((space) => {
                const active = space.id === selectedSpaceId;
                return (
                  <button
                    key={space.id}
                    type="button"
                    onClick={() => {
                      setSelectedSpaceId(space.id);
                      setSelectedDate('');
                      setSelectedSlot('');
                      setSubmittedConfirmation(null);
                      setEstimatedGuestCount(String(space.capacity.minGuests));
                    }}
                    className={`rounded-xl border p-4 text-left transition ${
                      active
                        ? 'border-[#111111] bg-white ring-1 ring-[#111111]'
                        : 'border-[#EAEAEA] bg-white hover:border-[#787774]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#111111]">{space.name}</span>
                      <span className="rounded bg-[#F3F2EE] px-2 py-0.5 text-[11px] text-[#4E4D49]">
                        {space.spaceType}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#787774]">
                      {space.capacity.minGuests}–{space.capacity.maxGuests} guests &middot;{' '}
                      <span className="font-medium text-[#111111]">
                        {formatCurrency(space.pricing.basePrice, space.pricing.currency)}
                      </span>{' '}
                      {PRICING_MODEL_LABELS[space.pricing.pricingModel]}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-5">
              <AvailabilityCalendar
                availability={availability}
                selectedSpaceId={selectedSpaceId}
                selectedDate={selectedDate}
                selectedSlot={selectedSlot}
                onSelectSlot={handleSelectSlot}
                loading={loadingAvailability}
              />
            </div>
          </section>

          {/* Location Map */}
          <section className="border-t border-[#EAEAEA] pt-8">
            <h2 className="text-2xl font-normal text-[#111111]">Location & Map</h2>
            <p className="mt-1 text-sm text-[#4E4D49]">
              {venue.address.line1}, {venue.address.cityName}, {venue.address.state}{' '}
              {venue.address.postalCode}
            </p>
            <div className="mt-4">
              <VenueMap
                venues={[venue]}
                center={[venue.location.coordinates[1], venue.location.coordinates[0]]}
                heightClass="h-72"
              />
            </div>
          </section>
        </div>

        {/* Sticky Booking Request Panel */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-xl border border-[#EAEAEA] bg-white p-6">
            {submittedConfirmation ? (
              <div className="space-y-4">
                <div className="flex items-center gap-2.5 text-[#346538]">
                  <CheckCircle weight="fill" className="h-6 w-6" />
                  <h3 className="text-lg font-semibold text-[#111111]">
                    Booking Request Submitted
                  </h3>
                </div>

                <div className="rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] p-4 text-sm">
                  <p className="font-mono-code text-xs text-[#787774]">
                    REQUEST #{submittedConfirmation.requestNumber}
                  </p>
                  <p className="mt-2 font-medium text-[#111111]">
                    {submittedConfirmation.spaceName}
                  </p>
                  <p className="mt-0.5 text-[#4E4D49]">
                    {formatDateDisplay(submittedConfirmation.eventDate)} &middot;{' '}
                    {SLOT_LABELS[submittedConfirmation.slotCode]}
                  </p>
                  <div className="mt-3 rounded-md bg-[#FBF3DB] px-3 py-2 text-xs text-[#956400]">
                    Status: <strong>Pending Partner Review</strong> — Not yet a confirmed booking.
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#4E4D49]">
                  {submittedConfirmation.nextStepMessage}
                </p>

                <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                  <Link
                    to="/my-requests"
                    className="flex-1 rounded-lg bg-[#111111] py-2.5 text-center text-sm font-medium text-white"
                  >
                    Track My Requests
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedConfirmation(null);
                      setSelectedDate('');
                      setSelectedSlot('');
                    }}
                    className="flex-1 rounded-lg border border-[#EAEAEA] py-2.5 text-sm font-medium text-[#111111]"
                  >
                    Submit Another
                  </button>
                </div>
              </div>
            ) : (
              <>
                <h3 className="text-xl font-normal text-[#111111]">Request this venue</h3>
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-[#FBF3DB] px-3.5 py-2.5 text-xs text-[#956400]">
                  <Info weight="fill" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Submitting a booking request is <strong>not an instant confirmation</strong>. The
                    venue partner reviews availability and confirms or responds directly.
                  </span>
                </div>

                <form onSubmit={handleSubmitRequest} className="mt-5 space-y-4">
                  <div className="rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] p-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#787774]">Selected space</span>
                      <span className="font-semibold text-[#111111]">{activeSpace?.name}</span>
                    </div>
                    <div className="mt-1 flex justify-between">
                      <span className="text-[#787774]">Date & slot</span>
                      <span className="font-mono-code font-medium text-[#111111]">
                        {selectedDate && selectedSlot
                          ? `${selectedDate} · ${selectedSlot}`
                          : 'Pick from availability calendar'}
                      </span>
                    </div>
                  </div>

                  {formError && (
                    <div className="rounded-lg border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3.5 py-2.5 text-xs text-[#9F2F2D]">
                      {formError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#4E4D49]">Event type</label>
                      <select
                        required
                        value={eventType}
                        onChange={(e) => setEventType(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
                      >
                        {venue.eventTypes.map((et) => (
                          <option key={et} value={et}>
                            {et}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#4E4D49]">
                        Estimated guests ({activeSpace?.capacity.minGuests}–{activeSpace?.capacity.maxGuests})
                      </label>
                      <input
                        type="number"
                        required
                        min={activeSpace?.capacity.minGuests ?? 1}
                        max={activeSpace?.capacity.maxGuests ?? 10000}
                        value={estimatedGuestCount}
                        onChange={(e) => setEstimatedGuestCount(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4E4D49]">Your name</label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Full name"
                      className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-[#4E4D49]">Email</label>
                      <input
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#4E4D49]">Phone</label>
                      <input
                        type="tel"
                        required
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4E4D49]">
                      Event notes / requirements (optional)
                    </label>
                    <textarea
                      rows={3}
                      value={customerMessage}
                      onChange={(e) => setCustomerMessage(e.target.value)}
                      placeholder="Share catering preferences, AV setup, or setup timing..."
                      className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full rounded-lg bg-[#111111] py-3 text-sm font-medium text-white transition hover:bg-[#333333] disabled:opacity-50"
                  >
                    {!user
                      ? 'Sign in to Submit Request'
                      : submitting
                      ? 'Submitting Request...'
                      : 'Submit Booking Request'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
