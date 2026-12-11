import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Buildings, CalendarCheck, Warning } from '@phosphor-icons/react';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/api';
import { PartnerLayout } from './PartnerLayout';

interface PartnerStats {
  totalVenues: number;
  publishedVenues: number;
  totalSpaces: number;
  pendingRequests: number;
  acceptedBookings: number;
  activeOfflineBlocks: number;
}

export function PartnerDashboardPage() {
  const { partnerProfile } = useAuth();
  const [stats, setStats] = useState<PartnerStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!partnerProfile) {
      setLoading(false);
      return;
    }
    apiFetch<PartnerStats>('/api/partner/stats')
      .then((res) => setStats(res.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [partnerProfile]);

  return (
    <PartnerLayout>
      {!partnerProfile ? (
        <div className="rounded-xl border border-[#EAEAEA] bg-white p-8">
          <h2 className="text-2xl font-normal text-[#111111]">Complete Partner Onboarding</h2>
          <p className="mt-2 max-w-xl text-sm text-[#4E4D49]">
            Before listing venues or accepting booking requests, register your hospitality business details, address, and map coordinates.
          </p>
          <Link
            to="/partner/onboarding"
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#111111] px-4 py-2.5 text-sm font-medium text-white"
          >
            Start Onboarding
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {partnerProfile.verificationStatus !== 'Approved' && (
            <div className="flex items-start gap-3 rounded-xl border border-[#956400]/20 bg-[#FBF3DB] p-4 text-sm text-[#956400]">
              <Warning weight="fill" className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">
                  Partner status: {partnerProfile.verificationStatus}
                </p>
                <p className="mt-0.5 text-xs">
                  {partnerProfile.verificationStatus === 'Pending'
                    ? 'You can draft venues and upload photos now. Publishing live listings and accepting bookings unlocks once an ALIFEO administrator approves your profile.'
                    : partnerProfile.rejectionReason || partnerProfile.pauseReason || 'Contact ALIFEO administration for account review.'}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: 'Total Venues', value: stats?.totalVenues ?? 0, sub: `${stats?.publishedVenues ?? 0} published live` },
              { label: 'Active Bookable Spaces', value: stats?.totalSpaces ?? 0, sub: 'Tracked individually' },
              { label: 'Pending Booking Requests', value: stats?.pendingRequests ?? 0, sub: 'Awaiting your review' },
              { label: 'Accepted Bookings', value: stats?.acceptedBookings ?? 0, sub: 'Confirmed reservations' },
              { label: 'Active Offline Blocks', value: stats?.activeOfflineBlocks ?? 0, sub: 'Telephone & desk holds' }
            ].map((card) => (
              <div key={card.label} className="rounded-xl border border-[#EAEAEA] bg-white p-5">
                <p className="text-xs font-medium text-[#787774]">{card.label}</p>
                <p className="mt-2 text-3xl font-semibold text-[#111111]">
                  {loading ? '—' : card.value}
                </p>
                <p className="mt-1 text-xs text-[#787774]">{card.sub}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Link
              to="/partner/venues"
              className="flex items-center justify-between rounded-xl border border-[#EAEAEA] bg-white p-5 transition hover:border-[#111111]"
            >
              <div className="flex items-center gap-3">
                <Buildings className="h-6 w-6 text-[#111111]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#111111]">Manage Venues & Photos</h3>
                  <p className="text-xs text-[#787774]">Create venues, configure spaces, reorder gallery</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#787774]" />
            </Link>

            <Link
              to="/partner/bookings"
              className="flex items-center justify-between rounded-xl border border-[#EAEAEA] bg-white p-5 transition hover:border-[#111111]"
            >
              <div className="flex items-center gap-3">
                <CalendarCheck className="h-6 w-6 text-[#111111]" />
                <div>
                  <h3 className="text-sm font-semibold text-[#111111]">Review Booking Requests</h3>
                  <p className="text-xs text-[#787774]">Accept, decline, or flag inquiries for follow-up</p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[#787774]" />
            </Link>
          </div>
        </div>
      )}
    </PartnerLayout>
  );
}
