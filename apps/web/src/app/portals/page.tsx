'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, ShieldAlert } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { apiFetch, formatMoney } from '@/lib/api';

export default function StaffPortalsPage() {
  const qc = useQueryClient();
  const [refQuery, setRefQuery] = useState('');
  const [noteTargetId, setNoteTargetId] = useState('');
  const [noteText, setNoteText] = useState('');
  const [blockError, setBlockError] = useState<string | null>(null);

  const { data: me, isLoading: authLoading, error: authError } = useQuery({
    queryKey: ['auth-me'],
    queryFn: () => apiFetch<{ id: string; email: string; fullName: string; roles: string[] }>('/auth/me'),
    retry: false,
  });

  const role = me?.roles[0];
  const isManager = role === 'PROPERTY_MANAGER';
  const isSupport = role === 'SUPPORT_AGENT';
  const isAdmin = role === 'ADMIN';

  const { data: managerData } = useQuery({
    queryKey: ['manager-data'],
    queryFn: () =>
      apiFetch<{
        properties: Array<{ id: string; name: string; destination: { name: string }; roomTypes: Array<{ id: string; name: string; physicalRooms: Array<{ id: string }> }> }>;
        reservations: Array<{ id: string; bookingReference: string; status: string; totalAmountMinor: number }>;
        metrics: { totalReservations: number; confirmedCount: number; cancelledCount: number; sandboxRevenueMinor: number };
      }>('/manager/properties'),
    enabled: isManager,
  });

  const { data: supportBookings = [] } = useQuery({
    queryKey: ['support-bookings', refQuery],
    queryFn: () =>
      apiFetch<Array<{ id: string; bookingReference: string; status: string; property: { name: string }; timeline: Array<{ event: string; at: string; detail?: string }>; supportRecords: Array<{ id: string; internalNote: string }> }>>(
        `/support/bookings?ref=${encodeURIComponent(refQuery)}`
      ),
    enabled: isSupport,
  });

  const { data: adminOverview } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () =>
      apiFetch<{
        users: Array<{ id: string; email: string; fullName: string; roles: string[] }>;
        properties: number;
        totalReservations: number;
        activeHolds: number;
        reservationsByStatus: Array<{ status: string; _count: { id: number } }>;
        failedJobs: Array<{ id: string; jobName: string; error: string }>;
        auditLogs: Array<{ id: string; action: string; entityType: string; entityId: string; createdAt: string }>;
      }>('/admin/overview'),
    enabled: isAdmin,
  });

  if (authLoading) return <div className="mx-auto max-w-6xl p-8">Verifying staff authorization...</div>;

  if (authError || !me) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <Lock className="mx-auto h-10 w-10 text-primary" />
        <h1 className="mt-3 font-heading text-2xl font-bold">Staff Authentication Required</h1>
        <p className="mt-1 text-sm text-slate-500">Sign in with an authorized Property Manager, Support Agent, or Admin account.</p>
        <Link href="/auth/login?next=/portals" className="mt-5 inline-block rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-white">Sign In</Link>
      </div>
    );
  }

  if (!isManager && !isSupport && !isAdmin) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-danger" />
        <h1 className="mt-3 font-heading text-2xl font-bold text-danger">403 — Forbidden</h1>
        <p className="mt-1 text-sm text-slate-500">Traveler accounts cannot access staff management portals.</p>
      </div>
    );
  }

  const handleBlockRoom = async (propertyId: string, roomTypeId: string, blockedUnits: number) => {
    setBlockError(null);
    try {
      await apiFetch('/manager/properties', {
        method: 'PUT',
        body: JSON.stringify({ propertyId, roomTypeId, blockedUnits }),
      });
      qc.invalidateQueries({ queryKey: ['manager-data'] });
    } catch (err) {
      setBlockError(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleAddSupportNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTargetId || !noteText.trim()) return;
    await apiFetch('/support/bookings', {
      method: 'POST',
      body: JSON.stringify({ reservationId: noteTargetId, internalNote: noteText }),
    });
    setNoteText('');
    qc.invalidateQueries({ queryKey: ['support-bookings'] });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">{role} PORTAL</span>
        <h1 className="mt-2 font-heading text-3xl font-extrabold">{me.fullName} — Operations Workspace</h1>
      </div>

      {isManager && managerData && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs text-slate-500">Assigned Reservations</p><p className="text-2xl font-extrabold text-primary">{managerData.metrics.totalReservations}</p></div>
            <div className="rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs text-slate-500">Confirmed</p><p className="text-2xl font-extrabold text-success">{managerData.metrics.confirmedCount}</p></div>
            <div className="rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs text-slate-500">Cancelled</p><p className="text-2xl font-extrabold text-danger">{managerData.metrics.cancelledCount}</p></div>
            <div className="rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs text-slate-500">Sandbox Revenue</p><p className="text-2xl font-extrabold">{formatMoney(managerData.metrics.sandboxRevenueMinor)}</p></div>
          </div>

          {blockError && <p className="rounded-xl bg-red-50 p-3 text-sm font-semibold text-danger">{blockError}</p>}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {managerData.properties.map((p) => (
              <div key={p.id} className="rounded-2xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <p className="font-bold">{p.name}</p>
                <p className="text-xs text-slate-500">{p.destination.name}</p>
                <div className="mt-3 space-y-2">
                  {p.roomTypes.map((rt) => (
                    <div key={rt.id} className="flex items-center justify-between text-xs">
                      <span>{rt.name} ({rt.physicalRooms.length})</span>
                      <button type="button" onClick={() => handleBlockRoom(p.id, rt.id, 1)} className="rounded border px-2 py-0.5 font-semibold hover:border-primary">
                        Block 1 Unit
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isSupport && (
        <div className="space-y-6">
          <input
            value={refQuery}
            onChange={(e) => setRefQuery(e.target.value)}
            placeholder="Search by booking reference (e.g. TRP-...)..."
            className="w-full max-w-md rounded-xl border border-slate-200 px-4 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <div className="space-y-4">
            {supportBookings.map((b) => (
              <div key={b.id} className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-primary">{b.bookingReference} — {b.property.name}</span>
                  <span className="rounded bg-slate-100 px-2.5 py-0.5 text-xs font-semibold dark:bg-slate-800">{b.status}</span>
                </div>
                <div className="mt-3 text-xs text-slate-500">
                  <strong>Timeline:</strong> {b.timeline.map((t) => t.event).join(' → ')}
                </div>
                <div className="mt-2 space-y-1 text-xs">
                  {b.supportRecords.map((sr) => (
                    <p key={sr.id} className="rounded bg-slate-50 p-2 dark:bg-slate-800">Note: {sr.internalNote}</p>
                  ))}
                </div>
                <button type="button" onClick={() => setNoteTargetId(b.id)} className="mt-3 text-xs font-semibold text-primary hover:underline">
                  + Add Internal Support Note
                </button>
              </div>
            ))}
          </div>
          {noteTargetId && (
            <form onSubmit={handleAddSupportNote} className="flex gap-2">
              <input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Internal investigation note..." className="flex-1 rounded-lg border px-3 py-2 text-sm dark:bg-slate-900" />
              <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white">Save Note</button>
            </form>
          )}
        </div>
      )}

      {isAdmin && adminOverview && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs text-slate-500">Users</p><p className="text-3xl font-extrabold text-primary">{adminOverview.users.length}</p></div>
            <div className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs text-slate-500">Properties</p><p className="text-3xl font-extrabold text-accent">{adminOverview.properties}</p></div>
            <div className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs text-slate-500">Total Reservations</p><p className="text-3xl font-extrabold">{adminOverview.totalReservations}</p></div>
            <div className="rounded-2xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900"><p className="text-xs text-slate-500">Active Holds</p><p className="text-3xl font-extrabold text-highlight">{adminOverview.activeHolds}</p></div>
          </div>

          <div className="h-72 rounded-2xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-heading text-sm font-bold">Reservations by Status (Authoritative State)</h3>
            <ResponsiveContainer width="100%" height="90%">
              <BarChart data={adminOverview.reservationsByStatus.map((r) => ({ status: r.status, count: r._count.id }))}>
                <XAxis dataKey="status" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#155EEF" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="rounded-2xl border bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-heading text-lg font-bold">Recent Audit Logs</h3>
            <div className="mt-3 space-y-2 text-xs">
              {adminOverview.auditLogs.map((al) => (
                <div key={al.id} className="flex justify-between border-b pb-2 dark:border-slate-800">
                  <span><strong>{al.action}</strong> ({al.entityType}: {al.entityId})</span>
                  <span className="text-slate-500">{new Date(al.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
