import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { formatSize, formatDate, fileIcon, roleBadgeClass } from '../utils';

export default function SharedWithMe() {
  const toast = useToast();
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listDocuments()
      .then((data) => setDocs(data.shared || []))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <h1 className="text-xl font-semibold text-slate-900 mb-1">Shared with Me</h1>
      <p className="text-sm text-slate-500 mb-6">Files others have granted you access to</p>

      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="text-center py-16 text-slate-500">
          <div className="text-4xl mb-3">🔗</div>
          <p className="text-lg font-medium mb-1">Nothing shared yet</p>
          <p className="text-sm">When someone shares a file with you, it will appear here.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Owner</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Size</th>
                <th className="px-4 py-3 font-medium">Your role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50 transition">
                  <td className="px-4 py-3">
                    <Link to={`/documents/${doc.id}`} className="flex items-center gap-2 text-brand-600 hover:underline font-medium">
                      <span>{fileIcon(doc.name)}</span>
                      <span className="truncate max-w-[200px]">{doc.name}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-500 hidden sm:table-cell">{doc.owner?.email}</td>
                  <td className="px-4 py-3 text-slate-500 hidden md:table-cell">{formatSize(doc.latestVersion?.size)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${roleBadgeClass(doc.role)}`}>
                      {doc.role}
                    </span>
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
