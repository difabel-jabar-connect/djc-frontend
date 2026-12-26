import { enhanceSienna, installSiennaA11y, isMenuOpen, resetSiennaA11y } from './siennaA11y';

/** Potongan DOM widget Sienna 2.2.333 (diambil dari browser), menu dalam bahasa Indonesia. */
function mountWidget({ open = true } = {}) {
  document.documentElement.lang = 'id';
  document.body.innerHTML = `
    <a href="https://accessibility-widget.pages.dev" class="asw-menu-btn" title="Buka menu aksesibilitas"
       role="button" aria-expanded="false" aria-label="Open Accessibility Menu"></a>
    <div><div class="asw-menu" style="display:${open ? 'block' : 'none'}">
      <div class="asw-menu-header">
        <a class="asw-menu-title">Menu Aksesibilitas</a>
        <div type="button" class="asw-menu-reset" title="Atur Ulang Pengaturan"></div>
        <div role="button" class="asw-menu-close" aria-label="Close" title="Tutup" tabindex="0"></div>
      </div>
      <select id="asw-language" title="Select Language" aria-label="Select Language">
        <option value="en">English</option><option value="id" selected>Bahasa Indonesia</option>
      </select>
      <div class="asw-card">
        <div class="asw-card-title">Profil Aksesibilitas</div>
        <a class="asw-info-icon" title="Learn more" aria-label="Learn more about Accessibility Profiles"></a>
        <button class="asw-profile-btn" data-key="visually-impaired" aria-label="Profil untuk Tunawicara">
          <div class="asw-profile-title">Profil untuk Tunawicara</div>
          <div class="asw-profile-desc">Meningkatkan kontras dan keterbacaan untuk penglihatan rendah.</div>
        </button>
      </div>
      <div class="asw-plus" role="button" title="Perbesar Ukuran Font" tabindex="0"></div>
      <button class="asw-btn" title="Ketebalan Font" aria-label="Font Weight" aria-pressed="false"></button>
      <a class="asw-btn" title="Pembaca PDF" aria-label="PDF Reader" aria-pressed="false" href="https://example.test"></a>
    </div></div>`;
  // jsdom tidak menghitung tata letak: menu "terlihat" bila display bukan none.
  const menu = document.querySelector('.asw-menu');
  menu.getClientRects = () => (menu.style.display === 'none' ? [] : [{}]);
  return menu;
}

afterEach(() => {
  resetSiennaA11y();
  document.body.innerHTML = '';
});

describe('siennaA11y', () => {
  it('memakai label terjemahan, menautkan menu sebagai dialog, dan aria-expanded mengikuti menu', () => {
    mountWidget();
    enhanceSienna();
    const button = document.querySelector('.asw-menu-btn');
    expect(button).toHaveAttribute('aria-label', 'Buka menu aksesibilitas');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAttribute('aria-controls', 'asw-menu-panel');
    const menu = document.getElementById('asw-menu-panel');
    expect(menu).toHaveAttribute('role', 'dialog');
    expect(menu).toHaveAccessibleName('Menu Aksesibilitas');
    expect(document.querySelector('.asw-menu-close')).toHaveAccessibleName('Tutup');
    expect(document.querySelector('.asw-plus')).toHaveAccessibleName('Perbesar Ukuran Font');
    expect(document.querySelector('button.asw-btn')).toHaveAccessibleName('Ketebalan Font');
    expect(document.querySelector('#asw-language')).toHaveAccessibleName('Pilih bahasa');
    expect(document.querySelector('.asw-info-icon')).toHaveAccessibleName(
      'Pelajari lebih lanjut tentang Profil Aksesibilitas (membuka tab baru)',
    );
  });

  it('tombol Atur Ulang bisa difokus; kartu profil dinamai dari isinya; tautan tanpa aria-pressed', () => {
    mountWidget();
    enhanceSienna();
    const reset = document.querySelector('.asw-menu-reset');
    expect(reset).toHaveAttribute('role', 'button');
    expect(reset).toHaveAttribute('tabindex', '0');
    expect(reset).toHaveAccessibleName('Atur Ulang Pengaturan');
    const profile = document.querySelector('.asw-profile-btn');
    expect(profile).not.toHaveAttribute('aria-label');
    expect(profile).toHaveAccessibleName(/^Profil untuk Gangguan Penglihatan/);
    expect(profile).not.toHaveTextContent(/tunawicara/i);
    const pdf = document.querySelector('a.asw-btn');
    expect(pdf).not.toHaveAttribute('aria-pressed');
    expect(pdf).toHaveAccessibleName('Pembaca PDF (membuka tab baru)');
  });

  it('idempoten: dijalankan ulang tidak mengubah apa pun', () => {
    mountWidget();
    enhanceSienna();
    const before = document.body.innerHTML;
    enhanceSienna();
    expect(document.body.innerHTML).toBe(before);
  });

  it('Escape menutup menu dan fokus kembali ke tombol widget', () => {
    const menu = mountWidget();
    document.querySelector('.asw-menu-close').addEventListener('click', () => {
      menu.style.display = 'none';
    });
    installSiennaA11y();
    document.querySelector('.asw-plus').focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(isMenuOpen()).toBe(false);
    expect(document.querySelector('.asw-menu-btn')).toHaveFocus();
  });

  it.each(['.asw-menu-reset', '.asw-plus', '.asw-menu-close'])(
    'Enter dan Spasi pada %s menjalankan klik tepat sekali',
    (selector) => {
      mountWidget();
      const control = document.querySelector(selector);
      const onClick = vi.fn();
      control.addEventListener('click', onClick);
      installSiennaA11y();
      control.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      control.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
      expect(onClick).toHaveBeenCalledTimes(2);
    },
  );

  it('tombol <button> asli tidak dipicu ganda oleh Enter', () => {
    mountWidget();
    const native = document.querySelector('button.asw-btn');
    const onClick = vi.fn();
    native.addEventListener('click', onClick);
    installSiennaA11y();
    native.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onClick).not.toHaveBeenCalled();
  });

  it('menandai menu yang tampil sebagai "block" agar toggle Sienna menutupnya di klik pertama', () => {
    const menu = mountWidget();
    menu.style.display = '';
    menu.getClientRects = () => [{}];
    enhanceSienna();
    expect(menu.parentElement.style.display).toBe('block');
  });
});
