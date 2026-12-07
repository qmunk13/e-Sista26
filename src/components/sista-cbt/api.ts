import { getAdminBearerToken } from '../../lib/adminSession.ts';

let memoryToken: string | null = null;
let unauthorizedHandler: ((message: string) => void) | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken || getAdminBearerToken();
}

export function setUnauthorizedHandler(handler: ((message: string) => void) | null) {
  unauthorizedHandler = handler;
}

export class ApiError extends Error {
  status: number;
  data?: unknown;
  constructor(message: string, status = 400, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T = unknown>(
  url: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
    body?: unknown;
    skipUnauthorizedHandler?: boolean;
  } = {}
): Promise<T> {
  const method = options.method || 'GET';
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  const activeToken = memoryToken || getAdminBearerToken();
  if (activeToken) {
    headers['Authorization'] = `Bearer ${activeToken}`;
  }
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let res: Response;
  const doFetch = () =>
    fetch(url, {
      method,
      headers,
      credentials: 'include',
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

  try {
    res = await doFetch();
  } catch {
    if (method === 'GET') {
      await new Promise((r) => setTimeout(r, 600));
      try {
        res = await doFetch();
      } catch {
        throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.', 0);
      }
    } else {
      throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi lalu coba lagi.', 0);
    }
  }

  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    throw new ApiError('Respon server tidak valid.', res.status);
  }

  if (!res.ok || json.success === false) {
    const errMsg = String(json.message || `Terjadi kesalahan (${res.status})`);
    if (
      res.status === 401 &&
      !options.skipUnauthorizedHandler &&
      !url.startsWith('/api/auth/login') &&
      !url.startsWith('/api/auth/me')
    ) {
      memoryToken = null;
      unauthorizedHandler?.(errMsg);
    }
    throw new ApiError(errMsg, res.status, json);
  }

  return json as T;
}

export async function downloadAuthorizedFile(url: string, filename: string) {
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (memoryToken) {
    headers['Authorization'] = `Bearer ${memoryToken}`;
  }
  const res = await fetch(url, { headers, credentials: 'include' });
  if (res.status === 401) {
    memoryToken = null;
    unauthorizedHandler?.('Silakan login terlebih dahulu.');
  }
  if (!res.ok) {
    throw new Error('Gagal mengunduh file dari server.');
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDateId(iso: string | undefined, includeTime = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(includeTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(d);
}
