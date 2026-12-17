import { describe, expect, test } from 'vitest';
import { getSocketServerUrl } from './socket';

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
