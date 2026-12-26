import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AvatarCropper from './AvatarCropper';
import { clampCrop } from './avatarCropUtils';

function Harness() {
  const [crop, setCrop] = useState({ x: 0, y: 0, zoom: 1 });
  return (
    <div>
      <AvatarCropper
        src="data:image/png;base64,AAAA"
        alt="Foto uji"
        value={crop}
        onChange={setCrop}
      />
      <output data-testid="crop-state">{`${crop.x},${crop.y},${crop.zoom}`}</output>
    </div>
  );
}

describe('AvatarCropper', () => {
  it('membatasi geseran agar foto tetap menutupi area lingkaran', () => {
    // Gambar 400x200 pada view 200x200 → baseScale = 1 → dispW=400, dispH=200 → maxX=100, maxY=0
    expect(clampCrop({ x: 250, y: 50, zoom: 1 }, { width: 400, height: 200 })).toEqual({
      x: 100,
      y: 0,
      zoom: 1,
    });
    expect(clampCrop({ x: -250, y: -50, zoom: 2 }, { width: 400, height: 200 })).toEqual({
      x: -250,
      y: -50,
      zoom: 2,
    });
  });

  it('mendukung tombol geser, slider zoom, dan reset posisi', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const img = screen.getByRole('img', { name: 'Foto uji' });
    Object.defineProperty(img, 'naturalWidth', { value: 400, configurable: true });
    Object.defineProperty(img, 'naturalHeight', { value: 400, configurable: true });
    fireEvent.load(img);

    const slider = screen.getByLabelText(/perbesaran/i);
    fireEvent.change(slider, { target: { value: '2' } });
    expect(screen.getByTestId('crop-state')).toHaveTextContent('0,0,2');

    await user.click(screen.getByRole('button', { name: 'Kanan' }));
    expect(screen.getByTestId('crop-state')).toHaveTextContent('10,0,2');

    await user.click(screen.getByRole('button', { name: 'Atas' }));
    expect(screen.getByTestId('crop-state')).toHaveTextContent('10,-10,2');

    await user.click(screen.getByRole('button', { name: 'Reset posisi' }));
    expect(screen.getByTestId('crop-state')).toHaveTextContent('0,0,1');
  });
});
