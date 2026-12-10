import { useRef } from 'react';
import { render } from '@testing-library/react';
import { useScrollOverflow } from './useScrollOverflow';

/** jsdom tidak menghitung tata letak: ukuran gulir dipalsukan lewat defineProperty. */
function fakeScroll(el, { scrollWidth, clientWidth, scrollLeft = 0 }) {
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth });
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth });
  el.scrollLeft = scrollLeft;
}

function Strip({ activeKey, size }) {
  const ref = useRef(null);
  useScrollOverflow(ref, activeKey);
  return (
    <ul
      data-testid="strip"
      ref={(el) => {
        if (el && size) fakeScroll(el, size);
        ref.current = el;
      }}
    >
      <li>Satu</li>
      <li aria-current="page">Dua</li>
    </ul>
  );
}

describe('useScrollOverflow', () => {
  it('menandai masih ada menu tersembunyi di kanan saat daftar lebih lebar dari layar', () => {
    const { getByTestId } = render(
      <Strip activeKey="/" size={{ scrollWidth: 500, clientWidth: 300 }} />,
    );
    const strip = getByTestId('strip');
    expect(strip.dataset.overflowStart).toBe('false');
    expect(strip.dataset.overflowEnd).toBe('true');
  });

  it('tidak menandai apa pun saat semua menu muat', () => {
    const { getByTestId } = render(
      <Strip activeKey="/" size={{ scrollWidth: 300, clientWidth: 300 }} />,
    );
    const strip = getByTestId('strip');
    expect(strip.dataset.overflowStart).toBe('false');
    expect(strip.dataset.overflowEnd).toBe('false');
  });

  it('memperbarui tanda saat daftar digeser', () => {
    const { getByTestId } = render(
      <Strip activeKey="/" size={{ scrollWidth: 500, clientWidth: 300 }} />,
    );
    const strip = getByTestId('strip');
    strip.scrollLeft = 200;
    strip.dispatchEvent(new Event('scroll'));
    expect(strip.dataset.overflowStart).toBe('true');
    expect(strip.dataset.overflowEnd).toBe('false');
  });
});
