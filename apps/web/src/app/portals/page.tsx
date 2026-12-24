'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch } from '@/lib/api';

export default function StaffPortalsPage() {
  const [tab, setTab] = useState<'manager' | 'support' | 'admin'>('manager');

  const { data: adminOverview } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () =>
      apiFetch<{
        users: number;
        properties: number;
        reservationsByStatus: Array<{ status: string; _count: { id: number } }>;
        failedJobs: Array<{ id: string; jobName: string; error: string }>;
        auditLogs: Array<{ id: string; action: string; entityType: string; createdAt: string }>;
      }>('/admin/overview'),
    enabled: tab === 'admin',
  });

  const { data: managerProps = [] } = useQuery({
    queryKey: ['manager-properties'],
    queryFn: () => apiFetch<Array<{ id: string; name: string; destination: { name: string } }>>('/manager/properties'),
    enabled: tab === 'manager',
  });

  const { data: supportBookings = [] } = useQuery({
    queryKey: ['support-bookings'],
    queryFn: () => apiFetch<Array<{ id: string; bookingReference: string; status: string; property: { name: string } }>>('/support/bookings'),
    enabled: tab === 'support',
  });

  const chartData =
    adminOverview?.reservationsByStatus.map((r) => ({
      status: r.status,
      count: r._count.id,
    })) || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-heading text-3xl font-extrabold">TripSphere Operations Portals</h1>
        <div className="flex gap-2 rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(['manager', 'support', 'admin'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold capitalize ${tab === t ? 'bg-primary text-white' : ''}`}
            >
              {t} Portal
            </button>
          ))}
        </div>
      </div>

      {tab === 'manager' && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-heading text-xl font-bold">Assigned Properties</h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {managerProps.map((p) => (
              <div key={p.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <p className="font-bold">{p.name}</p>
                <p className="text-xs text-slate-500">{p.destination.name}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'support' && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-heading text-xl font-bold">Support Booking Investigation</h2>
          <div className="mt-4 space-y-2">
            {supportBookings.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm dark:border-slate-700">
                <span><strong className="font-mono text-primary">{b.bookingReference}</strong> — {b.property.name}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold dark:bg-slate-800">{b.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'admin' && adminOverview && (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Total Users</p>
              <p className="mt-1 text-3xl font-extrabold text-primary">{adminOverview.users}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Active Properties</p>
              <p className="mt-1 text-3xl font-extrabold text-accent">{adminOverview.properties}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Unresolved Failed Jobs</p>
              <p className="mt-1 text-3xl font-extrabold text-danger">{adminOverview.failedJobs.length}</p>
            </div>
          </div>

          <div className="h-72 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-heading text-sm font-bold">Reservations by Status (Backend Data)</h3>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={chartData}>
                <XAxis dataKey="status" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#155EEF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
