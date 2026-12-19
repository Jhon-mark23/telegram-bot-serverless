// tgcloud/lib/utils.js — sandbox-safe helpers.

export function buildUrl(base, path) {
  if (!path) return base;
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  const sep = path.startsWith('/') ? '' : '/';
  return `${base}${sep}${path}`;
}

export function encodeForm(params) {
  return Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');
}

export async function readJson(res, label = 'API') {
  const text = await res.text();
  const trimmed = text.trimStart();
  if (trimmed.startsWith('<')) {
    throw new Error(`${label} returned HTML (status ${res.status})`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label} invalid JSON (status ${res.status}): ${text.slice(0, 120)}`);
  }
}
