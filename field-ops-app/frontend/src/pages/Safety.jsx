import { useEffect, useState } from 'react';
import api from '../api/client.js';

export default function Safety() {
  const [tab, setTab] = useState('reports');
  const [reports, setReports] = useState([]);
  const [talks, setTalks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [reportForm, setReportForm] = useState({ report_date: today(), report_type: 'observation', severity: 'low', location: '', description: '', corrective_action: '', osha_recordable: false, project_id: '' });
  const [talkForm, setTalkForm] = useState({ talk_date: today(), topic: '', content: '', attendee_count: 0, project_id: '' });

  useEffect(() => {
    api.get('/projects').then((r) => {
      setProjects(r.data);
      const id = r.data[0]?.id;
      if (id) {
        setReportForm((f) => ({ ...f, project_id: id }));
        setTalkForm((f) => ({ ...f, project_id: id }));
      }
    });
    load();
  }, []);

  async function load() {
    const [r, t] = await Promise.all([api.get('/safety/reports'), api.get('/safety/talks')]);
    setReports(r.data);
    setTalks(t.data);
  }

  const setR = (k) => (e) => setReportForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const setT = (k) => (e) => setTalkForm((f) => ({ ...f, [k]: e.target.value }));

  async function submitReport(e) {
    e.preventDefault();
    await api.post('/safety/reports', reportForm);
    setShowForm(false);
    load();
  }

  async function submitTalk(e) {
    e.preventDefault();
    await api.post('/safety/talks', talkForm);
    setShowForm(false);
    load();
  }

  async function closeReport(id) {
    const r = reports.find((x) => x.id === id);
    await api.put(`/safety/reports/${id}`, { ...r, status: 'closed' });
    load();
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Safety</h1>
        <button onClick={() => setShowForm(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
          + {tab === 'reports' ? 'New Report' : 'New Toolbox Talk'}
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        <Tab active={tab === 'reports'} onClick={() => setTab('reports')}>Safety Reports</Tab>
        <Tab active={tab === 'talks'} onClick={() => setTab('talks')}>Toolbox Talks</Tab>
      </div>

      {tab === 'reports' && (
        <div className="space-y-3">
          {reports.length === 0 && <p className="text-gray-400 text-sm">No safety reports yet.</p>}
          {reports.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <TypeBadge type={r.report_type} />
                    <SeverityBadge severity={r.severity} />
                    {r.osha_recordable && <span className="text-xs bg-red-600 text-white px-2 py-0.5 rounded font-bold">OSHA Recordable</span>}
                    <span className="text-xs text-gray-400">{r.report_date}</span>
                  </div>
                  {r.location && <p className="text-xs text-gray-500 mb-1">📍 {r.location}</p>}
                  <p className="text-sm text-gray-800">{r.description}</p>
                  {r.corrective_action && <p className="text-xs text-gray-500 mt-1"><span className="font-medium">Corrective action:</span> {r.corrective_action}</p>}
                  <p className="text-xs text-gray-400 mt-1">Reported by {r.reported_by_name}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <StatusBadge status={r.status} />
                  {r.status === 'open' && (
                    <button onClick={() => closeReport(r.id)} className="text-xs text-green-600 hover:underline">Mark Closed</button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'talks' && (
        <div className="space-y-3">
          {talks.length === 0 && <p className="text-gray-400 text-sm">No toolbox talks logged yet.</p>}
          {talks.map((t) => (
            <div key={t.id} className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-gray-900">{t.topic}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{t.talk_date} · Presenter: {t.presenter_name} · {t.attendee_count} attendees</p>
                  {t.content && <p className="text-sm text-gray-600 mt-2">{t.content}</p>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && tab === 'reports' && (
        <Modal title="New Safety Report" onClose={() => setShowForm(false)}>
          <form onSubmit={submitReport} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Project">
                <select value={reportForm.project_id} onChange={setR('project_id')} className={inputCls}>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </FormField>
              <FormField label="Date"><input type="date" value={reportForm.report_date} onChange={setR('report_date')} className={inputCls} /></FormField>
              <FormField label="Type">
                <select value={reportForm.report_type} onChange={setR('report_type')} className={inputCls}>
                  {['observation', 'near_miss', 'incident', 'inspection'].map((t) => <option key={t} value={t}>{t.replace('_', ' ')}</option>)}
                </select>
              </FormField>
              <FormField label="Severity">
                <select value={reportForm.severity} onChange={setR('severity')} className={inputCls}>
                  {['low', 'medium', 'high', 'critical'].map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </FormField>
            </div>
            <FormField label="Location"><input value={reportForm.location} onChange={setR('location')} className={inputCls} placeholder="Building A, Level 3" /></FormField>
            <FormField label="Description *"><textarea required value={reportForm.description} onChange={setR('description')} rows={3} className={inputCls} /></FormField>
            <FormField label="Corrective Action"><textarea value={reportForm.corrective_action} onChange={setR('corrective_action')} rows={2} className={inputCls} /></FormField>
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" checked={reportForm.osha_recordable} onChange={setR('osha_recordable')} className="w-4 h-4" />
              OSHA Recordable
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">Submit</button>
            </div>
          </form>
        </Modal>
      )}

      {showForm && tab === 'talks' && (
        <Modal title="New Toolbox Talk" onClose={() => setShowForm(false)}>
          <form onSubmit={submitTalk} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Project">
                <select value={talkForm.project_id} onChange={setT('project_id')} className={inputCls}>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </FormField>
              <FormField label="Date"><input type="date" value={talkForm.talk_date} onChange={setT('talk_date')} className={inputCls} /></FormField>
              <FormField label="Attendees"><input type="number" value={talkForm.attendee_count} onChange={setT('attendee_count')} className={inputCls} /></FormField>
            </div>
            <FormField label="Topic *"><input required value={talkForm.topic} onChange={setT('topic')} className={inputCls} placeholder="Fall protection, PPE inspection…" /></FormField>
            <FormField label="Talk Content / Notes"><textarea value={talkForm.content} onChange={setT('content')} rows={4} className={inputCls} /></FormField>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">Save Talk</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function today() { return new Date().toISOString().split('T')[0]; }
const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

function Tab({ children, active, onClick }) {
  return <button onClick={onClick} className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${active ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>{children}</button>;
}

function TypeBadge({ type }) {
  const map = { observation: 'bg-blue-100 text-blue-700', near_miss: 'bg-orange-100 text-orange-700', incident: 'bg-red-100 text-red-700', inspection: 'bg-teal-100 text-teal-700' };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${map[type] || ''}`}>{type.replace('_', ' ')}</span>;
}

function SeverityBadge({ severity }) {
  const map = { low: 'bg-gray-100 text-gray-600', medium: 'bg-yellow-100 text-yellow-700', high: 'bg-orange-100 text-orange-700', critical: 'bg-red-100 text-red-700' };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${map[severity] || ''}`}>{severity}</span>;
}

function StatusBadge({ status }) {
  const map = { open: 'bg-red-100 text-red-700', in_progress: 'bg-yellow-100 text-yellow-700', closed: 'bg-green-100 text-green-700' };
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
