import { describe, expect, it } from 'vitest';
import { digitsOnly, formatThousands } from './format';

describe('nominal dengan titik ribuan', () => {
  it('memformat angka dengan titik', () => {
    expect(formatThousands('150000')).toBe('150.000');
    expect(formatThousands('1500000')).toBe('1.500.000');
    expect(formatThousands('999')).toBe('999');
    expect(formatThousands('')).toBe('');
  });

  it('mengabaikan huruf, titik, dan nol di depan', () => {
    expect(digitsOnly('Rp150.000')).toBe('150000');
    expect(digitsOnly('007')).toBe('7');
    expect(digitsOnly('0')).toBe('0');
    expect(formatThousands('1.5oo.000')).toBe('15.000');
  });
});
