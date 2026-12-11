import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Compass,
  Funnel,
  ListBullets,
  MagnifyingGlass,
  MapTrifold,
  Phone,
  X
} from '@phosphor-icons/react';
import { apiFetch, buildQueryString } from '../lib/api';
import { getTodayDateInput } from '../lib/format';
import { useToast } from '../context/ToastContext';
import {
  City,
  FacilityOption,
  PaginationMeta,
  SupportSettings,
  VenueCategory,
  VenueSummary
} from '../types';
import { VenueCard } from '../components/venues/VenueCard';
import { VenueMap } from '../components/map/VenueMap';
import { EmptyState } from '../components/ui/EmptyState';

export function HomePage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [cities, setCities] = useState<City[]>([]);
  const [categories, setCategories] = useState<VenueCategory[]>([]);
  const [facilityOptions, setFacilityOptions] = useState<FacilityOption[]>([]);
  const [support, setSupport] = useState<SupportSettings | null>(null);

  const [venues, setVenues] = useState<VenueSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [loading, setLoading] = useState(true);

  // Filters
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [cityId, setCityId] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [minGuests, setMinGuests] = useState('');
  const [venueType, setVenueType] = useState('');
  const [priceMin, setPriceMin] = useState('');
  const [priceMax, setPriceMax] = useState('');
  const [selectedFacilities, setSelectedFacilities] = useState<string[]>([]);
  const [sort, setSort] = useState<'relevance' | 'distance' | 'price_asc' | 'price_desc' | 'capacity_desc'>('relevance');
  const [nearbyCoords, setNearbyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [radiusKm, setRadiusKm] = useState(25);
  const [page, setPage] = useState(1);

  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    Promise.all([
      apiFetch<City[]>('/api/meta/cities'),
      apiFetch<VenueCategory[]>('/api/meta/categories'),
      apiFetch<{ facilities: FacilityOption[] }>('/api/meta/facilities'),
      apiFetch<SupportSettings>('/api/meta/support')
    ])
      .then(([cRes, catRes, facRes, supRes]) => {
        setCities(cRes.data);
        setCategories(catRes.data);
        setFacilityOptions(facRes.data.facilities);
        setSupport(supRes.data);
      })
      .catch(() => {
        // Non-blocking metadata failure
      });
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(q);
    }, 300);
    return () => clearTimeout(timer);
  }, [q]);

  const loadVenues = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString({
        q: debouncedQ,
        cityId,
        eventDate,
        minGuests,
        venueType,
        priceMin,
        priceMax,
        facilities: selectedFacilities,
        sort: nearbyCoords && sort === 'relevance' ? 'distance' : sort,
        lat: nearbyCoords?.lat,
        lng: nearbyCoords?.lng,
        radiusKm: nearbyCoords ? radiusKm : undefined,
        page,
        limit: 12
      });
      const res = await apiFetch<VenueSummary[]>(`/api/venues${qs}`);
      setVenues(res.data);
      setMeta(res.meta ?? null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not load venues.', 'error');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedQ,
    cityId,
    eventDate,
    minGuests,
    venueType,
    priceMin,
    priceMax,
    selectedFacilities,
    sort,
    nearbyCoords,
    radiusKm,
    page,
    showToast
  ]);

  useEffect(() => {
    loadVenues();
  }, [loadVenues]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      showToast('Browser geolocation is unavailable on this device.', 'error');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNearbyCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6))
        });
        setCityId('');
        setSort('distance');
        setPage(1);
        showToast('Showing venues near your current location.', 'success');
      },
      () => {
        showToast('Location permission denied. You can search by city instead.', 'info');
      }
    );
  };

  const toggleFacility = (slug: string) => {
    setPage(1);
    setSelectedFacilities((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const clearAllFilters = () => {
    setQ('');
    setDebouncedQ('');
    setCityId('');
    setEventDate('');
    setMinGuests('');
    setVenueType('');
    setPriceMin('');
    setPriceMax('');
    setSelectedFacilities([]);
    setNearbyCoords(null);
    setSort('relevance');
    setPage(1);
  };

  const selectedCityObj = cities.find((c) => c._id === cityId);
  const mapCenter: [number, number] | undefined = nearbyCoords
    ? [nearbyCoords.lat, nearbyCoords.lng]
    : selectedCityObj
    ? [selectedCityObj.centerLocation.coordinates[1], selectedCityObj.centerLocation.coordinates[0]]
    : undefined;

  return (
    <div>
      {/* Editorial Hero & Search Bar */}
      <section className="border-b border-[#EAEAEA] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-3xl">
            <p className="font-mono-code text-xs uppercase tracking-widest text-[#787774]">
              Curated Hospitality & Event Spaces
            </p>
            <h1 className="mt-3 text-4xl font-normal leading-[1.08] text-[#111111] sm:text-5xl">
              Discover architectural venues, check live space availability, and request dates with clarity.
            </h1>
            <p className="mt-4 max-w-2xl text-base text-[#4E4D49]">
              Browse verified banquet halls, rooftop terraces, courtyards, and executive studios across major cities.
            </p>
          </div>

          {/* Search & Primary Filter Strip */}
          <div className="mt-8 rounded-xl border border-[#EAEAEA] bg-[#FBFBFA] p-3 sm:p-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="relative md:col-span-4">
                <MagnifyingGlass className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#787774]" />
                <input
                  type="text"
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search venue name, event type..."
                  className="w-full rounded-lg border border-[#EAEAEA] bg-white py-2.5 pl-10 pr-3 text-sm text-[#111111] outline-none focus:border-[#111111]"
                />
              </div>

              <div className="md:col-span-3">
                <select
                  aria-label="Filter by city"
                  value={cityId}
                  onChange={(e) => {
                    setCityId(e.target.value);
                    setNearbyCoords(null);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2.5 text-sm text-[#111111] outline-none focus:border-[#111111]"
                >
                  <option value="">All cities</option>
                  {cities.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}, {c.state}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <input
                  type="date"
                  aria-label="Event date"
                  min={getTodayDateInput()}
                  value={eventDate}
                  onChange={(e) => {
                    setEventDate(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2.5 text-sm text-[#111111] outline-none focus:border-[#111111]"
                />
              </div>

              <div className="md:col-span-3 flex gap-2">
                <button
                  type="button"
                  onClick={handleLocateMe}
                  className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition ${
                    nearbyCoords
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#EAEAEA] bg-white text-[#111111] hover:bg-[#F3F2EE]'
                  }`}
                >
                  <Compass className="h-4 w-4" />
                  <span>{nearbyCoords ? `Within ${radiusKm} km` : 'Near me'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFiltersOpen((v) => !v)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#EAEAEA] bg-white px-3.5 py-2.5 text-xs font-medium text-[#111111] transition hover:bg-[#F3F2EE]"
                >
                  <Funnel className="h-4 w-4" />
                  <span>Filters</span>
                </button>
              </div>
            </div>

            {/* Expandable Secondary Filters */}
            {filtersOpen && (
              <div className="mt-4 border-t border-[#EAEAEA] pt-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="block text-xs font-medium text-[#4E4D49]">Venue Type</label>
                    <select
                      value={venueType}
                      onChange={(e) => {
                        setVenueType(e.target.value);
                        setPage(1);
                      }}
                      className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111]"
                    >
                      <option value="">All venue types</option>
                      {categories.map((cat) => (
                        <option key={cat._id} value={cat._id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4E4D49]">Min Guests</label>
                    <input
                      type="number"
                      min={1}
                      value={minGuests}
                      onChange={(e) => {
                        setMinGuests(e.target.value);
                        setPage(1);
                      }}
                      placeholder="e.g. 150"
                      className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4E4D49]">Min Price (INR)</label>
                    <input
                      type="number"
                      min={0}
                      value={priceMin}
                      onChange={(e) => {
                        setPriceMin(e.target.value);
                        setPage(1);
                      }}
                      placeholder="e.g. 40000"
                      className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#4E4D49]">Max Price (INR)</label>
                    <input
                      type="number"
                      min={0}
                      value={priceMax}
                      onChange={(e) => {
                        setPriceMax(e.target.value);
                        setPage(1);
                      }}
                      placeholder="e.g. 200000"
                      className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-white px-3 py-2 text-sm outline-none focus:border-[#111111]"
                    />
                  </div>
                </div>

                {nearbyCoords && (
                  <div className="mt-4 flex items-center gap-3">
                    <label className="text-xs font-medium text-[#4E4D49]">
                      Nearby Radius: {radiusKm} km
                    </label>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      step={5}
                      value={radiusKm}
                      onChange={(e) => {
                        setRadiusKm(Number(e.target.value));
                        setPage(1);
                      }}
                      className="accent-[#111111]"
                    />
                  </div>
                )}

                <div className="mt-4">
                  <span className="block text-xs font-medium text-[#4E4D49]">Important Facilities</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {facilityOptions.map((fac) => {
                      const active = selectedFacilities.includes(fac.slug);
                      return (
                        <button
                          key={fac.slug}
                          type="button"
                          onClick={() => toggleFacility(fac.slug)}
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                            active
                              ? 'border-[#111111] bg-[#111111] text-white'
                              : 'border-[#EAEAEA] bg-white text-[#4E4D49] hover:border-[#111111]'
                          }`}
                        >
                          {fac.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Results Toolbar & Discovery Grid/Map */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-[#111111]">
              {loading ? 'Searching venues...' : `${meta?.total ?? venues.length} curated venues found`}
            </span>
            {(q || cityId || eventDate || minGuests || venueType || priceMin || priceMax || selectedFacilities.length > 0 || nearbyCoords) && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="inline-flex items-center gap-1 rounded-md border border-[#EAEAEA] bg-white px-2.5 py-1 text-xs font-medium text-[#4E4D49] hover:text-[#111111]"
              >
                <X className="h-3.5 w-3.5" />
                Reset filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <select
              aria-label="Sort results"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as typeof sort);
                setPage(1);
              }}
              className="rounded-lg border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] outline-none"
            >
              <option value="relevance">Sort: Recommended</option>
              {nearbyCoords && <option value="distance">Sort: Nearest first</option>}
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="capacity_desc">Capacity: Largest first</option>
            </select>

            <div className="inline-flex rounded-lg border border-[#EAEAEA] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'list' ? 'bg-[#111111] text-white' : 'text-[#4E4D49]'
                }`}
              >
                <ListBullets className="h-4 w-4" />
                List
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'map' ? 'bg-[#111111] text-white' : 'text-[#4E4D49]'
                }`}
              >
                <MapTrifold className="h-4 w-4" />
                Map
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-80 animate-pulse rounded-xl border border-[#EAEAEA] bg-white" />
            ))}
          </div>
        ) : venues.length === 0 ? (
          <EmptyState
            icon={<MagnifyingGlass className="h-5 w-5" />}
            title="No matching venues found"
            description="Try expanding your search radius, clearing date or facility filters, or switching cities."
            action={
              <button
                type="button"
                onClick={clearAllFilters}
                className="rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white"
              >
                Clear all filters
              </button>
            }
          />
        ) : viewMode === 'map' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <VenueMap
                venues={venues}
                center={mapCenter}
                heightClass="h-[540px]"
                onSelectVenue={(v) => navigate(`/venues/${v.slug || v.id}`)}
              />
            </div>
            <div className="max-h-[540px] space-y-4 overflow-y-auto pr-1 lg:col-span-5">
              {venues.map((venue) => (
                <VenueCard key={venue.id} venue={venue} />
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {venues.map((venue) => (
              <VenueCard key={venue.id} venue={venue} />
            ))}
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="mt-10 flex items-center justify-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-md border border-[#EAEAEA] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111111] disabled:opacity-40"
            >
              Previous
            </button>
            <span className="font-mono-code px-3 text-xs text-[#787774]">
              Page {meta.page} of {meta.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-md border border-[#EAEAEA] bg-white px-3.5 py-1.5 text-xs font-medium text-[#111111] disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </section>

      {/* Support & Policy Footer */}
      {support && (
        <footer className="mt-12 border-t border-[#EAEAEA] bg-white">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-xs text-[#787774] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <div>
              <p className="font-medium text-[#111111]">ALIFEO Venue Concierge</p>
              <p className="mt-0.5 max-w-xl">{support.bookingPolicyNotice}</p>
            </div>
            <div className="flex flex-col gap-1 sm:text-right">
              <span className="inline-flex items-center gap-1.5 text-[#111111] sm:justify-end">
                <Phone className="h-3.5 w-3.5" />
                {support.supportPhone} &middot; {support.supportEmail}
              </span>
              <span>{support.supportHours}</span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
