import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../components/Toast';
import { formatSize, formatDate, fileIcon, roleBadgeClass } from '../utils';

export default function DocumentDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [doc, setDoc] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [shareEmail, setShareEmail] = useState('');
  const [shareRole, setShareRole] = useState('viewer');
  const [linkResult, setLinkResult] = useState(null);
  const [newName, setNewName] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [isFavorite, setIsFavorite] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef();

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.getDocument(id);
      setDoc(data.document);
      setNewName(data.document.name);
      setTagsText((data.document.tags || []).join(', '));
      setIsFavorite(data.document.isFavorite);
      if (data.document.role === 'owner') {
        const audit = await api.audit(id);
        setLogs(audit.logs || []);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [id]);

  const run = async (fn, successMsg) => {
    setBusy(true);
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDownload = async () => {
    try {
      const { url } = await api.download(id);
      // Relative local URLs need full path via same origin
      window.open(url, '_blank');
      toast.success('Download started');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRename = () =>
    run(async () => {
      await api.rename(id, newName);
      setRenaming(false);
    }, 'Renamed');

  const handleSaveTags = () =>
    run(async () => {
      const tags = tagsText.split(',').map((tag) => tag.trim()).filter(Boolean);
      await api.updateTags(id, tags);
    }, 'Tags updated');

  const handleFavorite = async () => {
    try {
      const data = await api.setFavorite(id, !isFavorite);
      setIsFavorite(data.favorite);
      toast.success(data.favorite ? 'Added to favorites' : 'Removed from favorites');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleNewVersion = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await run(async () => {
      await api.newVersion(id, file);
      if (fileRef.current) fileRef.current.value = '';
    }, 'New version uploaded');
  };

  const handleRestoreVersion = (vid) =>
    run(() => api.restoreVersion(id, vid), 'Version restored');

  const handleShare = async (e) => {
    e.preventDefault();
    await run(async () => {
      await api.setPermission(id, shareEmail, shareRole);
      setShareEmail('');
    }, `Shared with ${shareEmail}`);
  };

  const handleRemoveAccess = (userId, email) =>
    run(() => api.removePermission(id, userId), `Removed ${email}`);

  const handleCreateLink = async () => {
    setBusy(true);
    try {
      const data = await api.createLink(id, 24);
      setLinkResult(data.link);
      toast.success('Share link created');
      await load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeLink = (linkId) =>
    run(async () => {
      await api.revokeLink(id, linkId);
      setLinkResult(null);
    }, 'Link revoked');

  const handleTrash = async () => {
    if (!confirm('Move this document to trash?')) return;
    try {
      await api.trash(id);
      toast.success('Moved to trash');
      navigate('/documents');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const copyLink = () => {
    if (!linkResult) return;
    const url = `${window.location.origin}/share/${linkResult.token}`;
    navigator.clipboard.writeText(url).then(() => toast.success('Link copied'));
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 bg-slate-100 rounded animate-pulse" />
        <div className="h-40 bg-slate-100 rounded-xl animate-pulse" />
      </div>
    );
  }
  if (!doc) {
    return (
      <div className="text-center py-16">
        <p className="text-slate-500 mb-4">Document not found or you don’t have access.</p>
        <Link to="/documents" className="text-brand-600 hover:underline">← Back to documents</Link>
      </div>
    );
  }

  const isOwner = doc.role === 'owner';
  const canEdit = isOwner || doc.role === 'editor';

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div>
          <Link to="/documents" className="text-sm text-slate-500 hover:text-slate-700">← Documents</Link>
          {renaming ? (
            <div className="flex gap-2 mt-2 flex-wrap">
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="border border-slate-300 rounded-lg px-3 py-1.5 text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-brand-500 min-w-[200px]"
                autoFocus
              />
              <button onClick={handleRename} disabled={busy} className="bg-brand-600 text-white px-3 py-1.5 rounded-lg text-sm disabled:opacity-50">Save</button>
              <button onClick={() => { setRenaming(false); setNewName(doc.name); }} className="text-slate-500 px-2 text-sm">Cancel</button>
            </div>
          ) : (
            <h1 className="text-xl font-semibold text-slate-900 mt-1 flex items-center gap-2 flex-wrap">
              <span>{fileIcon(doc.name)}</span>
              <span>{doc.name}</span>
              {canEdit && (
                <button onClick={() => setRenaming(true)} className="text-slate-400 hover:text-slate-600 text-sm font-normal">Rename</button>
              )}
            </h1>
          )}
          <p className="text-sm text-slate-500 mt-1 flex flex-wrap gap-x-3 gap-y-1">
            <span>Owner: {doc.owner?.email}</span>
            <span>
              Role:{' '}
              <span className={`inline-flex px-1.5 py-0.5 rounded text-xs font-medium ${roleBadgeClass(doc.role)}`}>
                {doc.role}
              </span>
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleFavorite} className="bg-amber-50 hover:bg-amber-100 text-amber-700 text-sm font-medium px-4 py-2 rounded-lg" aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}>
            {isFavorite ? '★ Favorited' : '☆ Add to favorites'}
          </button>
          <button onClick={handleDownload} className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium px-4 py-2 rounded-lg shadow-sm">
            Download
          </button>
          {canEdit && (
            <label className={`cursor-pointer bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium px-4 py-2 rounded-lg ${busy ? 'opacity-50 pointer-events-none' : ''}`}>
              New version
              <input ref={fileRef} type="file" className="hidden" onChange={handleNewVersion} disabled={busy} />
            </label>
          )}
          {isOwner && (
            <button onClick={handleTrash} className="text-red-600 hover:bg-red-50 text-sm font-medium px-4 py-2 rounded-lg">
              Move to trash
            </button>
          )}
        </div>
      </div>

      {/* Versions */}
      <section>
        <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">Tags & categories</h2>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          {canEdit ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <input value={tagsText} onChange={(e) => setTagsText(e.target.value)} aria-label="Document tags" placeholder="Comma-separated tags (up to 12)" className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              <button onClick={handleSaveTags} disabled={busy} className="bg-brand-600 text-white px-4 py-2 rounded-lg text-sm disabled:opacity-50">Save tags</button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">{(doc.tags || []).map((tag) => <span key={tag} className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-600">{tag}</span>)}{!doc.tags?.length && <span className="text-sm text-slate-400">No tags added.</span>}</div>
          )}
          {canEdit && <p className="text-xs text-slate-400 mt-2">Separate tags with commas. Maximum 12 tags, 30 characters each.</p>}
        </div>
      </section>

      {/* Versions */}
      <section>
        <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">Versions</h2>
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-4 py-2 font-medium">Uploaded</th>
                <th className="px-4 py-2 font-medium">By</th>
                <th className="px-4 py-2 font-medium">Size</th>
                {canEdit && <th className="px-4 py-2 font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(doc.versions || []).map((v, i) => (
                <tr key={v.id}>
                  <td className="px-4 py-2">{formatDate(v.createdAt, true)}</td>
                  <td className="px-4 py-2 text-slate-500">{v.uploader?.email}</td>
                  <td className="px-4 py-2 text-slate-500">{formatSize(v.size)}</td>
                  {canEdit && (
                    <td className="px-4 py-2">
                      {i === 0 ? (
                        <span className="text-xs text-emerald-600 font-medium">Current</span>
                      ) : (
                        <button onClick={() => handleRestoreVersion(v.id)} disabled={busy} className="text-brand-600 hover:underline text-xs disabled:opacity-50">
                          Restore
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Sharing */}
      {isOwner && (
        <section>
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">People with access</h2>
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4 shadow-sm">
            <form onSubmit={handleShare} className="flex flex-wrap gap-2 items-end">
              <div>
                <label className="block text-xs text-slate-500 mb-1">Email (must be registered)</label>
                <input
                  type="email"
                  required
                  value={shareEmail}
                  onChange={(e) => setShareEmail(e.target.value)}
                  placeholder="colleague@example.com"
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Role</label>
                <select
                  value={shareRole}
                  onChange={(e) => setShareRole(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="viewer">Viewer</option>
                  <option value="editor">Editor</option>
                </select>
              </div>
              <button type="submit" disabled={busy} className="bg-brand-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-brand-700 disabled:opacity-50">
                Add
              </button>
            </form>
            {(doc.permissions || []).length === 0 ? (
              <p className="text-sm text-slate-400">No one else has access yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {doc.permissions.map((p) => (
                  <li key={p.userId} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {p.user?.email}{' '}
                      <span className={`ml-1 inline-flex px-1.5 py-0.5 rounded text-xs font-medium ${roleBadgeClass(p.role)}`}>
                        {p.role}
                      </span>
                    </span>
                    <button onClick={() => handleRemoveAccess(p.userId, p.user?.email)} disabled={busy} className="text-red-600 hover:underline text-xs disabled:opacity-50">
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Share links */}
      {isOwner && (
        <section>
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">Share links</h2>
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3 shadow-sm">
            <button onClick={handleCreateLink} disabled={busy} className="bg-slate-100 hover:bg-slate-200 text-sm font-medium px-4 py-2 rounded-lg disabled:opacity-50">
              Create view-only link (24h)
            </button>
            {linkResult && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-sm">
                <p className="font-medium text-emerald-800 mb-1">Link created — copy it now (shown once)</p>
                <div className="flex gap-2 items-center">
                  <code className="flex-1 break-all text-emerald-700 bg-white px-2 py-1 rounded border text-xs">
                    {window.location.origin}/share/{linkResult.token}
                  </code>
                  <button onClick={copyLink} className="shrink-0 text-xs bg-emerald-600 text-white px-3 py-1.5 rounded-md hover:bg-emerald-700">
                    Copy
                  </button>
                </div>
                <p className="text-emerald-600 text-xs mt-1">Expires: {formatDate(linkResult.expiresAt, true)}</p>
              </div>
            )}
            {(doc.shareLinks || []).filter((l) => !l.revokedAt).length > 0 && (
              <ul className="text-sm divide-y divide-slate-100">
                {doc.shareLinks.filter((l) => !l.revokedAt).map((l) => (
                  <li key={l.id} className="flex items-center justify-between py-2">
                    <span className="text-slate-500">Expires {formatDate(l.expiresAt, true)}</span>
                    <button onClick={() => handleRevokeLink(l.id)} disabled={busy} className="text-red-600 hover:underline text-xs disabled:opacity-50">
                      Revoke
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Audit */}
      {isOwner && (
        <section>
          <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide mb-3">Activity</h2>
          {logs.length === 0 ? (
            <p className="text-sm text-slate-400">No activity yet.</p>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-500 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium">When</th>
                    <th className="px-4 py-2 font-medium">Who</th>
                    <th className="px-4 py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-4 py-2 text-slate-500 whitespace-nowrap">{formatDate(log.createdAt, true)}</td>
                      <td className="px-4 py-2">{log.user?.email}</td>
                      <td className="px-4 py-2 font-mono text-xs text-slate-600">{log.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
