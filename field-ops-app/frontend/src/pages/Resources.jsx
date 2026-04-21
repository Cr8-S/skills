import { useEffect, useState } from 'react';
import api from '../api/client.js';

const PRIORITIES = ['low', 'normal', 'high', 'critical'];
const TYPES = ['labor', 'equipment', 'material'];

export default function Resources() {
  const [requests, setRequests] = useState([]);
  const [projects, setProjects] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [filter, setFilter] = useState('');
  const [form, setForm] = useState({ request_type: 'material', description: '', quantity: '', unit: '', needed_by: '', cost_code: '', priority: 'normal', notes: '', project_id: '' });
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const canApprove = ['superintendent', 'pm', 'admin'].includes(user.role);

  useEffect(() => {
    api.get('/projects').then((r) => {
      setProjects(r.data);
      if (r.data[0]) setForm((f) => ({ ...f, project_id: r.data[0].id }));
    });
    load();
  }, []);

  async function load(status = '') {
    const params = status ? { status } : {};
    const { data } = await api.get('/resources', { params });
    setRequests(data);
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    await api.post('/resources', form);
    setShowForm(false);
    load(filter);
  }

  async function setStatus(id, status) {
    const req = requests.find((r) => r.id === id);
    await api.put(`/resources/${id}`, { ...req, status });
    load(filter);
  }

  const priorityOrder = { critical: 0, high: 1, normal: 2, low: 3 };
  const sorted = [...requests].sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Resource Requests</h1>
        <button onClick={() => setShowForm(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
          + New Request
        </button>
      </div>

      <div className="flex gap-2 mb-4 flex-wrap">
        <Tab active={!filter} onClick={() => { setFilter(''); load(); }}>All</Tab>
        {['pending', 'approved', 'fulfilled', 'rejected'].map((s) => (
          <Tab key={s} active={filter === s} onClick={() => { setFilter(s); load(s); }}>{s.charAt(0).toUpperCase() + s.slice(1)}</Tab>
        ))}
      </div>

      <div className="space-y-3">
        {sorted.length === 0 && <p className="text-gray-400 text-sm">No resource requests yet.</p>}
        {sorted.map((r) => (
          <div key={r.id} className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <TypeBadge type={r.request_type} />
                  <PriorityBadge priority={r.priority} />
                  {r.needed_by && <span className="text-xs text-gray-400">Needed by {r.needed_by}</span>}
                </div>
                <p className="text-sm font-medium text-gray-900">{r.description}</p>
                {(r.quantity || r.unit) && <p className="text-xs text-gray-500 mt-0.5">Qty: {r.quantity} {r.unit}</p>}
                {r.cost_code && <p className="text-xs text-gray-400">Cost code: {r.cost_code}</p>}
                {r.notes && <p className="text-xs text-gray-500 mt-1 italic">{r.notes}</p>}
                <p className="text-xs text-gray-400 mt-1">Requested by {r.requested_by_name}</p>
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <StatusBadge status={r.status} />
                {canApprove && r.status === 'pending' && (
                  <div className="flex gap-1">
                    <button onClick={() => setStatus(r.id, 'approved')} className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded hover:bg-green-200">Approve</button>
                    <button onClick={() => setStatus(r.id, 'rejected')} className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded hover:bg-red-200">Reject</button>
                  </div>
                )}
                {canApprove && r.status === 'approved' && (
                  <button onClick={() => setStatus(r.id, 'fulfilled')} className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded hover:bg-blue-200">Mark Fulfilled</button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <Modal title="New Resource Request" onClose={() => setShowForm(false)}>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Project">
                <select value={form.project_id} onChange={set('project_id')} className={inputCls}>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </FormField>
              <FormField label="Type">
                <select value={form.request_type} onChange={set('request_type')} className={inputCls}>
                  {TYPES.map((t) => <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
                </select>
              </FormField>
              <FormField label="Priority">
                <select value={form.priority} onChange={set('priority')} className={inputCls}>
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p.charAt(0).toUpperCase() + p.slice(1)}</option>)}
                </select>
              </FormField>
              <FormField label="Needed By"><input type="date" value={form.needed_by} onChange={set('needed_by')} className={inputCls} /></FormField>
              <FormField label="Quantity"><input type="number" value={form.quantity} onChange={set('quantity')} className={inputCls} placeholder="24" /></FormField>
              <FormField label="Unit"><input value={form.unit} onChange={set('unit')} className={inputCls} placeholder="CY, EA, LF…" /></FormField>
              <FormField label="Cost Code"><input value={form.cost_code} onChange={set('cost_code')} className={inputCls} placeholder="03-300" /></FormField>
            </div>
            <FormField label="Description *"><textarea required value={form.description} onChange={set('description')} rows={2} className={inputCls} placeholder="Ready-mix concrete, 4000 PSI…" /></FormField>
            <FormField label="Notes"><textarea value={form.notes} onChange={set('notes')} rows={2} className={inputCls} placeholder="Delivery window, supplier preference…" /></FormField>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">Submit Request</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

function Tab({ children, active, onClick }) {
  return <button onClick={onClick} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${active ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{children}</button>;
}

function TypeBadge({ type }) {
  const map = { labor: 'bg-violet-100 text-violet-700', equipment: 'bg-sky-100 text-sky-700', material: 'bg-orange-100 text-orange-700' };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${map[type] || ''}`}>{type}</span>;
}

function PriorityBadge({ priority }) {
  const map = { low: 'bg-gray-100 text-gray-500', normal: 'bg-blue-50 text-blue-600', high: 'bg-orange-100 text-orange-700', critical: 'bg-red-100 text-red-700' };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${map[priority] || ''}`}>{priority}</span>;
}

function StatusBadge({ status }) {
  const map = { pending: 'bg-yellow-100 text-yellow-700', approved: 'bg-green-100 text-green-700', rejected: 'bg-red-100 text-red-700', fulfilled: 'bg-teal-100 text-teal-700' };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${map[status] || ''}`}>{status}</span>;
}

function FormField({ label, children }) {
  return <div><label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>{children}</div>;
}

function Modal({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 sticky top-0 bg-white">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">✕</button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
