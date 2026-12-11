import React from 'react';
import {
  Buildings,
  ChartBar,
  ClipboardText,
  GearSix,
  MapPin,
  UsersThree
} from '@phosphor-icons/react';
import { DashboardShell, NavItem } from '../../components/layout/DashboardShell';

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: <ChartBar className="h-4 w-4" />, end: true },
  { to: '/admin/partners', label: 'Partners', icon: <UsersThree className="h-4 w-4" /> },
  { to: '/admin/venues', label: 'Venues', icon: <Buildings className="h-4 w-4" /> },
  { to: '/admin/bookings', label: 'Booking Requests', icon: <ClipboardText className="h-4 w-4" /> },
  { to: '/admin/taxonomy', label: 'Categories & Cities', icon: <MapPin className="h-4 w-4" /> },
  { to: '/admin/settings', label: 'Settings & Audit Logs', icon: <GearSix className="h-4 w-4" /> }
];

export function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell
      title="Administrator Console"
      subtitle="Oversee partner verification, venue moderation, booking activity, taxonomy, and immutable audit trails."
      items={ADMIN_NAV}
    >
      {children}
    </DashboardShell>
  );
}
