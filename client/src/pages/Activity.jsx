import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { formatDate } from '../utils';

export default function Activity() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.activity()
      .then((data) => setLogs(data.logs || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  return (
    <section>
      <p className="text-2xl mb-1" aria-hidden="true">🕒</p>
      <h1 className="text-xl font-semibold text-slate-900">Activity</h1>
      <p className="text-sm text-slate-500 mb-6">Recent changes to your documents and documents shared with you.</p>
      {loading ? <div className="animate-pulse h-40 bg-white rounded-xl border border-slate-200" /> : logs.length ? (
        <ol className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {logs.map((log) => (
            <li key={log.id} className="p-4 flex items-start gap-3">
              <span className="mt-0.5" aria-hidden="true">📄</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-slate-700">
                  <span className="font-medium">{log.user?.email}</span> {log.action.replaceAll('_', ' ')}
                  {log.document && <> · <Link to={`/documents/${log.document.id}`} className="text-brand-600 hover:underline">{log.document.name}</Link></>}
                </p>
                <p className="text-xs text-slate-400 mt-1">{formatDate(log.createdAt, true)}</p>
              </div>
            </li>
          ))}
        </ol>
      ) : <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center text-slate-500">Your document activity will appear here.</div>}
    </section>
  );
}
