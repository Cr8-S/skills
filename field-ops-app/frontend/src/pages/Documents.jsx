import { useEffect, useState, useRef } from 'react';
import api from '../api/client.js';

const TYPES = ['drawing', 'spec', 'rfi', 'submittal'];

export default function Documents() {
  const [docs, setDocs] = useState([]);
  const [filter, setFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [uploading, setUploading] = useState(null); // document id currently uploading
  const [form, setForm] = useState({ type: 'drawing', number: '', title: '', revision: 'A', status: 'active', description: '', project_id: '' });
  const [projects, setProjects] = useState([]);
  const fileInputRef = useRef({});

  useEffect(() => {
    api.get('/projects').then((r) => {
      setProjects(r.data);
      if (r.data[0]) setForm((f) => ({ ...f, project_id: r.data[0].id }));
    });
    load();
  }, []);

  async function load(type = '') {
    const { data } = await api.get('/documents', { params: type ? { type } : {} });
    setDocs(data);
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    await api.post('/documents', form);
    setShowForm(false);
    load(filter);
  }

  async function handleFileUpload(docId, file) {
    if (!file) return;
    setUploading(docId);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await api.post(`/documents/${docId}/upload`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      load(filter);
    } catch (err) {
      alert(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(null);
    }
  }

  // Download through the auth-gated API (token is attached by the axios interceptor)
  function downloadFile(doc) {
    const token = localStorage.getItem('token');
    // Use a hidden <a> with blob to keep the token in the header
    api.get(`/documents/${doc.id}/file`, { responseType: 'blob' })
      .then(({ data, headers }) => {
        const contentDisposition = headers['content-disposition'] || '';
        const match = contentDisposition.match(/filename="(.+?)"/);
        const filename = match?.[1] || doc.original_filename || `document-${doc.id}`;
        const url = URL.createObjectURL(data);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
      })
      .catch(() => alert('Download failed — check your session'));
  }

  const filtered = filter ? docs.filter((d) => d.type === filter) : docs;

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-4 md:mb-6">
        <h1 className="text-xl md:text-2xl font-bold text-gray-900">Documents</h1>
        <button onClick={() => setShowForm(true)} className="bg-blue-600 text-white px-3 py-2 md:px-4 rounded-lg text-sm font-medium hover:bg-blue-700">
          + Add
        </button>
      </div>

      {/* Type filter */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        <Tab active={!filter} onClick={() => { setFilter(''); load(); }}>All</Tab>
        {TYPES.map((t) => (
          <Tab key={t} active={filter === t} onClick={() => { setFilter(t); load(t); }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}s
          </Tab>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Type', 'Number', 'Title', 'Rev', 'Status', 'File', 'By'].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-400">No documents found</td></tr>
            )}
            {filtered.map((d) => (
              <tr key={d.id} className="hover:bg-gray-50">
                <td className="px-4 py-3"><TypeBadge type={d.type} /></td>
                <td className="px-4 py-3 text-gray-500 font-mono text-xs">{d.number || '—'}</td>
                <td className="px-4 py-3 font-medium text-gray-900">{d.title}</td>
                <td className="px-4 py-3 text-gray-500">{d.revision}</td>
                <td className="px-4 py-3"><StatusChip status={d.status} /></td>
                <td className="px-4 py-3">
                  <FileCell doc={d} uploading={uploading} onDownload={downloadFile} onUpload={handleFileUpload} fileInputRef={fileInputRef} />
                </td>
                <td className="px-4 py-3 text-gray-500 text-xs">{d.uploaded_by_name || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 && <p className="text-gray-400 text-sm text-center py-8">No documents found</p>}
        {filtered.map((d) => (
          <div key={d.id} className="bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <TypeBadge type={d.type} />
                {d.number && <span className="text-xs text-gray-400 font-mono">{d.number}</span>}
              </div>
              <StatusChip status={d.status} />
            </div>
            <p className="font-medium text-gray-900 text-sm">{d.title}</p>
            {d.description && <p className="text-xs text-gray-500 mt-1">{d.description}</p>}
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
              <p className="text-xs text-gray-400">Rev {d.revision} · {d.uploaded_by_name || 'Unknown'}</p>
              <FileCell doc={d} uploading={uploading} onDownload={downloadFile} onUpload={handleFileUpload} fileInputRef={fileInputRef} />
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <Modal title="Add Document" onClose={() => setShowForm(false)}>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField label="Type">
                <select value={form.type} onChange={set('type')} className={inputCls}>
                  {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </FormField>
              <FormField label="Project">
                <select value={form.project_id} onChange={set('project_id')} className={inputCls}>
                  {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </FormField>
              <FormField label="Number"><input value={form.number} onChange={set('number')} className={inputCls} placeholder="RFI-001" /></FormField>
              <FormField label="Revision"><input value={form.revision} onChange={set('revision')} className={inputCls} placeholder="A" /></FormField>
            </div>
            <FormField label="Title *"><input required value={form.title} onChange={set('title')} className={inputCls} placeholder="Foundation Section Details" /></FormField>
            <FormField label="Description"><textarea value={form.description} onChange={set('description')} rows={2} className={inputCls} /></FormField>
            <p className="text-xs text-gray-400">You can attach the file after saving the document record.</p>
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

function FileCell({ doc, uploading, onDownload, onUpload, fileInputRef }) {
  const isUploading = uploading === doc.id;
  return (
    <div className="flex items-center gap-2">
      {doc.original_filename ? (
        <button
          onClick={() => onDownload(doc)}
          className="text-xs text-blue-600 hover:underline flex items-center gap-1"
          title={doc.original_filename}
        >
          ⬇ Download
        </button>
      ) : (
        <span className="text-xs text-gray-300">No file</span>
      )}
      <label className={`text-xs cursor-pointer px-2 py-1 rounded border border-gray-200 hover:bg-gray-50 ${isUploading ? 'opacity-50 pointer-events-none' : ''}`}>
        {isUploading ? 'Uploading…' : doc.original_filename ? '↑ Replace' : '↑ Upload'}
        <input
          type="file"
          className="hidden"
          ref={(el) => { fileInputRef.current[doc.id] = el; }}
          onChange={(e) => onUpload(doc.id, e.target.files[0])}
          accept=".pdf,.png,.jpg,.jpeg,.gif,.webp,.tiff,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.mp4,.mov,.webm"
        />
      </label>
    </div>
  );
}

const inputCls = 'w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';

function Tab({ children, active, onClick }) {
  return (
    <button onClick={onClick} className={`whitespace-nowrap px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex-shrink-0 ${active ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
      {children}
    </button>
  );
}

function TypeBadge({ type }) {
  const map = { drawing: 'bg-sky-100 text-sky-700', spec: 'bg-violet-100 text-violet-700', rfi: 'bg-orange-100 text-orange-700', submittal: 'bg-teal-100 text-teal-700' };
  return <span className={`text-xs font-medium px-2 py-0.5 rounded uppercase ${map[type] || ''}`}>{type}</span>;
}

function StatusChip({ status }) {
  const map = { active: 'bg-green-100 text-green-700', open: 'bg-orange-100 text-orange-700', pending: 'bg-yellow-100 text-yellow-700', closed: 'bg-gray-100 text-gray-500', void: 'bg-red-100 text-red-600', superseded: 'bg-gray-100 text-gray-400' };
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
