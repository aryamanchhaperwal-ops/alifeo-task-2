import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch, ApiError } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { City, VenueCategory } from '../../types';
import { Badge } from '../../components/ui/Badge';
import { AdminLayout } from './AdminLayout';

export function AdminTaxonomyPage() {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<VenueCategory[]>([]);
  const [cities, setCities] = useState<City[]>([]);

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  const [cityName, setCityName] = useState('');
  const [cityState, setCityState] = useState('');
  const [cityLng, setCityLng] = useState('73.8567');
  const [cityLat, setCityLat] = useState('18.5204');

  const loadAll = useCallback(async () => {
    try {
      const [catRes, cityRes] = await Promise.all([
        apiFetch<VenueCategory[]>('/api/admin/categories'),
        apiFetch<City[]>('/api/admin/cities')
      ]);
      setCategories(catRes.data);
      setCities(cityRes.data);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to load taxonomy.', 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, description: catDesc || undefined })
      });
      setCatName('');
      setCatDesc('');
      showToast('Category added.', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not add category.', 'error');
    }
  };

  const handleToggleCategory = async (cat: VenueCategory) => {
    await apiFetch(`/api/admin/categories/${cat._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !cat.isActive })
    });
    loadAll();
  };

  const handleAddCity = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/cities', {
        method: 'POST',
        body: JSON.stringify({
          name: cityName,
          state: cityState,
          country: 'India',
          centerLocation: { type: 'Point', coordinates: [Number(cityLng), Number(cityLat)] }
        })
      });
      setCityName('');
      setCityState('');
      showToast('City added.', 'success');
      loadAll();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not add city.', 'error');
    }
  };

  const handleToggleCity = async (city: City) => {
    await apiFetch(`/api/admin/cities/${city._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !city.isActive })
    });
    loadAll();
  };

  return (
    <AdminLayout>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Categories */}
        <section className="rounded-xl border border-[#EAEAEA] bg-white p-6">
          <h2 className="text-xl font-normal text-[#111111]">Venue Categories</h2>
          <form onSubmit={handleAddCategory} className="mt-4 space-y-3 border-b border-[#EAEAEA] pb-5">
            <input
              type="text"
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name (e.g. Heritage Villa)"
              className="w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
            />
            <input
              type="text"
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description (optional)"
              className="w-full rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#111111] px-4 py-2 text-xs font-medium text-white"
            >
              Add Category
            </button>
          </form>

          <div className="mt-4 space-y-2.5">
            {categories.map((cat) => (
              <div key={cat._id} className="flex items-center justify-between rounded-lg bg-[#FBFBFA] p-3">
                <div>
                  <span className="text-sm font-medium text-[#111111]">{cat.name}</span>
                  <span className="ml-2">
                    <Badge label={cat.isActive ? 'Active' : 'Paused'} tone={cat.isActive ? 'green' : 'neutral'} />
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleCategory(cat)}
                  className="rounded border border-[#EAEAEA] bg-white px-2.5 py-1 text-xs"
                >
                  {cat.isActive ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Cities */}
        <section className="rounded-xl border border-[#EAEAEA] bg-white p-6">
          <h2 className="text-xl font-normal text-[#111111]">Cities</h2>
          <form onSubmit={handleAddCity} className="mt-4 space-y-3 border-b border-[#EAEAEA] pb-5">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={cityName}
                onChange={(e) => setCityName(e.target.value)}
                placeholder="City (e.g. Pune)"
                className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
              <input
                type="text"
                required
                value={cityState}
                onChange={(e) => setCityState(e.target.value)}
                placeholder="State (e.g. Maharashtra)"
                className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="any"
                required
                value={cityLng}
                onChange={(e) => setCityLng(e.target.value)}
                placeholder="Center Lng"
                className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
              <input
                type="number"
                step="any"
                required
                value={cityLat}
                onChange={(e) => setCityLat(e.target.value)}
                placeholder="Center Lat"
                className="rounded-lg border border-[#EAEAEA] px-3 py-2 text-sm outline-none focus:border-[#111111]"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-[#111111] px-4 py-2 text-xs font-medium text-white"
            >
              Add City
            </button>
          </form>

          <div className="mt-4 space-y-2.5">
            {cities.map((city) => (
              <div key={city._id} className="flex items-center justify-between rounded-lg bg-[#FBFBFA] p-3">
                <div>
                  <span className="text-sm font-medium text-[#111111]">
                    {city.name}, {city.state}
                  </span>
                  <span className="ml-2">
                    <Badge label={city.isActive ? 'Active' : 'Paused'} tone={city.isActive ? 'green' : 'neutral'} />
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleCity(city)}
                  className="rounded border border-[#EAEAEA] bg-white px-2.5 py-1 text-xs"
                >
                  {city.isActive ? 'Disable' : 'Enable'}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
}
