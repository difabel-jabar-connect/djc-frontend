import { getApiBaseUrl } from '@/config/env';

/**
 * Error terstandar dari lapisan API agar UI bisa memetakan ke 6 state antarmuka
 * (Error, Unauthorized/Forbidden, dsb.) secara konsisten.
 */
export class ApiError extends Error {
  constructor(message, { status = 0, code = 'ERR_UNKNOWN', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/** Ambil pesan error spesifik per field dari `ApiError.details` bila tersedia. */
export function apiErrorMessage(error, fallback = 'Permintaan gagal diproses. Silakan coba lagi.') {
  const detail = Array.isArray(error?.details) ? error.details.find((item) => item?.message) : null;
  return detail?.message || error?.message || fallback;
}

/**
 * Wrapper fetch minimal.
 * - `credentials: 'include'` → sesi memakai HttpOnly cookie dari backend.
 *   Token JWT TIDAK disimpan di localStorage (batasan arsitektur klien).
 * - Kontrak backend: sukses `{ "data": ... }`, gagal
 *   `{ "error": { "code", "message", "details" } }`. Fungsi ini mengembalikan
 *   payload utuh; pemanggil membaca `res.data`.
 */
export async function apiRequest(path, { method = 'GET', body, headers, signal } = {}) {
  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;

  let response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error?.name === 'AbortError') throw error;
    throw new ApiError('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.', {
      code: 'ERR_NET_FAIL',
    });
  }

  const isJson = response.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await response.json().catch(() => null) : null;

  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError(error?.message || `Permintaan gagal (HTTP ${response.status}).`, {
      status: response.status,
      code: error?.code || `HTTP_${response.status}`,
      details: error?.details ?? null,
    });
  }

  return payload;
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => apiRequest(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};

/**
 * Error validasi backend per kolom: `{ [field]: pesan }` dari `details`, hanya untuk `fields`
 * yang dikenal form. Objek kosong bila error tidak menyebut kolom.
 */
export function apiFieldErrors(error, fields) {
  const result = {};
  for (const item of Array.isArray(error?.details) ? error.details : []) {
    if (item?.message && fields.includes(item.field) && !result[item.field]) {
      result[item.field] = item.message;
    }
  }
  return result;
}
