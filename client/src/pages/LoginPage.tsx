import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const from = (location.state as { from?: string } | null)?.from;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const { user, partnerProfile } = await login(email, password);
      showToast(`Welcome back, ${user.name}.`, 'success');
      if (from) {
        navigate(from, { replace: true });
      } else if (user.role === 'admin') {
        navigate('/admin', { replace: true });
      } else if (user.role === 'partner') {
        navigate(partnerProfile ? '/partner' : '/partner/onboarding', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-[#EAEAEA] bg-white p-8">
        <p className="font-mono-code text-xs uppercase tracking-wider text-[#787774]">
          ALIFEO Account Access
        </p>
        <h1 className="mt-2 text-3xl font-normal text-[#111111]">Sign in to continue</h1>
        <p className="mt-1.5 text-sm text-[#787774]">
          Access your customer booking requests, partner venue studio, or admin console.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3.5 py-2.5 text-sm text-[#9F2F2D]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-medium text-[#4E4D49]">
              Email address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-2.5 text-sm text-[#111111] outline-none transition focus:border-[#111111] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-medium text-[#4E4D49]">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-2.5 text-sm text-[#111111] outline-none transition focus:border-[#111111] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#111111] py-2.5 text-sm font-medium text-white transition hover:bg-[#333333] disabled:opacity-50"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="mt-6 border-t border-[#EAEAEA] pt-5 text-center text-sm text-[#787774]">
          New to ALIFEO?{' '}
          <Link to="/register" className="font-medium text-[#111111] underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
