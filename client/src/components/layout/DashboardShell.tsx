import React from 'react';
import { NavLink } from 'react-router-dom';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

export function DashboardShell({
  title,
  subtitle,
  items,
  headerAction,
  children
}: {
  title: string;
  subtitle: string;
  items: NavItem[];
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 border-b border-[#EAEAEA] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-normal text-[#111111] sm:text-4xl">{title}</h1>
          <p className="mt-1 text-sm text-[#787774]">{subtitle}</p>
        </div>
        {headerAction && <div>{headerAction}</div>}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav className="flex flex-row gap-1.5 overflow-x-auto pb-2 lg:flex-col lg:pb-0">
            {items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex shrink-0 items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-transparent bg-white text-[#4E4D49] hover:border-[#EAEAEA] hover:text-[#111111]'
                  }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="min-w-0 lg:col-span-9">{children}</main>
      </div>
    </div>
  );
}
