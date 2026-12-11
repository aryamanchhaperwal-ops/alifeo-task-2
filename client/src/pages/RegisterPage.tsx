import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ApiError } from '../lib/api';

export function RegisterPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [role, setRole] = useState<'customer' | 'partner'>('customer');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await register({
        name,
        email,
        phone: phone || undefined,
        password,
        role
      });
      showToast('Account created successfully.', 'success');
      if (user.role === 'partner') {
        navigate('/partner/onboarding', { replace: true });
      } else {
        navigate('/', { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError && err.details?.length) {
        setError(err.details.map((d) => d.message).join(' '));
      } else {
        setError(err instanceof ApiError ? err.message : 'Unable to register account.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-xl border border-[#EAEAEA] bg-white p-8">
        <p className="font-mono-code text-xs uppercase tracking-wider text-[#787774]">
          Get Started
        </p>
        <h1 className="mt-2 text-3xl font-normal text-[#111111]">Create an ALIFEO account</h1>
        <p className="mt-1.5 text-sm text-[#787774]">
          Choose whether you are booking event spaces or listing venues as a partner.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-lg border border-[#EAEAEA] bg-[#F7F6F3] p-1">
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={`rounded-md py-2 text-xs font-semibold transition ${
              role === 'customer' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#787774]'
            }`}
          >
            Event Customer
          </button>
          <button
            type="button"
            onClick={() => setRole('partner')}
            className={`rounded-md py-2 text-xs font-semibold transition ${
              role === 'partner' ? 'bg-white text-[#111111] shadow-xs' : 'text-[#787774]'
            }`}
          >
            Venue Partner
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-[#9F2F2D]/20 bg-[#FDEBEC] px-3.5 py-2.5 text-sm text-[#9F2F2D]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="name" className="block text-xs font-medium text-[#4E4D49]">
              Full name
            </label>
            <input
              id="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Rohan Kulkarni"
              className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-2.5 text-sm outline-none focus:border-[#111111] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-xs font-medium text-[#4E4D49]">
              Email address
            </label>
            <input
              id="reg-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="rohan@example.com"
              className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-2.5 text-sm outline-none focus:border-[#111111] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="phone" className="block text-xs font-medium text-[#4E4D49]">
              Phone number
            </label>
            <input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-2.5 text-sm outline-none focus:border-[#111111] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-xs font-medium text-[#4E4D49]">
              Password (8+ chars, upper, lower & number)
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a strong password"
              className="mt-1.5 w-full rounded-lg border border-[#EAEAEA] bg-[#FBFBFA] px-3.5 py-2.5 text-sm outline-none focus:border-[#111111] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#111111] py-2.5 text-sm font-medium text-white transition hover:bg-[#333333] disabled:opacity-50"
          >
            {submitting
              ? 'Creating account...'
              : role === 'partner'
              ? 'Register & Continue to Partner Onboarding'
              : 'Create Customer Account'}
          </button>
        </form>

        <p className="mt-6 border-t border-[#EAEAEA] pt-5 text-center text-sm text-[#787774]">
          Already registered?{' '}
          <Link to="/login" className="font-medium text-[#111111] underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
