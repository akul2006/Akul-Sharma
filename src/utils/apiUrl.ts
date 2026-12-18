export function resolveApiBaseUrl(rawBase?: string): string {
  const candidate =
    rawBase !== undefined
      ? rawBase
      : typeof import.meta !== 'undefined' && import.meta.env
        ? import.meta.env.VITE_API_BASE_URL
        : '';

  return typeof candidate === 'string' ? candidate.trim().replace(/\/+$/, '') : '';
}

export function apiUrl(path: string, baseOverride?: string): string {
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = resolveApiBaseUrl(baseOverride);
  return base ? `${base}${normalizedPath}` : normalizedPath;
}
