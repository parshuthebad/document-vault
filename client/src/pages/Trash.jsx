import { useState, useEffect } from 'react';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { formatDate, fileIcon } from '../utils';

export default function Trash() {
  const toast = useToast();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = () => {
    setLoading(true);
    api
      .listTrash()
      .then((data) => setDocs(data.documents || data || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleRestore = async (id, name) => {
    setBusyId(id);
    try {
      await api.restoreFromTrash(id);
      toast.success(`Restored “${name}”`);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const handlePermanentDelete = async (id, name) => {
    if (!window.confirm(`Permanently delete “${name}”? This cannot be undone.`)) return;
    setBusyId(id);
    try {
      await api.permanentDelete(id);
      toast.success(`Permanently deleted “${name}”`);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Trash</h1>
      <p className="text-sm text-slate-500 mb-6">
        Restore documents or permanently delete them
      </p>

      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="text-center py-16 text-slate-500">
          <div className="text-4xl mb-3">🗑️</div>
          <p className="text-lg font-medium">Trash is empty</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Deleted</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((doc) => (
                <tr key={doc.id}>
                  <td className="px-4 py-3 font-medium text-slate-700 flex items-center gap-2">
                    <span>{fileIcon(doc.name)}</span>
                    {doc.name}
                  </td>
                  <td className="px-4 py-3 text-slate-500 hidden sm:table-cell">
                    {formatDate(doc.deletedAt)}
                  </td>
                  <td className="px-4 py-3 space-x-3">
                    <button
                      onClick={() => handleRestore(doc.id, doc.name)}
                      disabled={busyId === doc.id}
                      className="text-brand-600 hover:underline text-sm disabled:opacity-50"
                    >
                      Restore
                    </button>
                    <button
                      onClick={() => handlePermanentDelete(doc.id, doc.name)}
                      disabled={busyId === doc.id}
                      className="text-red-600 hover:underline text-sm disabled:opacity-50"
                    >
                      Delete forever
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
