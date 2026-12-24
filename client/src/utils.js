export function formatSize(bytes) {
  if (bytes == null) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatDate(iso, withTime = false) {
  if (!iso) return '—';
  const opts = withTime
    ? { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }
    : { year: 'numeric', month: 'short', day: 'numeric' };
  return new Date(iso).toLocaleString(undefined, opts);
}

export function fileIcon(name = '') {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  const map = {
    pdf: '📄',
    doc: '📝',
    docx: '📝',
    xls: '📊',
    xlsx: '📊',
    ppt: '📑',
    pptx: '📑',
    txt: '📃',
    md: '📃',
    csv: '📊',
    jpg: '🖼️',
    jpeg: '🖼️',
    png: '🖼️',
    gif: '🖼️',
    webp: '🖼️',
    zip: '📦',
    json: '{ }',
  };
  return map[ext] || '📁';
}

export function roleBadgeClass(role) {
  if (role === 'owner') return 'bg-blue-50 text-blue-700';
  if (role === 'editor') return 'bg-amber-50 text-amber-700';
  return 'bg-slate-100 text-slate-600';
}
