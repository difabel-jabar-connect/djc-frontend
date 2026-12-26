/**
 * Perbaikan aksesibilitas untuk widget Sienna (skrip pihak ketiga di index.html).
 *
 * Temuan audit (axe + uji keyboard di Chrome) yang tidak bisa diubah di skripnya:
 * - `title` diterjemahkan tetapi `aria-label` tetap bahasa Inggris, padahal pembaca layar
 *   membaca `aria-label` ("Close", "Open Accessibility Menu", "Font Weight", ...).
 * - Tombol "Atur Ulang" berupa <div> tanpa role/tabindex: tidak bisa dipakai lewat keyboard.
 * - Kartu profil punya `aria-label` yang tidak memuat teks yang terlihat (WCAG 2.5.3), dan
 *   tautan "Pembaca PDF" memakai `aria-pressed` yang tidak diizinkan di <a>.
 * - Kontrol <div role="button"> (Tutup, Perbesar/Perkecil Font) hanya merespons klik mouse.
 * - Klik pertama pada Tutup/tombol widget tidak menutup menu: Sienna menganggap menu tertutup
 *   bila `style.display` pembungkusnya kosong, padahal itu keadaan awal saat menu tampil.
 * - Escape tidak menutup menu, `aria-expanded` selalu "false", dan fokus hilang ke <body>
 *   setelah menu ditutup.
 * - Terjemahan keliru: "Visually Impaired Profile" → "Profil untuk Tunawicara" (tunawicara =
 *   gangguan bicara).
 *
 * Semua perubahan idempoten (atribut hanya ditulis bila berbeda) sehingga aman dijalankan
 * ulang setiap kali widget mengubah DOM-nya (mis. saat bahasa diganti).
 */

const BUTTON = '.asw-menu-btn';
const MENU = '.asw-menu';

/** Teks Indonesia untuk label yang tidak punya `title` terjemahan dari Sienna. */
const ID_TEXT = {
  language: 'Pilih bahasa',
  learnMore: (section) => `Pelajari lebih lanjut tentang ${section}`,
  visuallyImpaired: 'Profil untuk Gangguan Penglihatan',
  newTab: ' (membuka tab baru)',
};

const setAttr = (el, name, value) => {
  if (value === null) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  } else if (el.getAttribute(name) !== value) {
    el.setAttribute(name, value);
  }
};

const setText = (el, text) => {
  if (el && el.textContent !== text) el.textContent = text;
};

const isIndonesian = (menu) => {
  const select = menu?.querySelector('#asw-language');
  const lang = select?.value || document.documentElement.lang || '';
  return lang.toLowerCase().startsWith('id');
};

export const isMenuOpen = (doc = document) => {
  const menu = doc.querySelector(MENU);
  return Boolean(menu && menu.getClientRects().length > 0);
};

/** Terapkan semua perbaikan ke widget yang sedang ada di DOM. */
export function enhanceSienna(doc = document) {
  const button = doc.querySelector(BUTTON);
  const menu = doc.querySelector(MENU);
  if (button) {
    setAttr(button, 'aria-label', button.getAttribute('title') || 'Buka menu aksesibilitas');
    setAttr(button, 'aria-expanded', String(isMenuOpen(doc)));
    if (menu) setAttr(button, 'aria-controls', 'asw-menu-panel');
  }
  if (!menu) return;

  // Keadaan awal menu yang tampil: tulis "block" agar toggle Sienna menutupnya di klik pertama.
  const wrapper = menu.parentElement;
  if (wrapper && wrapper.style.display === '' && menu.getClientRects().length > 0) {
    wrapper.style.display = 'block';
  }

  const indonesian = isIndonesian(menu);
  const title = menu.querySelector('.asw-menu-title');
  setAttr(menu, 'id', 'asw-menu-panel');
  setAttr(menu, 'role', 'dialog');
  setAttr(menu, 'aria-label', title?.textContent.trim() || 'Menu Aksesibilitas');

  // Kontrol ber-role tombol: nama aksesibel = `title` yang sudah diterjemahkan.
  menu.querySelectorAll('[role="button"], .asw-menu-reset, .asw-menu-close').forEach((el) => {
    if (el.tagName !== 'BUTTON' && el.tagName !== 'A') {
      setAttr(el, 'role', 'button');
      setAttr(el, 'tabindex', '0');
    }
    const label = el.getAttribute('title');
    if (label) setAttr(el, 'aria-label', label);
  });
  menu.querySelectorAll('.asw-btn').forEach((el) => {
    const label = el.getAttribute('title');
    if (label) setAttr(el, 'aria-label', label + (el.tagName === 'A' ? ID_TEXT.newTab : ''));
    // aria-pressed hanya berlaku untuk tombol, bukan tautan.
    if (el.tagName === 'A') setAttr(el, 'aria-pressed', null);
  });

  // Kartu profil: nama diambil dari isi (judul + deskripsi) agar memuat teks yang terlihat.
  menu.querySelectorAll('.asw-profile-btn').forEach((el) => setAttr(el, 'aria-label', null));

  if (indonesian) {
    const visual = menu.querySelector(
      '.asw-profile-btn[data-key="visually-impaired"] .asw-profile-title',
    );
    setText(visual, ID_TEXT.visuallyImpaired);
    const select = menu.querySelector('#asw-language');
    if (select) {
      setAttr(select, 'aria-label', ID_TEXT.language);
      setAttr(select, 'title', ID_TEXT.language);
    }
    menu.querySelectorAll('.asw-info-icon').forEach((el) => {
      const section = el.closest('.asw-card')?.querySelector('.asw-card-title')?.textContent.trim();
      if (section) setAttr(el, 'aria-label', ID_TEXT.learnMore(section) + ID_TEXT.newTab);
      setAttr(el, 'title', 'Pelajari lebih lanjut');
    });
  }
}

let uninstall = null;

/** Pasang perbaikan: pantau DOM widget, Escape untuk menutup, dan kembalikan fokus. */
export function installSiennaA11y(doc = document) {
  if (uninstall || typeof MutationObserver === 'undefined') return;
  let wasOpen = false;

  const sync = () => {
    enhanceSienna(doc);
    const open = isMenuOpen(doc);
    if (wasOpen && !open) {
      // Menu ditutup (tombol X, Escape, atau tombol widget): fokus kembali ke tombol widget,
      // bukan hilang ke <body>.
      const active = doc.activeElement;
      if (!active || active === doc.body || active.closest?.(MENU)) {
        doc.querySelector(BUTTON)?.focus();
      }
    }
    wasOpen = open;
  };

  const observer = new MutationObserver(sync);
  observer.observe(doc.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'title'],
  });

  const onKeyDown = (event) => {
    if (event.key === 'Escape' && isMenuOpen(doc)) {
      event.preventDefault();
      doc.querySelector(`${MENU} .asw-menu-close`)?.click();
      doc.querySelector(BUTTON)?.focus();
      return;
    }
    // Kontrol <div role="button"> bawaan hanya merespons klik: aktifkan juga dengan Enter/Spasi.
    const target = event.target;
    if (
      (event.key === 'Enter' || event.key === ' ') &&
      target instanceof Element &&
      target.matches(`${MENU} [role="button"]`) &&
      target.tagName !== 'BUTTON' &&
      target.tagName !== 'A'
    ) {
      event.preventDefault();
      target.click();
    }
  };
  doc.addEventListener('keydown', onKeyDown);
  uninstall = () => {
    observer.disconnect();
    doc.removeEventListener('keydown', onKeyDown);
  };

  sync();
}

/** Lepas observer & listener (dipakai test agar pemasangan tidak menumpuk). */
export function resetSiennaA11y() {
  uninstall?.();
  uninstall = null;
}
