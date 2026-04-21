import { useEffect, useState } from 'react';
import api from '../api/client.js';

export default function Dashboard() {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [stats, setStats] = useState(null);
  const today = new Date().toISOString().split('T')[0];

  useEffect(() => {
    async function load() {
      try {
        const [docs, reports, safety, resources] = await Promise.all([
          api.get('/documents'),
          api.get('/reports'),
          api.get('/safety/reports'),
          api.get('/resources'),
        ]);
        setStats({
          docs: docs.data.length,
          openRfis: docs.data.filter((d) => d.type === 'rfi' && d.status === 'open').length,
          pendingSubmittals: docs.data.filter((d) => d.type === 'submittal' && d.status === 'pending').length,
          recentReports: reports.data.slice(0, 5),
          openSafety: safety.data.filter((s) => s.status === 'open').length,
          pendingResources: resources.data.filter((r) => r.status === 'pending').length,
        });
      } catch {}
    }
    load();
  }, []);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-500 text-sm mt-0.5">Welcome back, {user.name} — {today}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <StatCard label="Open RFIs" value={stats?.openRfis ?? '—'} color="blue" />
        <StatCard label="Pending Submittals" value={stats?.pendingSubmittals ?? '—'} color="amber" />
        <StatCard label="Open Safety Items" value={stats?.openSafety ?? '—'} color="red" />
        <StatCard label="Pending Resources" value={stats?.pendingResources ?? '—'} color="purple" />
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-base font-semibold text-gray-800 mb-3">Recent Daily Reports</h2>
        {stats?.recentReports?.length === 0 && (
          <p className="text-gray-400 text-sm">No reports yet.</p>
        )}
        <ul className="divide-y divide-gray-100">
          {stats?.recentReports?.map((r) => (
            <li key={r.id} className="py-2.5 flex items-center justify-between">
              <div>
                <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded mr-2 ${r.report_type === 'sod' ? 'bg-green-100 text-green-700' : 'bg-indigo-100 text-indigo-700'}`}>
                  {r.report_type.toUpperCase()}
                </span>
                <span className="text-sm text-gray-700">{r.report_date}</span>
                {r.weather && <span className="text-xs text-gray-400 ml-2">· {r.weather}</span>}
              </div>
              <StatusBadge status={r.status} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function StatCard({ label, value, color }) {
  const colors = {
    blue:   'bg-blue-50 text-blue-700',
    amber:  'bg-amber-50 text-amber-700',
    red:    'bg-red-50 text-red-700',
    purple: 'bg-purple-50 text-purple-700',
  };
  return (
    <div className={`rounded-xl p-4 ${colors[color]}`}>
      <p className="text-3xl font-bold">{value}</p>
      <p className="text-xs font-medium mt-1 opacity-80">{label}</p>
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    draft:     'bg-gray-100 text-gray-600',
    submitted: 'bg-yellow-100 text-yellow-700',
    reviewed:  'bg-blue-100 text-blue-700',
    approved:  'bg-green-100 text-green-700',
  };
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${map[status] || 'bg-gray-100 text-gray-600'}`}>
      {status}
    </span>
  );
}
