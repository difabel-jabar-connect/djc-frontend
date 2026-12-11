import { disabilityNote } from './accessibility';

describe('disabilityNote', () => {
  it('mencocokkan kata pertama pada jenis disabilitas teks bebas ke catatan yang sesuai', () => {
    expect(disabilityNote('Tunarungu (komunikasi lewat chat/BISINDO)')).toMatch(
      /mitra anda adalah teman tuli/i,
    );
    expect(disabilityNote('Tunanetra, pakai pembaca layar')).toMatch(
      /mitra anda adalah teman netra/i,
    );
  });

  it('mengembalikan catatan umum tanpa kurung tambahan untuk jenis tak dikenal', () => {
    expect(disabilityNote('Disabilitas sensorik lainnya')).toBe(
      'Mitra Anda penyandang disabilitas: Disabilitas sensorik lainnya. Mohon berkomunikasi dengan jelas dan sabar.',
    );
    expect(disabilityNote('Lainnya (butuh teks besar)')).toBe(
      'Mitra Anda penyandang disabilitas: Lainnya (butuh teks besar). Mohon berkomunikasi dengan jelas dan sabar.',
    );
  });

  it('mengembalikan null untuk nilai kosong', () => {
    expect(disabilityNote('')).toBeNull();
    expect(disabilityNote('   ')).toBeNull();
    expect(disabilityNote(null)).toBeNull();
  });
});
