import { io } from 'socket.io-client';
import { getApiBaseUrl } from '@/config/env';

let socket = null;

/**
 * Mendapatkan origin server backend untuk koneksi Socket.io.
 * 'http://localhost:5000/api/v1' → 'http://localhost:5000'. URL relatif seperti '/api/v1'
 * (production lewat rewrite Vercel) → origin halaman, supaya cookie sesi ikut terkirim.
 *
 * @param {string} apiUrl
 * @param {string} [pageOrigin]
 * @returns {string}
 */
export function getSocketServerUrl(apiUrl, pageOrigin = window.location.origin) {
  try {
    return new URL(apiUrl, pageOrigin).origin;
  } catch {
    return pageOrigin;
  }
}

/**
 * Opsi klien Socket.io. Transport bawaan (polling lalu upgrade ke WebSocket): rewrite Vercel
 * belum tentu meneruskan WebSocket, dan dengan urutan ini koneksi tetap jalan lewat polling.
 * Lewat rewrite (URL API relatif) path dikirim tanpa garis miring akhir, karena rewrite Vercel
 * tidak mencocokkan `/socket.io/` tetapi mencocokkan `/socket.io?...`.
 *
 * @param {string} apiUrl
 * @returns {import('socket.io-client').ManagerOptions}
 */
export function getSocketOptions(apiUrl) {
  const viaRewrite = !/^https?:\/\//i.test(apiUrl);
  return {
    path: '/socket.io',
    withCredentials: true,
    autoConnect: false,
    ...(viaRewrite ? { addTrailingSlash: false } : {}),
  };
}

/**
 * Menginisialisasi koneksi singleton Socket.io client dengan cookie kredensial.
 *
 * @returns {import('socket.io-client').Socket}
 */
export function getSocket() {
  if (!socket) {
    const apiUrl = getApiBaseUrl();
    socket = io(getSocketServerUrl(apiUrl), getSocketOptions(apiUrl));
  }
  return socket;
}

/**
 * Menyambungkan socket jika belum terhubung.
 */
export function connectSocket() {
  const s = getSocket();
  if (!s.connected) {
    s.connect();
  }
  return s;
}

/**
 * Memutuskan koneksi socket saat logout.
 */
export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
