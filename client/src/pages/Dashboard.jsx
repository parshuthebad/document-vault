import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { formatDate, fileIcon } from '../utils';
import { useToast } from '../components/Toast';

export default function Dashboard() {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [documents, favorites, activity] = await Promise.all([api.listDocuments(), api.listFavorites(), api.activity()]);
      setSummary({
        owned: documents.owned || [],
        shared: documents.shared || [],
        favorites: favorites.documents || [],
        activity: activity.logs || [],
      });
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    }
  }, [toast]);

  useEffect(() => { load(); }, [load]);

  if (!summary && error) {
    return (
      <div role="alert" className="bg-white border border-red-200 rounded-xl p-6">
        <h1 className="font-semibold text-red-800">Could not load your workspace</h1>
        <p className="text-sm text-red-700 mt-1">{error}</p>
        <button onClick={load} className="mt-4 rounded-lg bg-brand-600 px-4 py-2 text-sm text-white hover:bg-brand-700">Try again</button>
      </div>
    );
  }

  if (!summary) {
    return <div className="animate-pulse rounded-xl bg-white border border-slate-200 h-48" />;
  }

  const cards = [
    { title: 'My documents', value: summary.owned.length, icon: '📁', to: '/documents' },
    { title: 'Shared with me', value: summary.shared.length, icon: '🤝', to: '/shared' },
    { title: 'Favorites', value: summary.favorites.length, icon: '⭐', to: '/favorites' },
    { title: 'Recent activity', value: summary.activity.length, icon: '🕒', to: '/activity' },
  ];
  const recent = [...summary.owned, ...summary.shared]
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-medium text-brand-700">YOUR WORKSPACE</p>
        <h1 className="text-2xl font-bold text-slate-900 mt-1">Welcome to your vault</h1>
        <p className="text-slate-500 mt-1">Your documents, sharing, and recent work in one place.</p>
      </div>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Link key={card.title} to={card.to} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm hover:border-brand-300 hover:shadow transition">
            <div className="text-2xl" aria-hidden="true">{card.icon}</div>
            <p className="text-sm text-slate-500 mt-3">{card.title}</p>
            <p className="text-2xl font-semibold text-slate-900">{card.value}</p>
          </Link>
        ))}
      </section>
      <section className="grid gap-6 lg:grid-cols-2">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900">Recent documents</h2>
            <Link to="/documents" className="text-sm text-brand-600 hover:underline">View all</Link>
          </div>
          {recent.length ? (
            <ul className="divide-y divide-slate-100">
              {recent.map((doc) => (
                <li key={doc.id} className="py-3 flex items-center justify-between gap-3">
                  <Link to={`/documents/${doc.id}`} className="min-w-0 flex items-center gap-2 text-brand-700 hover:underline">
                    <span aria-hidden="true">{fileIcon(doc.name)}</span><span className="truncate">{doc.name}</span>
                  </Link>
                  <span className="shrink-0 text-xs text-slate-400">{formatDate(doc.createdAt)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">Upload your first document to get started.</p>}
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-slate-900">Latest activity</h2>
            <Link to="/activity" className="text-sm text-brand-600 hover:underline">View activity</Link>
          </div>
          {summary.activity.length ? (
            <ul className="space-y-3">
              {summary.activity.slice(0, 5).map((item) => (
                <li key={item.id} className="text-sm">
                  <span className="font-medium text-slate-700">{item.user?.email}</span>
                  <span className="text-slate-500"> {item.action.replaceAll('_', ' ')} </span>
                  {item.document && <Link to={`/documents/${item.document.id}`} className="text-brand-600 hover:underline">{item.document.name}</Link>}
                  <p className="text-xs text-slate-400 mt-0.5">{formatDate(item.createdAt, true)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">Document activity will show here.</p>}
        </div>
      </section>
    </div>
  );
}
