import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Buildings, CalendarCheck, List, ShieldCheck, SignOut, User as UserIcon, X } from '@phosphor-icons/react';
import { useAuth } from '../../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-[#111111]' : 'text-[#787774] hover:text-[#111111]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#EAEAEA] bg-[#FBFBFA]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#111111] text-sm font-semibold tracking-tight text-white">
              A
            </span>
            <span className="text-base font-semibold tracking-tight text-[#111111]">
              ALIFEO <span className="font-normal text-[#787774]">Venues</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Discover Venues
            </NavLink>
            {user?.role === 'customer' && (
              <NavLink to="/my-requests" className={navLinkClass}>
                My Booking Requests
              </NavLink>
            )}
            {user?.role === 'partner' && (
              <NavLink to="/partner" className={navLinkClass}>
                Partner Dashboard
              </NavLink>
            )}
            {user?.role === 'admin' && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin Console
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {!user ? (
            <>
              <Link
                to="/login"
                className="rounded-md px-3.5 py-2 text-sm font-medium text-[#111111] transition hover:bg-[#F3F2EE]"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="rounded-md bg-[#111111] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#333333]"
              >
                Create account
              </Link>
            </>
          ) : (
            <div className="flex items-center gap-3">
              {user.role === 'customer' && (
                <Link
                  to="/my-requests"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:bg-[#F7F6F3]"
                >
                  <CalendarCheck className="h-4 w-4" />
                  Requests
                </Link>
              )}
              {user.role === 'partner' && (
                <Link
                  to="/partner"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:bg-[#F7F6F3]"
                >
                  <Buildings className="h-4 w-4" />
                  Partner Studio
                </Link>
              )}
              {user.role === 'admin' && (
                <Link
                  to="/admin"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition hover:bg-[#F7F6F3]"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Admin Console
                </Link>
              )}
              <div className="flex items-center gap-2 rounded-md border border-[#EAEAEA] bg-white px-3 py-1.5 text-xs">
                <UserIcon className="h-3.5 w-3.5 text-[#787774]" />
                <span className="font-medium text-[#111111]">{user.name}</span>
                <span className="rounded bg-[#F3F2EE] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#4E4D49]">
                  {user.role}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#787774] transition hover:bg-[#F3F2EE] hover:text-[#111111]"
              >
                <SignOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-md border border-[#EAEAEA] bg-white p-2 text-[#111111] md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <List className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#EAEAEA] bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            <Link to="/" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-[#111111]">
              Discover Venues
            </Link>
            {user?.role === 'customer' && (
              <Link to="/my-requests" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-[#111111]">
                My Booking Requests
              </Link>
            )}
            {user?.role === 'partner' && (
              <Link to="/partner" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-[#111111]">
                Partner Dashboard
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link to="/admin" onClick={() => setMobileOpen(false)} className="text-sm font-medium text-[#111111]">
                Admin Console
              </Link>
            )}
            <div className="mt-2 border-t border-[#EAEAEA] pt-3">
              {!user ? (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-md border border-[#EAEAEA] py-2 text-center text-sm font-medium text-[#111111]"
                  >
                    Sign in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex-1 rounded-md bg-[#111111] py-2 text-center text-sm font-medium text-white"
                  >
                    Register
                  </Link>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-[#111111]">{user.name}</p>
                    <p className="text-xs uppercase text-[#787774]">{user.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-md border border-[#EAEAEA] px-3 py-1.5 text-xs font-medium text-[#111111]"
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
