const BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...options.headers,
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || 'Request failed');
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  // Auth
  register: (email, password) =>
    request('/auth/register', { method: 'POST', body: JSON.stringify({ email, password }) }),
  login: (email, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  me: () => request('/auth/me'),
  changePassword: (currentPassword, password) =>
    request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, password }),
    }),
  forgot: (email) =>
    request('/auth/forgot', { method: 'POST', body: JSON.stringify({ email }) }),
  reset: (token, password) =>
    request('/auth/reset', { method: 'POST', body: JSON.stringify({ token, password }) }),

  // Documents
  listDocuments: (q) => request(`/documents${q ? `?q=${encodeURIComponent(q)}` : ''}`),
  listTrash: () => request('/documents/trash'),
  listFavorites: () => request('/documents/favorites'),
  upload: (file, name) => {
    const fd = new FormData();
    fd.append('file', file);
    if (name) fd.append('name', name);
    return request('/documents', { method: 'POST', body: fd });
  },
  getDocument: (id) => request(`/documents/${id}`),
  download: (id) => request(`/documents/${id}/download`),
  rename: (id, name) =>
    request(`/documents/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  setFavorite: (id, favorite) =>
    request(`/documents/${id}/favorite`, {
      method: 'PUT',
      body: JSON.stringify({ favorite }),
    }),
  updateTags: (id, tags) =>
    request(`/documents/${id}/tags`, {
      method: 'PUT',
      body: JSON.stringify({ tags }),
    }),
  newVersion: (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request(`/documents/${id}/versions`, { method: 'POST', body: fd });
  },
  restoreVersion: (id, vid) =>
    request(`/documents/${id}/versions/${vid}/restore`, { method: 'POST' }),
  setPermission: (id, email, role) =>
    request(`/documents/${id}/permissions`, {
      method: 'PUT',
      body: JSON.stringify({ email, role }),
    }),
  removePermission: (id, userId) =>
    request(`/documents/${id}/permissions`, {
      method: 'DELETE',
      body: JSON.stringify({ userId }),
    }),
  createLink: (id, expiresInHours = 24) =>
    request(`/documents/${id}/links`, {
      method: 'POST',
      body: JSON.stringify({ expiresInHours }),
    }),
  revokeLink: (id, linkId) =>
    request(`/documents/${id}/links/${linkId}`, { method: 'DELETE' }),
  audit: (id) => request(`/documents/${id}/audit`),
  trash: (id) => request(`/documents/${id}`, { method: 'DELETE' }),
  restoreFromTrash: (id) => request(`/documents/${id}/restore`, { method: 'POST' }),
  permanentDelete: (id) => request(`/documents/${id}/permanent`, { method: 'DELETE' }),

  // Public share
  getShare: (token) => request(`/share/${token}`),
  activity: () => request('/activity'),
};
