import { useEffect, useState } from 'react';
import api from '../api/client.js';

export default function TimeCards() {
  const [cards, setCards] = useState([]);
  const [projects, setProjects] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ work_date: today(), regular_hours: 8, overtime_hours: 0, doubletime_hours: 0, cost_code: '', work_description: '', project_id: '' });
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const canApprove = ['foreman', 'superintendent', 'pm', 'admin'].includes(user.role);

  useEffect(() => {
    api.get('/projects').then((r) => {
      setProjects(r.data);
      if (r.data[0]) setForm((f) => ({ ...f, project_id: r.data[0].id }));
    });
    load();
  }, []);

  async function load() {
    const { data } = await api.get('/timecards');
    setCards(data);
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    await api.post('/timecards', form);
    setShowForm(false);
    load();
  }

  async function setStatus(id, status) {
    await api.put(`/timecards/${id}`, { status });
    load();
  }

  const totalHours = (c) => (+c.regular_hours || 0) + (+c.overtime_hours || 0) + (+c.doubletime_hours || 0);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-4 md:mb-6">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">Time Cards</h1>
        <button onClick={() => setShowForm(true)} className="bg-blue-600 text-white px-3 py-2 md:px-4 rounded-lg text-sm font-medium hover:bg-blue-700">
          + Log Hours
        </button>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Worker', 'Date', 'Reg', 'OT', 'DT', 'Total', 'Cost Code', 'Status', ''].map((h) => (
                <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {cards.length === 0 && (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-gray-400">No time cards yet</td></tr>
            )}
            {cards.map((c) => (
              <tr key={c.id} className="hover:bg-gray-50">
                <td className="px-3 py-2.5 font-medium text-gray-900">{c.worker_name}</td>
                <td className="px-3 py-2.5 text-gray-500">{c.work_date}</td>
                <td className="px-3 py-2.5 text-gray-700">{c.regular_hours}h</td>
                <td className="px-3 py-2.5 text-amber-600">{c.overtime_hours}h</td>
                <td className="px-3 py-2.5 text-red-600">{c.doubletime_hours}h</td>
                <td className="px-3 py-2.5 font-semibold">{totalHours(c).toFixed(1)}h</td>
                <td className="px-3 py-2.5 text-gray-400 font-mono text-xs">{c.cost_code || '—'}</td>
                <td className="px-3 py-2.5"><StatusBadge status={c.status} /></td>
                <td className="px-3 py-2.5">
                  {canApprove && c.status === 'pending' && (
                    <div className="flex gap-1">
                      <button onClick={() => setStatus(c.id, 'approved')} className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded hover:bg-green-200">✓</button>
                      <button onClick={() => setStatus(c.id, 'rejected')} className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded hover:bg-red-200">✕</button>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3">
        {cards.length === 0 && <p className="text-gray-400 text-sm text-center py-8">No time cards yet</p>}
        {cards.map((c) => (
          <div key={c.id} className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div>
                <p className="font-semibold text-gray-900 text-sm">{c.worker_name}</p>
                <p className="text-xs text-gray-400">{c.work_date}</p>
              </div>
              <StatusBadge status={c.status} />
            </div>
            <div className="flex gap-4 text-sm mb-2">
              <span className="text-gray-600">{c.regular_hours}h reg</span>
              {+c.overtime_hours > 0 && <span className="text-amber-600">{c.overtime_hours}h OT</span>}
              {+c.doubletime_hours > 0 && <span className="text-red-600">{c.doubletime_hours}h DT</span>}
              <span className="font-bold text-gray-900 ml-auto">{totalHours(c).toFixed(1)}h total</span>
            </div>
            {c.cost_code && <p className="text-xs text-gray-400 font-mono mb-2">{c.cost_code}</p>}
            {c.work_description && <p className="text-xs text-gray-500">{c.work_description}</p>}
            {canApprove && c.status === 'pending' && (
              <div className="flex gap-2 mt-3 pt-3 border-t border-gray-100">
                <button onClick={() => setStatus(c.id, 'approved')} className="flex-1 py-2 text-sm bg-green-100 text-green-700 rounded-lg font-medium hover:bg-green-200">Approve</button>
                <button onClick={() => setStatus(c.id, 'rejected')} className="flex-1 py-2 text-sm bg-red-100 text-red-700 rounded-lg font-medium hover:bg-red-200">Reject</button>
              </div>
            )}
          </div>
        ))}
      </div>

      {showForm && (
        <Modal title="Log Time" onClose={() => setShowForm(false)}>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Project">
                <select value={form.project_id} onChange={set('project_id')} className={inputCls}>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </FormField>
              <FormField label="Date"><input type="date" value={form.work_date} onChange={set('work_date')} className={inputCls} /></FormField>
              <FormField label="Regular Hrs"><input type="number" step="0.5" min="0" value={form.regular_hours} onChange={set('regular_hours')} className={inputCls} /></FormField>
              <FormField label="OT Hrs"><input type="number" step="0.5" min="0" value={form.overtime_hours} onChange={set('overtime_hours')} className={inputCls} /></FormField>
              <FormField label="DT Hrs"><input type="number" step="0.5" min="0" value={form.doubletime_hours} onChange={set('doubletime_hours')} className={inputCls} /></FormField>
              <FormField label="Cost Code"><input value={form.cost_code} onChange={set('cost_code')} className={inputCls} placeholder="03-100" /></FormField>
            </div>
            <FormField label="Work Description">
              <textarea value={form.work_description} onChange={set('work_description')} rows={2} className={inputCls} placeholder="Concrete pour, formwork…" />
            </FormField>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">Save</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function today() { return new Date().toISOString().split('T')[0]; }
const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

function StatusBadge({ status }) {
  const map = { pending: 'bg-yellow-100 text-yellow-700', submitted: 'bg-blue-100 text-blue-700', approved: 'bg-green-100 text-green-700', rejected: 'bg-red-100 text-red-700' };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${map[status] || ''}`}>{status}</span>;
}

function FormField({ label, children }) {
  return <div><label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>{children}</div>;
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-end md:items-center justify-center z-50">
      <div className="bg-white rounded-t-2xl md:rounded-2xl shadow-2xl w-full md:max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 sticky top-0 bg-white rounded-t-2xl">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl w-8 h-8 flex items-center justify-center">✕</button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
