import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { fileIcon } from '../utils';

export default function Tags() {
  const toast = useToast();
  const [documents, setDocuments] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.listDocuments()
      .then((data) => setDocuments([...(data.owned || []), ...(data.shared || [])]))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const allTags = useMemo(() => [...new Set(documents.flatMap((doc) => doc.tags || []))].sort(), [documents]);
  const visible = filter ? documents.filter((doc) => (doc.tags || []).includes(filter)) : documents;

  const saveTags = async (doc) => {
    const tags = (drafts[doc.id] ?? (doc.tags || []).join(','))
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean);
    try {
      const { document } = await api.updateTags(doc.id, tags);
      setDocuments((current) => current.map((item) => item.id === doc.id ? { ...item, tags: document.tags } : item));
      setDrafts((current) => ({ ...current, [doc.id]: document.tags.join(', ') }));
      toast.success('Tags updated');
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <section className="space-y-5">
      <div>
        <p className="text-2xl mb-1" aria-hidden="true">🏷️</p>
        <h1 className="text-xl font-semibold text-slate-900">Tags & categories</h1>
        <p className="text-sm text-slate-500 mt-1">Add up to 12 comma-separated tags to each document and filter your vault.</p>
      </div>
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilter('')} className={`px-3 py-1.5 rounded-full text-sm ${!filter ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>All documents</button>
        {allTags.map((tag) => (
          <button key={tag} onClick={() => setFilter(tag)} className={`px-3 py-1.5 rounded-full text-sm ${filter === tag ? 'bg-brand-600 text-white' : 'bg-white border border-slate-200 text-slate-600'}`}>{tag}</button>
        ))}
      </div>
      {loading ? <div className="animate-pulse h-32 bg-white rounded-xl border border-slate-200" /> : (
        <div className="space-y-3">
          {visible.map((doc) => (
            <article key={doc.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <Link to={`/documents/${doc.id}`} className="sm:w-1/3 truncate text-brand-700 hover:underline font-medium">
                <span aria-hidden="true">{fileIcon(doc.name)} </span>{doc.name}
              </Link>
              {doc.role === 'viewer' ? (
                <div className="flex-1 flex flex-wrap gap-1">{(doc.tags || []).map((tag) => <span key={tag} className="rounded-full bg-slate-100 px-2 py-1 text-xs">{tag}</span>)}{!doc.tags?.length && <span className="text-xs text-slate-400">No tags</span>}</div>
              ) : (
                <>
                  <input
                    value={drafts[doc.id] ?? (doc.tags || []).join(', ')}
                    onChange={(e) => setDrafts((current) => ({ ...current, [doc.id]: e.target.value }))}
                    aria-label={`Tags for ${doc.name}`}
                    placeholder="e.g. work, finance, important"
                    className="flex-1 min-w-0 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                  />
                  <button onClick={() => saveTags(doc)} className="bg-brand-600 text-white rounded-lg px-3 py-2 text-sm hover:bg-brand-700">Save tags</button>
                </>
              )}
            </article>
          ))}
          {!visible.length && <div className="bg-white border border-dashed border-slate-300 rounded-xl p-10 text-center text-slate-500">{filter ? 'No documents use this tag.' : 'Upload a document to start organizing your vault.'}</div>}
        </div>
      )}
    </section>
  );
}
