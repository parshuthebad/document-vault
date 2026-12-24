import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { api } from '../api';
import { formatSize, formatDate, fileIcon } from '../utils';

export default function ShareLinkPage() {
  const { token } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getShare(token)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        <div className="animate-pulse">Loading shared document…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 bg-slate-50">
        <div className="text-center max-w-md bg-white rounded-xl border border-slate-200 p-8 shadow-sm">
          <div className="text-4xl mb-3">🔒</div>
          <h1 className="text-xl font-semibold text-slate-800 mb-2">Access denied</h1>
          <p className="text-slate-500 mb-4 text-sm">{error}</p>
          <Link to="/login" className="text-brand-600 hover:underline text-sm">
            Sign in to Document Vault
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-slate-50">
      <div className="w-full max-w-md bg-white rounded-xl shadow-sm border border-slate-200 p-6">
        <p className="text-xs uppercase tracking-wide text-slate-400 mb-2">Shared document</p>
        <div className="flex items-start gap-3 mb-4">
          <span className="text-3xl">{fileIcon(data.document.name)}</span>
          <div>
            <h1 className="text-xl font-semibold text-slate-900 leading-tight">{data.document.name}</h1>
            <p className="text-sm text-slate-500 mt-1">
              Shared by {data.document.ownerEmail} · {formatSize(data.document.size)}
            </p>
          </div>
        </div>
        {data.downloadUrl ? (
          <a
            href={data.downloadUrl}
            className="block w-full text-center bg-brand-600 hover:bg-brand-700 text-white font-medium py-2.5 rounded-lg transition shadow-sm"
          >
            Download file
          </a>
        ) : (
          <p className="text-slate-500 text-sm text-center">No file available</p>
        )}
        <p className="text-xs text-slate-400 mt-4 text-center">
          Link expires {formatDate(data.expiresAt, true)}
        </p>
      </div>
    </div>
  );
}
