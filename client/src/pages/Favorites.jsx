import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { fileIcon, formatDate, formatSize } from '../utils';

export default function Favorites() {
  const toast = useToast();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.listFavorites();
      setDocuments(data.documents || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  const removeFavorite = async (id) => {
    try {
      await api.setFavorite(id, false);
      setDocuments((current) => current.filter((doc) => doc.id !== id));
      toast.success('Removed from favorites');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <section>
      <p className="text-2xl mb-1" aria-hidden="true">⭐</p>
      <h1 className="text-xl font-semibold text-slate-900">Favorites</h1>
      <p className="text-sm text-slate-500 mb-6">Quick access to documents you have starred.</p>
      {loading ? <div className="animate-pulse h-32 bg-white rounded-xl border border-slate-200" /> :
        documents.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {documents.map((doc) => (
              <article key={doc.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link to={`/documents/${doc.id}`} className="font-medium text-brand-700 hover:underline break-words">
                    <span aria-hidden="true">{fileIcon(doc.name)} </span>{doc.name}
                  </Link>
                  <p className="text-xs text-slate-500 mt-2">{formatSize(doc.latestVersion?.size)} · {formatDate(doc.createdAt)}</p>
                  {(doc.tags || []).length > 0 && <p className="text-xs text-slate-500 mt-2">{doc.tags.join(' · ')}</p>}
                </div>
                <button onClick={() => removeFavorite(doc.id)} className="text-amber-500 hover:text-amber-700" aria-label={`Remove ${doc.name} from favorites`}>★</button>
              </article>
            ))}
          </div>
        ) : <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center text-slate-500">No favorites yet. Star a document to keep it close.</div>}
    </section>
  );
}
