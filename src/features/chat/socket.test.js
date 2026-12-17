import { describe, expect, test } from 'vitest';
import { getSocketOptions, getSocketServerUrl } from './socket';

describe('getSocketOptions', () => {
  test('URL API relatif (rewrite Vercel) mengirim path tanpa garis miring akhir', () => {
    expect(getSocketOptions('/api/v1')).toMatchObject({
      path: '/socket.io',
      withCredentials: true,
      addTrailingSlash: false,
    });
  });

  test('URL API absolut (development) memakai path bawaan Socket.io', () => {
    expect(getSocketOptions('http://localhost:5000/api/v1')).not.toHaveProperty('addTrailingSlash');
  });
});

describe('getSocketServerUrl', () => {
  test('URL API absolut dipotong menjadi origin backend', () => {
    expect(getSocketServerUrl('http://localhost:5000/api/v1', 'http://localhost:5173')).toBe(
      'http://localhost:5000',
    );
  });

  test('URL API relatif (rewrite Vercel) memakai origin halaman', () => {
    expect(getSocketServerUrl('/api/v1', 'https://djc-demo.vercel.app')).toBe(
      'https://djc-demo.vercel.app',
    );
  });

  test('origin halaman bawaan dipakai bila argumen kedua tidak diberikan', () => {
    expect(getSocketServerUrl('/api/v1')).toBe(window.location.origin);
  });
});
