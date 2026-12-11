import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import StarRatingInput from './StarRatingInput';

describe('StarRatingInput', () => {
  it('tanpa nilai: fokus bintang 1 lalu ArrowRight memilih 2 dan ArrowLeft memilih 1', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StarRatingInput value={0} onChange={onChange} label="Beri nilai" />);

    const star1 = screen.getByRole('radio', { name: /^1 bintang/i });
    star1.focus();

    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(2);

    star1.focus();
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith(1);
  });

  it('saat sudah ada nilai: ArrowRight naik 1 dan ArrowLeft turun 1', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StarRatingInput value={3} onChange={onChange} label="Beri nilai" />);

    const star3 = screen.getByRole('radio', { name: /^3 bintang/i });
    star3.focus();

    await user.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith(4);

    star3.focus();
    await user.keyboard('{ArrowLeft}');
    expect(onChange).toHaveBeenLastCalledWith(2);
  });
});
