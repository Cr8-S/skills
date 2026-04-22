import { useEffect, useState, useRef } from 'react';
import api from '../api/client.js';

export default function Reports() {
  const [reports, setReports] = useState([]);
  const [projects, setProjects] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [activeReport, setActiveReport] = useState(null);
  const [form, setForm] = useState({ report_type: 'sod', report_date: today(), weather: '', temperature: '', crew_count: '', work_summary: '', issues: '', next_day_plan: '', voice_transcript: '', project_id: '' });
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef(null);

  useEffect(() => {
    api.get('/projects').then((r) => {
      setProjects(r.data);
      if (r.data[0]) setForm((f) => ({ ...f, project_id: r.data[0].id }));
    });
    load();
  }, []);

  async function load() {
    const { data } = await api.get('/reports');
    setReports(data);
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  function toggleVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return alert('Speech recognition not supported in this browser');
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (e) => {
      const transcript = Array.from(e.results).map((r) => r[0].transcript).join(' ');
      setForm((f) => ({ ...f, voice_transcript: (f.voice_transcript + ' ' + transcript).trim(), work_summary: (f.work_summary + ' ' + transcript).trim() }));
    };
    rec.onend = () => setListening(false);
    rec.start();
    recognitionRef.current = rec;
    setListening(true);
  }

  async function submit(e) {
    e.preventDefault();
    await api.post('/reports', form);
    setShowForm(false);
    load();
  }

  async function approve(id) {
    await api.put(`/reports/${id}`, { status: 'approved' });
    load();
  }

  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const canApprove = ['superintendent', 'pm', 'admin'].includes(user.role);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Daily Reports</h1>
        <button onClick={() => setShowForm(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700">
          + New Report
        </button>
      </div>

      <div className="space-y-3">
        {reports.length === 0 && <p className="text-gray-400 text-sm">No reports yet.</p>}
        {reports.map((r) => (
          <div key={r.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <span className={`text-xs font-bold px-2 py-0.5 rounded uppercase ${r.report_type === 'sod' ? 'bg-green-100 text-green-700' : 'bg-indigo-100 text-indigo-700'}`}>
                  {r.report_type}
                </span>
                <span className="text-sm font-semibold text-gray-800">{r.report_date}</span>
                {r.weather && <span className="text-xs text-gray-400">· {r.weather} {r.temperature && `${r.temperature}°F`}</span>}
              </div>
              {r.work_summary && <p className="text-sm text-gray-600 line-clamp-2">{r.work_summary}</p>}
              <p className="text-xs text-gray-400 mt-1">By {r.submitted_by_name} · {r.crew_count ?? 0} crew</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <StatusBadge status={r.status} />
              {canApprove && r.status === 'submitted' && (
                <button onClick={() => approve(r.id)} className="text-xs bg-green-600 text-white px-3 py-1 rounded-lg hover:bg-green-700">Approve</button>
              )}
              <button onClick={() => setActiveReport(r)} className="text-xs text-blue-600 hover:underline">View</button>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <Modal title="New Daily Report" onClose={() => setShowForm(false)}>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Report Type">
                <select value={form.report_type} onChange={set('report_type')} className={inputCls}>
                  <option value="sod">Start of Day (SOD)</option>
                  <option value="eod">End of Day (EOD)</option>
                </select>
              </FormField>
              <FormField label="Project">
                <select value={form.project_id} onChange={set('project_id')} className={inputCls}>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </FormField>
              <FormField label="Date"><input type="date" value={form.report_date} onChange={set('report_date')} className={inputCls} /></FormField>
              <FormField label="Crew Count"><input type="number" value={form.crew_count} onChange={set('crew_count')} className={inputCls} placeholder="12" /></FormField>
              <FormField label="Weather"><input value={form.weather} onChange={set('weather')} className={inputCls} placeholder="Partly cloudy" /></FormField>
              <FormField label="Temp (°F)"><input type="number" value={form.temperature} onChange={set('temperature')} className={inputCls} placeholder="82" /></FormField>
            </div>

            {/* Voice input */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-gray-600">Work Summary</label>
                <button type="button" onClick={toggleVoice} className={`text-xs px-3 py-1 rounded-lg font-medium transition-colors ${listening ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                  {listening ? '🔴 Stop Recording' : '🎙 Voice Input'}
                </button>
              </div>
              <textarea value={form.work_summary} onChange={set('work_summary')} rows={3} className={inputCls} placeholder="Describe work completed today…" />
            </div>

            <FormField label="Issues / RFIs">
              <textarea value={form.issues} onChange={set('issues')} rows={2} className={inputCls} placeholder="Any problems encountered, open RFIs…" />
            </FormField>
            {form.report_type === 'eod' && (
              <FormField label="Next Day Plan">
                <textarea value={form.next_day_plan} onChange={set('next_day_plan')} rows={2} className={inputCls} placeholder="Planned work for tomorrow…" />
              </FormField>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">Submit Report</button>
            </div>
          </form>
        </Modal>
      )}

      {activeReport && (
        <Modal title={`Report — ${activeReport.report_date} (${activeReport.report_type.toUpperCase()})`} onClose={() => setActiveReport(null)}>
          <dl className="space-y-3 text-sm">
            {[
              ['Weather', activeReport.weather],
              ['Crew Count', activeReport.crew_count],
              ['Work Summary', activeReport.work_summary],
              ['Issues', activeReport.issues],
              ['Next Day Plan', activeReport.next_day_plan],
              ['Voice Transcript', activeReport.voice_transcript],
              ['Submitted By', activeReport.submitted_by_name],
            ].filter(([, v]) => v).map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs font-semibold text-gray-500 uppercase">{k}</dt>
                <dd className="text-gray-800 mt-0.5">{v}</dd>
              </div>
            ))}
          </dl>
        </Modal>
      )}
    </div>
  );
}

function today() { return new Date().toISOString().split('T')[0]; }
const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

function StatusBadge({ status }) {
  const map = { draft: 'bg-gray-100 text-gray-600', submitted: 'bg-yellow-100 text-yellow-700', reviewed: 'bg-blue-100 text-blue-700', approved: 'bg-green-100 text-green-700' };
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
