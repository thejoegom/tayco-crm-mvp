let csrfToken = sessionStorage.getItem('tayco_csrf') || '';

export function setCsrf(token) {
  csrfToken = token || '';
  if (token) sessionStorage.setItem('tayco_csrf', token); else sessionStorage.removeItem('tayco_csrf');
}

export class ApiError extends Error {
  constructor(message, status, data) { super(message); this.status = status; this.data = data; }
}

async function request(method, path, body, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (csrfToken && !['GET', 'HEAD'].includes(method)) headers['x-csrf-token'] = csrfToken;
  let res;
  try { res = await fetch('/api' + path, { method, headers, body: body !== undefined ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined, credentials: 'same-origin' }); }
  catch { throw new ApiError('No hay conexión con el servidor. Revisa tu red e intenta de nuevo.', 0, null); }
  if (opts.raw) {
    if (!res.ok) { let d = null; try { d = await res.json(); } catch {} throw new ApiError(d?.error || 'Error en la solicitud', res.status, d); }
    return res;
  }
  let data = null; const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) { try { data = await res.json(); } catch {} }
  if (!res.ok) {
    if (res.status === 401 && !opts.allow401) window.dispatchEvent(new CustomEvent('tayco:unauthorized'));
    throw new ApiError(data?.error || `Error ${res.status}`, res.status, data);
  }
  return data;
}

export const api = {
  get: (path, opts) => request('GET', path, undefined, opts),
  post: (path, body, opts) => request('POST', path, body ?? {}, opts),
  put: (path, body, opts) => request('PUT', path, body ?? {}, opts),
  patch: (path, body, opts) => request('PATCH', path, body ?? {}, opts),
  del: (path, body, opts) => request('DELETE', path, body ?? {}, opts),
  async download(path, filename) {
    const res = await request('GET', path, undefined, { raw: true });
    const blob = await res.blob();
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = filename || 'export.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  },
};
