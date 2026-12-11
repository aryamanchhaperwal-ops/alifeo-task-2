import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from '@phosphor-icons/react';
import { apiFetch } from '../../lib/api';
import { AdminLayout } from './AdminLayout';

interface AdminStats {
  partners: { total: number; pending: number; approved: number };
  venues: { total: number; pendingReview: number; approved: number };
  bookings: { total: number; pending: number; accepted: number };
  taxonomy: { activeCities: number; activeCategories: number };
}

export function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<AdminStats>('/api/admin/stats')
      .then((res) => setStats(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = [
    {
      label: 'Partners Awaiting Verification',
      value: stats?.partners.pending ?? 0,
      sub: `${stats?.partners.approved ?? 0} approved of ${stats?.partners.total ?? 0}`,
      to: '/admin/partners'
    },
    {
      label: 'Venues Pending Review',
      value: stats?.venues.pendingReview ?? 0,
      sub: `${stats?.venues.approved ?? 0} approved of ${stats?.venues.total ?? 0}`,
      to: '/admin/venues'
    },
    {
      label: 'Platform Booking Requests',
      value: stats?.bookings.total ?? 0,
      sub: `${stats?.bookings.pending ?? 0} pending · ${stats?.bookings.accepted ?? 0} accepted`,
      to: '/admin/bookings'
    },
    {
      label: 'Active Cities & Categories',
      value: `${stats?.taxonomy.activeCities ?? 0} / ${stats?.taxonomy.activeCategories ?? 0}`,
      sub: 'Cities / Venue categories',
      to: '/admin/taxonomy'
    }
  ];

  return (
    <AdminLayout>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {cards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="flex flex-col justify-between rounded-xl border border-[#EAEAEA] bg-white p-6 transition hover:border-[#111111]"
          >
            <div>
              <p className="text-xs font-medium text-[#787774]">{card.label}</p>
              <p className="mt-2 text-3xl font-semibold text-[#111111]">
                {loading ? '—' : card.value}
              </p>
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-[#4E4D49]">
              <span>{card.sub}</span>
              <ArrowRight className="h-4 w-4 text-[#787774]" />
            </div>
          </Link>
        ))}
      </div>
    </AdminLayout>
  );
}
