'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';

const DEMO_ACCOUNTS = [
  { label: 'Traveler', email: 'traveler@tripsphere.local' },
  { label: 'Property Manager', email: 'manager@tripsphere.local' },
  { label: 'Support Agent', email: 'support@tripsphere.local' },
  { label: 'Platform Admin', email: 'admin@tripsphere.local' },
];

function LoginContent() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextPath = sp.get('next') || '/';
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('traveler@tripsphere.local');
  const [password, setPassword] = useState('TripSphere!2026');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
      const body = mode === 'login' ? { email, password } : { fullName, email, password };
      const data = await apiFetch<{ accessToken: string; user: { id: string; email: string; fullName: string; roles: string[] } }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      localStorage.setItem('ts_access_token', data.accessToken);
      localStorage.setItem('ts_user', JSON.stringify(data.user));
      window.dispatchEvent(new Event('ts-auth-change'));
      router.push(nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <h1 className="font-heading text-2xl font-extrabold">{mode === 'login' ? 'Sign in to TripSphere' : 'Create Traveler Account'}</h1>
          <button
            type="button"
            onClick={() => setMode(mode === 'login' ? 'register' : 'login')}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {mode === 'login' ? 'Need an account?' : 'Have an account?'}
          </button>
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-xs font-semibold text-danger">{error}</p>}

        {mode === 'register' && (
          <label className="block text-sm">
            <span className="font-semibold">Full Name</span>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
          </label>
        )}

        <label className="block text-sm">
          <span className="font-semibold">Email</span>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <label className="block text-sm">
          <span className="font-semibold">Password</span>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-700 dark:bg-slate-950" />
        </label>
        <button type="submit" className="w-full rounded-xl bg-primary py-2.5 font-semibold text-white hover:bg-blue-700">
          {mode === 'login' ? 'Sign In' : 'Create Account'}
        </button>

        <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-300">Demo Role Quick-Fill (Password: TripSphere!2026):</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => { setMode('login'); setEmail(acc.email); setPassword('TripSphere!2026'); }}
                className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium hover:border-primary dark:border-slate-700"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading login...</div>}>
      <LoginContent />
    </Suspense>
  );
}
