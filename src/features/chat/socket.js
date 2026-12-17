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
 * Menginisialisasi koneksi singleton Socket.io client dengan cookie kredensial.
 *
 * @returns {import('socket.io-client').Socket}
 */
export function getSocket() {
  if (!socket) {
    const serverUrl = getSocketServerUrl(getApiBaseUrl());
    // Transport bawaan (polling lalu upgrade ke WebSocket): rewrite Vercel belum tentu meneruskan
    // WebSocket, dan dengan urutan ini koneksi tetap jalan lewat polling bila upgrade gagal.
    socket = io(serverUrl, {
      path: '/socket.io',
      withCredentials: true,
      autoConnect: false,
    });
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
