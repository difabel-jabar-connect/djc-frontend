import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useBookingUpdates } from './useBookingUpdates';

const handlers = new Map();
const fakeSocket = {
  on: vi.fn((event, fn) => handlers.set(event, fn)),
  off: vi.fn((event) => handlers.delete(event)),
};
vi.mock('@/features/chat/socket', () => ({ connectSocket: () => fakeSocket }));

afterEach(() => {
  handlers.clear();
  vi.useRealTimers();
});

describe('useBookingUpdates', () => {
  it('memanggil onUpdate saat event socket booking_updated diterima', () => {
    const onUpdate = vi.fn();
    const { unmount } = renderHook(() => useBookingUpdates(onUpdate));
    const payload = { booking_id: 'b-1', code: 'DJC-1', status: 'paid' };
    handlers.get('booking_updated')(payload);
    expect(onUpdate).toHaveBeenCalledWith(payload);

    unmount();
    expect(fakeSocket.off).toHaveBeenCalledWith('booking_updated', expect.any(Function));
    expect(handlers.has('booking_updated')).toBe(false);
  });

  it('cadangan berkala dan saat tab dibuka kembali', () => {
    vi.useFakeTimers();
    const onUpdate = vi.fn();
    renderHook(() => useBookingUpdates(onUpdate, { pollMs: 1000 }));
    vi.advanceTimersByTime(1000);
    expect(onUpdate).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onUpdate).toHaveBeenCalledTimes(2);
    expect(onUpdate).toHaveBeenLastCalledWith(null);
  });

  it('nonaktif (sesi demo/tamu) tidak tersambung dan tidak memanggil apa pun', () => {
    vi.useFakeTimers();
    const onUpdate = vi.fn();
    fakeSocket.on.mockClear();
    renderHook(() => useBookingUpdates(onUpdate, { enabled: false, pollMs: 1000 }));
    vi.advanceTimersByTime(5000);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onUpdate).not.toHaveBeenCalled();
    expect(fakeSocket.on).not.toHaveBeenCalled();
  });
});
