import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { formatSize, formatDate, fileIcon, roleBadgeClass } from '../utils';

export default function MyDocuments() {
  const toast = useToast();
  const [docs, setDocs] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState([]);
  const fileRef = useRef();

  const load = useCallback(async (q = '') => {
    setLoading(true);
    try {
      const [data, favorites] = await Promise.all([api.listDocuments(q), api.listFavorites()]);
      setDocs(data.owned || []);
      setFavoriteIds((favorites.documents || []).map((doc) => doc.id));
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, []);

  const doUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      await api.upload(file);
      toast.success(`Uploaded “${file.name}”`);
      await load(query);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleUpload = (e) => doUpload(e.target.files?.[0]);

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    doUpload(file);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    load(query);
  };

  const toggleFavorite = async (id) => {
    const favorite = !favoriteIds.includes(id);
    try {
      await api.setFavorite(id, favorite);
      setFavoriteIds((current) => favorite
        ? [...current, id]
        : current.filter((favoriteId) => favoriteId !== id));
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">My Documents</h1>
          <p className="text-sm text-slate-500 mt-0.5">{docs.length} file{docs.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <form onSubmit={handleSearch} className="flex gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search files…"
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm w-40 sm:w-52 focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button type="submit" className="text-sm px-3 py-2 bg-slate-100 rounded-lg hover:bg-slate-200">
              Search
            </button>
          </form>
          <label className="cursor-pointer bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition shadow-sm">
            {uploading ? 'Uploading…' : '+ Upload'}
            <input ref={fileRef} type="file" className="hidden" onChange={handleUpload} disabled={uploading} />
          </label>
        </div>
      </div>

      {/* Drop zone */}
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className={`mb-6 border-2 border-dashed rounded-xl p-6 text-center transition ${
          dragOver ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white'
        }`}
      >
        <p className="text-slate-500 text-sm">
          {uploading ? 'Uploading…' : 'Drag & drop a file here, or use the Upload button'}
        </p>
        <p className="text-xs text-slate-400 mt-1">Max 10 MB · PDF, Office, images, text, zip</p>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <div className="text-center py-12 text-slate-500">
          <div className="text-4xl mb-3">📂</div>
          <p className="text-lg font-medium mb-1">No documents yet</p>
          <p className="text-sm">Upload a file to start your private vault.</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium hidden sm:table-cell">Size</th>
                <th className="px-4 py-3 font-medium hidden md:table-cell">Uploaded</th>
                <th className="px-4 py-3 font-medium">Role</th>
                <th className="px-4 py-3 font-medium text-right">★</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((doc) => (
                <tr key={doc.id} className="hover:bg-slate-50 transition">
                  <td className="px-4 py-3">
                    <Link to={`/documents/${doc.id}`} className="flex items-center gap-2 text-brand-600 hover:underline font-medium">
                      <span className="text-base">{fileIcon(doc.name)}</span>
                      <span className="truncate max-w-[220px] sm:max-w-xs">{doc.name}</span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-500 hidden sm:table-cell">
                    {formatSize(doc.latestVersion?.size)}
                  </td>
                  <td className="px-4 py-3 text-slate-500 hidden md:table-cell">
                    {formatDate(doc.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${roleBadgeClass(doc.role)}`}>
                      {doc.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => toggleFavorite(doc.id)} className="text-xl text-amber-500 hover:text-amber-700" aria-label={`${favoriteIds.includes(doc.id) ? 'Remove' : 'Add'} ${doc.name} ${favoriteIds.includes(doc.id) ? 'from' : 'to'} favorites`}>
                      {favoriteIds.includes(doc.id) ? '★' : '☆'}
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
