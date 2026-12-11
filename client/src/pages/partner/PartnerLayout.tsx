import React from 'react';
import {
  Buildings,
  CalendarBlank,
  ChartBar,
  ClipboardText,
  UserCircle
} from '@phosphor-icons/react';
import { useAuth } from '../../context/AuthContext';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';
import { Badge } from '../../components/ui/Badge';

const PARTNER_NAV: NavItem[] = [
  { to: '/partner', label: 'Overview', icon: <ChartBar className="h-4 w-4" />, end: true },
  { to: '/partner/venues', label: 'Venues & Spaces', icon: <Buildings className="h-4 w-4" /> },
  { to: '/partner/availability', label: 'Availability & Blocks', icon: <CalendarBlank className="h-4 w-4" /> },
  { to: '/partner/bookings', label: 'Booking Requests', icon: <ClipboardText className="h-4 w-4" /> },
  { to: '/partner/onboarding', label: 'Partner Profile', icon: <UserCircle className="h-4 w-4" /> }
];

export function PartnerLayout({ children }: { children: React.ReactNode }) {
  const { partnerProfile } = useAuth();

  return (
    <DashboardShell
      title={partnerProfile?.businessName || 'Partner Studio'}
      subtitle="Manage venues, spaces, availability blocks, and incoming booking requests."
      items={PARTNER_NAV}
      headerAction={
        partnerProfile ? (
          <div className="flex items-center gap-2 rounded-lg border border-[#EAEAEA] bg-white px-3.5 py-2 text-xs">
            <span className="text-[#787774]">Verification:</span>
            <Badge label={partnerProfile.verificationStatus} />
          </div>
        ) : undefined
      }
    >
      {children}
    </DashboardShell>
  );
}
