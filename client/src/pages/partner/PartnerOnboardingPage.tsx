import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { apiFetch, ApiError } from '../../lib/api';
import { City } from '../../types';
import { LocationPickerMap } from '../../components/map/LocationPickerMap';
import { Badge } from '../../components/ui/Badge';
import { PartnerLayout } from './PartnerLayout';

export function PartnerOnboardingPage() {
  const { partnerProfile, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [cities, setCities] = useState<City[]>([]);
  const [businessName, setBusinessName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [description, setDescription] = useState('');
  const [line1, setLine1] = useState('');
  const [cityId, setCityId] = useState('');
  const [cityName, setCityName] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  const [lng, setLng] = useState(77.5946);
  const [lat, setLat] = useState(12.9716);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<City[]>('/api/meta/cities')
      .then((res) => setCities(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!partnerProfile) return;
    setBusinessName(partnerProfile.businessName);
    setContactName(partnerProfile.contactName);
    setContactEmail(partnerProfile.contactEmail);
    setContactPhone(partnerProfile.contactPhone);
    setDescription(partnerProfile.description || '');
    setLine1(partnerProfile.address.line1);
    setCityId(partnerProfile.address.cityId || '');
    setCityName(partnerProfile.address.city);
    setStateName(partnerProfile.address.state);
    setPostalCode(partnerProfile.address.postalCode || '');
    setCountry(partnerProfile.address.country || 'India');
    setLng(partnerProfile.location.coordinates[0]);
    setLat(partnerProfile.location.coordinates[1]);
  }, [partnerProfile]);

  const handleCitySelect = (selectedId: string) => {
    setCityId(selectedId);
    const found = cities.find((c) => c._id === selectedId);
    if (found) {
      setCityName(found.name);
      setStateName(found.state);
      setCountry(found.country);
      setLng(found.centerLocation.coordinates[0]);
      setLat(found.centerLocation.coordinates[1]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        businessName,
        contactName,
        contactEmail,
        contactPhone,
        description: description || undefined,
        address: {
          line1,
          cityId: cityId || undefined,
          city: cityName,
          state: stateName,
          postalCode: postalCode || undefined,
          country
        },
        location: {
          type: 'Point' as const,
          coordinates: [Number(lng), Number(lat)] as [number, number]
        }
      };

      if (partnerProfile) {
        await apiFetch('/api/partner/profile', {
          method: 'PATCH',
          body: JSON.stringify(payload)
        });
        showToast('Partner profile updated.', 'success');
      } else {
        await apiFetch('/api/partner/onboarding', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        showToast('Partner onboarding submitted for verification.', 'success');
      }
      await refreshProfile();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not save partner profile.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PartnerLayout>
      <div className="rounded-xl border border-[#EAEAEA] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAEAEA] pb-5">
          <div>
            <h2 className="text-2xl font-normal text-[#111111]">
              {partnerProfile ? 'Partner Profile & Verification' : 'Partner Onboarding'}
            </h2>
            <p className="mt-1 text-sm text-[#787774]">
              Provide verified hospitality business contact details and headquarters location.
            </p>
          </div>
          {partnerProfile && <Badge label={partnerProfile.verificationStatus} />}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Business / Hospitality Name</label>
              <input
                type="text"
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Primary Contact Person</label>
              <input
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Contact Email</label>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Contact Phone</label>
              <input
                type="tel"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#4E4D49]">About Your Business</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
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
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">City</label>
              <select
                value={cityId}
                onChange={(e) => handleCitySelect(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              >
                <option value="">Select city...</option>
                {cities.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}, {c.state}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">City Name</label>
              <input
                type="text"
                required
                value={cityName}
                onChange={(e) => setCityName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">State</label>
              <input
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E4D49]">Postal Code</label>
              <input
                type="text"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3 py-2 text-sm outline-none focus:border-[#111111] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium text-[#4E4D49]">Map Location</label>
              <span className="font-mono-code text-xs text-[#787774]">
                [{lng}, {lat}]
              </span>
            </div>
            <LocationPickerMap
              lng={lng}
              lat={lat}
              onChange={(nextLng, nextLat) => {
                setLng(nextLng);
                setLat(nextLat);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            {partnerProfile && (
              <Link
                to="/partner/venues"
                className="rounded-lg border border-[#EAEAEA] px-4 py-2.5 text-sm font-medium text-[#111111] hover:bg-[#F7F6F3]"
              >
                Manage Venues & Spaces
              </Link>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#111111] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#333333] disabled:opacity-50"
            >
              {submitting ? 'Saving...' : partnerProfile ? 'Update Partner Profile' : 'Submit Onboarding'}
            </button>
          </div>
        </form>
      </div>
    </PartnerLayout>
  );
}
