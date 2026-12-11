import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Buildings, Plus, Trash, UploadSimple } from '@phosphor-icons/react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch, ApiError } from '../../lib/api';
import { formatCurrency, resolveMediaUrl } from '../../lib/format';
import { City, FacilityOption, PartnerVenue, PricingModel, SpaceType, VenueCategory, VenueSpace } from '../../types';
import { LocationPickerMap } from '../../components/map/LocationPickerMap';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { PartnerLayout } from './PartnerLayout';

export function PartnerVenuesPage() {
  const { partnerProfile } = useAuth();
  const { showToast } = useToast();

  const [venues, setVenues] = useState<PartnerVenue[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [categories, setCategories] = useState<VenueCategory[]>([]);
  const [facilities, setFacilities] = useState<FacilityOption[]>([]);
  const [eventTypeChoices, setEventTypeChoices] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // Create/Edit Venue Modal
  const [venueModalOpen, setVenueModalOpen] = useState(false);
  const [editingVenue, setEditingVenue] = useState<PartnerVenue | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [venueType, setVenueType] = useState('');
  const [selectedEvents, setSelectedEvents] = useState<string[]>(['Corporate Offsite']);
  const [line1, setLine1] = useState('');
  const [cityId, setCityId] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [lng, setLng] = useState(77.5946);
  const [lat, setLat] = useState(12.9716);
  const [minGuests, setMinGuests] = useState('40');
  const [maxGuests, setMaxGuests] = useState('250');
  const [startingPrice, setStartingPrice] = useState('65000');
  const [pricingModel, setPricingModel] = useState<PricingModel>('per_slot');
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>(['parking', 'ac']);
  const [savingVenue, setSavingVenue] = useState(false);

  // Space Modal (create & edit)
  const [spaceModalVenue, setSpaceModalVenue] = useState<PartnerVenue | null>(null);
  const [editingSpace, setEditingSpace] = useState<VenueSpace | null>(null);
  const [spaceName, setSpaceName] = useState('');
  const [spaceType, setSpaceType] = useState<SpaceType>('Indoor');
  const [spaceMinGuests, setSpaceMinGuests] = useState('30');
  const [spaceMaxGuests, setSpaceMaxGuests] = useState('200');
  const [spacePrice, setSpacePrice] = useState('65000');
  const [spaceIsActive, setSpaceIsActive] = useState(true);
  const [savingSpace, setSavingSpace] = useState(false);

  // Delete Venue Modal
  const [deleteTargetVenue, setDeleteTargetVenue] = useState<PartnerVenue | null>(null);
  const [deletingVenue, setDeletingVenue] = useState(false);

  // Photos Modal
  const [photoModalVenue, setPhotoModalVenue] = useState<PartnerVenue | null>(null);
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const loadData = useCallback(async () => {
    if (!partnerProfile) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [vRes, cRes, catRes, facRes] = await Promise.all([
        apiFetch<PartnerVenue[]>('/api/partner/venues'),
        apiFetch<City[]>('/api/meta/cities'),
        apiFetch<VenueCategory[]>('/api/meta/categories'),
        apiFetch<{ facilities: FacilityOption[]; eventTypes: string[] }>('/api/meta/facilities')
      ]);
      setVenues(vRes.data);
      setCities(cRes.data);
      setCategories(catRes.data);
      setFacilities(facRes.data.facilities);
      setEventTypeChoices(facRes.data.eventTypes);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load partner venues.', 'error');
    } finally {
      setLoading(false);
    }
  }, [partnerProfile, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateVenue = () => {
    setEditingVenue(null);
    setName('');
    setDescription('');
    setVenueType(categories[0]?._id ?? '');
    setSelectedEvents(['Corporate Offsite']);
    setLine1('');
    const firstCity = cities[0];
    setCityId(firstCity?._id ?? '');
    setStateName(firstCity?.state ?? 'Karnataka');
    setLng(firstCity?.centerLocation.coordinates[0] ?? 77.5946);
    setLat(firstCity?.centerLocation.coordinates[1] ?? 12.9716);
    setMinGuests('40');
    setMaxGuests('250');
    setStartingPrice('65000');
    setPricingModel('per_slot');
    setSelectedFacilities(['parking', 'ac']);
    setVenueModalOpen(true);
  };

  const openEditVenue = (v: PartnerVenue) => {
    setEditingVenue(v);
    setName(v.name);
    setDescription(v.description);
    setVenueType(v.venueType?._id || v.venueType?.id || categories[0]?._id || '');
    setSelectedEvents(v.eventTypes);
    setLine1(v.address.line1);
    setCityId(v.address.cityId || cities[0]?._id || '');
    setStateName(v.address.state);
    setLng(v.location.coordinates[0]);
    setLat(v.location.coordinates[1]);
    setMinGuests(String(v.capacity.minGuests));
    setMaxGuests(String(v.capacity.maxGuests));
    setStartingPrice(String(v.pricingGuidance.startingPrice));
    setPricingModel(v.pricingGuidance.pricingModel);
    setSelectedFacilities(v.facilities);
    setVenueModalOpen(true);
  };

  const handleSaveVenue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVenue(true);
    try {
      const payload = {
        name,
        description,
        venueType,
        eventTypes: selectedEvents,
        address: {
          line1,
          cityId,
          state: stateName,
          country: 'India'
        },
        location: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        capacity: { minGuests: Number(minGuests), maxGuests: Number(maxGuests) },
        pricingGuidance: {
          currency: 'INR',
          startingPrice: Number(startingPrice),
          pricingModel
        },
        facilities: selectedFacilities,
        submitForReview: true
      };

      if (editingVenue) {
        await apiFetch(`/api/partner/venues/${editingVenue.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        showToast('Venue updated successfully.', 'success');
      } else {
        await apiFetch('/api/partner/venues', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('Venue created and submitted for admin review.', 'success');
      }
      setVenueModalOpen(false);
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not save venue.', 'error');
    } finally {
      setSavingVenue(false);
    }
  };

  const handleTogglePublish = async (v: PartnerVenue) => {
    try {
      await apiFetch(`/api/partner/venues/${v.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: !v.isPublished })
      });
      showToast(v.isPublished ? 'Venue unpublished.' : 'Venue published live.', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Unable to change publish state.', 'error');
    }
  };

  const openAddSpace = (venue: PartnerVenue) => {
    setSpaceModalVenue(venue);
    setEditingSpace(null);
    setSpaceName('');
    setSpaceType('Indoor');
    setSpaceMinGuests('30');
    setSpaceMaxGuests('200');
    setSpacePrice('65000');
    setSpaceIsActive(true);
  };

  const openEditSpace = (venue: PartnerVenue, sp: VenueSpace) => {
    setSpaceModalVenue(venue);
    setEditingSpace(sp);
    setSpaceName(sp.name);
    setSpaceType(sp.spaceType);
    setSpaceMinGuests(String(sp.capacity.minGuests));
    setSpaceMaxGuests(String(sp.capacity.maxGuests));
    setSpacePrice(String(sp.pricing.basePrice));
    setSpaceIsActive(sp.isActive !== false);
  };

  const handleSaveSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spaceModalVenue) return;
    setSavingSpace(true);
    try {
      const payload = {
        name: spaceName,
        spaceType,
        capacity: { minGuests: Number(spaceMinGuests), maxGuests: Number(spaceMaxGuests) },
        pricing: { basePrice: Number(spacePrice), currency: 'INR', pricingModel: 'per_slot' },
        ...(editingSpace ? { isActive: spaceIsActive } : {})
      };

      if (editingSpace) {
        await apiFetch(`/api/partner/venues/${spaceModalVenue.id}/spaces/${editingSpace.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        showToast('Space updated successfully.', 'success');
      } else {
        await apiFetch(`/api/partner/venues/${spaceModalVenue.id}/spaces`, {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('Space added to venue.', 'success');
      }
      setSpaceModalVenue(null);
      setEditingSpace(null);
      setSpaceName('');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not save space.', 'error');
    } finally {
      setSavingSpace(false);
    }
  };

  const handleDeleteVenue = async () => {
    if (!deleteTargetVenue) return;
    setDeletingVenue(true);
    try {
      await apiFetch(`/api/partner/venues/${deleteTargetVenue.id}`, {
        method: 'DELETE'
      });
      showToast('Venue deleted.', 'success');
      setDeleteTargetVenue(null);
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not delete venue.', 'error');
    } finally {
      setDeletingVenue(false);
    }
  };

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!photoModalVenue || !e.target.files?.length) return;
    const formData = new FormData();
    Array.from(e.target.files).forEach((file) => formData.append('photos', file));
    setUploadingPhotos(true);
    try {
      const res = await apiFetch<PartnerVenue['photos']>(
        `/api/partner/venues/${photoModalVenue.id}/photos`,
        {
          method: 'POST',
          body: formData
        }
      );
      setPhotoModalVenue({ ...photoModalVenue, photos: res.data });
      showToast('Photos uploaded successfully.', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Photo upload failed.', 'error');
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  };

  const handleMovePhoto = async (idx: number, dir: -1 | 1) => {
    if (!photoModalVenue) return;
    const next = [...photoModalVenue.photos];
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
    const photoIds = next.map((p) => (p._id || p.id)!);
    try {
      const res = await apiFetch<PartnerVenue['photos']>(
        `/api/partner/venues/${photoModalVenue.id}/photos/reorder`,
        {
          method: 'PATCH',
          body: JSON.stringify({ photoIds })
        }
      );
      setPhotoModalVenue({ ...photoModalVenue, photos: res.data });
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Reorder failed.', 'error');
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!photoModalVenue) return;
    try {
      const res = await apiFetch<PartnerVenue['photos']>(
        `/api/partner/venues/${photoModalVenue.id}/photos/${photoId}`,
        { method: 'DELETE' }
      );
      setPhotoModalVenue({ ...photoModalVenue, photos: res.data });
      showToast('Photo removed.', 'success');
      loadData();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not delete photo.', 'error');
    }
  };

  return (
    <PartnerLayout>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-normal text-[#111111]">Venues & Spaces</h2>
          <p className="text-sm text-[#787774]">Create venues, upload galleries, and configure bookable spaces.</p>
        </div>
        {partnerProfile && (
          <button
            type="button"
            onClick={openCreateVenue}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white hover:bg-[#333333]"
          >
            <Plus className="h-4 w-4" />
            New Venue
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl border border-[#EAEAEA] bg-white" />
      ) : venues.length === 0 ? (
        <EmptyState
          icon={<Buildings className="h-5 w-5" />}
          title="No venues listed yet"
          description="Create your first event venue to configure bookable halls, pricing, and availability."
          action={
            partnerProfile && (
              <button
                type="button"
                onClick={openCreateVenue}
                className="rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white"
              >
                Add First Venue
              </button>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {venues.map((v) => (
            <div key={v.id} className="rounded-xl border border-[#EAEAEA] bg-white p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex gap-4">
                  <img
                    src={resolveMediaUrl(v.photos?.[0]?.url)}
                    alt={v.name}
                    className="h-20 w-28 shrink-0 rounded-lg border border-[#EAEAEA] object-cover"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold text-[#111111]">{v.name}</h3>
                      <Badge label={v.approvalStatus} />
                      <Badge label={v.isPublished ? 'Published' : 'Unpublished'} tone={v.isPublished ? 'green' : 'neutral'} />
                    </div>
                    <p className="mt-1 text-xs text-[#787774]">
                      {v.address.line1}, {v.address.cityName} &middot; {v.capacity.minGuests}–{v.capacity.maxGuests} guests &middot; From{' '}
                      {formatCurrency(v.pricingGuidance.startingPrice, v.pricingGuidance.currency)}
                    </p>
                    <p className="mt-1 text-xs text-[#4E4D49]">
                      {v.photos.length} photos &middot; {v.spaces.length} space(s)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => openEditVenue(v)}
                    className="rounded-lg border border-[#EAEAEA] px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
                  >
                    Edit Venue
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoModalVenue(v)}
                    className="rounded-lg border border-[#EAEAEA] px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
                  >
                    Photos ({v.photos.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => openAddSpace(v)}
                    className="rounded-lg border border-[#EAEAEA] px-3 py-1.5 text-xs font-medium text-[#111111] hover:bg-[#F7F6F3]"
                  >
                    + Add Space
                  </button>
                  {v.approvalStatus === 'Approved' && (
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(v)}
                      className="rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-medium text-white"
                    >
                      {v.isPublished ? 'Unpublish' : 'Publish Live'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTargetVenue(v)}
                    className="rounded-lg border border-[#9F2F2D]/30 px-3 py-1.5 text-xs font-medium text-[#9F2F2D] hover:bg-[#FDEBEC]"
                  >
                    Delete
                  </button>
                </div>
              </div>

              {v.spaces.length > 0 && (
                <div className="mt-4 grid grid-cols-1 gap-2 border-t border-[#EAEAEA] pt-4 sm:grid-cols-2">
                  {v.spaces.map((sp) => (
                    <div
                      key={sp.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-[#FBFBFA] px-3.5 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-[#111111]">{sp.name}</span>
                        <span className="ml-2 text-[#787774]">({sp.spaceType})</span>
                        {sp.isActive === false && (
                          <span className="ml-2 rounded bg-[#FDEBEC] px-1.5 py-0.5 text-[10px] font-semibold text-[#9F2F2D]">
                            Inactive
                          </span>
                        )}
                        <div className="font-mono-code mt-0.5 text-[11px] text-[#4E4D49]">
                          {sp.capacity.minGuests}–{sp.capacity.maxGuests} pax &middot;{' '}
                          {formatCurrency(sp.pricing.basePrice, sp.pricing.currency)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditSpace(v, sp)}
                        className="shrink-0 rounded border border-[#EAEAEA] bg-white px-2.5 py-1 text-[11px] font-medium text-[#111111] hover:border-[#111111]"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Venue Modal */}
      <Modal
        open={venueModalOpen}
        onClose={() => setVenueModalOpen(false)}
        title={editingVenue ? `Edit ${editingVenue.name}` : 'Create New Venue'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveVenue} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Venue Name</label>
              <input
                type="text"
                required
                minLength={3}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Venue Category</label>
              <select
                required
                value={venueType}
                onChange={(e) => setVenueType(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              >
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4E4D49]">Description (20+ chars)</label>
            <textarea
              required
              minLength={20}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#4E4D49]">Street Address</label>
              <input
                type="text"
                required
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">City</label>
              <select
                required
                value={cityId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCityId(id);
                  const found = cities.find((c) => c._id === id);
                  if (found) {
                    setStateName(found.state);
                    setLng(found.centerLocation.coordinates[0]);
                    setLat(found.centerLocation.coordinates[1]);
                  }
                }}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              >
                {cities.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Min Guests</label>
              <input
                type="number"
                required
                min={1}
                value={minGuests}
                onChange={(e) => setMinGuests(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Max Guests</label>
              <input
                type="number"
                required
                min={1}
                value={maxGuests}
                onChange={(e) => setMaxGuests(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Starting Price</label>
              <input
                type="number"
                required
                min={0}
                value={startingPrice}
                onChange={(e) => setStartingPrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Pricing Model</label>
              <select
                value={pricingModel}
                onChange={(e) => setPricingModel(e.target.value as PricingModel)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              >
                <option value="per_slot">Per Slot</option>
                <option value="per_day">Per Day</option>
                <option value="per_guest">Per Guest</option>
                <option value="custom">Custom</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4E4D49]">Event Types Supported</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {eventTypeChoices.map((et) => {
                const active = selectedEvents.includes(et);
                return (
                  <button
                    key={et}
                    type="button"
                    onClick={() =>
                      setSelectedEvents((prev) =>
                        prev.includes(et)
                          ? prev.length > 1
                            ? prev.filter((i) => i !== et)
                            : prev
                          : [...prev, et]
                      )
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs ${
                      active
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#EAEAEA] text-[#4E4D49]'
                    }`}
                  >
                    {et}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4E4D49]">Facilities</label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {facilities.map((fac) => {
                const active = selectedFacilities.includes(fac.slug);
                return (
                  <button
                    key={fac.slug}
                    type="button"
                    onClick={() =>
                      setSelectedFacilities((prev) =>
                        prev.includes(fac.slug)
                          ? prev.filter((i) => i !== fac.slug)
                          : [...prev, fac.slug]
                      )
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs ${
                      active
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#EAEAEA] text-[#4E4D49]'
                    }`}
                  >
                    {fac.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#4E4D49]">
              Venue Map Pin ([{lng}, {lat}])
            </label>
            <LocationPickerMap
              lng={lng}
              lat={lat}
              onChange={(nextLng, nextLat) => {
                setLng(nextLng);
                setLat(nextLat);
              }}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setVenueModalOpen(false)}
              className="rounded-lg border border-[#EAEAEA] px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingVenue}
              className="rounded-lg bg-[#111111] px-5 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {savingVenue ? 'Saving...' : editingVenue ? 'Save Changes' : 'Create Venue'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Space Modal */}
      <Modal
        open={Boolean(spaceModalVenue)}
        onClose={() => {
          setSpaceModalVenue(null);
          setEditingSpace(null);
        }}
        title={editingSpace ? `Edit Space: ${editingSpace.name}` : 'Add Bookable Space'}
        subtitle={spaceModalVenue?.name}
      >
        <form onSubmit={handleSaveSpace} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#4E4D49]">Space Name</label>
            <input
              type="text"
              required
              value={spaceName}
              onChange={(e) => setSpaceName(e.target.value)}
              placeholder="e.g. Rooftop Lounge"
              className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Space Type</label>
              <select
                value={spaceType}
                onChange={(e) => setSpaceType(e.target.value as SpaceType)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              >
                <option value="Indoor">Indoor</option>
                <option value="Outdoor">Outdoor</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Base Price (INR)</label>
              <input
                type="number"
                required
                min={0}
                value={spacePrice}
                onChange={(e) => setSpacePrice(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Min Guests</label>
              <input
                type="number"
                required
                min={1}
                value={spaceMinGuests}
                onChange={(e) => setSpaceMinGuests(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Max Guests</label>
              <input
                type="number"
                required
                min={1}
                value={spaceMaxGuests}
                onChange={(e) => setSpaceMaxGuests(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
          </div>
          {editingSpace && (
            <label className="flex items-center gap-2 text-xs font-medium text-[#111111]">
              <input
                type="checkbox"
                checked={spaceIsActive}
                onChange={(e) => setSpaceIsActive(e.target.checked)}
                className="h-4 w-4 accent-[#111111]"
              />
              Space is active and open for customer discovery
            </label>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setSpaceModalVenue(null);
                setEditingSpace(null);
              }}
              className="rounded-lg border border-[#EAEAEA] px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingSpace}
              className="rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {savingSpace ? 'Saving...' : editingSpace ? 'Save Space' : 'Add Space'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Venue Confirmation Modal */}
      <Modal
        open={Boolean(deleteTargetVenue)}
        onClose={() => setDeleteTargetVenue(null)}
        title="Delete Venue Listing"
        subtitle={deleteTargetVenue?.name}
      >
        <div className="space-y-4">
          <p className="text-sm text-[#4E4D49]">
            Deleting this venue removes its spaces, availability records, and offline blocks. Venues with upcoming Accepted bookings cannot be deleted.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteTargetVenue(null)}
              className="rounded-lg border border-[#EAEAEA] px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deletingVenue}
              onClick={handleDeleteVenue}
              className="rounded-lg bg-[#9F2F2D] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
            >
              {deletingVenue ? 'Deleting...' : 'Delete Venue'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Photo Manager Modal */}
      <Modal
        open={Boolean(photoModalVenue)}
        onClose={() => setPhotoModalVenue(null)}
        title="Manage Venue Photographs"
        subtitle={photoModalVenue?.name}
        maxWidthClass="max-w-2xl"
      >
        {photoModalVenue && (
          <div className="space-y-5">
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[#787774] bg-[#FBFBFA] px-4 py-5 text-sm font-medium text-[#111111] hover:bg-[#F3F2EE]">
              <UploadSimple className="h-5 w-5" />
              <span>{uploadingPhotos ? 'Uploading...' : 'Upload JPEG, PNG, or WebP (max 5 MB each)'}</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={uploadingPhotos}
                onChange={handleUploadPhotos}
                className="hidden"
              />
            </label>

            <div className="space-y-2.5">
              {photoModalVenue.photos.map((photo, idx) => {
                const pid = (photo._id || photo.id)!;
                return (
                  <div
                    key={pid}
                    className="flex items-center justify-between rounded-lg border border-[#EAEAEA] bg-white p-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={resolveMediaUrl(photo.url)}
                        alt={photo.caption || `Photo ${idx + 1}`}
                        className="h-14 w-20 rounded object-cover"
                      />
                      <div>
                        <p className="text-xs font-medium text-[#111111]">
                          {idx === 0 ? 'Cover Photo' : `Gallery #${idx + 1}`}
                        </p>
                        {photo.caption && (
                          <p className="text-xs text-[#787774]">{photo.caption}</p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMovePhoto(idx, -1)}
                        className="rounded border border-[#EAEAEA] p-1.5 text-[#4E4D49] disabled:opacity-30"
                        title="Move up"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === photoModalVenue.photos.length - 1}
                        onClick={() => handleMovePhoto(idx, 1)}
                        className="rounded border border-[#EAEAEA] p-1.5 text-[#4E4D49] disabled:opacity-30"
                        title="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePhoto(pid)}
                        className="rounded border border-[#9F2F2D]/30 p-1.5 text-[#9F2F2D] hover:bg-[#FDEBEC]"
                        title="Remove photo"
                      >
                        <Trash className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>
    </PartnerLayout>
  );
}
