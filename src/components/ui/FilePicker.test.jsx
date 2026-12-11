import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import FilePicker from './FilePicker';

function FilePickerHarness({ onChange }) {
  const [file, setFile] = useState(null);
  return (
    <div>
      <label htmlFor="uji-berkas">Unggah foto</label>
      <FilePicker
        id="uji-berkas"
        accept="image/png"
        file={file}
        buttonLabel="Pilih foto"
        onChange={(next) => {
          setFile(next);
          onChange(next);
        }}
      />
    </div>
  );
}

describe('FilePicker', () => {
  it('menampilkan pesan kosong awal lalu memanggil onChange dan menampilkan nama berkas saat diunggah', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<FilePickerHarness onChange={onChange} />);

    expect(screen.getByText('Belum ada berkas dipilih')).toBeVisible();

    const file = new File(['png'], 'foto-profil.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText('Unggah foto'), file);

    expect(onChange).toHaveBeenCalledWith(file);
    expect(screen.getByText('foto-profil.png')).toBeVisible();
    expect(screen.queryByText('Belum ada berkas dipilih')).not.toBeInTheDocument();
  });
});
